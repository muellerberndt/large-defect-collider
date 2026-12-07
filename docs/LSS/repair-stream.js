import records from './data/repair-stream.json' with {type:'json'};
import sky from './data/independent-levels.json' with {type:'json'};

const fraction = value => {
  const [a,b=1] = String(value).split('/').map(Number);
  return a/b;
};

export function repairStream() {
  const w=records.weights.map(fraction);
  const error=fraction(records.error)*w.reduce((sum,c)=>sum+Math.abs(c),0);
  const decode=(trace,templates)=>{
    const samples=trace.map(fraction), words=[];
    const filtered=j=>w.reduce((sum,c,i)=>sum+c*samples[j-i],0);
    for(let j=6;j+1<samples.length;j++) {
      const first=filtered(j);
      if(Math.abs(first)<1)continue;
      const second=filtered(j+1);
      const candidates=templates.filter(t=>Math.abs(first-fraction(t.signature[0]))<=error &&
        Math.abs(second-fraction(t.signature[1]))<=error);
      if(candidates.length!==1)throw Error('Unknown two-writer signature.');
      words.push([j,candidates[0].word]);
      j+=7;
    }
    return words;
  };
  const results=records.records.map((trace,i)=>decode(trace,records.templates[i]));
  if(results.some(r=>JSON.stringify(r)!==JSON.stringify(records.expected)))throw Error('Published writer comparison failed.');
  // Independent sign/location: a source-free held trace after its first write.
  const residual=Math.max(...records.held.flatMap(values=>{
    const y=values.map(fraction);
    return y.slice(6).map((_,j)=>Math.abs(w.reduce((s,c,i)=>s+c*y[6+j-i],0)));
  }));
  if(residual>error)throw Error('Wave recurrence fails on the held writer.');
  return {title:'Recover new repair records while old signals keep ringing',offCut:true,activeOffsets:[],
    description:'Each receiver reads one enrolled seam. The seven-reading filter removes the old free signal. The next two local readings identify the signs chosen at both writing stations without a launch announcement.',
    rows:[
      ['Local services recorded at either reader',String(records.records[0].length)],
      ['Writer pairs recovered, centre / beacon',results.map(r=>r.length).join(' / ')],
      ['Agreed bits in this growing record',String(2*results[0].length)],
      ['Launches dated by the receivers',results[0].map(x=>x[0]).join(', ')],
    ]};
}

export function independentLevels() {
  const [lensLow,,lensHigh]=sky.lens.H_vacuum_quantiles;
  const k=sky.quantile;
  const lo=(sky.local_H0-k*sky.local_sigma)*Math.sqrt(1-sky.omega-k*sky.omega_sigma);
  const hi=(sky.local_H0+k*sky.local_sigma)*Math.sqrt(1-sky.omega+k*sky.omega_sigma);
  const levels=(low,high)=>{
    const min=Math.ceil(202+Math.log2(sky.rate/high)),max=Math.floor(202+Math.log2(sky.rate/low));
    return min>max?'none':Array.from({length:max-min+1},(_,i)=>i+min).join(', ');
  };
  return {title:'Check the fixed screen level against other distance measurements',offCut:true,activeOffsets:[],
    description:'At fixed cell area and horizon interpretation, each extra level halves the vacuum rate. The quasar lens posterior uses the published matter prior. The local distance network uses the Pantheon+ matter fraction on the same flat dust-plus-vacuum branch. Rates are in km/s/Mpc.',
    rows:[
      ['Vacuum rates, levels 201 / 202 / 203',[2*sky.rate,sky.rate,sky.rate/2].map(x=>x.toFixed(2)).join(' / ')],
      ['Lens-only 95% interval',lensLow.toFixed(2)+' to '+lensHigh.toFixed(2)],
      ['Local network and supernova interval',lo.toFixed(2)+' to '+hi.toFixed(2)],
      ['Admitted levels, lens / local network',levels(lensLow,lensHigh)+' / '+levels(lo,hi)],
    ]};
}
