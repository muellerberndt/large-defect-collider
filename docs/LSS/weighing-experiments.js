// These replays reduce the original detector counts on the two separate instruments.
import {dataDirectory} from './asset-directory.js';
import {sha256} from './digest.js';

const TAU=2*Math.PI;
const electron=0.51099895069;
const roles=['light','middle','upper'];
const hashes={
  'null-wave-mixture':'9a43611734eb24ecbf64e39818c3a4e4f8a5ddc153017a673971ba4279b70faf',
  'chamber-reference':'bf176b0769107ac6ef263d3ff120a9f9c3e899f00d12c72df6228405914b6178',
  'neutral-gradient':'549e3ff7694404909901bb9debc037163dfdf950224ac9e3bcf3855de512438e',
  'dust-rest-area':'f56035476af888ea5e161dff77dc22579ea28308a29f710f4e8df0051a47197f',
  'native-pair-release':'9f7cb59daab2c709e517acdb79ec88a3892caacba19c69d751c2f6bb34e4233e',
  'tagged-scattering-delay':'d170f514b67fcbd29b0a115fb338b1605f1a79cd86cbee7fc36cd64f57ad53b8',
  'source-clock':'03807c4b557ac7cb82092750b197f30dfdfd16991178f33369cfeead60cf17af',
  'candidate-mass-balance':'36c8de44a0e98f77837d72c7d3e56d9906f1a61df55e831edffc7cc81c02b393',
  'lepton-recoil':'7581029d0c85109e1030243e75e954092b580f862087288b459e388d526608ee',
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

function daughterOrder(lab,shots){
  const cut=lab.daughter_cut+Math.sqrt(Math.log(2*8192/.01)/(2*shots));
  const banks=Object.values(lab.daughter);
  if(banks.some(bank=>bank.some(row=>row.reduce((a,b)=>a+b)!==shots)))throw Error('Incomplete daughter counts.');
  const edges=[0,1,2].map(i=>[0,1,2].filter(j=>j!==i&&banks.every(b=>b[i][6+j]/shots>cut)));
  const ordered=[0,1,2].sort((a,b)=>edges[a].length-edges[b].length);
  if(!ordered.every((v,i)=>edges[v].length===i&&ordered.slice(0,i).every(w=>edges[v].includes(w))))
    throw Error('The two exposures do not resolve the daughter roles.');
  return ordered;
}

function mass(mesh,q,beat){
  const d=beat/mesh;
  if(!(d>0&&d<=q))throw Error('The recoil lies outside the positive finite branch.');
  return mesh/2*Math.atan2(2*Math.sin(q+d)*Math.sin(q-d),Math.sin(2*d));
}

function readRecoil(input,mesh,line){
  const size=input.chart_circumference*mesh;
  const [x,y]=line.ruler.map(c=>2*c/input.ruler_shots-1);
  const rulerRadius=Math.asin(Math.sqrt(4*Math.log(2*2048/.01)/input.ruler_shots)/Math.hypot(x,y));
  const rulerPhase=Math.atan2(y,x);
  const winding=Math.ceil((rulerPhase-rulerRadius)*size/TAU);
  if(winding<=0||winding!==Math.floor((rulerPhase+rulerRadius)*size/TAU))throw Error('Ruler winding unresolved.');
  const phases=line.beat.map(bank=>{
    const vector=bank.map(([plus,minus,refused])=>{
      if(plus+minus+refused!==input.phase_shots)throw Error('A phase bank lost an outcome.');
      return (plus-minus)/input.phase_shots;
    });
    return {phase:Math.atan2(vector[1],vector[0]),
      radius:Math.asin(Math.sqrt(4*Math.log(2*8192/.01)/input.phase_shots)/Math.hypot(...vector))};
  });
  const [short,long]=phases;
  const turns=Math.round((64*short.phase-long.phase)/TAU);
  const beat=(long.phase+TAU*turns)/64;
  if(Math.abs(beat-short.phase)>short.radius+long.radius/64||2*(short.radius+long.radius/64)>=TAU/64)
    throw Error('The short phase read leaves the long exposure ambiguous.');
  const q=TAU*winding/size;
  // Match the upstream portable receipt precision for the published central scale.
  const nativeMass=mass(mesh,q,Number(beat.toFixed(11)));
  const bounds=[mass(mesh,q,beat+long.radius/64),mass(mesh,q,beat-long.radius/64)];
  if(bounds.some((v,i)=>Math.abs(v-line.interval[i])>2e-10))throw Error('The reconstructed recoil interval differs.');
  return {winding,beat,nativeMass,interval:line.interval};
}

export function leptonStages(input){
  const trials=[];
  for(const [chart,meshes] of Object.entries(input.charts)){
    for(const [name,labs] of Object.entries(meshes)){
      labs.forEach((lab,index)=>{
        const mesh=Number(name),order=daughterOrder(lab,input.pair_shots);
        const pulse=lab.light_pulse;
        if(pulse.arrival_site-pulse.launch_site!==pulse.accepted_ticks||pulse.arrivals!==input.ruler_shots)
          throw Error('The clock and ruler pulse did not close.');
        order.forEach((sector,rank)=>lab.spectra[sector].forEach(line=>{
          trials.push({chart,mesh,station:'AB'[index],role:roles[rank],sector,...readRecoil(input,mesh,line)});
        }));
      });
    }
  }
  const last=trials.filter(t=>t.chart==='independent_charts'&&t.mesh===64);
  const anchor=last.find(t=>t.station==='A'&&t.role==='light'&&t.winding===1);
  const scale=electron/anchor.nativeMass;
  for(const t of trials){
    t.MeV_c2=t===anchor?electron:scale*t.nativeMass;
    t.propagated_bounds_MeV_c2=t===anchor?[electron,electron]:
      [electron*t.interval[0]/anchor.interval[1],electron*t.interval[1]/anchor.interval[0]];
  }
  const labs=input.charts.independent_charts[64];
  const unitRows=(ts)=>ts.map(t=>[t.role+' · kick '+t.winding,fmt(t.MeV_c2,9)+' MeV/c² '+band(t.propagated_bounds_MeV_c2)]);
  const stages=[stage('Identify the roles independently',
    'Each laboratory records the final charged tag and resolved neutral pair at two exposures. Count a daughter link that clears the 12% threshold at both. The number of outgoing links orders the three roles before any energy conversion.',
    labs.map((l,i)=>['Laboratory '+'AB'[i]+' · light / middle / upper tags',daughterOrder(l,input.pair_shots).join(' / ')])),
    stage('Resolve two kicks with the ruler and local clock',
      'Each local interferometer compares a moving packet with the returned reference. The short exposure selects the long exposure’s winding. The finite guide relation maps the shared momentum winding and the measured recoil beat to native mass.',
      last.filter(t=>t.role==='light').map(t=>['Laboratory '+t.station+' · kick '+t.winding,
        fmt(t.beat,11)+' rad per exposure unit · native mass '+fmt(t.nativeMass,10)])),
    stage('Set the electron scale once',
      'Assign the measured electron mass to laboratory A’s light role on its first kick, on mesh 64 with independently oriented charts. Carry that one calibration through all 72 readings. Historically this same apparatus was studied with a muon anchor.',
      [['Electron reference',electron+' MeV/c²'],['Native reference',fmt(anchor.nativeMass,12)],
       ['Conversion',fmt(scale,12)+' MeV/c² per native mass unit']]),
    ...['A','B'].map(s=>stage('Read laboratory '+s+' on both kicks',
      'Each line comes from this laboratory’s own simulated X and Y counts, including refusals. Intervals propagate the finite counting bands of the local measurement and the common electron anchor.',
      unitRows(last.filter(t=>t.station===s)))),
    stage('Change the address selection',
      'Keep the same electron scale on the fixed level-12 and level-13 chart preparations. The light-role shifts quantify dependence on which addresses were sampled. Both meshes, kicks and all three roles are in the exported record.',
      trials.filter(t=>t.mesh===64&&t.winding===1&&t.role==='light').map(t=>[named(t.chart)+' · laboratory '+t.station,fmt(t.MeV_c2,9)+' MeV/c² '+band(t.propagated_bounds_MeV_c2)])),
    stage('Compare local clocks and the light pulse',
      'On the supplied routed guide each laboratory counts accepted appointments. Assigning one Planck time to one accepted tick gives the optional lengths below. The electron calibration alone supplies the mass unit.',
      [...labs.map((l,i)=>['Laboratory '+'AB'[i],l.light_pulse.launch_site+' → '+l.light_pulse.arrival_site+' sites in '+l.light_pulse.accepted_ticks+' accepted ticks']),
       ['Assigned seconds per local tick','5.391247 × 10⁻⁴⁴ s'],['Assigned signal distance per tick',fmt(299792458*5.391247e-44)+' m'],
       ['Assigned 128-tick path',fmt(128*299792458*5.391247e-44)+' m']])];
  stages[0].receipt={experiment:'lepton-recoil',sourceRecords:input,anchor:{station:'A',role:'light',winding:1,chart:'independent_charts',mesh:64,electron_MeV_c2:electron,scale},measurements:trials,
    localTickAssignment:{seconds:5.391247e-44,metresAtLightSpeed:299792458*5.391247e-44}};
  return stages;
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

export async function runLeptonReplay(kernel,options){return leptonStages(await readCounts('lepton-recoil',options));}
export async function runQuarkReplay(kernel,options){return quarkStages(await readCounts('quark-weighing',options));}
