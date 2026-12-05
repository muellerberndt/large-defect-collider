#!/usr/bin/env node
/** Verify that no pinned reading depends on the rounding of the platform's mathematical functions. */
import {spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';

// The checks below are the ones that call a sine, a tangent, a logarithm or another function whose last bit the
// language leaves to the platform. Each is run again on two stand-ins for another platform, where such a
// result is moved by one unit in the last place, and has to pass unchanged. The preload reaches every process
// that a check starts. A check that calls none of those functions has nothing to test and does not belong in
// the list: the run fails on it.
const root=fileURLToPath(new URL('..',import.meta.url)),preload=pathToFileURL(root+'tools/rounding-jitter.mjs').href;
const named=process.argv.slice(2),checks=named.length?named:['verify-consensus','verify-rulers','verify-causal-set','verify-causal-tools','verify-player-cameras','verify-slices','verify-openwave-evidence','verify-openwave-controls'];
const seeds=[1,2];
let failed=0,moved=0;
for(const check of checks)for(const seed of seeds){
  const r=spawnSync(process.execPath,['tools/'+check+'.mjs'],{cwd:root,encoding:'utf8',maxBuffer:1<<28,
    env:{...process.env,NODE_OPTIONS:[process.env.NODE_OPTIONS,'--import='+preload].filter(Boolean).join(' '),LDC_ROUNDING_SEED:String(seed),LDC_ROUNDING_REPORT:'1'}});
  const counts=[...(r.stderr||'').matchAll(/Results moved by one unit in the last place: (\d+)\./g)].map(found=>Number(found[1]));
  const here=counts.reduce((sum,x)=>sum+x,0);
  moved+=here;
  if(r.status!==0){
    failed++;
    console.log('FAILED    tools/'+check+'.mjs depends on rounding (stream '+seed+')');
    console.log(((r.stderr||'')+(r.stdout||'')).trim().split('\n').filter(line=>!/^\s+at /.test(line)).slice(-14).map(line=>'          '+line.slice(0,220)).join('\n'));
  }else if(!here){
    // A check in which no result was moved was not tested at all.
    failed++;
    console.log('FAILED    tools/'+check+'.mjs moved no result (stream '+seed+'), so the run tested nothing');
  }
}
if(failed)process.exit(1);
console.log('Verified '+checks.length+' checks on '+seeds.length+' stand-ins for another platform: '+moved.toLocaleString('en-US')+' results of mathematical functions moved by one unit in the last place, every pinned reading unchanged.');
