// Covariate-matched finite-campaign comparisons on fresh detector seeds.
function mean(v){return v.reduce((a,b)=>a+b,0)/v.length;}
function quantile(sorted,q){
  const i=(sorted.length-1)*q,lo=Math.floor(i),hi=Math.ceil(i);
  return sorted[lo]*(1-(i-lo))+sorted[hi]*(i-lo);
}
function resampler(seed) {
  let state=seed;
  return n=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return Math.floor(state*n/4294967296);
  };
}
function signTail(negative,positive) {
  const n=positive+negative;
  if(!n)return 1;
  let term=2**(-n),tail=term;
  const smaller=Math.min(negative,positive);
  for(let k=1;k<=smaller;k++){term*=((n-k+1)/k);tail+=term;}
  return Math.min(1,2*tail);
}
function matched(rows,contrast,board,cohort) {
  const source=rows.filter(x=>x.board===board&&x.cohort===cohort&&x.density==='three fifths'&&
    (contrast==='plasma-minus-gas'?x.category==='plasma'&&x.gatePolicy==='all':
      x.category===contrast.split('-')[0]&&x.gatePolicy==='enrolled'));
  const byId=new Map(rows.map(r=>[r.id,r])),strata=new Map(),differences=[];
  for(const test of source){
    const other=contrast==='plasma-minus-gas'?test.id.replace('-plasma-','-gas-'):test.id.replace(/-e$/,'-a');
    const control=byId.get(other);
    if(control.seed!==test.seed||control.readings.attempts!==test.readings.attempts)throw Error('Unmatched ensemble exposures.');
    const delta=(test.readings.accepted-control.readings.accepted)/test.readings.attempts;
    differences.push(delta);
    if(!strata.has(test.patch))strata.set(test.patch,[]);
    strata.get(test.patch).push(delta);
  }
  const groups=[...strata.values()],random=resampler(2012136),replicas=[];
  // Fixed patch set, independent paired-seed resampling within each patch, equal patch weight.
  for(let rep=0;rep<4096;rep++){
    let value=0;
    for(const group of groups){
      let sum=0;for(let h=0;h<group.length;h++)sum+=group[random(group.length)];
      value+=sum/group.length;
    }
    replicas.push(value/groups.length);
  }
  replicas.sort((a,b)=>a-b);
  const negative=differences.filter(d=>d<0).length,positive=differences.filter(d=>d>0).length;
  return {board,cohort,contrast,density:'three fifths',pairs:differences.length,patches:groups.length,
    meanRateDifference:mean(groups.map(mean)),bootstrap95:[quantile(replicas,.025),quantile(replicas,.975)],
    negative,positive,tied:differences.length-negative-positive,signTestTwoSided:signTail(negative,positive),
    max:differences.reduce((a,b)=>Math.max(a,b),-Infinity),min:differences.reduce((a,b)=>Math.min(a,b),Infinity)};
}
function predictiveInterval(probabilities) {
  // Independent registry seeds under the declared stochastic law; each patch gives its own rate.
  const pmf=new Float64Array(probabilities.length+1);pmf[0]=1;
  for(const [i,p] of probabilities.entries()){
    for(let j=i+1;j>0;j--)pmf[j]=pmf[j]*(1-p)+pmf[j-1]*p;
    pmf[0]*=1-p;
  }
  let cdf=0,lo=null,hi=null;
  for(const [i,p] of pmf.entries()){
    cdf+=p;
    if(lo==null&&cdf>=.025)lo=i;
    if(hi==null&&cdf>=.975)hi=i;
  }
  return [lo,hi];
}
export function analyzeDynamics(rows) {
  const heldInputs=rows.filter(x=>x.category==='gas'||x.category==='plasma'),matchedEffects=[];
  for(const board of ['l202','l13'])for(const cohort of ['discovery','held-out'])for(const contrast of ['plasma-minus-gas','gas-enrolled-minus-all','plasma-enrolled-minus-all'])
    matchedEffects.push(matched(heldInputs,contrast,board,cohort));
  const thermal=rows.filter(r=>r.category==='thermal_strand'),fixedReference=[];
  for(const board of ['l202','l13'])for(const acceptPerGap of [1,.5,.25]){
    const runs=thermal.filter(r=>r.board===board&&r.access==='fixed'&&r.acceptPerGap===acceptPerGap);
    const rates=runs.map(r=>r.readings.expectedFinalFragmentProbability);
    fixedReference.push({board,acceptPerGap,trials:runs.length,observedFinalFragments:runs.reduce((sum,r)=>sum+r.readings.finalTwoFragments,0),
      expectedFinalFragments:rates.reduce((a,b)=>a+b,0),predictive95:predictiveInterval(rates)});
  }
  const sum=(xs,name)=>xs.reduce((n,r)=>n+r.readings[name],0);
  const thermalEvents={trials:thermal.length,proposals:sum(thermal,'proposals'),accepted:sum(thermal,'accepted'),
    fissions:sum(thermal,'fissions'),fusions:sum(thermal,'fusions'),releasingFissions:sum(thermal,'releasingFission'),
    releasingFusions:sum(thermal,'releasingFusion'),sameHistoryReleases:thermal.filter(r=>r.readings.releasingFission&&r.readings.releasingFusion).length,
    cumulativeStorageReceived:sum(thermal,'grossOut'),cumulativeStorageSupplied:sum(thermal,'grossIn')};
  const work=rows.filter(r=>r.category==='endpoint_work');
  const energyScan={trials:work.length,uniformConfirmed:work.filter(r=>r.readings.uniform&&!r.readings.heldError).length,
    changedLinkDetected:work.filter(r=>!r.readings.uniform&&r.readings.heldError===2).length,
    zeroInverse:work.filter(r=>r.readings.inverseBalanceGaps===0).length};
  return {matchedEffects,fixedReference,thermalEvents,energyScan};
}
