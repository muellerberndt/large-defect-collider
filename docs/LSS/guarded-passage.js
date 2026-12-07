import {materialTerms, ElectricField, rational, showFraction} from './electric-field.js';

// First accepted hits at successive inspections in the Level 202 calculation.
// Reader B is 1597173359. Its adjacent guard is 1597173357. The vacancy moves
// in upper singles; the guard initially also holds a vacancy. The source JSON
// contains both tag choices, both guards, both launch settings, and no-hits.
// RER: reciprocal_seam/openwave/row_26/mass_gravity/release/native-passage.json
const firstHits = {
  blankBare: [.002804078909,.002796878878,.002789521820,.002781991664,.002774320263,.002766563049],
  launchedGuarded: [.000318522755,.001224222998,.002306567026,.002734198573,.002190567283,.001080673573],
  everySecond: [.000510606336,.002278825612,.001352613453],
};
const ring = [1597173359,1597173356,1597173345,1597173347,1597173346,1597173358];
const wing = [1597173353,1597173355,1597173354,1597173357,1597173359,1597173358];
const sides = f => f.map((u,j)=>[u,f[(j+1)%f.length]]);
const percent = values => (100*values.reduce((a,b)=>a+b,0)).toFixed(4)+'%';

function tagSector(kernel, launched) {
  const initial = [4,4,launched?0:4,4,4,4,0];
  const seen = new Set([initial.join(',')]), queue = [initial];
  const links = [...sides([0,1,2,3,4,5]),[0,6]];
  let accepted = 0;
  for (let pos = 0; pos < queue.length; pos++) {
    const state = queue[pos];
    if (state[0]===0 && state[6]===0) accepted++;
    for (const [a,b] of links) {
      const [term] = materialTerms(kernel,'exchange',state[a],state[b]);
      if(term.changeThirds!==0 || term.amplitudeHalves!==2) throw Error('Neutral exchange changed.');
      const next = [...state]; next[a]=term.left; next[b]=term.right;
      const key = next.join(',');
      if (!seen.has(key)) {seen.add(key); queue.push(next);}
    }
  }
  return accepted;
}

function fieldReturn() {
  const edges = new Map();
  for (const pair of [...sides(ring),...sides(wing)]) {
    const sorted = [...pair].sort((a,b)=>a-b);
    edges.set(sorted.join(','),sorted);
  }
  // Difference from an unmarked copy immediately after B's commissioned
  // reverse winding. Neutral flight itself writes zero electric current.
  const field = new ElectricField([...edges.values()],[ring,wing]);
  for (const [u,v] of sides(wing)) field.write(u,v,rational(3));
  const tap = [1597173345,1597173347];
  const initial = showFraction(field.read(...tap));
  field.step();
  return [initial,showFraction(field.read(...tap))];
}

export function guardedPassage(kernel) {
  const blank = tagSector(kernel,false), launched = tagSector(kernel,true);
  const [before, after] = fieldReturn();
  if(blank!==0 || launched!==1 || before!=='0' || after!=='1/3') throw Error('Different guarded transfer or field response.');
  const [quarter,threeQuarters] = [0.030272907131,0.028062854541];
  return {title:'Date a released tag with two observers',offCut:true,activeOffsets:[],
    description:'On the Level 202 guide an adjacent guard can supply the same neutral stock as a released probe. The receiver and guard read their stocks together. The kernel enumerates the allowed exchanges; the displayed first-hit probabilities sum the deposited native flight calculation through six local field-hand landmarks. The field return is an active acknowledgment.',
    rows:[
      ['No launch, receiver alone signals',percent(firstHits.blankBare)],
      ['No launch / launched, distinct two-owner acceptance records',blank+' / '+launched],
      ['Launched, inspect every landmark / every second landmark',percent(firstHits.launchedGuarded)+' / '+percent(firstHits.everySecond)],
      ['Fresh release, inward current from the two local phase readings',((quarter-threeQuarters)/2).toFixed(9)+' probability / material exposure'],
      ['Reply contrast at A before / after one field update',before+' / '+after+' electric thirds'],
      ['Speed of a freely passing probe relative to local light','Open'],
    ]};
}
