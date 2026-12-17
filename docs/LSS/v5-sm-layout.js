import returns from './data/reciprocal_seam_v5/world/mass-returns.json' with {type:'json'};
// Static first paint and links for readers without JavaScript.
import result from '../v5/standard-model-candidates.json' with {type:'json'};
import study from './data/reciprocal_seam_v5/world/charge/world.json' with {type:'json'};
const families={leptons:'Leptons',quarks:'Quarks',bosons:'Bosons'};
const charge=q=>['−1','−⅔','−⅓','0','+⅓','+⅔','+1'][q+3];
const href=(page,title)=>`<a href="${page}">${title}</a>`;
const menu=`<nav class="sm-menu" aria-label="Particle comparisons">${href('standard-model.html','All targets')}${Object.entries(families).map(([k,v])=>href('particles-'+k+'.html',v)).join('')}${href('./?mode=world&amp;view=catalogue','Holographic particle catalogue')}${href('./?mode=world&amp;view=search','Search evidence')}${href('./?mode=world&amp;view=fields','Field responses')}</nav>`;
const header=title=>`<div class="v5-title"><p class="v5-kicker">Holographic world · Level 202 only · Reciprocal Seam v5</p><h1>${title}</h1></div>${menu}`;
const counts=`<div class="sm-counts">${[[result.total,'Targets'],[result.preselected,'Charge compatible'],[result.chargeClasses.length,'Field responses'],[result.stableIdentifications,'Stable identifications']].map(([n,k])=>`<div><strong>${n}</strong>${k}</div>`).join('')}</div>`;
const status=t=>t.chargeCompatible?'Charge compatible':'No match in this test';
const foot=`<nav class="sm-menu" aria-label="Data">${href('standard-model-candidates.json','Preselection JSON')}${href('holographic-particles.json','Established identities JSON')}${href('holographic-evidence.json','Evidence index')}${href('llms.txt','Agent guide')}${href(result.targets,'PDG target tables ↗')}</nav>`;
const sorted=[...result.candidates].sort((a,b)=>Number(b.chargeCompatible)-Number(a.chargeCompatible));
const title=t=>`<span class="sm-symbol" aria-hidden="true">${t.symbol}</span><span>${t.name}<small>${families[t.family]}</small></span>`;
const rows=sorted.map(t=>`<tr id="${t.id}" data-target data-family="${t.family}" data-hit="${Number(t.chargeCompatible)}" data-terms="${t.id} ${t.name} ${t.symbol} ${t.family} ${charge(t.chargeThirds)}">
<th scope="row"><a href="${t.record}">${title(t)}</a></th>
<td>${charge(t.chargeThirds)}</td><td><span class="sm-badge">${status(t)}</span></td><td>${t.nextComparison}</td></tr>`).join('');
export const overview=header('Standard Model candidates')+counts+`
<div class="sm-filter">
<label>Search targets<input id="sm-query" type="search" placeholder="Name, symbol or family"></label>
<label>Family<select id="sm-family"><option value="">All families</option>${Object.entries(families).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
<label>Preselection<select id="sm-filter"><option value="">All targets</option><option value="1">Charge compatible</option><option value="0">Unmatched here</option></select></label>
<button type="button" id="sm-clear">Reset</button><output id="sm-count" aria-live="polite">${result.total} targets</output></div>
<div class="sm-list"><table aria-label="Standard Model charge preselection"><thead><tr><th>Target</th><th>q / e</th><th>Level 202 field test</th><th>What would distinguish it?</th></tr></thead><tbody>${rows}</tbody></table></div>
<p id="sm-empty" hidden>No matching target. Change the search or reset the filters.</p>`+foot;
const response=t=>study.responses.find(c=>c.thirds===t.chargeThirds);
const byId=id=>result.candidates.find(t=>t.id===id);
const collapse=(id,title,body)=>`<details class="experiment v5-formation" id="${id}"><summary>${title}</summary><div class="v5-prose">${body}</div></details>`;
function dossier(t){
  const c=response(t);
  const ties=t.tiedWith.map(id=>href(byId(id).record,byId(id).name)).join(', ');
  return collapse(t.id,t.symbol+' · '+t.name+' · '+status(t),`
  <p>Target charge ${charge(t.chargeThirds)} e. ${c?'The Level 202 reader recovered this response in '+c.runs+' prepared releases. The held electric relation agreed on '+c.comparisons.toLocaleString('en-US')+' bin differences.':'The prepared field trials returned no slope at this charge. Opposite polarity, other preparations and composites require separate comparisons.'}</p>
${c?`<p>${t.archivedResponses.toLocaleString('en-US')} spatially isolated reports also retained this charge and unit intensity in the archive. The tests share a charge convention. They have no individual identification in common. ${href(t.fieldSearch.replaceAll('&','&amp;'),'Find these fields')} · ${href(t.archiveFile,'Download CSV.gz')}</p>`:''}
${ties?'<p>Same charge target · '+ties+'</p>':''}
  <p>${t.nextComparison} Stability and species remain unresolved.</p>
  <p>${href('#charge-test','Open the charge experiment')} · ${href('standard-model.html#'+t.id,'Return to table')}</p>`);
}
const tests=collapse('charge-test','Which electric responses moved with the field? Three charge classes.',`
<p>Two Level 202 guides, seven launch positions, five single inputs and two empty controls. These are simulated v5 follow-ups on prepared guides with fixed exteriors. The reader receives pooled intensity and oriented electric fields at reconstructed triples. It has no preparation labels. The charge scale and polarity are supplied.</p>
<p>Observer 0 fits the change in electric imbalance divided by the change in occupancy over matched release counts 0–16. Observer B checks the predicted relation on new copies at eight later stops through 256, in four charts. Each stop uses 33,554,432 copies per detector. The simultaneous 99.9% bounds assume independent copies within each setting.</p>
${study.responses.map(c=>`<p><b>${charge(c.thirds)} e</b> · ${c.runs} trials across two routes. Maximum error ${c.maxError.toFixed(6)} thirds against allowance ${c.bound.toFixed(6)}. ${c.wrongChargeRejected} of ${c.panels} panels reject ${c.thirds?'the opposite sign':'one third'}. Spatially shifting the bins fails on ${c.shiftRejected} panels.</p>`).join('')}
<p>Every compatible target has the same standing within its charge class. Omitting this one comparison leaves every target tied. The experiment measures no generation, spin, colour, lifetime or rest mass. The available preparations do not cover every charge and the usual charge orientation is assumed.</p>
<p>${href(result.source,'Measured responses')} · ${href('./?mode=world&amp;view=search','Holographic world')}</p>`);
const receipt=(tag,words)=>href('../LSS/data/reciprocal_seam_v5/world/'+tag+'.json',words);
const census=collapse('field-census','Which fields persist across the entire overlap? 896,813 positions pass the four-reading test.',`
<p>Use all 152,773,440 shared opening reports. A position must be unique among them in each of the four tested charts, with no time coordinate used to separate coincident positions. Of 2,486,794 spatially isolated reports, 1,865,244 have three complete services. The first three intensity and electric readings selected 1,020,412 terminal forecasts. All four readings matched at 179,437 negative, 178,689 neutral and 538,687 positive positions.</p>
<p>Of 1,020,373 predictions with another position at the same opening count, 896,777 agreed. Shifting the terminal reading to the next position gave 337,631 matches. Matching endpoints hid 69,915 interruptions. A replacement retaining every measured property could pass.</p>
<p>The preselection requires the same charge class in both the archive and the separate guide trials. Either design alone leaves the same 17 charge-compatible targets. Both depend on the supplied electric convention. No experiment here measures an individual moving from the archived pass into a guide.</p>
<p>${href('./?mode=world&amp;view=fields','Explore the archive')} · ${href(result.archive,'Counts and downloads')}</p>`);
const archived=collapse('archived-field','What stays visible across local services? One isolated example in the opening window.',`
<p>In the seven-way overlap, take observer 0’s records 0 through 2,048 and pool equal reconstructed triples before reading intensity and electric response. Of 6,107,011 reports, 4,159,123 have all three local services. Four of these are spatially isolated under all four chart choices in the window.</p>
<p>Only the field at (4, 4, 2) predicts and preserves one unit and +⅓ e across the three incoming readings and terminal comparison. The first reports reach C, A₀, A₁, A₂, B, B⁻ and B⁺ at 4, 5, 5, 3, 3,728, 3,727 and 3,729 on their own journals. A second count across all 152,773,440 shared records confirms that this triple remains unique in the four tested charts.</p>
<p>Separating coincident triples by C’s opening count in the same window gives 892,766 confirmed histories. The charge classes contain 178,617 negative, 178,506 neutral and 535,643 positive responses. Moving the predictions to different positions at the same count gives 336,527 matches. Comparing only the endpoints would hide 68,972 interruptions.</p>
<p>This is a retrospective test using the declared electric unit and the three local services at each registration. The chart stays fixed at the opening record. A replacement with the same measured fields can pass. No physical lifetime follows. ${receipt('field-local','Archived predictions')} · ${receipt('field-check','Full overlap check')}</p>`);
const phase=collapse('phase-memory','Does recording a region change the signal? The later phase response disappears.',`
<p>On the two prepared Level 202 guides, apply a controlled phase to the integrated load in one reconstructed region. Read the terminal hit frequency in a disjoint region. The templates fitted separately for each guide predicted all 4,800 withheld frequencies from five preparations, four charts and three pulse times per guide. At continuing record 256, changes on the quiet launches still reached at least 18.60 percentage points. Reading the intervening regional load or erasing phase while preserving intensities removes that sensitivity.</p>
<p>The supplied phase apparatus distinguishes these histories. The comparison leaves phase-preserving replacements open. Its unsigned electric measurement cannot assign one of the charge signs. ${receipt('field-tracks','Phase comparisons and bounds')}</p>`);
const spectrum=collapse('beats','Do the frequencies survive a change of clock? Only per observation interval.',`
<p>Fifteen beat frequencies predicted all 960 later distributions of the remaining regularly sampled fields per observation interval. Expressed per continuing write, the same frequencies passed seven of seven comparisons at the original cadence and zero of eight across cadences. The intervals span three or five matched writes. No resolved nonzero band pair matched in 64 cross-cadence tests under the finite harmonic model. Longer guides require more components.</p>
<p>These are prepared fields. A physical rest frequency and an independent relation between the two calendars remain open. ${receipt('field-spectra','Beat frequencies and controls')}</p>`);
const rest=collapse('rest-test','Do the neutral frequencies fix a rest energy? The inferred values disagree.',`
<p>Compare the first three relative frequencies on each of six prepared Level 202 guides. Treat one complete return as the time unit. The speed estimated from two higher-frequency branches uses the separation of their phases divided by the separation of their unfolded wave numbers. Its transfer to the low modes is a hypothesis.</p>
<p>On a 21-station guide the first two low frequencies imply rest offsets of 0.99536 and 0.98463 radians per return. Their intervals are disjoint on every guide. Taking the exact limiting guide speed instead, the first mode misses both later modes in all six cases. Letting speed vary still misses the third. A synthetic relativistic signal with a known offset passes.</p>
<p>The guide law gives a low-frequency curvature. The apparatus supplies the ruler and calendar. No measurement connects this neutral mode to a charged archive entry. ${receipt('rest-test','Mode comparisons and errors')}</p>`);
const clock=collapse('phase-meter','Can an observer resolve a relative phase? All 96 imposed shifts were recovered.',`
<p>Two simulated Level 202 guides, two launch ends, four charts and three electric classes. At continuing record 16, apply a phase where the third coordinate relative to observer 0 is positive. Read occupancy in the negative region on fresh copies. A four-phase scan recovers all 96 imposed shifts of ±0.10 radians, with maximum error 0.000350 radians. The largest simultaneous allowance is 0.004082 radians under the stated sampling model.</p>
<p>The 48 controls applying the same phase to the entire one-unit comparison agree with zero shift. An intermediate record of regional load removes the interference. A delay in the apparatus can give exactly the same phase as a delay attributed to the excitation. Establish proper durations on the two paths and independently account for the apparatus before interpreting a slope as rest energy.</p>
<p>${receipt('phase-meter/result','Calibration')} · ${receipt('phase-meter/fields','Detector counts')} · ${receipt('phase-meter/blind','Estimates')} · ${receipt('phase-meter/settings','Control settings')}</p>`);
const gap=collapse('guide-gap','Do recoil and phase give a rest energy? Both resolve a gap that changes with the field.',`
<p>On fresh copies of two Level 202 routes, compare a moving charge with a stationary preparation. The 12-site detector reads two phases one return apart. Changing the electric background from −1 to 0 changes the inferred half-gap from 0.03483 to 0.10446 radians per return. One return takes three matched continuing records. The phase comparison cannot see an energy shift shared by both arms.</p>
<p>A second method uses only moving launches. Measurements at 0.2 and 0.4 radians per cell determine the gap and propagation coefficient together. The discrete prediction at 0.8 passed all eight Level 202 comparisons. On the 72-site route a separate phase kick reproduced the corresponding change in inertia. The fitted response predicted all 160 later velocity readings. The kick was supplied.</p>
<p>Charge differences of ⅓ and 1 can give the same gap. Reversing the electric contribution bounds an extra alternating term to 0.00000397 radians per comparison in this test. A uniform term remains undetermined. No species or mass in eV follows. ${receipt('mass-methods','Motion and phase data')} · ${receipt('mass-gap','Field reversal and controls')}</p>`);
const collision=collapse('collision-recoil','Can one moving signal make another recoil? The target current reverses with the launch.',`
<p>On the 72-site guide, launch one tagged signal towards another with zero initial current. The two tags have equal charge and different internal labels. After twelve returns the target’s current differs from the target-only control by 0.02235 cell per return. Reversing the launch reverses the change.</p>
<p>The two measured phase distributions change separately. Their sum modulo one full turn preserves its distribution. Blocking the central link breaks that agreement. These simulated comparisons use an added phase analyser.</p>
<p>Converting the same phase readings into ordinary momentum requires a choice of where to count a new turn. Three choices give impulse divided by velocity change of 3.67, 6.38 and 1.58 in guide units. This experiment leaves that choice unresolved. ${receipt('mass-collision','Collision signals and controls')}</p>`);
const windows=collapse('mass-windows','Which archived fields admit this test? Ten locations pass the initial screen.',`
<p>Among 896,813 isolated histories, 15 have the required charge changes on both sides and ten also have compatible contact order. Five centres are negative and five neutral. These are locations for further tests. The archive contains no later recoil measurement.</p>
<p>On fresh copies, the prediction for a long route first fails at the third return on five sites and at the fourth on seven sites with a uniform background. Including the actual ends gives 644 correct predictions through return 64. Changing one neighbour’s internal label preserves its charge and moves all 644 readings outside the predicted ranges. The charge records leave both preparations possible.</p>
<p>Keep each observer’s opening count with the position. In the original chart the 72-site detector shares its coordinates with 148 other sources across the full overlap. The count identifies this receipt. It does not time a release. ${receipt('mass-windows','Ten locations and simulated follow-ups')}</p>`);
const symmetric=collapse('mass-symmetry','Can one sensor check the background? One return rate suffices on the five-site routes.',`
<p>Repeat the isolated release on fresh copies and count how often the tag is back at the centre. For a negative centre the predicted maximum is 0.67260 at 21 matched continuing records. For a neutral centre it is 0.28863 at 24 records. The maximum selects backgrounds that behave symmetrically when their positive labels are exchanged.</p>
<p>On the longer routes the test takes one or two rates. Across the simulated controls, the estimated share outside the symmetric background was at most 0.215% on the symmetric launches and at least 23.6% on the changed and mixed launches. These bounds assume the calibrated release and repeated preparations.</p>
<p>The original archive ends before this return test. Whether a naturally detected excitation passes remains open. ${receipt('mass-symmetry','Counts, controls and numerical bounds')}</p>`);
const central=collapse('central-response','Can one receiver predict what the neighbours will see? All 625 later readings agreed.',`
<p>The separate sharp records give the positive neighbours’ internal labels. None of the ten five-site routes has four identical labels. On fresh copies, we gave the reader just the contact order and 96 return rates at the centre. It had to infer how strongly the tag moves and the phase it accumulates during both contacts and waits.</p>
<p>Predictions for all five sites at five later stops agreed within 0.000014 in probability, including changed settings. On the original settings the inferred half-gap of a repeating guide was about 0.18561 radians per three records for negative tags and 0.01161 for neutral tags. A shared energy offset remained invisible. ${receipt('mass-central','Central counts, predicted rates and controls')}</p>`);
const controlled=collapse('controlled-return','Can the phase reading survive unknown neighbours? A controlled reversal works.',`
<p>On separate copies we used a coherent exchange to compare two placements of the tag. The first contact predicted all 528 later rates across 16 routes. Undoing the exchanges between positive neighbours also predicted 512 centre readings through 32 returns. Leaving those exchanges in place on replicas of the actual labels missed 495 of those predictions.</p>
<p>At centre 1898759388 the inferred angle per continuing record changed from 0.06187 to 0.05944 when the route grew from five sites to seven. The measurement describes a particular guide and clock. ${receipt('mass-controlled','Phase settings, later counts and reversal tests')}</p>`);
const directions=collapse('directional-response','Does a stationary signal recoil alike in three directions? The order of contacts matters.',`
<p>On six stations around observer 0 we used the distances measured by timing a change in a returning signal. All 16 calibrated placements agree on those stations. We prepared a tag with stationary probabilities, applied opposite phase gradients and measured where the tag arrived. All 216 predictions for a new combination of directions agreed within 0.000022 echo units.</p>
<p>Each of the 24 settings responded in three independent directions. A push along the first could change the second, even when reversing those roles gave no measurable change. The response per return also changed with the duration. An ordered path of just four stations produces this effect, so the three readings alone cannot identify a freely moving particle or give it a scalar rest mass. ${receipt('mass-directions','Stations, echo times, impulses and checks')}</p>`);
const velocity=collapse('velocity-shell','Can a new momentum scale turn the gap into a mass? Two choices fail the velocity check.',`
<p>The discrete wave equation can be written in the familiar energy–momentum form by taking a sine of each half-angle. If those quantities gave the energy and momentum for the measured motion, two speeds would predict a third even with the mass and limiting speed left free.</p>
<p>We repeated the measurement on 13 preparations, moving in both directions. All 26 comparisons missed at the intermediate setting, both with the original phase and with the sine conversion. Each test used the observed phase uncertainty. This rules out those exact formulas on the tested guides and clocks. The long-distance limit remains open. ${receipt('mass-velocity','Velocity data and checks')}</p>`);
const tagRead=collapse('return-reader','Can a single home read the spectrum? Two return counts select a calibrated pattern.',`
<p>We tested fresh copies of 46,966 Level 202 openings. At each centre the neighbours had a common electric charge different from the centre’s. One return takes three matched continuing records. Each copy is read only once, with no phase pulse.</p>
<p>Try one of the simulated examples or enter your own two centre counts out of 35,377 trials at each stop. The reader checks 11 response patterns. It predicts the frequencies from that calibration. The match must lie within half the smallest distance between patterns. A separate measurement at 32 stops tests whether six frequencies suffice.</p>
<div class="sm-filter sm-return">
<label>Simulated centre<select id="sm-example">${returns.examples.map((x,j)=>`<option value="${j}">${x.home}</option>`).join('')}<option value="">Enter counts</option></select></label>
${returns.pair.stops.map(t=>`<label>Hits after ${t} returns<input id="sm-hit${t}" type="number" inputmode="numeric" min="0" max="35377" step="1"></label>`).join('')}
</div>
<output id="sm-reading" class="sm-response" role="status"></output>
<p><a id="sm-origin" hidden></a></p>
<p>At 13,231 centres, six frequency differences predicted 66,155 later return rates within 0.000022 in probability. The other 33,735 needed information about the surrounding labels. Interchanging the central and background charges on uniform preparations leaves the frequencies unchanged. These readings alone cannot assign a rest mass to the centre.</p>
<p>${receipt('mass-returns','Methods and calibration')} · ${receipt('mass-samples','Detailed examples')} · ${href('../LSS/data/reciprocal_seam_v5/world/mass-returns.csv.gz','All 46,966 locations and counts (CSV.gz)')}</p>`);
const relative=collapse('stationary-phases','Does the recoil leave an extra frequency? The measured contacts account for the signal.',`
<p>On six paths with measured echo distances, we used the measured occupancies, transfer probabilities and directions of the first response to predict later motion. A second detector independently recovered three frequency differences. Their largest disagreement was 0.00000033 radians per full return.</p>
<p>The predictions covered all 12,288 return probabilities. Adding a phase of 0.02 radians to one mode was detected in all 24 preparations. Giving every mode the same shift had no visible effect. ${receipt('mass-stationary','Measurements, controls and forecasts')}</p>`);
const contactTest=collapse('one-contact','How much can one contact explain? Three rates predicted 140,970 later readings.',`
<p>We isolated the first link from observer 0 to home 1119 in a prepared copy. One transfer measurement and two more with opposite phase pulses set the exchange rate and the cost of changing the electric field. The calculation assumes the v5 form of these two interactions.</p>
<p>Keeping both coefficients fixed, we predicted how often the signal would return after 4, 11 and 29 cycles at each of 46,966 centres and in 24 path experiments. Every measured rate fell within its sampling allowance. The largest difference was 0.00000237 in probability.</p>
<p>Adding 0.001 radians per step at the starting position broke at least one prediction in every preparation. Adding 0.25 everywhere left every prediction intact. The receiver can detect an energy difference between positions. A contribution shared by every position remains undetermined.</p>
<p>${receipt('mass-transfer','Calibration, predictions and controls')} · ${href('../LSS/data/reciprocal_seam_v5/world/mass-transfer.csv.gz','All trial counts (CSV.gz)')}</p>`);
const pairs=collapse('paired-lines','What can two homes measure together? 352 pairs resolve three energy gaps.',`
<p>Of 896,813 sustained field openings, 352 distinct pairs had different charges, a blank link and no further neighbour eligible to join the release. All four spatial reconstructions distinguish the two ends. The archive supplies the openings. Each subsequent visit is one paired contact in a fresh simulated release with the exterior held fixed.</p>
<div class="sm-gap-grid">
<div><small>Contrast ⅓ · 146 pairs</small><strong>1.570824</strong></div>
<div><small>Contrast 1 · 60 pairs</small><strong>1.573005</strong></div>
<div><small>Contrast 4/3 · 146 pairs</small><strong>1.577767</strong></div>
</div>
<p>Each number is the mean energy gap in radians per visit at that charge contrast. The first home used two unpulsed readings. The second used opposite phase pulses. They agreed within 0.000000272 radians per visit. Both predicted the responses at visits 103 and 257.</p>
<div id="sm-find-pair" hidden>
<div class="sm-filter sm-return"><label>Either home<input id="sm-pair-home" type="search" placeholder="Home number" inputmode="numeric"></label>
<label>Charge contrast<select id="sm-contrast"><option value="">All contrasts</option><option value="1">⅓</option><option value="3">1</option><option value="4">4/3</option></select></label>
<button type="button" id="sm-pair-reset">Reset</button></div>
<label class="sm-pair-select">Registered pair<select id="sm-pair"></select></label>
</div>
<p id="sm-pair-count" role="status"></p>
<div id="sm-pair-lines" hidden>
<div class="sm-gap-grid"><div><small id="sm-name-0"></small><strong id="sm-gap-0"></strong></div><div><small id="sm-name-1"></small><strong id="sm-gap-1"></strong></div></div>
<p id="sm-pair-text"></p></div>
<a id="sm-pair-field" hidden></a>
<p>After correcting for the electric field, all three gaps agree with twice the independently measured exchange rate. Allowing a third home to participate changed the spectrum on both tested extensions. The measurements identify a pair response. An individual particle mass remains open.</p>
<p>${receipt('mass-pairs','352 pairs, estimates and later readings')} · ${href('#one-contact','Independent calibration')}</p>`);
const sources=collapse('entropy-source','Does local entropy predict the energy? It depends on the partner’s next encounter.',`
<p>In a reconstruction of 53 primary contacts, homes 790 and 796 compared the incoming loads and the charge transfer. On fresh copies we varied how often both reported a single load. The entropy of that record rose at the same rate in three preparations.</p>
<p>The mean energy above the lower stationary mode changed at three different rates. For the additional contact at 799, retaining its recorded incoming double gave 0.031035 radians per visit per unit of selection. Allowing both incoming loads gave 0.029912. Selecting unchanged outgoing stocks gave 0.062070. These rates include the probability of getting a pair that can be released.</p>
<p>A second test used 249 neutral signals on four homes. The last home’s entropy response predicted all 5,976 isolated transfer rates with a separate exchange calibration. It could miss a change in motion when all four homes participated. A phase measurement on 125 of these signals identified the additional encounter. It left no resolved phase beyond the exchange contribution.</p>
<p>These measurements test a possible source of gravity. A corresponding change of area at fixed proper volume remains unmeasured. ${receipt('mass-source','Source comparisons')} · ${receipt('mass-fork','Neutral signals and controls')} · ${href('../LSS/data/reciprocal_seam_v5/world/mass-fork-counts.csv.gz','Transfer counts (CSV.gz)')}</p>`);
export function family(name){
  return header(families[name])+'<p class="v5-note">Charge is the first filter. Open a target to compare its alternatives and the measurement still needed.</p>'+
    sorted.filter(t=>t.family===name).map(dossier).join('')+'<h2>Level 202 experiments</h2>'+census+archived+tests+phase+spectrum+rest+clock+gap+collision+windows+symmetric+central+controlled+directions+velocity+relative+tagRead+contactTest+pairs+sources+foot;
}
