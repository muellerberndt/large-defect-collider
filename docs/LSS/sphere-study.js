// Charts of the complete-sphere study. The numbers come from the saved study file, which
// tools/sphere-study.mjs writes and tools/verify-sphere-study.mjs recomputes.
import {mountHeader,assetBase} from './player-shell.js';

mountHeader('');
const by=id=>document.getElementById(id),number=new Intl.NumberFormat('en-US'),tones=['#78f799','#5cdcca','#ffc857','#79caff','#efa4ec','#b7faca'];
// A line chart with labelled axes. `series` are {name, points:[[x,y]…], dashed}.
function chart(canvas,{series,x,y,ticksX,ticksY,low}){
  const box=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2),w=box.width,h=box.height;
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const ctx=canvas.getContext('2d'),left=62,right=18,top=16,bottom=44;
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  const px=v=>left+(v-x.min)/(x.max-x.min)*(w-left-right),py=v=>h-bottom-(v-y.min)/(y.max-y.min)*(h-top-bottom);
  ctx.font='11px ui-monospace, monospace';ctx.fillStyle='#96ab9b';ctx.strokeStyle='#1f3326';ctx.lineWidth=1;
  ctx.textAlign='center';ctx.textBaseline='top';
  for(const [v,label] of ticksX){ctx.beginPath();ctx.moveTo(px(v),top);ctx.lineTo(px(v),h-bottom);ctx.stroke();ctx.fillText(label,px(v),h-bottom+6);}
  ctx.textAlign='right';ctx.textBaseline='middle';
  for(const [v,label] of ticksY){ctx.beginPath();ctx.moveTo(left,py(v));ctx.lineTo(w-right,py(v));ctx.stroke();ctx.fillText(label,left-8,py(v));}
  ctx.textAlign='center';ctx.textBaseline='bottom';ctx.fillText(x.label,(left+w-right)/2,h-4);
  ctx.save();ctx.translate(12,(top+h-bottom)/2);ctx.rotate(-Math.PI/2);ctx.textBaseline='top';ctx.fillText(y.label,0,0);ctx.restore();
  series.forEach((line,i)=>{
    ctx.strokeStyle=line.tone??tones[i%tones.length];ctx.lineWidth=line.dashed?1.2:1.8;ctx.setLineDash(line.dashed?[5,5]:[]);
    ctx.beginPath();line.points.forEach(([a,b],k)=>k?ctx.lineTo(px(a),py(b)):ctx.moveTo(px(a),py(b)));ctx.stroke();ctx.setLineDash([]);
    if(line.dots)for(const [a,b] of line.points){ctx.fillStyle=ctx.strokeStyle;ctx.beginPath();ctx.arc(px(a),py(b),3.2,0,7);ctx.fill();}
    ctx.fillStyle=ctx.strokeStyle;ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillText(line.name,left+12,low?h-bottom-12-15*(series.length-1-i):top+10+15*i);
  });
}
async function main(){
  const response=await fetch(new URL('causal/sphere-study.json',assetBase));
  if(!response.ok)throw Error('The saved study is unavailable.');
  const study=await response.json(),levels=study.levels,last=levels.at(-1),n=study.bins,fraction=i=>(i+.5)/n;
  const draw=()=>{
    chart(by('seal'),{x:{min:.5,max:last.level+.5,label:'sphere level'},y:{min:3,max:13,label:'seal version of observer 0, log₂'},
      ticksX:levels.map(l=>[l.level,String(l.level)]),ticksY:[4,6,8,10,12].map(v=>[v,number.format(2**v)]),
      series:[{name:'observer 0',dots:true,points:levels.map(l=>[l.level,Math.log2(l.observer_0.seal_version)])},{name:'6 · 2^level',dashed:true,tone:'#96ab9b',points:levels.map(l=>[l.level,Math.log2(6*2**l.level)])}]});
    chart(by('shell'),{x:{min:0,max:1,label:'version as a fraction of the seal version'},y:{min:0,max:1.8,label:'new reports per version, scaled'},
      ticksX:[0,.25,.5,.75,1].map(v=>[v,String(v)]),ticksY:[0,.5,1,1.5].map(v=>[v,String(v)]),
      series:[...levels.filter(l=>[4,6,8,10].includes(l.level)).map(l=>({name:'Level '+l.level,points:l.observer_0.new_reports_per_version_over_owners.map((v,i)=>[fraction(i),v])})),
        {name:'round sphere',dashed:true,tone:'#96ab9b',points:Array.from({length:n},(_,i)=>[fraction(i),Math.PI/2*Math.sin(Math.PI*fraction(i))])}]});
    chart(by('agree'),{low:true,x:{min:0,max:1,label:'version of both observers as a fraction of full agreement'},y:{min:0,max:1.02,label:'shared fraction of known origins'},
      ticksX:[0,.25,.5,.75,1].map(v=>[v,String(v)]),ticksY:[0,.25,.5,.75,1].map(v=>[v,String(v)]),
      series:last.agreement.map(p=>({name:p.pair+' ('+number.format(p.enrolled_distance)+' gateways)',points:p.shared_fraction_of_known_origins.map((v,i)=>[fraction(i),v])}))});
    chart(by('births'),{x:{min:.5,max:last.level+.5,label:'sphere level'},y:{min:.03,max:.07,label:'strict births per observer'},
      ticksX:levels.map(l=>[l.level,String(l.level)]),ticksY:[.03,.04,.05,.06,.07].map(v=>[v,v.toFixed(2)]),
      series:[{name:'complete spheres',dots:true,points:levels.map(l=>[l.level,l.strict_per_owner])},{name:'Level 202 region, 14,382,469 observers',dashed:true,tone:'#ffc857',points:[[.5,615378/14382469],[last.level+.5,615378/14382469]]}]});
  };
  draw();new ResizeObserver(draw).observe(document.querySelector('main'));
  const far=last.agreement.at(-1),half=last.observer_0.version_holding_half_the_origins;
  by('seal-note').textContent='Observer 0’s journal seals at version '+levels.map(l=>number.format(l.observer_0.seal_version)).join(', ')+' on Levels '+levels[0].level+' to '+last.level+
    '. From Level 2 on that is 6 · 2^level to within one version. At that rate a journal on the Level 202 sphere would seal after about 3.9 × 10⁶¹ versions, an extrapolation of this rule and no measurement.';
  by('shell-note').textContent='Each curve counts the origins that first reach observer 0 at a version, scaled so that every sphere has the same width and area. The larger spheres fall on one curve. On Level '+last.level+
    ' observer 0 holds half of all origins at version '+number.format(half)+' of '+number.format(last.observer_0.seal_version)+'. The dashed curve is a round sphere crossed at a steady rate. The recorded curve rises, stays level over the middle third and falls, which a round sphere does not do.';
  by('agree-note').textContent='Level '+last.level+'. Both observers stand at the same version. Each curve gives the origins that both hold as a fraction of the origins that either holds. The farthest observer, '+
    number.format(far.enrolled_distance)+' gateways away, shares its first origin with observer 0 at version '+number.format(far.first_shared_origin_at_version)+', half its distance, and the two catalogues are equal at version '+number.format(far.full_agreement_at_version)+'.';
  by('births-note').textContent='A strict birth is a served gateway where a double faced a vacancy and two singles formed. The complete spheres settle at '+last.strict_per_owner.toFixed(4)+
    ' births per observer on Level '+last.level+'. The Level 202 region of the radius-3,000 run reads '+(615378/14382469).toFixed(4)+'.';
  by('ladder').tBodies[0].replaceChildren(...levels.map(l=>{
    const row=document.createElement('tr'),interval=l.causal_interval?.rows.at(-1).records;
    for(const text of [l.level,number.format(l.owners),number.format(l.observer_0.origins_in_its_component),number.format(l.observer_0.seal_version),number.format(l.strict),l.highest_rank,interval?number.format(interval):'not listed']){
      const cell=document.createElement('td');cell.textContent=text;row.append(cell);}
    return row;}));
  const charts=levels[0].charts??[];
  by('ladder-note').textContent='The records between observer 0’s home record and its seal grow about eightfold per level. '+(charts.length?'On Level 1 the searches for a flat chart of that whole history, 120 records, found none with '+
    charts.filter(c=>!c.found).map(c=>c.space===2?'two':'three').join(' or ')+' directions of space. A failed search is no proof.':'');
  by('status').textContent='';
}
main().catch(error=>{by('status').textContent=error.message;});
