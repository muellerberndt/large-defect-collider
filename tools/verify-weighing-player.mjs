// Recompute original detector protocols through the public entry point and exercise altered controls.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {experiments,runExperiment} from '../docs/LSS/player-experiments.js';
import {leptonStages,quarkStages} from '../docs/LSS/weighing-experiments.js';

const base=new URL('../docs/LSS/data/',import.meta.url);
const actualFetch=globalThis.fetch;
try{
  globalThis.fetch=async url=>new Response(await readFile(url));
  async function run(id){
    const spec=experiments.find(e=>e.id===id);
    assert.ok(spec.evidence&&!spec.cut);
    const stages=await runExperiment(spec,null,{base});
    for(const s of stages)assert.ok(s.title&&s.description&&s.rows.every(([k,v])=>k&&typeof v==='string'&&v&&!/NaN|undefined|Infinity/.test(v)));
    return stages[0].receipt;
  }
  const l=await run('lepton-recoil'),q=await run('quark-weighing');
  assert.equal(l.measurements.length,72);
  const anchor=l.measurements.filter(t=>t.mesh===64&&t.chart==='independent_charts'&&t.winding===1);
  const expected=[.51099895069,105.65337470223233,1776.91554337717,.5110780483831889,105.65335335599275,1776.9155799135938];
  anchor.forEach((t,i)=>assert.ok(Math.abs(t.MeV_c2-expected[i])<1e-7));
  assert.notDeepEqual(l.sourceRecords.clock_words[0],l.sourceRecords.clock_words[1]);
  assert.ok(l.measurements.every(t=>t.propagated_bounds_MeV_c2[0]<=t.MeV_c2&&t.MeV_c2<=t.propagated_bounds_MeV_c2[1]));
  const copy=structuredClone(l.sourceRecords);
  copy.charts.L12[32][0].spectra[0][0].beat[0][1][2]--;
  assert.throws(()=>leptonStages(copy),/lost an outcome/);
  assert.equal(q.energy.vacuum,0);assert.ok(q.zero.interval[0]<0&&q.zero.interval[1]>0);
  assert.ok(Math.abs(q.ratios.singlet.value-.951168118)<1e-8);
  assert.ok(Math.abs(q.ratios.doublet.value-.999831297)<1e-8);
  assert.equal(q.guidedRatio,1220.367);
  assert.deepEqual(q.guidedRatioInterval,[1210.802,1230.084]);
  const broken=structuredClone(q.sourceRecords);
  broken.exposures[2]=broken.exposures[1];
  assert.throws(()=>quarkStages(broken),/must double/);
  globalThis.fetch=async()=>new Response('{}');
  await assert.rejects(run('lepton-recoil'),/release|registered acquisition/);
  await assert.rejects(run('quark-weighing'),/release|registered acquisition/);
}finally{globalThis.fetch=actualFetch;}
console.log('Verified 72 recoil readings, two local clocks, six chamber energies, four dispersion profiles, phase controls and corrupt-record refusals.');
