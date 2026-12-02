/** Resolve the complete pi-momentum unit-gap contact against an independent work register. */
const shots=8192,normalize=x=>Number(x.toFixed(8)),norm=a=>a[0]**2+a[1]**2;
const scale=(z,x)=>[z[0]*x,z[1]*x],add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const check=(condition,msg)=>{if(!condition)throw Error(msg);};
const inputs=['far-fronts','near-fronts','localized','d2-pi','bound-pi','d3-pi'];
const kicks=['hold','half-contact','swap'];
const sensors=['idle','even-exchange','detuned','current-quarter','current-full'];
function rngFor(key){let seed=2166136261;for(const c of key)seed=Math.imul(seed^c.charCodeAt(0),16777619);
 return ()=>{seed=(seed+0x9e3779b9)>>>0;let v=seed;v=Math.imul(v^(v>>>16),0x21f0aaad);v=Math.imul(v^(v>>>15),0x735a2d97);return ((v^(v>>>15))>>>0)/4294967296;};}
function counted(p,r){check(p>=-1e-9&&p<=1+1e-9,'Invalid detector probability.');let c=0;for(let i=0;i<shots;i++)c+=r()<p;return c;}
function projection(psi,word){return psi.reduce((v,c,i)=>add(v,scale(c,word[i])),[0,0]);}
function summaryOf(g,branches){
 const occupancy=Array(g.n).fill(0),energy=Array(g.n).fill(0);
 let adjacent=0,bound=0,drive=0,total=0;
 for(const psi of branches){
  bound+=norm(projection(psi,g.B));drive+=norm(projection(psi,g.D));
  for(let i=0;i<psi.length;i++){
   const w=norm(psi[i]),[a,b]=g.sites[i];total+=w;occupancy[a]+=w;occupancy[b]+=w;
   if(b===a+1||a===0&&b===g.n-1)adjacent+=w;
  }
  g.edges.forEach((moves,e)=>{for(const [i,j] of moves)energy[e]+=.5*norm(sub(psi[i],psi[j]));});
 }
 check(Math.abs(total-1)<2e-10&&Math.abs(occupancy.reduce((a,b)=>a+b)-2)<2e-10,'Two-stock source normalization failed.');
 return {occupancy,energy,totalEnergy:energy.reduce((a,b)=>a+b),adjacent,bound,drive};
}
function basis(n,api){
 const labels=Array.from({length:api.exchange_basis_count()},(_,i)=>api.exchange_basis_mask(i));
 const index=new Map(labels.map((m,i)=>[m,i]));
 const vec=d=>{const v=Array(labels.length).fill(0);for(let j=0;j<n;j++)v[index.get((1<<j)|(1<<((j+d)%n)))]=(j%2?-1:1)/Math.sqrt(n);return v;};
 const sites=labels.map(bits=>Array.from({length:n},(_,i)=>i).filter(i=>(bits>>>i)&1));
 const edges=Array.from({length:n},(_,a)=>{const b=(a+1)%n;return labels.flatMap((m,i)=>(m&(1<<a))&&!(m&(1<<b))?[[i,index.get(m^(1<<a)^(1<<b))]]:[]);});
 return {n,sites,edges,B:vec(1),D:vec(2)};
}
export function captureMenu(survey){
 const list=[];for(const r of survey.rings)for(const source of inputs)for(const exposure of [2,4,7])
  for(const kick of kicks)for(const sensor of sensors)for(const stored of [0,1]){
   const id=[r.board,r.id,'capture',source,exposure,kick,sensor,stored].join('-');
   list.push({id,fixture:r.id,board:r.board,source,exposure,kick,sensor,stored,shots});
  }
 return list;
}
const prepCache=new Map();
function before(cfg,ring,api,detail){
 const key=[cfg.source,cfg.exposure,cfg.kick,ring.sites.length].join('/');
 if(!detail&&prepCache.has(key))return prepCache.get(key);
 const n=ring.sites.length;check(api.exchange_init(n,2,n),'Invalid ring.');
 for(let i=0;i<n;i++)check(api.exchange_edge(i,(i+1)%n),'Invalid gap survey.');
 if(cfg.source.endsWith('fronts'))check(api.exchange_packets(cfg.source==='near-fronts'),'Invalid packets.');
 else {const d=cfg.source==='bound-pi'?1:cfg.source==='d3-pi'?3:2;
  check(api.exchange_launch(cfg.source==='localized'?1:0,n/2,d,2),'Invalid source word.');
 }
 const g=basis(n,api),read=()=>g.sites.map((_,i)=>[api.exchange_component(i,0),api.exchange_component(i,1)]);
 const initial=summaryOf(g,[read()]),frames=detail?[{time:0,...initial}]:[];
 for(let i=1;i<=4*cfg.exposure;i++){
  check(api.exchange_step(.25),'Independent stock evolution failed.');
  if(detail)frames.push({time:i/4,...summaryOf(g,[read()])});
 }
 const preKick=summaryOf(g,[read()]),seam=6;
 if(cfg.kick!=='hold')check(api.exchange_single_seam(seam,cfg.kick==='swap'?Math.PI:Math.PI/2),'Addressed exchange failed.');
 const psi=read(),prepared=summaryOf(g,[psi]);
 check(Math.abs(preKick.bound-initial.bound)<1e-10&&Math.abs(preKick.drive-initial.drive)<1e-10,'Free loop changed a resolved eigenmode population.');
 const result={g,initial,preKick,psi,prepared,frames,seam};
 if(!detail)prepCache.set(key,result);return result;
}
export function captureTrial(c,ring,kernel,api,detail=false){
 check(kernel.filter.n===ring.sites.length&&kernel.filter.oriented_current_lowering_over_i===-1,'Unverified reservoir matrix element.');
 const p=before(c,ring,api,detail),{g,psi}=p,rng=rngFor(c.id);
 const theta=c.sensor==='current-quarter'?Math.PI/4:c.sensor==='current-full'?Math.PI/2:0;
 const source=c.stored?g.B:g.D,destination=c.stored?g.D:g.B;
 const inputAmp=projection(psi,source),accepted=norm(inputAmp)*Math.sin(theta)**2;
 const stay=psi.map((z,i)=>add(z,scale(inputAmp,(Math.cos(theta)-1)*source[i])));
 // The oriented-current matrix element is -i in the lowering direction. A resonant pi/2 exposure
 // makes a full transfer; its reverse has the conjugate matrix element.
 const switched=destination.map(v=>scale(inputAmp,(c.stored?1:-1)*Math.sin(theta)*v));
 const post=summaryOf(g,[stay,switched]);
 const meterGap=c.sensor==='detuned'?1.5:1;
 const extra=(c.stored?-1:1)*accepted*meterGap;
 check(Math.abs(p.prepared.totalEnergy-post.totalEnergy-extra)<5e-10,'Work weight fails independent contact energy balance.');
 const loaded=c.stored?1-accepted:accepted;
 const finalWork=counted(loaded,rng),receiver=counted(loaded,rng),bound=counted(post.bound,rng),drive=counted(post.drive,rng);
 let distinct=0;const joint=[0,0,0,0];
 const probStay=norm(projection(stay,g.B)),probMoved=norm(projection(switched,g.B));
 // A joint number/projector comparison uses the same preparation for both records.
 const law=c.stored?[accepted-probMoved,probMoved,1-accepted-probStay,probStay]:[1-accepted-probStay,probStay,accepted-probMoved,probMoved];
 check(law.every(x=>x>=-1e-10)&&Math.abs(law.reduce((a,b)=>a+b)-1)<1e-10,'Invalid joint weight/bound outcomes.');
 for(let j=0;j<shots;j++){let i=0,x=rng();while(i<3&&x>=law[i]){x-=law[i];i++;}joint[i]++;distinct+=((i>>1)!==c.stored);}
 const initialEnergy=p.prepared.energy.map(a=>counted(a,rng)),finalEnergy=post.energy.map(a=>counted(a,rng));
 const e0=initialEnergy.reduce((a,b)=>a+b)/shots,e1=finalEnergy.reduce((a,b)=>a+b)/shots;
 const workDelta=(finalWork/shots-c.stored)*meterGap;
 const err=Math.sqrt((2*g.n+meterGap**2)*Math.log(2*10/.01)/(2*shots));
 const residual=e0-e1-workDelta,pointerRadius=Math.sqrt(Math.log(2*10/.01)/(2*shots));
 const localEntropy=loaded<=1e-12||loaded>=1-1e-12?0:-loaded*Math.log2(loaded)-(1-loaded)*Math.log2(1-loaded);
 const reading={source:c.source,primary_adjacent_before:counted(p.preKick.adjacent,rng),primary_adjacent_after:counted(post.adjacent,rng),
   before_bound:counted(p.prepared.bound,rng),before_reactive:counted(p.prepared.drive,rng),bound_return:bound,reactive_return:drive,
   storage_high:finalWork,secondary_receiver_high:receiver,joint_storage_bound:joint,changed_weight_joint:distinct,
   initial_contact_energy:normalize(e0),final_contact_energy:normalize(e1),work_delta:normalize(workDelta),
   combined_energy_residual:normalize(residual),combined_half_width:normalize(err),independent_balance:Math.abs(residual)<=err,
   independent_receiver_agrees:Math.abs(finalWork-receiver)/shots<=2*pointerRadius,weight_bit_entropy:normalize(localEntropy),
   storage_gap:meterGap,mechanical_mass:null};
 return {reading,frames:detail?[...p.frames,{time:c.exposure,operation:'addressed contact',...p.prepared},{time:c.exposure,operation:'work read',...post}]:[],
  preKick:p.preKick,initial:p.initial,prepared:p.prepared,post,accepted,loaded,law,initialEnergy,finalEnergy,theta,seam:p.seam};
}
