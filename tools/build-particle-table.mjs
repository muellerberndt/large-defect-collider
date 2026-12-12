// The map is static HTML so links, names and readings work before scripts run.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const path = new URL('../docs/standard-model.html', import.meta.url);
const json = new URL('./data/particle-guesses.json', path);
export const data = JSON.parse(readFileSync(json));
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
function symbol(p) {
  const sign = p.overbar ? '<span class="overbar">' + p.symbol[0] + '</span>' : p.symbol[0];
  return sign + (p.symbol.startsWith('ν') ? '<sub>' + p.symbol[1] + '</sub>' : p.symbol.slice(1));
}
const guidePath = new URL('./particle-guide.html', path);
function makeRow(p) {
  const g = data.groups[p.group];
  const family = p.name.includes('quark') ? 'Quarks' : p.generation ? 'Leptons' : 'Bosons';
  const tag =
    p.group !== p.id && data.particles.find((t) => t.group === p.group) === p ? ' id="' + p.group + '"' : '';
  const name = esc(p.name);
  const meter = Array.from({ length: 5 }, (_, i) => '<i' + (i < g.vibe ? ' class="on"' : '') + '></i>').join(
    '',
  );
  const terms = [g.candidate, g.reading, g.footprint, g.title, p.test].join(' ');
  return `<tbody class="map-entry" id="${p.id}" data-family="${family}" data-group="${p.group}" data-vibe="${g.vibe}" data-name="${name}" data-terms="${esc(terms)}">
<tr class="overview"${tag}>
  <th scope="row"><a href="particle-guide.html#${p.group}" class="open-entry"><span class="symbol" aria-hidden="true">${symbol(p)}</span><span>${name}<small>${family.slice(0, -1)}${p.generation ? ' · Gen ' + ['I', 'II', 'III'][p.generation - 1] : ''}</small></span></a></th>
  <td class="map-reading">${esc(g.summary)}</td>
  <td class="vibe" title="${esc(data.scale[g.vibe])}"><span class="meter" aria-hidden="true">${meter}</span><b>${g.vibe}/5</b></td>
  <td class="guide-link"><a href="particle-guide.html#${p.group}" aria-label="${name} guide">Guide →</a></td>
</tr>
</tbody>`;
}
function pulse() {
  const receipt = 'LSS/data/observer-readings/signal.json';
  const { listeners } = JSON.parse(readFileSync(new URL(receipt, path)));
  return `<figure class="pulse"><figcaption>When did each receiver first register a change?</figcaption>
  <p>In a separate replay at radius 3,000, two receivers compare each reading with their own opening value. The dots mark the first change in a sequence of five comparisons.</p>
  <div class="arrival"><span>Comparison</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span></div>
  ${[
    ['Transfer present', 'first_sample'],
    ['Transfer absent', 'first_without_source'],
  ]
    .map(
      ([title, key]) =>
        '<div class="trial"><strong>' +
        title +
        '</strong>' +
        listeners
          .map(
            (l) =>
              '<div class="arrival"><span>' +
              esc(l.label) +
              '</span>' +
              [1, 2, 3, 4, 5]
                .map((n) =>
                  n === l[key]
                    ? '<b><span class="visually-hidden">First change at comparison ' + n + '</span></b>'
                    : '<i></i>',
                )
                .join('') +
              '</div>',
          )
          .join('') +
        '</div>',
    )
    .join('')}
  <p>Both trials include the same material repair. Only the electric transfer at contact 71 changes on this patch. Without it, both receivers register their first change two comparisons later. These counts tell us the order of arrivals. Converting them into a speed takes a calibrated clock and distance.</p>
  <a href="${receipt}">Receiver records ↓</a> · <a href="catalogue.html#flight">Replay the comparison →</a></figure>
  <p><strong>Could these two receivers miss a signal?</strong> Yes. They miss two frequencies. Two different pairs can reconstruct every changing reading on this closed patch after 26 comparisons under the tested rules. They predicted the next six changes at all 193 contacts for two openings. A classical wave passes too. <a href="particles-bosons.html#pulse-listeners">Listener test →</a></p>
  <p><strong>What if the charge can go both ways?</strong> On the original loop at radius 7,904, a controller lets clockwise and anticlockwise trips interfere. The sender reports which of two lights comes on. When the rarer light comes on, two neighbours find a pattern in their electric readings that no mixture of ordinary coherent light pulses reproduces on this meter. Keeping a record of which way the charge went removes the effect. A different kind of quantum wave could pass this test too. <a href="particles-bosons.html#circuit-quantum">Two-route experiment →</a></p>
  <p><strong>Does that tell us the number of quanta?</strong> The interference pattern alone cannot. With extra assumptions about the two routes, the sender’s results imply at least a 92.89% chance of one quantum in the selected trials. The selection makes one quantum more likely among the trials kept. It leaves the number of successful emissions per attempt unchanged.</p>
  <p><strong>What did the receiver check on this loop?</strong> Two probes predicted the direction and size of a third probe’s response. When the receiver combined two paths and checked whether the radiation was gone, the results gave a separate lower bound of 88.84% for one quantum in the calibrated wave shape. For unknown shapes that bound falls to 0.276%. <a href="particles-bosons.html#electric-direction">Compare the three probes and the blank</a></p>
  <p><strong>Which way does the energy go?</strong> Across one bridge the two pulses give opposite signs in a short comparison. Over a longer interval the model predicts both carry energy into the same group of loops. This leaves their polarization open. <a href="particles-bosons.html#signed-flow">Follow the energy</a></p>
  <p><strong>Can launch timing change the wave?</strong> Combining 512 possible launch times on one loop reproduces the second pattern. The charge stays near home, yet the receivers can tell the experiment has started before the last chance to send. <a href="particles-bosons.html#home-timing">Check the timing</a></p>
  <p><strong>What if the frequencies agree?</strong> Combining 103 charged routes produced another pattern with the same share at each frequency. The receivers could tell them apart. To test polarization we also need to know whether both waves travelled in the same direction. <a href="particles-bosons.html#same-frequencies">Compare the two sends</a></p>
  <p><strong>How can silence tell us which wave arrived?</strong> Two loops cancel the expected wave. A different wave can break the silence. Tests at two times cover all other one-quantum patterns in the 103 connected loops. Together with the positive count, they give at least 91.05% probability of one quantum in the predicted wave on selected simulated trials, assuming a calibrated vacuum and coherent control. <a href="particles-bosons.html#receiver-coverage">See the three extra settings</a></p>
  <p><strong>Could the receiver simply be turned?</strong> Turning two dials can move a signal from one to the other. It cannot account for the simulated count if both polarizations return equally strongly at every delay. A detector that favours one direction needs a separate check. <a href="particles-bosons.html#turning-receiver">Check both dials</a></p>
  <p><strong>Why does the camera matter?</strong> Light can vibrate in two sideways directions. The 188 open loops cannot reproduce the whole measured pulse in two independent directions with the same timing and no mixing. A camera that favours one direction might miss the other. <a href="particles-bosons.html#delay-pair">Check the returning signal</a></p>
  <p><strong>Can we count one quantum without assuming the shape of the wave?</strong> A simulated detector combines 100 loops and checks when the radiation disappears. With a calibrated vacuum and precise control of the routes, it gives at least 91.12% probability of one quantum on selected trials. <a href="particles-bosons.html#matched-count">See how the count works</a></p>
  <p><strong>What if both signals arrive together?</strong> One listener across a small sphere sees two equally strong responses at the same time. A neighbour sees unequal strengths. One wave spreading around the sphere explains both readings. <a href="particles-bosons.html#opposite-receiver">Compare the neighbours</a></p>
  <p><strong>What would two polarizations look like?</strong> Light can oscillate in two independent sideways directions while travelling the same way. Two different loops sent distinct signals, but one shared reading predicted both histories along the tested route. <a href="particles-bosons.html#two-circuits">Check the arrival times</a></p>
  <p><strong>Which clock dates the arrival?</strong> Two receivers measure equal return times for a neutral marker. Their electric signals arrive one interval apart because the routes cross different numbers of field loops. <a href="particles-bosons.html#signed-flight">Compare the clocks</a></p>
  <p><strong>Can the receivers check the count independently?</strong> A separate experiment on three other faces at radius 7,904 used a source signal to select trials. Under its detector assumptions the probability of exactly one quantum in three selected patterns of vibration was at least 92.29% at 99% confidence. The counters inferred this from electric readings on a different preparation. <a href="particles-bosons.html#one-quantum">Counting experiment →</a></p>`;
}
function recentComparison(id) {
  if (id === 'photon')
    return '<p><strong>What survives an equal visit?</strong> Compare <a href="particles-leptons.html#whole-opening">the whole opening</a>. Try <a href="particles-leptons.html#terminal-line">one final reading</a>. Count <a href="particles-leptons.html#local-current">one trapped quantum</a>. Test <a href="particles-leptons.html#material-signal">one reported sign</a>. Try <a href="particles-leptons.html#both-parities">a private stopping time</a>. Compare <a href="particles-leptons.html#clocked-impulses">two possible launch times</a>. Let <a href="particles-leptons.html#receiver-first">the receiver finish first</a>. Ask about <a href="particles-leptons.html#two-returns">two joint signs</a>. Compare <a href="particles-leptons.html#public-signal">the public launch</a>. Test <a href="particles-leptons.html#private-signal">a private launch</a>. Keep <a href="particles-leptons.html#ordinary-signal">every opening outcome</a>. Try <a href="particles-leptons.html#local-input">one electric kick</a>. Test <a href="particles-leptons.html#local-copies">one distant pair of meters</a>. Compare <a href="particles-leptons.html#selection-free">two copies at different ages</a>. See what <a href="particles-leptons.html#passive-origin">one opening and a return</a> can launch. Identify <a href="particles-leptons.html#blind-origin">a hidden launch</a>. Check <a href="particles-leptons.html#source-resolve">which end sent the packet</a>. Can <a href="particles-leptons.html#local-flight">one remote contact</a> count the packet? Can <a href="particles-leptons.html#paired-receiver">two launches</a> supply their own reference? Can a <a href="particles-leptons.html#binary-packet">single click test</a> identify the moving packet? Exchanging the two ends between <a href="particles-leptons.html#equal-visit">equal waits</a> cancels a phase. The receiver can check how a single quantum travels.</p><p><strong>Can a changing signal stay local?</strong> At <a href="particles-leptons.html#confined-birth">26 shared openings</a>, changing one outcome keeps the entire difference on two faces. A nearby control reaches outside. <a href="particles-leptons.html#local-transfer">Three local readings</a> tell a transfer from a nearby disturbance.</p><p><strong>What changed at the receiver?</strong> In a separate <a href="particles-leptons.html#two-ends">material comparison</a>, two launch sites give identical terminal charge distributions. The first signed contact distinguishes them.</p><p><strong>Can a second pair catch the signal?</strong> Two <a href="particles-leptons.html#staggered-reception">receivers with different opening times</a> recover a quantum correlation with a stationary source.</p><p><strong>Can a stationary charge share a lasting signal with radiation?</strong> The <a href="particles-leptons.html#joint-birth">outside readings</a> pass all 21 joint tests on the full array after an ordinary opening.</p><p><strong>What do the listeners learn from each trial?</strong> Pooling the electric readings lets the listeners <a href="particles-leptons.html#single-sign">guess a private sign</a>. A <a href="particles-bosons.html#pulse-scale">visit lasting one record</a> helps calibrate the wave. On the nine-member tests the <a href="particles-quarks.html#energy-reference">meter alone cannot power the selected split</a> and <a href="particles-quarks.html#invariant-recoil">which group moves farther changes with the wait</a>.</p>\n' +
      "<p><strong>How do you count one wave packet?</strong> On fresh copies, 26 pairs of listeners compare electric readings at four consecutive waits. The predicted one-quantum signal matches over 97.23% of successful launches. Only 0.07337% of preparations pass the source checks. <a href=\"particles-leptons.html#electric-count\">Check the controls →</a></p>\n<p><strong>What can a meter change?</strong> The information it keeps about work can change a <a href=\"particles-quarks.html#work-record\">split group’s signal</a>. Counting a companion can reverse <a href=\"particles-quarks.html#integer-balance\">which group costs more</a>. A one-record uncertainty can imitate <a href=\"particles-bosons.html#price-spectrum\">weaker coupling</a>.</p>\n" +
      '<p><strong>Can light carry a signal when all the charges return?</strong> On a complete small sphere, two neighbours compare the wave to a reference seven links away. The agreement beats what a sender could achieve by measuring the input and sending a replacement. About 0.073% of prepared triples pass both selection steps. <a href="particles-leptons.html#charge-release">Check the source and receiver →</a></p>\n<p><strong>What if the wave spreads out?</strong> On a complete small sphere, one test counted quanta and another recognized the moving pattern. Together they found one quantum in the predicted pattern on at least 98.63% of selected launches at 99% confidence. A signal from the source selected those launches before the wait. <a href="particles-bosons.html#quantum-flight">Follow the packet →</a></p>\n<p><strong>Can a fading pattern predict a later signal?</strong> Two measurements of how clearly waves interfere predicted six reversals in the charge readings. Extra noise can imitate a stronger interaction, so the observers also checked a phase at another pair. <a href="particles-bosons.html#visibility-scale">Compare the waits →</a> · <a href="particles-bosons.html#noise-control">Change the noise →</a></p>';
  if (id === 'charged-leptons')
    return '<p><strong>What changes the cost of crossing?</strong> Follow <a href="particles-bosons.html#source-scale">a moving colour</a>. Test <a href="particles-bosons.html#phase-response">an extra phase</a>. Compare <a href="particles-bosons.html#intrinsic-work">two visitors</a>. Check <a href="particles-bosons.html#charge-clock">a clock set by charge</a>. Check <a href="particles-bosons.html#phase-scale">a hidden phase</a>. Try <a href="particles-bosons.html#closed-price">a transfer at fixed work</a>. Compare <a href="particles-bosons.html#local-threshold">two rates across a threshold</a>. Test <a href="particles-bosons.html#delayed-work">a rare burst</a>. Try <a href="particles-bosons.html#private-transfer">one private reversal</a>. Compare <a href="particles-bosons.html#dressed-scale">two joint transfers</a>. Compare <a href="particles-bosons.html#ordinary-scale">silent trials and work</a>. Check <a href="particles-bosons.html#dynamic-scale">the cheapest active opening</a>. Compare <a href="particles-bosons.html#charge-probe">two charge returns</a>. Test whether <a href="particles-bosons.html#free-response">a missing quantum means absorption</a>. Measure <a href="particles-bosons.html#charge-origin">the cost of a charged source</a>. Compare the <a href="particles-bosons.html#charged-standard">lowest charge patterns</a>. Try <a href="particles-bosons.html#scale-response">reversing the order of two readings</a>. Check <a href="particles-bosons.html#charged-edge">which charge outcome costs least</a>. Check <a href="particles-bosons.html#three-openings">three openings</a> when two local signals fade. Compare a <a href="particles-bosons.html#port-delay">delayed pulse</a> in two outputs. A <a href="particles-bosons.html#free-crossing">nearby opening</a> changes a probe’s price during a free wait. Counting the magnetic work changes the comparison.</p><p><strong>What links the probes?</strong> A <a href="particles-bosons.html#mediated-price">third charge</a> changes the price only with a controlled operation. Two ways of reading the same experiment give different half points.</p><p><strong>What sets the half point?</strong> At a <a href="particles-bosons.html#incident-response">contact that feels the wave</a>, the half point moves when the clock spacing changes at fixed radius.</p><p><strong>Does the price depend on the incoming wave?</strong> A <a href="particles-bosons.html#crossing-price">visitor on a bridge</a> detects the wave on the approach. The crossing itself is insensitive.</p><p><strong>What if the charge has two possible locations?</strong> The <a href="particles-bosons.html#released-radius">measured width</a> predicts which joint probe signal fades first.</p><p><strong>Can the experimenter move the apparent change in strength?</strong> A charge gives the same beat on an undisturbed contact. In a separate test, changing when it swaps sides moves the halfway point fivefold. <a href="particles-bosons.html#free-scale">Check the timing →</a></p>\n<p><strong>What if the charge stays put?</strong> On simulated copies, five neighbours measure the extra energy in the field around a group of charges. Adding one more loop can change their answer. Two neighbours can also undo a repair to measure what changes when the charge moves. Moving another charge reverses the sign. Two independent moves release twice as much energy as one. Both comparisons already contain the charge. <a href="particles-leptons.html#quiet-charge">Move a charge without a new wave.</a> <a href="particles-leptons.html#charge-trapped">Watch a charge leave its wave behind.</a> <a href="particles-leptons.html#charge-inertia">Add energy to the loop.</a> <a href="particles-leptons.html#stationary-probes">Leave the charges in place.</a> <a href="particles-leptons.html#reverse-delivery">Separate the pulse from the delivery.</a> <a href="particles-leptons.html#empty-arrival">Check an empty receiver.</a> <a href="particles-leptons.html#charge-circuit">Count the charge around a loop.</a> <a href="particles-leptons.html#screened-pair">Two separate groups double the field cost.</a> <a href="particles-leptons.html#charged-reference">Its rest energy needs an independent reference.</a> <a href="particles-leptons.html#charged-walls">Can a pattern carry a whole charge?</a> <a href="particles-leptons.html#charged-support">Compare the five layouts →</a></p>\n<p><strong>Can light tell us which lepton arrived?</strong> On copies of the Level 202 contacts, a change in the colour of light tells us how much extra electric energy a trip costs. Even the original double gives the same answer. The pulses that move the charge can also give energy to the light. <a href="particles-leptons.html#charged-light">Check the three trips →</a></p>\n<p><strong>Can one charge affect a second pair while both stay put?</strong> Yes. On the small sphere, the electric signal changed how two paths added together at the detector. Reading which path the charge took erased the effect. The same electric coupling explained the whole comparison. <a href="particles-leptons.html#released-onset">Compare the two pairs →</a></p>\n<p><strong>Can the receiver recover the phase?</strong> On a small sphere the receiver could tell which end held a charge. To check the phase, the sender kept a private record and shared one yes or no answer at the end. <a href="particles-leptons.html#same-load">Try withholding the answer →</a></p>';
  if (id === 'neutrinos')
    return '<p><strong>Which end became neutral?</strong> Quiet neighbours can answer for 463 of 481 repairs on one Level 202 opening. Knowing where the product formed leaves its mass and later arrival open. <a href="particles-leptons.html#quiet-witness">Check the witnesses →</a> · <a href="particles-leptons.html#collective-relay">Can a relay copy the signal? →</a></p>';
  if (id === 'up-type' || id === 'down-type')
    return '<p><strong>Can separation cost work along the way?</strong> Locate <a href="particles-quarks.html#collective-charge">six charges</a> and test <a href="particles-quarks.html#upper-cost">a neutral price</a>. Follow <a href="particles-quarks.html#free-groups">three groups</a> and compare <a href="particles-quarks.html#recoil-account">the price of the nine</a>. Check <a href="particles-quarks.html#passive-groups">two isolated nines</a> and <a href="particles-quarks.html#group-inertia">moving all nine</a>. Check <a href="particles-quarks.html#protected-route">an exchange</a> and <a href="particles-quarks.html#bare-reference">the receiver’s work</a>. Test <a href="particles-quarks.html#neutral-identity">a neutral replacement</a> and <a href="particles-quarks.html#stock-price">a compensated price</a>. Let <a href="particles-quarks.html#mobile-partner">the companion move</a> and <a href="particles-quarks.html#partner-reference">measure its contribution</a>. Test <a href="particles-quarks.html#carried-groups">a whole group</a> and <a href="particles-quarks.html#boundary-recoil">work at its boundary</a>. Compare <a href="particles-quarks.html#relocation-work">identical bookings</a> and <a href="particles-quarks.html#relative-motion">a reversal</a>. Check <a href="particles-quarks.html#material-loss">a missing member</a> and <a href="particles-quarks.html#independent-offset">the companion reference</a>. Test <a href="particles-quarks.html#isolated-groups">an isolated split</a> and <a href="particles-quarks.html#isolated-response">one local comparison</a>. Ask <a href="particles-quarks.html#missing-colours">which colour is missing</a>. Use <a href="particles-quarks.html#colour-selection">three local comparisons</a> and <a href="particles-quarks.html#ordinary-mass">two clocks</a>. Compare <a href="particles-quarks.html#field-tags">two ordinary repairs</a> with <a href="particles-quarks.html#sharp-reference">a distant return</a>. Check the <a href="particles-quarks.html#sharp-floor">first separating exchange</a> and <a href="particles-quarks.html#opposite-work">who pays for it</a>. Compare <a href="particles-quarks.html#shared-phase">three independent signs</a> and <a href="particles-quarks.html#paired-mass">paired prices</a>. Use <a href="particles-quarks.html#free-interaction">three phase comparisons</a> to locate the nine and <a href="particles-quarks.html#common-origin">nine clocks</a> to compare their prices. Follow <a href="particles-quarks.html#bounded-drive">the supply through every exchange</a> and check the <a href="particles-quarks.html#release-standard">response to a pulse</a>. Try <a href="particles-quarks.html#common-motion">moving all nine together</a> and <a href="particles-quarks.html#common-response">measuring their joint response</a>. Compare <a href="particles-quarks.html#intact-release">a different nine</a> and <a href="particles-quarks.html#recoil-reference">two mass standards</a>. Check <a href="particles-quarks.html#radiation-price">who can pay</a> and whether <a href="particles-quarks.html#equal-return">the return has a fixed price</a>. Compare the <a href="particles-quarks.html#first-change">first change of charge</a> with and without a supply. Check the <a href="particles-quarks.html#free-barrier">largest intermediate cost</a> even when the final cost vanishes. Include every companion in the <a href="particles-quarks.html#common-rest">price of the final products</a>.</p><p><strong>What can move together?</strong> A <a href="particles-quarks.html#local-exit">six-seam operation</a> can separate three groups. Moving the nine <a href="particles-quarks.html#rest-response">out and back</a> leaves radiation that depends on the timing.</p><p><strong>Could the groups separate?</strong> <a href="particles-quarks.html#separation-limit">Equal-energy splits</a> can lose a local signature. A separate test finds that <a href="particles-quarks.html#outside-return">distant returns</a> still affect the price.</p><p><strong>Which group stayed together?</strong> Two settings <a href="particles-quarks.html#three-identities">identify the same three groups</a> even after a controlled split. A <a href="particles-quarks.html#whole-transfer">conversion meter</a> can gain or lose energy depending on where it sits.</p><p><strong>Does the drive matter?</strong> A <a href="particles-quarks.html#finite-delivery">large finite supply</a> can power a selected split. On a separate ring the <a href="particles-quarks.html#released-ranks">released group</a> keeps a joint phase while its positions stand still.</p><p><strong>Can a group go quiet?</strong> After reading every charge, a controller can guide three neutral examples apart within their original field budget. A longer listening path still picks up a signal. <a href="particles-quarks.html#silent-exit">Trace the three deliveries →</a></p>\n<p><strong>Do the nine sites weigh more when neutral?</strong> Their internal interaction costs more when neutral. The whole field with the outside helper costs less. Neither reading settles the mass. <a href="particles-quarks.html#common-reference">Include the helper →</a></p>\n<p><strong>How hard is it to pull the groups apart?</strong> On a small sphere, observers read all nine charges and then controlled the exchanges. With the outside probe fixed, the field work budget allowed every positive arrangement to split. Eleven of 81 neutral arrangements resisted. <a href="particles-quarks.html#unconditional-breakup">Trace the routes →</a></p>\n<p><strong>Which body is harder to move?</strong> In a separate Level 202 test, the neutral group resisted a push more. A guide kept both groups together and could take some of the push. Their free masses remain unknown. <a href="particles-quarks.html#independent-mass">Check the recoil →</a></p>\n<p><strong>Would forgetting the route restore the signal?</strong> Even perfect erasure leaves the signal too weak after a low-cost split in one round. A separate four-site test asks how many different labels survive every swap. <a href="particles-quarks.html#coherent-exit">Check the breakup →</a> · <a href="particles-quarks.html#charge-multiplicity">Count the labels →</a></p>';
  return '';
}
function makeGuide([id, g]) {
  const peers = data.particles.filter((p) => p.group === id);
  const links = [
    ['Experiment', g.experiment],
    ['Catalogue', 'catalogue.html#species/' + id],
  ];
  if (g.related) links.push([id === 'photon' ? 'Pulse controls' : 'Charge controls', g.related]);
  if (g.footprint)
    links.push([
      'Archive · ' + g.footprint,
      'catalogue.html?run=' + data.referenceRun + '&id=' + g.footprint,
    ]);
  if (g.receipt) links.push(['Readings ↓', g.receipt]);
  if (g.paper) links.push(['Preparation ↗', data.research + g.paper]);
  links.push(['Standard Model ↗', 'https://home.cern/science/physics/standard-model/']);
  if (id === 'photon')
    links.push(['Speed of light ↗', 'https://www.einstein-online.info/en/explandict/speed-of-light/']);
  if (id === 'higgs') links.push(['Higgs field ↗', 'https://home.cern/science/physics/higgs-boson']);
  return `<article id="${id}" class="group-guide">
<header><p class="technical">Level 202 &nbsp; / &nbsp; Vibe ${g.vibe}/5 · ${esc(data.scale[g.vibe])}</p>
<h2 tabindex="-1">${esc(g.title)}</h2><p class="roster">${peers.length === 1 ? symbol(peers[0]) : peers.map((p) => esc(p.name)).join(' · ')}</p></header>
<h3>What makes this special?</h3><p>${esc(g.special)}</p>
<h3>What does it represent?</h3><p>${esc(g.role)}</p>
<h3>How could this arise in OPH?</h3>
<ol class="steps">${g.steps.map((s) => '<li>' + esc(s) + '</li>').join('')}</ol>
<section class="finding"><h3>What did the observers find?</h3><p class="scope">${esc(g.scope)}</p><p>${esc(g.finding)}</p>
<details><summary>Experiment and other explanations</summary><p>${esc(g.evidence)}</p><p>${esc(g.alternative)}</p></details></section>
${id === 'photon' ? pulse() + '\n' : ''}${recentComparison(id)}
<h3>${peers.length > 1 ? 'How could we tell them apart?' : 'What would make the case stronger?'}</h3>
${peers.length > 1 ? '<p>These names share one lead. Each needs a further test.</p>' : ''}
<dl class="targets">${peers.map((p) => '<div><dt><a href="standard-model.html#' + p.id + '">' + esc(p.name) + '</a></dt><dd>' + esc(p.test) + '</dd></div>').join('')}</dl>
<nav class="sources" aria-label="${esc(g.title)} evidence">${links.map(([name, url]) => '<a href="' + esc(url) + '">' + esc(name) + '</a>').join('')}</nav>
</article>`;
}
function replaceBlock(html, label, body) {
  const marker = '<!-- ' + label + ' -->',
    end = '<!-- end ' + label + ' -->';
  const before = html.indexOf(marker),
    after = html.indexOf(end);
  if (before < 0 || after <= before) throw Error('Missing ' + label + ' boundaries');
  return html.slice(0, before + marker.length) + '\n' + body + '\n' + html.slice(after);
}
export function render(html) {
  return replaceBlock(
    html,
    'particle rows',
    [...data.particles]
      .sort((a, b) => data.groups[b.group].vibe - data.groups[a.group].vibe)
      .map(makeRow)
      .join('\n'),
  );
}
export function renderGuide(html) {
  const groups = Object.entries(data.groups);
  const links = groups.map(([id, g]) => '<a href="#' + id + '">' + esc(g.title) + '</a>').join('\n');
  return replaceBlock(
    replaceBlock(html, 'guide links', links),
    'group guides',
    groups.map(makeGuide).join('\n'),
  );
}
if (fileURLToPath(import.meta.url) === process.argv[1]) {
  for (const [file, build] of [
    [path, render],
    [guidePath, renderGuide],
  ]) {
    const source = readFileSync(file, 'utf8'),
      next = build(source);
    if (process.argv.includes('--verify')) {
      if (source !== next)
        throw Error('Update ' + file.pathname + ' with node tools/build-particle-table.mjs');
    } else writeFileSync(file, next);
  }
  console.log(
    data.particles.length +
      ' individual particle entries from ' +
      Object.keys(data.groups).length +
      ' candidate groups.',
  );
}
