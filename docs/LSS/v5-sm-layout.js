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
export function family(name){
  return header(families[name])+'<p class="v5-note">Charge is the first filter. Open a target to compare its alternatives and the measurement still needed.</p>'+
    sorted.filter(t=>t.family===name).map(dossier).join('')+'<h2>Level 202 experiments</h2>'+census+archived+tests+phase+spectrum+rest+clock+foot;
}
