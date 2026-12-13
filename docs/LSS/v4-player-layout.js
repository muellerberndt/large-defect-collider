// The static frame of the v4 player. It has the markup of the v3 player (title bar with
// the finder, the two panes, the transport and the index of replays) so that both laws
// share one layout. tools/site-pages.mjs writes it into docs/v4/index.html, and
// v4-player.js fills it in. This module imports nothing, so the page generator can read it.
export const playerIntro = 'Each replay compares the native screen (left) with the readings of named observers (right). A v4 replay prepares three recorded neighbours on fresh copies and runs the registered v4 exchange.';

const search = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="10.5" cy="10.5" r="6.75"/><path d="m16 16 5 5"/></svg>';
const notes = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M5 4h14v16H7a2 2 0 0 1-2-2z M8 4v16 M11 9h5 M11 13h4"/></svg>';

export const playerLayout = `<div class="titlebar"><div><h1>Large Defect Collider</h1><p class="offline-setup">${playerIntro}</p></div><div class="finder"><label class="search">${search}<input type="search" id="v4-find" data-help="Search the prepared triples by number, native offset, opening or selection." aria-label="Find a replay" placeholder="Find a replay" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="v4-matches" aria-autocomplete="list"><kbd>/</kbd></label><div class="results" id="v4-matches" role="listbox" aria-label="Replays" hidden></div></div></div>
<div class="views">
<section class="viewport v4-native"><header><span class="view-icon screen-icon" aria-hidden="true"></span><h2 tabindex="0" data-help="Every wireframe cell is one native observer. The wires are the two recorded gateways of this triple. Bright ports show the last contact.">Screen substrate</h2><span class="pane-meta" id="v4-screen-meta">Level 202 · 3 observers</span></header>
<canvas tabindex="0" id="v4-screen" aria-label="Three native observers. Drag to rotate and scroll to zoom."></canvas>
<div class="readout screen-readout"><span id="v4-ports" tabindex="0" data-help="The contact compared at this local count, with its two material ports."></span></div>
<div class="zoom-controls" role="group" aria-label="Screen camera"><button type="button" id="v4-out" aria-label="Zoom out">−</button><button type="button" id="v4-reset" aria-label="Reset camera">1×</button><button type="button" id="v4-in" aria-label="Zoom in">+</button></div>
</section>
<section class="viewport observer-viewport v4-observer"><header><span class="view-icon globe-icon" aria-hidden="true"></span><h2 tabindex="0" data-help="What the receiver B reports on fresh copies at each local count, with the marked control.">Observer view</h2><div class="view-switch" id="v4-fields" role="group" aria-label="Starting field on the A–B link"><button type="button" data-field="0" aria-pressed="true" data-help="Supply the A–B link at zero, in thirds of e, before the opening.">Field 0</button><button type="button" data-field="-1" aria-pressed="false" data-help="Supply the A–B link at −1, in thirds of e, before the opening.">Field −1</button></div></header>
<div class="v4-detectors" role="group" aria-label="Detector"></div>
<div class="v4-meters">
<div><span>Unmarked</span><strong id="v4-live"></strong></div>
<div><span>Marked</span><strong id="v4-control"></strong></div>
<div tabindex="0" data-help="Unmarked minus marked probability, in percentage points."><span>Difference</span><strong id="v4-diff"></strong></div>
</div>
<canvas id="v4-chart" data-help="The horizontal axis counts local records from release. Click a point to stop at that count." aria-label="Detector probabilities on fresh copies by local count" role="img"></canvas>
<p><span id="v4-receiver" class="technical"></span> <span id="v4-description"></span></p>
</section>
</div>
<footer class="transport"><button id="v4-play" class="play" data-help="Play or pause the local releases. Play at the end restarts at count zero." aria-label="Play replay"><span aria-hidden="true"></span></button>
<div class="now"><span class="technical" id="v4-number" tabindex="0" data-help="The law, the sphere level and the replay. Local counts start at release on the prepared copy.">Reciprocal Seam v4 · Level 202</span><h3 id="v4-now" tabindex="0">Loading replay…</h3></div>
<div class="scrub"><button class="step" type="button" id="v4-prev" aria-label="Previous count">‹</button><input type="range" id="v4-timeline" aria-label="Local count from release" min="0" step="1" value="0"><button class="step" type="button" id="v4-next" aria-label="Next count">›</button><output id="v4-stage" for="v4-timeline"><label>Count <input id="v4-step" aria-label="Go to local count" type="number" min="0" step="1" value="0"></label><span id="v4-end"></span><select id="v4-speed" data-help="Display speed in local counts per second of playback." aria-label="Playback speed in counts per second"><option value="2">2 / s</option><option value="8">8 / s</option><option value="64">64 / s</option><option value="512">512 / s</option></select></output></div>
<a class="journal-icon" id="v4-notes" href="journal.html" data-help="Open the journal entry of the v4 releases." aria-label="Open the record behind this replay">${notes}</a></footer>
<div class="track-tools v4-tools"><div id="v4-stops" role="group" aria-label="Jump to a local count"></div><div><button type="button" id="v4-copy">Copy link</button><button type="button" id="v4-export">Export reading</button></div></div>
<p class="feedback" id="v4-status" role="status"></p>
<section class="v4-context" aria-labelledby="v4-context-title">
<h2 id="v4-context-title">Which neighbour reports the negative charge?</h2>
<p>The percentages show the predicted responses on unmarked releases. The bright ports show the last contact. Drag the screen to rotate it.</p>
<div class="v4-homes"></div>
<details>
<summary>Recorded opening and release settings</summary>
<p id="v4-opening"></p><p id="v4-wiring"></p>
<p>The initial loads reached observer 0 at the journal entries linked above. The contacts and booking come from local records. This player prepares new copies with the measured charges and a vacancy at B. It isolates the two links, holds the exterior fixed and supplies the A–B reference in thirds. The other reference starts at zero before the opening.</p>
<p>After release each neighbour counts continuing records, including waits, starting together by agreement. The contacts alternate in priority order. The 13,952 counts are a chosen test length. Observer 0’s journal runs on a separate clock. Playback speed only sets how fast the display changes.</p>
<p>The unmarked trial preserves indistinguishable alternatives. The control marks all three positions after every visit and averages over the marks. The chart compares terminal probabilities on separate copies at each count. Its lines connect samples. The native screen shows wiring. These reports give no calibrated spatial range or bearing.</p>
<p id="v4-energy-line"></p>
<p>At B, subtract the probability of an upper from that of a vacancy. This equals one plus the negative reading minus twice the occupied reading. Each sweep uses two local counts. The frequency compares stationary modes on the prepared triple. Its absolute rest energy is unresolved. <a id="v4-read-pair">Inspect the original pair</a></p>
<p id="v4-source"></p>
<p><a id="v4-archive">Open this preparation in the Atlas</a> · <a id="v4-records">Source records (JSON)</a> · <a href="catalogue.html#releases">Excitations</a></p>
</details>
</section>
<section class="experiment-index" aria-labelledby="v4-index-title"><h2 id="v4-index-title">Replays in the player</h2>
<p class="index-note">Every entry plays here, on the screen substrate and in the observer’s view. Each one is a triple of neighbours recorded on the Level 202 cut: A and H repaired a disagreement, A and B compared quietly, and a later booking moved a charge between A and B. Local counts start at release on a fresh copy. They are no elapsed time on observer 0’s clock.</p>
<div id="experiment-index"></div>
<p class="index-note">Any of the 164,592 eligible sources can be replayed from the <a href="catalogue.html#releases">excitation catalogue</a>. Interactive benches run on their own pages: <a href="instruments.html">Instruments</a>, the <a href="slices.html">slice</a>, <a href="observer-records.html">observer records</a> and the <a href="spheres.html">complete spheres</a>.</p>
</section>`;
