#!/usr/bin/env node
/** Mutation run. Each entry weakens one rule of a reader, of the settlement replay or of a tool, and the named
 *  check must then fail. A check that still passes has stopped testing that rule. */
import {readOptions} from './options.mjs';
import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const usage=`node tools/verify-mutants.mjs [--deep] [--only TEXT] [--list]

Weakens one rule at a time and runs the check that covers it. The check must fail.
  --deep       Adds the entries that need the deep tier of their check.
  --only TEXT  Runs the entries whose rule, file or check contains TEXT.
  --list       Prints the entries and runs nothing.

Each entry names a file, a piece of its source and a replacement. The change is made in memory for one child
process and no file is written. An entry whose source text no longer occurs exactly once is reported as stale.
The exit status is 1 when a weakened rule passes its check, when an entry is stale or when a check fails
without any change.`;
const {values:v}=readOptions({options:{help:{type:'boolean'},deep:{type:'boolean'},only:{type:'string'},list:{type:'boolean'}}});
if(v.help){console.log(usage);process.exit(0);}

const camera='docs/LSS/player-camera.js',live='docs/LSS/player-archive-camera.js',archive='docs/LSS/electric-archive.js',field='docs/LSS/electric-field.js',
  settlement='docs/LSS/native-settlement.js',causal='docs/LSS/causal-set.js',chart='docs/LSS/causal-chart.js',replay='docs/LSS/player-causal.js',
  reader='tools/causal-set.mjs',study='tools/sphere-study.mjs',census='tools/settle.mjs',consensus='docs/LSS/consensus-sphere.js',consensusTool='tools/consensus.mjs';
const checks={cameras:['tools/verify-player-cameras.mjs'],liveCamera:['tools/verify-archive-camera.mjs'],archive:['tools/verify-electric-archive.mjs'],
  electric:['tools/verify-electric.mjs'],settlement:['tools/verify-settlement.mjs'],causalSet:['tools/verify-causal-set.mjs'],
  causalTools:['tools/verify-causal-tools.mjs'],consensus:['tools/verify-consensus.mjs'],consensusDeep:['tools/verify-consensus.mjs','--deep'],study:['tools/verify-sphere-study.mjs'],studyDeep:['tools/verify-sphere-study.mjs','--deep']};
// [check, file, the rule that the change removes, source text, replacement]
const mutants=[
  // The camera decoder. Its own check also disables every refusal as a whole; these entries weaken parts of them.
  ['cameras',camera,'a camera names a registered run',"(packet.run!=='level2'&&!/^level202-r[1-9][0-9]*$/.test(packet.run))","false"],
  ['cameras',camera,'the three material ports of an owner differ',"if(new Set(mouths).size!==3 || mouths.some(","if(mouths.some("],
  ['cameras',camera,'every owner has an answer in the port chart',"if(!chart||mouths.some((p,s)=>p!==chart[s]))","if(chart&&mouths.some((p,s)=>p!==chart[s]))"],
  ['cameras',camera,'charges take calibrated values',"calibrated=new Set([0,1,-3])","calibrated=new Set([0,1,-3,2,3,4,-1,-2,-4])"],
  ['cameras',camera,'an electric record has eight entries',"if(electric.length!==8 || ","if("],
  ['cameras',camera,'the initial charge follows from the home load',"if(home!=null&&(![0,1,2].includes(home)||home!==1&&initial!==(home?-3:0)))","if(home!=null&&![0,1,2].includes(home))"],
  ['cameras',camera,'the booked return equals the gateway reading',"||electric[3]===missing||electric[4]!==electric[booked])","||electric[3]===missing)"],
  ['cameras',camera,'a hidden gateway has no row for its peer',"(other==null?data.has(Number(actual)):actual!==BigInt(other))","(other!=null&&actual!==BigInt(other))"],
  ['cameras',camera,'a complete sphere has no open gateway',"if(other==null ? board==='l2' : !peer)","if(other!=null&&!peer)"],
  ['cameras',camera,'a service status above three is unknown',"if(status===2||status>3)","if(status===2)"],
  ['cameras',camera,'a load word holds 0, 1 or 2',"if(own>2||far>2 || own===2&&initial!==-3","if(own===2&&initial!==-3"],
  ['cameras',camera,'a double word needs the double’s charge',"own===2&&initial!==-3 || own===0&&initial!==0)","own===0&&initial!==0)"],
  ['cameras',camera,'a vacancy word needs a neutral owner',"own===2&&initial!==-3 || own===0&&initial!==0)","own===2&&initial!==-3)"],
  ['cameras',camera,'a service rank is a whole number',"flux===missing||!Number.isInteger(ranks[s])||ranks[s]<1","flux===missing||ranks[s]<1"],
  ['cameras',camera,'an abstained gateway carries no rank',": flux!==missing||ranks[s]!==0)",": flux!==missing)"],
  ['cameras',camera,'a quiet service never joins a double and a vacancy',"if(status===0&&(flux!==0||extremes))","if(status===0&&flux!==0)"],
  ['cameras',camera,'a quiet service moves no charge',"if(status===0&&(flux!==0||extremes))","if(status===0&&extremes)"],
  ['cameras',camera,'a strict write joins a double and a vacancy',"if(!extremes || (home!=null&&home!==own) ||","if((home!=null&&home!==own) ||"],
  ['cameras',camera,'a strict writer holds its home load',"if(!extremes || (home!=null&&home!==own) ||","if(!extremes ||"],
  ['cameras',camera,'both ends hold one rank'," || peer[7][back]!==ranks[s])",")"],
  ['cameras',camera,'both ends hold transposed receipts'," || peer[6][back]!==transpose(words[s])",""],
  ['cameras',camera,'a booked transfer is named at both ends',"if((booked===s)!==(peer[8][7]===back) || booked===s && ","if(booked===s && "],
  ['cameras',camera,'a booked transfer equals the change of the two settled charges'," || electric[3]!==flux+peer[8][6]-settled))","))"],
  ['cameras',camera,'the replay of first records ends at the certified version',",...open.map(c=>c.arrival[0]));",");"],
  // The live archive camera.
  ['liveCamera',live,'a live camera compares its port labels with the pinned chart',"{ports:ports??(await loadMaterialPortChart('l202',{signal})).rule}","{ports}"],
  ['liveCamera',live,'a page names the requested byte range',"if(!response.headers.get('Content-Range')?.startsWith('bytes '+first+'-'+last+'/'))","if(!response.headers.get('Content-Range'))"],
  ['liveCamera',live,'a page is a partial response',"if(response.status!==206)throw Error('Archive did not return the requested camera range for '+name+'.');",""],
  ['liveCamera',live,'a page has its full length',"if(bytes.byteLength!==(hi-lo)*width)throw Error('Truncated camera page for '+name+'.');",""],
  ['liveCamera',live,'an owner outside the calibrated core is left out',"if(!distances.has(suffix)||parts['core-mask.u8'].getUint8(i)!==1)continue;","if(!distances.has(suffix))continue;"],
  ['liveCamera',live,'the catalogue row is the row of the station',"if(row!=null&&(!/^\\d+$/.test(String(row))||Number(row)!==selected.id))throw Error('Catalogue row and native address identify different owners.');",""],
  ['liveCamera',live,'a partner is an adjacent owner',"if(partner!=null&&!selected.links.some(i=>ids.get(i)===offsetOf(partner)))throw Error('Selected partner is not an adjacent registered owner.');",""],
  ['liveCamera',live,'the index belongs to the Level 202 chart',"if(nativeBase!==BigInt(sphereFrame.boards.l202.address_base)||","if("],
  ['liveCamera',live,'a native address is read from its own byte range',"if(!keyResponse.headers.get('Content-Range')?.startsWith('bytes '+first+'-'+(first+7)+'/'))throw Error('Wrong native address range.');",""],
  // The archive row reader.
  ['archive',archive,'the summary names the missing-value code',"summary.missing_i8!==missing||",""],
  ['archive',archive,'a primary reading is none or three thirds',"if(reading.slice(0,3).some(v=>v!==missing&&v!==0&&Math.abs(v)!==3)||","if("],
  ['archive',archive,'a row names the requested byte range',"if(!response.headers.get('Content-Range')?.startsWith('bytes '+start+'-'+end+'/'))","if(!response.headers.get('Content-Range'))"],
  ['archive',archive,'the calibration lists seven stocks',"summary.charge_thirds.length!==chargeThirds.length||",""],
  ['archive',archive,'the summary names this release',"summary.release!==release||",""],
  ['archive',archive,'charges take calibrated values',"||reading.slice(5,7).some(q=>!chargeThirds.includes(q)))",")"],
  ['archive',archive,'the booked return restores the primary reading',"||home.electric[4]!==value))","))"],
  ['archive',archive,'the summary counts its owners',"!Number.isSafeInteger(summary.owners)||summary.owners<1||",""],
  ['archive',archive,'both ends read opposite flux',"if(value===missing?opposite!==missing:opposite!==-value)throw new Error('Peers disagree on primary flux.');",""],
  ['archive',archive,'the charge change is the sum of the readings',"if(charge.includes(null)||outwardChange!==charge[1]-charge[0])","if(charge.includes(null))"],
  // The exact field on the seams.
  ['electric',field,'a seam is registered once',"if(this.seams.has(key))throw new Error('Duplicate native seam');",""],
  ['electric',field,'the far end reads the opposite sign',"return s===1n?flux:negate(flux);","return flux;"],
  ['electric',field,'a face is a simple cycle',"if(nodes.length<3 || new Set(nodes).size!==nodes.length)","if(nodes.length<3)"],
  ['electric',field,'a preparation written from the far end changes sign',"this.seams.set(key,rational(s*value.n,value.d));","this.seams.set(key,rational(value.n,value.d));"],
  // The primary settlement from the seed.
  ['settlement',settlement,'a rank beyond sixteen bits is refused',"if(depth>=65535)throw Error('A service rank exceeds the width of the native record.');",""],
  ['settlement',settlement,'each end records its own partner slot',"partner[a]=s;partner[b]=t;","partner[a]=t;partner[b]=s;"],
  ['settlement',settlement,'a single at home carries the formed mark',"formed[i]=load[i]===1?1:0;","formed[i]=0;"],
  ['settlement',settlement,'the centre is a whole key',"if(!Number.isSafeInteger(start))throw Error('Name the centre by its whole-number key in the Level 202 chart.');",""],
  ['settlement',settlement,'a rank follows the neighbours of both owners',"if(q!==NONE&&last[q]>depth)depth=last[q];}","}"],
  ['settlement',settlement,'a region stays inside the chart',"if(!peer)throw Error('The region leaves the registered Level 202 chart.');","if(!peer)continue;"],
  ['settlement',settlement,'a strict service needs a double and a vacancy',"if(before===2&&other===0||before===0&&other===2){","if(before===2&&other===0){"],
  ['settlement',settlement,'an unoffered gateway abstains',"if(!(offered[a]>>s&1)||!(offered[b]>>t&1)){","if(!(offered[a]>>s&1)){"],
  ['settlement',census,'the census names home loads and settled loads',"home_loads_0_1_2:tally(rows.home)","home_loads_0_1_2:tally(rows.load)"],
  // The causal set engine.
  ['causalTools',causal,'large chart coordinates are scored in whole numbers',"v>-(2n**22n)&&v<2n**22n","v>-(2n**40n)&&v<2n**40n"],
  ['causalTools',causal,'every chart point has the same width',"if(width<2||at.some(p=>p.length!==width))","if(width<2)"],
  ['causalSet',causal,'two gateways of an owner lead to two owners',"if(peers[3*i+(s+1)%3]===j||peers[3*i+(s+2)%3]===j)throw Error('Two gateways of '+offsets[i]+' lead to one owner.');",""],
  ['causalSet',causal,'a joined history answers inside its versions',"return i==null||!Number.isInteger(k)||k<0||k>=span?NONE:index.get(i*span+k)??NONE;","return i==null?NONE:index.get(i*span+k)??NONE;"],
  ['causalSet',causal,'a record counts more than 255 links',"ending4=new Float64Array(n),linksInto=new Uint32Array(n)","ending4=new Float64Array(n),linksInto=new Uint8Array(n)"],
  ['causalTools',causal,'an ordered pair on the cone runs forward',"else if(ordered&&t>zero)result.lightlikeOrdered++;","else if(ordered)result.lightlikeOrdered++;"],
  ['causalTools',causal,'an ordered pair lies in the forward cone',"if(interval>zero){if(ordered&&t>zero)result.timelikeOrdered++;","if(interval>zero){if(ordered)result.timelikeOrdered++;"],
  // The chart search, the headless reader and the saved replays.
  ['causalTools',chart,'a chart is reported after its exact score',"if(agreement.agree===agreement.pairs)return {found:true","if(true)return {found:true"],
  ['causalTools',chart,'a chart has at most sixteen directions',"export const maxDirections=16;","export const maxDirections=17;"],
  ['causalTools',chart,'the padding of a chart is zero',"Math.round(unit*at[i*space+k-1]):0:unit*version[i]","Math.round(unit*at[i*space+k-1]):7:unit*version[i]"],
  ['causalTools',reader,'the reader counts its failed searches',"return {space,found:false,searches:tried*4,steps","return {space,found:false,searches:tried*40,steps"],
  ['causalTools',replay,'a saved chart fits the order computed here',"if(agreement.agree!==agreement.pairs)throw Error('A saved chart does not fit the order computed here.');",""],
  ['causalTools',replay,'the saved order equals the order computed here',"links.join()!==saved.covers_earlier_later_indices.map(pair=>pair.join('>')).join())throw Error('The saved order differs from the order computed here.');","false);"],
  ['causalTools',replay,'the directions of a saved chart are counted',"if(used!==chart.space||used>maxDirections)throw","if(used>maxDirections)throw"],
  ['causalTools',replay,'the chart time of a record is its version',"if(members.some(x=>points[local.get(x)][0]!==unit*set.version[x]))throw Error('A saved chart gives a record another chart time than its version.');",""],
  ['causalTools',replay,'the view shows the widest chart directions',".sort((a,b)=>extent(b)-extent(a)).slice(0,3)",".sort((a,b)=>extent(a)-extent(b)).slice(0,3)"],
  // Receipts that the pages check.
  ['causalTools','docs/LSS/receipts.js','a page compares a data file with its receipt',"if (!Object.hasOwn(files, name) || files[name] !== sum) throw Error('The data file ' + name + ' differs from its receipt.');",""],
  ['electric','docs/LSS/engine/verified.js','a page compares the compiled engine with its receipt',"if (sum !== (await receipt.json()).sha256) throw Error('The compiled engine differs from its receipt.');",""],
  ['settlement',census,'a region beyond the memory of the machine is refused',"if(needed>.8*memory)throw Error(","if(false)throw Error("],
  // Consensus on a complete sphere.
  ['consensus',consensus,'an observer’s last version is its greatest separation',"last[a]=far;","last[a]=far+1;"],
  ['consensus',consensus,'two observers share an origin when their versions reach their separation',"if(at[a]+at[b]>=separation[a*m+b])sharing++;","if(at[a]+at[b]>separation[a*m+b])sharing++;"],
  ['consensus',consensus,'a record is in every history when the farthest observer holds it',"const x=at[a]-separation[a*m+b];if(x<least)least=x;","const x=at[a]-separation[a*m+b];if(x>least)least=x;"],
  ['consensus',consensus,'an observer holds every origin from its last version on',"if(last[a]<=k)complete++;","if(last[a]<k)complete++;"],
  ['consensus',consensus,'the whole journal fits the sphere chart',"gatewaysPerRadian:(antipodal+1)/Math.PI};","gatewaysPerRadian:antipodal/Math.PI/1.3};"],
  ['consensus',consensus,'the scaling centres the squared separations',"for(let i=0;i<m;i++)y[i]=-(y[i]-total)/2;","for(let i=0;i<m;i++)y[i]=-y[i]/2;"],
  ['consensus',consensus,'the first reading of the separations is as chords',"chords:shares(extremeDirections(model,chordSquared(kappa)))","chords:shares(extremeDirections(model,d=>d*d))"],
  ['consensus',consensus,'the sphere chart predicts a first receipt at the least whole version',"sphere:(model,places)=>(a,b)=>Math.max(1,Math.ceil(model.gatewaysPerRadian*angle(places[a],places[b]))),","sphere:(model,places)=>(a,b)=>Math.max(1,Math.floor(model.gatewaysPerRadian*angle(places[a],places[b]))),"],
  ['consensus',consensus,'the sphere of one size reaches along the chord',"2*Math.sin(angle(places[a],places[b])/2)","angle(places[a],places[b])"],
  ['consensus',consensus,'a lost pair is counted in both directions',"lost+=count(last[a],last[b],difference)+count(last[b],last[a],difference);","lost+=count(last[a],last[b],difference);"],
  ['consensus',consensus,'a first receipt within one version is counted',"if(error<=1)close++;","if(error<1)close++;"],
  ['consensus',consensus,'the widest error is the greatest',"if(error>widest)widest=error;","if(error>widest&&error<3)widest=error;"],
  ['consensus',consensus,'the summed error adds every pair of observers',"total+=error;","total+=error>1?error:0;"],
  ['consensus',consensus,'the floor is the best chart without places',"if(!best||score.kept>best.kept)best={threshold,...score};","if(!best||score.kept<best.kept)best={threshold,...score};"],
  ['consensus',consensus,'the chart distances of the four observers are above their separations less one',"diagonals=(d(a,c)-1)*(d(a,c)-1)+(d(b,e)-1)*(d(b,e)-1)","diagonals=d(a,c)*d(a,c)+d(b,e)*d(b,e)"],
  ['consensus',consensus,'the place of a record is its direction over the cosine of its conformal time',"radius=1/Math.cos(eta);","radius=1;"],
  ['consensus',consensus,'a boost mixes the time with the place along its axis',"return [c*point[0]+s*along,","return [c*point[0],"],
  ['consensus',consensus,'an own chart holds the records inside its diamond',"const holds=r<room-edge,","const holds=r<room+1,"],
  ['consensus',consensus,'an own chart is the conformal image of the sphere chart',"early=Math.tan((eta-held)/2),late=Math.tan((eta+held)/2)","early=(eta-held)/2,late=(eta+held)/2"],
  ['consensus',consensus,'inside the cone the later chart time belongs to the later record',"same=below?order!==0&&(order>0)===(difference>0):order===0","same=below?order!==0:order===0"],
  ['consensus',consensus,'two own charts are compared on the records inside both',"      if(!first.within[j]||!second.within[j])continue;","      if(!first.within[j])continue;"],
  ['consensus',consensus,'a pair that two charts order differently is counted',"if(coneOrder(first.points,i,j)===coneOrder(second.points,i,j))alike++;","alike++;"],
  ['consensusDeep',consensus,'two records at one point of a chart are not ordered by it',"return dt*dt<space||dt*dt+space<1e-18?0:dt>0?1:-1;","return dt*dt<space?0:dt>0?1:-1;"],
  ['consensus',consensusTool,'the row of the sphere chart scores the sphere chart',"sphere_in_three_directions:score(sphere),","sphere_in_three_directions:score(scoreChart(model,charts.staticSphere(model,places))),"],
  ['consensus',consensusTool,'the row of the sphere of one size scores that chart',"sphere_of_one_size_with_the_version_as_chart_time:score(scoreChart(model,charts.staticSphere(model,places))),","sphere_of_one_size_with_the_version_as_chart_time:score(sphere),"],
  ['consensus',consensusTool,'the layout control uses the layout of the screen',"places_from_the_layout_of_the_screen:score(scoreChart(model,charts.sphere(model,model.screen)))","places_from_the_layout_of_the_screen:score(sphere)"],
  ['consensus',consensusTool,'the shuffled control hands the places to other observers',"places_handed_to_other_observers:score(scoreChart(model,charts.sphere(model,shuffled(places)))),","places_handed_to_other_observers:score(sphere),"],
  ['consensus',consensusTool,'the patch control reads the patch',"greatest_separation:patch.antipodal,...shape(separationSpectrum(patch))},","greatest_separation:patch.antipodal,...shape(separationSpectrum(model))},"],
  ['consensus',consensusTool,'the control is the smallest patch with as many observers',"while(patch.observers<m)patch=consensusPatch({radius:++radius});","while(patch.observers<m+40)patch=consensusPatch({radius:++radius});"],
  ['consensus',consensusTool,'the two readings of the separations keep their names',"name==='chords'?'read_as_chords_of_a_sphere':'as_they_are'","name!=='chords'?'read_as_chords_of_a_sphere':'as_they_are'"],
  ['consensus',consensusTool,'the second own chart belongs to the farthest observer',"if(model.separation[b]>model.separation[far])far=b;","if(model.separation[b]<model.separation[far])far=b;"],
  ['consensus',consensusTool,'the exact first receipts and those within one version keep their names',"predicted_exactly:s.exact,predicted_within_one_version:s.within_one,","predicted_exactly:s.within_one,predicted_within_one_version:s.exact,"],
  ['consensus',consensusTool,'the widest error is printed',"widest_error_in_versions:s.widest_error}","widest_error_in_versions:s.exact}"],
  ['consensus',consensusTool,'the mean error is printed',"mean_error_in_versions:round(s.mean_error),","mean_error_in_versions:round(s.fraction),"],
  ['consensus',consensusTool,'an own chart states the records inside it',"records_inside:chart.inside,","records_inside:model.records,"],
  ['consensus',consensusTool,'an own chart states the pairs inside that keep their order',"pairs_inside_keeping_their_order:s.kept_inside,","pairs_inside_keeping_their_order:s.kept,"],
  // The complete-sphere study.
  ['study',study,'the component of observer 0 is counted on every small sphere',"entry.observers_of_the_component={count:reached,","entry.observers_of_the_component={count:level===5?n:reached,"],
  ['study',study,'the version holding half the origins is exact',"if(half===NONE&&known>=reached/2)half=k;","if(half===NONE&&known>=reached/2)half=level>=5&&level!==8?k+1:k;"],
  ['studyDeep',study,'the Level 1 chart search runs every start',"for(const margin of [.01])for(let seed=1;seed<=4;seed++){","for(const margin of [.01])for(let seed=1;seed<=1;seed++){"],
  ['studyDeep',study,'the farthest observer is the farthest',"const other=name==='farthest'?far:d.indexOf(target)","const other=name==='farthest'?(level>=9?d.indexOf(1):far):d.indexOf(target)"],
];

const root=fileURLToPath(new URL('..',import.meta.url));
const hook='data:text/javascript,'+encodeURIComponent('import{register}from"node:module";register('+JSON.stringify(new URL('mutant-loader.mjs',import.meta.url).href)+');');
const chosen=mutants.filter(([check,file,rule])=>(v.deep||!checks[check].includes('--deep'))&&(!v.only||(check+' '+file+' '+rule).includes(v.only)));
if(v.list){for(const [check,file,rule] of chosen)console.log(checks[check].join(' ').padEnd(44)+file.padEnd(36)+rule);process.exit(0);}
const run=(check,mutant)=>spawnSync(process.execPath,checks[check],{cwd:root,encoding:'utf8',maxBuffer:1<<28,
  env:mutant?{...process.env,NODE_OPTIONS:((process.env.NODE_OPTIONS??'')+' --import='+hook).trim(),LDC_MUTANT:JSON.stringify(mutant)}:process.env});
let failed=0;
// An entry that no longer matches its file would fail its check for the wrong reason.
for(const [,file,rule,search] of chosen){
  const count=readFileSync(root+file,'utf8').split(search).length-1;
  if(count!==1){console.log('STALE     '+file+': '+rule+' (its source text occurs '+count+' times)');failed++;}
}
if(failed)process.exit(1);
// Each check passes on the unchanged source.
const usable=new Set();
for(const check of new Set(chosen.map(m=>m[0]))){
  if(check==='electric'&&!existsSync(root+'target/release/lss')){console.log('skipped   '+checks[check].join(' ')+' (the native runner is not built)');continue;}
  const started=Date.now(),r=run(check);
  if(r.status===0)usable.add(check);
  else{console.log('FAILED    '+checks[check].join(' ')+' fails without any change');failed++;}
  console.log('baseline  '+checks[check].join(' ')+'  '+((Date.now()-started)/1000).toFixed(0)+' s');
}
let killed=0;
for(const [check,file,rule,search,replace] of chosen){
  if(!usable.has(check))continue;
  const r=run(check,{url:new URL('../'+file,import.meta.url).href,search,replace});
  if(r.status===0){console.log('SURVIVED  '+file+': '+rule+'  ('+checks[check].join(' ')+' still passes)');failed++;}
  else{console.log('killed    '+file+': '+rule);killed++;}
}
console.log('\nWeakened rules caught: '+killed+'. Not caught: '+failed+'.');
process.exit(failed?1:0);
