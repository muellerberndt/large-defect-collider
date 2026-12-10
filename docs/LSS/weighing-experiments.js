// readCounts checks every weighing replay's detector records; quarkStages reduces the quark chamber's counts.
import {dataDirectory} from './asset-directory.js';
import {sha256} from './digest.js';

const TAU=2*Math.PI;
const hashes={
  'null-wave-mixture':'9a43611734eb24ecbf64e39818c3a4e4f8a5ddc153017a673971ba4279b70faf',
  'chamber-reference':'bf176b0769107ac6ef263d3ff120a9f9c3e899f00d12c72df6228405914b6178',
  'neutral-gradient':'549e3ff7694404909901bb9debc037163dfdf950224ac9e3bcf3855de512438e',
  'dust-rest-area':'f56035476af888ea5e161dff77dc22579ea28308a29f710f4e8df0051a47197f',
  'native-pair-release':'9f7cb59daab2c709e517acdb79ec88a3892caacba19c69d751c2f6bb34e4233e',
  'tagged-scattering-delay':'d170f514b67fcbd29b0a115fb338b1605f1a79cd86cbee7fc36cd64f57ad53b8',
  'source-clock':'03807c4b557ac7cb82092750b197f30dfdfd16991178f33369cfeead60cf17af',
  'candidate-mass-balance':'36c8de44a0e98f77837d72c7d3e56d9906f1a61df55e831edffc7cc81c02b393',
  'quark-weighing':'0e685fc45b3ca64112523fc3f31d882f55775d08e04a5e1c48812563afd0fd86'
};
const fmt=(x,n=7)=>Number(x.toPrecision(n)).toString();
const band=values=>'['+values.map(x=>fmt(x,8)).join(', ')+']';
const named=s=>s.replaceAll('_',' ');
const stage=(title,description,rows)=>({title,description,rows});

export async function readCounts(id,{base=dataDirectory(),signal}={}){
  const response=await fetch(new URL('weighing/'+id+'.json',base),{signal});
  if(!response.ok)throw Error('The weighing detector records could not be loaded.');
  const bytes=await response.arrayBuffer();
  const digest=Array.from(new Uint8Array(await sha256(bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  if(digest!==hashes[id])throw Error('The weighing records differ from the registered acquisition.');
  return JSON.parse(new TextDecoder().decode(bytes));
}

function gapFromBanks(banks,record){
  const {exposures,phase_radius:phaseRadius,phase_shots:shots}=record;
  if(banks.length!==exposures.length||108*exposures[0]+phaseRadius>=Math.PI||3*phaseRadius>=Math.PI)
    throw Error('The supplied exposures do not resolve the phase winding.');
  let frequency=0;
  banks.forEach(([x,y],index)=>{
    const t=exposures[index];
    if(index&&t!==2*exposures[index-1])throw Error('The next exposure must double.');
    const phase=Math.atan2(2*y/shots-1,2*x/shots-1);
    const turns=Math.round((t*frequency-phase)/TAU);
    frequency=(phase+turns*TAU)/t;
  });
  const error=phaseRadius/exposures.at(-1)+5.1e-11+1e-12;
  // The acquisition writes its gaps and bounds to twelve decimal places.
  const recordGap=value=>Number(value.toFixed(12));
  return {frequency:recordGap(frequency),interval:[recordGap(frequency-error),recordGap(frequency+error)]};
}

export function quarkStages(input){
  const {apparatus,static_shots:shots}=input;
  const length=apparatus.cycle_from_inlet.length;
  const k=apparatus.kappa;
  const grid=1-Math.cos(TAU/length);
  const energy=Object.fromEntries(Object.entries(input.static).map(([arm,[edge,odd]])=>
    [arm,length*(k*edge+odd)/shots]));
  const error=length*(k+1)*Math.sqrt(Math.log(2*12/.01)/(2*shots));
  const ratios={};
  for(const family of ['singlet','doublet']){
    const up=energy['up_'+family],down=energy['down_'+family];
    ratios[family]={value:down/up,interval:[(down-error)/(up+error),(down+error)/(up-error)]};
  }
  const guides={};
  for(const [arm,modes] of Object.entries(input.guided)){
    const plus=gapFromBanks(modes[1],input),minus=gapFromBanks(modes[-1],input);
    const mean=Number(((plus.frequency+minus.frequency)/2).toFixed(12));
    const lo=(plus.interval[0]+minus.interval[0])/2,hi=(plus.interval[1]+minus.interval[1])/2;
    const limits=[grid/lo,grid/hi].sort((a,b)=>a-b);
    const interval=lo*hi>0?[Math.floor(limits[0]*1e5)/1e5,Math.ceil(limits[1]*1e5)/1e5]:null;
    guides[arm]={plus,minus,mean,inverse:grid/mean,interval};
  }
  const zero=gapFromBanks(input.zero_phase,input);
  const ratio=Number((guides.up_singlet.mean/guides.down_singlet.mean).toFixed(3));
  const guideInterval=[Math.floor(1000*guides.down_singlet.interval[0]/guides.up_singlet.interval[1])/1000,
    Math.ceil(1000*guides.down_singlet.interval[1]/guides.up_singlet.interval[0])/1000];
  const f=apparatus.formation;
  const stages=[stage('Book the twelve-port ring',
    'The booked partner reads the historical Level 202 chamber. Each fresh preparation places the +1/3 colour spectator at port 3 and the candidate pair at ports 9 and 8. Their combined colour state is a singlet. The forming and receiving stations also have separate records.',
    [['Formation',String(f.component_id)],['Source / partner / receiver',[f.source_offset,f.partner_offset,f.receiver_offset].join(' / ')],
     ['Partner’s inlet and port cycle',apparatus.cycle_from_inlet.join(' → ')+' → '+apparatus.cycle_from_inlet[0]]]),
    stage('Read occupied boundaries and exchange parity',
      'A uniformly chosen bond is read on fresh copies of each filtered assembly. Multiply the sum of eight times the occupied-boundary frequency and the odd-exchange frequency by twelve.',
      Object.entries(input.static).map(([arm,xy])=>[named(arm),xy.join(' / ')+' clicks · '+fmt(energy[arm],9)+' native energy units'])),
    stage('Compare complete assemblies with one spectator',
      'The two numbers compare down and up preparations at fixed spectator. The intervals cover the twelve detector means simultaneously at 99%. Binding contributes to each whole-assembly energy.',
      Object.entries(ratios).map(([s,r])=>[s+' · down/up',fmt(r.value,9)+' '+band(r.interval)])),
    stage('Release opposite momenta on the guide',
      'A supplied coherent controller prepares and erases the mode label before reading the X/Y control. On each of the two momentum arms, successively doubled exposures resolve the winding of the phase relative to the resting mode.',
      Object.entries(guides).map(([arm,r])=>[named(arm)+' · +1 / −1 gaps',fmt(r.plus.frequency,8)+' / '+fmt(r.minus.frequency,8)])),
    stage('Weigh the guided dispersion',
      'Divide one minus the cosine of one ring momentum step by the mean of the two measured gaps. This finite-grid inertia describes each prepared composite in the booked guide. The weak upper/lower interchange gives equal doublet profiles by symmetry.',
      [...Object.entries(guides).map(([arm,r])=>[named(arm),fmt(r.inverse,8)+' '+(r.interval?band(r.interval):'unresolved')]),
       ['Singlet down/up',fmt(ratio,8)+' '+band(guideInterval)]]),
    stage('Check the zero phase and single spectator',
      'Equal Ramsey arms test the zero of the full phase protocol. A lone spectator on this ring has energy 16 in the resting mode and a first-mode gap of one minus the cosine of one ring step.',
      [['Equal-arm measured gap',fmt(zero.frequency,6)+' '+band(zero.interval)],['One-spectator measured gap',fmt(guides.one_spectator.mean,9)],
       ['One-spectator predicted gap',fmt(grid,9)],['Physical interpretation','Flavour-resolved quark rest masses and an energy conversion for this chamber remain open.']])];
  stages[0].receipt={experiment:'quark-weighing',sourceRecords:input,energy,simultaneousEnergyRadius:error,ratios,guides,zero,guidedRatio:ratio,guidedRatioInterval:guideInterval};
  return stages;
}

export async function runQuarkReplay(kernel,options){return quarkStages(await readCounts('quark-weighing',options));}
