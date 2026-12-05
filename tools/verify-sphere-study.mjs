// The saved complete-sphere study is recomputed and compared with the file the page reads.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const saved=JSON.parse(readFileSync(new URL('../docs/LSS/data/causal/sphere-study.json',import.meta.url))),tool=fileURLToPath(new URL('sphere-study.mjs',import.meta.url));
assert.deepEqual([saved.schema,saved.seed,saved.observer,saved.levels.map(l=>l.level)],['ldc.sphere-study.v1','2026120113',0,[1,2,3,4,5,6,7,8,9,10]]);
// Seal versions of observer 0. Levels 8 and 10 are the last exact versions of the archived journals.
assert.deepEqual(saved.levels.map(l=>l.observer_0.seal_version),[11,24,48,95,191,383,767,1535,3072,6143]);
assert.deepEqual(saved.levels.map(l=>l.observer_0.origins_in_its_component),[80,317,1278,5113,20430,81703,326865,1307271,5229122,20916303]);
// The census of the primary repair as the run summaries of Levels 1, 4, 8 and 10 record it.
const census=l=>[l.owners,l.strict,l.quiet,l.abstained,l.highest_rank],at=level=>saved.levels[level-1];
assert.deepEqual([1,4,8,10].map(level=>census(at(level))),[[80,3,102,15,38],[5120,218,6571,891,55],[1310720,56001,1671512,238567,67],[20971520,899851,26748911,3808518,69]]);
for(const l of saved.levels){
  const o=l.observer_0;
  // From Level 2 on the journal seals within one version of six gateways per cell width.
  if(l.level>1)assert.ok(Math.abs(o.seal_version-6*2**l.level)<=1);
  // The scaled profile has unit area, and two observers first share an origin at half their distance.
  assert.ok(Math.abs(o.new_reports_per_version_over_owners.reduce((a,b)=>a+b,0)/saved.bins-1)<.02);
  for(const p of l.agreement){
    assert.equal(p.first_shared_origin_at_version,Math.ceil(p.enrolled_distance/2));
    assert.equal(p.full_agreement_at_version,Math.max(o.seal_version,p.their_seal_version));
    // The last bin averages the final versions, where the two catalogues become equal.
    assert.ok(p.shared_fraction_of_known_origins.at(-1)>.99);
  }
  if(l.all_observers)assert.ok(l.all_observers.earliest_seal_version<=o.seal_version&&o.seal_version<=l.all_observers.latest_seal_version);
}
// The published growth tables of observer 0 on Levels 1 and 2.
assert.deepEqual(at(1).causal_interval.rows.map(r=>r.records),[1,2,6,9,15,21,32,43,62,81,109,120]);
assert.deepEqual(at(2).causal_interval.rows.map(r=>r.records),[1,2,6,10,16,22,33,44,60,76,99,122,153,184,224,264,318,372,439,506,578,653,744,836,874]);
assert.deepEqual([at(1).causal_interval.records_in_the_whole_past_at_the_seal,at(2).causal_interval.records_in_the_whole_past_at_the_seal],[396,3109]);
assert.deepEqual(at(1).charts.map(c=>[c.space,c.found,c.records]),[[2,false,120],[3,false,120]]);
// Recompute Levels 2 to 4 and Level 8 and require the saved entries.
for(const range of ['2-4','8-8']){
  const run=spawnSync(process.execPath,[tool,'--levels',range],{encoding:'utf8',maxBuffer:1<<28});
  assert.equal(run.status,0,run.stderr);
  for(const fresh of JSON.parse(run.stdout).levels){
    const {seconds:a,...mine}=fresh,{seconds:b,...theirs}=at(fresh.level);
    assert.deepEqual(mine,theirs,'level '+fresh.level);
  }
}
console.log('Verified the saved complete-sphere study against a fresh computation and the archived run summaries.');
