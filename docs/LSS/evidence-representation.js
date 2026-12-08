// Exact finite apparatus calculation. All decisions use integers or BigInt.
// The five-bit exterior register and its controlled additions are declared
// extensions, not readings acquired from the seven-stock native repair menu.
const requireCondition=(value,message)=>{if(!value)throw Error(message);};
const weights=[-2,-2,-2,3,3];
const popcount=word=>{let n=0;for(;word;word>>=1)n+=word&1;return n;};
const mod=(a,n)=>(a%n+n)%n;
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
const rational=(a,b)=>{const d=gcd(a,b);return b/d===1?String(a/d):(a/d)+'/'+(b/d);};
const charge=word=>weights.reduce((s,w,i)=>s+((word>>i)&1)*w,0);
const spectrum=[...new Set(Array.from({length:32},(_,w)=>charge(w)))].sort((a,b)=>a-b);

export function classifyOccupation(word) {
  requireCondition(Number.isSafeInteger(word)&&word>=0&&word<32,'Use a five-bit occupation from 0 through 31.');
  const colour=popcount(word&7),weak=popcount(word>>3),q=charge(word);
  const labels=['1','3','3-bar','1'];
  const dimension=[1,3,3,1][colour]*[1,2,1][weak];
  return {occupation:word,bits:Array.from({length:5},(_,i)=>(word>>i)&1),
    colour_occupations:colour,weak_occupations:weak,six_Y:q,Y:rational(q,6),
    representation:'('+labels[colour]+','+(weak===1?'2':'1')+')',
    component_dimension:dimension,charge_sector_dimension:q===0?2:dimension,
    colour_casimir:colour===1||colour===2?'4/3':'0',weak_casimir:weak===1?'3/4':'0',
    selected_fifteen_packet:colour+weak===2||colour+weak===4,
    pointer_outcome:mod(q,16),neutral_multiplicity_unresolved:q===0};
}

function pointerCheck(bits=4,controlWeights=weights) {
  requireCondition(Number.isSafeInteger(bits)&&bits>=1&&bits<=8,'Use 1–8 pointer bits.');
  const size=2**bits;
  requireCondition(new Set(spectrum.map(q=>mod(q,size))).size===spectrum.length,'Pointer labels collide; this pointer cannot resolve all eleven sectors.');
  requireCondition(controlWeights.length===5&&controlWeights.every(Number.isSafeInteger),'Five integer control weights are required.');
  const outputs=[];
  for(let word=0;word<32;word++)for(let pointer=0;pointer<size;pointer++){
    let out=pointer;
    for(let mode=0;mode<5;mode++)if(word&(1<<mode))out=mod(out+controlWeights[mode],size);
    requireCondition(out===mod(pointer+charge(word),size),'The controlled additions do not encode the stated gauge charge.');
    outputs.push(word*size+out);
  }
  requireCondition(new Set(outputs).size===32*size,'The controlled programme is not a permutation.');
  return {size,outputs};
}

export function runRepresentationChecks({pointerBits=4,controlWeights=weights}={}) {
  const {size,outputs}=pointerCheck(pointerBits,controlWeights);
  let polynomialChecks=0,matrixUnits=0,gaugeTransitions=0;
  const sectors=spectrum.map(q=>({six_Y:q,Y:rational(q,6),
    occupations:Array.from({length:32},(_,i)=>i).filter(w=>charge(w)===q)}));
  for(const sector of sectors){
    sector.dimension=sector.occupations.length;
    sector.pointer_outcome=mod(sector.six_Y,size);
    sector.representation=sector.six_Y===0?'Two neutral singlets':classifyOccupation(sector.occupations[0]).representation;
    for(let word=0;word<32;word++){
      let numerator=1n,denominator=1n;
      for(const r of spectrum)if(r!==sector.six_Y){
        numerator*=BigInt(charge(word)-r);denominator*=BigInt(sector.six_Y-r);
      }
      requireCondition(numerator===BigInt(charge(word)===sector.six_Y)*denominator,'The spectral polynomial is not the claimed projector.');
      polynomialChecks++;
    }
  }
  // A computational basis matrix unit |i><j| survives outcome y exactly when
  // both occupations give y. Checking all units checks arbitrary density maps.
  for(let y=0;y<size;y++)for(let i=0;i<32;i++)for(let j=0;j<32;j++){
    const actual=Number(outputs[i*size]%size===y)*Number(outputs[j*size]%size===y);
    const expected=Number(mod(charge(i),size)===y&&mod(charge(j),size)===y);
    requireCondition(actual===expected,'Selective map differs on a density matrix unit.');matrixUnits++;
  }
  // The 13 matrix units inside the colour and weak blocks generate the full
  // block algebra. A nonzero fermionic c_i^* c_j preserves the charge label.
  for(const block of [[0,1,2],[3,4]])for(const i of block)for(const j of block)for(let word=0;word<32;word++){
    if(!(word&(1<<j)))continue;
    const removed=word^(1<<j);if(removed&(1<<i))continue;
    const moved=removed|(1<<i);
    requireCondition(charge(moved)===charge(word),'Gauge action changes a sector label.');gaugeTransitions++;
  }
  const selected=Array.from({length:32},(_,w)=>classifyOccupation(w)).filter(x=>x.selected_fifteen_packet);
  requireCondition(selected.length===15,'Selected packet has the wrong dimension.');
  const selectedSpectrum=[...new Set(selected.map(x=>x.six_Y))].sort((a,b)=>a-b);
  requireCondition(selectedSpectrum.join(',')==='-4,-3,1,2,6','Selected packet has the wrong charges.');
  const controls=[];
  for(const [name,bits,ws] of [['three_bit_pointer',3,weights],['changed_colour_weight',4,[-1,-2,-2,3,3]]]){
    let rejected=false;try{pointerCheck(bits,ws);}catch{rejected=true;}
    requireCondition(rejected,'An invalid reader was accepted: '+name);controls.push(name);
  }
  return {schema:'ldc.exterior-pointer-browser-check.v1',status:'PASS',arithmetic:'Exact integers and BigInt spectral polynomial identities',
    ambient_dimension:32,charge_spectrum:spectrum,sectors,
    pointer_bits:pointerBits,controlled_occupation_additions:5,joint_basis_states_checked:outputs.length,
    matrix_units_per_outcome_checked:1024,matrix_unit_maps_checked:matrixUnits,
    spectral_polynomial_evaluations:polynomialChecks,gauge_block_matrix_units:13,gauge_transitions_checked:gaugeTransitions,
    exact_lueders_kraus_projectors:true,within_sector_coherences_preserved:true,
    zero_charge_multiplicity:2,zero_charge_multiplicity_resolved:false,
    selected_packet:{dimension:15,six_Y_spectrum:selectedSpectrum},rejected_controls:controls,
    additional_control_premise:'Five exterior occupation bits coherently control additions into a neutral pointer; only the final pointer is measured.',
    native_pulse_only_synthesis_claimed:false,
    scope:'Finite declared exterior register and selective apparatus. No new native acquisition, spacetime chirality, particle species, continuum field or gravity measurement.'};
}

if(typeof document!=='undefined'){
  const run=document.getElementById('representation-run'),download=document.getElementById('representation-export');
  const select=document.getElementById('representation-occupation'),choice=document.getElementById('representation-choice');
  const status=document.getElementById('representation-status'),table=document.getElementById('representation-readings'),raw=document.getElementById('representation-json');
  let latest;
  function showChoice(){
    const selected=classifyOccupation(Number(select.value));
    choice.textContent='Occupation ['+selected.bits.join(', ')+'] gives 6Y='+selected.six_Y+', Y='+selected.Y+
      ', pointer '+selected.pointer_outcome+' and '+selected.representation+'. The charge sector has '+selected.charge_sector_dimension+
      ' states. '+(selected.selected_fifteen_packet?'This state belongs to the selected fifteen-state packet. ':'This state is outside the selected fifteen-state packet. ')+
      (selected.neutral_multiplicity_unresolved?'The reader leaves the two neutral singlets unresolved.':'');
  }
  if(select){
    for(let word=0;word<32;word++){
      const option=document.createElement('option');option.value=word;
      option.textContent=word+': ['+classifyOccupation(word).bits.join(', ')+']';select.append(option);
    }
    select.value='9';showChoice();select.addEventListener('change',showChoice);
  }
  run?.addEventListener('click',()=>{
    download.disabled=true;latest=null;
    try{
      latest=runRepresentationChecks();status.textContent='PASS · all 512 pointer basis states and 16,384 density matrix-unit maps checked';status.dataset.result='pass';
      table.replaceChildren();
      for(const [label,value] of [['Charge sectors',latest.sectors.length],['Pointer bits',latest.pointer_bits],['Controlled additions',latest.controlled_occupation_additions],['Joint basis states',latest.joint_basis_states_checked],['Density matrix-unit maps',latest.matrix_unit_maps_checked],['Spectral projector evaluations',latest.spectral_polynomial_evaluations],['Selected packet states',latest.selected_packet.dimension],['Unresolved neutral singlets',latest.zero_charge_multiplicity],['Rejected reader controls',latest.rejected_controls.length]]){
        const tr=document.createElement('tr'),th=document.createElement('th'),td=document.createElement('td');th.scope='row';th.textContent=label;td.textContent=String(value);tr.append(th,td);table.append(tr);
      }
      raw.textContent=JSON.stringify(latest,null,2);download.disabled=false;
    }catch(error){status.textContent='Check failed: '+error.message;status.dataset.result='fail';download.disabled=true;latest=null;}
  });
  download?.addEventListener('click',()=>{
    if(!latest)return;const payload={...latest,selected_occupation:classifyOccupation(Number(select.value))};
    const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)+'\n'],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='finite-representation-reader.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
}
