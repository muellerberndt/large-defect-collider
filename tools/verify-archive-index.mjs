import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readIndexManifest,readIndexBoard,queryIndex,outcomeRow} from '../docs/LSS/campaign-index-core.js';
import {archiveIndexSHA256 as pin} from '../docs/LSS/archive-index-pin.js';

const assets=new URL('../docs/LSS/data/',import.meta.url),base=new URL('archive-index/',assets);
const load=async url=>new Response(await readFile(new URL(url)));
const json=async name=>JSON.parse(await readFile(new URL(name+'.json',assets),'utf8'));
const manifest=await readIndexManifest(base,{load,pin}),single=await json('repair-interventions'),rims=await json('enclosing-currents');
const fixed=await json('fixed-apertures'),archive=await json('archive-campaign'),probes=await json('probe-fixtures');
let total=0,aliases=0,lookups=0;
for(const board of ['l13','l202']){
  const idx=await readIndexBoard(manifest,board,base,{load}),domain=idx.domain;
  const records=new Set(),stations=new Set();let previous=-1;
  for(let i=0;i<domain.rows;i++){
    const r=outcomeRow(idx,i);assert(r.source>previous);previous=r.source;
    if(r.shape_class)records.add(r.record);else for(const s of r.supplemental_stations){assert(!stations.has(s));stations.add(s);}
  }
  assert.equal(records.size,archive.boards[board].census.footprints);
  assert.equal(stations.size,archive.boards[board].census.additional_reporting_stations);
  aliases+=stations.size;total+=domain.rows;
  for(const scope of ['complete','supplemental']){
    const expect=domain.counts[scope],s=single.boards[board][scope],m=rims.boards[board][scope],f=fixed.boards[board][scope];
    const run=category=>queryIndex(idx,{category,scope,pageSize:1}).total;
    assert.equal(run('all'),s.closed);assert.equal(run('motion'),m.histories_with_motion);
    assert.equal(run('one_rim'),m.histories_with_radius_one_motion);assert.equal(run('two_rim'),m.histories_with_two_rim_motion);
    assert.equal(run('hidden_motion'),f.identical_remote_shells_with_interior_motion);assert.equal(run('hidden_work'),f.identical_remote_shells_with_changed_site_gain);
    assert.equal(run('no_work_crossing'),expect.no_work_crossing);assert.equal(run('identical_remote'),f.identical_radius_two_and_three_shell_journals);
    assert.equal(run('quiet_distinguishes'),f.same_signed_currents_but_distinct_outer_shells);assert.equal(run('closed_rematch'),s.settled_changes_histogram['0']||0);
    assert.equal(run('recoil_unmeasured'),s.closed);assert.equal(run('recoil_reference'),scope==='complete'?probes.cases.filter(p=>p.board===board).length:0);
  }
  for(const c of Object.values(single.boards[board].cases)){
    const result=queryIndex(idx,{identity:'source',key:String(c.source)});assert.equal(result.total,1);
    const r=result.rows[0],s=c.readings;assert.equal(r.partner,c.partner);assert.equal(r.record,c.component);
    assert.equal(r.site_delta,s.added_strict-s.removed_strict);assert.equal(r.bond_delta,s.bond_work_delta_half_gaps);
    assert.equal(r.changed_appointments,s.changed_appointments);lookups++;
  }
  for(const c of [...Object.values(rims.boards[board].cases),...Object.values(fixed.boards[board].cases)]){
    const row=queryIndex(idx,{identity:'source',key:String(c.source)}).rows[0];
    assert(row);assert.equal(row.partner,c.partner);assert.equal(row.record,c.component??c.station);
    if(c.readings){assert.equal(row.two_rim_hops,c.readings.hops_witnessed_both_radii);assert.equal(row.negative_hops,c.readings.negative_hops);}
    if(c.fixed_apertures){assert.equal(row.changed_r2_reporters,c.fixed_apertures[1].changed_shell_reporters);assert.equal(row.changed_r3_reporters,c.fixed_apertures[2].changed_shell_reporters);}
    lookups++;
  }
  const pages=queryIndex(idx,{sort:'two_rim',direction:'desc',scope:'complete',category:'two_rim',pageSize:8});
  assert(pages.rows.every((r,i,a)=>i===0||r.two_rim_hops<=a[i-1].two_rim_hops));
  console.log(board,domain.rows,'forming sources,',records.size,'complete footprints,',stations.size,'additional stations, all census filters agreed.');
}
assert.equal(total,621942);assert.equal(aliases,2321);
console.log('Verified every column-shard checksum, '+lookups+' independent witness lookups, complete released domains and filtered counts.');
