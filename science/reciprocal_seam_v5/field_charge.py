"""Field historian, no simulator or preparation input."""
from math import log,sqrt
from pathlib import Path
import json
import numpy as np
def read(name):return json.loads(Path(name+'.json').read_bytes())
def write(name,x):Path(name+'.json').write_text(json.dumps(x,default=lambda v:v.tolist(),separators=(',',':'))+'\n')
def delta(x):
    return x[1:]-x[0]
def parse(row,N):
    a,b=np.array(row['intensity'])/N,np.array(row['imbalance'])/N
    assert a.shape==b.shape and len(row['xyz'])==a.shape[1]
    return delta(a),delta(b)
def infer():
    data=read('opening')
    N=data['N']
    R=sqrt(log(2*72*(17+4*8)*7*2/.001)/(2*N))
    out=[]
    for row in data['rows']:
        x,y=parse(row,N)
        if not np.any(row['intensity']):
            out.append(dict(kind='blank'))
            continue
        idx=np.unravel_index(abs(x).argmax(),x.shape)
        slopes=[q for q in range(-3,4) if abs(y-q*x).max()<=2*(6+abs(q))*R]
        out.append(dict(kind='moving' if len(slopes)==1 else 'unresolved',slopes=slopes,contrast=abs(x[idx]),ratio=y[idx]/x[idx] if x[idx]!=0 else None))
    write('prediction',dict(rows=out,radius=R,N=N))
if __name__=='__main__':infer()
