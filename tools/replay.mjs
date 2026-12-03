#!/usr/bin/env node
/** Read a measured footprint from the shipped catalogue and replay its primary load service in Rust/Wasm. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {followFormation} from '../docs/LSS/material-follow.js';
import {loadMaterialPortChart} from '../docs/LSS/material-ports.js';
import {observerStations, observerStage, observerStageKeys} from '../docs/LSS/native-observer.js';
import {replayWindow, screenPoint} from '../docs/LSS/replay-data.js';
import {join, resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';

const root = fileURLToPath(new URL('../docs/LSS/', import.meta.url));
const help = `Replay registered Reciprocal Seam v3 formations, settled contours and terminal bookings.

  node tools/replay.mjs --board l13 --id 1719147
  node tools/replay.mjs --board l202 --id 4293383343 --id 4290841757
  node tools/replay.mjs --board l202 --id 4293383343 --observer 1431127787
  node tools/replay.mjs --board l202 --verify-sample 100

--contacts        Include corroborated later ordinary service records for each strict seam.
--observer        Focus on one station offset or full address. Also accepts source, partner or receiver
                  relative to each seam. Prints the local register and separately sourced comparisons.
--id              Complete footprint ID on this board. Repeat for a batch.
--verify-sample   Check N distinct real footprints distributed across the board's shards.
--board           l13 or l202. Defaults to l13.
--assets          Static LSS asset directory. Defaults to this checkout's docs/LSS.
--help            Show this usage.

The command runs offline and emits JSON Lines. Native offsets and exact decimal full
addresses identify stations. Formation rank is an appointment dependency depth.
Terminals follow settlement. A pair of successive output records can describe
independent events. No universal tick or unobserved trajectory is inferred.`;

function check(condition, message) {
  if (!condition) throw new Error(message);
}
function number(text) {
  check(/^\d{1,12}$/.test(text) && Number.isSafeInteger(Number(text)), 'Enter a nonnegative integer ID or count.');
  return Number(text);
}
function argumentsFor(input) {
  const options = {root, board:'l13', ids:[], sample:null,contacts:input.includes('--contacts')};
  input=input.filter(arg=>arg!=='--contacts');
  for (let i=0;i<input.length;i+=2) {
    const [arg,value] = input.slice(i,i+2);
    check(value !== undefined, 'Missing argument for '+arg);
    if (arg==='--board') options.board=value;
    else if (arg==='--id') options.ids.push(number(value));
    else if (arg==='--verify-sample') options.sample=number(value);
    else if (arg==='--observer') options.observer=value;
    else if (arg==='--assets') options.root=resolve(value);
    else throw new Error('Unknown option '+arg);
  }
  check(['l13','l202'].includes(options.board), 'Supported boards are l13 and l202.');
  check(options.ids.length > 0 || options.sample > 0, 'Supply --id or --verify-sample (or --help).');
  if (options.observer !== undefined) {
    check(options.ids.length > 0 && options.sample === null, 'Use --observer with one or more --id values.');
    check(['source','partner','receiver'].includes(options.observer) || /^\d{1,160}$/.test(options.observer),
      'Enter a native station offset, a full decimal address, source, partner or receiver.');
  }
  return options;
}
function query(db, sql, parameters) {
  const statement=db.prepare(sql);
  try {
    statement.bind(parameters);
    const records=[];
    while(statement.step()) records.push(statement.getAsObject());
    return records;
  } finally {statement.free();}
}
function eventRecords(db, kernel, board, id, base, release, shard) {
  const where=' WHERE board=? AND component_id=?';
  const records=(table, order) => query(db,'SELECT * FROM '+table+where+(order?' ORDER BY '+order:''),[board,id]);
  const footprint=records('footprints')[0];
  check(footprint,`Unknown footprint ${board}/${id}.`);
  const events=[];
  const event=(type,fields)=>events.push({event:type,board,component_id:id,...fields});
  const station=offset=>offset===null?null:{offset,address:(base+BigInt(offset)).toString()};
  const seams=records('seams','formation_rank,first_offset,first_slot');
  const faces=records('faces','face_id');
  const outcomes=records('seam_dispositions','source_offset');
  const deliveries=records('deliveries','receiver_offset');
  const contours=new Map(records('transport','receiver_offset').map(row=>[row.receiver_offset,row]));
  const origins=new Map();
  const sums=new Map();
  check(footprint.edges===seams.length && footprint.faces===faces.length && outcomes.length===seams.length,
    'Release does not reconcile a complete footprint.');
  check(footprint.third_receipts===deliveries.length && contours.size===deliveries.length,
    'Third-observer or contour coverage differs from the footprint ledger.');
  event('footprint',{release,expanded_shard_sha256:shard.sha256,readings:footprint,
                     anchor:station(footprint.anchor_offset)});
  let bondSum=0;
  for (const s of seams) {
    const sign=s.seam_sign;
    check((sign===1 || sign===-1) && s.first_offset<s.second_offset && s.formation_rank>0 &&
          !origins.has(s.first_offset), 'Invalid strict seam receipt.');
    origins.set(s.first_offset,s.second_offset);
    // Published sign is first site's incoming sharp load minus one. Enrolled
    // contrasting endpoints each settle to a single in the audited native ledger.
    const before=[1+sign,1-sign];
    const kind=kernel.native_service_kind(...before,1);
    const after=[0,1].map(side=>kernel.native_service_after(...before,1,side));
    check(kind===2 && after[0]===1 && after[1]===1 && before[0]+before[1]===after[0]+after[1],
      'Rust native sharp-load rule differs from the settled strict service.');
    sums.set(s.left_face_id,(sums.get(s.left_face_id)||0)+sign);
    sums.set(s.right_face_id,(sums.get(s.right_face_id)||0)-sign);
    bondSum+=s.bond_work_half_gaps;
    event('formation',{rank:s.formation_rank,source:station(s.first_offset),partner:station(s.second_offset),
      native_slots:[s.first_slot,s.second_slot],seam_sign:sign,
      incoming_sharp_loads_from_signed_receipt:before,kernel_post_service_loads:after,
      published_settled_loads:[1,1],site_work_gaps:1,bond_work_half_gaps:s.bond_work_half_gaps,
      subsequent_quiet_endpoint_appointments:[s.first_later_quiet_contacts,s.second_later_quiet_contacts]});
  }
  check(footprint.site_work_gaps===seams.length && footprint.bond_work_half_gaps===bondSum, 'Formation work totals disagree.');
  check(sums.size===faces.length && faces.every(f=>sums.get(f.face_id)===f.curl) &&
    faces.reduce((sum,f)=>sum+f.curl,0)===footprint.curl_sum,'Signed face reconstruction differs.');
  event('settled_footprint',{faces:faces.map(f=>({face_id:f.face_id,reading:f.curl})),
                            outer_signed_sum:footprint.curl_sum});
  const third=new Map();
  for (const d of outcomes) {
    check(origins.get(d.source_offset)===d.partner_offset,'Terminal source differs from strict partners.');
    if(d.disposition==='third_in_core')third.set(d.source_offset,d);
    event('terminal_disposition',{source:station(d.source_offset),partner:station(d.partner_offset),
      receiver:station(d.receiver_offset),disposition:d.disposition,source_terminal_status:d.source_terminal_status,
      partner_terminal_status:d.partner_terminal_status,receiving_port:d.receiver_slot,incoming_byte:d.incoming_byte});
  }
  check(third.size===deliveries.length,'Mismatched number of observable bookings.');
  for (const d of deliveries) {
    const link=third.get(d.source_offset), t=contours.get(d.receiver_offset);
    check(link?.receiver_offset===d.receiver_offset && link.partner_offset===d.partner_offset &&
          link.receiver_slot===d.receiver_slot && origins.get(d.source_offset)===d.partner_offset &&
          t?.source_offset===d.source_offset && t.partner_offset===d.partner_offset &&
          d.incoming_byte===16+2*d.raw_active+d.corrected_active && link.incoming_byte===d.incoming_byte,
          'Source, partner, receiving byte or contour booking differs.');
    event('third_observer_reading',{source:station(d.source_offset),partner:station(d.partner_offset),
      receiver:station(d.receiver_offset),active_axis:d.active_axis,partner_axis:d.partner_axis,
      raw_sign_bits:[d.raw_active,d.raw_partner],corrected_sign_bits:[d.corrected_active,d.corrected_partner],
      chart:d.chart,trial:d.trial,incoming_byte:d.incoming_byte,
      forming_faces:[[t.source_left_face,t.source_left_curl],[t.source_right_face,t.source_right_curl]],
      receiving_faces:[0,1,2].map(i=>[t['receiver_face_'+i],t['receiver_curl_'+i]]),
      covered_receiver_faces:t.covered_faces,face_comparison:t.outcome,
      source_perimeter:t.source_star_sum,receiver_perimeter:t.receiver_star_sum,perimeter_comparison:t.star_comparison});
  }
  return events;
}

async function run(options) {
  const home=options.root;
  const manifest=JSON.parse(readFileSync(join(home,'data/catalogue/catalogue.json'),'utf8'));
  check(manifest.format===1,'Unsupported catalogue artifact.');
  const board=manifest.meta.boards.find(b=>b.id===options.board);
  const shards=manifest.parts.filter(p=>p.board===options.board).sort((a,b)=>a.first-b.first);
  const base=BigInt(board.address_base);
  const mod=new WebAssembly.Module(readFileSync(join(home,'engine/lss.wasm')));
  check(WebAssembly.Module.imports(mod).length===0,'Unexpected Wasm imports.');
  const kernel=new WebAssembly.Instance(mod).exports;
  check(kernel.abi_version()===1,'Unsupported Rust WebAssembly ABI.');
  const localRequire=createRequire(import.meta.url);
  const initSqlJs=localRequire(join(home,'vendor/sql-wasm.js'));
  const SQL=await initSqlJs({wasmBinary:readFileSync(join(home,'vendor/sql-wasm.wasm'))});
  let activeDb=null, opened=null;
  const shardDb=part=>{
    if (activeDb && part===opened) return activeDb;
    activeDb?.close(); activeDb=null;
    check(part.file===part.file.replace(/[\\/]/g,''),'Invalid measurement filename.');
    const blob=readFileSync(join(home,'data/catalogue',part.file));
    check(blob.length===part.bytes,'Incomplete compressed shard.');
    const raw=gunzipSync(blob);
    check(raw.length===part.expanded && createHash('sha256').update(raw).digest('hex')===part.sha256,
          'Expanded measurement shard failed its registered digest.');
    activeDb=new SQL.Database(raw);opened=part;return activeDb;
  };
  const localLoad=async url=>new Response(readFileSync(fileURLToPath(url)));
  const wiring={base:pathToFileURL(join(home,'data/native-wiring')+'/'),load:localLoad};
  const replay={base:pathToFileURL(join(home,'data/screen-replay')+'/'),load:localLoad};
  const materialChart=options.observer === undefined ? null : await loadMaterialPortChart(board.id,
    {base:pathToFileURL(join(home,'data')+'/'),load:localLoad});
  const numericObserver=options.observer && /^\d+$/.test(options.observer);
  let fixedObserver=null;
  if (numericObserver) {
    const key=BigInt(options.observer);
    fixedObserver=Number(key>=base?key-base:key);
    check(screenPoint(board.id,fixedObserver)?.x!=null, 'Station lies outside this board’s archived address chart.');
  }
  async function nativeViews(id, events) {
    const window=await replayWindow({board:board.id,component_id:id,radius:2,limit:1},replay);
    const record=window.rows[0];
    const births=events.filter(row=>row.event==='formation');
    const dispositions=new Map(events.filter(row=>row.event==='terminal_disposition').map(row=>[row.source.offset,row]));
    check(record?.component_id===id && record.seams.length===births.length,'Catalogue and native replay footprint differ.');
    const role=options.observer;
    for(const seam of record.seams) {
      const birth=births.find(row=>row.source.offset===seam.source_offset);
      check(birth?.partner.offset===seam.partner_offset && birth.rank===seam.formation_rank && birth.seam_sign===seam.seam_sign,
        'Catalogue and native observer views disagree on the formation.');
      const terminal=dispositions.get(seam.source_offset);
      check(terminal?.disposition===seam.disposition && (terminal.receiver?.offset??null)===seam.receiver_offset &&
        terminal.incoming_byte===seam.incoming_byte,'Catalogue and native observer views disagree on the booking.');
      const station=numericObserver?fixedObserver:seam[role+'_offset'];
      const context={event:'native_observer_replay',release:manifest.release,board:board.id,component_id:id,
        forming_source_offset:seam.source_offset,station_offset:station,station_address:station==null?null:(base+BigInt(station)).toString()};
      if (station==null) {
        console.log(JSON.stringify({...context,roles:[],stages:[],coverage:'no registered '+role+' for this seam'}));
        continue;
      }
      const trace=await followFormation(board.id,seam,wiring);
      const roles=observerStations(seam,trace).find(n=>n.offset===station)?.roles??[];
      const stages=observerStageKeys(trace).map(key=>observerStage(seam,trace,station,key,terminal));
      const ports=materialChart(station);
      for (const stage of stages) {
        for (const reading of stage.local) if (Number.isInteger(reading.gateway_slot)) {
          reading.material_port=ports?.[reading.gateway_slot]??null;
        }
        for (const comparison of stage.comparisons) if (Number.isInteger(comparison.gateway_slot)) {
          comparison.material_port=materialChart(comparison.peer_offset)?.[comparison.gateway_slot]??null;
        }
      }
      console.log(JSON.stringify({...context,roles,material_ports_by_gateway_slot:ports,stages}));
    }
  }
  async function contactRows(event) {
    const [first,second]=event.subsequent_quiet_endpoint_appointments;
    return followFormation(board.id,{source_offset:event.source.offset,partner_offset:event.partner.offset,formation_rank:event.rank,
      seam_sign:event.seam_sign,first_later_quiet_contacts:first,second_later_quiet_contacts:second},wiring);
  }
  let checked=0, formations=0, deliveries=0, quietReadings=0, fingerprints=new Set();
  try {
    for(const id of options.ids) {
      const shard=shards.find(part=>id>=part.first && id<=part.last);
      check(shard,`Unknown footprint ${options.board}/${id}.`);
      const events=eventRecords(shardDb(shard),kernel,board.id,id,base,manifest.release,shard);
      if (options.observer !== undefined) {await nativeViews(id,events);continue;}
      for(const e of events) {
        console.log(JSON.stringify(e));
        if(options.contacts && e.event==='formation') {
          const trace=await contactRows(e);
          console.log(JSON.stringify({event:'ordinary_services_by_endpoint',board:board.id,component_id:id,...trace}));
        }
      }
    }
    if(options.sample!==null) {
      const sample=options.sample;
      check(sample>=1 && sample<=board.footprints,'Sample count outside this archived board.');
      let part=0,start=0;
      for(let j=0;j<sample;j++) {
        const ordinal=Math.floor((j+0.5)*board.footprints/sample);
        while(ordinal>=start+shards[part].count){start+=shards[part].count;part++;}
        const sh=shards[part], db=shardDb(sh);
        const [row]=query(db,'SELECT component_id FROM footprints WHERE board=? ORDER BY component_id LIMIT 1 OFFSET ?',
                          [board.id,ordinal-start]);
        check(row,'Missing sampled station record.');
        const events=eventRecords(db,kernel,board.id,row.component_id,base,manifest.release,sh);
        if(options.contacts) for(const event of events.filter(e=>e.event==='formation')) {
          quietReadings+=(await contactRows(event)).later.length;
        }
        checked++;
        fingerprints.add(sh.sha256);
        formations+=events.filter(e=>e.event==='formation').length;
        deliveries+=events.filter(e=>e.event==='third_observer_reading').length;
      }
      console.log(JSON.stringify({event:'verified_finite_sample',release:manifest.release,board:board.id,
        distinct_footprints:checked,strict_formations:formations,third_readings:deliveries,
        ...(options.contacts?{later_endpoint_receipts_checked:quietReadings}:{}), distinct_checked_shards:fingerprints.size,selection:'midpoints of equally spaced strata in component ID order'}));
    }
  } finally {activeDb?.close();}
}

try {
  const args=process.argv.slice(2);
  if(args.includes('--help')||args.includes('-h')) console.log(help);
  else await run(argumentsFor(args));
} catch(error) {
  console.error('replay:',error.message);
  process.exitCode=1;
}
