"""Local neural surrogate. A preview is never a SOLWEIG result or field estimate."""
import hashlib
import json
from functools import lru_cache
import numpy as np
from strategy import signature, CANDIDATES
from thermal import ROOT, CASES, POINTS, PROFILES, solve, validate_plan, metrics

MAX_TREES=6
FEATURE_COUNT=14
FEATURE_VERSION=1
MAX_IN_CITY_MAE=.6
MAX_IMPACT_MAE=2.6
ARTIFACT=ROOT/'eco/heat-preview-model.json'

def fingerprint():
    return hashlib.sha256(signature().encode()+(ROOT/'eco/heat_preview.py').read_bytes().replace(b'\r\n',b'\n')).hexdigest()

@lru_cache(maxsize=1)
def signatures_by_tree():
    points=np.asarray(POINTS)
    az,alt=np.deg2rad((296.6,58.8))
    direction=np.array([-np.sin(az),np.cos(az)])/np.tan(alt)
    result={}
    for x,z,k in CANDIDATES:
        r,h,*_=PROFILES[k]
        place=np.array([x,z])
        start=place+.25*h*direction
        vec=.75*h*direction
        t=np.clip((points-start)@vec/(vec@vec),0,1)
        raygap=np.linalg.norm(points-start-t[:,None]*vec,axis=1)-r
        groundgap=np.linalg.norm(points-place,axis=1)-r
        topgap=np.linalg.norm(points-place-h*direction,axis=1)-r
        result[(x,z,k)]=(raygap,groundgap,topgap)
    return result

def grid_features(case,picks):
    by_tree=signatures_by_tree()
    ray,ground,top=np.stack([by_tree[p] for p in picks],axis=1)
    b=np.asarray(solve(case,()))
    points=np.asarray(POINTS)
    n=len(points)
    return np.column_stack((
        (b-32)/8, np.full(n,float(case=='hot')), points[:,0]/80,points[:,1]/110,
        np.clip(ray.min(0),-8,22)/8,np.clip(ground.min(0),-8,22)/8,np.clip(top.min(0),-8,22)/8,
        (ray<=0).sum(0)/3,(ground<=0).sum(0)/3,
        np.exp(-np.maximum(ray,0)/6).sum(0),np.exp(-np.maximum(ground,0)/7).sum(0),
        np.clip((np.sort(ray,axis=0)[1] if len(picks)>1 else np.full(n,22.)),-8,22)/8,
        np.full(n,len(picks)/MAX_TREES),np.full(n,np.mean([PROFILES[p[2]][1] for p in picks])/9)
    )).astype(np.float32)

def infer(doc,x):
    a=(x-np.asarray(doc['mu'],dtype=np.float32))/np.asarray(doc['sigma'],dtype=np.float32)
    for layer in doc['layers']:
        a=a@np.asarray(layer['w'],dtype=np.float32)+np.asarray(layer['b'],dtype=np.float32)
        if layer is not doc['layers'][-1]: a=np.tanh(a)
    return np.clip(a[:,0],-13,5)

@lru_cache(maxsize=1)
def model():
    try:
        doc=json.loads(ARTIFACT.read_text())
        if (doc['fingerprint']==fingerprint() and doc['features']==FEATURE_VERSION and doc['admitted'] is True
          and doc['metrics']['validation']['network']['allMae']<=MAX_IN_CITY_MAE
          and doc['metrics']['validation']['network']['affectedMae']<=MAX_IMPACT_MAE
          and doc['metrics']['test']['network']['allMae']<=MAX_IN_CITY_MAE
          and doc['metrics']['test']['network']['affectedMae']<=MAX_IMPACT_MAE
          and doc['metrics']['validation']['network']['affectedMae']<doc['metrics']['validation']['linear']['affectedMae']):
            return doc
    except (OSError,ValueError,TypeError,KeyError):
        pass
    return None

def experiment(case,picks,budget,water,verified=False):
    if not isinstance(case,str) or case not in CASES:
        raise ValueError('Unknown weather preset')
    if type(budget) is not int or type(water) is not int or not 0<=budget<=30000 or not 0<=water<=3500:
        raise ValueError('Invalid resource cap')
    if not isinstance(picks,list) or not 1<=len(picks)<=MAX_TREES:
        raise ValueError('Choose one to six planting sites')
    ordered,spent,used=validate_plan(picks,budget,water)
    doc=None if verified else model()
    if not verified and doc is None:
        raise ValueError('Neural preview not qualified for this dataset. Use the physics simulation.')
    b=np.asarray(solve(case,()))
    if verified:
        a=np.asarray(solve(case,ordered))
        delta=a-b
        result={'physics':metrics(a.tolist()),'timingSource':'SOLWEIG calculation or physics cache'}
    else:
        delta=infer(doc,grid_features(case,ordered))
        result={'evaluation':{'testLayouts':doc['testLayouts'],**doc['metrics']['test']['network']}}
    return {**result,'case':case,'points':POINTS,'delta':np.round(delta,2).tolist(),'picks':ordered,
            'cost':spent,'water':used,'kind':'physics' if verified else 'neural-preview',
            'source':'SOLWEIG simulation' if verified else 'Neural approximation trained on SOLWEIG'}
