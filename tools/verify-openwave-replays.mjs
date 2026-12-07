// Verify the OpenWave row replays of the player: every replay runs on its shipped camera, every stage names owners
// that the camera holds and states its readings without a gap, and the readings that carry each row are pinned.
// Altered kernels, a different aperture and a different observer test the report against discriminating controls.
import assert from 'node:assert/strict';
const GREEN=2;
import {readFileSync} from 'node:fs';
import {openWaveReplays,FACE,patchChart,PatchField} from '../docs/LSS/openwave-replays.js';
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
    assert.ok(s.offCut?s.activeOffsets.length===0:s.activeOffsets.length&&s.activeOffsets.every(a=>held.has(a)),e.id+' lights an owner outside its camera: '+s.title);
    for(const [label,value] of s.rows){
      assert.equal(typeof value,'string',e.id+' '+label);
      // Reject missing values. A label may name a null ray. Use a typographic minus.
      assert.ok(!/undefined|NaN|Infinity|(^|[\s(·/,])-\d/.test(label+' '+value)&&!/\bnull\b/.test(value),e.id+' '+label+': '+value);
      readings.set(e.row+' · '+s.title+' · '+label,value);
    }
    assert.ok(!/(^|[\s(])-\d/.test(s.description),e.id+' writes a hyphen for a minus: '+s.title);
  }
  // The player runs the same replay with the camera it loaded.
  assert.deepEqual(await runExperiment(e,kernel,{camera:camera(e.cut)}),stages);
}

const pins=[
  [28,'Count the edges between fivefold corners','Minimum primitive distance on the two complete surveys','2 / 4 edges'],
  [28,'Count the edges between fivefold corners','Matched nearest corner pairs on each sphere','30 / 30'],
  [28,'Count the edges between fivefold corners','Rows indistinguishable in the two local surveys','64 of 64'],
  [27,'Reverse a clocked signal circuit','Independent recovered pilot on the converting source','13 / 13 clock landmarks'],
  [27,'Reverse a clocked signal circuit','Ordinary return in the two directions','13 / 13 clock landmarks'],
  [27,'Reverse a clocked signal circuit','Converted return in the two directions','8 / 12 clock landmarks'],
  [27,'Reverse a clocked signal circuit','Vacancy average, keeping every launch','10.5 / 12.5 clock landmarks'],
  [27,'Reverse a clocked signal circuit','Extra stop at the same station','9 / 13 clock landmarks'],
  [26,'Weigh a circulating source before reading its energy flow','Held energy flow, first / second wave','2.379 to 2.384 / 2.524 to 2.528'],
  [26,'Weigh a circulating source before reading its energy flow','Enrolled crossings around the six-owner source','5 / 8 / 11'],
  [26,'Weigh a circulating source before reading its energy flow','Charged control stopped at first boundary','−1 / 0 / 0'],
  [28,'Switch the mouths and compare two-way frequencies','First round trips, short / long (appointments)','2 / 6'],
  [28,'Switch the mouths and compare two-way frequencies','Long/short reciprocal spectral quotient','0.98822 to 1.01125'],
  [28,'Recover new repair records while old signals keep ringing','Writer pairs recovered, centre / beacon','8 / 8'],
  [28,'Recover new repair records while old signals keep ringing','Agreed bits in this growing record','16'],
  [28,'Check the fixed screen level against other distance measurements','Admitted levels, lens / local network','202 / none'],
  [28,'Check the fixed screen level against other distance measurements','Local network and supernova interval','56.70 to 63.30'],
  [26,'Track one material energy unit through a shared contact','Cost of switching the contact, forecast / independent reading','0.02340 / 0.02345'],
  [28,'Calibrate the vacuum rate with three galaxy clocks','Forecast using the Level 202 rate','77.70 / 91.17 / 106.12'],
  [28,'Calibrate the vacuum rate with three galaxy clocks','Vacuum rate inferred from the clock mean','63.55 km/s/Mpc'],
  [27,'Time a signal that scatters at the source','Far first mark, ordinary / converted','4 / 3 updates'],
  [27,'Time a signal that scatters at the source','Chance of early receipt, reference / vacancy','0 / 1/2'],
  [27,'Time a signal that scatters at the source','Far clock, converted / ordinary','3.013 / 4.010 local pulse units'],
  [27,'Time a signal that scatters at the source','First port energy supports, ordinary / converted','110 / 101'],
  [27,'Time a signal that scatters at the source','Withheld launch / one-update conversion hold','dark / 4 updates'],
  [28,'Test acceleration with galaxy angles and redshifts','Paired redshifts','6'],
  [28,'Test acceleration with galaxy angles and redshifts','Measured ratio / lower bound for no acceleration','1.22301 / 1.27565'],
  [28,'Test acceleration with galaxy angles and redshifts','Departure before accounting for six comparisons','2.672 standard errors'],
  [27,'Test two radar arms on one weighed source','Sender clock, near / held local return','4 / 4 phase landmarks'],
  [27,'Test two radar arms on one weighed source','Sender clock, near / held closed winding','3 / 3 phase landmarks'],
  [27,'Test two radar arms on one weighed source','Held local reply after an extra wait','5 phase landmarks'],
  [27,'Test two radar arms on one weighed source','Held / near proper range predicted on the stationary fluid family','0.863891 to 0.863898'],
  [27,'Test two radar arms on one weighed source','Distinct first-vector dimensions, intact / added face','1 / 2'],
  [26,'Track one material energy unit through a shared contact','Guide energy, shared contact excluded','0.0026 to 0.0039'],
  [26,'Track one material energy unit through a shared contact','Guide energy, shared contact included','0.0254 to 0.0278'],
  [26,'Track one material energy unit through a shared contact','Level 2 guide, with the whole contact','−0.0127 to −0.0093'],
  [28,'Read two independent windings without a launch clock','Words at a known first appointment / robust words at unknown age','9 / 4'],
  [28,'Read two independent windings without a launch clock','One free launch at fixed precision, Level 202 budget','fewer than 706 bits'],
  [28,'Read two independent windings without a launch clock','Outer writer’s first two readings / central port orientations affected','3 → 1 / 0'],
  [26,'Separate electric and common forces on observer 0’s guide','Source work / field change on the central guide','−1/2 / −1/9'],
  [26,'Separate electric and common forces on observer 0’s guide','Common contribution after cancelling charge','−0.00777 to 0.00740 guide units'],
  [26,'Separate electric and common forces on observer 0’s guide','Forecast for the held neutral arrival','3.8907% to 3.9974%'],
  [26,'Separate electric and common forces on observer 0’s guide','Measured held neutral arrival','3.9382% to 3.9569%'],
  [28,'Time two reflections on the beacon’s own hand','Raw local stamps / pairwise elapsed comparisons','21 / 21'],
  [28,'Time two reflections on the beacon’s own hand','Excluded rates from first and last, Level 13 / Level 202','0.05808 / 0.05847'],
  [28,'Time two reflections on the beacon’s own hand','Tightest earlier-calibrated Level 202 test','echoes 2 and 3 · rates ≥ 0.19705'],
  [28,'Send two marks to a free comparison clock','Native clock intervals / earliest light pairs','32 / 2'],
  [28,'Send two marks to a free comparison clock','Receiver intervals in milliradians, flat / H / 2H','8000 / 8062–8063 / 8125–8126'],
  [26,'Read a moving charge beside the weighed source','Private electric step for inner charge / no charge','1/9 / 0'],
  [26,'Read a moving charge beside the weighed source','Clock forecast at reversed windings','13.265% / 12.053%'],
  [26,'Read a moving charge beside the weighed source','Recorded electric hits, lower source level','13.255% / 12.057%'],
  [26,'Read a moving charge beside the weighed source','Recorded electric hits, higher source level','13.260% / 12.041%'],
  [26,'Read a moving charge beside the weighed source','Inward current at identical endpoint records','−0.06614 / 0.06636'],
  [27,'Follow two marked fronts to one receiver','Private first responses, both source settings','1/9 / −1/9'],
  [27,'Follow two marked fronts to one receiver','First read of each mark','local appointments 1 / 8'],
  [27,'Follow two marked fronts to one receiver','First mark, lower / higher threshold','1 / 2'],
  [27,'Follow two marked fronts to one receiver','With the common face withheld','no marked response through appointment 9'],
  [27,'Follow two marked fronts to one receiver','Received / sent interval from the local phase counts','0.994619 to 1.004342'],
  [27,'Assign both marked receptions to first light','First null / timelike / spacelike pairs','2 / 10129 / 61500'],
  [27,'Assign both marked receptions to first light','Predicted outer clock gain, mass length ½','515.06 to 515.98 parts per million'],
  [27,'Assign both marked receptions to first light','Predicted outer clock gain, mass length 1','1000.04 to 1003.59 parts per million'],
  [28,'Forecast the seventh return without a comoving assumption','Seventh forecast from central readings, Level 13 / Level 202','1.499838 / 1.495719'],
  [28,'Forecast the seventh return without a comoving assumption','Seventh duration recorded, Level 13 / Level 202','1.447754 / 1.448378'],
  [28,'Forecast the seventh return without a comoving assumption','Rates excluded from these thresholds upwards at 99%','0.00805 / 0.00865'],
  [21,'Test three vacuum metrics on the same histories','Ordered / incomparable pairs preserved inside all three domains','10131 / 61500'],
  [21,'Test three vacuum metrics on the same histories','Extra timelike pairs guaranteed when exterior routes open','at least 29465'],
  [21,'Test three vacuum metrics on the same histories','Inner / outer pulse spacing, mass lengths 0, ½ and 1','1 · 16891/16899 · 4221/4225'],
  [21,'Test three vacuum metrics on the same histories','Released body, mass lengths 0, ½ and 1','stays at outer site · 0.0308 c at inner site · 0.0435 c at inner site'],
  [21,'Fit one smooth geometry to four complete pasts','Events in the four pasts','271 / 289 / 239 / 307'],
  [21,'Fit one smooth geometry to four complete pasts','Events in the union / in all four','379 / 185'],
  [21,'Fit one smooth geometry to four complete pasts','Ordered / incomparable pairs','10131 / 61500'],
  [21,'Fit one smooth geometry to four complete pasts','Direct report links / pairs spanning separate views','976 / 5125'],
  [21,'Fit one smooth geometry to four complete pasts','Extra causal pairs if every consultation counts, on the same events','33'],
  [26,'Predict the held source clock from two others','Held clock offset per unit first-receiver offset','−0.91879519'],
  [26,'Predict the held source clock from two others','Predicted held offsets for the two fluids','−80.224 / −120.336 parts per billion'],
  [26,'Predict the held source clock from two others','Separation of the predictions','40.112 parts per billion'],
  [26,'Predict the held source clock from two others','Reference compatibility / four altered gain settings rejected','1 of 1 / 4 of 4'],
  [21,'Compare two frames on the same causal interval','Events / distinct pairs','19 / 171'],
  [21,'Compare two frames on the same causal interval','Causally ordered / incomparable','81 / 90'],
  [21,'Compare two frames on the same causal interval','Chart velocities in units of light speed','+32/257 / −32/257'],
  [21,'Compare two frames on the same causal interval','Time difference for the held pair, positive / negative boost','−3616/255 / 3616/255 chart units'],
  [21,'Compare two frames on the same causal interval','Causal reversals, positive / negative boost','0 / 0'],
  [21,'Compare two frames on the same causal interval','Causal reversals when the future direction is flipped','81'],
  [26,'Reverse two source contacts at equal clock readings','Predicted parity × location, left first / right first','0.47709 / −0.47709'],
  [26,'Reverse two source contacts at equal clock readings','Recorded parity × location, left first / right first','0.48010 / −0.47714'],
  [26,'Reverse two source contacts at equal clock readings','Terminal left-vacancy probability without the parity tag','1/2 in both orders'],
  [26,'Reverse two source contacts at equal clock readings','Material-clock radar ratio, left first / right first','0.9794 to 1.0215'],
  [26,'Reverse two source contacts at equal clock readings','Corrected electric range, both sending directions','1 / 1 landmark units'],
  [26,'Release a separate matter probe','Later mark on observer 94’s reference clock','0.50008'],
  [26,'Release a separate matter probe','Arrival forecast, lower / higher source','0.757% / 0.520%'],
  [26,'Release a separate matter probe','Recorded arrivals, lower / higher','0.756% / 0.520%'],
  [26,'Release a separate matter probe','Source contrast with the load contact withdrawn','0 at every mark'],
  [28,'Acknowledge more signs at the same radar range','Corrected range throughout the shared records','1 landmark unit'],
  [28,'Acknowledge more signs at the same radar range','Possible shared words after 0, 1, 2, 3, 4 marks','1 → 2 → 4 → 8 → 16'],
  [28,'Compare shared origins with seven clocked echoes','Possible first / confirmed last origins, Level 13 / Level 202','≤ 97 → ≥ 2181 / ≤ 110 → ≥ 3255'],
  [28,'Compare shared origins with seven clocked echoes','Shared origins with the cited beacon snapshot','82 → 4295 / 89 → 5119'],
  [28,'Compare shared origins with seven clocked echoes','Scale from the shared counts at fixed density','3.741535 / 3.860098'],
  [28,'Compare shared origins with seven clocked echoes','Lower bounds using the central record alone','≥ 2.82246 / ≥ 3.09304'],
  [28,'Compare shared origins with seven clocked echoes','99% scale upper bound on the clock branch','≤ 1.011705 / ≤ 1.011943'],
  [28,'Compare the same messages on three clocked controls','Third echo, freely comoving / held','1.285714 / 1.142857'],
  [28,'Compare the same messages on three clocked controls','Flat receding reflector, third echo forecast','1.260000'],
  [26,'Range the stationary dimer in both directions','Immediate return, two senders','2 / 2 phase increments'],
  [26,'Range the stationary dimer in both directions','One-landmark wait, raw / corrected range','1.5 / 1'],
  [26,'Range the stationary dimer in both directions','Right contact withdrawn electrically, outward / return','2/9 / no private return'],
  [26,'Range the stationary dimer in both directions','Shared signal face withdrawn','No return in 8 landmarks'],
  [26,'Range the stationary dimer in both directions','Acknowledged signs on one history','+ → +− → +−−+'],
  [26,'Range the stationary dimer in both directions','Possible shared words after 0, 1, 2, 3, 4 marks','1 → 2 → 4 → 8 → 16'],
  [26,'Range the stationary dimer in both directions','Corrected range throughout the shared records','1 landmark unit'],
  [26,'Measure the exchange frequency against a separate clock','Frequency, intact / both contacts removed','0.97 to 1.03 / 0.97 to 1.03'],
  [26,'Measure the exchange frequency against a separate clock','Frequency, left contact removed','7.96 to 8.16'],
  [26,'Measure the exchange frequency against a separate clock','Exchange strength, left contact removed','0.94 to 1.07'],
  [26,'Measure the exchange frequency against a separate clock','Left–right energy imbalance, left / right contact removed','−8.20 to −7.80 / 7.80 to 8.19'],
  [19,'Read the modular charge of two guards','Accepted openings','132'],
  [19,'Read the modular charge of two guards','Joint modular change','0.01050223 nats'],
  [19,'Read the modular charge of two guards','Joined contact energy change','0.25757576 exchange units'],
  [19,'Read the modular charge of two guards','Separated / returned contact contrast','0 / 0'],
  [19,'Compare the population needed at two galaxy radii','Required outer / inner excess mass','2.076'],
  [26,'Read a reservoir from two gateways away','Two vacant sites at reference phase ¼, nearby / other source','0.000027499851 / 0'],
  [27,'Date a released tag with two observers','Fresh release, inward current from the two local phase readings','0.001105026 probability / material exposure'],
  [26,'Read a reservoir from two gateways away','Matched localized-hand reading','0.015577836'],
  [26,'Read a reservoir from two gateways away','Second reading, first minus second preparation','−2.697959 × 10⁻⁶'],
  [26,'Read a reservoir from two gateways away','Cubic coefficient of the difference','−0.708333333'],
  [26,'Read a reservoir from two gateways away','Reflect the two arms / disconnect the hand','0 / 0'],
  [27,'Date a released tag with two observers','No launch, receiver alone signals','1.6713%'],
  [27,'Date a released tag with two observers','Launched, inspect every landmark / every second landmark','0.9855% / 0.4142%'],
  [26,'Weigh a stationary pair','Live station / other exchange settings held','82–94 / 24'],
  [26,'Weigh a stationary pair','Odd readings, blank / guard','50% / 0%'],
  [26,'Weigh a stationary pair','Material change, even / odd blank','0 / −1 units'],
  [26,'Weigh a stationary pair','Ideal store gain / combined energy change','+0.5 / 0 units'],
  [26,'Weigh two balanced mixtures with a ray','Arrangement 1','0.500000 / 0.000000 / 0.000000'],
  [26,'Weigh two balanced mixtures with a ray','Arrangement 2','0.750000 / 0.000152 / 0.000333'],
  [26,'Predict a fourth clock reading','Cross ratio of four squared periods','−32.000'],
  [26,'Predict a fourth clock reading','Fourth squared period, forecast / measured','1.102740 / 1.102740'],
  [26,'Predict a fourth clock reading','Fourth squared period, reversed source','1.097285'],
  [27,'Predict a fall from two clocks','Ordinary source','0.2085 / 0.2085 / 0.1823'],
  [27,'Predict a fall from two clocks','Held source','0.2785 / 0.2785 / 0.2451'],
  [26,'Weigh the same guard with three reservoirs','Reservoir 237 / 319 / 94, total work','16.5 / 8 / −0.5'],
  [26,'Weigh the same guard with three reservoirs','Second book in a zero-mean mixture','5.882%'],
  [26,'Weigh the same guard with three reservoirs','Mean work of that mixture','0'],
  [26,'Test the inverse-square shell theorem','Spherical prediction','2/7'],
  [26,'Test the inverse-square shell theorem','Secant ratio, radii 4 to 7 over 2 to 4','0.285714 / 0.285714'],
  [26,'Test the inverse-square shell theorem','Held source at radius 12, forecast / read','1.140118 / 1.140118'],
  [26,'Compare three transverse clock predictions','Comparable / incomparable pairs','81 / 90'],
  [26,'Compare three transverse clock predictions','Predicted received / emitted frequency','1.03226 / 1.00000 / 0.96970'],
  [19,'Weigh two neutral correlations','Held difference','0.026437'],
  [19,'Weigh two neutral correlations','Predicted by ordinary voltage','0.026437'],
  [26,'Weigh a source with two clocks','Blank / ordinary / held, mass length','0.00000 / 0.08333 / 0.14393'],
  [14,'Survey the bound neutral candidate','Load-preserving charge placements, negative · positive moment','14 · 14'],
  [23,'Read three colour sectors on the complete sphere','Recovered planted adjacent-gap ratio','0.5'],
  [14,'Survey the bound neutral candidate','Home shells, load centre (thirds of e)','1 · −1 · 0 · 0'],
  [14,'Survey the bound neutral candidate','Home shells, contact-energy centre (thirds of e)','0 · 2 · −3 · 1'],
  [14,'Survey the bound neutral candidate','Signed second moment at receiver, load · contact','−1/3 · −1/3 e × range²'],
  [16,'Compare mixed and like tagged pairs','Charged pair · mixed pair · neutral pair','815/144 · 931/144 · 133/18'],
  [16,'Compare mixed and like tagged pairs','Twice mixed minus both like pairs','−17/144'],
  [16,'Compare mixed and like tagged pairs','All-red mixed control','943/144'],
  [23,'Read three colour sectors on the complete sphere','Accepted collars, 7 · 12 · 19 owners','82 · 55 · 12'],
  [23,'Read three colour sectors on the complete sphere','Common-parameter test, one octet weight','Fail · Fail · Fail'],
  [23,'Read three colour sectors on the complete sphere','Same three colours, 7–12 · 7–19 owners','4 · 0'],
  [1,'Read both cuts after the birth','Donor / target cuts 0 e / −1 e','probability 1/2'],
  [1,'Read both cuts after the birth','Donor / target cuts −1 e / 0 e','probability 1/2'],
  [1,'Read both cuts after the birth','Branches with a fractional cut reading','0 of 4'],
  [1,'Control: deposit half the current','Donor / target cuts','−1/2 e / −1/2 e'],
  [2,'Read the later contacts at each home','Quiet, one load, zero flux','408 of 408'],
  [2,'Weigh the field of the same single','Field budget, rim at 6 gateways','0.405'],
  [2,'Weigh the field of the same single','Field budget, rim at 12 gateways','0.586'],
  [2,'Compare the same homes on a material meter','First · second · both, exchange units','25.5 · 25.5 · 51.0'],
  [2,'Compare the same homes on a material meter','Two adjacent tags, exchange units','34.0'],
  [2,'Weigh two recorded charge sites together','Recorded homes','1597173462 · 1597173426'],
  [2,'Weigh two recorded charge sites together','Together · sum of separate budgets','1.704717 · 1.408423'],
  [2,'Test the single-charge anchor','Joint electrical reading on the first calibration','1259.0 keV'],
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
  [7,'Compare opposite seams after an ordinary birth','Opposite sites have different enrolled surroundings','Yes'],
  [7,'Compare opposite seams after an ordinary birth','Nonuniform half-turn returns at resolution 10⁻⁹','0 of 7'],
  [7,'Compare opposite seams after an ordinary birth','Largest opposite mismatch, steps 0 through 6','3.000 · 2.667 · 2.222 · 1.947 · 1.984 · 2.264 · 2.569 thirds of e'],
  [7,'Check the directional reader','Smallest opposite mismatch, second charge distant','1.000 thirds of e'],
  [7,'Check the directional reader','Largest opposite mismatch, second charge opposite','0.000 thirds of e'],
  [7,'Check the directional reader','Smallest one-place mismatch, second charge opposite','2.000 thirds of e'],
  [8,'Let the two defects meet','Both cuts clear','probability 1/2'],
  [8,'Read a receiver six gateways away','Clearing outcome, first nonzero reading','Face step 2'],
  [8,'Read a receiver six gateways away','Clearing outcome, peak on this finite patch','0.1335 thirds of e'],
  [8,'Read a receiver six gateways away','Persisting outcome','0 at every step'],
  [8,'Weigh what leaves','Field budget that face steps move','0.1556'],
  [8,'Weigh what leaves','Field budget outside the moving component','0.0076'],
  [8,'Reverse the incoming circulation','Material contact loss, clearing · persisting','32.0 · 32.0 exchange units'],
  [8,'Reverse the incoming circulation','Clearing outcome, field change for the three inputs','−2/3 · 1/3 · 4/3 field units'],
  [8,'Reverse the incoming circulation','Persisting outcome, same inputs','0 · 0 · 0 field units'],
  [8,'Can a finite work store pay the difference?','Mean field change, negative · positive input','−7/3 · 8/3 field units'],
  [8,'Can a finite work store pay the difference?','Minimum required span of a single compensating store','5 field units'],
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
  [13,'Weigh the group electrically','Interaction budget, together · spread','0.2374 · 0.1425'],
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
  [20,'Test two distance laws','Largest miss on shells 6 to 13, log r · 1/r','718.9% · 1135.5%'],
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
  [25,'Compare the readings','Reflected joint sharp probabilities','Agree'],
  [26,'Read ranges from first receipts','Owners reached','317 of 320'],
  [27,'Control: insert a delay','Station 69, before · after','3 · 5'],
  [28,'Reach the edge of the catalogue','Last version with a new origin','24'],
  [28,'Apply the conditional Level 202 area theorem','Λ on the horizon identification','1.07 × 10⁻⁵² m⁻²'],
  [29,'Check that it is transverse','Same pulse with a −e source, cuts 2 · 5 · 8','−1.000000 · −1.000000 · −1.000000 e'],
  [29,'Receive it at three distances','Shell 9','first reading at step 3 · 3.3 × 10⁻² at step 4'],
  [31,'Place a charge beside its balance','Every paired pulse reading agrees within 10⁻¹² thirds of e','Yes'],
  [31,'Read the lines of a small patch','Distinct frequencies at the displayed precision','2'],
  [31,'Place a charge beside its balance','Largest pulse on bare seams','0.444444 thirds of e'],
  [31,'Read the lines of a small patch','cos θ','0.7778 · 0.6111 · 0.6111'],
];
for(const [row,stage,label,value] of pins)assert.equal(readings.get(row+' · '+stage+' · '+label),value,'row '+row+' · '+label);

// A kernel whose birth loses its relative sign: the joint reader of rows 4, 6 and 19 no longer finds opposite signs.
const signless={...kernel,electric_term_value:(...a)=>{const x=kernel.electric_term_value(...a);return a[4]===2?Math.abs(x):x;}};
const joint=async row=>(await run(openWaveReplays.find(e=>e.row===row),signless)).flatMap(s=>s.rows).find(([l])=>/joint reader|, formed$/.test(l))[1];
for(const row of [4,6,19])assert.notEqual(await joint(row),'100% / 100% / 100%','row '+row+' misses a lost sign');
const reading=async(row,k,label)=>{
  const result=(await run(openWaveReplays.find(e=>e.row===row),k)).flatMap(s=>s.rows).find(([l])=>l===label);
  assert.ok(result,'row '+row+' did not report '+label);
  return result[1];
};
// A kernel whose exchange moves no flux: the booked swap around the face of row 7 leaves no circulation.
const alter=(change)=>({...kernel,electric_term_value:(...a)=>change(a,kernel.electric_term_value(...a))});
const fluxless=alter((a,x)=>a[0]===1&&a[4]===5?0:x);
assert.equal(await reading(7,fluxless,'Circulation left on the face'),'0 e');
// A kernel whose exchange carries the amplitude −1: the swapped arm of row 7 goes dark.
const negated=alter((a,x)=>a[0]===1&&a[4]===2?-x:x);
assert.equal(await reading(7,negated,'Overlap of the two arms'),'−1');
// A kernel whose exchange carries the amplitude 1/2: the neutral of row 10 no longer arrives with certainty.
const halved=alter((a,x)=>a[0]===1&&a[4]===2?x/2:x);
assert.equal(await reading(10,halved,'Probability of the starting label'),'1/4 · 1/16 · 1/64 · 1/256 · 1/1024 · 1/4096');
const relabelled=alter((a,x)=>a[0]===1&&a[4]===1&&x===4?5:x);
assert.equal(await reading(10,relabelled,'Probability of the starting label'),'0 · 0 · 0 · 0 · 0 · 0');
const halvedStages=await run(openWaveReplays.find(e=>e.row===7),halved);
assert.equal(halvedStages[1].rows[1][1],'9/16');
assert.equal(halvedStages[2].rows[1][1],'1/16');
await assert.rejects(run(openWaveReplays.find(e=>e.row===22),fluxless),/trail disagrees/);
// A kernel whose exchange of a green single writes twice the flux: rows 12, 13 and 22 tell the colours apart.
const coloured=alter((a,x)=>a[0]===1&&a[4]===5&&(a[1]===GREEN||a[2]===GREEN)?2*x:x);
assert.notEqual(await reading(12,coloured,'Seam readings of the red and the green arm'),'Identical on all 7 seams');
assert.notEqual(await reading(13,coloured,'Seams that differ between the two groups'),'0');
assert.notEqual(await reading(22,coloured,'Seam write of one hop, red · green · blue'),'−1 · −1 · −1 thirds of e');
// Check the named observer against a separately seeded complete-sphere replay.
const sphereStudy=JSON.parse(readFileSync(new URL('data/causal/sphere-study.json',docs)));
const archive=sphereStudy.levels.find(s=>s.level===2).observer_0;
const counts=archive.new_reports_per_version;
let accumulated=0;
const even=counts.map(n=>accumulated+=n).filter((_,v)=>v%2===0);
assert.notEqual(camera('birth-level2').center,sphereStudy.observer);
assert.equal(readings.get('28 · Fill observer 0’s catalogue · Held at versions 0, 2, 4, …'),even.join(' · '));
assert.equal(readings.get('26 · What a 1/r² pull needs · Range shells, sizes 0 to 6'),counts.slice(0,7).join(' · '));
assert.equal(readings.get('28 · Reach the edge of the catalogue · Origins held'),archive.origins_in_its_component+' of 320 owners');

// Uniform faces miss the antisymmetric highest mode on this two-triangle chart.
// Its eigenvalues are 2 and 4, with the marginal step h=1 giving secular growth.
const triangles=new PatchField({seams:[[0,1],[1,2],[0,2],[0,3],[1,3]],faces:[
  {loop:[[0,1],[1,1],[2,-1]]},{loop:[[0,-1],[3,1],[4,-1]]}]});
triangles.step(0.9);
assert.throws(()=>triangles.step(1),/stability/);
assert.throws(()=>triangles.step(1.1),/stability/);

// Expand the aperture and repeat the same oriented launch. Inside shell 12
// every signed seam agrees through the reported front window. Step 5 is a
// positive control for contamination by the choice of aperture.
function launch(radius){
  const field=new PatchField(patchChart(camera('face'),FACE[4],radius));
  const f=field.chart.faces.findIndex(face=>face.hexagons.some(h=>FACE.every(u=>h.includes(u))));
  const reference=field.index.get([FACE[0],FACE[1]].sort((a,b)=>a-b).join('_'));
  field.B[f]=field.loops[f].find(([edge])=>edge===reference)[1];
  return field;
}
const inner=launch(20),outer=launch(24);
const shared=inner.chart.seams.filter(([a,b])=>Math.min(inner.chart.dist.get(a),inner.chart.dist.get(b))<=12);
for(let step=1;step<=5;step++){
  inner.step();outer.step();
  const difference=Math.max(...shared.map(([a,b])=>Math.abs(inner.read(a,b)-outer.read(a,b))));
  if(step<5)assert.ok(difference<1e-13);
  else assert.ok(difference>0.0006);
}

await assert.rejects(runExperiment(rows[27],kernel,{camera:camera('face')}),/registered birth-level2 camera/);
await assert.rejects(runExperiment(rows[2],kernel,{camera:camera('row9')}),/registered face camera/);

// Rows 9 and 30 include authenticated follow-up records from other cuts.
const base=new URL('data/',docs),fetchOriginal=globalThis.fetch;
try{
  globalThis.fetch=async url=>{
    assert.ok(url.href.startsWith(new URL('openwave-wave/',base).href));
    return new Response(readFileSync(url));
  };
  for(const row of [9,30]){
    const e=rows.find(x=>x.row===row),c=camera(e.cut),held=new Set(c.cells.map(x=>x.offset));
    const stages=await runExperiment(e,kernel,{camera:c,base});
    assert.ok(stages.some(s=>s.offCut));
    for(const s of stages){
      assert.ok(s.title&&s.description&&s.rows?.length);
      assert.ok(s.offCut||s.activeOffsets?.length&&s.activeOffsets.every(u=>held.has(u)));
    }
  }
}finally{globalThis.fetch=fetchOriginal;}
console.log('Verified all 31 row replays, '+pins.length+' pinned readings, altered kernels, the named journal, the stability bound and the pulse aperture control.');
