// Public DESI DR2 sky measurements. No angular or radial scale comes from the simulation.
import survey from './data/desi-acceleration.json' with {type:'json'};

export function baoAcceleration() {
  const pairs=survey.pairs.map(({z,transverse,radial,variance_transverse,variance_radial,covariance})=>{
    const floor=(1+z)*Math.log1p(z);
    const variance=variance_transverse+floor*floor*variance_radial-2*floor*covariance;
    if (!(variance>0 && radial>0)) throw Error('Invalid DESI distance covariance or radial scale.');
    return {z,ratio:transverse/radial,floor,score:(floor*radial-transverse)/Math.sqrt(variance)};
  });
  const peak=pairs.reduce((a,b)=>a.score>b.score?a:b);
  return {title:'Test acceleration with galaxy angles and redshifts',offCut:true,activeOffsets:[],
    description:'This stage reads the DESI sky. If expansion never accelerated in a flat geometry, its across-sky to line-of-sight distance ratio has a lower bound at each redshift. The two distances share an acoustic ruler whose length cancels. Compare all six redshifts with their published measurement errors.',
    rows:[
      ['Paired redshifts',String(pairs.length)],
      ['Largest departure at redshift',peak.z.toFixed(3)],
      ['Measured ratio / lower bound for no acceleration',peak.ratio.toFixed(5)+' / '+peak.floor.toFixed(5)],
      ['Departure before accounting for six comparisons',peak.score.toFixed(3)+' standard errors'],
    ]};
}

// Fit the shape to the two most separated radial BAO points before opening
// the three age windows. Each slope is a linear Figure 5 regression operator.
export function baoClockScale() {
  const byRedshift = [...survey.pairs].sort((a,b) => a.z-b.z);
  const low = byRedshift[0], high = byRedshift.at(-1);
  const ratio = low.radial / high.radial;
  const mu = (ratio**2-1) / ((1+high.z)**3 - ratio**2*(1+low.z)**3);
  const clocks = survey.clocks;
  const ages = clocks.sample_redshifts.map(z =>
    (2/3)*Math.log1p(Math.sqrt(1+mu*(1+z)**3))-Math.log1p(z));
  const response = clocks.slope_weights.map((weights,i) => {
    if (weights.length !== ages.length) throw Error('Incomplete galaxy age window.');
    const slope = weights.reduce((acc,w,j) => acc+w*ages[j], 0);
    return -1/((1+clocks.window_redshift[i])*slope);
  });
  const sum = values => values.reduce((a,b) => a+b,0);
  const inferred = sum(clocks.rates)/sum(response);
  const forecast = response.map(value => value*survey.conditional_level_202_rate);
  return {title:'Calibrate the vacuum rate with three galaxy clocks',offCut:true,activeOffsets:[],
    description:'Two radial DESI distances fix the matter-to-vacuum ratio on a flat dust-plus-vacuum history. The three age windows then set its absolute scale. The conditional Level 202 rate also makes a separate forecast through each of the measured windows. All rates use km/s/Mpc.',
    rows:[
      ['Redshifts of the two radial measurements',low.z.toFixed(2)+' / '+high.z.toFixed(2)],
      ['Matter-to-vacuum ratio today',mu.toFixed(5)],
      ['Forecast using the Level 202 rate',forecast.map(v=>v.toFixed(2)).join(' / ')],
      ['Measured rates in the three age windows',clocks.rates.map(v=>v.toFixed(2)).join(' / ')],
      ['Vacuum rate inferred from the clock mean',inferred.toFixed(2)+' km/s/Mpc'],
    ]};
}
