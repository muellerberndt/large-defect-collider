#!/usr/bin/env node
/** Run the collider's checks in order and print one line per check. */
import {readOptions} from './options.mjs';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const usage=`node tools/test.mjs [--deep] [--mutants] [--online] [--browser] [--all]

Runs the checks of the collider and prints one line per check.
  (default)   Offline: the build with the engine's own tests, cross-runtime parity, the module receipt,
              every reader, replay and register verification, the local links and the documented commands.
  --deep      Adds the complete Level 8 and Level 10 spheres, the Level 202 region of 14 million owners,
              the largest published causal interval and every level of the complete-sphere study.
              Several minutes and about 8 GB of memory.
  --mutants   Adds the mutation run: one rule of a reader or tool is weakened at a time and its check
              must fail. It runs one check per processor, one at a time with --deep.
  --online    Adds the checks that read the published release archive.
  --browser   Adds the headless browser run over every page and every replay. Needs Playwright for Python.
              Set LDC_PYTHON to the interpreter that has it.
  --all       Every tier.

A check whose tool is missing is reported as skipped with the reason. The exit status is 1 when a check fails.`;
// The checks cover every law: a shell's LDC_LAW applies to none of them.
delete process.env.LDC_LAW;
const {values:v}=readOptions({options:{help:{type:'boolean'},deep:{type:'boolean'},mutants:{type:'boolean'},online:{type:'boolean'},browser:{type:'boolean'},all:{type:'boolean'}}});
if(v.help){console.log(usage);process.exit(0);}
const root=fileURLToPath(new URL('..',import.meta.url)),python=process.env.LDC_PYTHON||'python3';
const has=(command,...args)=>spawnSync(command,args.length?args:['--version'],{stdio:'ignore'}).status===0;
const results=[];
function report(status,label,seconds,note=''){
  results.push(status);
  console.log(status.padEnd(8)+(seconds==null?'':String(seconds.toFixed(0)).padStart(4)+'s ').padStart(6)+' '+label+(note?'  ('+note+')':''));
}
function run(label,command,args,{skip,env}={}){
  if(skip){report('skipped',label,null,skip);return false;}
  const started=Date.now(),r=spawnSync(command,args,{cwd:root,encoding:'utf8',maxBuffer:1<<28,env:{...process.env,...env}});
  const seconds=(Date.now()-started)/1000;
  if(r.status===77){report('skipped',label,seconds,(r.stderr||'').trim().split('\n').at(-1));return false;}
  if(r.status===0){report('ok',label,seconds);return true;}
  report('FAILED',label,seconds);
  // The end of the output without the lines of a stack trace, so that a failed comparison shows both of its sides.
  console.log(((r.stderr||'')+(r.stdout||'')).trim().split('\n').filter(line=>!/^\s+at /.test(line)).slice(-14).map(line=>'         '+line.slice(0,220)).join('\n'));
  return false;
}
const node=(label,...args)=>run(label,process.execPath,args);
const patches=['docs/LSS/data/propagation-patches.json','docs/LSS/data/collision-laws.json'];
const cargo=has('cargo'),native=()=>existsSync(root+'/target/release/lss')?null:'the native runner is not built';

// Build: the engine's own tests, the native runner and a fresh browser module.
const built=run('build the native runner and the browser module, with the engine tests','sh',['build.sh'],{skip:cargo?null:'cargo is not installed'});
node('cross-runtime parity on the fresh module','verify.mjs','target/lss.wasm',...patches) || 0;
run('complex coherent operator and reference parity on the fresh module',process.execPath,
  ['tools/verify-coherent-wasm.mjs','target/lss.wasm'],{skip:built?null:'no fresh build'});
node('complex coherent operator and reference parity on the shipped module','tools/verify-coherent-wasm.mjs');
run('cross-runtime parity on the shipped module and its receipt',process.execPath,['verify.mjs','docs/LSS/engine/lss.wasm',...patches],{skip:native()});
{
  const receipt=JSON.parse(readFileSync(root+'/docs/LSS/engine/module.json')),label='a fresh build reproduces the shipped module';
  const compiler=built?spawnSync('rustc',['--version'],{encoding:'utf8'}).stdout.trim():null;
  if(!built)report('skipped',label,null,'no build');
  else if(compiler!==receipt.rustc)report('skipped',label,null,'this compiler is '+compiler+', the receipt records '+receipt.rustc);
  else report(createHash('sha256').update(readFileSync(root+'/target/lss.wasm')).digest('hex')===receipt.sha256?'ok':'FAILED',label,0);
}
run('electric kernel in the native runner and the browser module',process.execPath,['tools/verify-electric.mjs'],{skip:native()});
node('v5 shared angular inputs','tools/v5-ports.mjs','--check');
node('v5 all sharp columns and native primary replay','tools/verify-v5-kernel.mjs');
node('v5 paired records, sealed local reconstruction and home journals','tools/verify-v5-views.mjs');
node('v5 Level 202 candidate preselection','tools/v5-candidates.mjs');
node('v5 Level 202 relative lines and rest offsets','tools/v5-rest-test.mjs');
node('v5 Level 202 phase meter','tools/verify-v5-phase-meter.mjs');
node('v5 field gaps, motion and archive windows','tools/verify-v5-gap.mjs');
node('v5 local returns and stationary phase controls','tools/verify-v5-returns.mjs');
node('v5 matched field reversals','tools/verify-v5-reversal.mjs');
node('v5 sustained field openings','tools/verify-v5-openings.mjs');
node('v5 Planck-time hypothesis','tools/v5-planck-clock.mjs');
node('v5 stationary field energy','tools/verify-v5-motion.mjs');
node('v5 observer field comparisons','tools/verify-v5-field-register.mjs');
node('v5 paired spectra and entropy comparisons','tools/verify-v5-pairs.mjs');
node('v5 isolated archived fields','tools/verify-v5-isolated.mjs');
node('v5 blind Level 202 field inversion','tools/verify-v5-fields.mjs');
node('v5 named holographic releases and third detector forecasts','tools/verify-v5-replays.mjs');
node('v5 receipt charts, detector comparisons and spectral lines','tools/verify-v5-world.mjs');
node('v4 source digests and local history controls','tools/verify-v4-reports.mjs');
node('v4 catalogue, footprints, arrival counts and release comparisons','docs/LSS/v4-catalogue-test.mjs');
node('v4 catalogue statements: kinds of reading, defined terms and quoted numbers','tools/verify-v4-catalogue-text.mjs');
node('v4 base tables against a second count of every archived row','tools/verify-v4-recount.mjs');
node('v4 relative energy, duration and return comparisons','docs/LSS/v4-energy-test.mjs');
node('v4 player and marked controls','docs/LSS/v4-player-test.mjs');
node('v4 settled spheres, the Level 202 camera and releases on complete spheres','tools/verify-v4-player-data.mjs');
node('v4 causal set reader: transactions, seals, the archived journals and the v3 order on versions','tools/verify-v4-causal-set.mjs');
node('v4 particle sources, controlled responses and sensitivity to omitted designs','docs/LSS/v4-particles-test.mjs');
node('v4 groups of linked repairs: census, baseline, index, patterns and evidence','tools/verify-collective.mjs');
node('v4 member dates, charge bounds and group returns','tools/verify-collective-measures.mjs');
for(const [label,script] of [
  ['archive reader and its corruption controls','verify-electric-archive'],
  ['shipped cameras, altered packets and the decoder with each refusal removed','verify-player-cameras'],
  ['live archive camera against a local stand-in for the archive','verify-archive-camera'],
  ['generated slices against the archive geometry','verify-slices'],
  ['causal set engine against the research receipts','verify-causal-set'],
  ['headless causal reader, chart search, saved charts and replays','verify-causal-tools'],
  ['primary settlement from the seed','verify-settlement'],
  ['complete-sphere study','verify-sphere-study'],
  ['consensus on complete spheres against the engine’s order','verify-consensus'],
  ['rulers from records against exact chain weights and the engine’s links','verify-rulers'],
  ['pinned readings with every sine, tangent and logarithm moved in its last place','verify-rounding'],
  ['player register and the journal replay','verify-player-register'],
  ['repair laws: register, page shell, entry page, published addresses, the --law option and the v4 command line','verify-laws'],
  ['every generated page matches the register and the frames','site-pages'],
  ['weighing player, station counts and guided controls','verify-weighing-player'],
  ['particle table against its ranking data','verify-particle-table'],
  ['Reading to preparation and free signals','verify-reading-index'],
  ['Level 202 two-end detector controls and named read failures','verify-observer-census'],
  ['Observer 0 arrival journal, detector receipts, record decoder and named read failures','verify-observer-records'],
  ['Level 202 nested catalogue and gateway controls','verify-catalogue-overlap'],
  ['Level 202 formation energies, class census and catalogue queries','verify-formation-profiles'],
  ['three charged lines against the relay receipt and return controls','verify-lepton-relay'],
  ['shipped data files against their receipts','data-receipts'],
  ['caveats on the pages, tools and documents that carry them','verify-caveats'],
  ['work meter and its controls','verify-work-meter'],
  ['work bay: both pair readers from one write, its tree, shots and controls','verify-work-bay'],
  ['unified instrument: complex references, complete records, clock, response and protocol','verify-unified-instrument'],
  ['unified instrument player, complete export and reciprocal source controls','verify-work-bay-player'],
  ['Level 4 sessions: complete receipt parity, fresh cohorts and bounded reuse','verify-work-bay-session'],
  ['bay census: both readers certified on every strict birth, the census and its controls','verify-bay-census'],
  ['field on a complete sphere: exact statements, corner identity, cone and controls','verify-sphere-field'],
  ['row records and their live controls','verify-openwave-evidence'],
  ['row 4 and row 12 controls','verify-openwave-controls'],
  ['All OpenWave replays, observer receipts, kernel and aperture controls','verify-openwave-replays'],
  ['Read the carrier level from corner distances','verify-carrier-ruler'],
  ['Mass flow and boundary flux on the six-owner ring','verify-mass-current'],
  ['Energy transfer and the shared contact','verify-material-balance'],
  ['Three central releases and the withheld neutral reading','verify-central-release'],
  ['Opposite trips on the same clock and independent signal','verify-common-light'],
  ['Source conversion with localized signal contacts','verify-localized-paths'],
  ['Optical triangle and source-preserving return controls','verify-source-optical-triangle'],
  ['Source-dependent fronts and two assigned first light rays','verify-source-front'],
  ['Evidence catalogue, current algebra, all-pairs history and selective pointer','verify-evidence-catalogue'],
  ['local links of the pages and the documentation','verify-links'],
])node(label,'tools/'+script+'.mjs',...(script==='site-pages'?['--check']:[]));
run('Local-history export hashes, independent union and exact graph margins',python,['tools/verify-causal-evidence.py']);
run('Portable protocol, representation and conditional bulk evidence bundles',python,
  ['tools/verify-evidence-extensions.py'],
  {skip:has(python,'-c','import numpy, scipy, sympy')?null:'NumPy, SciPy and SymPy are not installed for '+python});
run('E17–E22 replays from the repository and from their bundles against the retained receipts',python,
  ['tools/verify-evidence-replays.py'],
  {skip:has(python,'-c','import numpy, scipy, sympy')?null:'NumPy, SciPy and SymPy are not installed for '+python});
node('OpenWave continuation: native endpoints and complete held-out record laws',
  'science/unified_instrument/openwave_followon/continuation_discriminator.mjs','--verify');
run('OpenWave continuation: independent exact algebra and every retained branch',python,
  ['science/unified_instrument/openwave_followon/continuation_verify.py'],
  {skip:has(python,'-c','import sympy')?null:'SymPy is not installed for '+python});
node('OpenWave calibration: frozen signed-gain predictions and complete held-out controls',
  'science/unified_instrument/openwave_followon/calibration_experiment.mjs','--verify');
node('Reference clock: the two-query witness on one strict pair and every altered record',
  'science/reference_clock/clock_invariant.mjs','--verify');
run('Reference clock: independent exact reconstruction',python,['science/reference_clock/reconstruct.py'],
  {skip:has(python,'-c','import mpmath')?null:'mpmath is not installed for '+python});
node('Agreement energy: complete record laws at three agreement energies and every altered record',
  'science/agreement_energy/agreement_energy.mjs','--verify');
run('Agreement energy: exact reconstruction of every terminal branch',python,
  ['science/agreement_energy/reconstruct.py','--check'],
  {skip:has(python,'-c','import mpmath, sympy')?null:'mpmath and SymPy are not installed for '+python});
run('Level 202 catalogue wiring against the native subdivision',python,['tools/verify-level202-wiring.py'],{skip:has(python,'-c','import numpy')?null:'NumPy is not installed for '+python});
run('Level 202 nested-cut audit: boundary components, persistence classes and browser indexes',python,['science/electric_catalogue/test_audit_nested.py'],
  {skip:has(python,'-c','import numpy, cryptography')?null:'NumPy and cryptography are not installed for '+python});
{
  const research=root+'/../reverse-engineering-reality';
  run('native terms against the pinned research law',python,['-B','tools/check-rer.py',research],{skip:native()??(existsSync(research)?null:'no research checkout beside this one')});
}
// The documented commands answer.
for(const tool of ['causal-set','settle','sphere-study','consensus','rulers','work-meter','work-bay','bay-census','sphere-field','slice','observe','laws','v4','v5'])node('help of tools/'+tool+'.mjs','tools/'+tool+'.mjs','--help');
node('documented example: causal growth on Level 202','tools/causal-set.mjs','growth','--level','202','--tip','16');
node('documented example: four observers of the Level 1 sphere agree','tools/causal-set.mjs','check','--level','1','--observers','0,16,3,4','--tip','11');
node('documented example: settlement census of Level 4','tools/settle.mjs','--level','4');
node('documented example: work meter','tools/work-meter.mjs');
node('documented example: work bay on a Level 4 birth','tools/work-bay.mjs','--level','4','--birth','0','--shots','64');
node('documented example: complete unified JSON protocol','tools/work-bay.mjs','--protocol','examples/unified-instrument.json');
node('documented example: bay census of Level 1','tools/bay-census.mjs','--level','1');
node('documented example: the field on the chart of observer 0 of Level 2','tools/sphere-field.mjs','--level','2');
run('documented example: native repair terms',root+'/target/release/lss',['repair','6','0','0'],{skip:native()});
run('documented example: largest chart margin',python,['science/causal_charts/largest_margin.py','docs/LSS/data/causal/chart-credited-3.json'],
  {skip:has(python,'-c','import numpy, scipy, scs')?null:'numpy, scipy and scs are not installed for '+python});

if(v.deep||v.all){
  run('deep: complete Level 8 sphere and the interval at version 128',process.execPath,['--max-old-space-size=8000','tools/verify-causal-set.mjs','--deep']);
  run('deep: Level 10 sphere and the Level 202 region of radius 3,096',process.execPath,['--max-old-space-size=8000','tools/verify-settlement.mjs','--deep']);
  run('deep: every level of the complete-sphere study',process.execPath,['--max-old-space-size=8000','tools/verify-sphere-study.mjs','--deep']);
  run('deep: consensus on the Level 4 sphere and the own charts of Level 3',process.execPath,['tools/verify-consensus.mjs','--deep']);
  run('deep: rulers from records on the Level 8 sphere',process.execPath,['tools/verify-rulers.mjs','--deep']);
}
if(v.mutants||v.all)run('mutants: every weakened rule of the readers and tools is caught',process.execPath,['tools/verify-mutants.mjs',...(v.deep||v.all?['--deep']:[])]);
if(v.online||v.all){
  run('online: exact quiet receiver values and margins from pinned patches',python,['tools/verify-quiet-meters.py','--online']);
  const archive='https://dovybzrnzxfo1.cloudfront.net/local-replays/joined-law/20261203-electric-seams-v1/observations/audits/';
  for(const cut of ['level202-r2582','level202-r3000','level202-r7904'])node('online: signed catalogue and native charts of '+cut,'tools/verify-discovery-register.mjs',cut);
  node('online: catalogue-to-camera identity on level202-r7904','tools/verify-discovery-view.mjs',archive+'level202-r7904-defect-catalogue/','level202-r7904');
  node('online: observer 0, the OW-01 vacancy receivers and five detector pairs from their archive rows','tools/verify-observer-records.mjs','--online');
  node('online: both ends of the five detector pairs from their archive rows','tools/verify-observer-census.mjs','--online');
  node('online: both ends of one Reciprocal Seam v4 pair from the archive','tools/v4.mjs','pair','1358954518','--slot','1');
  node('online: five v4 groups of linked repairs, two forged groups and two cameras from the archive','tools/verify-collective.mjs','--online');
}
if(v.browser||v.all)run('browser: every page, every replay and the earlier links',python,['tools/verify-pages.py']);
if(v.browser||v.all)run('browser: v5 player, records, instruments and cross-law navigation',python,['tools/verify-v5-browser.py']);

const failed=results.filter(s=>s==='FAILED').length,skipped=results.filter(s=>s==='skipped').length;
console.log('\n'+results.filter(s=>s==='ok').length+' passed, '+failed+' failed, '+skipped+' skipped.');
process.exit(failed?1:0);

