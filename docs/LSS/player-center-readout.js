// The central cell already owns its own material registers. It can display a
// local record without inferring a bearing or asking another station to send
// a copy. Only spatially calibrated exposures supply bulk coordinates.
const predictedPorts = new Set([
  'campaign-compact.html','campaign-herald.html','campaign-birth-recoil.html','campaign-exchange.html',
  'campaign-capture.html','campaign-colour.html','campaign-custody.html',
]);
const signedEnsembles = new Set(['campaign-chamber.html','campaign-calorimetry.html','campaign-equilibrium.html']);
const format = new Intl.NumberFormat('en-US',{maximumFractionDigits:5});

export function measuredQuantity(experiment) {
  const path=experiment.path,trial=experiment.params?.trial??'';
  if(predictedPorts.has(path))return {field:'portWeights',source:'prediction',kind:'occupation',label:'Predicted port occupation'};
  if(path==='campaign-gaps.html'||path==='campaign-enclosure.html')
    return {field:'portWeights',source:'detector',kind:'probability',label:'Detector click fraction'};
  if(path==='campaign-flat.html')return {field:'cellWeights',source:'detector',kind:'probability',label:'Measured arrival fraction'};
  if(path==='campaign-guide.html'||path==='campaign-probes.html'&&trial.includes('-beam-'))
    return {field:'cellWeights',source:'prediction',kind:'probability',label:'Predicted local click weight'};
  if(signedEnsembles.has(path)||path==='campaign-dynamics.html'&&trial.includes('-plasma-'))
    return {field:'cellWeights',source:'simulation',kind:'signed',label:'Signed local load'};
  if(path==='campaign-dynamics.html'){
    // The collision view's two lit cells are chosen preparation sites. Its
    // four-stock pointer samples are recorded by a separate instrument.
    if(trial.includes('-collision-'))return null;
    const gas=trial.includes('-gas-');
    return {field:'cellWeights',source:'simulation',kind:'occupation',label:gas?'Local gas occupation':'Local endpoint occupation'};
  }
  return null;
}

function calibratedChannels(coverage,center,portMeter) {
  if(portMeter) {
    return Array.from(new Set((coverage?.ports??[])
      .filter(([station,port])=>station===center&&Number.isInteger(port)&&port>=0&&port<12)
      .map(([,port])=>port))).sort((a,b)=>a-b);
  }
  return coverage?.cellOffsets?.includes(center) ? [null] : [];
}

function centralChannels(rows,center,portMeter,covered) {
  if(!Array.isArray(rows))return [];
  // Export strips exact zeros after registering the complete displayed
  // channels. An absent row denotes zero only for one of those channels.
  const values=new Map(covered.map(port=>[port,0]));
  for(const row of rows) {
    if(row[0]!==center)continue;
    const port=portMeter?row[1]:null,value=row[portMeter?2:1];
    if(portMeter&&(!Number.isInteger(port)||port<0||port>=12))continue;
    if(Number.isFinite(value))values.set(port,value);
  }
  return [...values].map(([port,value])=>({port,value})).sort((a,b)=>a.port-b.port);
}

function mouthPointer(experiment,screen,instrument) {
  // This instrument exports the selected port's X-plus count and shot
  // denominator as a meter reading. Each cut uses that same native port.
  const station=screen.cells?.find(c=>c.offset===screen.center);
  if(!station?.mouths||instrument.label!=='Measured quadratures')return null;
  const requested=Number(experiment.params?.port??0);
  const port=station.mouths.includes(requested)?requested:station.mouths[0];
  const frames=[];
  for(const cut of instrument.frames) {
    const parts=/^([\d,]+)\s*\/\s*([\d,]+)$/.exec(cut.reading);
    if(!parts)return null;
    const counts=parts.slice(1).map(n=>Number(n.replaceAll(',',''))),[plus,shots]=counts;
    if(!counts.every(Number.isSafeInteger)||plus<0||shots<=0||plus>shots)return null;
    const value=plus/shots;
    frames.push({label:cut.label,reading:'Central port '+port+' · X+ '+cut.reading,marks:[],
      local:{value,min:0,max:1,kind:'probability',source:'detector',sampled:true,ports:[{port,value}]}});
  }
  return {label:'Local X detector',center:screen.center,localOnly:true,frames,
    description:'Native observer '+screen.center+' records the positive X pointer at material port '+port+
      ' on repeated local preparations. The dial shows the fraction of positive readings.'};
}

export function centralReadout(experiment,screen,instrument) {
  if(!instrument?.frames?.length||!Number.isSafeInteger(screen?.center))return null;
  if(experiment.path==='campaign-mouth.html')return mouthPointer(experiment,screen,instrument);
  const quantity=measuredQuantity(experiment);
  if(!quantity)return null;
  const center=screen.center,portMeter=quantity.field==='portWeights';
  if(!screen.cells?.some(c=>c.offset===center))return null;
  const frames=instrument.frames.map(frame=>{
    const covered=calibratedChannels(frame.coverage??instrument.coverage,center,portMeter);
    const channels=centralChannels(frame[quantity.field],center,portMeter,covered);
    const value=!channels.length?null:portMeter&&quantity.source==='detector'?channels[0].value:
      channels.reduce((sum,channel)=>sum+channel.value,0);
    let reading='No central reading at this cut';
    if(value!==null) {
      if(quantity.kind==='signed')reading='Central register · '+(value>0?'+':'')+format.format(value);
      else if(quantity.source==='simulation')reading=(value===0?'Vacant':(quantity.label.includes('gas')?'Occupied':'Endpoint present'))+' at the central station';
      else if(quantity.source==='detector')reading='Central '+(portMeter?'port '+channels[0].port:'cell')+' · '+format.format(100*value)+'% of trials';
      else if(portMeter)reading='Expected occupation · '+format.format(value)+' across '+channels.length+' central '+(channels.length===1?'port':'ports');
      else reading='Central click weight · '+format.format(value);
    }
    return {label:frame.label,reading,marks:[],local:{value,kind:quantity.kind,source:quantity.source,
      sampled:quantity.source!=='prediction',ports:portMeter?channels:[],min:quantity.kind==='signed'?-1:0,max:1}};
  });
  if(!frames.some(f=>f.local.value!==null))return null;
  // Sums of one-site occupation expectations can exceed one when the
  // preparation carries more than one stock. The dial scales to that sum.
  const top=Math.max(1,...frames.map(f=>Math.abs(f.local.value??0)));
  for(const frame of frames)frame.local.max=top;
  const interpretation=quantity.source==='prediction'
    ?'The replay computes local weights for the specified preparation. Separate detector shots would sample those weights.'
    :quantity.source==='detector'
      ?'The fraction comes from the instrument’s recorded pointer counts on matched preparations.'
      :'Each sample reads the signed load or occupancy at this station in the replayed simulation.';
  const description='Native observer '+center+' reads its local register. '+interpretation+
    ' The dial and material-port indicators encode local readings. Bulk direction and distance require a calibrated spatial exposure.';
  return {label:quantity.label,description,center,localOnly:true,frames};
}
