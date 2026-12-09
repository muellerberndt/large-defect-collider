import {element} from './player-shell.js';

// Each selector returns a real detector bank from the acquisition. Choices persist across stages.
export function weighingControls(receipt){
  const inputs=receipt.sourceRecords,details=element('details',null,'state-scope weighing-controls');
  details.append(element('summary','Inspect detector records'));
  const form=element('div',null,'weighing-pickers');
  const rows=element('dl',null,'study-records');
  rows.setAttribute('aria-live','polite');
  details.append(form,rows);
  function picker(label,options,initial){
    const span=element('label',label),select=element('select');
    for(const [value,text] of options){const option=element('option',text);option.value=value;select.append(option);}
    select.value=initial;
    span.append(select);form.append(span);
    return select;
  }
  function show(entries){
    rows.replaceChildren(...entries.map(([label,value])=>{
      const row=element('div');row.append(element('dt',label),element('dd',String(value)));return row;
    }));
  }
  const choices=list=>list.map(v=>[v,String(v).replaceAll('_',' ')]);
  if(receipt.experiment==='lepton-recoil'){
    const chart=picker('Chart',choices(Object.keys(inputs.charts)),'independent_charts');
    const mesh=picker('Mesh',choices([32,64]),64);
    const lab=picker('Laboratory',choices(['A','B']),'B');
    const role=picker('Daughter role',choices(['light','middle','upper']),'light');
    const kick=picker('Kick winding',choices([1,2]),1);
    const draw=()=>{
      const t=receipt.measurements.find(t=>t.chart===chart.value&&t.mesh===Number(mesh.value)&&
        t.station===lab.value&&t.role===role.value&&t.winding===Number(kick.value));
      const station=inputs.charts[t.chart][t.mesh][t.station==='A'?0:1];
      const raw=station.spectra[t.sector][Number(kick.value)-1];
      const phase=raw.beat.flatMap((bank,i)=>bank.map((triple,j)=>
        ['Exposure '+[1,64][i]+' · '+'XY'[j]+' (+ / − / refused)',triple.join(' / ')]));
      show([['Momentum ruler · positive X / Y',raw.ruler.join(' / ')],...phase,
        ['Mass from this recoil',t.MeV_c2.toPrecision(10)+' MeV/c²'],
        ['Propagated interval',t.propagated_bounds_MeV_c2.map(x=>x.toPrecision(9)).join(' – ')+' MeV/c²']]);
    };
    form.onchange=draw;draw();
  }else if(receipt.experiment==='source-clock'){
    const clock=inputs.clock;
    const duration=picker('Contact action',choices(clock.dwell_actions),clock.dwell_actions[0]);
    const preparations={higher:"Higher source",reference:"Reference source",turnaround_wait:"Wait before replying",inbound_hold:"Hold return propagation"};
    const timing=picker("Echo timing",Object.entries(preparations),"higher");
    const draw=()=>{
      const echo=inputs.clocked_echo.cases[timing.value];
      const i=clock.dwell_actions.indexOf(Number(duration.value));
      const counts=clock.two_arm_counts.map(arm=>arm[i]);
      show([['Changed weak stock, high / reference',counts.join(' / ')],
        ['Fresh copies per arm',clock.copies_per_binary_bank],
        ['Difference in observed probability',(counts[0]-counts[1])/clock.copies_per_binary_bank],
        ['Energy weight for this duration',clock.coefficients[i]],
        ['Both durations together',receipt.chargedClockEstimate.toFixed(8)+' contact units'],
        ['Transmitted field change measured at 249',receipt.scatteredFields[duration.value].toFixed(8)+' charge-thirds'],
        ['Predicted field change at this action',inputs.scattering.held[duration.value].far_field_contrast.join(' to ')],
        ['Clock changes at emission, return, recognition and reply',echo.counts.join(' / ')],
        ['Copies per stamp',inputs.clocked_echo.shots_per_phase],
        ['Elapsed at 53 (99%, exchange radians)',echo.home_elapsed.join(' to ')],
        ['Turnaround at 249 (99%, exchange radians)',echo.receiver_turnaround.join(' to ')]]);
    };
    form.onchange=draw;draw();
  }else if(receipt.experiment==='candidate-mass-balance'){
    const run=picker('Collision cut',inputs.collision.cuts.map(cut=>[cut.run,cut.run]),'level202-r3000');
    const phase=picker('Source preparation',[['odd','Odd source'],['held_positive','Held positive phase'],['held_negative','Held negative phase']],'odd');
    const draw=()=>{
      const cut=inputs.collision.cuts.find(c=>c.run===run.value);
      const arm=cut.arms.find(a=>a.phase===phase.value);
      show([['Named face',cut.face],['Connecting seam',cut.enrolled?'enrolled':'absent'],
        ['Shots per detector',inputs.collision.shots],['Receiver counts before / after',arm.before[0]+' / '+arm.after[0]],
        ['Source counts before / after',arm.before[1]+' / '+arm.after[1]],
        ['Contact energy gained by receiver',(arm.after[0]-arm.before[0])/inputs.collision.shots]]);
    };
    form.onchange=draw;draw();
  }else{
    const arm=picker('Assembly',choices(Object.keys(inputs.static)),'up_singlet');
    const meter=picker('Detector',[['energy','Bond energy'],['1','Ramsey +1'],['-1','Ramsey −1'],['zero','Equal-arm control']],'energy');
    const exposure=picker('Ramsey exposure',choices(inputs.exposures),inputs.exposures.at(-1));
    const draw=()=>{
      const guided=inputs.guided[arm.value];
      for(const o of meter.options)if(o.value==='1'||o.value==='-1')o.disabled=!guided;
      if(meter.selectedOptions[0].disabled)meter.value='energy';
      exposure.disabled=meter.value==='energy';
      if(meter.value==='energy'){
        const [boundary,odd]=inputs.static[arm.value];
        show([['Occupied-boundary clicks',boundary],['Odd-exchange clicks',odd],['Shots per meter',inputs.static_shots],
          ['Whole-assembly energy',receipt.energy[arm.value].toPrecision(10)+' native units']]);
      }else{
        const bank=meter.value==='zero'?inputs.zero_phase:guided[meter.value];
        const gap=meter.value==='zero'?receipt.zero:receipt.guides[arm.value][meter.value==='1'?'plus':'minus'];
        const index=inputs.exposures.indexOf(Number(exposure.value));
        show([['Positive X / Y counts',bank[index].join(' / ')],['Shots per quadrature',inputs.phase_shots],
          ['Gap from the full exposure sequence',gap.frequency.toPrecision(9)+' native units']]);
      }
    };
    form.onchange=draw;draw();
  }
  return details;
}
