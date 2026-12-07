import volume from './data/observer-volume.json' with {type:'json'};
import {causalSet,enrolledWiring,orderStatistics,scopeEvents} from './causal-set.js';

// Both speeds come from the registered finite moving-frame comparison:
// v = ±32/257, gamma = 257/255. Keep integer numerators throughout.
const denominator = 255n;
function transform([t,x,y,z], direction, reverseTime=false) {
  const a = 257n, b = direction*32n;
  const time = a*t-b*x;
  return [reverseTime ? -time : time,a*x-b*t,denominator*y,denominator*z];
}
function separation(a,b) {
  const [t,x,y,z] = b.map((v,i)=>v-a[i]);
  return t*t-x*x-y*y-z*z;
}

export function causalBoost(camera) {
  if (camera.run!=='level202-r3000' || camera.release!=='20261203-electric-seams-v1') {
    throw Error('The causal boost requires the Level 202 recorded camera.');
  }
  const witness = volume.metric_witness;
  const set = causalSet(enrolledWiring(camera),witness.observer_offset,{tip:witness.tip_version});
  const members = scopeEvents(set);
  const closed = orderStatistics(set,members,{keep:true,spectrum:false});
  const saved = new Map(witness.events.map(e=>[e.owner_offset+'/'+e.version,e.flat]));
  const keys = Array.from(members,i=>set.offsetOf(i)+'/'+set.version[i]);
  if (saved.size!==keys.length || keys.some(k=>!saved.has(k))) throw Error('The interval and saved chart identify different events.');
  const at = keys.map(k=>saved.get(k).map(BigInt));
  const a = keys.indexOf('1597151113/3'), b = keys.indexOf('1597151106/3');
  if (a<0 || b<0 || closed.related(a,b) || separation(at[a],at[b])>=0n) {
    throw Error('The held events are no longer a spacelike pair.');
  }

  function test(direction,reverseTime=false) {
    const moved = at.map(point=>transform(point,direction,reverseTime));
    let ordered=0, incomparable=0, reversed=0;
    for (let i=0;i<at.length;i++) for (let j=i+1;j<at.length;j++) {
      const original = separation(at[i],at[j]);
      if (separation(moved[i],moved[j])!==denominator**2n*original) throw Error('The transformation changed a spacetime interval.');
      if (closed.related(i,j)) {
        if (set.version[members[i]]>=set.version[members[j]] || at[i][0]>=at[j][0] || original<=0n) {
          throw Error('The saved chart disagrees with a directed journal dependency.');
        }
        ordered++;
        if (moved[j][0]<=moved[i][0]) reversed++;
      } else {
        if (original>=0n) throw Error('An incomparable event pair lost its spacelike separation.');
        incomparable++;
      }
    }
    return {ordered,incomparable,reversed,held:moved[b][0]-moved[a][0]};
  }
  const positive=test(1n), negative=test(-1n), flipped=test(1n,true);
  if (positive.reversed || negative.reversed || positive.held>=0n || negative.held!==-positive.held ||
      flipped.reversed!==positive.ordered) throw Error('The time-orientation control failed.');
  const pairResult = value=>String(value).replace('-','−')+'/'+denominator;
  return {
    title:'Compare two frames on the same causal interval',
    activeOffsets:[witness.observer_offset,1597151113,1597151106],
    description:'Rebuild which records depend on which in observer 0’s four-version interval. View the same events in two flat charts moving in opposite directions. Both keep every cause before its effect. For the version-three records of owners 1597151113 and 1597151106, the charts give opposite orderings. These are chart times; no moving clock was sampled at those events.',
    rows:[
      ['Events / distinct pairs',at.length+' / '+(positive.ordered+positive.incomparable)],
      ['Causally ordered / incomparable',positive.ordered+' / '+positive.incomparable],
      ['Chart velocities in units of light speed','+32/257 / −32/257'],
      ['Time difference for the held pair, positive / negative boost',pairResult(positive.held)+' / '+pairResult(negative.held)+' chart units'],
      ['Causal reversals, positive / negative boost',positive.reversed+' / '+negative.reversed],
      ['Causal reversals when the future direction is flipped',String(flipped.reversed)],
    ],
  };
}
