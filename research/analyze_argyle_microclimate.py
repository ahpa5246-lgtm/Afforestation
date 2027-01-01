"""Descriptive paired-location observations, not a causal tree experiment.

Download the documented public JSON export separately; this script never
downloads, stores, republishes or embeds raw measurements. Run:
python research/analyze_argyle_microclimate.py /path/to/export.json
"""
import argparse
from collections import Counter, defaultdict
from datetime import datetime
from hashlib import sha256
from itertools import combinations
import json
import math
import statistics as st
from zoneinfo import ZoneInfo

DEVICES={"r712-a7f7":"Bench Hub","r712-a7f8":"Elm","r712-a7f9":"Remix","r712-4e85":"Gum"}
ZONE=ZoneInfo("Australia/Melbourne")
SOURCE="https://data.melbourne.vic.gov.au/explore/dataset/meshed-sensor-type-2/information/"
REF="https://data.melbourne.vic.gov.au/explore/dataset/melbourne-testbed-devices-reference-list/information/"
EXPORT="https://data.melbourne.vic.gov.au/api/explore/v2.1/catalog/datasets/meshed-sensor-type-2/exports/json?where=time%20%3E%3D%20date%272023-12-31T13%3A00%3A00Z%27%20and%20time%20%3C%20date%272024-02-29T13%3A00%3A00Z%27&select=device_id%2Ctime%2Ctemperature%2Chumidity"

def finite(v):
    return isinstance(v,(int,float)) and not isinstance(v,bool) and math.isfinite(v)

def pair_rows(records):
    """Local hour, earliest valid sample in each device/hour; no interpolation."""
    rows={}; bad=Counter(); duplicates=0
    for r in records:
        try:
            t=datetime.fromisoformat(r["time"])
            if t.tzinfo is None: raise ValueError("naive time")
            t=t.astimezone(ZONE)
        except (ValueError,TypeError,KeyError):
            bad["invalid timestamp"]+=1; continue
        if t.year!=2024 or t.month not in (1,2):
            bad["outside window"]+=1; continue
        temp,rh=r.get("temperature"),r.get("humidity")
        if not (finite(temp) and finite(rh) and -5<=temp<=55 and 0<=rh<=100):
            bad["range or missing"]+=1; continue
        device=r.get("device_id")
        if device not in DEVICES: bad["unknown device"]+=1; continue
        key=(t.replace(minute=0,second=0,microsecond=0), device)
        if key in rows: duplicates+=1
        value=(t,temp,rh)
        if key not in rows or value<rows[key]: rows[key]=value
    simultaneous=[]; complete_hours=0; within5=0
    for hour in sorted({h for h,_ in rows}):
        if not all((hour,i) in rows for i in DEVICES): continue
        complete_hours+=1
        taken=[rows[hour,i] for i in DEVICES]
        dt=(max(v[0] for v in taken)-min(v[0] for v in taken)).total_seconds()
        if dt>600: continue
        within5+=dt<=300
        simultaneous.append((hour,{i:rows[hour,i][1] for i in DEVICES}))
    return simultaneous, dict(excluded=dict(bad),duplicate_hour_records=duplicates,
      valid_unique_hour_device=len(rows),all_four_same_hour=complete_hours,
      matched_all_four_within_10_min=len(simultaneous),matched_within_5_min=within5)

def summarise(subset):
    pairs=[]
    for i,j in combinations(DEVICES,2):
        diffs=[t[i]-t[j] for h,t in subset]
        daily=defaultdict(list)
        for h,t in subset:daily[h.date()].append(t[i]-t[j])
        daily_medians=[st.median(v) for v in daily.values()]
        pairs.append(dict(pair=DEVICES[i]+" minus "+DEVICES[j],
          median=round(st.median(diffs),3) if diffs else None,
          mean=round(st.mean(diffs),3) if diffs else None,
          daily_median=round(st.median(daily_medians),3) if daily_medians else None,
          n=len(diffs)))
    return dict(hours=len(subset),days=len({h.date() for h,_ in subset}),pairs=pairs)

def analyse(records):
    matched, quality=pair_rows(records)
    groups={}
    for m in (1,2):
        month=[(h,t) for h,t in matched if h.month==m]
        day=[(h,t) for h,t in month if 10<=h.hour<17]
        groups[f"month{m}_all"]=summarise(month)
        groups[f"month{m}_day"]=summarise(day)
        groups[f"month{m}_hot_day"]=summarise([(h,t) for h,t in day if st.median(t.values())>=30])
    canonical=json.dumps(sorted(records,key=lambda r:(str(r.get("device_id")),str(r.get("time")),json.dumps(r,sort_keys=True))),sort_keys=True,separators=(",",":"))
    return dict(source=SOURCE,reference=REF,export=EXPORT,window="2024-01-01 to 2024-02-29 AEDT",canonical_sha256=sha256(canonical.encode()).hexdigest(),
        total_rows=len(records),potential_local_hours=1440,raw_device_counts=dict(Counter(r.get("device_id") for r in records)),
        **quality,groups=groups,units="Nominal Celsius / percent RH; field metadata does not establish units.",
        policy={"causalSpeciesEffect":False,"modelValidation":False,"rawRowsRedistributed":False})

if __name__=="__main__":
    ap=argparse.ArgumentParser()
    ap.add_argument("source_json")
    args=ap.parse_args()
    with open(args.source_json,encoding="utf8") as f: raw=json.load(f)
    print(json.dumps(analyse(raw),indent=2,ensure_ascii=False))
