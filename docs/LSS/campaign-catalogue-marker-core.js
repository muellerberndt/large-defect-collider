export const words=[-6,-3,-1,0,1,3,6],shots=4096,phases=8;
export const panels={
  'before-slit':{label:'Incoming stocks · slit pulse',formed:false,drive:'slit',bases:['sharp']},
  'before-common':{label:'Incoming stocks · aligned pulse on both',formed:false,drive:'common',bases:['sharp']},
  'formed-slit':{label:'Formed pair · slit pulse',formed:true,drive:'slit',bases:['XX','ZZ']},
  'formed-common':{label:'Formed pair · aligned pulse on both',formed:true,drive:'common',bases:['XX','ZZ']},
};
const signs=['++','+-','-+','--'],entropy=p=>-p.reduce((sum,v)=>sum+(v>0?v*Math.log2(v):0),0);
const cap=x=>Math.min(1,Math.max(0,Math.round(x*2**48)/2**48));
function hash(text){let h=2166136261;for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
function fraction(text){const [a,b]=String(text).split('/').map(Number);return a/(b??1);}
function projected(bit,stock,basis){return basis==='ZZ'?Number(bit===stock):(bit&&stock?-Math.SQRT1_2:Math.SQRT1_2);}
function traceModel(target,panel,k,basis,phase){
  const {formed,drive}=panels[panel],angle=-k*Math.PI/6,phi=phase*2*Math.PI/phases,counts={};
  const applied=exponent=>[Math.cos(angle*exponent),Math.sin(angle*exponent)];
  if(!formed){
    const exponent=drive==='common'||target.stocks_slit_then_source[0]===2?1:0;
    const [ar,ai]=applied(exponent);
    const mean=ar*Math.cos(phi)+ai*Math.sin(phi);
    counts.sharp=[(1+mean)/2,(1-mean)/2];
  }else for(let j=0;j<4;j++){
    const outcomes=[j>>1,j&1],pair=[0,0];
    for(const component of target.collar_components){
      let idle=0,drivenRe=0,drivenIm=0;
      component.entries.forEach((entry,index)=>{
        const value=fraction(entry);if(!value)return;
        const a=index>>1,b=index&1,projector=projected(outcomes[0],a,basis)*projected(outcomes[1],b,basis);
        const [re,im]=applied(Number(a===0)+(drive==='common'?Number(b===0):0));
        idle+=projector*value;drivenRe+=projector*value*re;drivenIm+=projector*value*im;
      });
      for(const [i,d] of [1,-1].entries())pair[i]+=((drivenRe+d*Math.cos(phi)*idle)**2+(drivenIm+d*Math.sin(phi)*idle)**2)/4;
    }
    counts[signs[j]]=pair;
  }
  const sum=[0,1].map(i=>Object.values(counts).reduce((s,v)=>s+v[i],0)),ref=target.phase_reference.find(r=>r.turns===k&&r.drive===drive);
  if(Math.abs(sum[0]+sum[1]-1)>1e-12)throw Error('A collar-labelled quantum target lost probability.');
  if(formed&&Math.abs(sum[0]-sum[1]-(ref.real*Math.cos(phi)+ref.imag*Math.sin(phi)))>1e-12)
    throw Error('The local pointer contraction disagrees with the independently derived strict-column amplitude.');
  const groups=Object.keys(counts),cdf=[0,1].map(i=>{let acc=0;return groups.map(g=>cap(acc+=sum[i]>0?counts[g][i]/sum[i]:0));});
  return {groups,cdf,positive:cap(sum[0])};
}
const delta=n=>Math.sqrt(Math.log(2*512/.01)/(2*n));
const bucket=(plus,total)=>({plus,total});
const overlaps=(a,b)=>a[0]<=b[1]&&b[0]<=a[1];
function correctedBounds(value,err,gain,gainErr){
  const v=[value-err,value+err].flatMap(n=>[gain-gainErr,gain+gainErr].map(g=>n/g));
  return [Math.min(...v),Math.max(...v)];
}
function strength(counts,cal){
  function axis(a,b){
    const diff=counts[a].detector.plus/shots-counts[b].detector.plus/shots;
    return {value:diff/cal.gain,bounds:correctedBounds(diff,2*delta(shots),cal.gain,cal.gainErr)};
  }
  const real=axis(0,4),imag=axis(2,6);
  const held=[1,3,5,7].map(p=>{
    const phi=p*Math.PI/4,c=Math.cos(phi),s=Math.sin(phi),prediction=c*real.value+s*imag.value;
    const ends=real.bounds.flatMap(r=>imag.bounds.map(i=>c*r+s*i));
    const v=2*(counts[p].detector.plus/shots-cal.center),observed=v/cal.gain;
    const obsBand=correctedBounds(v,2*(delta(shots)+cal.centerErr),cal.gain,cal.gainErr);
    return {phase:p,prediction,observed,agreed:overlaps([Math.min(...ends),Math.max(...ends)],obsBand)};
  });
  return {real,imag,visibility:Math.hypot(real.value,imag.value),held};
}
function draw(wasm,seed,stream,i,p){return wasm.volume_pointer_bit(seed,stream,i,p);}
function event(law,key,stream,drive,basis,ordinal,wasm,hardware){
  const ideal=draw(wasm,key,stream+drive*2,ordinal,law.positive);
  const port=draw(wasm,key,stream+drive*2+1,ordinal,ideal?hardware.pos:hardware.neg);
  const distribution=law.cdf[ideal?0:1];let j=0;
  while(j<distribution.length-1&&!draw(wasm,key,stream+8+(basis==='XX'?0:1),ordinal,distribution[j]))j++;
  return {ordinal,port,pairRead:law.groups[j]};
}
function jointRow(target,mode,k,basis,phase,key,wasm,hardware,common){
  const panel=panels[mode],law=traceModel(target,mode,k,basis,phase);
  // Common-drive comparisons reuse every uniformly indexed port draw before
  // and after the repair. Basis choices likewise share the full output stream.
  const drive=panel.drive==='common'?0:panel.formed?1:2,stream=128+(words.indexOf(k)*phases+phase)*16;
  const counts=Object.fromEntries(law.groups.map(name=>[name,{plus:0,total:0}]));
  const sample=[],bits=new Uint8Array(shots);let plus=0;
  for(let i=0;i<shots;i++){
    const done=event(law,key,stream,drive,basis,i,wasm,hardware),stat=counts[done.pairRead];
    stat.plus+=done.port;stat.total++;plus+=done.port;bits[i]=done.port;
    if(common&&bits[i]!==common[i])throw Error('Matched port counts differ before a new local basis result is known.');
    if(i<8)sample.push(done);
  }
  const fractions=Object.values(counts).map(v=>v.total/shots);
  return {row:{phase,detector:bucket(plus,shots),groups:counts,jointTargetBits:entropy(fractions),sample},bits};
}
function blockedWhichPath(target,k,drive,key,wasm){
  const phase=-k*Math.PI/6,station=target.route.slits[0],stream=1200+words.indexOf(k)*8+(drive==='common'?4:0);
  // The separately prepared left-only and right-only arms replay the native
  // singlet and its driven image. A pair product on X reads -cos(theta).
  const arms=[true,false].map((driven,lane)=>{
    const distribution=signs.map((_,j)=>{
      let prob=0;
      for(const component of target.collar_components){
        let re=0,im=0;
        component.entries.forEach((word,index)=>{
          const a=index>>1,b=index&1,arg=driven?phase*(Number(a===0)+(drive==='common'?Number(b===0):0)):0;
          const val=fraction(word)*projected(j>>1,a,'XX')*projected(j&1,b,'XX');re+=val*Math.cos(arg);im+=val*Math.sin(arg);
        });prob+=re**2+im**2;
      }
      return cap(prob);
    });
    const probability=distribution[0]+distribution[3],marginal=distribution[0]+distribution[1];
    if(Math.abs(marginal-.5)>1e-12||Math.abs(probability-(driven&&drive==='slit'?(1-Math.cos(phase))/2:0))>1e-12)
      throw Error('Blocked native pair measurement differs from its finite marginal or XX product.');
    const raw=[0,0,0,0];
    for(let i=0;i<shots;i++){
      const slit=draw(wasm,key,stream+2*lane,i,marginal),equal=draw(wasm,key,stream+2*lane+1,i,probability),source=equal?slit:1-slit;
      raw[(slit?0:2)+(source?0:1)]++;
    }
    return {joint:raw,slitPlus:(raw[0]+raw[1])/shots,sourcePlus:(raw[0]+raw[2])/shots,equal:(raw[0]+raw[3])/shots};
  });
  const mean=arms[0].joint.map((v,i)=>(v+arms[1].joint[i])/(2*shots)),perArm=arms.map(a=>entropy(a.joint.map(n=>n/shots)));
  return {station,partner:target.route.source,arms,slitContrast:Math.abs(arms[0].slitPlus-arms[1].slitPlus),
    partnerContrast:Math.abs(arms[0].sourcePlus-arms[1].sourcePlus),pairContrast:Math.abs(arms[0].equal-arms[1].equal),
    comparedRecordInformationBits:entropy(mean)-(perArm[0]+perArm[1])/2,exposures:2*shots};
}
export function markerTrial(target,variant,wasm){
  if(!Number.isInteger(variant)||variant<0||variant>999)throw Error('Choose a variant between 0 and 999.');
  const key=hash(target.route.board+'-native-strict-probe-'+variant),hardware={pos:.975,neg:.025},calShots=65536;
  const pos=bucket(wasm.volume_pointer_count(key,0,calShots,hardware.pos),calShots),neg=bucket(wasm.volume_pointer_count(key,1,calShots,hardware.neg),calShots);
  const cal={pos,neg,gain:pos.plus/calShots-neg.plus/calShots,center:(pos.plus/calShots+neg.plus/calShots)/2,
    gainErr:2*delta(calShots),centerErr:delta(calShots)};
  const experiments={};let jointExposures=0,blockedExposures=0,commonComparisons=0;
  for(const turns of words){
    const commonPort={},entries={};
    for(const [mode,panel] of Object.entries(panels)){
      const basisRead={},firstBasis=[];
      for(const [bi,basis] of panel.bases.entries()){
        const rows=[];
        for(let phase=0;phase<phases;phase++){
          const cmp=bi?firstBasis[phase]:mode==='formed-common'?commonPort[phase]:null;
          const measured=jointRow(target,mode,turns,basis,phase,key,wasm,hardware,cmp);
          if(cmp)commonComparisons+=shots;
          if(mode==='before-common')commonPort[phase]=measured.bits;
          if(!bi)firstBasis[phase]=measured.bits;rows.push(measured.row);
          jointExposures+=shots;
        }
        basisRead[basis]={rows,fit:strength(rows,cal)};
      }
      entries[mode]=basisRead;
    }
    const blocked={};for(const drive of ['slit','common']){blocked[drive]=blockedWhichPath(target,turns,drive,key,wasm);blockedExposures+=blocked[drive].exposures;}
    experiments[turns]={panels:entries,blocked};
  }
  return {board:target.route.board,variant,seed:key,calibration:cal,experiments,jointExposures,blockedExposures,
    referenceExposures:2*calShots,bitwiseComparisons:commonComparisons};
}

export function taggedShot(target,relay,variant,k,mode,basis,phase,ordinal,wasm){
  const settings=panels[mode];
  if(!settings||!settings.bases.includes(basis)||!words.includes(k)||!Number.isInteger(phase)||phase<0||phase>=phases||
    !Number.isInteger(ordinal)||ordinal<0||ordinal>=shots||!Number.isInteger(variant)||variant<0||variant>999)throw Error('Unknown tagged probe exposure.');
  const key=hash(target.route.board+'-native-strict-probe-'+variant),stream=128+(words.indexOf(k)*phases+phase)*16;
  const drive=settings.drive==='common'?0:settings.formed?1:2;
  const recorded=event(traceModel(target,mode,k,basis,phase),key,stream,drive,basis,ordinal,wasm,{pos:.975,neg:.025});
  const named=target.route,receiver=named.receiver,slit=named.slits[0],source=named.source;
  const journal=[{round:0,station:source,read:'probe prepared',ordinal}];
  if(settings.drive==='common')journal.push({round:0,station:source,read:'outgoing left mode drives source endpoint',turns:k,materialPort:target.source_material_port});
  journal.push({round:1,station:slit,read:'commanded weak-port word',turns:k,materialPort:target.slit_material_port},
    {round:3,station:receiver,read:'output detector',bit:recorded.port});
  if(settings.formed){
    journal.push({round:4,station:slit,read:basis[0]+' weak endpoint',sign:recorded.pairRead[0]},
      {round:4,station:source,read:basis[1]+' weak endpoint',sign:recorded.pairRead[1]},
      {round:6,station:receiver,read:'relayed slit outcome',sign:recorded.pairRead[0]},
      {round:7,station:receiver,read:'paired endpoint comparison',pair:recorded.pairRead,port:recorded.port});
  }
  const offset=settings.formed?7:3,suffix=relay.optical_receiver_suffix;
  if(suffix)for(const [i,edge] of suffix.edges.entries()){
    journal.push({round:offset+i+1,station:edge.to,read:'copied comparator report',from:edge.from,materialPorts:edge.material_ports,port:recorded.port,pair:recorded.pairRead});
  }
  return {seed:key,mode,basis,turns:k,phase,ordinal,recorded,journal,centralStation:relay.center,
    centralAcquisitionRound:offset+(suffix?.edges.length??0)};
}
