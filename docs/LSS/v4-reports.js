import {lineText,loadGaps,beatURL} from './v4-gap.js';
import {decodeHistory} from './v4-player-kernel.js';
import {catalogue} from './v4-catalogue.js';
import {files,root as cdn,pin} from './v4-archive.js';
const archive = 'https://floatingpragma.ai/experiments/lss202-data.html?law=v4';
const research = 'https://github.com/FloatingPragma/observer-patch-holography/blob/1cf30cde26ec10b74989bfb8c8936a90a51951cb/model/candidate_laws/reciprocal_seam_v4/openwave/slice202/';
const records = new URL('./data/reciprocal_seam_v4/long_13952.json', import.meta.url);
const groups = {catalogue: 'Earlier examples', interior: 'Earlier journal search', beyond: 'Extended journal search', prefix: 'First eligible rows'};
const titles = {
  catalogue: 'Level 202 excitation catalogue',
  journal: 'Seven notebooks and a moving triple',
  spheres: 'Complete settlements through Level 13',
  slice: 'What observer 0 heard in 13,952 ticks',
  particles: 'Particle identifications remain open',
  replays: 'Explore the new histories',
  instruments: 'Compare the recorded signals',
  evidence: 'The evidence for each comparison'
};

export async function show(root, page, node, carryLaw, filename = location.pathname.split('/').pop()) {
  // Legacy ?law links can use this renderer while the static shells roll out.
  const legacy=root.closest('.law-empty');
  if(legacy){
    legacy.classList.remove('law-empty');
    legacy.removeAttribute('role');
    legacy.removeAttribute('aria-live');
    legacy.replaceChildren(root);
    if(page==='replays'||page==='particles'){
      const {mount}=await import('./v4-views.js');
      return mount(root,{section:page,page:filename});
    }
  }
  const p = text => node('p', text);
  const link = (text,href) => node('a', text, {href});
  const note = (title, description, text, href) => {
    const details = node('details');
    details.append(node('summary', title), p(description), link(text, href));
    root.append(details);
  };
  document.head.append(node('link', null, {rel:'stylesheet',href:new URL('./v4-reports.css',import.meta.url)}));
  const title=({
    'native-inspection.html':'Read two neighbouring observers',
    'observer-records.html':'Seven local histories',
    'face-defect.html':'Repair footprints on shared faces',
    'propagation.html':'When did a signal arrive?',
    'ensembles.html':'Repeat the comparison on fresh copies'
  })[filename] || titles[page];
  document.title=title+' · Reciprocal Seam v4 · Large Defect Collider';
  root.replaceChildren(node('h1', title));
  const fmt=n=>n.toLocaleString('en-US');
  const local=(label,path)=>link(label,carryLaw(path));
  const player=(home,field=0)=>carryLaw('./?law=reciprocal_seam_v4&home='+home+'&field='+field+'&step=3');
  if (page==='catalogue') {
    await catalogue(root,carryLaw);
    root.append(node('h2','What can a second receiver distinguish?'));
    root.append(p('The transfer and field tests use two windows of this cut. Each experiment separates the archived source from follow-up readings on matched copies.'));
    const tests=node('nav',null,{'aria-label':'Level 202 comparisons'});
    tests.append(local('A positive third','particles-quarks.html#v4-single-transfer'),local('A silent booking','particles-leptons.html#v4-probe'),local('A distant field reading','particles-bosons.html#v4-remote-field'),link('Source audit (JSON)',new URL('observer-audit.json',files).href));
    root.append(tests);
    root.append(node('h2','What reached observer 0?'));
    root.append(p('Observer 0 heard opposite initial loads from 15,317,396 enrolled pairs. In 3,128,194 cases the neighbours’ own comparison was quiet. At least one neighbour’s load had changed by the time they met. A report sent from home cannot tell us the result of a later meeting.'));
    root.append(p('12,189,202 comparisons were strict. Of those, 6,092,292 wrote a nonzero electric transfer on the matched electric trial. All 2,193,949 pairs comparing first at both ends were strict.'));
    root.append(link('See the census, local witnesses and quiet controls', research+'census.md'));
  } else {
    root.append(p('The common primary repair gives observer 0 reports from 284,099,809 homes including its own. On the Level 202 cut the notebook remains open. A tick adds a batch of reports to one receiver’s history.'));
  }
  const nav = node('nav',null,{'aria-label':'v4 results'});
  if (page !== 'catalogue') nav.append(local('All comparisons','catalogue.html'));
  if (page !== 'journal') nav.append(link('Experiment journal',carryLaw('journal.html')));
  nav.append(link('Seven histories',archive+'#notebook'),link('Compare releases',archive+'#exchange'),link('Downloads',archive+'#v4-files'));
  nav.append(local('Replay a triple','./'),local('Particle candidates','standard-model.html'));
  root.append(nav);
  if(['instruments','slice','spheres','journal','evidence'].includes(page)){
    const tools=node('nav',null,{'aria-label':'Other readings'});
    for(const [key,label] of Object.entries({'spheres':'Spheres','slices':'Slice','observer-records':'Local histories','native-inspection':'Inspect a home','face-defect':'Shared faces','ensembles':'Fresh copies','propagation':'Arrival order','evidence':'Evidence'}))
      tools.append(local(label, key+'.html'));
    root.append(tools);
  }
  const runs=await (await fetch(new URL('runs.json',files))).json();
  if(runs.manifest_sha256!==pin)throw Error('Wrong campaign');
  if (page==='spheres') {
    root.append(node('h2','Finished sphere histories'));
    for(const r of runs.spheres){
      note('Level '+r.level+' · '+fmt(r.owners)+' observers',r.scope==='all'
        ?'Every observer’s journal is available. The minimum, median and maximum productive local updates were '+r.ticks.map(fmt).join(', ')+'. The primary record includes '+fmt(r.strict)+' strict repairs.'
        :'The settlement and component census cover the sphere. Observer 0 received reports from '+fmt(r.origins)+' homes in '+fmt(r.ticks)+' productive updates. Its next check at '+fmt(r.seal)+' sealed the journal.',
        r.scope==='all'?'Download all journals':'View the run manifest',cdn+r.path);
    }
  }
  if(page==='slice'||filename==='propagation.html') {
    if(filename==='native-inspection.html'||filename==='face-defect.html') {
      const f=filename==='face-defect.html';
      root.append(p(f?'Trace repairs across their shared native faces. Choose a class and a footprint, then open the anchor pair and follow its three slots.':'Read a pair at a native home offset. Compare the two ports, the decision, the opening loads and the electric changes.'),
        local(f?'Explore all 104 classes':'Read both ends of a recorded comparison','catalogue.html'+(f?'#v4-shapes':'?offset=1358981654&slot=0#v4-find')));
    }
    root.append(node('h2','Whose clock is this?'),p('The first home entry is tick zero for that receiver. Each productive update adds a batch of initial reports. Later arrivals extend this history. They do not date a repair at another home. Select a receiver to inspect the last certified batch.'));
    for(const r of runs.histories){
      const title=r.receiver===1597151118?'Observer 0 · '+r.receiver:'Home '+r.receiver;
      note(title+' · '+fmt(r.productive_ticks)+' updates',fmt(r.origins)+' origins including home. The largest batch held '+fmt(r.peak)+' reports. The final batch held '+fmt(r.last_arrivals)+'.','Open this history',archive+'&receiver='+r.receiver+'&tick='+r.productive_ticks+'#notebook');
    }
    root.append(link('How to compare the arrival order',research+'ranges_relax.md'));
  }
  if(page==='instruments'){
    root.append(p('Playback uses the same exchange rule at every prepared visit. A visitor can choose the history, field, count and detector. One count is one local comparison opportunity. Two consecutive counts form a sweep.'));
    root.append(node('h2','Choose a comparison'),p('On identical copies, change one detector or one preparation. The player computes terminal probabilities from the registered exchange. The marked control keeps a record of the placement after each visit.'));
    const a=1358981654;
    note('Electric change','Compare a source with its neighbour and check that the inverse returns the primary value. A nonzero change can cancel a previous reading.','Inspect a local pair',carryLaw('catalogue.html#v4-find'));
    note('Negative charge at B','In a prepared copy with the gate at zero, B reports the negative charge with probability 62.12% at count three.','Measure charge',player(a));
    note('Presence at B','An occupied neutral destination and an empty one can both report zero charge. Ask for occupancy on a separate copy.','Measure occupancy',player(a)+'&detector=occupied');
    note('Neutral occupancy at B','At count twenty, subtract negative probability from occupancy. With the same release clock the twelve possible histories differ by more than 2.379 percentage points. This needs repeated trials.','Compare the neutral reading',player(1442341204).replace('step=3','step=20')+'&detector=upper');
    note('Exchange sign','At count two the odd probability on A–B is 46.88%. Compare the same count with the marked control.','Compare the signs',player(a).replace('step=3','step=2')+'&detector=odd');
    note('Timing check','On A 1442341204 at field zero the first two visits admit an exposure 2.99438 times as long. At count three that rival predicts 58.51% odd on A–B. The registered rule gives 46.24%. The marked control in the player tests a separate question.','Check the registered value',player(1442341204)+'&detector=odd');
    note('Sensitivity to the starting field','Change the A–B starting link from zero to −1 while keeping the recorded opening. Compare the two curves at the same count.','Try the second field',player(a,-1));
    note('Rest energy','Measure motion from a sequence of displacements and compare phase on identical launches. A common offset per conserved constituent cancels from this comparison. The catalogue leaves absolute rest energy unresolved.','Read the two-speed comparison',research+'../transfer/action.md');
    root.append(local('Compare all 39 experimental preparations','catalogue.html#v4-sample'));
  }
  if (page === 'catalogue') {
    const response = await fetch(records);
    if (!response.ok) throw new Error('Missing archive');
    const data = await decodeHistory(await response.arrayBuffer());
    const lines = await loadGaps();
    root.append(node('h2','39 prepared experiments',{id:'v4-sample'}));
    root.append(p('These 39 examples use 117 distinct homes from the common settlement. Twenty triples lie entirely beyond the earlier cut. The selection is deliberate. Its proportions do not estimate particle frequencies.'));
    root.append(p('Open an example to compare three initial readings with later local evidence. A and H repair a disagreement. A and B have a quiet contact. Each linked tick opens the whole batch observer 0 received. The two release histories are predictions on fresh copies with supplied gate settings.'));
    root.append(p('Receiver B compares the probability of a vacancy with the probability of a neutral upper. Subtract twice the occupied reading from one plus the negative reading. Across the 12 distinct histories, the predicted relative frequency is visible in two separate windows of 1,024 sweeps each. An extra price per conserved upper remains invisible.'),
      link('Download the stationary lines and controls',beatURL.href));
    const select = node('select',null,{id:'v4-selection'});
    select.append(node('option','All 39 triples',{value:'all'}));
    for (const [key,label] of Object.entries(groups)) select.append(node('option',label,{value:key}));
    const filter = node('label','Selection ');
    filter.append(select);
    const list = node('div',null,{id:'v4-triples'});
    const result = p('');
    result.setAttribute('aria-live','polite');
    root.append(filter,result,list);
    function render() {
      list.replaceChildren();
      for (const ex of data.examples) {
        if (select.value !== 'all' && select.value !== ex.group) continue;
        const item = node('details');
        item.append(node('summary', 'A '+ex.owners[0]+' · '+groups[ex.group]));
        for (const [i,home] of ex.owners.entries()) {
          const [tick,slot,load] = ex.arrival[i];
          const row = p('AHB'[i]+' · '+home+' · initial load '+load+' · incoming slot at observer 0 · '+slot+' · ');
          row.append(link('tick '+tick.toLocaleString('en-US'),archive+'&tick='+tick+'#notebook'));
          item.append(row);
        }
        item.append(p('On the booked A–B comparison the electric changes in thirds were '+ex.booked.join(' and ')+'.'));
        const choices = p('Compare the prepared release · ');
        for (const [i, title] of ['setting 0','setting −1'].entries()) {
          if (i) choices.append(' · ');
          choices.append(link(title,player(ex.owners[0],-i)));
        }
        item.append(choices);
        for(const name of ex.panels){
          const line=lines[name], [early,late]=line.readings;
          item.append(p('Setting '+line.f+' · '+lineText(line)+'. Early and late amplitudes '+early.amplitude.toFixed(5)+' and '+late.amplitude.toFixed(5)+'.'));
        }
        item.append(local('Read A and H directly','catalogue.html?offset='+ex.owners[0]+'&slot='+ex.birth[1]+'#v4-find'),p('Stored histories · '+ex.panels.join(' and ')));
        item.dataset.home=ex.owners[0];
        if(ex.owners.includes(Number(new URL(location.href).searchParams.get('home'))))item.open=true;
        list.append(item);
      }
      result.textContent = list.childElementCount+' examples · native offsets';
    }
    select.onchange = render;
    render();
    root.append(link('Download the records, preparations and controls (JSON)',records.href));
  } else if (page === 'journal' || page === 'evidence') {
    root.append(node('h2','13 December 2026'));
    const route='https://github.com/FloatingPragma/observer-patch-holography/blob/e6fc51467d67b4af51a95116e3d1652b271af96c/model/candidate_laws/reciprocal_seam_v4/openwave/';
    const markerStudy = 'https://github.com/muellerberndt/large-defect-collider/blob/main/science/reciprocal_seam_v4/MARKERS.md';
    note('Can a vacancy record distinguish two equal charges?', 'On matched copies a field reversal separates two negative-input predictions. At zero charge the same detector provably loses the distinction for every sequence on these two bridges.', 'Compare the lepton controls',carryLaw('particles-leptons.html#v4-equal-charge'));
    note('Can the positive third pass an occupancy test?', 'An extra detector is available on 1,182 of the 1,239 fractional bookings. All three compatible sharp inputs give the same occupancy response. A second comparison varies a supplied reference at fixed charge.', 'Inspect the fractional trials',carryLaw('particles-quarks.html#v4-fractional-probe'));
    note('When does a distant field reading cancel?', 'After a silent first comparison, 77 pairs respond on the second and 24 remain silent despite a nonzero source. A scalar circulation calculation agrees on all tested pairs.', 'Compare source and receiver',carryLaw('particles-bosons.html#v4-delayed-field'));
    note('Where did the 39 preparations come from?', 'An independent read matched 164,592 local triples to observer 0’s journal, including 12,113 missing home reports. Eleven earlier bookmarks retain their radius 7,904 fingerprints alongside the new row numbers and fingerprints for radius 13,952. The signs and selected arrivals agree.', 'Check the two audits',markerStudy+'#two-checks-on-the-catalogue');
    note('Can a separate receiver detect the field change?', 'Across two Level 202 windows, 818 pairs have a measured circulation difference and 844 have a strict opening with zero change. On matched copies one field step predicts opposite changes of magnitude e/9 at the separate receiver pair in every nonzero case. A classical field also gives this response.', 'Open the field test',carryLaw('particles-bosons.html#v4-remote-field'));
    note('Who received a positive third?', 'On 2,048 bookings to vacancies, receivers recorded 1,239 transfers of +e/3. Both ends and every inverse agree. A detector calibrated only for charge leaves the three down-type antiquark flavours tied with other carriers of the same charge.', 'Inspect the measured pairs',carryLaw('particles-quarks.html#v4-single-transfer'));
    note('Can the receiver tell a silent booking from a vacancy?', 'In 19 electrically silent cases and 19 negative controls a separate probe distinguishes a booked arrival from an empty destination on matched copies. One charged case lacks a spare gateway. A delayed charge comparison can also reveal a neutral neighbour, but swapping that neighbour with the vacancy gives the same charge readings.', 'Compare the probes and controls',carryLaw('particles-leptons.html#v4-probe'));
    note('Does a contact phase weigh the particles?', 'The latest comparison uses a calibrated two-stock phase to predict a later four-charge return on a Level 202 guide. Common prices for each conserved stock cancel. The observed phase comparison leaves absolute rest energies open.', 'Compare the two preparations','https://github.com/FloatingPragma/observer-patch-holography/blob/3be1e78ac7d1c7a31e7f2327803d860e1b74f941/model/candidate_laws/reciprocal_seam_v4/openwave/charged_bound/cross_phase.md');
    note('Can the energy balance after four visits?', 'On a Level 1 test of a proposed extension, holders 10, 11 and 13 compare two opposite incoming pulses. They get the same address and exchange readings during four visits, while the field gains differ by 0.0000307 in phase units. A fixed energy for each matter configuration cannot make both totals balance. The pulses become distinguishable at the contacts on the fifth count.', 'Compare the two launches',route+'local_energy/SCHEDULE.md');
    note('Can one distant reading test the energy balance?', 'In a proposed extension on Level 1, a lower charge moves from 10 to 11 on about half the first visits. At 6–20 the signed electric mean follows free propagation for every possible launch. On this chart those two facts rule out conserving the original field energy plus any fixed price on the three address alternatives. The proof uses an identity for every preparation. A few quiet measurements alone could miss a change.', 'Read the one-receiver proof',route+'local_energy/REMOTE.md');
    note('Can a wider interaction pay for a hop?', 'In a separate experiment the charge at 10 can give one quantum to a field and take it back at either contact. The total stays fixed through any change of partner. But trapping that quantum removes a pulse at 6–20. On the original randomized launch fewer than 25.9% return to 10 after four visits, compared with 32.43% for the earlier proposal. This trial changes the field rule and remains experimental.', 'Compare both actions and the lost pulse',route+'local_energy/ISOLATE.md');
    note('Does a delivered signal keep all twelve responses?', 'In two versions of that wider experiment, about one in three launches reaches 11 after four contacts. With a calibrated reference the original detector resolves all twelve directions, counting unsuccessful launches too. Leaving a copy of the input label reduces the count to six. This tests delivery to an existing instrument.', 'Check the arrival and reference controls',route+'local_energy/PORT.md');
    note('Why does the measured cost rise before anything escapes?', 'On a prepared Level 202 guide, observers check whether four charges fit inside seven neighbouring sites. They compare the average cost of seven possible contact settings. At launch it is lower than for any preparation in which the four can never fit. The measured cost rises on the very first count, before any charge can leave the launch interval. Most of the rise comes from changes in neighbouring exchange signs. This comparison cannot supply a conserved breakup energy or a mass for a catalogue entry.', 'Follow the changes at each contact',route+'charged_bound/pump.md');
    note('Why keep two possible routes coherent?', 'On the three-holder release, electric readings alone allow two colours to exchange places completely. Suppose one conserved comparison costs more when the marked colour starts in the middle than when it starts at either end. Within the tested class of independent local exchanges, both contacts must then preserve a coherent mixture of staying and moving if there is any motion. The extra price condition still needs an independent test.', 'See which exchanges the records exclude',route+'onset/choice.md');
    note('Can a probe miss the first resonance?', 'On the four-holder guide one probe sees the first resonance and another misses it. A control preserves the frequencies and all histories starting at one definite position. Start with a coherent spread instead and holder 5 detects the negative charge on 22% of the first sweeps under v4, compared with 45% for the control. A change in the response of this prepared guide does not establish a change in the fundamental coupling.', 'Compare the three delays and the control',route+'threshold_readout/spectral.md');
    note('How can we check the starting field?', 'On fresh Level 1 copies, two different preparations give identical electric readings at the first two stops. At the third, the mean squared difference from the reference at 10–11 is 5.279 for one and 6.331 for the other. Combining the signed readings from all 105 links at three stops tests whether the preparation has the minimum allowed fluctuations. Two contact responses then predict how much interference survives on that preparation.', 'Check the three readings and motion error',route+'influence/ELECTRIC.md');
    note('What does a charge leave behind when it comes home?', 'Observer 10 compares three fresh trials. The charge stays home, travels out and back, or makes that same trip one count later. With a coherent comparison, the delay measures the work left in the field. For 81 schedules the result, including the starting field, agrees with the local electric readings. A rest price paid equally on every trial cancels.', 'Replay the delayed trip',route+'influence/README.md');
    note('Can two contacts predict later motion?', 'In a proposed extension, the field changes where a charge goes next. Two contacts predict a return to holder 10 on 32.43% of trials after four visits for a uniform starting mixture. Ignoring the response gives one third. The extension gains field energy on a separate first visit with no compensating change in the exchange reading. We kept the registered rule unchanged.', 'Inspect the action and energy test',route+'influence/ACTION.md');
    note('Do the same four charges fit in a short stretch?', 'On fresh copies of a neutral group prepared on the Level 202 guide, observers compare exchange signs and charges at both ends. The chance that all four fit in seven consecutive places stays above 71% at each of 84 stops. At the last stop it is 76.51%. Changing the colour symmetry gives 3.97%. This measures a group at chosen stops and leaves its breakup energy unknown.', 'Compare all 84 stops',route+'charged_bound/joint.md');
    note('What distinguishes a quiet visit from a release?', 'On thirteen Level 8 pairs the same initial charge readings allow two different follow-ups. A controller needs one distinguishable choice to keep the pair still or let it move. The release record can carry that choice. The initial report alone leaves the starting time open.', 'Check the release test',route+'onset/switch.md');
    note('Can two separate probes affect one another?', 'The two loops share no edge. A prepared charge on the path between them shifts their joint signal by −0.028204 radians per sweep relative to the mean of four lines. This response depends on the preparation. It leaves open whether the coupling itself changes with scale.', 'Check the two probes',route+'threshold_readout/induced.md');
    note('Which initial reports reached observer 0?', 'Of 164,592 eligible triples, 160,542 have all three loads in this journal. Another 24 have one or two. An absent report can still arrive after the last recorded update. The subsequent release counts belong to separate experiments.', 'Check the arrival directory',route+'rest_reference/arrivals.md');
    note('Can B tell all twelve preparations apart?', 'Several preparations share a frequency. At count twenty, the chance of a neutral upper at B on identical copies distinguishes all twelve with a margin of 1.1 percentage points on each estimate. Recording every position erases the distinction for four pairs.', 'Check the probabilities',route+'rest_reference/discrimination.md');
    note('Can the first visits predict a later frequency?', 'On all 39 selected triples the charge and exchange sign probabilities from two informative visits predict the stationary line at both settings. The calculation uses the short rotation branch and the same exchange during later visits. A common energy offset remains invisible.', 'Reproduce the calibration',route+'threshold_readout/origin.md');
    note('Could the observers miss a longer rotation?', 'At field zero a longer exposure reproduces all four early probabilities and fails the third visit. With the other field, the two contacts give different price magnitudes. Their four probabilities constrain the exchange to 0.78527–0.78552 radians per local count on all six preparations, allowing 0.0001 error per probability and testing up to 1,200 radians. No conversion to seconds follows.', 'Check the exposure test',route+'threshold_readout/branches.md');
    note('Can electric readings restore the neutral motion formula?', 'Two preparations give identical electric distributions but require different corrections to the motion formula. Adding the same function of electric and charge readings fails this comparison. The joint compactness test answers a separate question about how often the group fits in a window.', 'Check the exact contrast',route+'charged_bound/moment.md');
    note('Can we predict a line for every eligible triple?', 'All 164,592 verified openings with the vacant third receiver fall into six classes. Two starting fields per class give twelve conditional histories. The contact order also follows from the load at the quiet comparison.', 'Read the classification and native checks',route+'rest_reference/eligible.md');
    note('Can B resolve a stationary line?', 'For A 1442341204 at zero starting field the line is 0.86217157 radians per two counts. A second field splits a coincident transition. An additive price per upper is invisible in these measurements.', 'Inspect the two windows',route+'rest_reference/README.md');
    note('Does inertia set the measured phase?', 'One velocity and one clock phase predict a stationary comparison on four neutral preparations. Treating the square-root energy as the action generator fails a separate phase test.', 'Check the phase and the velocity',route+'transfer/shell.md');
    note('Does the compact group carry a positive charge?', 'The seven-holder aperture catches all three positive contributions with probability 0.773564. Requiring a unit net charge leaves 0.161244, within 0.001 of the separated control. The full compact group is neutral.', 'Read the charge control',route+'charged_bound/README.md');
    note('How soon can the signs be separated?', 'The sharp charge reports on a prepared quartet agree for a complete sweep. The first difference appears at count eight. Its charged links also break the simpler neutral velocity rule.', 'Check the first difference',route+'charged_bound/parity.md');
    note('Does a larger response mean stronger coupling?', 'A four-holder path gives a nearly 39-fold change in transfer. Correcting with the signs of the same exchanges returns 1/108 throughout nine comparisons. The detector catches a planted 25% change.', 'Read the two-meter comparison',route+'threshold_readout/inverse.md');
    note('What would a charge-only search miss?', 'Among 12,501,370 strict repairs, the electric reading is zero on 6,253,198. Separate fresh bookings show another blind spot. The outward reading vanishes in 980,605 cases with a real change relative to the primary value. The inverse and two endpoint copies agree.', 'Inspect the records and controls',carryLaw('catalogue.html#v4-charge'));
    note('Do all transfers involve a newly formed pair?', 'No. Both ends lack a formation station in 49,131,475 bookings. Of these, 30,386,232 change the electric reading. A formation-only directory misses all of them.', 'Open the full census',new URL('census.json',files).href);
    note('Can a short replay separate electric charge and occupancy?', 'Compare both tests on independent copies of a three-home release. The neutral partner contributes to occupied outcomes and is absent from the negative reading. The control marks all placements after each visit.', 'Play the experiment',player(1358981654));
    note('Could the old cut predict the next batch?', 'All 981 missing partners and all 23,110 reports at tick 7,905 agreed with predictions using the earlier cut’s records of neighbours and contacts. The centre learns the home load and which neighbour brought it.', 'Check the prediction',research+'census.md');
    note('How close is one flat map?', 'On seven histories and two selected home events, a stationary flat map can keep every dependency in three spatial dimensions if one extra signal is possible a tick early. This tests an exact order assumption. It leaves physical dimension and curvature open.', 'Compare the two maps',research+'ranges_relax.md');
    note('Can separate launches imitate the triple?', 'A phase comparison alone can agree. After 14 local counts the probability of at least one odd sign is 13.89% for a prepared neutral triple and exceeds 98.23% for both controls.', 'Check the detector and alternative launches',research+'guide_alias.md');
    note('What survives rearrangement?', 'A single exchange flips the interference contrast in 10 of 39 examples. A charge-only calibration predicts a separate held probability of 0.54414. A changed price rule gives 0.56169.', 'Follow the local charges',research+'intrinsic.md');
    note('Can two holders separate the launches?', 'In the compact preparation, two neighbouring sites at the start of the aperture both answer upper with probability 0.01225. In the specified three separate blocks, only one can. This distinguishes the launches at the beginning. Persistence needs a later comparison.', 'Check the occupancy test', research+'occupancy.md');
    note('Did the receivers miss a turn?', 'A much faster rotation can mimic six charge probabilities at three settings to within 0.00005. At a reversed setting, the sharp transfer probabilities differ by more than 0.006. This excludes that specific alternative on matched copies.', 'Test the reversed setting',research+'turns.md');
    note('Can the receivers compare an action?', 'Two moving groups compare their phase with a single compact group. Their relative phase predicts a reading at a second speed. Any common rest energy per constituent cancels.', 'Check the two speeds',research+'../transfer/action.md');
  }
  const source = p('13 December 2026 · Radius 13,952 · ');
  source.append(link('Source, controls and checksums', research+'README.md'));
  root.append(source);
  const anchor=location.hash&&root.querySelector('[id="'+CSS.escape(location.hash.slice(1))+'"]');
  const focus=anchor||root.querySelector('#v4-triples details[open]');
  if(focus)requestAnimationFrame(()=>focus.scrollIntoView());
}
