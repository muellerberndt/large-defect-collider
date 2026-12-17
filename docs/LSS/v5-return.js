// Only the two observed return frequencies enter this comparison.
export function decodeReturns(bank,counts){
  const {N,stops}=bank.pair;
  if(counts.length!==stops.length||counts.some(x=>!Number.isInteger(x)||x<0||x>N))return null;
  const radius=bank.pair.separation/2;
  const options=[];
  for(const [j,rates] of bank.menu.templates.entries()){
    if(Math.hypot(...stops.map((t,i)=>rates[t-1]-counts[i]/N))<=radius)options.push(j);
  }
  if(options.length!==1)return {options};
  const idx=options[0],[contrast,...pattern]=bank.menu.pattern[idx];
  const uniform=pattern.every(n=>n===0);
  const matches=bank.comparison.classes.filter(r=>Math.abs(r.tag-r.bg)===contrast&&(uniform||r.bg===1));
  const angles=uniform?matches[0].mean:null;
  return {options,idx,contrast,pattern,uniform,angles,assignments:matches.map(r=>[r.tag,r.bg])};
}

export function returnReader(root,bank){
  const el=id=>root.querySelector('#sm-'+id);
  const example=el('example');
  if(!example)return;
  const fields=bank.pair.stops.map(t=>el('hit'+t));
  const link=el('origin');
  const charge=n=>({'-3':'−1','0':'0','1':'+⅓'})[n];
  function read(){
    const hits=fields.map(t=>t.valueAsNumber);
    const result=decodeReturns(bank,hits);
    const r=bank.examples.find(x=>x.counts.every((n,j)=>n===hits[j]));
    link.hidden=!r;
    if(r){
      const [C,x,y,,,,z,q]=r.opening;
      link.href='./?mode=world&view=fields&chart=0&charge='+q+'&C='+C+'&x='+x+'&y='+y+'&z='+z;
      link.textContent='View the opening record for '+r.home+' ↗';
      example.value=String(bank.examples.indexOf(r));
    }else example.value='';
    const show=el('reading');
    if(!result){show.textContent='Enter two whole counts from 0 to 35,377.';return;}
    if(result.options.length!==1){
      show.textContent=result.options.length?'These readings leave several patterns possible.':'No calibrated pattern fits both readings within half the minimum separation.';
      return;
    }
    const pairs=result.assignments.map(([a,b])=>charge(a)+' with '+charge(b)+' neighbours').join(' or ');
    const lines=result.angles?'Six predicted frequency differences in radians per return are '+result.angles.map(x=>x.toFixed(5)).join(', ')+'.':
      'The neighbours exchange different labels. A model with only four tag positions misses part of the signal.';
    show.textContent='Compatible centre charge in electric units is '+pairs+'. '+lines;
  }
  function preset(){
    const r=bank.examples[example.value];
    fields.forEach((x,i)=>x.value=r?r.counts[i]:'');
    read();
  }
  fields.forEach(x=>x.oninput=read);
  example.onchange=preset;
  preset();
}
