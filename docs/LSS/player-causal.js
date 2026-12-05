// Replays of an observer's causal set for the player. Each replay reads a verified camera
// cut, computes the order with the shared engine and steps through the observer's versions.
import {enrolledWiring,causalSet,canonicalSet,scopeEvents,growth,orderStatistics,agreement,joinHistories,chartAgreement,certifiedReach,NEVER} from './causal-set.js';
import {consensusFromWiring,consensusGrowth,directionsFromSeparations,charts,scoreChart,placelessFloor,spherePoint,flatChart,scoreFlatChart,flatChartsCompared} from './consensus-sphere.js';
import {prepareScene} from './causal-view.js';
import {maxDirections} from './causal-chart.js';
import {checkedJSON} from './receipts.js';

const number=new Intl.NumberFormat('en-US'),count=(n,word,many=word+'s')=>number.format(n)+' '+(n===1?word:many);
const list=items=>items.length<2?items.join(''):items.slice(0,-1).join(', ')+' and '+items.at(-1);
export const causalLimits={interval:32,past:24};

// Display placement of the owners around the observer. A slice uses its screen chart. A
// complete sphere is unrolled around the observer with distance along the sphere as radius.
// One unit is the typical spacing of one enrolled gateway, so one gateway per version rises at 45 degrees.
export function placement(camera,observer,hops){
  const cells=new Map(camera.cells.map(c=>[c.offset,c])),home=cells.get(observer),flat=camera.board==='l202',points=new Map();
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n);};
  const up=flat?null:unit(home.world),seed=flat?null:Math.abs(up[2])<.9?[0,0,1]:[1,0,0];
  const east=flat?null:unit(seed.map((v,i)=>v-dot(seed,up)*up[i]));
  const north=flat?null:[up[1]*east[2]-up[2]*east[1],up[2]*east[0]-up[0]*east[2],up[0]*east[1]-up[1]*east[0]];
  const ratios=[];
  for(const offset of hops.keys()){
    const cell=cells.get(offset);
    let x,y;
    if(flat){x=cell.tangent[0]-home.tangent[0];y=cell.tangent[1]-home.tangent[1];}
    else{
      const w=unit(cell.world),angle=Math.acos(Math.max(-1,Math.min(1,dot(w,up)))),side=w.map((v,i)=>v-dot(w,up)*up[i]),length=Math.hypot(...side)||1;
      x=angle*dot(side,east)/length;y=angle*dot(side,north)/length;
    }
    points.set(offset,[x,y]);
    if(hops.get(offset)>0)ratios.push(Math.hypot(x,y)/hops.get(offset));
  }
  ratios.sort((a,b)=>a-b);
  const spacing=ratios[ratios.length>>1]||1;
  for(const point of points.values()){point[0]/=spacing;point[1]/=spacing;}
  return points;
}
const nameOf=camera=>offset=>camera.board==='l202'?offset===camera.center?'observer 0':'observer …'+String(offset).slice(-4):'observer '+offset;
const sentence=text=>text[0].toUpperCase()+text.slice(1);

function sceneOf(camera,set,members,options){
  const name=nameOf(camera),observer=options.observer,hops=new Map();
  for(let x=0;x<set.size;x++)if(!set.version[x])hops.set(set.offsetOf(x),Math.min(options.appear[x],options.appearSecond?.[x]??NEVER));
  const points=options.points??placement(camera,observer,hops),place=new Float32Array(3*set.size);
  let radius=1,height=1,floor=0;
  for(const x of members){
    const [px,py,pz=set.version[x]]=options.at?options.at(x):points.get(set.offsetOf(x));
    place[3*x]=px;place[3*x+1]=py;place[3*x+2]=pz;
    radius=Math.max(radius,Math.hypot(px,py));floor=Math.min(floor,pz);
  }
  // A chart may place records below its origin. The diagram starts at the lowest one.
  for(const x of members){place[3*x+2]-=floor;height=Math.max(height,place[3*x+2]);}
  const describe=x=>{
    const who=name(set.offsetOf(x)),k=set.version[x];
    if(!k)return sentence(who)+', home record. It holds this owner’s own starting load and no report from another owner.';
    const sources=Array.from(set.parents.subarray(set.parentStart[x],set.parentStart[x+1]),q=>set.offsetOf(q)===set.offsetOf(x)?'its own version '+set.version[q]:'version '+set.version[q]+' of '+name(set.offsetOf(q)));
    const entry=options.appear[x]!==NEVER&&set.offsetOf(x)!==observer?' It enters the past of '+name(observer)+' at that observer’s version '+options.appear[x]+'.':'';
    return sentence(who)+', version '+k+'. It read '+list(sources)+'.'+entry;
  };
  return prepareScene({set,members,place,radius,height,describe,appear:options.appear,appearSecond:options.appearSecond,own:options.own,
    axis:options.axis,marks:options.marks,captions:options.captions,summary:options.summary,plane:options.plane,legend:options.legend});
}
const ownLine=(set,observer,tip)=>Int32Array.from({length:tip+1},(_,k)=>set.id(observer,k));
const ownRecords=(set,first,second)=>Uint8Array.from({length:set.size},(_,x)=>set.offsetOf(x)===first?1:set.offsetOf(x)===second?2:0);
const entering=(set,members,appear,k)=>[...new Set(Array.from(members).filter(x=>appear[x]===k).map(x=>set.offsetOf(x)))];
function screenOf(camera,owners){
  const inside=new Set(owners);
  return {...camera,cells:camera.cells.filter(c=>inside.has(c.offset)),gateways:camera.gateways.filter(g=>inside.has(g.a)&&inside.has(g.b))};
}
const summary='Each dot is one record of one observer. Height is that observer’s own version count. A line joins a record to an earlier record it built on: its own previous record, or a neighbour’s record under the chosen reading. The two horizontal directions place each observer over its cell of the screen hardware. They are no measured distance. Drag to turn, scroll to zoom, select a dot to see what lies below and above it.';

function growthReplay(camera,wiring,{observer,tip,scope,rule}){
  const name=nameOf(camera),who=name(observer),set=causalSet(wiring,observer,{tip,rule}),members=scopeEvents(set,{scope}),rows=growth(set,{scope});
  const scene=sceneOf(camera,set,members,{observer,appear:set.firstTip,own:ownRecords(set,observer),axis:ownLine(set,observer,set.tip),summary,
    captions:[[set.home,'home record'],[set.apex,'version '+set.tip]]});
  const frames=rows.map(row=>{
    const k=row.version,sealed=set.sealed&&k===set.tip?' This is the last version of the journal that adds a report. The next comparison adds no origin and seals it.':'';
    const where=scope==='past'?count(row.events,'record')+' lie below it':count(row.events,'record')+' lie between its home record and this one';
    const pairs=row.ordered==null?'':' '+count(row.ordered,'pair is','pairs are')+' ordered and '+number.format(row.events*(row.events-1)/2-row.ordered)+' are unordered.';
    return {scene:0,step:k,label:'Version '+k,
      screen:k?'+'+count(row.added,'record')+' · '+number.format(row.events)+' in '+(scope==='past'?'the past':'the interval'):'Home record of '+who,
      reading:k?sentence(who)+', version '+k+'. '+sentence(where)+', joined by '+count(row.directLinks,'link')+'.'+pairs+sealed
        :sentence(who)+' starts with its home record. Each later version adds the records that reach it.',
      activeOffsets:entering(set,members,set.firstTip,k)};
  });
  return {scenes:[scene],frames,screen:screenOf(camera,Array.from({length:set.size},(_,x)=>set.offsetOf(x))),
    meta:(scope==='past'?'Whole past':'Between two records')+' · '+(rule==='credited'?'credited reports':'all consultations'),
    description:'The order of '+who+'’s recorded history through its version '+set.tip+'. The cut certifies this observer through version '+set.certifiedThrough+'.'};
}

// The first version of observer 0 at which the two readings of the journal order differ.
function readingsReplay(camera,wiring,{observer,tip}){
  const name=nameOf(camera),who=name(observer);
  const recorded=causalSet(wiring,observer,{tip}),consulted=causalSet(wiring,observer,{tip,rule:'consultations'});
  const first=scopeEvents(recorded),second=scopeEvents(consulted),a=orderStatistics(recorded,first),b=orderStatistics(consulted,second);
  const label=(set,x)=>set.offsetOf(x)+'/'+set.version[x];
  if(first.length!==second.length||first.some((x,i)=>label(recorded,x)!==label(consulted,second[i])))throw Error('The two readings hold different events on this interval.');
  // Direct links that only the consultation reading draws, and the pairs it orders in addition.
  const twin=new Map(Array.from(first,(x,i)=>[x,second[i]])),drawn=new Set(),added=[],pairs=[];
  for(const x of first)for(let q=recorded.parentStart[x];q<recorded.parentStart[x+1];q++)drawn.add(twin.get(recorded.parents[q])+'>'+twin.get(x));
  const inside=new Set(second);
  for(const y of second)for(let q=consulted.parentStart[y];q<consulted.parentStart[y+1];q++){
    const p=consulted.parents[q];
    if(inside.has(p)&&!drawn.has(p+'>'+y))added.push([p,y]);
  }
  for(let i=0;i<first.length;i++)for(let j=i+1;j<first.length;j++)if(b.related(i,j)&&!a.related(i,j))pairs.push([second[i],second[j]]);
  const direct=pairs.filter(([p,y])=>added.some(([q,z])=>q===p&&z===y)),[from,to]=direct[0]??pairs[0];
  const base={observer,appear:recorded.firstTip,own:ownRecords(recorded,observer),axis:ownLine(recorded,observer,tip),summary};
  const legend=[['first','Records of '+who],['event','Other records'],['link','Link that only this reading counts']];
  const other={...base,appear:consulted.firstTip,own:ownRecords(consulted,observer),axis:ownLine(consulted,observer,tip)};
  const scenes=[sceneOf(camera,recorded,first,{...base,captions:[[recorded.home,'home record'],[recorded.apex,'version '+tip]]}),
    sceneOf(camera,consulted,second,{...other,marks:{links:added},legend}),
    sceneOf(camera,consulted,second,{...other,legend,marks:{links:[[from,to]],events:[from,to]},
      captions:[[from,name(consulted.offsetOf(from))+' v'+consulted.version[from]],[to,name(consulted.offsetOf(to))+' v'+consulted.version[to]]]})];
  const rows=growth(recorded),frames=rows.map(row=>({scene:0,step:row.version,label:'Version '+row.version,
    screen:row.version?'+'+count(row.added,'record'):'Home record of '+who,
    reading:'What each receiver recorded. '+sentence(who)+', version '+row.version+': '+count(row.events,'record')+', '+count(row.ordered??0,'ordered pair')+'. A link is drawn where a neighbour’s version supplied a report the receiver did not hold.',
    activeOffsets:entering(recorded,first,recorded.firstTip,row.version)}));
  const sender=name(consulted.offsetOf(from)),receiver=name(consulted.offsetOf(to));
  frames.push({scene:1,step:tip,label:'What a link could carry',screen:count(added.length,'more link')+' on the same '+first.length+' records',
    reading:'What each link could carry. Every enrolled neighbour version that was read counts, also when it supplied nothing new. The same '+first.length+' records gain '+count(added.length,'link')+', drawn in amber. '+
      count(b.ordered,'pair is','pairs are')+' ordered where the recorded reports order '+number.format(a.ordered)+'.',
    activeOffsets:[...new Set(added.flat().map(x=>consulted.offsetOf(x)))]});
  frames.push({scene:2,step:tip,label:'The link that decides',screen:sentence(receiver)+' read '+sender,
    reading:sentence(receiver)+' at version '+consulted.version[to]+' read version '+consulted.version[from]+' of '+sender+' and credited no new report to it. The recorded reports leave this pair unordered. Counting the read orders it'+
      (pairs.length>1?', and '+count(pairs.length-1,'further pair')+' with it':'')+'. A fresh mark sent on this gateway would show whether the receiver’s record can depend on the sender’s.',
    activeOffsets:[consulted.offsetOf(from),consulted.offsetOf(to)]});
  return {scenes,frames,screen:screenOf(camera,Array.from({length:consulted.size},(_,x)=>consulted.offsetOf(x))),meta:'Two readings of one history',
    description:'The closed interval of '+who+' through version '+tip+' under both readings of the journal: credited reports and all consultations.'};
}

// Two observers at the same version count. Each history is read from its own tip.
function agreementReplay(camera,wiring,{observer,second,tip}){
  const name=nameOf(camera),a=causalSet(wiring,observer,{tip}),b=causalSet(wiring,second,{tip}),joined=joinHistories(a,b),check=agreement(a,b);
  const members=Int32Array.from({length:joined.size},(_,x)=>x);
  const scene=sceneOf(camera,joined,members,{observer,appear:joined.appear,appearSecond:joined.appearSecond,own:ownRecords(joined,observer,second),summary:
    summary+' Green records are in both histories. Amber records are only in the first observer’s, blue records only in the second observer’s.',
    captions:[[joined.id(observer,tip),name(observer)],[joined.id(second,tip),name(second),'second']]});
  const frames=[];
  for(let k=0;k<=tip;k++){
    let mine=0,theirs=0,both=0;
    for(let x=0;x<joined.size;x++){const p=joined.appear[x]<=k,q=joined.appearSecond[x]<=k;mine+=p;theirs+=q;both+=p&&q;}
    frames.push({scene:0,step:k,label:'Each observer at its own version '+k,screen:number.format(both)+' shared · '+number.format(mine-both)+' + '+number.format(theirs-both)+' apart',
      reading:'Both observers at their version '+k+'. The history of '+name(observer)+' holds '+count(mine,'record')+' and that of '+name(second)+' holds '+number.format(theirs)+'. '+
        (both?count(both,'record is','records are')+' in both histories.':'They share no record at this version.')+
        (k===tip?' Every shared record has the same sources in both, across '+count(check.sharedLinks,'link')+'. The two histories carry one order on what they share.':''),
      activeOffsets:[...new Set([...entering(joined,members,joined.appear,k),...entering(joined,members,joined.appearSecond,k)])]});
  }
  return {scenes:[scene],frames,screen:screenOf(camera,Array.from(members,x=>joined.offsetOf(x))),meta:'Two observers · credited reports',
    description:'The histories of '+name(observer)+' and '+name(second)+' through their version '+tip+', drawn as one order.'};
}

// The 19-event interval of observer 0 in its screen placement and in two saved flat charts.
async function chartReplay(camera,wiring,{observer,base,signal}){
  const witness=(await checkedJSON('observer-volume.json',{base,signal})).metric_witness,name=nameOf(camera),tip=witness.tip_version;
  if(witness.observer_offset!==observer)throw Error('The saved charts belong to another observer.');
  const grown=growthReplay(camera,wiring,{observer,tip,scope:'interval',rule:'credited'}),set=grown.scenes[0].set,members=grown.scenes[0].members;
  const closed=orderStatistics(set,members),saved=new Map(witness.events.map(e=>[e.owner_offset+'/'+e.version,e])),point=(x,chart)=>saved.get(set.offsetOf(x)+'/'+set.version[x])[chart];
  if(saved.size!==members.length||members.some(x=>!saved.has(set.offsetOf(x)+'/'+set.version[x])))throw Error('The saved charts list other events.');
  const unit=100,latest=new Map();
  for(const x of members)latest.set(set.offsetOf(x),x);
  const captions=[...latest].filter(([offset])=>offset===observer||offset===witness.target_offset).map(([offset,x])=>[x,name(offset),offset===observer?'first':'second']);
  const legend=[['first','Records of '+name(observer)],['second','Records of '+name(witness.target_offset)],['event','Records of the other seven observers']];
  const base0={observer,legend,appear:new Int32Array(set.size).fill(-1),own:ownRecords(set,observer,witness.target_offset),summary:summary.replace('place each observer over its cell of the screen hardware','follow the saved chart'),captions};
  const verdict=chart=>{
    const c=chartAgreement(members,closed,x=>point(x,chart));
    return number.format(c.agree)+' of '+number.format(c.pairs)+' pairs keep their order in this chart: '+number.format(c.timelikeOrdered)+' ordered pairs lie inside the cone and '+
      number.format(c.spacelikeUnordered)+' unordered pairs outside it. '+(c.lightlikeOrdered+c.lightlikeUnordered?count(c.lightlikeOrdered+c.lightlikeUnordered,'pair lies','pairs lie')+' on the cone.':'No pair lies on the cone.')+
      (c.misses?' '+count(c.misses,'pair disagrees','pairs disagree')+'.':'');
  };
  const timeUp=sceneOf(camera,set,members,{...base0,axis:ownLine(set,observer,set.tip),at:x=>{const [t,px,py]=point(x,'flat');return [px/unit,py/unit,t/unit];}});
  const space=chart=>sceneOf(camera,set,members,{...base0,plane:true,at:x=>{const [,px,py,pz]=point(x,chart);return [px/unit,py/unit,pz/unit];}});
  const owners=[...latest.keys()],frames=[...grown.frames,
    {scene:1,step:0,label:'Planar chart, time upward',screen:'Saved flat chart',activeOffsets:owners,
      reading:'A saved flat chart with two chart directions. Height is chart time, 100 units per version. '+verdict('flat')},
    {scene:2,step:0,label:'Planar chart, seen in space',screen:'Nine observers in a plane',activeOffsets:owners,
      reading:'The same chart seen in space. Each observer stays at one point, and all nine lie in one plane. '+sentence(name(witness.target_offset))+' is '+witness.range_flat+' chart units from '+name(observer)+'.'},
    {scene:3,step:0,label:'Lifted chart, seen in space',screen:'One observer above the plane',activeOffsets:owners,
      reading:'A second saved chart lifts '+name(witness.target_offset)+' out of the plane to '+witness.range_lifted+' chart units from '+name(observer)+'. '+verdict('lifted')+' The recorded order admits both charts. A measured range or bearing to that observer would tell them apart.'}];
  return {scenes:[grown.scenes[0],timeUp,space('flat'),space('lifted')],frames,screen:grown.screen,meta:'One order, two flat charts',
    description:'The 19 records between '+name(observer)+'’s home record and its version '+tip+', with the two saved flat charts of the research record.'};
}

// A saved chart experiment written by the headless reader. The player computes the order
// again from its own camera, requires the saved events and links to equal it, and scores
// every saved chart again on every pair in exact arithmetic before it draws anything.
async function savedReplay(camera,wiring,spec,{base,signal}){
  const saved=await checkedJSON(spec.causal.file,{base,signal});
  if(!['ldc.causal-experiment.v1','ldc.causal-experiment.v2'].includes(saved.schema))throw Error('Unknown saved experiment.');
  const name=nameOf(camera),observer=saved.observer.offset,tip=saved.tip.used,who=name(observer);
  const grown=growthReplay(camera,wiring,{observer,tip,scope:'interval',rule:saved.rule}),set=grown.scenes[0].set,members=grown.scenes[0].members;
  const local=new Map(Array.from(members,(x,i)=>[x,i])),events=saved.events_owner_offset_and_version,links=[];
  for(const x of members)for(let q=set.parentStart[x];q<set.parentStart[x+1];q++)if(local.has(set.parents[q]))links.push(local.get(set.parents[q])+'>'+local.get(x));
  if(events.length!==members.length||members.some((x,i)=>events[i][0]!==set.offsetOf(x)||events[i][1]!==set.version[x])||
    links.join()!==saved.covers_earlier_later_indices.map(pair=>pair.join('>')).join())throw Error('The saved order differs from the order computed here.');
  const closed=orderStatistics(set,members,{spectrum:false}),found=saved.charts.filter(c=>c.found),none=saved.charts.filter(c=>!c.found);
  const words=['no','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen'],frames=[...grown.frames],scenes=[grown.scenes[0]];
  const caveat=' The chart gives every observer one common chart time, its version. It is an auxiliary description of the order and measures no range and no clock. A chart with fewer directions is also a chart with more, and a search that finds none with fewer proves nothing. The number of chart directions belongs to the chart and is no reading of the dimension of space.';
  if(none.length)frames.push({scene:0,step:tip,label:'Search for a flat chart',screen:'No chart found with '+list(none.map(c=>words[c.space]))+' '+(none.at(-1).space===1?'direction':'directions'),activeOffsets:[...new Set(Array.from(members,x=>set.offsetOf(x)))],
    reading:'A flat chart gives each record a place and a chart time equal to its version. It fits when every ordered pair lies inside the cone and every unordered pair outside it. '+
      none.map(c=>count(c.searches,'search','searches')+' with '+words[c.space]+' chart '+(c.space===1?'direction':'directions')+' found no such chart').join(', and ')+'. A failed search is no proof.'});
  for(const chart of found){
    const points=chart.points??chart.points_t_x_y_z,unit=chart.unit;
    if(!Number.isSafeInteger(unit)||unit<1||!Array.isArray(points)||points.length!==members.length||!Array.isArray(points[0]))throw Error('A saved chart is incomplete.');
    // The file is trusted for nothing that is drawn or stated. The number of chart directions is counted from
    // the coordinates in use, the chart time of every record must be its version, and every pair is scored.
    const used=Array.from({length:points[0].length-1},(_,k)=>k+1).filter(k=>points.some(p=>p[k]!==0)).length;
    if(used!==chart.space||used>maxDirections)throw Error('A saved chart names '+chart.space+' chart directions and uses '+used+'.');
    if(members.some(x=>points[local.get(x)][0]!==unit*set.version[x]))throw Error('A saved chart gives a record another chart time than its version.');
    const agreement=chartAgreement(members,closed,x=>points[local.get(x)]);
    if(agreement.agree!==agreement.pairs)throw Error('A saved chart does not fit the order computed here.');
    const legend=[['first','Records of '+who],['fresh','Records at this chart time'],['event','Earlier records']];
    // The view has three directions. A chart with more shows its three widest.
    const extent=k=>{let low=Infinity,high=-Infinity;for(const p of points){low=Math.min(low,p[k]);high=Math.max(high,p[k]);}return high-low;};
    const shown=Array.from({length:points[0].length-1},(_,k)=>k+1).sort((a,b)=>extent(b)-extent(a)).slice(0,3).sort((a,b)=>a-b);
    const view=chart.space>3?' The view shows the three widest of its '+words[chart.space]+' chart directions.':'';
    scenes.push(sceneOf(camera,set,members,{observer,legend,appear:Int32Array.from(set.version),own:ownRecords(set,observer),
      summary:summary.replace('Height is that observer’s own version count.','The three directions are chart directions, and chart time advances with the replay.').replace('place each observer over its cell of the screen hardware','follow the saved chart'),
      captions:[[set.apex,who]],at:x=>shown.map(k=>points[local.get(x)][k]/unit)}));
    const score=number.format(agreement.agree)+' of '+number.format(agreement.pairs)+' pairs keep their order: '+number.format(agreement.timelikeOrdered)+' ordered pairs inside the cone, '+
      number.format(agreement.spacelikeUnordered)+' unordered pairs outside it and none on it.';
    for(let k=0;k<=tip;k++)frames.push({scene:scenes.length-1,step:k,label:'Chart time '+k,screen:'Flat chart with '+words[chart.space]+' chart directions',
      activeOffsets:entering(set,members,set.version,k),
      reading:'A flat chart with '+words[chart.space]+' chart directions, seen at chart time '+k+'.'+view+' Each record sits at its saved place, and a line joins it to the records '+(saved.rule==='credited'?'whose reports it credited':'it read')+' one step earlier. '+
        (k===tip?score+' The score was computed again here in exact arithmetic.'+(chart.search?.dual_bound?' Over every number of chart directions, no chart of these records separates its pairs from the cone by more than '+chart.search.dual_bound+' squared version units. Saved weights prove that bound.':'')+caveat:'The newest records are bright.')});
  }
  return {scenes,frames,screen:grown.screen,meta:(found.length?'Flat chart with '+words[found[0].space]+' chart directions':'Chart search')+' · '+(saved.rule==='credited'?'credited reports':'all consultations'),
    description:saved.title+'. '+count(members.length,'record')+' between '+who+'’s home record and its version '+tip+', with the charts found by the headless reader.'};
}

// Every observer of a complete sphere at its own version k, drawn as one order, and the agreed records in the
// sphere chart with three directions of space. The counts and scores come from the consensus reader.
function consensusReplay(camera,wiring,{observer}){
  const name=nameOf(camera),who=name(observer),model=consensusFromWiring(wiring,observer),m=model.observers,index=new Map(model.keys.map((key,i)=>[key,i]));
  if(!model.closed)throw Error('The consensus replay needs a complete sphere, on which every journal closes.');
  const set=canonicalSet(wiring,{rule:'consultations'}),members=Int32Array.from(Array.from({length:set.size},(_,x)=>x).filter(x=>index.has(set.offsetOf(x))));
  if(members.length!==model.records)throw Error('The canonical order lists other records than the consensus reader.');
  const rows=consensusGrowth(model),places=directionsFromSeparations(model),last=model.antipodal,pairs=m*(m-1)/2,home=index.get(observer);
  // First scene: the sphere unrolled around the observer from the places that the agreed separations give.
  // The distance from the observer's line is the angle between two places in gateways, so the first receipt
  // of the chart rises at 45 degrees.
  const p=places[home],ahead=Math.abs(p[2])<.9?[0,0,1]:[1,0,0],along=ahead[0]*p[0]+ahead[1]*p[1]+ahead[2]*p[2];
  const east=ahead.map((v,k)=>v-along*p[k]),length=Math.sqrt(east[0]*east[0]+east[1]*east[1]+east[2]*east[2]);
  for(let k=0;k<3;k++)east[k]/=length;
  const north=[p[1]*east[2]-p[2]*east[1],p[2]*east[0]-p[0]*east[2],p[0]*east[1]-p[1]*east[0]],points=new Map();
  model.keys.forEach((key,i)=>{
    const n=places[i],angle=Math.acos(Math.max(-1,Math.min(1,n[0]*p[0]+n[1]*p[1]+n[2]*p[2]))),turn=Math.atan2(n[0]*north[0]+n[1]*north[1]+n[2]*north[2],n[0]*east[0]+n[1]*east[1]+n[2]*east[2]);
    points.set(key,[model.gatewaysPerRadian*angle*Math.cos(turn),model.gatewaysPerRadian*angle*Math.sin(turn)]);
  });
  const appear=Int32Array.from(set.version),own=ownRecords(set,observer),axis=ownLine(set,observer,model.last[home]);
  const drawing='Each dot is one record of one observer. A line joins a record to the records it read: its own previous record and the previous records of its enrolled neighbours. Drag to turn, scroll to zoom, select a dot to see what lies below and above it.';
  const order=sceneOf(camera,set,members,{observer,appear,own,axis,points,captions:[[set.id(observer,0),who]],
    summary:drawing+' Height is each observer’s own version count. The two horizontal directions unroll the sphere around '+who+': the distance from its line is the angle between two places, which the reader fits to the agreed separations of all pairs. It is no measured range.'});
  const chart=sceneOf(camera,set,members,{observer,appear,own,points,captions:[[set.id(observer,0),who]],
    at:x=>spherePoint(model,places[index.get(set.offsetOf(x))],set.version[x]).slice(1),
    summary:drawing+' The three directions are the space directions of the sphere chart. Every observer stays on one direction from the centre, and the records of one version lie on one sphere. A chart time is no clock, a chart distance is no measured range and the number of chart directions is no measured dimension.'});
  const writing=k=>model.keys.filter((_,i)=>model.last[i]>=k),frames=rows.map(row=>{
    const k=row.version;
    return {scene:0,step:k,label:'Each observer at its own version '+k,
      screen:number.format(row.pairs_of_observers_sharing_an_origin)+' of '+number.format(pairs)+' pairs share an origin',
      reading:'Every observer at its own version '+k+'. A version counts one observer’s own records, and the row names no common time. '+
        count(row.pairs_of_observers_sharing_an_origin,'pair')+' of observers share an origin, of '+number.format(pairs)+'. '+
        (row.observers_holding_every_origin?count(row.observers_holding_every_origin,'observer holds','observers hold')+' every origin of the sphere. ':'')+
        'The joint history holds '+count(row.records_in_the_joint_history,'record')+', and '+number.format(row.records_in_every_history)+' of them lie in every history.'+
        (k===last?' Every journal has closed. The histories form one order, of which each is a past-closed part. The agreement follows from the journal rule, which copies records, and is no independent measurement.':''),
      activeOffsets:writing(k)};
  });
  const sphere=scoreChart(model,charts.sphere(model,places)),floor=placelessFloor(model),percent=s=>(100*s.fraction).toFixed(1)+' percent';
  for(let k=0;k<=last;k++){
    const radius=1/Math.cos((k-last/2)/model.gatewaysPerRadian);
    frames.push({scene:1,step:k,label:'Sphere chart at the records of version '+k,screen:'Three directions of space · sphere of radius '+radius.toFixed(2),activeOffsets:writing(k),
      reading:'The agreed records as events of flat spacetime with three directions of space. Every observer stays on one direction, read from the agreed separations. The records of version '+k+' lie on a sphere of radius '+radius.toFixed(2)+
        ', which shrinks through the first half of the versions and grows through the second. The chart time is a function of the version and no multiple of it.'});
  }
  let far=0;for(let b=1;b<m;b++)if(model.separation[home*m+b]>model.separation[home*m+far])far=b;
  const mine=flatChart(model,places,{pole:home}),other=flatChart(model,places,{pole:far}),scored=scoreFlatChart(model,mine),compared=flatChartsCompared(model,mine,other);
  if(compared.ordered_alike!==compared.pairs_inside_both)throw Error('Two observers’ own charts order a pair of records differently.');
  frames.push({scene:1,step:last,label:'What the charts predict',screen:'Sphere chart keeps '+percent(sphere)+' of the pairs',activeOffsets:[observer,model.keys[far]],
    reading:'A chart predicts, for every pair of records, whether one has been read into the other. The sphere chart keeps the order of '+number.format(sphere.kept)+' of '+number.format(sphere.pairs)+' pairs, '+percent(sphere)+
      ', and predicts the version of a first receipt to '+sphere.mean_error.toFixed(1)+' versions on average. A chart without places keeps '+percent(floor)+'. Neither keeps every pair: the gateways between two observers are a count and no round distance. '+
      'Each observer also has a flat chart of its own with two directions of space, in which it rests at the centre. That of '+who+' holds '+number.format(mine.inside)+' of the '+number.format(model.records)+' records and keeps '+
      (100*scored.kept_inside/scored.pairs_inside).toFixed(1)+' percent of the pairs inside. It and the chart of '+name(model.keys[far])+', the farthest observer, order all '+number.format(compared.pairs_inside_both)+
      ' pairs of records inside both alike. A chart time is no clock, a chart distance is no measured range and the number of chart directions is no measured dimension.'});
  return {scenes:[order,chart],frames,screen:screenOf(camera,model.keys),meta:'All '+number.format(m)+' observers · all consultations',
    description:'The history that the '+number.format(m)+' observers of the enrolled component of '+who+' agree on: '+number.format(model.records)+' records through each observer’s last version, and the same records in a chart with three directions of space.'};
}

// Build the replay named by an experiment's `causal` settings. Query values choose tip, scope and rule where the replay allows it.
export async function causalReplay(spec,camera,query,{base,signal}={}){
  const wiring=enrolledWiring(camera),settings=spec.causal,observer=settings.observer??camera.center,reach=certifiedReach(wiring,observer);
  const whole=(key,fallback)=>/^\d+$/.test(query.get(key)??'')?Number(query.get(key)):fallback;
  if(settings.kind==='readings')return readingsReplay(camera,wiring,{observer,tip:settings.tip});
  if(settings.kind==='agreement')return agreementReplay(camera,wiring,{observer,second:settings.second,tip:Math.min(settings.tip,reach.tip,certifiedReach(wiring,settings.second).tip)});
  if(settings.kind==='chart')return chartReplay(camera,wiring,{observer,base,signal});
  if(settings.kind==='saved')return savedReplay(camera,wiring,spec,{base,signal});
  if(settings.kind==='consensus')return consensusReplay(camera,wiring,{observer});
  const scope=query.get('scope')==='past'?'past':query.get('scope')==='interval'?'interval':settings.scope??'interval';
  const rule=query.get('rule')==='consultations'?'consultations':'credited';
  const tip=Math.max(1,Math.min(whole('tip',settings.tip??16),reach.tip,causalLimits[scope]));
  return {...growthReplay(camera,wiring,{observer,tip,scope,rule}),scope,controls:true};
}
