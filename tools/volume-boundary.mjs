#!/usr/bin/env node
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {mount} from '../docs/LSS/campaign-volume-engine.js';
import {boundaryTrial} from '../docs/LSS/campaign-volume-boundary-core.js';

const root=fileURLToPath(new URL('../docs/LSS/',import.meta.url));
const help='node tools/volume-boundary.mjs --board l202|l13 [--variant 0..999]\nnode tools/volume-boundary.mjs --all [--write|--verify]';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
async function main(){
  const args=process.argv.slice(2),opts={};
  if(args.includes('--help')){console.log(help);return;}
  for(let i=0;i<args.length;i++){
    const flag=args[i];
    if(['--all','--write','--verify'].includes(flag))opts[flag.slice(2)]=true;
    else if(['--board','--variant'].includes(flag)&&args[i+1]!=null)opts[flag.slice(2)]=args[++i];
    else throw Error(help);
  }
  if(opts.all&&(opts.board||opts.variant!=null)||!opts.all&&(opts.write||opts.verify||!['l13','l202'].includes(opts.board)))throw Error(help);
  const [rawA,rawN,kernel,reader,primary,release]=await Promise.all(
    ['data/volume-apertures.json','data/volume-boundary-native.json','engine/aperture-pointer.wasm',
      'campaign-volume-boundary-core.js','campaign-volume-engine.js','data/volume-campaign.json'].map(p=>readFile(join(root,p))));
  const native=JSON.parse(rawN),registered=JSON.parse(release),assets=JSON.parse(rawA);
  if(native.aperture_sha256!==hash(rawA)||registered.inputs.reader_sha256!==hash(primary)||
     registered.inputs.kernel_sha256!==hash(kernel))throw Error('Native inputs differ from the registered campaign.');
  const boards=Object.fromEntries(Object.entries(assets.boards).map(([name,b])=>[name,mount(name,b)]));
  const wasm=(await WebAssembly.instantiate(kernel)).instance.exports;
  if(!opts.all){
    const selected=boundaryTrial(boards[opts.board],native,Number(opts.variant??0),wasm);
    if(opts.board==='l13'){
      const bytes=await readFile(join(root,'data/volume-boundary-l13-complete.json')),full=JSON.parse(bytes);
      if(hash(bytes)!=='80091718d95bb5067ceac5062bb912820b9a193f3dc3eaad58b9bc01cd7978c8'||
         full.aperture_sha256!==hash(rawA)||full.earlier_cut_sha256!==hash(rawN))throw Error('The Level 13 boundary survey differs from its registered inputs.');
      selected.crossShardNativeSurvey=full;
    }
    console.log(JSON.stringify(selected,null,2));return;
  }
  const cases=[];
  for(const [board,count] of [['l202',96],['l13',48]])for(let variant=0;variant<count;variant++){
    const trial=boundaryTrial(boards[board],native,variant,wasm);
    const geometry=trial.tangentialSurvey,regional=trial.stockControl;
    cases.push({board,variant,canonicalCase:trial.canonicalCase,centralHistorySha256:hash(JSON.stringify(trial.commonHistory)),
      common:trial.commonHistory.flat().length,stockInputs:regional?.gateDraws??0,loopInputs:geometry.exposures,
      heldStandardsPassed:geometry.readings.filter(r=>r.held.agreed).length,loopsResolve:geometry.readings.filter(r=>r.resolvesAllArms).length,
      orthogonalTestsPassed:geometry.independentChecks.filter(c=>c.orthogonalLoopsAgree).length,
      areaBoundsCover:geometry.independentChecks.filter(c=>c.referenceAreaCovered).length,
      regionalWordBits:regional?.trials.map(r=>r.measuredRegionalWordEntropyBits)??null,
      matchedLocalTransfers:regional?.trials.reduce((sum,r)=>sum+r.passedWords,0)??null});
  }
  const total=f=>cases.reduce((s,r)=>s+r[f],0);
  const result={schema:1,registered:{l202:96,l13:48},configurations:cases.length,commonEpochReportSets:total('common'),
    tangentialExposures:total('loopInputs'),nativeGateAssignments:total('stockInputs'),
    heldStandardsPassed:total('heldStandardsPassed'),lengthSurveysResolvingThreeCharts:total('loopsResolve'),
    orthogonalLoopAgreements:total('orthogonalTestsPassed'),pairAreaBoundsCoverTruth:total('areaBoundsCover'),
    inputs:{aperture:hash(rawA),native:hash(rawN),wasm:hash(kernel),reader:hash(reader),primary:hash(primary)},
    transfer:native.isolated_transfer,charts:boundaryTrial(boards.l202,native,0,wasm).chartAlternatives,cases};
  const bytes=JSON.stringify(result)+'\n',file=join(root,'data/volume-boundary.json');
  if(opts.write)await writeFile(file,bytes);
  if(opts.verify&&await readFile(file,'utf8')!==bytes)throw Error('The boundary release differs from its recomputation.');
  const {cases:tested,...summary}=result;
  console.log(JSON.stringify({...summary,caseCount:tested.length},null,2));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
