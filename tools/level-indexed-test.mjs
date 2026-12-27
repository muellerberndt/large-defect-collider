import assert from 'node:assert/strict';
import fs from 'node:fs';
import {address,attachExtended,decodeInputs,runExperiment,makeReplay,checkReplay,experiments,arms,forecast} from '../docs/kernel/level-indexed/experiments.js';

const raw=fs.readFileSync(new URL('../docs/kernel/level-indexed/inputs.json',import.meta.url));
const data=decodeInputs(raw);
attachExtended(data,fs.readFileSync(new URL('../docs/kernel/level-indexed/extended.json',import.meta.url)));
raw[10]^=1;
assert.throws(()=>decodeInputs(raw),/changed/);
const pair = {};
for(const id of Object.keys(experiments)){
  pair[id]=[];
  for(const arm of arms(id)){
    const result=runExperiment(data,id,arm), {summary:s,books,track}=result;
    pair[id].push(s);
    const replay=makeReplay(s,1,track.length||books[1].length-1);
    checkReplay(replay,result);
    assert.throws(()=>checkReplay({...replay,frame:replay.frame+1},result));
    assert.throws(()=>checkReplay({...replay,summary:{...s,payments:s.payments+1}},result));
    if(id==='boundary') {
      assert.equal(s.comparison[0].latest,arm==='wide'?900:899);
      assert.deepEqual(address(data.openings[arm==='wide'?'wide':'receipt'],s.comparison[1].from), [arm==='wide'?'1':'2',0]);
      assert.equal(s.payments,arm==='wide'?106317854:6643230);
      continue;
    }
    if(!s.pair)continue;
    assert.equal(s.doorSHA256,pair[id][0].doorSHA256);
    if(id==='neighbours'){
      assert.deepEqual([books[0][6].labels,books[1][7].labels],arm==='ordinary'?[18,18]:[2,2]);
    }
  }
}
assert.deepEqual(pair.deadline.map(s=>[s.readers[0].first,s.ack]),[[76,79],[78,81]]);
assert.deepEqual(pair.receipt[0].readers.map(r=>r.page),[{writer:0,credit:61},{writer:5,credit:64}]);
assert.deepEqual(pair.receipt.map(s=>s.ack),[65,null]);
assert.deepEqual(pair.neighbours.map(s=>s.ack),[6,null]);
assert.deepEqual(pair.flight.slice(0,3).map(s=>s.payments),[1326,1703,0]);
assert.deepEqual(pair.sphere.map(s=>s.payments),[1369,5969,0]);
assert.equal(pair.flight[0].visited,337);
assert.deepEqual(pair.flight[0].readers.map(r=>r.forecast.tests),[7,4]);
const archive=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2])):null;
let both=0,eligible=0,rejected=0,doors=0,echoDifferences=0;
const pass=(a,key)=>a.every(r=>r.forecast[key]===true);
for(const str of Object.keys(data.held)){
  const seed=Number(str), results={};
  if(seed>=64032) continue;
  for(const arm of arms('flight')){
    const {summary:s,books}=runExperiment(data,'flight',arm,seed);
    const expected=archive?.held[seed-64000][s.grant];
    if(arm==='remote')continue;
    results[arm]=s.readers;
    for(const [i,r] of s.readers.entries()){
      const f=r.forecast;
      if(archive){
        const ref=expected[i?'Bea':'Ada'];
        assert.equal(ref.received,r.credits);
        assert.deepEqual(ref.returns,r.returns);
        assert.deepEqual(ref.incoming,f.gateways);
        assert.deepEqual(ref.between,f.gaps);
        assert.equal(ref.tests.joint,f.joint);
        assert.equal(ref.tests.doors,f.pass);
      }
      // Delete every later event, including the next debit. Fixed readings must stay identical.
      if(f.joint!=null){
        const prefix=books[i].slice(0,books[i].findIndex(e=>e.tick===i+6)+1);
        assert.equal(forecast(prefix,i,i+6).joint,f.joint);
      }
    }
  }
  const {single,double,blank}=results;
  assert.ok(blank.every(r=>!r.credits && r.forecast.joint===null));
  if(pass(single,'pass')) doors++;
  if(pass(single,'joint')){
    both++;
    if(double.every(r=>r.forecast.joint!==null)){
      eligible++;
      if(!pass(double,'joint')) rejected++;
      else if(JSON.stringify(single[0].returns[0])!==JSON.stringify(double[0].returns[0]))echoDifferences++;
    }
  }
  if(seed===64018){
    for(const i of [0,1]){
      for(const k of ['gateways','gaps'])assert.deepEqual(single[i].forecast[k].slice(i,i+5),double[i].forecast[k].slice(i,i+5));
    }
    assert.deepEqual([single[0].returns[0],double[0].returns[0]],[[3,1],[3,0]]);
  }
}
assert.deepEqual([doors,both,eligible,rejected],[11,7,6,4]);
const echo=process.argv[3]?JSON.parse(fs.readFileSync(process.argv[3])):null;
const rejectedBy=[0,0,0];
for(let seed=64032;seed<=64095;seed++){
  const rows={};
  for(const arm of arms('flight')){
    const {summary:s,books}=runExperiment(data,'flight',arm,seed);
    const readings=s.beaDirect.map(e=>[e.tick,e.firstPort,e.received]);
    if(echo) assert.deepEqual(readings,echo.held[seed-64032][arm].frames);
    rows[arm]={readings,book:books[1]};
    if(arm!=='double') assert.ok(s.beaDirect.every(e=>e.match));
    else{
      const j=s.beaDirect.findIndex(e=>!e.match);
      for(const [i,cut] of [1,2,Infinity].entries()) if(j>=0 && j<cut) rejectedBy[i]++;
    }
  }
  assert.deepEqual(rows.single,rows.remote);
}
assert.deepEqual(rejectedBy,[41,63,64]);
console.log('Verified 399 runs, including full native arrays.',{doors,both,eligible,rejected,echoDifferences,rejectedBy});
