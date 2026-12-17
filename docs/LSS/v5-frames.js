import {overview,family} from './v5-sm-layout.js';
import {storyHead,modes} from './v5-story.js';
// Static frames shared by tools/site-pages.mjs and the browser's first paint.
import {resolveLaw,lawSourceURL} from './laws.js';
const law=resolveLaw('v5'), repo=lawSourceURL(law);
const archive='https://floatingpragma.ai/experiments/lss202-data.html?law=v5';
const research='https://github.com/FloatingPragma/observer-patch-holography/tree/main/model/candidate_laws/reciprocal_seam_v5';
const reconstruction=research+'/research/holography';
const link=(path,text)=>`<a href="${path}">${text} ↗</a>`;
const frame=html=>Object.freeze({layout:'',className:'v5',css:['LSS/v5.css'],html});
const heading=(eyebrow,title,intro='')=>`<div class="v5-title"><p class="v5-kicker">${eyebrow}</p><h1>${title}</h1>${intro?`<p>${intro}</p>`:''}</div>`;
const archived=(title,intro)=>heading('Level 202 · radius 13,952 · shot 0',title,intro);
const input=(id,label,value,max=4294967295)=>`<label>${label}<input id="${id}" type="number" value="${value}" min="0" max="${max}" required step="1"></label>`;
const key=()=>input('v5-key','Native key',1597151118);
const action=(title='Run pass')=>`<button class="v5-primary" type="submit">${title}</button>`;
const shot=()=>input('v5-shot','Shot',0,99999999);
const level=compact=>`<label>Level<select id="v5-level">${[1,2,3,4].map(i=>`<option value="${i}">${i}${compact?'':' · '+20*4**i+' owners'}</option>`).join('')}</select></label>`;
const seed=()=>input('v5-seed','Seed',2026120113);
const alert=`<p id="v5-alert" role="alert" hidden></p>`;
const result=`${alert}<div id="v5-results"></div>`;
const downloads=`<div class="v5-strip"><button id="v5-export" type="button" disabled>Save JSON</button><button id="v5-share" type="button">Copy link</button><output id="v5-notice" role="status"></output></div>`;
const archiveLink=`<p class="v5-note">${link(archive,'Full Level 202 archive')} · <a href="evidence.html">Campaign and checks</a></p>`;
const tools=`<nav class="v5-strip v5-tools" aria-label="Instruments"><a href="instruments.html">Contact</a><a href="propagation.html">Prepared release</a><a href="spheres.html">Complete spheres</a><a href="native-inspection.html">Native owner</a><a href="observer-records.html">Observer 0</a><a href="slices.html">Two journals</a></nav>`;
const filters=`<option value="all">All visits</option><option value="tie">Fair ties</option><option value="exchange">Tie exchanges</option><option value="strict">Strict at visit</option><option value="current">Nonzero flux</option><option value="residual">Strict at end</option>`;
// The player opens on Holographic world. v5-views.js puts the native screen in its place on request.
const world=`${storyHead}
<div id="w5"><p class="law-loading" role="status">Loading the records…</p></div>`;
export const nativeScreen=`${modes(true)}
<div class="v5-head">
  ${heading('Layer 1 · one pass of the repair rule','Native screen','Neighbouring cells meet at their shared ports and even out what they hold. Play the visits in order, or pick one to see both records.')}
  <form id="v5-run" class="v5-strip">
  <label>Preparation<select id="v5-source"><option value="sphere">Complete sphere</option><option value="central">Level 202 · archive</option><option value="local">Level 202 · local replay</option></select></label>
  ${level(true)}${key()}${seed()}${shot()}${action()}</form>
</div>${alert}
<div class="v5-stage">
  <section class="v5-display">
    <div class="v5-display-head"><h2>Native screen</h2><div class="v5-strip">
      <label>View<select id="v5-view"><option value="load">Load</option><option value="charge">Charge</option><option value="flux">Link flux</option></select></label>
      <button id="v5-reset" type="button">Recenter</button>
    </div></div>
    <div class="v5-canvas"><canvas id="v5-map" tabindex="0" aria-label="Native contact map. Drag to rotate a sphere. Use the contact controls below to inspect the same records."></canvas>
      <p id="v5-map-label"></p><div class="v5-zoom"><button type="button" id="v5-plus" aria-label="Zoom in">+</button><button type="button" id="v5-minus" aria-label="Zoom out">−</button></div>
      <div id="v5-legend"></div>
    </div>
    <div class="v5-transport">
      <button id="v5-play" class="v5-primary" type="button">Play</button>
      <button id="v5-prev" type="button" aria-label="Previous visit">‹</button>
      <input id="v5-scrub" type="range" min="0" max="1" value="0" aria-label="Visit in replay order">
      <button id="v5-next" type="button" aria-label="Next visit">›</button>
      <output id="v5-count"></output>
      <select id="v5-speed" aria-label="Replay speed"><option value="1200">½×</option><option value="600" selected>1×</option><option value="200">3×</option><option value="60">10×</option></select>
    </div>
  </section>
  <section class="v5-detail" aria-label="Paired comparison">
    <div class="v5-tabs"><button type="button" data-tab="pair" aria-pressed="true">Comparison</button><button type="button" data-tab="history" aria-pressed="false">Local order</button><button type="button" data-tab="total" aria-pressed="false">Pass totals</button></div>
    <div id="v5-reading" aria-live="polite"></div>
    <div class="v5-strip v5-bottom"><label>Show<select id="v5-filter">${filters}</select></label><label>Go to visit<input type="number" id="v5-jump" min="1" value="1"></label></div>
  </section>
</div>
<div class="v5-foot"><p id="v5-source-note" class="v5-note">Service order is a replay index. Each observer counts its own records.</p>${downloads}</div>
<div class="v5-choices">
  <a href="./?pass=sphere&amp;level=1&amp;shot=0&amp;show=residual"><span>01 · Complete sphere</span><strong>Find a strict pair left over</strong>See how a later exchange changes a visited pair.</a>
  <a href="./?pass=central"><span>02 · Archive</span><strong>Follow observer 0</strong>Compare the Level 202 receipts from the two ends.</a>
  <a href="native-inspection.html"><span>03 · Independent check</span><strong>Rebuild one neighbourhood</strong>Replay just the visits needed for a local reading.</a>
</div>
<p class="v5-note">A private mark distinguishes the placement on a tie. The public report retains incoming loads. <a href="help.html">How to read the player</a></p>`;
const catalogue=`${archived('Excitations','Inspect field readings in the holographic reconstruction, then compare the original gateway reports.')}
<p class="v5-note"><a href="./?mode=world&amp;view=catalogue">Holographic particle catalogue</a> · <a href="holographic-particles.json">Established identities (JSON)</a> · <a href="./?mode=world&amp;view=search">Search evidence</a></p>
<div id="field-pairs"><div id="v5-field-register"></div></div>
<h2>Gateway reports</h2><div id="v5-metrics"></div>
<form id="v5-remote" class="v5-strip v5-toolbar" hidden><label>Full archive<select id="v5-group"></select></label>
<label>Entry<input type="number" id="v5-ordinal" min="1" required value="1"></label>${action('Read entry')}<output id="v5-limit"></output></form>
<div id="v5-catalogue-extra"></div>
<div id="v5-receiver-panel"></div>
<div class="v5-strip v5-toolbar"><label>Example<select id="v5-filter">${filters}<option value="abstain">Unenrolled</option></select></label>
<label>Selection<select id="v5-panel"><option value="all">All examples</option><option value="central">Central neighbourhood</option><option value="sample">Sample</option></select></label>
<label>Find an endpoint<input id="v5-search" placeholder="Native key or #ID" type="search"></label>
<button id="v5-clear" type="button">Clear</button>${downloads}</div>
${result}${archiveLink}`;
const manual=`${heading('Collider manual','Reading a primary pass','The player opens on <a href="./?mode=world">Holographic world</a>, the 3+1D world that observers reconstruct from their records. In Hologram, Play runs the chosen observer’s own clock, and each tick adds the shell of reports that first reached it at that count. <a href="./?mode=world#about">What am I looking at?</a> gives the story in five parts. The views are described in the '+link('https://github.com/muellerberndt/large-defect-collider/blob/main/science/reciprocal_seam_v5/WORLD.md','World guide')+'. This manual reads the native screen: one primary pass of the repair.')}
<nav class="v5-strip"><a href="#substrate">1 · Substrate</a><a href="#fields">2a · Fields</a><a href="#spacetime">2b · Consensus</a></nav>
<article class="v5-prose"><section id="substrate"><h2>1 · Substrate</h2>
<p>Choose a complete sphere, a recorded neighbourhood or a local replay. Each native owner has three gateway slots, 0–2. The material port, 0–11, names a different part of the same cell. Two neighbours must both offer their common gateway. An unenrolled pair has no service or measured current on that edge.</p>
<p>Every enrolled pair meets once. Both record the incoming loads. Equal loads stay. A strict pair has a double and a vacancy and becomes two singles. A tie has loads differing by one. The law gives equal probability to staying and exchanging and writes a private seam mark. The sharp electric sample resolves an outcome. A different shot draws new single labels and branch outcomes on the same wiring.</p>
<p>Move the slider or use the arrow keys to inspect each contact. Select a filter to skip visits while keeping their effects. Drag a sphere to rotate it. Recenter returns to the selected pair. Zoom with + and −. Save JSON exports the preparation, replay scope and records.</p>
<p>Choose <a href="./?pass=sphere&amp;show=residual">Strict at end</a> to see a pair whose final loads differ by two. A later exchange at a neighbour can create such a pair after its one visit. The primary pass makes no second sweep. No settling, lifetime or persistent particle follows from one pass.</p></section>
<section id="fields"><h2>2a · Observer measurements and effective fields</h2>
<p>Read charge and outward flux in thirds of the chosen charge unit. The initial link is blank in the primary pass. Its signed transfer equals the left charge change and the negative of the right change. A tie can exchange equal charges with no current. Inspect both load records to see the difference.</p>
<p>The <a href="instruments.html">contact instrument</a> takes a supplied pair of stock labels. The probabilities follow from squared branch amplitudes on a sharp read. The seam keeps the placement mark private. Either endpoint can infer the choice by comparing its next incoming load with the two inputs. When both endpoints have finished, one final load closes the comparison. <a href="evidence.html#later-loads">Read the Level 202 test</a>. The work supply admits both arms. All quoted counts are exact for the displayed simulation or sample. One shot cannot estimate an unknown rate.</p>
<p>The <a href="catalogue.html">catalogue</a> separates archived outcomes from the independent replay. A match tests the instrument and reconstruction on that preparation. A transfer alone does not identify a species or establish a continuum field.</p>
<p>The <a href="propagation.html">prepared release</a> uses separate copies of two small Level 1 trees. Choose a stopping count and compare the predicted terminal outcome with a changed preparation. The unrecorded controls deliberately remove the private record. These predictions cannot be read off a sharp sample from the primary pass.</p>
</section><section id="spacetime"><h2>2b · Shared records and objective reality</h2>
<p>In the Level 202 slice, observer 0 is the receiver at native key 1597151118. Its first home reading is zero on its own clock. The same comparison appears at both ends with reversed roles and opposite transfer. Compare the keys, slots and ports before identifying two reports as one event.</p>
<p>Local order lists visits of one owner in the displayed selection. Priority depth records how the repair schedule orders overlapping supports. Neither depth nor playback speed measures elapsed time. The native screen shows wiring. Its drawing supplies no physical distances, bearings or three-dimensional geometry.</p>
<p>For the <a href="native-inspection.html">local reconstruction</a>, start with all enrolled contacts of one selected owner. Include each higher-priority contact at either end, recursively. Replay the resulting list in priority order. The selected owner has a complete terminal record. A neighbour outside the selection may have other later contacts.</p></section></article>`;

export const frames=Object.freeze({
  'index.html':frame(world),
  'slices.html':frame(`${tools}${heading('Protected home reports · causal order','Compare two journals','Choose a native pair and a separate stopping version for each observer. Match home reports by their origin and events by the owner and its version.')}
    <form id="v5-run" class="v5-strip v5-toolbar"><label>Level<select id="v5-level"><option>202</option><option>1</option><option>2</option><option>3</option><option>4</option></select></label>
    ${seed()}${input('v5-a','Owner A',1597151118)}${input('v5-b','Owner B',1597151113)}
    ${input('v5-ta','Version A',4,16)}${input('v5-tb','Version B',4,16)}
    <label>Sources<select id="v5-rule"><option value="credited">Credited deliveries</option><option value="consultations">All consultations</option></select></label>
    ${action('Compare')}</form>${result}${downloads}
    <article class="v5-prose"><h2>What is shared?</h2><p>Home reports carry the origin’s initial load. A version credits the lowest gateway slot that supplies an unseen report. An alternative order links every consulted version. This projection leaves out the final seal. The exported JSON includes the two lists of events and their links.</p>
    <p>Each version belongs to one observer. No global time, distance or volume is inferred. The wiring and initial loads determine this journal. Changing a later sharp outcome leaves these entries alone.</p></article>`),
  'spheres.html':frame(`${tools}${heading('Browser simulation · fixed port geometry','Complete spheres','Run the same single pass on every enrolled gateway. Compare two shots of the same home loads and wiring.')}
    <form id="v5-run" class="v5-strip v5-toolbar">${level(false)}${seed()}${shot()}${action('Compare shots')}</form>${result}${downloads}`),
  'native-inspection.html':frame(`${tools}${archived('Inspect a native observer','Select any reporting key. The browser computes the earlier visits needed by this observer from the prepared wiring, seed and shot.')}
    <form id="v5-run" class="v5-strip v5-toolbar">${key()}${action('Rebuild visits')}</form>${result}${downloads}${archiveLink}`),
  'observer-records.html':frame(`${tools}${archived('Observer 0','Compare the three gateways around the central home. Follow the recorded pair at each visit, then check the same readings from the prepared wiring.')}${result}${downloads}${archiveLink}
    <article class="v5-prose"><h2>What seven observers can reconstruct</h2>
    <p>Seven receivers share reports from 152,773,440 origins. On that overlap, each can keep one local version and three relative coordinates and recover all seven version counts. Different placements give the same reports. These records alone leave physical distance and elapsed time undetermined.</p>
    <p><a href="evidence.html#first-reports">See the replay and its controls</a> · ${link(reconstruction,'Inside-out coordinates and proofs')}</p></article>`),
  'catalogue.html':frame(catalogue),
  'propagation.html':frame(`${tools}${heading('Level 1 · separate prepared copies','Prepared release','Keep the registered gateways, choose a launch and hold the exterior fixed. Read only at the selected stop. These are computed probabilities on small trees.')}
    <div class="v5-strip v5-toolbar"><label>Preparation<select id="v5-prep"><option value="pair">Recorded tie · two owners</option><option value="triple">Strict birth · three owners</option></select></label>
    <label>Free contacts<input id="v5-stop" type="number" min="0" max="16" step="1" value="1" required></label>
    <button id="v5-earlier">Previous</button><button id="v5-later">Next</button></div>
    ${result}${downloads}
    <p class="v5-note">Each stopping count uses a separate copy without intermediate readings. The count labels a matched sequence of contacts. The active link uses the registered exchange rate π/4 and every internal link contributes F²/108 to the phase generator. The release requires singles and vacancies on a prepared tree. No free release of the entire sphere is assumed.</p>`),
  'standard-model.html':frame(overview),
  'particles-leptons.html':frame(family('leptons')),
  'particles-quarks.html':frame(family('quarks')),
  'particles-bosons.html':frame(family('bosons')),
  'instruments.html':frame(`${tools}${heading('Supplied contact · exact branch probabilities','Contact instrument','Select two sharp stock labels and an initial outward flux. Compare the guarded load report with the charge transfer on each resolved arm.')}
    <form id="v5-run" class="v5-strip v5-toolbar"><label>Left stock<select id="v5-left"></select></label><label>Right stock<select id="v5-right"></select></label>
    <label>Initial flux · thirds<input id="v5-field" type="number" value="0" min="-12" max="12" required></label>${action('Compare')}</form>
    ${result}${downloads}<p class="v5-note">Use <a href="spheres.html">two complete sphere shots</a> for a controlled change of sample, or <a href="native-inspection.html">inspect a Level 202 owner</a>.</p>`),
  'journal.html':frame(`${archived('Experiment journal','Distinguish the registered pass from a browser reconstruction and a supplied contact.')}${result}${archiveLink}`),
  'help.html':frame(manual),
  'evidence.html':frame(`${heading('Provenance','Evidence','Reproduce a local comparison, inspect the campaign manifest or save the paired records.')}
    ${result}<article class="v5-prose"><h2>Repeat a comparison</h2>
    <p>Run the commands from the Collider checkout. The first enumerates an isolated contact. The second executes a complete primary pass. The last checks the browser replay and sampled records independently.</p>
    <pre>node tools/v5.mjs repair 1 6 --json
node tools/v5.mjs sphere 1 --json
node tools/verify-v5-views.mjs</pre>
    <p>${link(repo,'The reciprocal seam law')} · ${link(archive,'Archive and downloads')} · <a href="../LSS/data/reciprocal_seam_v5/catalogue.json" download>Sampled records</a> · <a href="../LSS/data/reciprocal_seam_v5/ports.json" download>Sphere wiring</a> · <a href="help.html">Manual</a></p>
    <h2 id="first-reports">Reconstructing seven Level 202 histories</h2>
    <p>Start with opening loads, matched services, the reporting cut and the seven receiver identities. Withhold the list of delivered origins and the last version at each receiver. The reconstructed histories matched all seven archived checksums across 1,594,628,602 entries.</p>
    <p>On the shared set, adding five rings of contacts reproduced every first version and supplier slot. Four rings left four version errors. This identifies a minimum for this delivery rule and this run.</p>
    <p>${link(reconstruction+'/receivers/PREFIX.md','Seven histories')} · ${link(reconstruction+'/receivers/SURFACE.md','Four-ring control')} · ${link(research+'/SCORECARD.md','Current scorecard')}</p>
    <h2 id="later-loads">What the next load reveals</h2>
    <p>Of 75,021,487 ties within the shared set, the next incoming load at one or both ends resolved 65,334,835 placements. For the remaining 9,686,652 ties, both ends had finished their visits. A final load at one end resolved each of those cases.</p>
    <p>All readings agreed with the simulator draws. Using final loads too early gave 21,265,119 wrong placements and 2,688,094 readings consistent with neither input. ${link(reconstruction+'/receivers/LOADS.md','Detector and proof')}</p>
    <h2>Why a local replay works</h2><p>The inputs of a served pair depend only on its own initial labels and preceding services at either endpoint. Recursively including those services terminates because priority strictly increases. In descending priority order the first inputs agree with the full run. Every subsequent input then agrees by induction, since the key, seed and shot also fix the draw. Including all services of a named owner gives its terminal reading.</p>
    <p>A second check reconstructs schedule depth. Each visit reads the maximum rank on both ends and their neighbours, then writes one more on that support. Every interfering earlier visit has an endpoint at most two gateways away. Repeating the search in strict priority order gives the depth independently of the load and charge checks.</p></article>`),
});
