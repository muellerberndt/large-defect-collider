// Verify the public catalogue's custody and the independent browser calculation.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve, dirname, sep} from 'node:path';
import {runGaugeChecks} from '../docs/LSS/evidence-gauge.js';
import {runCausalChecks} from '../docs/LSS/evidence-causal.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read=path=>readFileSync(resolve(root,path));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const manifest=JSON.parse(read('docs/data/evidence/catalogue-v1.json'));
assert.equal(manifest.schema,'ldc.evidence-catalogue.v1');
const page=read('docs/evidence.html').toString();
const ids=manifest.evidence.map(entry=>entry.id);
assert.equal(new Set(ids).size,ids.length);
assert.deepEqual(ids,Array.from({length:13},(_,i)=>'E'+String(i+1).padStart(2,'0')));
for(const entry of manifest.evidence){
  assert.ok(page.includes('id="'+entry.id+'"'),entry.id);
  assert.ok(entry.scope&&entry.what&&entry.instructions,entry.id);
  for(const link of entry.links){
    assert.ok(page.includes(link.url.replaceAll('&','&amp;')),link.url);
    if(link.commit)assert.match(link.url,new RegExp('/blob/'+link.commit+'/'));
    if(link.revision==='this-release'){
      assert.ok(resolve(root,link.path).startsWith(resolve(root,'docs')+sep));
      const bytes=read(link.path);
      assert.equal(bytes.length,link.bytes,link.path);
      assert.equal(digest(bytes),link.sha256,link.path);
      assert.deepEqual(manifest.local_downloads[link.path],{sha256:link.sha256,bytes:link.bytes});
    }
  }
}
assert.match(page,/id="gauge-run"/);
assert.match(page,/id="gauge-control"/);
assert.match(page,/id="gauge-export"/);
for(const name of ['gauge_route_checks.json','field_refinement_checks.json']){
  const result=JSON.parse(read('docs/data/evidence/checks/'+name));
  const source=name==='gauge_route_checks.json'?'gauge_route_check.py':'field_refinement_check.py';
  assert.equal(result.script_sha256??result.source_sha256,digest(read('docs/data/evidence/checks/'+source)));
}
const exact=JSON.parse(read('docs/data/evidence/checks/gauge_route_checks.json'));
const fresh=runGaugeChecks();
assert.equal(fresh.status,'PASS');
assert.equal(fresh.current.linear_rank,exact.current.linear_rank);
assert.equal(fresh.current.unordered_brackets,exact.current.unordered_brackets_checked);
assert.equal(fresh.current.commutator_rank,exact.current.commutator_span_rank);
assert.equal(fresh.inner_action.proper_maps,exact.inner_rotations.proper_maps);
assert.equal(fresh.inner_action.covariance_identities,exact.inner_rotations.exact_current_covariance_identities);
assert.equal(fresh.inner_action.maximum_word_length,exact.inner_rotations.maximum_vertex_word_length);
assert.deepEqual(fresh.current.sum_diagonal,exact.current.sum_diagonal);
assert.equal(fresh.discrete.kernel_order,exact.kernel_and_exterior.kernel_order);
assert.deepEqual(fresh.discrete.kernel,exact.kernel_and_exterior.kernel_in_Z3_times_Z2_times_Z6);
assert.deepEqual(fresh.discrete.chiral_anomaly_free_packets.map(p=>p.dimension),exact.kernel_and_exterior.chiral_anomaly_free_nonempty_subsets.map(p=>p.dimension));
assert.ok(Math.max(...Object.values(fresh.residuals))<fresh.tolerance);
const control=runGaugeChecks({sameFrame:true});
assert.equal(control.status,'CONTROL REJECTED AS EXPECTED');
assert.equal(control.current.linear_rank,exact.negative_control.same_triplet_frame_linear_rank);
assert.equal(control.current.rank_after_first_brackets,exact.negative_control.same_frame_rank_after_adding_first_commutators);
assert.notEqual(control.current.linear_rank,fresh.current.linear_rank);
const graph=JSON.parse(read('docs/data/evidence/checks/observer_graph_l1.json'));
const causal=runCausalChecks(graph);
const causalExact=JSON.parse(read('docs/data/evidence/checks/causal_embedding_checks.json'));
assert.equal(causal.status,'PASS');
assert.deepEqual(causal.level_1,causalExact.level_1);
assert.deepEqual(causal.diamond_control,causalExact.diamond_control);
assert.deepEqual(causal.rejected_controls,causalExact.rejected_controls);
assert.equal(causal.source_archive_sha256,causalExact.source_archive_sha256);
assert.match(page,/id="causal-run"/);
assert.match(page,/id="causal-export"/);
const navigation=read('docs/LSS/player-shell.js').toString();
const added="    ['Evidence','evidence.html','Open executable evidence, export instructions, immutable sources and independent finite checks.'],\n";
assert.ok(navigation.includes(added));
assert.equal(navigation.split(added).length,2,'Evidence navigation appears exactly once.');
if(process.argv.includes('--baseline')){
  const original=Buffer.from(navigation.replace(added,''));
  const originalBlob=createHash('sha1').update(Buffer.from('blob '+original.length+'\0')).update(original).digest('hex');
  assert.equal(originalBlob,'0298efe59c4a958988d9712951d7bfb66ea84ba0','Baseline audit: navigation has only the intended addition.');
}
console.log('Verified 13 evidence entries, '+Object.keys(manifest.local_downloads).length+' SHA-bound downloads, numerical/exact gauge agreement, same-frame negative control and all 477,753 causal pairs with exact margins.');
