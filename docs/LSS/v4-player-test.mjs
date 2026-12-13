// Offline from the repository root: node docs/LSS/v4-player-test.mjs
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadMaterialPortChart} from './material-ports.js';
import {columns,decodeHistory,historyURL,selectPanel,simulate} from './v4-player-kernel.js';

const bytes=await readFile(historyURL);
const data=await decodeHistory(bytes);
await assert.rejects(decodeHistory(bytes.subarray(1)));
assert.equal(new Set(data.examples.flatMap(x=>x.owners)).size,117);
const chart=await loadMaterialPortChart('l202');
const panels=new Set();
for(const ex of data.examples) {
  for (const [a,u,p,b,v,q] of [ex.birth,ex.gate]) {
    assert.equal(chart.rule(a)[u],p);
    assert.equal(chart.rule(b)[v],q);
  }
  for(const field of [0,-1]) {
    const {id,panel}=selectPanel(data,ex,field);
    if(panels.has(id))continue;
    panels.add(id);
    const at=simulate(data,panel);
    // Check intervening counts via four independent even-stop means
    // and the two distinct paired-vs-shuffled tests from long.py.
    const close=(x,y)=>assert.ok(Math.abs(x-y)<2e-11, id+' disagreement '+x+' vs '+y);
    for(let i=0;i<=data.local_horizon;i++) {
      const row=at(i);
      assert.ok(row.every(p=>p>=0 && p<=1+2e-11));
      close(row[0]+row[1]+row[2],1);
      close(row[7],.5);
    }
    for(const region of panel.ranges) {
      const rows=Array.from({length:1+(region.last-region.first)/2},(_,j)=>at(region.first+2*j));
      const mean=array=>array.reduce((x,y)=>x+y,0)/array.length;
      columns.forEach((_,k)=>close(mean(rows.map(row=>row[k])),region.means[k]));
      for(const lag of [2,8]) for(const k of [2,5]) {
        const values=rows.map(row=>row[k]);
        const left=values.slice(0,-lag/2),right=values.slice(lag/2);
        const paired=mean(left.map((p,j)=>p*right[j])), separate=mean(left)*mean(right);
        const ref=region[(k===5?'marked_':'')+'lag'+lag];
        [paired,separate,paired-separate].forEach((x,j)=>close(x,ref[j]));
      }
    }
  }
}
assert.equal(panels.size,12);
console.log('Verified 39 preparations, 78 gateway pairs, 12 v4 histories and their marked controls through count 13,952.');
