import {sha256} from './digest.js';
export const modes=['coherent','parked','unread','dephased','sharp','durable','erased','mixed','singlet_ref','equal_ref'];
export const modeLabels={coherent:'Coherent exchange pointer',parked:'Parked quiet contact',unread:'Read and discard pointer',dephased:'Dephased strict sources',sharp:'Record facing Z before exchange',durable:'Durable direct/swap marker',erased:'Return the path marker to blank',mixed:'Independent matched stocks',singlet_ref:'Facing singlet calibration',equal_ref:'Equal facing signs calibration'};
const check=(x,msg)=>{if(!x)throw Error(msg);};
const near=(a,b,eps=4e-12)=>Math.abs(a-b)<=eps;
const signs=[[1,1],[1,-1],[-1,1],[-1,-1]];
const hex=buf=>[...new Uint8Array(buf)].map(x=>x.toString(16).padStart(2,'0')).join('');
export async function prepareSwap(module,sources,operators){
  const w=(await WebAssembly.instantiate(module)).exports,arms={};
  for(const [m,name] of modes.entries()){
    const declared=operators.modes[name],n=w.swap_branches(m),branches=[];
    check(declared.branches.length===n,'Outcome roster differs from exact Kraus operators.');
    for(let b=0;b<n;b++){
      const src=declared.branches[b],frequency=w.swap_frequency(m,b),ptr=w.swap_pointer(m,b);
      check(ptr===src.pointer,'Archive exchange tag differs.');
      for(let i=0;i<16;i++)for(let j=0;j<16;j++)check(near(w.swap_full(m,b,i,j),src.fourStockNumerator[16*i+j]/64),'Rust and rational full four-stock branch differ.');
      for(let i=0;i<4;i++)for(let j=0;j<4;j++)check(near(w.swap_remote(m,b,i,j),src.remoteNumerator[4*i+j]/64),'Rust and independent remote marginal differ.');
      branches.push({pointer:ptr,mark:src.mark,frequency});
    }
    const bySetting={};
    for(const reference of ['primary','held'])for(const protocol of ['chsh','basis']){
      const left=protocol==='chsh'?['A0','A1']:['Z','X'],right=protocol==='chsh'?['B0','B1']:['Z','X'];
      const law=[],labels=[],tag=reference+'/'+protocol,expected=declared.fullDetectorLaws[tag],axes=sources.axes[reference];
      for(const la of left)for(const rb of right){
        const settings=[];
        for(let b=0;b<n;b++){
          const joint=signs.map(([lo,ro])=>w.swap_outcome(m,b,lo,ro,...axes[la].bloch,...axes[rb].bloch));
          check(joint.every((p,i)=>near(p,expected[law.length][b][i])),'Rust and full four-stock detector contraction differ.');
          check(near(joint.reduce((a,c)=>a+c,0),branches[b].frequency),'Facing receipt depends on a remote analyzer setting.');
          settings.push(joint.map(x=>Math.max(0,x)));
        }
        law.push(settings);labels.push([la,rb]);
      }
      bySetting[tag]={law,labels};
    }
    arms[name]={branches,...bySetting,panels:declared.panels};
  }
  Object.defineProperty(arms,'workEngine',{value:w});return arms;
}
export function verifyWorkLaw(arms,dossier){
  const w=arms.workEngine,incident={return:[0,3],park:[1,2],miss:[4,5]};
  for(const [plan,methods] of Object.entries(dossier.plans)){
    const first=incident[methods[0]][0],second=incident[methods[1]][1];
    for(const [mode,law] of Object.entries(dossier.terminalLaws[plan])){
      const m=modes.indexOf(mode);
      for(const [branch,entry] of law.entries())for(let energy=0;energy<2;energy++){
        const measured=w.swap_return_joint(m,branch,first,second,energy);
        check(near(measured,entry.terminalNumerators[energy]/dossier.branchDenominator),'Rust and the exact physical return-work survey differ.');
      }
    }
  }
  for(const [coupling,tag] of ['resonant','half-dwell','park-load'].entries()){
    for(let sector=0;sector<4;sector++)for(let outcome=0;outcome<4;outcome++){
      const predicted=dossier.couplings[tag].jointTerminalAndLoad[Number(sector===0)][outcome];
      check(near(w.swap_weight_law(sector,coupling,outcome),predicted),'Independent outgoing stock and weight readout differs.');
    }
  }
}
function rng(seed){
  let a=seed>>>0;
  return ()=>{
    a=(a+0x9e3779b9)>>>0;
    let w=Math.imul(a^(a>>>16),0x21f0aaad);w=Math.imul(w^(w>>>15),0x735a2d97);
    return (w^(w>>>15))>>>0;
  };
}
function select(values,u){
  let sum=0;for(let i=0;i<values.length;i++){sum+=values[i];if(u<sum)return i;}
  if(sum>1-1e-11)return values.length-1;
  throw Error('Sampler lacks unit total probability.');
}
export function sumCounts(first,later){
  if(!first)return structuredClone(later);
  for(let a=0;a<4;a++)for(let b=0;b<first[a].length;b++)for(let o=0;o<4;o++)first[a][b][o]+=later[a][b][o];
  return first;
}
export function stats(branches,counts,filter='all'){
  let selected=0,total=0;
  const correlations=counts.map(plane=>{
    const n=[0,0,0,0];
    for(const [b,row] of plane.entries())for(const [j,v] of row.entries()){
      total+=v;if(filter==='all'||branches[b].pointer===filter){n[j]+=v;selected+=v;}
    }
    const sum=n.reduce((a,b)=>a+b,0),e=sum?(n[0]+n[3]-n[1]-n[2])/sum:null;
    return {counts:n,total:sum,expectation:e,se:e!==null&&sum>1?Math.sqrt(Math.max(0,1-e*e)/(sum-1)):null};
  });
  const valid=correlations.every(q=>q.expectation!==null);
  const score=valid?correlations.reduce((a,c,i)=>a+(i===3?-1:1)*c.expectation,0):null;
  const scoreSE=correlations.every(q=>q.se!==null)?Math.sqrt(correlations.reduce((a,c)=>a+c.se*c.se,0)):null;
  return {selected,total,rate:selected/total,correlations,score,scoreSE};
}
export async function acquireSwap(arms,trial,retain=false){
  const a=arms[trial.mode],key=trial.reference+'/'+trial.protocol,{law}=a[key];
  const counts=law.map(plane=>plane.map(()=>[0,0,0,0]));
  const left=rng(trial.seed^0x908fea45),right=rng(trial.seed^0x5b91cf23),facing=rng(trial.seed^0x53ac679d),remote=rng(trial.seed^0xa10375bc);
  const frequency=a.branches.map(r=>r.frequency),conditional=law.map(plane=>plane.map((v,i)=>v.map(p=>frequency[i]?p/frequency[i]:0)));
  const receipt=new Uint8Array(trial.exposures);
  for(let i=0;i<receipt.length;i++){
    // These bookings use different deterministic streams. The local facing pointer
    // has its own stream, independent of the later remote analyzer bookings.
    const b=select(frequency,(facing()+.5)/4294967296),s=(left()>>>31)*2+(right()>>>31);
    const o=select(conditional[s][b],(remote()+.5)/4294967296);
    counts[s][b][o]++;receipt[i]=(s<<5)|(b<<2)|o;
  }
  const digest=hex(await sha256(receipt));return {digest,counts,receipt:retain?receipt:null};
}
export const unpackReceipt=byte=>({setting:byte>>5,branch:(byte>>2)&7,outcome:byte&3});
export const names=['++','+−','−+','−−'];
export function sourceAt(file,index){return Object.fromEntries(file.columns.map((c,i)=>[c,file.rows[index][i]]));}

function information(h){
  const total=h.reduce((s,row)=>s+row.reduce((a,b)=>a+b,0),0);
  if(!total)return 0;
  const r=h.map(row=>row.reduce((a,b)=>a+b,0)),c=h[0].map((_,j)=>h.reduce((s,row)=>s+row[j],0));
  let value=0;
  for(let i=0;i<r.length;i++)for(let j=0;j<c.length;j++)if(h[i][j])value+=h[i][j]/total*Math.log2(h[i][j]*total/(r[i]*c[j]));
  return Math.abs(value)<1e-14?0:value;
}
export function tagInformation(branches,cube){
  return cube.map(plane=>{
    const counts=Array.from({length:3},()=>[0,0,0,0]),full=plane.map(v=>v.slice());
    for(const [b,row] of plane.entries())for(let j=0;j<4;j++)counts[branches[b].pointer+1][j]+=row[j];
    return {pointerJointBits:information(counts),pointerLeftBits:information(counts.map(n=>[n[0]+n[1],n[2]+n[3]])),
      pointerRightBits:information(counts.map(n=>[n[0]+n[2],n[1]+n[3]])),allFacingJointBits:information(full)};
  });
}
