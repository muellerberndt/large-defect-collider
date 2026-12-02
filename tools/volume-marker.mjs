#!/usr/bin/env node
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {words,markerTrial,taggedShot} from '../docs/LSS/campaign-catalogue-marker-core.js';
const home=fileURLToPath(new URL('../docs/LSS/',import.meta.url)),hash=b=>createHash('sha256').update(b).digest('hex');
const help='node tools/volume-marker.mjs --board l202|l13 [--variant 0..999] [--turns -6|-3|-1|0|1|3|6]\n  [--shot 0..4095 --mode formed-slit --basis ZZ --phase 0..7]\nnode tools/volume-marker.mjs --all [--write|--verify]';
async function main(){
  const args=process.argv.slice(2),opts={};
  if(args.includes('--help')){console.log(help);return;}
  for(let i=0;i<args.length;i++){
    const flag=args[i];if(['--all','--write','--verify'].includes(flag))opts[flag.slice(2)]=true;
    else if(['--variant','--turns','--board','--shot','--mode','--basis','--phase'].includes(flag)&&args[i+1]!=null)opts[flag.slice(2)]=args[++i];else throw Error(help);
  }
  if(opts.all&&Object.keys(opts).some(k=>!['all','write','verify'].includes(k))||!opts.all&&(!['l202','l13'].includes(opts.board)||opts.write||opts.verify))throw Error(help);
  const [native,kernel,model,aperture,boundary,relays]=await Promise.all(['data/volume-marker-native.json','engine/aperture-pointer.wasm',
    'campaign-catalogue-marker-core.js','data/volume-apertures.json','data/volume-boundary-native.json','data/volume-journal-relays.json'].map(k=>readFile(join(home,k))));
  const register=JSON.parse(native);
  if(register.inputs.aperture!==hash(aperture)||register.inputs.cut!==hash(boundary))throw Error('The marker target is not joined to the registered native aperture and weight.');
  const wasm=(await WebAssembly.instantiate(kernel)).instance.exports;
  if(!opts.all){
    const target=register.boards[opts.board],variant=Number(opts.variant??0);
    if(opts.shot!=null){console.log(JSON.stringify(taggedShot(target,JSON.parse(relays).boards[opts.board],variant,Number(opts.turns??6),
      opts.mode??'formed-slit',opts.basis??'ZZ',Number(opts.phase??0),Number(opts.shot),wasm),null,2));return;}
    if(opts.mode!=null||opts.basis!=null||opts.phase!=null)throw Error(help);
    const result=markerTrial(target,variant,wasm);
    if(opts.turns!=null){const k=Number(opts.turns);if(!words.includes(k))throw Error(help);
      console.log(JSON.stringify({target,seed:result.seed,calibration:result.calibration,turns:k,measurements:result.experiments[k]},null,2));
    }else console.log(JSON.stringify({target,...result},null,2));
    return;
  }
  const cases=[];let joint=0,blocked=0,cal=0,bitwise=0,held=0,passed=0,refs=0,covered=0;
  for(const [name,n] of [['l202',32],['l13',8]])for(let variant=0;variant<n;variant++){
    const target=register.boards[name],t=markerTrial(target,variant,wasm);
    joint+=t.jointExposures;blocked+=t.blockedExposures;cal+=t.referenceExposures;bitwise+=t.bitwiseComparisons;
    for(const k of words){
      const row=t.experiments[k];
      for(const [mode,bases] of Object.entries(row.panels))for(const r of Object.values(bases)){
        held+=r.fit.held.length;passed+=r.fit.held.filter(i=>i.agreed).length;
        if(mode.startsWith('formed')){
          refs++;const reference=target.phase_reference.find(v=>v.turns===k&&v.drive===mode.slice(7));
          if([['real',reference.real],['imag',reference.imag]].every(([coord,value])=>r.fit[coord].bounds[0]<=value&&value<=r.fit[coord].bounds[1]))covered++;
        }
      }
    }
    const mark=t.experiments[6],strong=mark.panels['formed-slit'],common=mark.panels['formed-common'],untouched=t.experiments[0].panels['formed-slit'].XX.rows[0];
    const tagged=strong.XX.rows[0],zz=strong.ZZ.rows[0],pUp=g=>g.plus/g.total;
    cases.push({board:name,variant,portVisibility:strong.XX.fit.visibility,commonVisibility:common.XX.fit.visibility,
      blockedSlitContrast:mark.blocked.slit.slitContrast,blockedPartnerContrast:mark.blocked.slit.partnerContrast,
      blockedPairContrast:mark.blocked.slit.pairContrast,blockedPairInformation:mark.blocked.slit.comparedRecordInformationBits,
      targetXXEntropyBits:tagged.jointTargetBits,previousXXEntropyBits:untouched.jointTargetBits,targetZZEntropyBits:zz.jointTargetBits,
      recoveredZZPortSeparation:Math.abs(pUp(zz.groups['+-'])-pUp(zz.groups['-+'])),bitwiseCommon:t.bitwiseComparisons});
  }
  const min=field=>Math.min(...cases.map(x=>x[field])),max=field=>Math.max(...cases.map(x=>x[field]));
  const summary={format:1,trials:cases.length,boards:{l202:32,l13:8},jointExposures:joint,blockedArmExposures:blocked,
    referenceExposures:cal,bitwiseCommonDriveAndBasisComparisons:bitwise,heldQuadratureComparisons:held,heldPassed:passed,
    finiteStrictOverlapChecks:refs,finiteStrictOverlapCovered:covered,
    minimumStrongPairContrast:min('blockedPairContrast'),maximumSingleEndpointContrast:Math.max(max('blockedSlitContrast'),max('blockedPartnerContrast')),
    minimumStrongPairInformationBits:min('blockedPairInformation'),minimumStrongXXEntropyBits:min('targetXXEntropyBits'),
    minimumRecoveredZZPortSeparation:min('recoveredZZPortSeparation'),
    inputs:{target:hash(native),kernel:hash(kernel),model:hash(model),aperture:hash(aperture),boundary:hash(boundary),relays:hash(relays)},cases};
  const bytes=JSON.stringify(summary)+'\n',file=join(home,'data/volume-marker.json');
  if(opts.write)await writeFile(file,bytes);if(opts.verify&&await readFile(file,'utf8')!==bytes)throw Error('Tagged marker campaign differs from the release.');
  const {cases:all,...short}=summary;console.log(JSON.stringify(short,null,2));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
