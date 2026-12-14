// The frame of the v4 excitation catalogue: the layout of the v3 catalogue, with the
// readings this run measured. v4-catalogue-page.js fills #reading-body. Pure data.
export const catalogueLayout = `<div class="ledger-title reading-title"><div><p class="technical">Reciprocal Seam v4 &nbsp; / &nbsp; Observer comparisons</p><h1>Excitation catalogue</h1></div>
<nav class="reading-tabs" aria-label="Catalogue view"><a href="#primary" id="show-readings">Observer readings</a><a href="#formations" id="show-formations">Footprints</a><a href="#collective" id="show-collective">Collective excitations</a><a href="#lookup" id="show-lookup">Look up a pair</a><a href="particle-guide.html">Identification guide</a></nav></div>
<section id="reading-index">
  <div class="reading-layout">
    <nav aria-label="What did the observer measure?" id="instruments">
      <h2>What did they record?</h2>
      <p>Local comparisons</p>
      <a href="#primary">Electric change</a><a href="#load">Local charge or load</a><a href="#booked">Reversible transfer</a><a href="#routes">Booking routes</a><a href="#formations">Footprint classes</a><a href="#bridges">Linked repairs</a><a href="#collective">Collective excitations</a><a href="#neutral">Neutral regions</a>
      <p>Particle comparison</p>
      <a href="#species">Standard Model targets</a><a href="#rest">Relative energy and returns</a>
      <p>After release</p>
      <a href="#releases">Prepared openings</a><a href="#witness">Neutral partner</a><a href="#memory">Phase memory</a><a href="#modes">Frequency lines</a>
      <p>Observer history</p>
      <a href="#arrival">First arrival</a><a href="#heard">Heard triples</a><a href="#lookup">Read a pair</a>
    </nav>
    <div id="reading-body"><p role="status">Checking the measurement tables…</p></div>
  </div>
  <details class="definition" id="v4-scope"><summary>What does this catalogue cover?</summary>
  <p>One Level 202 run of Reciprocal Seam v4 at radius 13,952: 296,040,529 owners, 292,008,385 of them reporting, seed 2026120202, shot 0. The primary repair is the same in v3 and v4. v4 adds a registered exchange between a formed pair and a third observer, so the booked routes and the prepared releases are where the two laws can differ.</p>
  <p>Every table on this page is checked against its SHA-256 receipt before it is shown. Counts come from the archive of this run. The player computes probabilities after release in the browser with the registered v4 exchange on fresh copies and checks each stored stop to 2·10⁻¹¹. Relative energies and return predictions come from separate simulations with calibrated visits.</p></details>
  <details class="definition" id="v4-second-receiver"><summary>What can a second receiver distinguish?</summary>
  <p>The transfer and field tests use two windows of this cut. Each experiment separates the archived source from follow-up readings on matched copies.</p>
  <p><a href="particles-quarks.html#v4-single-transfer">A positive third</a> · <a href="particles-leptons.html#v4-probe">A silent booking</a> · <a href="particles-bosons.html#v4-remote-field">A distant field reading</a> · <a href="../LSS/data/reciprocal_seam_v4/observer-audit.json">Source audit (JSON)</a></p></details>
  <details class="definition" id="v4-differences"><summary>Why are some v3 readings missing here?</summary>
  <p>The v3 catalogue also lists a pulse response, field-energy delivery, paired circulation, three groups and a moving difference. Those come from follow-up experiments on v3 preparations. They have not been measured on this v4 run, so this page leaves them out instead of copying v3 values.</p></details>
  <footer>Each result belongs to the indicated detector, preparation and radius. Counts of readings, locations and frequencies have different meanings. No particle has been identified here. <a href="journal.html">Experiment log</a> · <a href="standard-model.html">Candidate comparisons</a></footer>
</section>`;
