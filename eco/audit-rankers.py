"""Independent simulated holdout of the fixed screeners; does not promote or fit any model."""
import argparse
import importlib.util
import json
from pathlib import Path

import numpy as np

from strategy import FIELDS, ROOT, WEATHERS, features, infer, make_pool, observations, relief, signature, weights
from thermal import validate_plan

# Fixed before SOLWEIG evaluation. Multiple constraint levels and profile choices.
GROUPS = [
    (1600, 220, 'mixed'), (2700, 330, '0'), (3200, 455, 'mixed'),
    (5200, 550, '1'), (6500, 850, '2'), (8000, 900, 'mixed'),
    (11500, 1500, 'mixed'), (15000, 2000, 'mixed'),
]
SEED = 883106
PER_GROUP = 8
METHODS = ('geometry', 'linear', 'neural')

def former_layouts():
    spec = importlib.util.spec_from_file_location('trainer', ROOT/'eco/train-planner.py')
    trainer = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(trainer)
    return set(trainer.collection())

def select_groups(excluded):
    pools = []
    forbidden = set(excluded)
    rng = np.random.default_rng(SEED)
    for idx, (budget, water, profile) in enumerate(GROUPS):
        pool = make_pool(budget, water, profile, count=180, seed=SEED+17*idx)
        novel = [p for p in pool if p not in forbidden]
        if len(novel) < PER_GROUP:
            raise RuntimeError('Insufficient disjoint test layouts')
        chosen = [novel[i] for i in rng.choice(len(novel),size=PER_GROUP,replace=False)]
        for p in chosen:
            pp,_,_ = validate_plan([list(i) for i in p],budget,water)
            if p != pp or profile!='mixed' and any(i[2]!=int(profile) for i in p):
                raise RuntimeError('Invalid portfolio')
        forbidden.update(chosen)
        pools.append(chosen)
    return pools

def pair_counts(pred, truth):
    i,j = np.triu_indices(len(pred),1)
    d = truth[i]-truth[j]
    diff = np.abs(d)>1e-9
    return int(np.sum((np.sign(pred[i]-pred[j])==np.sign(d))&diff)), int(diff.sum())

def audit():
    doc=weights()
    if not doc: raise RuntimeError('Shipped weights and source fingerprint do not match')
    baseline=observations(())
    excluded=former_layouts()
    groups=select_groups(excluded)
    counts={n:{'hits':0,'pairs':0,'hitTop1':0,'regretTop1':0.0,'hitTop2':0,'regretTop2':0.0} for n in METHODS}
    checks=[]
    for spec, pool in zip(GROUPS,groups):
        x=np.vstack([features(p) for p in pool])
        outputs=[observations(p) for p in pool]
        truth=np.asarray([relief(baseline,out) for out in outputs])
        heat_ok=np.asarray([all(out[w][k]<=baseline[w][k] for w in WEATHERS for k in FIELDS) for out in outputs])
        allowed=np.where(heat_ok,np.maximum(truth,0),0)
        optimum=float(allowed.max(initial=0))
        predictions={'geometry':x[:,2]+x[:,4]+x[:,6],**{k:infer(doc,x,k) for k in ('linear','neural')}}
        losses={}
        for k,pred in predictions.items():
            order=np.argsort(-pred,kind='stable')
            a,b=pair_counts(pred,truth)
            counts[k]['hits']+=a
            counts[k]['pairs']+=b
            losses[k]={}
            for n in (1,2):
                regret=max(0,optimum-float(allowed[order[:n]].max(initial=0)))
                counts[k]['hitTop'+str(n)]+=int(regret<1e-9)
                counts[k]['regretTop'+str(n)]+=regret
                losses[k]['regretTop'+str(n)]=round(regret,8)
        checks.append({'budgetAud':spec[0],'waterLWeek':spec[1],'profile':spec[2],'layouts':len(pool),
            'eligibleUnderNonWorsening':int(heat_ok.sum()),'poolBestScore':round(optimum,8),'regret':losses})
        print('Verified holdout pool',spec,flush=True)
    result={}
    for k,value in counts.items():
        result[k]={'withinPoolPairAgreement':round(value['hits']/value['pairs'],5),'orderedPairs':value['pairs'],
            **{f'top{n}PoolsMatchingBest':value[f'hitTop{n}'] for n in (1,2)},
            **{f'top{n}MeanRegret':round(value[f'regretTop{n}']/len(groups),8) for n in (1,2)}}
    return {'siteSignature':signature(),'fitChanged':False,'ship':doc['active'],'seed':SEED,
            'distinctTestLayouts':sum(map(len,groups)),'excludedPreviousLayouts':len(excluded),
            'weatherPresets':list(WEATHERS),'groups':checks,'screeners':result,
            'scope':'Simulator-only comparison on the same Carlton pilot and two weather presets. Best means best inside an eight-layout audit pool, never a citywide optimum.'}

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--out',default=ROOT/'verification/ranker-holdout.json',type=Path)
    args=parser.parse_args()
    data=audit()
    args.out.write_text(json.dumps(data,indent=2)+'\n')
    print(json.dumps(data['screeners'],indent=2))
