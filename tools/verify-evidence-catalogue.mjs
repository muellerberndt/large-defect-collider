// Verify the public catalogue's custody and the independent browser calculation.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {resolve, dirname, sep} from 'node:path';
import {runGaugeChecks} from '../docs/LSS/evidence-gauge.js';
import {runCausalChecks} from '../docs/LSS/evidence-causal.js';
import {classifyOccupation,runRepresentationChecks} from '../docs/LSS/evidence-representation.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read=path=>readFileSync(resolve(root,path));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const manifest=JSON.parse(read('docs/data/evidence/catalogue-v1.json'));
assert.equal(manifest.schema,'ldc.evidence-catalogue.v1');
const page=read('docs/evidence.html').toString();
const ids=manifest.evidence.map(entry=>entry.id);
assert.equal(new Set(ids).size,ids.length);
assert.deepEqual(ids,Array.from({length:22},(_,i)=>'E'+String(i+1).padStart(2,'0')));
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
const representationExact=JSON.parse(read('docs/data/evidence/checks/representation_readout_checks.json'));
const representation=runRepresentationChecks();
assert.equal(representation.status,'PASS');
assert.equal(representationExact.script_sha256,digest(read('docs/data/evidence/checks/representation_readout_check.py')));
assert.deepEqual(representation.charge_spectrum,representationExact.charge_spectrum);
assert.deepEqual(representation.selected_packet.six_Y_spectrum,representationExact.selected_packet.six_Y_spectrum);
assert.equal(representation.selected_packet.dimension,representationExact.selected_packet.dimension);
assert.equal(representation.joint_basis_states_checked,representationExact.constructed_selective_instrument.joint_basis_states_checked);
assert.equal(representation.matrix_unit_maps_checked,16*representationExact.constructed_selective_instrument.matrix_units_per_outcome_checked);
for(const sector of representation.sectors){
  const exactSector=representationExact.sector_checks.find(s=>s.six_Y===sector.six_Y);
  assert.ok(exactSector,'Missing exact charge sector '+sector.six_Y);
  assert.equal(sector.dimension,exactSector.rank);
}
assert.equal(classifyOccupation(9).Y,'1/6');
assert.equal(classifyOccupation(9).representation,'(3,2)');
assert.equal(classifyOccupation(0).neutral_multiplicity_unresolved,true);
assert.equal(classifyOccupation(31).six_Y,0);
assert.throws(()=>runRepresentationChecks({pointerBits:3}),/collide/);
assert.throws(()=>runRepresentationChecks({controlWeights:[-1,-2,-2,3,3]}),/encode/);
assert.throws(()=>classifyOccupation(32),/five-bit/);
assert.throws(()=>classifyOccupation(1.5),/five-bit/);
assert.match(page,/id="representation-run"/);
assert.match(page,/id="representation-export"/);
assert.match(page,/id="representation-occupation"/);
const protocol=JSON.parse(read('docs/data/evidence/checks/observer_protocol_checks.json'));
assert.equal(protocol.checker_sha256,digest(read('docs/data/evidence/checks/observer_protocol_check.py')));
assert.equal(protocol.input_sha256,digest(read('docs/data/evidence/checks/observer_protocol_inputs.json')));
assert.equal(protocol.retained_public_bank_gzip_sha256,digest(read('docs/data/evidence/checks/observer_protocol_public_records.json.gz')));
const bulk=JSON.parse(read('docs/data/evidence/checks/bulk_dictionary_checks.json'));
assert.equal(bulk.source_sha256,digest(read('docs/data/evidence/checks/bulk_dictionary_check.py')));
assert.equal(bulk.mesh_helper_sha256,digest(read('docs/data/evidence/checks/field_refinement_check.py')));
// E17-E22: each retained receipt names the SHA-256 of the sources that wrote it, and of its record payloads.
const checks=name=>read('docs/data/evidence/checks/'+name);
const replayReceipts={
  'strict_pair_protocol_checks.json':{script_sha256:'strict_pair_protocol_check.py',export_script_sha256:'native_cohort_export.mjs'},
  'field_cohort_checks.json':{script_sha256:'field_cohort_check.py',export_script_sha256:'native_cohort_export.mjs'},
  'order_intervals_checks.json':{script_sha256:'order_intervals_check.py',export_script_sha256:'order_intervals_export.mjs',matched_script_sha256:'order_intervals_matched.mjs'},
  'signed_pulses_checks.json':{script_sha256:'signed_pulses_check.py',probe_script_sha256:'signed_pulses_probe.mjs'},
  'source_phase_checks.json':{script_sha256:'source_phase_check.py',export_script_sha256:'native_cohort_export.mjs'},
  'charge_camera_checks.json':{script_sha256:'charge_camera_check.py',current_algebra_helper_sha256:'gauge_route_check.py'},
};
for(const [receipt,bindings] of Object.entries(replayReceipts)){
  const result=JSON.parse(checks(receipt));
  for(const [field,source] of Object.entries(bindings))assert.equal(result[field],digest(checks(source)),receipt+' '+field);
  const bundle=JSON.parse(checks(receipt.replace(/_checks\.json$/,'_bundle_manifest.json')));
  assert.equal(bundle.files[receipt].sha256,digest(checks(receipt)),receipt+' in its bundle manifest');
  for(const [name,identity] of Object.entries(bundle.files))assert.equal(identity.sha256,digest(checks(name)),name);
}
const pairs=JSON.parse(checks('strict_pair_protocol_checks.json'));
assert.equal(digest(gunzipSync(checks('strict_pair_branch_records.json.gz'))),pairs.branch_records_sha256);
assert.equal(digest(gunzipSync(checks('strict_pair_charge_records.json.gz'))),pairs.charge_records_sha256);
assert.equal(pairs.total_branch_records,37464);
assert.equal(pairs.total_local_charge_records,56196);
const intervals=JSON.parse(checks('order_intervals_checks.json'));
assert.equal(digest(gunzipSync(checks('order_intervals_matched.json.gz'))),intervals.matched_endpoint_comparison.matched_output_sha256);
const camera=JSON.parse(checks('charge_camera_checks.json'));
assert.deepEqual(camera.records.level2_gateways,{abstained:69,quiet_zero:391,strict_unit:12,strict_zero:8});
const navigation=read('docs/LSS/player-shell.js').toString();
const added="    ['Evidence','evidence.html','Open executable evidence, export instructions, immutable sources and independent finite checks.'],\n";
assert.ok(navigation.includes(added));
assert.equal(navigation.split(added).length,2,'Evidence navigation appears exactly once.');
if(process.argv.includes('--baseline')){
  const original=Buffer.from(navigation.replace(added,''));
  const originalBlob=createHash('sha1').update(Buffer.from('blob '+original.length+'\0')).update(original).digest('hex');
  assert.equal(originalBlob,'0298efe59c4a958988d9712951d7bfb66ea84ba0','Baseline audit: navigation has only the intended addition.');
}
console.log('Verified 22 evidence entries, '+Object.keys(manifest.local_downloads).length+' SHA-bound downloads, gauge and pointer agreement with exact Python, all 477,753 causal pairs, retained protocol/bulk source identities and the E17–E22 receipt, record and comparison digests.');
