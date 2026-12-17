// Only match a recorded opening when all projections, central count and charge agree.
import clock from './data/reciprocal_seam_v5/world/planck-clock.json' with {type:'json'};
import {job,pin} from './v5-world-model.js';
if(clock.campaign!==job||clock.manifest!==pin||clock.level!==202)throw Error('Clock registration mismatch');
const sign=v=>({'-3':'−1','0':'0','1':'+⅓'})[v];
const scientific=x=>{
  const [a,b]=x.toExponential(5).split('e');
  return `${a} × 10<sup>${Number(b)}</sup>`;
};
export function clockLink(r){
  const [C,x,y,,,,z,charge]=r.registration;
  return './?'+new URLSearchParams({mode:'world',view:'fields',chart:0,who:0,charge,C,x,y,z});
}
export function clockOptions(){
  return `<h2>Stationary phase comparisons</h2>
  <p>Select an opening to see its simulated follow-up. The charge and the background are in units of e.</p>
  <div class="ww-strip" id="w5-clock-links">${clock.examples.map((r,i)=>
   `<a href="${clockLink(r)}">${i===0?'Case 10':sign(r.chargeThirds)+' among '+sign(r.neighbourThirds)}</a>`).join(' · ')}</div>
  <p class="v5-note">Time hypothesis · one continuing centre contact takes one Planck time. Opening counts stay on the selected observer’s own clock.</p>
  <a href="../LSS/data/reciprocal_seam_v5/world/planck-clock.json">Clock and assumptions</a> · <a href="../LSS/data/reciprocal_seam_v5/world/stationary-openings.csv.gz">Phase measurements (CSV.gz)</a>`;
}
export function clockReading(row){
  const r=clock.examples.find(v=>v.registration.every((x,i)=>row[i]===x));
  if(!r)return null;
  const n=r.centreContacts,rate=r.phasePerReturn/n;
  return {...r,radiansPerTick:rate,conditionalSeconds:n*clock.secondsPerTick,conditionalEV:rate*clock.eVPerRadianPerTick,
    assumption:clock.assumption,scope:clock.scope,source:'Isolated simulated continuation',intrinsicRestEnergy:null};
}
export function clockPanel(r){
  if(!r)return '';
  return `<section id="w5-clock-panel">
    <h3>${r.kind} · simulated follow-up</h3>
    <p>${sign(r.chargeThirds)} among ${sign(r.neighbourThirds)}. One return takes ${r.centreContacts} contacts at the centre.</p>
    <div class="ww-data"><span>Radians per return<strong>${r.phasePerReturn.toFixed(7)}</strong></span><span>Radians per tick<strong>${r.radiansPerTick.toFixed(7)}</strong></span></div>
    <p><strong>Planck-time hypothesis</strong> · ${scientific(r.conditionalSeconds)} s per return gives ${scientific(r.conditionalEV)} eV for this confined response.</p>
    <p class="v5-note">The duration assumes one Planck time per contact. The phase includes the surroundings. Individual rest energy remains unresolved.</p>
  </section>`;
}
