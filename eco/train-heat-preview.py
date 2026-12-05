"""Fit two tanh layers to local changes. Split layouts before fitting; never split cells."""
import argparse
import json
from pathlib import Path
import numpy as np
from heat_preview import (ARTIFACT,FEATURE_VERSION, MAX_TREES, MAX_IN_CITY_MAE, MAX_IMPACT_MAE,
                          fingerprint,grid_features,infer)
from strategy import CANDIDATES, compatible
from thermal import solve

SEED=649071
TRAIN,VAL,TEST=54,14,18
CASES=('hot','warm')
def layouts():
    rng=np.random.default_rng(SEED)
    used=set()
    for i in range(TRAIN+VAL+TEST):
        count=i%MAX_TREES+1
        while True:
            row=[]
            for j in rng.permutation(len(CANDIDATES)):
                p=CANDIDATES[j]
                if all(compatible(p,q) for q in row):row.append(p)
                if len(row)==count:break
            key=tuple(sorted(row))
            if len(key)==count and key not in used:
                used.add(key);yield key;break

def load_fields(cache):
    if cache and cache.exists():
        with np.load(cache,allow_pickle=False) as a:
            if str(a['fingerprint'])!=fingerprint():raise ValueError('Different feature/model source or dataset')
            return a['fields'],a['targets']
    fields,targets=[],[]
    base={w:np.asarray(solve(w,())) for w in CASES}
    for i,p in enumerate(layouts()):
        fields.append(np.stack([grid_features(w,p) for w in CASES]))
        targets.append(np.stack([np.asarray(solve(w,p))-base[w] for w in CASES]))
        if i%10==9: print('physics labels',i+1,flush=True)
    f=np.asarray(fields,dtype=np.float32);y=np.asarray(targets,dtype=np.float32)
    if cache:np.savez_compressed(cache,fingerprint=fingerprint(),fields=f,targets=y)
    return f,y

def fit(fields,targets):
    rng=np.random.default_rng(SEED+1)
    x=fields[:TRAIN].reshape(-1,fields.shape[-1])
    y=targets[:TRAIN].reshape(-1,1)
    mu=x.mean(0);sig=x.std(0).clip(.1)
    x=(x-mu)/sig
    # Sample all cells, with higher representation for meaningful local changes.
    affected=np.flatnonzero(np.abs(y[:,0])>=1)
    if len(affected)<800:raise RuntimeError('Insufficient local-impact cells')
    D=x.shape[1]
    p=[rng.normal(0,.18,(D,24)).astype(np.float32),np.zeros(24,np.float32),
       rng.normal(0,.14,(24,16)).astype(np.float32),np.zeros(16,np.float32),
       rng.normal(0,.16,(16,1)).astype(np.float32),np.zeros(1,np.float32)]
    m=[np.zeros_like(a) for a in p];v=[np.zeros_like(a) for a in p]
    for step in range(1,1401):
        i=np.r_[rng.integers(0,len(x),2304),rng.choice(affected,768)]
        data,t=x[i],y[i]
        w0,b0,w1,b1,w2,b2=p
        h0=np.tanh(data@w0+b0);h1=np.tanh(h0@w1+b1)
        err=np.clip(h1@w2+b2-t,-2.5,2.5)/len(i)
        g1=(err@w2.T)*(1-h1*h1);g0=(g1@w1.T)*(1-h0*h0)
        grads=[data.T@g0,g0.sum(0),h0.T@g1,g1.sum(0),h1.T@err,err.sum(0)]
        for j,g in enumerate(grads):
            m[j]*=.9;m[j]+=.1*g
            v[j]*=.999;v[j]+=.001*g*g
            p[j]-=.006*(m[j]/(1-.9**step))/(np.sqrt(v[j]/(1-.999**step))+1e-7)
    # An equally weighted comparison using identical feature and training data.
    z=np.column_stack((x,np.ones(len(x),dtype=np.float32)))
    w=np.where(np.abs(y[:,0])>=1,1+len(y)/(3*len(affected)),1)
    coef=np.linalg.solve(z.T@(z*w[:,None])+1*np.eye(z.shape[1]),z.T@(y[:,0]*w))
    doc={'fingerprint':fingerprint(),'features':FEATURE_VERSION,'mu':mu.tolist(),'sigma':sig.tolist(),
         'layers':[{'w':p[i].round(7).tolist(),'b':p[i+1].round(7).tolist()} for i in (0,2,4)],
         'trainingLayouts':TRAIN,'validationLayouts':VAL,'testLayouts':TEST}
    scores={}
    for name,i,j in [('validation',TRAIN,TRAIN+VAL),('test',TRAIN+VAL,TRAIN+VAL+TEST)]:
        xx=fields[i:j].reshape(-1,D);yy=targets[i:j].reshape(-1)
        linear=(xx-mu)/sig@coef[:-1]+coef[-1]
        outputs={'unchanged':np.zeros_like(yy),'linear':linear,'network':infer(doc,xx)}
        mask=np.abs(yy)>=1
        scores[name]={n:{'allMae':round(float(np.mean(np.abs(o-yy))),4),
                         'affectedMae':round(float(np.mean(np.abs(o[mask]-yy[mask]))),4),
                         'p90Affected':round(float(np.percentile(np.abs(o[mask]-yy[mask]),90)),4)}
                      for n,o in outputs.items()}
    v=scores['validation'];t=scores['test']
    doc['metrics']=scores
    doc['admitted']=bool(v['network']['allMae']<=MAX_IN_CITY_MAE and v['network']['affectedMae']<=MAX_IMPACT_MAE
                         and v['network']['affectedMae']<v['linear']['affectedMae']
                         and t['network']['allMae']<=MAX_IN_CITY_MAE and t['network']['affectedMae']<=MAX_IMPACT_MAE)
    return doc

if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--cache',type=Path)
    cli.add_argument('--out',type=Path,default=ARTIFACT)
    args=cli.parse_args()
    model=fit(*load_fields(args.cache))
    args.out.write_text(json.dumps(model,separators=(',',':'))+'\n')
    print(json.dumps({'admitted':model['admitted'],'metrics':model['metrics']},indent=2))
