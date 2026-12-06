// Verify the OpenWave row replays of the player: every replay runs on its shipped camera, every stage names owners
// that the camera holds and states its readings without a gap, and the readings that carry each row are pinned.
// Five altered kernels must change the readings that depend on them, which shows that the replays read the kernel.
import assert from 'node:assert/strict';
const GREEN=2;
import {readFileSync} from 'node:fs';
import {openWaveReplays} from '../docs/LSS/openwave-replays.js';
import {experiments,runExperiment} from '../docs/LSS/player-experiments.js';
import {decodeCamera} from '../docs/LSS/player-camera.js';

const docs=new URL('../docs/LSS/',import.meta.url);
const kernel=(await WebAssembly.instantiate(readFileSync(new URL('engine/lss.wasm',docs)))).instance.exports;
const cameras={};
const camera=cut=>cameras[cut]??=decodeCamera(JSON.parse(readFileSync(new URL('data/player-electric/'+cut+'.json',docs))));
const run=async(e,k=kernel)=>(await e.load())(k,{camera:camera(e.cut)});

// Every row of the OpenWave register has exactly one replay in the player, listed in row order.
const rows=experiments.filter(e=>e.row!=null);
assert.deepEqual(rows.map(e=>e.row),Array.from({length:31},(_,i)=>i+1));
assert.ok(rows.every(e=>e.group==='OpenWave rows'&&e.id==='row-'+e.row&&e.title.startsWith('Row '+e.row+' · ')));
assert.equal(openWaveReplays.length,29);

const readings=new Map();
for(const e of openWaveReplays){
  const stages=await run(e),held=new Set(camera(e.cut).cells.map(c=>c.offset));
  assert.ok(stages.length>=3,e.id+' has too few stages');
  for(const s of stages){
    assert.ok(s.title&&s.description&&s.rows.length,e.id+' has an incomplete stage');
    assert.ok(s.activeOffsets.length&&s.activeOffsets.every(a=>held.has(a)),e.id+' lights an owner outside its camera: '+s.title);
    for(const [label,value] of s.rows){
      assert.equal(typeof value,'string',e.id+' '+label);
      // No gap, and a negative number carries the typographic minus.
      assert.ok(!/undefined|NaN|Infinity|null|(^|[\s(·/,])-\d/.test(label+' '+value),e.id+' '+label+': '+value);
      readings.set(e.row+' · '+s.title+' · '+label,value);
    }
    assert.ok(!/(^|[\s(])-\d/.test(s.description),e.id+' writes a hyphen for a minus: '+s.title);
  }
  // The player runs the same replay with the camera it loaded.
  assert.deepEqual(await runExperiment(e,kernel,{camera:camera(e.cut)}),stages);
}

const pins=[
  [1,'Read both cuts after the birth','Donor / target cuts 0 e / −1 e','probability 1/2'],
  [1,'Read both cuts after the birth','Donor / target cuts −1 e / 0 e','probability 1/2'],
  [1,'Read both cuts after the birth','Branches with a fractional cut reading','0 of 4'],
  [1,'Control: deposit half the current','Donor / target cuts','−1/2 e / −1/2 e'],
  [2,'Read the later contacts at each home','Quiet, one load, zero flux','408 of 408'],
  [2,'Weigh the field of the same single','Field budget, rim at 6 gateways','0.405'],
  [2,'Weigh the field of the same single','Field budget, rim at 12 gateways','0.586'],
  [3,'Read the receiver at each face step','Neutral birth, steps 0 to 13','0 at every step'],
  [3,'Measure the beat from the readings','cos θ','2/3'],
  [3,'Change the declared face step','cos θ','11/12'],
  [4,'Release the single beside every stock','Ordinary repairs that keep the single at home','7 of 7'],
  [4,'Release the single beside every stock','After the booked exchange, donor / target cuts','0 e / −1 e'],
  [5,'Read the magnetic signal','Steps 1 to 6','1.000 · 1.333 · 0.778 · −0.296 · −1.173 · −1.267'],
  [5,'Add it up over a long wait','Largest running sum over 10,000 face steps','3.143'],
  [5,'Control: a charge in its settled field','Magnetic readings over 48 face steps','0 at every step'],
  [6,'Turn the reading axis','Electric link left unread','50% / 50% / 100%'],
  [6,'Exchange the two partners','Overlap of the swapped pair with the original','−1'],
  [7,'Compare the swapped and the held arm','Bright probability','1'],
  [7,'Control: plant a sign','Bright probability','0'],
  [7,'Swap around the face','Bright probability','1/2'],
  [8,'Let the two defects meet','Both cuts clear','probability 1/2'],
  [8,'Read a receiver six gateways away','Clearing outcome, first nonzero reading','Face step 2'],
  [8,'Read a receiver six gateways away','Clearing outcome, largest reading','0.1335 thirds of e'],
  [8,'Read a receiver six gateways away','Persisting outcome','0 at every step'],
  [8,'Weigh what leaves','Field budget that face steps move','0.1556'],
  [8,'Weigh what leaves','Field budget of the rim charge','0.0076'],
  [10,'Carry the neutral away','Seam changes along the route','0 at every step'],
  [10,'Carry the neutral away','Probability of the starting label','1 at every distance'],
  [10,'Count the neutral labels','Occupied neutral levels in the alphabet','1 (upper weak single)'],
  [11,'Read the charged product of each birth','Births whose charged home’s settled charge reads −e','419 of 419'],
  [2,'Find the charged single of each birth','Partners whose settled charge reads 0','419 of 419'],
  [12,'Read three colour charges','Cut around one colour','1/3 e'],
  [12,'Carry one colour two gateways','Cut around the two left behind','2/3 e'],
  [12,'Control: change the colour','Seam readings of the red and the green arm','Identical on all 7 seams'],
  [12,'Let the field spread','Seams changed from the preparation, after the carry / six face steps later','2 / 6'],
  [13,'Weigh the group electrically','Together minus apart','0.0885'],
  [13,'Compare an all-red group','Seams that differ between the two groups','0'],
  [14,'Read the charge profile of the neutral group','Centre cut, −e single at the centre','−1.000000 e'],
  [15,'Add a common energy per stock','Charged minus neutral, ε = 1','−0.8971'],
  [16,'Cancel the common offset','Pair minus parts, ε = 5','−0.0969'],
  [17,'Build groups of one to four tags','Group of 4, field budget above separate tags','0.4264'],
  [18,'Run every native comparison','Comparisons that change the levels present','2'],
  [18,'Run every native comparison','Terms that change a colour level','0'],
  [19,'Read the pair jointly','Opposite on X / Y / Z, scrambled','50% / 50% / 100%'],
  [19,'Read each member alone','Donor upper · lower, formed / scrambled','1/2 · 1/2 / 1/2 · 1/2'],
  [20,'Two paths, one voltage','Route 1 · route 2, thirds of e','−2.564531 · −2.564531'],
  [20,'Test two distance laws','Largest miss on shells 1, 3 and 4, log r · 1/r','1.2% · 23.4%'],
  [20,'Two paths, one voltage','Control: circulating field, route 1 · route 2','−2.897864 · 0.102136'],
  [21,'Time the sharp front','Shell 12','face step 3'],
  [21,'Time the sharp front','Widest face','28 seams · 11 hexagons'],
  [21,'Launch a pulse','Face step at which the rim first reads the pulse','5'],
  [21,'Weigh the front','Shell 12, at the front · at step 4','8.2 × 10⁻³ · 1.7 × 10⁻²'],
  [22,'Separate the trail from the settled field','Excess after 1 gateway','0.0181'],
  [22,'Separate the trail from the settled field','Excess after 6 gateways','0.2541'],
  [22,'Let the trail move','Budget on the crossed seams, after the pull · 24 face steps later','0.2383 · 0.0384'],
  [23,'Control: add a charge at 7 gateways','Cut of radius 8','0.000000 e'],
  [23,'Let the field move','Cut of radius 12 after 12 steps','−1.000000 e'],
  [23,'Let the field move','Seams whose reading changed','251 of 344'],
  [24,'Check every kernel branch','Branches with one −e and one neutral','4 of 4'],
  [24,'Count the products of each birth','Settled charges of the two homes, −e and 0','419 of 419'],
  [25,'Compare the readings','Collar values, left · right','2 · −2'],
  [25,'Count the archived births','−e on the double’s side','223 of 419'],
  [26,'Read ranges from first receipts','Owners reached','317 of 320'],
  [27,'Control: insert a delay','Station 69, before · after','3 · 5'],
  [28,'Reach the edge of the catalogue','Last version with a new origin','24'],
  [28,'Read the Level 202 capacity','Λ on the horizon identification','1.07 × 10⁻⁵² m⁻²'],
  [29,'Check that it is transverse','Largest cut reading over 18 steps','0.000000000 thirds of e'],
  [29,'Receive it at three distances','Shell 9','first reading at step 3 · 3.3 × 10⁻² at step 4'],
  [31,'Read the lines of a small patch','cos θ','0.7778 · 0.6111 · 0.6111'],
];
for(const [row,stage,label,value] of pins)assert.equal(readings.get(row+' · '+stage+' · '+label),value,'row '+row+' · '+label);

// A kernel whose birth loses its relative sign: the joint reader of rows 4, 6 and 19 no longer finds opposite signs.
const signless={...kernel,electric_term_value:(...a)=>{const x=kernel.electric_term_value(...a);return a[4]===2?Math.abs(x):x;}};
const joint=async row=>(await run(openWaveReplays.find(e=>e.row===row),signless)).flatMap(s=>s.rows).find(([l])=>/joint reader|, formed$/.test(l))[1];
for(const row of [4,6,19])assert.notEqual(await joint(row),'100% / 100% / 100%','row '+row+' misses a lost sign');
const reading=async(row,k,label)=>(await run(openWaveReplays.find(e=>e.row===row),k)).flatMap(s=>s.rows).find(([l])=>l===label)?.[1];
// A kernel whose exchange moves no flux: the booked swap around the face of row 7 leaves no circulation.
const alter=(change)=>({...kernel,electric_term_value:(...a)=>change(a,kernel.electric_term_value(...a))});
const fluxless=alter((a,x)=>a[0]===1&&a[4]===5?0:x);
assert.notEqual(await reading(7,fluxless,'Circulation left on the face'),'6 e');
// A kernel whose exchange carries the amplitude −1: the swapped arm of row 7 goes dark.
const negated=alter((a,x)=>a[0]===1&&a[4]===2?-x:x);
assert.equal(await reading(7,negated,'Overlap of the two arms'),'−1');
// A kernel whose exchange carries the amplitude 1/2: the neutral of row 10 no longer arrives with certainty.
const halved=alter((a,x)=>a[0]===1&&a[4]===2?x/2:x);
assert.notEqual(await reading(10,halved,'Probability of the starting label'),'1 at every distance');
// A kernel whose exchange of a green single writes twice the flux: rows 12, 13 and 22 tell the colours apart.
const coloured=alter((a,x)=>a[0]===1&&a[4]===5&&(a[1]===GREEN||a[2]===GREEN)?2*x:x);
assert.notEqual(await reading(12,coloured,'Seam readings of the red and the green arm'),'Identical on all 7 seams');
assert.notEqual(await reading(13,coloured,'Seams that differ between the two groups'),'0');
assert.notEqual(await reading(22,coloured,'Seam write of one hop, red · green · blue'),'−1 · −1 · −1 thirds of e');
console.log('Verified '+openWaveReplays.length+' OpenWave replays on their cameras, '+readings.size+' readings without a gap, '+pins.length+' pinned readings and five altered kernels.');
