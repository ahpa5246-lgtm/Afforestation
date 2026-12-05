"""Public municipal observations, kept separate from the planning model."""
import json
import math
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from urllib.parse import urlencode
from urllib.request import Request, urlopen

AIR_SOURCE = "https://data.melbourne.vic.gov.au/explore/dataset/microclimate-sensors-data/"
AIRWATCH = "https://www.epa.vic.gov.au/check-air-and-water-quality?type=air"
BOM_SOURCE = "https://www.bom.gov.au/products/IDV60901/IDV60901.95936.shtml"
AIR_API = "https://data.melbourne.vic.gov.au/api/explore/v2.1/catalog/datasets/microclimate-sensors-data/records"
BOM_API = "https://www.bom.gov.au/fwo/IDV60901/IDV60901.95936.json"
# Documented street-level reference in the municipal network.
# It is not located inside the Carlton pilot.
STATION = "ICTMicroclimate-08"

def fetch(url):
    with urlopen(Request(url, headers={"User-Agent": "VerdantIQ/1.0 environmental pilot", "Accept": "application/json"}), timeout=10) as response:
        if response.status != 200:
            raise ValueError("Upstream request not successful")
        return json.loads(response.read(350000))

def number(v, lo, hi):
    return v if type(v) in (int, float) and math.isfinite(v) and lo <= v <= hi else None

def stamp(value):
    d = datetime.fromisoformat(value)
    if d.tzinfo is None:
        raise ValueError("Unzoned time")
    return d.astimezone(timezone.utc).isoformat()

def _eligible_time(at, now):
    return now is None or (datetime.fromisoformat(at) - now).total_seconds() <= 300

def air_record(payload, now=None):
    candidates = []
    for row in payload["results"]:
        if not isinstance(row, dict) or row.get("device_id") != STATION:
            continue
        pm = number(row.get("pm25"), 0, 5000)
        ll = row.get("latlong")
        name = row.get("sensorlocation")
        if pm is None or not isinstance(ll, dict) or not isinstance(name, str) or not name.strip():
            continue
        lon, lat = number(ll.get("lon"), -180, 180), number(ll.get("lat"), -90, 90)
        if None in (lon, lat):
            continue
        try:
            at = stamp(row.get("received_at"))
            if _eligible_time(at, now):
                candidates.append({"at": at, "pm25": pm, "name": name.strip(),
                                   "coordinates": [lon, lat]})
        except (TypeError, ValueError, OverflowError):
            continue
    if not candidates:
        raise ValueError("No valid particulate reading")
    return max(candidates, key=lambda row: datetime.fromisoformat(row["at"]))

def weather_record(payload, now=None):
    candidates = []
    for row in payload["observations"]["data"]:
        if not isinstance(row, dict) or row.get("wmo") != 95936:
            continue
        temp, rh, wind = (number(row.get(k), lo, hi) for k, lo, hi in (
            ("air_temp", -40, 65), ("rel_hum", 0, 100), ("wind_spd_kmh", 0, 350)))
        if None in (temp, rh, wind):
            continue
        try:
            t = datetime.strptime(row["aifstime_utc"], "%Y%m%d%H%M%S").replace(tzinfo=timezone.utc)
            at = t.isoformat()
            if _eligible_time(at, now):
                candidates.append({"at": at, "name": "Melbourne (Olympic Park)",
                                   "temp": temp, "rh": rh, "wind": wind})
        except (KeyError, TypeError, ValueError, OverflowError):
            continue
    if not candidates:
        raise ValueError("No valid observation")
    return max(candidates, key=lambda row: datetime.fromisoformat(row["at"]))

def current(record, now, fresh):
    if record is None:
        return {"state": "unavailable"}
    age = (now - datetime.fromisoformat(record["at"])).total_seconds()
    if age < -300:
        return {"state": "unavailable"}
    return {**record, "state": "recent" if age <= fresh else "stale"}

class Monitor:
    def __init__(self, refresh_seconds=900):
        self.cache = {}
        self.failed = set()
        self.interval = refresh_seconds
        self.lock = threading.Lock()
        self.last_attempt = -float("inf")

    def refresh(self):
        with self.lock:
            if time.monotonic() - self.last_attempt < self.interval:
                return
            self.last_attempt = time.monotonic()
            started_at = datetime.now(timezone.utc)
            air_url = AIR_API + "?" + urlencode({"where": f"device_id='{STATION}' AND pm25 is not null",
                                                   "order_by": "received_at desc", "limit": 8})
            with ThreadPoolExecutor(max_workers=2) as pool:
                pending = {key: pool.submit(lambda u=url, p=parser: p(fetch(u), started_at)) for key, url, parser in (
                    ("air", air_url, air_record), ("weather", BOM_API, weather_record))}
                for key, task in pending.items():
                    try:
                        latest = task.result()
                        cached = self.cache.get(key)
                        if cached and datetime.fromisoformat(latest["at"]) < datetime.fromisoformat(cached["at"]):
                            self.failed.add(key)
                            continue
                        self.cache[key] = latest
                        self.failed.discard(key)
                    except (ValueError, TypeError, AttributeError, OSError, KeyError):
                        self.failed.add(key)

    def read(self):
        self.refresh()
        with self.lock:
            now = datetime.now(timezone.utc)
            result = {k: {**current(self.cache.get(k), now, maxage), "feedError": k in self.failed}
                      for k, maxage in (("air", 5400), ("weather", 5400))}
        return {**result, "checked": now.isoformat()}
