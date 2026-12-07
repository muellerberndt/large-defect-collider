import {causalSet, enrolledWiring, orderFromLinks, orderStatistics} from './causal-set.js';

import {rational, showFraction} from './electric-field.js';

const center=1597151118;
const eventKey=(owner,version)=>owner+'/'+version;

function merge(wiring,tips,rule) {
  const byKey=new Map(),events=[],parents=[],views=[];
  function index(owner,version) {
    const key=eventKey(owner,version);
    if (!byKey.has(key)) {
      byKey.set(key,events.length);
      events.push([owner,version]);
    }
    return byKey.get(key);
  }
  for (const owner of tips) {
    const set=causalSet(wiring,owner,{tip:8,rule});
    const ids=Array.from(set.version,(v,i)=>index(set.offsetOf(i),v));
    views.push(new Set(ids));
    for (let i=0;i<set.size;i++) {
      const prev=Array.from(set.parents.subarray(set.parentStart[i],set.parentStart[i+1]),p=>ids[p]).sort((a,b)=>a-b);
      if (parents[ids[i]] && parents[ids[i]].join()!==prev.join()) throw Error('Two observers disagree on a shared parent list.');
      parents[ids[i]]=prev;
    }
  }
  const links=parents.flatMap((prev,to)=>prev.map(from=>[from,to]));
  const set=orderFromLinks(events,links);
  const closed=orderStatistics(set,Array.from(set.version.keys()),{keep:true,spectrum:false});
  const lookup=events.map(e=>set.id(...e));
  const related=(a,b)=>closed.related(lookup[a],lookup[b]);
  return {byKey,events,parents,views,closed,related};
}

function vacuumClocks(twiceMass) {
  // N(r)=(2r−m)/(2r+m), with r in the construction's isotropic radius.
  const inner=128n, outer=132n;
  const ratio=rational((inner-twiceMass)*(outer+twiceMass),(inner+twiceMass)*(outer-twiceMass));
  const speedSquared=rational(ratio.d**2n-ratio.n**2n,ratio.d**2n);
  const speed=Math.sqrt(Number(speedSquared.n)/Number(speedSquared.d));
  return [showFraction(ratio),speed===0?'stays at outer site':speed.toFixed(4)+' c at inner site'];
}

export function fourCausalPasts(camera) {
  if(camera.run!=='level202-r3000') throw Error('Four complete Level 202 pasts are required.');
  const station=camera.cells.find(c=>c.offset===center);
  const tips=[center,...station.neighbors.filter(p=>p.enrolled).map(p=>p.offset)];
  if (tips.length!==4) throw Error('Missing central tip or neighbour.');
  const wiring=enrolledWiring(camera);
  const survey=merge(wiring,tips,'credited'),control=merge(wiring,tips,'consultations');
  const {events,parents,related,views,closed}=survey;
  const adjacent=parents.map(p=>p.slice());
  for(let i=0;i<parents.length;i++) for(const p of parents[i]) adjacent[p].push(i);
  const inControl=events.map(e=>control.byKey.get(eventKey(...e)));
  let cross=0,common=0,extra=0,timelike=0,spacelike=0,shortcuts=0;
  // At r≥30, 0≤m≤1, the maximum Schwarzschild optical index
  // (1+m/(2r))³/(1−m/(2r)) is 61³/(60²·59).
  const numerator=61**3, denominator=60**2*59;
  const inner=survey.byKey.get(eventKey(center,0)),outer=survey.byKey.get(eventKey(1597151106,1));
  if(!parents[outer]?.includes(inner)) throw Error('Missing direct edge for the supported clock sites.');
  for(let i=0;i<events.length;i++) {
    if (views.every(view=>view.has(i))) common++;
    const distances=new Int16Array(events.length).fill(-1);
    distances[i]=0;
    const visit=[i];
    for(let pos=0;pos<visit.length;pos++) {
      const a=visit[pos];
      for(const b of adjacent[a]) if(distances[b]<0) {
        distances[b]=distances[a]+1;
        visit.push(b);
      }
    }
    for(let j=i+1;j<events.length;j++) {
      const distance=distances[j], elapsed=18*Math.abs(events[j][1]-events[i][1]);
      if(distance<1) throw Error('Disconnected chart.');
      // A chamber route of d links has spatial length between d and 17d/16.
      // Chart time is 9/8 per rank. Integer comparisons include all admissible routes.
      const before=related(i,j);
      if(before ? 17*distance>=elapsed : 16*distance<=elapsed) throw Error('A chamber bound fails a recorded pair.');
      const rankGap=elapsed/18;
      if (before) {
        if(distance!==rankGap || 8*numerator*distance >= 9*rankGap*denominator) throw Error('Insufficient time through the vacuum tube.');
        timelike++;
      } else {
        if(distance<rankGap+2 || 8*distance-2<=9*rankGap) throw Error('A tube path may reach the incomparable pair.');
        spacelike++;
        if(9*rankGap*denominator > 16*numerator) shortcuts++;
      }
      const together=views.some(v=>v.has(i)&&v.has(j));
      if(!together) { if(before) throw Error('A causal pair has no common witnessing past.'); cross++; }
      const also=control.related(inControl[i],inControl[j]);
      if(before&&!also) throw Error('An original report vanished under the consultation control.');
      if(!before&&also) extra++;
    }
  }
  const controls=[0n,1n,2n].map(vacuumClocks);
  return [{title:'Fit one smooth geometry to four complete pasts',activeOffsets:tips,
    description:'Observer 0 and three neighbours compare the parents of every shared record through their own eighth version. A smooth model with three spatial directions can place rooms at the records and join them with short passages. The shortest-route bounds reproduce which recorded updates have a chain of credited reports between them. The same construction also works with two spatial directions. Its chart clock is an assigned coordinate.',
    rows:[
      ['Events in the four pasts',views.map(v=>v.size).join(' / ')],
      ['Events in the union / in all four',events.length+' / '+common],
      ['Ordered / incomparable pairs',timelike+' / '+spacelike],
      ['Direct report links / pairs spanning separate views',closed.directLinks+' / '+cross],
      ['Extra causal pairs if every consultation counts, on the same events',String(extra)],
    ]},{
    title:'Test three vacuum metrics on the same histories',activeOffsets:[center,1597151106],
    description:'Restrict signal routes to a narrow neighbourhood of the recorded links. Flat space and two curved Schwarzschild examples then allow exactly the measured causal order. Opening paths across the surrounding ball changes that order. For a new test, support two clocks at isotropic radii 32 and 33 on one radial link. A pair of inward pulses and a body released from rest at the outer clock have different predictions in each model. Those stationary clocks and release are proposed instruments.',
    rows:[
      ['Ordered / incomparable pairs preserved inside all three domains',timelike+' / '+spacelike],
      ['Extra timelike pairs guaranteed when exterior routes open','at least '+shortcuts],
      ['Inner and outer marked events',center+' at version 0 / 1597151106 at version 1'],
      ['Inner / outer pulse spacing, mass lengths 0, ½ and 1',controls.map(([q])=>q).join(' · ')],
      ['Released body, mass lengths 0, ½ and 1',controls.map(([,drop])=>drop).join(' · ')],
    ]}];
}
