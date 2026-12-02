#!/usr/bin/env node
/** Run the exact same finite aperture and signed pointer records as the browser. */
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {mount,runVolumeCase,caseSummary,identify,programs,campaignKeys,frameCount,decode,confidence,shadowTrial,orientationTrial} from '../docs/LSS/campaign-volume-engine.js';

const home=fileURLToPath(new URL('../docs/LSS/',import.meta.url));
const help=`node tools/volume-campaign.mjs --case l202-depths-000 [--frame 0..4] [--cut N]
node tools/volume-campaign.mjs --shadow l202 [--variant 0..999]
node tools/volume-campaign.mjs --orientation l202 [--variant 0..999]
node tools/volume-campaign.mjs --archive l202 [--view archive|charts|field] [--cut N]
node tools/volume-campaign.mjs --all [--write] [--verify]
--case       An identical browser/CLI trial, BOARD-PROGRAM-VARIANT.
--frame      Print the central comparison and per-station counts for this frame.
--cut        Include only records delivered by this relay round (requires --frame).
--all        Run 1,184 distinct bounded 5-frame lens trials, 864 on Level 202.
             Also run 640 matched-sky pairs and 256 independent bearing surveys.
--shadow     Compare two matched, observer-indistinguishable sky illuminations.
--orientation Calibrate from signed known bearings and test a missing-reader reflection.
--archive    Return the certified central load origins, chart pair or matched remote witness.
--write      Write release summary and gzip JSON Lines for all case summaries.
--verify     Recompute all trials and verify the existing release byte-for-byte.
--assets DIR Read aperture and results from this data directory.
Programs: `+Object.keys(programs).join(', ');

const argv=process.argv.slice(2);
if(argv.includes('--help')) { console.log(help); process.exit(0); }
const opts={};
for(let i=0;i<argv.length;i++) {
  const flag=argv[i];
  if(['--all','--write','--verify'].includes(flag)) opts[flag.slice(2)]=true;
  else if (['--assets','--case','--frame','--cut','--shadow','--orientation','--variant','--archive','--view'].includes(flag)&&argv[i+1]!=null) opts[flag.slice(2)]=argv[++i];
  else throw new Error('Unknown option or missing value: '+flag);
}
function digest(bytes) {return createHash('sha256').update(bytes).digest('hex');}
function summarize(rows,boards,inputs) {
  const campaigns={};
  for(const board of ['l202','l13']) {
    const subset=rows.filter(r=>r.board===board);
    const categories={};
    for(const program of Object.keys(programs)) {
      const list=subset.filter(r=>r.program===program),est=list.filter(r=>r.maxRangeError!==null),freq={};
      for(const r of list) for(const state of r.statuses) freq[state]=(freq[state]??0)+1;
      const rates=list.filter(r=>r.radialRate!==null),passed=est.filter(r=>r.simultaneousCoverage).length;
      const max=(field)=>{const n=list.map(r=>r[field]).filter(Number.isFinite);return n.length?Math.max(...n):null;};
      categories[program]={trials:list.length,frames:list.length*frameCount,statuses:freq,
        maximumRangeError:max('maxRangeError'),maximumAngleError:max('maxAngleError'),
        recoveredPairs:list.reduce((a,r)=>a+r.pairFrames,0),coveredPairs:list.reduce((a,r)=>a+r.pairFramesCovered,0),
        maximumPairRangeError:max('maximumPairRangeError'),
        coveredSingleTrials:est.length?passed:null,assayedSingleTrials:est.length,
        rejectedR3:list.reduce((a,r)=>a+r.heldRadialRejections,0),rejectedNorm:list.reduce((a,r)=>a+r.normRejections,0),
        rejectedA4:list.reduce((a,r)=>a+r.heldAngularRejections,0),
        signedOutwardRates:rates.filter(r=>r.radialRate.bounds[0]>0).length,
        motionEstimates:rates.length,representative:list[0].key};
    }
    campaigns[board]={trials:subset.length,frames:subset.length*frameCount,apertureStations:boards[board].nodes.length,
      archivedReports:boards[board].aperture.reported,gateways:boards[board].aperture.edges.length,categories};
  }
  return {format:1,construction:'signed radial modes and calibrated angular readers with explicit native relay',
    conditions:'Five acquisition epochs per independently seeded trial. Simultaneous bounds are conditional on independent Bernoulli readouts and the declared linear instrument.',
    confidence,trials:rows.length,frames:frameCount*rows.length,totalPointerExposures:rows.reduce((a,r)=>a+r.exposures,0),
    inputs,boards:campaigns};
}

async function main() {
  if((opts.verify||opts.write)&&!opts.all) throw Error('Use --all with --write or --verify.');
  if(opts.all&&(opts.case||opts.frame!=null||opts.cut!=null||opts.shadow||opts.orientation||opts.variant!=null||opts.archive)) throw Error('--all specifies the complete registered grid.');
  if((opts.variant!=null&&!opts.shadow&&!opts.orientation)||(opts.shadow&&opts.orientation)||
    ((opts.orientation||opts.shadow)&&(opts.case||opts.frame!=null||opts.cut!=null)))throw Error('--variant selects a single shadow or orientation comparison.');
  if(opts.cut!=null&&opts.frame==null&&!opts.archive) throw Error('Use --frame with --cut.');
  if(opts.view&&!opts.archive)throw Error('--view selects a branch of the archival readout.');
  if(opts.archive&&(opts.case||opts.frame!=null||opts.variant!=null||opts.shadow||opts.orientation||!['l13','l202'].includes(opts.archive)))throw Error('Choose one valid archival board.');
  const assets=opts.assets?resolve(opts.assets):join(home,'data');
  const [raw,kernel,source]=await Promise.all([readFile(join(assets,'volume-apertures.json')),readFile(join(home,'engine/aperture-pointer.wasm')),readFile(join(home,'campaign-volume-engine.js'))]);
  const released=JSON.parse(raw),apertures=released.boards;
  if(opts.archive) {
    const board=apertures[opts.archive],mode=opts.view??'archive';
    const bytes=await readFile(join(assets,'observer-volume.json')),archive=JSON.parse(bytes);
    if(digest(bytes)!==released.observer_volume_sha256)throw Error('Archival witness digest differs from its aperture provenance.');
    if(!['archive','charts','field'].includes(mode)||opts.archive!=='l202'&&mode!=='archive')throw Error('This witness belongs to the Level 202 central journal.');
    if(mode==='field'&&opts.cut!=null)throw Error('The matched detector witness covers the complete certified journal. Omit --cut.');
    const maximum=mode==='charts'?archive.metric_witness.tip_version:Math.max(...board.stations.map(n=>n.report?.[0]??0));
    const cut=opts.cut==null?maximum:Number(opts.cut);
    if(!Number.isInteger(cut)||cut<0||cut>maximum)throw Error('Cut is outside this replay.');
    const result=mode==='field'?{witness:archive.field_witness,certifiedOrigins:archive.boards.l202.totals.origins}:
      mode==='charts'?{version:cut,witness:{...archive.metric_witness,events:archive.metric_witness.events.filter(e=>e.version<=cut)}}:
      {version:cut,origins:board.stations.filter(n=>n.report&&n.report[0]<=cut).map(n=>({offset:n.offset,version:n.report[0],ingress:n.report[1],load:n.report[2]}))};
    console.log(JSON.stringify({board:opts.archive,mode,observer:board.center_address,journalSha256:board.journal_sha256,...result},null,2));return;
  }
  const {instance:{exports:wasm}}=await WebAssembly.instantiate(kernel);
  const boards=Object.fromEntries(Object.entries(apertures).map(([b,v])=>[b,mount(b,v)]));
  const inputs={aperture_sha256:digest(raw),kernel_sha256:digest(kernel),reader_sha256:digest(source)};
  if(opts.orientation){
    if(!Object.hasOwn(boards,opts.orientation))throw Error('Unknown orientation board.');
    const model=boards[opts.orientation],o=orientationTrial(model,Number(opts.variant??0),wasm);
    console.log(JSON.stringify({...o,center:model.aperture.center_address,inputs,refs:o.refs.map(j=>model.nodes[j].offset),
      launch:model.nodes[o.launch].offset,axisReadings:o.axisReadings.map(a=>({...a,station:model.nodes[a.station].offset,
        held:{...a.held,site:model.nodes[a.held.site].offset},amplitudes:a.amplitudes.map(v=>({...v,site:model.nodes[v.site].offset}))})),
      records:o.records.map(r=>({...r,station:model.nodes[r.station].offset,route:r.route.map(j=>model.nodes[j].offset)}))}));return;
  }
  if(opts.shadow){
    if(!Object.hasOwn(boards,opts.shadow))throw Error('Unknown shadow board.');
    const model=boards[opts.shadow],result=shadowTrial(model,Number(opts.variant??0),wasm);
    console.log(JSON.stringify({...result,signals:result.signals.map(s=>s.map(x=>({...x,station:model.nodes[x.station].offset}))),
      pairs:result.pairs.map(p=>({...p,station:model.nodes[p.station].offset,relay:p.relay.map(j=>model.nodes[j].offset)})),
      center:model.aperture.center_address,inputs}));return;
  }
  if(!opts.all) {
    const key=opts.case??'l202-depths-000';
    const model=boards[identify(key).board],trial=runVolumeCase(model,key,wasm);
    if(opts.frame==null) {console.log(JSON.stringify({...caseSummary(trial),inputs})); return;}
    if(!/^\d+$/.test(opts.frame)||Number(opts.frame)>=trial.frames.length)throw Error('Invalid acquisition frame.');
    const frame=trial.frames[Number(opts.frame)];
    const cut=opts.cut==null?frame.end:Number(opts.cut);
    if(!Number.isInteger(cut)||cut<0||cut>frame.end)throw Error('Invalid relay round for this frame.');
    console.log(JSON.stringify({case:trial.key,board:trial.board,seed:trial.seed,epoch:frame.epoch,cut,
      centralObserver:model.aperture.center_address,calibrations:trial.calibrations,inputs,
      reports:frame.records.filter(r=>r.arrival<=cut).map(r=>({...r,station:model.nodes[r.station].offset,
        paths:r.paths.map(path=>path.map(i=>model.nodes[i].offset)),relay:r.relay.map(i=>model.nodes[i].offset)})),
      reconstruction:decode(model,frame.records,trial.calibrations,cut)})); return;
  }
  const rows=campaignKeys().map(key=>caseSummary(runVolumeCase(boards[identify(key).board],key,wasm)));
  const lines=rows.map(r=>JSON.stringify(r)).join('\n')+'\n';
  const result=summarize(rows,boards,{...inputs,case_summaries_sha256:digest(lines)});
  const shadows=[];
  for(const board of ['l202','l13'])for(let variant=0;variant<(board==='l202'?512:128);variant++){
    const measured=shadowTrial(boards[board],variant,wasm),q=measured.pairs.at(-1);
    shadows.push({board,variant,seed:measured.seed,equalChannels:measured.equalBaseChannels,
      heldCounts:q.channel.map(v=>v.central.count),heldDifference:measured.heldDifference,
      distinguished:measured.quadrupoleDistinguishes,exposures:measured.pointerExposures});
  }
  const shadowLines=shadows.map(r=>JSON.stringify(r)).join('\n')+'\n';
  result.inputs.shadow_summaries_sha256=digest(shadowLines);
  result.shadowComparisons={trials:shadows.length,matchedChannelsPerTrial:9,
    allBaseRecordsIdentical:shadows.filter(r=>r.equalChannels===9).length,
    additionalQuadrupoleDistinguished:shadows.filter(r=>r.distinguished).length,
    trialsByBoard:{l202:512,l13:128},totalPointerExposures:shadows.reduce((sum,r)=>sum+r.exposures,0)};
  const compass=[];
  for(const board of ['l202','l13'])for(let variant=0;variant<(board==='l202'?192:64);variant++){
    const o=orientationTrial(boards[board],variant,wasm);
    compass.push({board,variant,seed:o.seed,rankThree:o.invertible,heldSourcesPassed:o.allHeld,
      maximumAxisError:Math.max(...o.axisReadings.map(a=>a.angularError)),maximumHalfAngle:Math.max(...o.axisReadings.map(a=>a.halfAngle)),
      indistinguishableChannels:o.identicalAccessible,thirdDistinguishes:o.thirdDistinguishes,exposures:o.exposures});
  }
  const compassLines=compass.map(r=>JSON.stringify(r)).join('\n')+'\n';
  result.inputs.orientation_summaries_sha256=digest(compassLines);
  result.orientationComparisons={trials:compass.length,trialsByBoard:{l202:192,l13:64},
    certifiedRankThree:compass.filter(r=>r.rankThree).length,heldLampPassed:compass.filter(r=>r.heldSourcesPassed).length,
    partialApertureIdentical:compass.filter(r=>r.indistinguishableChannels===7).length,thirdDistinguished:compass.filter(r=>r.thirdDistinguishes).length,
    maximumAxisError:Math.max(...compass.map(r=>r.maximumAxisError)),maximumHalfAngle:Math.max(...compass.map(r=>r.maximumHalfAngle)),
    totalPointerExposures:compass.reduce((s,r)=>s+r.exposures,0)};
  const summary=JSON.stringify(result,null,2)+'\n';
  const summaryPath=join(assets,'volume-campaign.json'),rowsPath=join(assets,'volume-cases.jsonl.gz');
  const shadowPath=join(assets,'volume-shadow-cases.jsonl.gz');
  const compassPath=join(assets,'volume-orientation-cases.jsonl.gz');
  if(opts.write){await writeFile(rowsPath,gzipSync(lines,{level:9}));await writeFile(shadowPath,gzipSync(shadowLines,{level:9}));
    await writeFile(compassPath,gzipSync(compassLines,{level:9}));await writeFile(summaryPath,summary);}
  if(opts.verify){
    const first=await readFile(summaryPath,'utf8'),second=gunzipSync(await readFile(rowsPath)).toString();
    if(first!==summary||second!==lines||gunzipSync(await readFile(shadowPath)).toString()!==shadowLines||
        gunzipSync(await readFile(compassPath)).toString()!==compassLines)
      throw Error('Campaign differs from its published measurements.');
  }
  console.log(JSON.stringify(result,null,2));
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
