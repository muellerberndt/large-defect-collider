// Observer 0's certified journal on the Level 202 slice, replayed in bins of its own versions. The counts come
// from the registered observer record of the radius-3,000 run. The camera cut holds the origins of the first
// versions only. The substrate pane lights the origins that the cut holds. For origins beyond the cut it lights
// observer 0, which writes their reports into its journal, and states how many lie beyond the cut.
import {arrivals} from './player-camera.js';
import {checkedJSON} from './receipts.js';

const number=new Intl.NumberFormat('en-US');
const short=offset=>'…'+String(offset).slice(-4);

export async function farJournal(camera,{base,signal}={}){
  const record=(await checkedJSON('observer-volume.json',{base,signal})).boards?.l202;
  if(!record||record.observer_offset!==camera.center)throw Error('The observer record belongs to another observer.');
  const total=record.totals.origins,through=record.complete_through_version,bins=record.shell_bins;
  if(bins.reduce((sum,bin)=>sum+bin.count,0)!==total||bins.at(-1).last_version!==through)throw Error('The observer record is incomplete.');
  // The cut holds every origin through `reach`. Its own arrivals must equal the record there.
  const reach=arrivals(camera).last,held=new Map();
  for(const cell of camera.cells)if(cell.arrival){
    if(!held.has(cell.arrival[0]))held.set(cell.arrival[0],[]);
    held.get(cell.arrival[0]).push(cell.offset);
  }
  const native=[],central=[],shells=[];
  let received=0;
  for(const bin of bins){
    const {first_version:first,last_version:last,count}=bin,inCut=[];
    for(let version=first;version<=last;version++)inCut.push(...held.get(version)??[]);
    if(last<=reach&&inCut.length!==count)throw Error('The camera and the observer record disagree at versions '+first+' to '+last+'.');
    received+=count;
    const tags=record.tags.filter(tag=>tag.first_version>=first&&tag.first_version<=last)
      .map(tag=>' The tagged '+tag.role.replaceAll('_',' ')+' '+short(tag.station_offset)+' reports at version '+number.format(tag.first_version)+'.').join('');
    if(inCut.length>count)throw Error('The camera holds more origins than the observer record at versions '+first+' to '+last+'.');
    const beyond=count-inCut.length;
    const where=!beyond?'':!inCut.length?', all from origins beyond this cut. Observer 0, lit on the screen, records them'
      :': '+number.format(inCut.length)+' from origins in this cut and '+number.format(beyond)+' from beyond it';
    const reading='+'+number.format(count)+' reports'+where+' · '+number.format(received)+' / '+number.format(total)+' received.'+tags;
    const label='Journal '+number.format(first)+' to '+number.format(last);
    shells.push({version:last,radius:last/through,count});
    native.push({version:last,label,reading,activeOffsets:inCut.length?inCut:[camera.center],events:[]});
    central.push({label,reading,shells:[...shells],count:received,centralPulse:count});
  }
  return {native,central,reach,total,through,label:'Receipt shells through version '+number.format(through),
    description:'Each shell collects the origins whose first report reached observer 0 within one bin of '+number.format(record.origin_shell_width)+
      ' of its own versions. Shell radius represents the version, counted in observer 0’s own records. The run certifies this journal through version '+number.format(through)+
      ' and records no closure. The camera cut holds every origin through version '+reach+'. The journal supplies neither physical range nor bearing.'};
}
