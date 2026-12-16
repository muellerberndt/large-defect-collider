// The two Level 1 preparations of RER reciprocal_seam_v5/SPEC.md#release-and-detection.
// Carry the joint electric links and private reports. Add amplitudes only
// where every stock, every link and every retained mark agrees.
import {loads,charges,repair} from './v5-kernel.js';
const multiply=([x,y],[a,b])=>[x*a-y*b,x*b+y*a];
const phase=x=>[Math.cos(x),-Math.sin(x)];
const weight=([x,y])=>x*x+y*y;
const energy=fields=>fields.reduce((s,x)=>s+x*x,0)/108;
const input=(word,fields,z=[1,0],tape=[])=>({word,fields,z,tape});
function add(map,w) {
  const key=JSON.stringify([w.word,w.fields,w.tape]);
  const existing=map.get(key);
  if (!existing) map.set(key,w);
  else existing.z=[existing.z[0]+w.z[0],existing.z[1]+w.z[1]];
}
function visit(terms,[i,j],k) {
  const result=new Map();
  for(const {word,fields,z,tape} of terms) {
    const a=word[i],b=word[j];
    for(const t of repair(a,b,fields[k])) {
      const out=word.slice(),links=fields.slice();
      out[i]=t.left;out[j]=t.right;links[k]=t.flux;
      add(result,input(out,links,z.map(x=>x*t.amplitude),[...tape,[i,j,loads[a],loads[b],t.collar]]));
    }
  }
  return [...result.values()];
}

// One active edge. On each two-word orbit exponentiate the real symmetric
// matrix diag(Ea,Eb) + (π/4)(I−swap). Inactive links still enter Ea and Eb.
function free(terms,[i,j],k) {
  const next=new Map(),g=Math.PI/4;
  for(const {word,fields,z,tape} of terms) {
    const a=word[i],b=word[j],Ea=energy(fields);
    if(a===b) {
      add(next,input(word,fields,multiply(z,phase(Ea)),tape));
      continue;
    }
    const out=word.slice(),links=fields.slice();
    out[i]=b;out[j]=a;links[k]+=charges[b]-charges[a];
    const Eb=energy(links),d=(Ea-Eb)/2,r=Math.hypot(g,d),s=Math.sin(r)/r;
    const common=multiply(z,phase(g+(Ea+Eb)/2));
    add(next,input(word,fields,multiply(common,[Math.cos(r),-d*s]),tape));
    add(next,input(out,links,multiply(common,[0,g*s]),tape));
  }
  return [...next.values()];
}

function predictions(initial,edges,receiver,label,n) {
  const rows=[];
  let terms=initial;
  for(let stop=0;stop<=n;stop++) {
    const sum=terms.reduce((s,t)=>s+weight(t.z),0);
    if (Math.abs(sum-1)>1e-11) throw Error('Free release lost normalization.');
    const p=terms.reduce((s,t)=>s+(t.word[receiver]===label?weight(t.z):0),0);
    rows.push(Math.min(1,Math.max(0,p)));
    const k=stop%edges.length;
    if (stop<n) terms=free(terms,edges[k],k);
  }
  return rows;
}

export function release(mode,n=16) {
  if(!Number.isInteger(n)||n<0||n>64) throw Error('Choose a stop between 0 and 64.');
  if(mode==='pair') {
    const edges=[[0,1]],launch=[4,0],fields=[0];
    const recorded=visit([input(launch,fields)],edges[0],0);
    const open=[input([4,0],fields,[.5,-.5]),input([0,4],fields,[.5,.5])];
    const conjugate=open.map(t=>({...t,z:[t.z[0],-t.z[1]]}));
    const marked=open.map(t=>({...t,tape:[t.word]}));
    const observe=t=>predictions(t,edges,1,4,n);
    return {mode,owners:[0,16],links:[[0,16]],launch,fields,receiver:16,label:4,
      curves:{recorded:observe(recorded),unrecorded:observe(open),conjugate:observe(conjugate),marked:observe(marked)}};
  }
  if(mode!=='triple') throw Error('Unknown release.');
  const launch=[0,6,0],fields=[3,3],edges=[[2,1],[0,2]];
  const strict=visit([input(launch,fields)],edges[0],0);
  const both=visit(strict,edges[1],1);
  return {mode,owners:[0,12,16],links:[[16,12],[0,16]],launch,fields,receiver:0,label:5,
    curves:{recorded:predictions(both,edges,0,5,n),omitted:predictions(strict,edges,0,5,n)}};
}
