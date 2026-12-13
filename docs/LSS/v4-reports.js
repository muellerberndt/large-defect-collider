// Static records from the registered v4 experiments. No browser simulation is invoked.
const archive = 'https://floatingpragma.ai/experiments/lss202-data.html?law=v4';
const research = 'https://github.com/FloatingPragma/observer-patch-holography/blob/undefined/model/candidate_laws/reciprocal_seam_v4/openwave/slice202/';
const records = new URL('./data/reciprocal_seam_v4/long_13952.json', import.meta.url);
const groups = {catalogue: 'Earlier examples', interior: 'Earlier journal search', beyond: 'Extended journal search', prefix: 'First eligible rows'};
const titles = {
  catalogue: 'Which neighbours actually exchanged a signal?',
  journal: 'Seven notebooks and a moving triple',
  spheres: 'Complete settlements through Level 13',
  slice: 'What observer 0 heard in 13,952 ticks',
  particles: 'Particle identifications remain open',
  replays: 'Explore the new histories',
  instruments: 'Compare the recorded signals',
  evidence: 'The evidence for each comparison'
};

export async function show(root, page, node, carryLaw) {
  const p = text => node('p', text);
  const link = (text,href) => node('a', text, {href});
  const note = (title, description, text, href) => {
    const details = node('details');
    details.append(node('summary', title), p(description), link(text, href));
    root.append(details);
  };
  root.replaceChildren(node('h1', titles[page] || 'Observer records'));
  root.append(node('style', `
    .v4-reports{overflow-wrap:anywhere;min-width:0}
    .v4-reports summary{cursor:pointer;font-weight:600;color:#f2c66d;line-height:1.45}
    .v4-reports details{border-top:1px solid #5d4b29;padding:.75rem 0}
    .v4-reports details p{font-size:.95rem;margin:.45rem 0}
    .v4-reports nav{display:flex;flex-wrap:wrap;gap:.5em 1.15em;margin:1.25rem 0}
    .v4-reports select{font:inherit;max-width:100%;color:inherit;background:#17130b;border:1px solid #a7884b;border-radius:.25rem;padding:.2em}
    .v4-reports strong{color:#ffce77}
    .v4-reports + a{display:inline-block;margin-top:1.2rem}
  `));
  if (page === 'replays' || page === 'instruments') root.append(p('The v4 trials are available as recorded histories. The browser player has no v4 simulation kernel or interactive replays yet.'));
  if (page === 'particles') root.append(p('The prepared signals yield relative phases and charge readings. No v4 trial here identifies a Standard Model particle or measures an absolute rest mass.'));
  if (page === 'spheres') root.append(p('Levels 1–4 contain every journal. Levels 8, 10 and 13 contain the complete settlement, component census and observer 0’s journal. Its final seals are at 1,536, 6,144 and 49,152 respectively.'));
  if (page === 'catalogue') {
    root.append(p('Observer 0 heard opposite initial loads from 15,317,396 enrolled pairs. In 3,128,194 cases the neighbours’ own comparison was quiet. At least one neighbour’s load had changed by the time they met. A report sent from home cannot tell us the result of a later meeting.'));
    root.append(p('12,189,202 comparisons were strict. Of those, 6,092,292 wrote a nonzero electric transfer on the matched electric trial. All 2,193,949 pairs comparing first at both ends were strict.'));
    root.append(link('See the census, local witnesses and quiet controls', research+'census.md'));
  } else {
    root.append(p('The common primary repair gives observer 0 reports from 284,099,809 homes including its own. On the Level 202 cut the notebook remains open. A tick adds a batch of reports to one receiver’s history.'));
  }
  const nav = node('nav',null,{'aria-label':'v4 results'});
  if (page !== 'catalogue') nav.append(link('39 selected triples',carryLaw('catalogue.html')));
  if (page !== 'journal') nav.append(link('Experiment journal',carryLaw('journal.html')));
  nav.append(link('Seven histories',archive+'#notebook'),link('Compare releases',archive+'#exchange'),link('Downloads',archive+'#v4-files'));
  root.append(nav);
  if (page === 'catalogue') {
    const response = await fetch(records);
    if (!response.ok) throw new Error('Missing archive');
    const data = await response.json();
    root.append(node('h2','Find a local comparison'));
    root.append(p('These 39 examples use 117 distinct homes from the common settlement. Twenty triples lie entirely beyond the earlier cut. The selection is deliberate. Its proportions do not estimate particle frequencies.'));
    root.append(p('Open an example to compare three initial readings with later local evidence. A and H repair a disagreement. A and B have a quiet contact. Each linked tick opens the whole batch observer 0 received. The two release histories are predictions on fresh copies with supplied gate settings.'));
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
          const row = p('AHB'[i]+' · '+home+' · initial load '+load+' · port '+slot+' · ');
          row.append(link('tick '+tick.toLocaleString('en-US'),archive+'&tick='+tick+'#notebook'));
          item.append(row);
        }
        item.append(p('On the booked A–B comparison the electric changes in thirds were '+ex.booked.join(' and ')+'.'));
        const choices = p('Compare the prepared release · ');
        for (const [i, title] of ['setting 0','setting −1'].entries()) {
          if (i) choices.append(' · ');
          choices.append(link(title,archive+'&home='+ex.owners[0]+'&field='+(-i)+'#exchange'));
        }
        item.append(choices, p('Stored histories · '+ex.panels.join(' and ')));
        list.append(item);
      }
      result.textContent = list.childElementCount+' examples · native offsets';
    }
    select.onchange = render;
    render();
    root.append(link('Download the records, preparations and controls (JSON)',records.href));
  } else if (page === 'journal' || page === 'evidence') {
    root.append(node('h2','13 December 2026'));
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
}
