"""Physics-verified search. The learned model orders proposals, never reports outcomes."""
import hashlib
import json
from collections import defaultdict
from functools import lru_cache
from pathlib import Path

import numpy as np
import solweig

from thermal import CELL, CDSM, COLS, ELIGIBLE, POINTS, PROFILES, ROOT, ROWS, metrics, solve, thermal_field, validate_plan

WEATHERS = ('hot', 'warm')
FIELDS = ('above', 'severe', 'mean')
SITES = sorted(tuple(map(int,k.split(','))) for k in ELIGIBLE)
CANDIDATES = [(x,z,k) for x,z in SITES for k in range(len(PROFILES))]
AREA = len(POINTS) * CELL**2
FEATURE_VERSION = 1

def signature():
    h = hashlib.sha256()
    for f in ('data/carlton.json.gz','eco/thermal.py','eco/strategy.py','eco/footpaths.json','eco/eligible.json','eco/cases.json','eco/requirements.txt'):
        h.update((ROOT/f).read_bytes())
    return h.hexdigest()

def relief(baseline, proposed):
    return sum(
        (.55*(baseline[w]['above']-proposed[w]['above']) + .45*(baseline[w]['severe']-proposed[w]['severe'])) / AREA
        + .01*(baseline[w]['mean']-proposed[w]['mean']) for w in WEATHERS
    )/len(WEATHERS)

def observations(picks):
    return {w:metrics(solve(w,picks)) for w in WEATHERS}

@lru_cache(maxsize=1)
def geometry():
    """Approximate projected-shade features, not model outputs."""
    # Pilot presets share solar time. Approximate shared SOLWEIG sun angles at Argyle Square.
    az, alt = np.deg2rad((296.6,58.8))
    points = np.asarray(POINTS)
    masks, crown = {}, {}
    for x,z,k in CANDIDATES:
        r,h,_,_ = PROFILES[k]
        center = np.array([x,z])+h/np.tan(alt)*np.array([-np.sin(az),np.cos(az)])
        masks[(x,z,k)] = ((points-center)**2).sum(axis=1) <= r*r
        crown[(x,z,k)] = ((points-np.array([x,z]))**2).sum(axis=1) <= (1.6*r)**2
    bases = [np.asarray(solve(w,())) for w in WEATHERS]
    exposure = [np.repeat(1.,len(points))]
    exposure.extend([np.clip((g-22)/15,0,2) for g in bases])
    exposure.extend([np.where(g>=v,1.,0.) for g in bases for v in (32,38)])
    for x in (-999,0):
        for z in (-999,-22):
            exposure.append(((points[:,0]>=x)&(points[:,0]<(0 if x<0 else 999))&
                             (points[:,1]>=z)&(points[:,1]<(-22 if z < -22 else 999))).astype(float))
    return masks,crown,np.vstack(exposure)

def features(picks):
    masks,crown,exposure = geometry()
    if not picks:
        return np.zeros(28)
    shade = np.vstack([masks[p] for p in picks])
    nearby = np.vstack([crown[p] for p in picks])
    cost, water = [sum(PROFILES[k][i] for _,_,k in picks) for i in (2,3)]
    return np.r_[exposure@shade.any(axis=0), exposure@nearby.any(axis=0),
                 shade.sum(), nearby.sum(), cost, water,
                 [sum(k==j for _,_,k in picks) for j in (0,2)]]

def compatible(a,b):
    return np.hypot(a[0]-b[0],a[1]-b[1])>=max(8,.85*(PROFILES[a[2]][0]+PROFILES[b[2]][0]))

def make_pool(budget, water, profile, *, count=40, seed=22491, prefix=()):
    rng=np.random.default_rng(seed)
    options=[p for p in CANDIDATES if profile=='mixed' or int(profile)==p[2]]
    pool=set()
    for i in range(count):
        order=rng.permutation(len(options))
        money=int(budget*(.55+.45*rng.random())) if i%4==1 else budget
        litres=int(water*(.45+.55*rng.random())) if i%4==2 else water
        picks=list(prefix)
        for j in order:
            p=options[j]
            c,w=PROFILES[p[2]][2:]
            if money>=c and litres>=w and all(compatible(p,q) for q in picks):
                picks.append(p);money-=c;litres-=w
        if picks:
            pool.add(tuple(sorted(picks)))
    return sorted(pool)

def infer(doc, x, kind):
    xs=(np.asarray(x)-np.asarray(doc['xm']))/np.asarray(doc['xs'])
    if kind=='neural':
        a=np.tanh(xs @ np.asarray(doc['w1'])+np.asarray(doc['b1']))
        scaled=a @ np.asarray(doc['w2'])+doc['b2']
    else:
        scaled=xs @ np.asarray(doc['linear'])+doc['offset']
    return scaled*doc['ys']+doc['ym']

@lru_cache(maxsize=1)
def weights():
    try:
        doc=json.loads((ROOT/'eco/planner-model.json').read_text())
        if doc['features']==FEATURE_VERSION and doc['siteSignature']==signature() and doc['active'] in {'linear','neural','geometry'}:
            return doc
    except (OSError,ValueError,KeyError,TypeError):
        pass
    return None

@lru_cache(maxsize=1)
def canopy_geometry():
    historical = CDSM[ROWS,COLS]>0
    points=np.asarray(POINTS)
    footprints={}
    for x,z,k in CANDIDATES:
        r=PROFILES[k][0]
        footprints[(x,z,k)]=((points-np.array([x,z]))**2).sum(1)<=r*r
    return historical,footprints

def canopy(picks):
    historical,footprints=canopy_geometry()
    after=historical.copy()
    for p in picks:
        after|=footprints[p]
    before=int(historical.sum())*CELL**2
    return {'historical':before,'added':int(after.sum())*CELL**2-before,'area':AREA}


def strategy(budget, water, profile, focus, proposals):
    if type(budget) is not int or type(water) is not int or not 0<=budget<=30000 or not 0<=water<=3500:
        raise ValueError('Invalid resource cap')
    if profile not in ('mixed','0','1','2') or focus not in ('heat','water','canopy'):
        raise ValueError('Invalid planning goal or profile')
    if not isinstance(proposals,dict) or not proposals.keys()<={'uniform','shade','heat'}:
        raise ValueError('Invalid reference layouts')
    specs={name:validate_plan(p,budget,water) for name,p in proposals.items()}
    if profile!='mixed' and any(k!=int(profile) for picks,_,_ in specs.values() for _,_,k in picks):
        raise ValueError('Reference layout does not use the selected profile')
    specs={n:v for n,v in specs.items() if v[0]}
    specs['existing'] = ((),0,0)
    known={p for p,_,_ in specs.values()}
    pool=[p for p in make_pool(budget,water,profile) if p not in known]
    doc=weights()
    model=doc['active'] if doc and budget<=17000 and water<=2300 else 'geometry'
    def scores(rows):
        x=np.vstack([features(p) for p in rows])
        if model=='geometry':return x[:,2]+x[:,4]+x[:,6]
        return infer(doc,x,model)
    mode='not-needed'
    if pool:
        best=int(np.argmax(scores(pool)))
        p=pool[best]
        specs['learned' if model!='geometry' else 'search']=validate_plan([list(i) for i in p],budget,water)
        mode=model
        lower=[p for j,p in enumerate(pool) if j!=best and
               sum(PROFILES[i[2]][3] for i in p)<=.73*sum(PROFILES[i[2]][3] for i in pool[best])]
        if lower:
            p=lower[int(np.argmax(scores(lower)))]
            specs['efficient']=validate_plan([list(i) for i in p],budget,water)
        if focus=='canopy':
            p=max(pool,key=lambda items:canopy(items)['added'])
            if p not in {q for q,_,_ in specs.values()}:
                specs['canopy']=validate_plan([list(i) for i in p],budget,water)
    outcome={}
    before=observations(())
    for name,(p,c,l) in specs.items():
        cases={}
        for weather in WEATHERS:
            cases[weather]=thermal_field(solve(weather,p))
        safe=all(cases[w][f]<=before[w][f] for w in WEATHERS for f in FIELDS)
        outcome[name]={'picks':p,'cost':c,'water':l,'cases':cases,
                       'score':round(relief(before,cases),8),'nonworsening':safe,'canopy':canopy(p)}
    acceptable=[n for n,d in outcome.items() if d['nonworsening'] and d['score']>0]
    best=max(acceptable,key=lambda n:(outcome[n]['score'],-outcome[n]['water'],-outcome[n]['cost'])) if acceptable else 'existing'
    reason='No verified improvement without worsening a heat metric in either preset.'
    if best!='existing':
        reason='Largest combined modeled heat relief among layouts that did not worsen either test.'
        if focus=='water':
            target=.8*outcome[best]['score']
            best=min((n for n in acceptable if outcome[n]['score']>=target),
                     key=lambda n:(outcome[n]['water'],outcome[n]['cost'],-outcome[n]['score']))
            reason='Lowest irrigation among tested layouts that retained at least 80% of the best modeled relief.'
        elif focus=='canopy':
            best=max(acceptable,key=lambda n:(outcome[n]['canopy']['added'],outcome[n]['score'],-outcome[n]['water']))
            reason='Most additional modeled canopy among tested layouts that passed the two-weather heat check.'
    elif len(outcome)==1:
        reason='Zero trees fit these limits. Heat stress is unchanged.'
    return {'budget':budget,'water':water,'profile':profile,'focus':focus,'points':POINTS,
            'engine':'SOLWEIG '+solweig.__version__,'cellArea':CELL**2,
            'result':outcome,'best':best,'screened':len(pool),'method':mode,'why':reason,
            'validation':doc['report'] if doc and mode in ('neural','linear') else None}
