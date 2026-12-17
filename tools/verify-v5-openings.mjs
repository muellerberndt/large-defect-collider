// Recover conditional energies from the field records, charge differences and calibrated transfer.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {job,pin} from '../docs/LSS/v5-world-model.js';
const root=new URL('../docs/LSS/data/reciprocal_seam_v5/world/',import.meta.url);
const read=s=>readFileSync(new URL(s,root));
const json=s=>JSON.parse(read(s+'.json'));
const csv=(s,digest)=>{
  const data=read(s);
  assert.equal(createHash('sha256').update(data).digest('hex'),digest);
  return gunzipSync(data).toString().trim().split('\n').slice(1);
};
const a=json('stationary-openings'),clock=json('planck-clock'),f=json('fields/results');
const m=json('mass-motion'),reg=json('field-register'),p=json('mass-pairs'),r=json('mass-returns');
for(const z of [a,clock,m,r,p,reg,f])assert.deepEqual([z.campaign,z.manifest,z.level],[job,pin,202]);
const near=(x,y,t=1e-8)=>assert(Math.abs(x-y)<=t,`${x} vs ${y}`);
const sum=x=>x.reduce((u,v)=>u+v,0);
const G=reg.one.calibration.g[0],C=reg.one.calibration.chi[0];
// One factor relates the stored column to radians per contact on every row.
const scale=3*a.stars[0].energyEV/a.stars[0].radians;
const strict=new Map(a.allFour.map(x=>[x.home,x]));
const pending=new Set();
const input=new Map();
for(const l of csv(r.stars,r.sha256)){
  const row=l.split(',').map(Number);
  pending.add(row.slice(4,12).join());
  if(row[23]===13)input.set(row[0],row);
}
assert.equal(pending.size,46966);
assert.equal(input.size,13231);
const matches=new Map();
for(const l of csv(a.observations,a.sha256)){
  const [home,q,b,...x]=l.split(',').map(Number);
  const z=input.get(home);
  assert.deepEqual(z.slice(11,13),[q,b]);
  input.delete(home);
  const g=x.slice(0,6),[energy,n,exits]=x.slice(6);
  const group=a.stars.find(s=>s.q===q&&s.background===b);
  assert(group);
  const T=6*G+9*C*(q-b)**2;
  near(T,group.trace);
  g.forEach((v,j)=>near(v,group.lines[j],.000022));
  const theta=(T-g[1]-g[2]-g[5])/4;
  near(theta,x[9],1e-12);
  near(theta/3,x[10],1e-12);
  near(energy/scale,x[10],1e-14);
  assert.strictEqual(strict.has(home),n===4);
  if(n===4){
    const row=strict.get(home);
    assert.equal(row.neighbours.length,3);
    for(const t of row.neighbours){assert.equal(t[7],b);pending.add(t.join())}
    assert.equal(row.externalLoads.filter(v=>v!==2).length,exits);
    assert(exits>0);
  }
  if(!matches.has(group))matches.set(group,[]);
  matches.get(group).push([energy,n]);
}
assert.equal(input.size,0);
assert.equal(strict.size,727);
assert.equal(a.unresolved,33735);
for(const [group,values] of matches){
  const v=values.map(x=>x[0]).sort((x,y)=>x-y),i=Math.floor(v.length/2);
  assert.equal(v.length,group.accepted);
  assert.equal(values.filter(x=>x[1]===4).length,group.allFour);
  near((v[i]+v[v.length-1-i])/(2*scale),group.inferredEV[1]/scale,1e-14);
  near(group.energyEV/scale,group.radians/3,1e-14);
  const reverse=a.stars.find(s=>s.background===group.q&&s.q===group.background);
  near(reverse.inferredEV[1]/scale,group.inferredEV[1]/scale,1.1e-8);
  near(reverse.energyEV,group.energyEV);
}
const tag=(t,x,q)=>[t[0],x[0][0],...x.map(c=>c[1]),x[0][2],q].join();
let accepted=0;
for(const v of a.controls){
  const j=v.index;
  if(v.source==='pair'){
    const row=p.records[j];
    assert.equal(reg.pairs.rows.find(x=>x.index===j).continuous,true);
    assert.deepEqual(row.homes,v.homes);
    row.charges.forEach((q,k)=>pending.add(tag(row.times[k],row.coords[k],q)));
    near(G-row.estimates[1].higher[0],v.radians);
  }else if(v.source==='vacancy'){
    const row=reg.one.registration[j];
    pending.add(tag(row.counts[0],row.coords[0],-3));
    near(reg.one.rows.find(x=>x.index===j).base.sharp.low[0],v.radians);
  }else{
    const row=m.paths[j];
    assert.deepEqual(row.keys,v.homes);
    v.sustained.forEach((yes,k)=>{if(yes)pending.add(tag(row.times[k],row.xyz[k],row.q[k]))});
    if(!v.sustained[v.tag]){assert.equal(v.energyEV,null);continue}
    const d=Math.max(...row.q)-Math.min(...row.q);
    const w=(4*G+2*d*d*C*sum(row.x.map(Math.abs))-sum(m.reconstruction[j].estimate.gaps))/3;
    near(w,v.radians,v.allowance);
  }
  near(v.radians/v.layers,v.energyEV/scale,1e-14);
  accepted++;
}
assert.equal(accepted,24);
let scanned=0;
for(const group of f.response)for(const line of csv('fields/'+group.csv,group.sha256)){
  pending.delete(line);
  scanned++;
}
assert.equal(scanned,896813);
assert.equal(pending.size,0);
assert.equal(a.intrinsicRestEnergies.length,0);
console.log('896,813 archive reports, 13,231 phase estimates, 727 four-position matches, 24 smaller comparisons');
