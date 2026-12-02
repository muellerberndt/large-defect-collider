// Each energy bin retains its exact native multiplicity and transport sector.
export function energyBins(phase) {
  return phase.components.map(ids=>{
    const bins=new Map();
    for(const id of ids){
      const s=phase.states[id];
      bins.set(s.numerator,{numerator:s.numerator,energy:s.diagnosticEnergy,multiplicity:(bins.get(s.numerator)?.multiplicity??0)+1});
    }
    return [...bins.values()].sort((a,b)=>a.numerator-b.numerator);
  });
}
const ln2=Math.LN2;
function nats(p){return p>0?-p*Math.log(p):0;}
function sectorMoment(bins,beta){
  const shift=beta>=0?bins[0].energy:bins.at(-1).energy;
  const raw=bins.map(row=>row.multiplicity*Math.exp(-beta*(row.energy-shift)));
  const z=raw.reduce((a,b)=>a+b,0),p=raw.map(v=>v/z),logZ=Math.log(z)-beta*shift;
  const energy=bins.reduce((v,b,i)=>v+p[i]*b.energy,0);
  const variance=bins.reduce((v,b,i)=>v+p[i]*(b.energy-energy)**2,0);
  return {p,energy,variance,entropyNats:beta*energy+logZ,logZ};
}
export function canonical(bins,weights,beta) {
  const moments=bins.map(s=>sectorMoment(s,beta));
  const mean=moments.reduce((v,s,i)=>v+weights[i]*s.energy,0);
  const variance=moments.reduce((v,s,i)=>v+weights[i]*s.variance,0);
  const between=moments.reduce((v,s,i)=>v+weights[i]*(s.energy-mean)**2,0);
  let entropyNats=weights.reduce((v,w)=>v+nats(w),0);
  moments.forEach((s,i)=>{entropyNats+=weights[i]*s.entropyNats;});
  return {energy:mean,withinVariance:variance,betweenVariance:between,totalVariance:variance+between,
    heatCapacity:beta*beta*variance,configurationEntropyBits:entropyNats/ln2,moments};
}
function bisect(left,right,test) {
  for(let n=0;n<64;n++){const mid=(left+right)/2;if(test(mid))left=mid;else right=mid;}
  return (left+right)/2;
}
function chargeTemperature(bins,weights,count,energy) {
  const avg=energy/count;
  // Signed hypotheses keep the beta=0 calibration away from a statistical boundary.
  const lo=-16,hi=32,tolerance=1e-12;
  const left=canonical(bins,weights,lo).energy,right=canonical(bins,weights,hi).energy;
  if(avg>=left-tolerance||avg<=right+tolerance)return {estimate:null,profile95:null,information:null};
  const estimate=bisect(lo,hi,beta=>canonical(bins,weights,beta).energy>avg);
  // Conditional likelihood of independently measured terminal energies. Multiplicity
  // terms cancel in the likelihood ratio for a fixed observed bin and sector.
  const likelihood=beta=>{
    const moments=canonical(bins,weights,beta).moments;
    return -beta*energy-count*moments.reduce((sum,m,i)=>sum+weights[i]*m.logZ,0);
  };
  const target=likelihood(estimate)-1.920729410347062;
  const lower=likelihood(lo)<target?bisect(lo,estimate,b=>likelihood(b)<target):null;
  const upper=likelihood(hi)<target?bisect(estimate,hi,b=>likelihood(b)>target):null;
  return {estimate,profile95:[lower,upper],information:count*canonical(bins,weights,estimate).withinVariance};
}

export function measuredThermometer(phase,bins,runs,beta) {
  const counts=bins.map(s=>s.map(()=>0)),numeratorIndices=bins.map(s=>new Map(s.map((bin,i)=>[bin.numerator,i])));
  let totalEnergy=0;
  for(const run of runs){
    const s=phase.states[run.terminal];counts[run.sector][numeratorIndices[run.sector].get(s.numerator)]++;
    totalEnergy+=s.diagnosticEnergy;
  }
  const ns=counts.map(row=>row.reduce((a,b)=>a+b,0)),weights=ns.map(n=>n/runs.length),mean=totalEnergy/runs.length;
  let entropyNats=weights.reduce((v,w)=>v+nats(w),0),withinVariance=0,totalPopulationVariance=0,occupiedBins=0;
  for(const [sector,row] of counts.entries()){
    if(ns[sector]===0)continue;
    const sectorMean=row.reduce((a,n,i)=>a+n*bins[sector][i].energy,0)/ns[sector];
    let ss=0;
    row.forEach((n,i)=>{
      const p=n/ns[sector],bin=bins[sector][i];
      if(n){occupiedBins++;entropyNats+=weights[sector]*(nats(p)+p*Math.log(bin.multiplicity));}
      ss+=n*(bin.energy-sectorMean)**2;
      totalPopulationVariance+=n*(bin.energy-mean)**2;
    });
    if(ns[sector]<2)throw Error('A fixed sector needs two independent terminal energies for the variance meter.');
    withinVariance+=weights[sector]*ss/(ns[sector]-1);
  }
  const unconditionedBins=new Map();
  for(const sector of bins)for(const b of sector){
    if(!unconditionedBins.has(b.numerator))unconditionedBins.set(b.numerator,{...b,multiplicity:0});
    unconditionedBins.get(b.numerator).multiplicity+=b.multiplicity;
  }
  const pooled=[...unconditionedBins.values()].sort((a,b)=>a.energy-b.energy);
  return {count:runs.length,sectorCounts:ns,weights,counts,terminalEnergy:mean,
    terminalEnergySE:Math.sqrt(totalPopulationVariance/(runs.length-1)/runs.length),
    withinVariance,pooledVariance:totalPopulationVariance/(runs.length-1),
    fluctuationHeatCapacity:beta*beta*withinVariance,binEntropyBits:entropyNats/ln2,occupiedBins,
    fit:chargeTemperature(bins,weights,runs.length,totalEnergy),
    unrestrictedFit:chargeTemperature([pooled],[1],runs.length,totalEnergy)};
}

// A single seed appears in both thermostat arms. Resample matched terminal pairs
// inside each observed transport sector so the prepared mixture stays fixed.
export function pairedResponse(phase,bins,low,high,betaLo,betaHi) {
  if(low.length!==high.length)throw Error('Calorimeter arms have unequal repetition counts.');
  const ds=low.map((a,i)=>{
    const b=high[i];
    if(a.seed!==b.seed||a.sector!==b.sector||a.initial!==b.initial)throw Error('Calorimeter arms lost their matched preparation.');
    return phase.states[b.terminal].diagnosticEnergy-phase.states[a.terminal].diagnosticEnergy;
  });
  const derivative=ds.reduce((a,b)=>a+b,0)/ds.length/(betaHi-betaLo);
  const se=Math.sqrt(ds.reduce((n,v)=>n+(v/(betaHi-betaLo)-derivative)**2,0)/(ds.length-1)/ds.length);
  const lower=measuredThermometer(phase,bins,low,betaLo),upper=measuredThermometer(phase,bins,high,betaHi);
  const beta=(betaLo+betaHi)/2;
  const entropyChange=(upper.binEntropyBits-lower.binEntropyBits)*ln2;
  const dE=upper.terminalEnergy-lower.terminalEnergy;
  let random=73724123;
  function sampleIndex(n){random=(Math.imul(1664525,random)+1013904223)>>>0;return Math.floor((random/4294967296)*n);}
  const strata=bins.map((_,i)=>low.flatMap((r,j)=>r.sector===i?[j]:[]));
  const draws=2048,capacity=[],entropySlope=[];
  // Endpoints and exact bin multiplicities suffice for a resample of either entropy meter.
  function outcomes(list){
    const counts=bins.map(s=>s.map(()=>0)),sums=new Array(bins.length).fill(0);
    for(const r of list){const st=phase.states[r.terminal],si=r.sector;
      const i=bins[si].findIndex(b=>b.numerator===st.numerator);counts[si][i]++;sums[si]+=st.diagnosticEnergy;}
    const n=list.length;let entropy=strata.reduce((sum,s)=>sum+nats(s.length/n),0);
    for(const [si,rows] of counts.entries())for(const [j,c] of rows.entries())if(c)entropy-=c/n*Math.log(c/strata[si].length/bins[si][j].multiplicity);
    return {entropy,energy:sums.reduce((a,b)=>a+b,0)/n};
  }
  for(let d=0;d<draws;d++){
    const indices=strata.flatMap(ids=>ids.map(()=>ids[sampleIndex(ids.length)]));
    const a=outcomes(indices.map(i=>low[i])),b=outcomes(indices.map(i=>high[i])),e=b.energy-a.energy;
    capacity.push(-beta*beta*e/(betaHi-betaLo));
    if(Math.abs(e)>1e-12)entropySlope.push((b.entropy-a.entropy)/e);
  }
  const ci=a=>{a.sort((x,y)=>x-y);return [a[Math.floor(.025*a.length)],a[Math.floor(.975*a.length)]];};
  return {betaLo,betaHi,count:ds.length,capacityFromPerturbation:-beta*beta*derivative,
    capacitySE:beta*beta*se,capacityBootstrap95:ci(capacity),energyDifference:dE,entropyChangeNats:entropyChange,
    entropySlope:dE===0?null:entropyChange/dE,entropySlopeBootstrap95:entropySlope.length?ci(entropySlope):null};
}
