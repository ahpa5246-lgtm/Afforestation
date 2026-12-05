"""Train the bounded Carlton proposal surrogate from fresh SOLWEIG runs."""
import argparse
import json
from pathlib import Path
import numpy as np

from strategy import CANDIDATES, ROOT, FEATURE_VERSION, features, infer, make_pool, observations, relief, signature

SEED = 97221
N = 200

def collection():
    rng=np.random.default_rng(SEED)
    pool=set()
    # Singleton observations anchor small-budget behaviour despite the smaller sample space.
    singleton=rng.permutation(len(CANDIDATES))[:24]
    pool.update((CANDIDATES[i],) for i in singleton)
    while len(pool)<N:
        budget=int(rng.integers(500,17000))
        water=int(rng.integers(70,2300))
        profile=rng.choice(['mixed','mixed','mixed','0','1','2'])
        p=make_pool(budget,water,profile,count=2,seed=int(rng.integers(1,2**31)))
        if p:
            pool.add(p[int(rng.integers(len(p)))])
    picks=sorted(pool)
    return [picks[i] for i in rng.permutation(len(picks))]

def generate(cache):
    baseline=observations(())
    output=[]
    for i,p in enumerate(collection()):
        out=observations(p)
        output.append({'layout':p,'f':features(p).tolist(),'target':relief(baseline,out)})
        if i%25==24: print(f'physics labels: {i+1}/{N}',flush=True)
    cache.write_text(json.dumps({'signature':signature(),'rows':output}))

def run(rows):
    rng=np.random.default_rng(SEED+1)
    X=np.array([r['f'] for r in rows])
    Y=np.array([r['target'] for r in rows])
    a,b=120,160
    xm, xs=X[:a].mean(0),X[:a].std(0)
    xs[xs<1e-8]=1
    ym,ys=float(Y[:a].mean()),float(Y[:a].std())
    x,y=(X[:a]-xm)/xs,(Y[:a]-ym)/ys
    c=np.linalg.solve(x.T @ x+4*np.eye(x.shape[1]),x.T@y)
    H=12
    p=[rng.normal(0,.16,(x.shape[1],H)),np.zeros(H),rng.normal(0,.15,H),np.array(0.)]
    m=[np.zeros_like(u) for u in p];v=[np.zeros_like(u) for u in p]
    for step in range(1,481):
        w1,b1,w2,b2=p
        h=np.tanh(x@w1+b1)
        err=2*(h@w2+b2-y)/len(y)
        grad=err[:,None]*w2[None,:]*(1-h*h)
        g=[x.T@grad+.037*w1,grad.sum(0),h.T@err+.037*w2,np.array(err.sum())]
        for i in range(4):
            m[i]=.9*m[i]+.1*g[i];v[i]=.999*v[i]+.001*g[i]*g[i]
            p[i]-=.007*(m[i]/(1-.9**step))/(np.sqrt(v[i]/(1-.999**step))+1e-8)
    doc={'features':FEATURE_VERSION,'siteSignature':signature(),'xm':xm.tolist(),'xs':xs.tolist(),
         'ym':ym,'ys':ys,'linear':c.tolist(),'offset':0.,'w1':p[0].tolist(),'b1':p[1].tolist(),
         'w2':p[2].tolist(),'b2':p[3].item()}
    preds={k:infer(doc,X,k) for k in ('neural','linear')}
    geometry=X[:,2]+X[:,4]+X[:,6]
    slope,intercept=np.polyfit(geometry[:a],Y[:a],1)
    preds['geometry']=slope*geometry+intercept
    def report(start,end):
        y0=Y[start:end]
        # Ranking error: pair ordering, ties in the exact outcome omitted.
        d=y0[:,None]-y0
        pairs=np.triu(np.abs(d)>1e-9,1)
        return {k:{'mae':round(float(np.mean(np.abs(vv[start:end]-y0))),7),
                   'pairOrder':round(float(np.mean(np.sign((vv[start:end,None]-vv[start:end])[pairs])==np.sign(d[pairs]))),4)}
                for k,vv in preds.items()}
    val=report(a,b);test=report(b,len(Y))
    # Predeclared model admission gate: validation has to beat the simpler model on
    # both error and ranking. The untouched test split is reported; not used to fit.
    best='geometry'
    for k in ('linear','neural'):
        if val[k]['mae']<val[best]['mae']*.99 and val[k]['pairOrder']>=val[best]['pairOrder']:
            best=k
    doc['active']=best
    doc['report']={'training':a,'validation':b-a,'test':len(Y)-b,'validationMetrics':val,'testMetrics':test,
                   'scope':'Distinct layouts in one pilot district; labels are SOLWEIG, not field observations.'}
    print(json.dumps({'model':best,**doc['report']},indent=2))
    return doc

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--cache',type=Path)
    p.add_argument('--out',type=Path,default=ROOT/'eco/planner-model.json',
                   help='Write to a scratch path to replay training without replacing the shipped weights.')
    args=p.parse_args()
    if args.cache:
        if not args.cache.exists(): generate(args.cache)
        payload=json.loads(args.cache.read_text())
        if payload['signature']!=signature(): raise ValueError('Training input fingerprint changed; regenerate the cache')
        rows=payload['rows']
    else:
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/'targets.json'
            generate(path)
            rows=json.loads(path.read_text())['rows']
    assert len(rows)==N and len({json.dumps(r['layout']) for r in rows})==N
    out=run(rows)
    args.out.write_text(json.dumps(out,separators=(',',':'))+'\n')

if __name__=='__main__':
    main()
