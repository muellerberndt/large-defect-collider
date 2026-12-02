// Collect completed, named configurations once. Per-shot counters and catalogue coverage stay separate.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';

const dir = new URL('../docs/LSS/data/', import.meta.url);
const resultFile = new URL('collider-run-log.json', dir);
const boards = ['l13', 'l202'];
const countBy = (rows, getBoard, getCount = () => 1) => Object.fromEntries(
  boards.map(board => [board, rows.reduce((n, row) => n + (getBoard(row) === board ? getCount(row) : 0), 0)])
);
const fromBoards = (data, resolve) => Object.fromEntries(boards.map(b => [b, resolve(data.boards[b], b)]));
const caseCounts = data => countBy(data.cases, row => row.board);
const recordCounts = data => countBy(data.records, row => row.board);
const ordinary = data => data.by_board;
const group = 'Instrument preparation';
const change = 'Archive intervention';
const suites = [
  ['repair-interventions', 'Withhold each forming write', change, d => fromBoards(d, b => b.complete.closed + b.supplemental.closed), 'science/repair_history_trials.py'],
  ['encounter-interventions', 'Withhold both writes at an encounter', change, d => fromBoards(d, b => b.all.closed), 'science/encounter_interventions.py'],
  ['dynamics-campaign', 'Gas, plasma, strands and collisions', group, d => d.counts.boards, 'tools/dynamics-campaign.mjs'],
  ['plasma-equilibrium', 'Equilibrium and the side gateway', group, d => d.totals.boards, 'tools/plasma-equilibrium.mjs'],
  ['plasma-calorimetry', 'Plasma calorimetry', group, d => countBy(d.groups, r => r.graph.split('-')[0], r => r.measured.count), 'tools/plasma-calorimetry.mjs'],
  ['thermal-chamber', 'Paced chamber interventions', group, d => ({l13: 0, l202: d.totals.trials}), 'tools/thermal-chamber.mjs'],
  ['probe-campaign', 'Weak, optical, scalar, colour and recoil probes', group, ordinary, 'tools/probe-campaign.mjs'],
  ['guide-campaign', 'Guided charge and motion', group, ordinary, 'tools/guide-campaign.mjs'],
  ['exchange-campaign', 'Native material exchange', group, ordinary, 'tools/exchange-campaign.mjs'],
  ['colour-exchange', 'Three-colour exchange', group, ordinary, 'tools/colour-exchange.mjs'],
  ['capture-campaign', 'Capture and dissociation with a receiver', group, ordinary, 'tools/capture-campaign.mjs'],
  ['momentum-campaign', 'Momentum, current and kinetic energy', group, ordinary, 'tools/momentum-campaign.mjs'],
  ['compact-campaign', 'Confined charge and stationary energy', group, ordinary, 'tools/compact-campaign.mjs'],
  ['birth-campaign', 'Weigh the weak singlet produced by a strict repair', group, ordinary, 'tools/birth-campaign.mjs'],
  ['birth-herald-strata', 'Independent conversions across eighty catalogue sources', group, ordinary, 'tools/birth-herald-strata.mjs'],
  ['birth-herald', 'Convert a strict birth into a measured stationary charge', group, d => countBy(d.runs, r=>r.board), 'tools/birth-herald.mjs'],
  ['birth-recoil', 'Opposed phase impulses at a strict forming seam', group, ordinary, 'tools/birth-recoil.mjs'],
  ['compact-enclosure', 'Test whether a passive enclosing survey locates the charge', group, d => countBy(d.runs, r=>r.board), 'science/compact_enclosure.py'],
  ['compact-recoil', 'Phase gradients on two neighbouring compact modes', group, d => countBy(d.runs, r=>r.board), 'science/compact_recoil.py'],
  ['compact-custody', 'Transfer an original compact excitation or its receipt', group, ordinary, 'tools/custody-campaign.mjs'],
  ['compact-mouth-readings', 'Native gateway tomography', group, d => countBy(d.runs, r => r.board), 'science/compact_mouth_readings.py'],
  ['compact-frequency-gaps', 'Interior clocks on exceptional mouth geometries', group, d => ({l13: d.clock_estimates, l202: 0}), 'science/compact_frequency_gaps.py'],
  ['encounter-swap', 'Conditional remote stock comparisons', group, d => Object.fromEntries(boards.map(b => [b, d.ledgers[b].trials])), 'tools/encounter-swap.mjs'],
  ['encounter-swap-routes', 'Six-stock route controls', group, recordCounts, 'science/swap_routing.py'],
  ['encounter-swap-analyzers', 'Independent analyzer preparations', group, recordCounts, 'science/swap_analyzer_calibration.py'],
  ['encounter-swap-work', 'Remote stock return and weight transfer', group, recordCounts, 'science/swap_return_work.py'],
  ['volume-campaign', 'Aperture trajectories, skies and bearing references', group, d => fromBoards(d, (v, b) => v.trials + d.shadowComparisons.trialsByBoard[b] + d.orientationComparisons.trialsByBoard[b]), 'tools/volume-campaign.mjs'],
  ['volume-boundary', 'Fixed-volume boundary comparisons', group, caseCounts, 'tools/volume-boundary.mjs'],
  ['volume-interferometer', 'Mark or erase a two-path record', group, d => d.boards, 'tools/volume-interferometer.mjs'],
  ['volume-pair', 'Two-source angular and radial tomography', group, d=>d.boards, 'tools/volume-pair.mjs'],
  ['volume-coincidence', 'Two tagged endpoints control the central emission coincidences', group, d => d.boards, 'tools/volume-coincidence.mjs'],
  ['volume-marker', 'Mark the path with a catalogued source', group, d => d.boards, 'tools/volume-marker.mjs'],
];
const checkTotals = {
  'dynamics-campaign': d => d.counts.all,
  'plasma-equilibrium': d => d.totals.trajectories,
  'plasma-calorimetry': d => d.totals.trajectories,
  'thermal-chamber': d=>d.receipts.reduce((total, block)=>total+block.totals.trials,0),
  'volume-campaign': d => d.trials + d.shadowComparisons.trials + d.orientationComparisons.trials,
  'volume-coincidence': d=>d.configurations,
  'volume-pair': d=>d.configurations,
  'volume-boundary': d => d.configurations,
  'compact-mouth-readings': d => d.calibrated_preparations,
};

async function load(file) {
  const bytes = await readFile(new URL(file + '.json', dir));
  return {object: JSON.parse(bytes), sha256: createHash('sha256').update(bytes).digest('hex')};
}

async function build() {
  const rows = [];
  let chamber;
  for (const [slug, name, category, counter, producer] of suites) {
    const {object: d, sha256} = await load(slug);
    const counts = counter(d);
    for (const b of boards) assert(Number.isSafeInteger(counts[b]) && counts[b] >= 0, slug + '/' + b);
    const configurations = counts.l13 + counts.l202;
    const declared = checkTotals[slug]?.(d) ?? d.completed ?? d.experiments ?? d.preparations ?? d.trials;
    if (declared !== undefined) assert.equal(configurations, declared, slug);
    await readFile(new URL('../' + producer, import.meta.url));
    rows.push({name, category, configurations, by_board: counts, file: slug + '.json', sha256, producer});
    if (slug === 'thermal-chamber') chamber = {status: d.status, started: d.started, scheduled_finish: d.scheduledFinish,
      completed_blocks: d.receipts.length, planned_blocks: d.plannedBlocks, last_completed: d.receipts.at(-1).completed,
      last_block_sha256: d.receipts.at(-1).sha256};
  }
  const {object: archive, sha256} = await load('archive-campaign');
  const census = fromBoards(archive, b => b.census.footprints);
  const fold = selected => ({
    configurations: selected.reduce((s, r) => s + r.configurations, 0),
    by_board: Object.fromEntries(boards.map(b => [b, selected.reduce((s, r) => s + r.by_board[b], 0)])),
  });
  return {schema: 1, acquisition_date: '2026-12-02', archive: {complete_footprints: census,
    total: census.l13 + census.l202, manifest_sha256: sha256, examples: archive.boards.l202.charge_twins.both_forming_station_rows},
    archive_interventions: fold(rows.filter(r => r.category === change)), instrument_trials: fold(rows.filter(r => r.category === group)),
    all_completed: fold(rows), chamber, suites: rows};
}

const mode = process.argv[2];
assert(['--run', '--verify'].includes(mode), 'Use --run to save or --verify to compare with the saved register');
const register = await build();
const serialized = JSON.stringify(register, null, 2) + '\n';
if (mode === '--run') await writeFile(resultFile, serialized);
else assert((await readFile(resultFile, 'utf8')) === serialized, 'Run register differs from the acquisition manifests');
console.log(register.all_completed, register.chamber);
