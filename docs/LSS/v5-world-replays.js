// Named experiments live inside the regular World player and share its
// observer, chart, camera, playback, copy-link and Save readings controls.
import {pairedId,pairedRecords,pairedPoints,pairedForecast,lastVisit} from './v5-world-paired.js';
import {labels,chartNames} from './v5-world-model.js';
import {checkArchive,forecast,phases,region,release,last,threeDirections,timedBend} from './v5-world-release.js';

const charge=q=>q>0?'+'+q:String(q).replace('-','−');
const rate=v=>(100*v).toFixed(2)+'%';
const coord=p=>'('+p.xyz.join(', ')+')';
const name=i=>'D'+i;
const launches=new Map([...phases,['copied','Copy every turn · phase 0']]);
const method='https://github.com/FloatingPragma/observer-patch-holography/blob/main/model/candidate_laws/reciprocal_seam_v5/openwave/row_04/';
const note=s=>'<p class="v5-note">'+s+'</p>';
const schedule=(p,i,t)=>p.neighbours[i].length*t;

function curve(fit,confirm,held,values,control,t) {
  const x=i=>32+360*i/last,y=p=>119-108*p;
  const points=v=>v.map((p,j)=>x(j)+','+y(p)).join(' ');
  const dots=held.map((n,i)=>`<circle cx="${x(n)}" cy="${y(confirm[i])}" r="4" fill="#ffd097" stroke="#542f14"/>`).join('');
  const guess=held.map(n=>x(n)+','+y(fit[n])).join(' ');
  return `<svg class="ow-chart" viewBox="0 0 410 148" role="img" aria-label="Third detector. Exact release and control with predictions and independent trial rates on lists 5 to 12">
    ${[0,.5,1].map(p=>`<path d="M32 ${y(p)}H392" stroke="#284648"/><text x="4" y="${y(p)+4}">${100*p}</text>`).join('')}
    ${[0,4,8,12,16,20,24].map(n=>`<text x="${x(n)}" y="139" text-anchor="middle">${n}</text>`).join('')}
    <polyline points="${points(control)}" fill="none" stroke="#b99bff" stroke-width="1.6" stroke-dasharray="4 4"/>
    <polyline points="${points(values)}" fill="none" stroke="#72e5d3" stroke-width="2"/>
    <polyline points="${guess}" fill="none" stroke="#ffce85" stroke-width="1" stroke-dasharray="2 3"/>
    <path d="M${x(t)} 6V123" stroke="#efffff" opacity=".7"/>${dots}
  </svg>`;
}

export function replays({$,sky,bank,pairBank,q,plot,table,stats,legend,refresh,stop}) {
  checkArchive(bank,sky);
  const paired={id:pairedId,title:'Paired charge'}, pairs=pairedRecords(pairBank);
  const entries=[...bank.replays,bank.star,bank.bend,paired];
  const pairArms=new Map([['free','Free release'],['once','Copy at visit 1']]);
  const isPair=()=>entry===paired;
  let pairIndex=q.get('study')===pairedId && /^\d+$/.test(q.get('arm')) && pairs[+q.get('arm')]?+q.get('arm'):0;
  const bendLaunches=new Map([['free','Free release'],['bit','Copy first answer'],['same','Same colour']]);
  const starPhases=new Map([['sharp','Sharp centre'],['positive','Positive phases'],
    ['negative','Negative phases'],['mixed','Copy at launch']]);
  let entry=entries.find(r=>r.id===q.get('study'))||entries[0];
  const isStar=()=>entry===bank.star, isBend=()=>entry===bank.bend;
  const max=()=>isPair()?lastVisit:isStar()?3:isBend()?entry.free.length-1:last;
  const choices=()=>isPair()?pairArms:isStar()?starPhases:isBend()?bendLaunches:launches;
  const startAt=()=>entry.banks?5:max();
  const initial=()=>isStar()?'sharp':(isBend()||isPair())?'free':'+pi/2';
  let launch=choices().has(q.get('launch'))?q.get('launch'):initial();
  let branch=entry.banks?.[Number(q.get('arm'))]||entry.banks?.[0];
  let tick=q.get('view')==='replays' && /^\d+$/.test(q.get('tick'))?Math.min(+q.get('tick'),max()):startAt();
  let focus=branch?.detector??0;
  let from=['first','second'].includes(q.get('from'))?q.get('from'):'both';
  if(q.get('view')==='replays' && /^\d+$/.test(q.get('focus')) && valid(+q.get('focus'))) focus=+q.get('focus');
  const select=(id,list,val)=>{
    $(id).replaceChildren(...list.map(([k,v])=>new Option(v,k)));
    $(id).value=String(val);
  };
  function valid(i){return entry.banks?entry.records[i]?.load===1:Number.isInteger(i)&&i>=0&&i<(isPair()?2:4);}
  function change(){stop();focus=branch?.detector??0;refresh();}
  $('replay').onchange=e=>{
    entry=entries.find(r=>r.id===e.target.value);
    branch=entry.banks?.[0];tick=startAt();
    if(!choices().has(launch))launch=initial();
    change();
  };
  $('arm').onchange=e=>{
    if(isPair())pairIndex=+e.target.value;
    else branch=entry.banks[+e.target.value];
    change();
  };
  $('launch').onchange=e=>{launch=e.target.value;change();};
  $('from').onchange=e=>{from=e.target.value;change();};
  const params=()=>({study:entry.id,...(isPair()?{arm:pairIndex}:entry.banks?{from,arm:entry.banks.indexOf(branch)}:{}),launch,focus,tick});

  function configure(){
    select('replay',entries.map((r,i)=>[r.id,String(i+1).padStart(2,'0')+' · '+r.title]),entry.id);
    select('launch',[...choices()],launch);
    for(const id of ['arm','from'])$(id).closest('label').hidden=!entry.banks;
    if(isPair()){
      $('arm').closest('label').hidden=false;
      $('arm').disabled=false;
      select('arm',pairs.map((r,i)=>[i,'#'+(i+1)+' · '+r.homes[0]+' ↔ '+r.homes[1]]),pairIndex);
    }
    if(entry.banks){
    const start=entry.records.findIndex(r=>r.charge!==entry.records[branch.partner].charge);
    select('arm',entry.banks.map((b,j)=>[j, name(start)+' → '+name(b.partner)]),entry.banks.indexOf(branch));
    select('from',[['both','Both detectors'],['first',name(start)+' alone'],['second',name(branch.partner)+' alone']],from);
    $('arm').disabled=entry.banks.length===1 || launch==='sharp';
    }
    const links=entries.map((r,i)=>`<a href="?mode=world&amp;view=replays&amp;study=${r.id}"
      ${entry===r?'aria-current="page"':''}><small>${String(i+1).padStart(2,'0')}</small>${r.title}</a>`).join('');
    $('method').innerHTML=`<section class="ow-index"><h2>Named replays</h2>
      <nav aria-label="Named experiments">${links}</nav></section>
      <details><summary>What the twelve closed paths measure</summary>
      <p>These twelve Level 202 regions have one signed charge difference against a uniform background.
      The opening positions come from seven shared journals. Each occupied position and every blocked exit is
      distinct across 152,773,440 shared reports in each of four charts. The field moves along a line
      or in a plane in the selected 3+1D reconstruction.</p>
      <p>The recorded start uses the final archived readings. For the phase trials the preparation
      puts 80% of the initial intensity on the original charge and 20% on its neighbour.
      The phase distinguishes launches with the same initial intensity. Copy at launch removes
      this phase. Copy every turn records the position after each group of simultaneous contacts.
      The unobserved release retains every eligible contact. The blocked exterior stays fixed.</p>
      <p>On fresh simulated copies, the first two detectors record charge frequencies at four stops.
      Use both detectors or select either one. The player independently solves for the three launch contrasts and predicts the third detector
      at eight later stops. The trial fractions use separate copies. The joint fit stays linear. Individual fits project the inferred launch onto the unit ball.
      Release activation and continuing detector access are supplied. No species, free space momentum
      or duration in seconds follows from these records.</p>
      <p><a href="${method}FIELD_SITES.md">Positions</a> · <a href="${method}FIELD_RELEASE.md">Evolution</a> ·
      <a href="${method}FIELD_FORECAST.md">Prediction and tests</a> ·
      <a href="../LSS/data/reciprocal_seam_v5/world/replays.json" download>Raw trial counts</a></p>
      <code>${bank.campaign} · ${bank.manifest}</code></details>`;
  }
  function starView(who,chart) {
    const choice = key=>threeDirections(entry,sky,who,chart,key);
    const {points,axes,determinant,history}=choice(launch);
    const positive=choice('positive').history[3],negative=choice('negative').history[3];
    const alt=launch==='positive'?'negative':launch==='negative'?'positive':'mixed';
    const reference=choice(alt).history;
    const mid=row=>[0,1,2].map(j=>row.reduce((a,x,i)=>a+points[i].xyz[j]*x,0));
    const trail=h=>h.slice(0,tick+1).map(mid);
    const diff=v=>(v>0?'+':'')+(v*100).toFixed(2);
    const selected=points[focus];
    $('scope').textContent='Level 202 · OW-04 · prepared four-position release';
    $('title').textContent=entry.title;
    $('head').textContent='Three successive transfers';
    plot.draw('space',{points:points.map((p,i)=>({...p,value:history[tick][i]})),
      links:[[0,1],[0,2],[0,3]],path:trail(history),other:trail(reference),focus,field:true,
      unit:labels[who]+' · '+chartNames[chart]});
    $('legend').innerHTML=legend([['#72e5d3',starPhases.get(launch)],['#b99bff',starPhases.get(alt)],['#ffce85','Selected detector']]);
    $('reading').innerHTML=stats([['Centre visit',tick],['Selected',name(focus)],
      ['Charge −3',rate(history[tick][focus])]])+
      table(['Detector','Position','Start','At this visit'],points.map(p=>[
        `<button data-pick="${p.i}">D${p.i}</button>`,coord(p),rate(history[0][p.i]),rate(history[tick][p.i])]),focus)+
      note(`Home ${selected.home} · opening at ${labels[who]} record ${selected.opening}. The trails show the mean of the distribution on fresh copies. Each neighbour has one active visit. The centre meets D1, D2 and D3 in order.`);
    $('inspect').innerHTML=stats([['Independent directions',3],['|Determinant|',Math.abs(determinant)]])+
      note('A negative charge starts at observer 0 (D0) among three neutral readings. Play the three successive turns or choose an alternative preparation.')+
      table(['Contact','Direction','Sharp arrival'],axes.map((r,i)=>[
        `<button data-seek="${i+1}">D0 → D${i+1}</button>`,'('+r.join(', ')+')',rate(entry.sharp[i+1])]),tick-1)+
      note('Each direction is the difference in chart coordinates. A nonzero determinant means the three transfers cannot lie in one plane.')+
      '<h3>Reverse the launch phases</h3>'+
      note('Start with 25% at each position. The gains below are percentage points after all three turns. Copying location at launch gives zero gain.')+
      table(['Detector','Positive','Negative'],axes.map((_,i)=>[name(i+1),diff(positive[i+1]-.25),diff(negative[i+1]-.25)]))+
      note('This trial supplies the four-position aperture, preparation and links. The archive records a double at the centre. Outside this aperture some other names share these coordinates. The test tracks a distribution, without assigning one particle a trajectory.')+
      `<a href="${method}field_span.md">Derivation and independent checks</a>`;
    return {type:'prepared-spatial-release',level:202,id:entry.id,observer:bank.panel[who],
      chart:chartNames[chart],...params(),points,axes,determinant,history,positive,negative,
      supplied:'Isolation, single charges, link references and phase preparations',
      record:entry,source:bank.source};
  }
  function bendView(who,chart){
    const {points,axes,determinant}=timedBend(entry,sky,who,chart);
    const copied=launch==='bit', experiment=launch==='same'?entry.sameColourControl:entry;
    const [main,other]=copied?[experiment.copied,experiment.free]:[experiment.free,experiment.copied];
    const trail=h=>h.slice(0,tick+1).map(row=>[0,1,2].map(j=>row.reduce((a,x,i)=>a+points[i].xyz[j]*x,0)));
    const visits=i=>entry.visitsPerList[i]*tick;
    const selected=points[focus], [accept,total]=entry.admission;
    $('scope').textContent='Level 202 · OW-04 · conditional prediction on fresh starts';
    $('title').textContent=entry.title;
    $('head').textContent='One path in three dimensions';
    plot.draw('space',{points:points.map((p,i)=>({...p,value:main[tick][i]})),
      links:entry.contactOrder,path:trail(main),other:trail(other),focus,field:true,
      unit:labels[who]+' · '+chartNames[chart]});
    $('legend').innerHTML=legend([['#72e5d3',copied?'Copy first answer':'Free release'],
      ['#b99bff',copied?'Free release':'Copy first answer'],['#ffce85','Selected detector']]);
    $('reading').innerHTML=stats([['Charge · thirds','−3'],['List',tick],['Selected',name(focus)],['Local visits',visits(focus)]])+
      table(['Home','Position','Visit','Signal','Control'],points.map((p,i)=>[
        `<button data-pick="${i}">D${i}</button>`,coord(p),visits(i),rate(main[tick][i]),rate(other[tick][i])]),focus)+
      note(`${labels[who]} registered ${selected.home} at count ${selected.opening}. The count distinguishes homes that can project to the same position. Each list adds one visit at each end and two at each inner detector.`)+
      note('The trails follow mean positions on separate repetitions. The stored rates are conditional probabilities calculated for fresh starts.');
    $('inspect').innerHTML=stats([['Directions',3],['Absolute determinant',Math.abs(determinant)]])+
      note(`The archived shot failed. On fresh repeats the chance of a valid start is ${accept}/${total} (${(100*accept/total).toFixed(4)}%). It requires four singles, five blocked exits and two singles entering the middle contact.`)+
      table(['Detector','Opening count','Archive load','Start charge'],points.map((p,i)=>[
        name(i),p.opening,p.load,['+1','−3','0','+1'][i]]),focus)+
      note('With activation supplied, all three contacts run in order. Copying only the first answer at D0 leaves the first list unchanged. The second visit distinguishes the two preparations.')+
      table(['List','Free at D0','With copy'],experiment.free.map((r,j)=>[
        `<button data-seek="${j}">${j}</button>`,rate(r[0]),rate(experiment.copied[j][0])]),tick)+
      note('The positive charges have distinct colours in the registered sharp preparation. Giving both the same colour changes the second reading at D1. Their initial charges alone leave this choice open.')+
      `<a href="${method}field_extra.md">Admission, positions and predictions</a>`;
    return {type:'conditional-four-home-forecast',id:entry.id,level:202,observer:bank.panel[who],
      chart:chartNames[chart],...params(),points,axes,determinant,record:entry,source:bank.source};
  }
  function pairView(who,chart){
    const r=pairs[pairIndex], points=pairedPoints(r,sky,who,chart);
    const fit=pairedForecast(r), {free,copied,early,checks}=fit;
    const marked=launch==='once', odds=marked?copied:free, reference=marked?free:copied;
    const show=p=>(100*p).toFixed(5)+'%';
    const pick=n=>`<button data-seek="${n}">${n}</button>`;
    const selected=points[focus], value=i=>i?odds[tick]:1-odds[tick];
    const start=Math.max(1,Math.min(tick,lastVisit-1));
    const window=[start,start+1].map(n=>({n,delta:Math.abs(free[n]-copied[n])}));
    const mean=p=>points[0].xyz.map((x,j)=>x+(points[1].xyz[j]-x)*p);
    const gateways=r.adjacent.map((adj,i)=>adj.indexOf(r.homes[1-i]));
    $('scope').textContent='Level 202 · OW-04 · archived pair and simulated visits';
    $('title').textContent='Paired charge · #'+(pairIndex+1)+' of '+pairs.length;
    $('head').textContent='Can two early rates predict visit 257?';
    plot.draw('space',{points:points.map((p,i)=>({...p,value:value(i)})),field:true,focus,
      links:[[0,1]],path:[mean(odds[tick])],other:[mean(reference[tick])],
      unit:labels[who]+' · '+chartNames[chart]});
    $('legend').innerHTML=legend([['#72e5d3',pairArms.get(launch)],['#b99bff',marked?'Free release':'Copy at visit 1'],['#ffce85','Selected home']]);
    $('reading').innerHTML=stats([['Local visit',tick],['Reversal at D0',rate(odds[tick])],['Other arm',rate(reference[tick])]])+
      table(['Home','Position','Start charge','At this visit'],points.map((p,i)=>[
        `<button data-pick="${i}">D${i}</button>`,coord(p),charge(p.charge),rate(value(i))]),focus)+
      note(`The last column gives the predicted chance of finding D0’s starting charge (${charge(r.charges[0])} in thirds) at each home. The dots mark mean positions on fresh copies. Both homes remain occupied.`)+
      note(`${labels[who]} received the opening of ${name(focus)} (${selected.home}) at count ${selected.opening}. After activation, each further contact adds one visit to both local clocks.`)+
      '<details><summary>Which gateway stays active?</summary>'+
      table(['Home','Slot','Neighbour','Final load'],points.flatMap((p,i)=>r.adjacent[i].map((peer,k)=>
        [name(i),k,peer??'Abstain',r.terminalLoads[i][k]??'—'])))+
      note('The sole single neighbour at either end is its partner. Every other enrolled neighbour ended double. Both readings of the shared link are zero at launch.')+'</details>';
    $('inspect').innerHTML=note(`Only D0 (${r.homes[0]}) supplies the rates. A hit means its charge changed to ${charge(r.charges[1])} in thirds. Use visits 1 and 2 to predict the later answers.`)+
      table(['Visit','Early hit rate'],early.map((p,i)=>[pick(i+1),show(p)]),tick-1)+
      '<h3>Does the contrast persist?</h3>'+
      note('Compare a free release with one unread copy of the order after visit one. In every two consecutive visits, at least one predicted difference exceeds 34 percentage points. Each stop uses fresh copies.')+
      table(['Visit','Free','With copy','Gap in points'],window.map(({n,delta})=>[
        pick(n),rate(free[n]),rate(copied[n]),(100*delta).toFixed(2)]),tick-start)+
      '<h3>Check on separate trials</h3>'+
      table(['Visit','Arm','Forecast','Trials'],checks.map(c=>[pick(c.visit),c.arm,show(c.predicted),show(c.observed)]),
        checks.findIndex(c=>c.visit===tick&&(c.arm==='free')!==marked))+
      note('Copy D0’s answer just after visit 1 and discard it. This preserves the first rate but changes the later forecast. Switch preparation or select a visit to compare.')+
      '<details><summary>Calibration and uncertainty</summary>'+
      note(`Each rate uses 2⁴⁸ simulated trials. With one common two-order response, the short-branch angle is ${fit.omega.toFixed(8)} radians per visit. The counts do not fix a unique continuous frequency.`)+
      table(['Visit','Arm','Error','Allowance'],checks.map(c=>[c.visit,c.arm,Math.abs(c.predicted-c.observed).toExponential(2),c.allowance.toExponential(2)]))+
      note('Absolute probability units. The simultaneous 99.9% counting bound covers 1,760 rates under independent trials. It excludes preparation errors and changes of apparatus.')+'</details>'+
      note('D0 occupies a unique bin in all four charts. D1 is identified by its local gateway and terminal load. Only 156 of the 352 pairs have two globally unique bins. Activation and a fixed exterior are supplied.')+
      `<a href="${method}PAIR_WINDOW.md">Derivation and checks</a> · <a href="${method}PAIR_SITES.md">Registration</a> · <a href="../LSS/data/reciprocal_seam_v5/world/mass-pairs.json" download>Raw counts</a>`;
    return {type:'paired-charge-forecast',id:entry.id,level:202,observer:bank.panel[who],
      chart:chartNames[chart],...params(),pair:pairIndex+1,points,gateways,homes:r.homes,
      detector:r.homes[0],chargesInThirds:r.charges,openingCounts:r.times,receivers:sky.panel,
      primary:{priority:r.priority,adjacent:r.adjacent,terminalLoads:r.terminalLoads,fields:r.fields},
      source:'LSS/data/reciprocal_seam_v5/world/mass-pairs.json',
      clock:'One further paired contact per visit at each home',
      supplied:'Activation of the archived pair and a fixed exterior',
      observation:'Charge reversal at first home on fresh simulated copies',
      control:'One unread answer after visit 1 only',
      twoVisitComparison:window,countOrder:['free 1','free 2','free 103','free 257','copied 257'],...fit};
  }
  function paint(who,chart){
    if(isPair())return pairView(who,chart);
    if(isBend())return bendView(who,chart);
    if(isStar())return starView(who,chart);
    const f=region(entry,sky,who,chart), {points,tag,neighbours}=f;
    const {partner,detector,trials}=branch;
    const interrupted=launch==='copied', prepared=interrupted?'0':launch;
    const free=release(f,partner,prepared), copied=release(f,partner,prepared,true);
    const [main,other]=interrupted?[copied,free]:[free,copied];
    const r=trials[launch].map(v=>v/bank.trials), early=r.slice(0,8), held=r.slice(8);
    const fit=forecast(f,partner,detector,early,from);
    const reporters=from==='both'?name(tag)+' and '+name(partner):name(from==='first'?tag:partner)+' alone';
    const where=bank.held.indexOf(tick);
    const centre=row=>[0,1,2].map(j=>row.reduce((sum,p,i)=>sum+p*points[i].xyz[j],0));
    const trail=series=>series.slice(0,tick+1).map(centre);
    const turns=i=>schedule(f,i,tick);
    const lastContact=(i,t)=>t===0?0:(t-1)*f.layers.length+
      1+f.layers.findLastIndex(layer=>layer.some(pair=>pair.includes(i)));
    const control=interrupted?'Free release':'Copied every turn';
    $('scope').textContent='Level 202 · OW-04 · archived opening and simulated release';
    $('title').textContent=entry.title;
    $('head').textContent='Third detector · '+name(detector)+' · '+points[detector].home;
    plot.draw('space',{points:f.path.map(i=>({...points[i],value:main[tick][i]})),
      path:trail(main),other:trail(other),focus,field:true,unit:labels[who]+' · '+chartNames[chart]});
    $('legend').innerHTML=legend([['#72e5d3',interrupted?'Copied every turn':'Free release'],
      ['#b99bff',control],['#ffce85','Selected detector']]);
    $('reading').innerHTML=stats([['Signal · thirds',charge(f.charge)],['Background',charge(f.background)],
      ['Selected · '+name(focus),rate(main[tick][focus])],['Active visit',turns(focus)]])+
      table(['Detector','Position','Visit','Signal','Control'],points.map((p,i)=>[
        `<button data-pick="${i}">D${i}</button>`,coord(p),turns(i),rate(main[tick][i]),rate(other[tick][i])]),focus)+
      note('Select a point to inspect its record. The trails follow the intensity centre across repeated trials. The area of each marker grows with signal probability.')+
      note(`${points[focus].home} · ${labels[who]} received its opening at count ${points[focus].opening}. Each matched list adds ${f.layers.length} local records including waits. At this stop the count from release is ${f.layers.length*tick}. Active visits omit waits.`);
    const inspect=where<0 ? [['Active visit',turns(detector)],['Calculated',rate(main[tick][detector])]] :
      [['Active visit',turns(detector)],['Predicted',rate(fit.prediction[tick])],['Trials',rate(held[where])]];
    const worst=Math.max(...held.map((v,i)=>Math.abs(v-fit.prediction[bank.held[i]])));
    $('inspect').innerHTML=stats(inspect)+
      note(`Use early rates from ${reporters} to predict how often ${name(detector)} reports ${charge(f.charge)} in thirds. The gold dots show separate trials. Contact record ${lastContact(detector,tick)} · list ends at record ${tick*f.layers.length} including waits.`)+
      curve(fit.prediction,held,bank.held,main.map(a=>a[detector]),other.map(a=>a[detector]),tick)+
      note(`Detection probability (%) by completed list. Largest prediction error across the eight checks is ${(100*worst).toFixed(2)} percentage points.`)+
      table(['List','Visit','Predicted','Trials'],bank.held.map((t,k)=>[
        `<button data-seek="${t}">${t}</button>`,schedule(f,detector,t),rate(fit.prediction[t]),rate(held[k])]),where)+
      note(`Each rate uses ${bank.trials.toLocaleString('en-US')} simulated trials. Select a list to replay that comparison.`)+
      `<details><summary>Two early detectors</summary>${table(['Detector','Visit','Trials'],early.map((v,k)=>{
        const i=k<4?tag:partner;
        return [name(i),schedule(f,i,bank.early[k%4]),rate(v)];
      }))}<p>Inferred imbalance and phase components · raw norm ${fit.magnitude.toFixed(4)}</p><code>${fit.launch.map(v=>v.toFixed(6)).join(', ')}</code></details>`+
      `<details><summary>Opening and surroundings</summary>
      ${table(['Name','Opening','Charge','Role'],points.map(p=>[p.home,p.opening,charge(p.charge),p.i===tag?'Start':name(p.i)]))}
      <p>All ${f.exterior.length} enrolled exits ended double. The simulation keeps every eligible contact inside the region.</p>
      ${table(['Exit','Position','Opening'],f.exterior.map(p=>[p.home,coord(p),p.opening]))}</details>`;
    return {type:'world-release',id:entry.id,title:entry.title,level:202,source:bank.source,
      observer:bank.panel[who],chart:chartNames[chart],registration:bank.manifest,
      sources:{opening:'Archived field measurements',motion:'Simulated release on every eligible contact',
        prediction:'Early counts only',held:'Separate simulated copies'},
      ...params(),detector,partner,points,exterior:f.exterior,chargeThirds:f.charge,
      backgroundThirds:f.background,trialsPerBank:bank.trials,seed:bank.seed,
      recordsPerList:f.layers.length,visits:points.map((_,i)=>schedule(f,i,1)),contacts:f.layers,
      inputs:entry.records,earlyLists:bank.early,heldLists:bank.held,hits:trials[launch],
      free,copied,rawNorm:fit.magnitude,launchEstimate:fit.launch,held:bank.held.map((t,k)=>({
        list:t,record:t*f.layers.length,contactRecord:lastContact(detector,t),visit:schedule(f,detector,t),prediction:fit.prediction[t],observed:held[k]}))};
  }
  return {configure,paint,params,isStar,isPair,get last(){return max();},get tick(){return tick;},
    seek(t){if(Number.isInteger(t)&&t>=0&&t<=max())tick=t;},
    pick(i){if(valid(i))focus=i;}};
}
