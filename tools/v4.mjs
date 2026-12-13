#!/usr/bin/env node
// The command line of Reciprocal Seam v4. It reads the same verified files and the same
// archive as the v4 pages, and runs the same browser kernel for the prepared releases.
//   node tools/v4.mjs census | replays | replay N|HOME | information [ID] | pair OFFSET
// Every command accepts --json. The tool runs Reciprocal Seam v4 only: --law v3 (or
// LDC_LAW=v3) is refused with the command that runs v3.
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {takeLaw} from './laws.mjs';

const argv = process.argv.slice(2);
takeLaw(argv, {runs: ['reciprocal_seam_v4'], tool: 'node tools/v4.mjs'});

// The shared browser modules fetch their files relative to docs/LSS/. Serve file: URLs
// from disk; everything else, the CloudFront archive included, goes to the network.
const network = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  const href = String(url);
  if (!href.startsWith('file:')) return network(url, init);
  try { return new Response(await readFile(fileURLToPath(href))); }
  catch { return new Response(null, {status: 404}); }
};

const {columns, decodeHistory, historyURL, selectPanel, simulate} = await import('../docs/LSS/v4-player-kernel.js');
const archive = await import('../docs/LSS/v4-archive.js');
const {census: readCensus, names} = await import('../docs/LSS/v4-catalogue.js');

const HELP = `node tools/v4.mjs COMMAND [options] [--json]

Reciprocal Seam v4 · run ${archive.run} · campaign 20261213-v4-r13952-01
release 20261203-electric-seams-v1 · manifest ${archive.pin}

Commands
  census                      The observer census of shot 0: primary decisions, booked
                              transfers and footprints, as the v4 catalogue shows them.
  replays                     The 39 prepared releases: homes, booked transfer, arrivals.
  replay N|HOME [--field 0|-1] [--count C ...]
                              Runs prepared release N (1-39) or the release that holds
                              native offset HOME in the v4 kernel and prints the detector
                              readings at the recorded counts, or at the counts given.
                              --field -1 starts B in the second gate reference.
  information [ID]            Mutual information between observer readings (bits).
                              Without ID it lists the comparisons; ID prints one table.
  pair OFFSET [--slot S]      Reads the two observer records of one seam from the archive
                              (network) and prints their comparison and its group.

The other tools in tools/ and target/release/lss run Reciprocal Seam (v3).
The web pages of this law are docs/v4/ (open them with ?law=v4 from any page).`;

const take = (name, value = true) => {
  const i = argv.indexOf(name);
  if (i < 0) return null;
  const [, v] = argv.splice(i, value ? 2 : 1);
  if (value && (v == null || v.startsWith('--'))) stop(`${name} needs a value.`);
  return value ? v : true;
};
const stop = why => { console.error(/ Run node /.test(why) ? why : why + ' Use --help.'); process.exit(2); };
const integer = (text, what) => {
  if (!/^-?\d+$/.test(text ?? '')) stop(`${what} must be an integer.`);
  return Number(text);
};
const fmt = n => n == null ? '—' : n.toLocaleString('en-US');
const pct = (x, n) => (100 * x / n).toFixed(2) + ' %';
const json = Boolean(take('--json', false));
if (take('--help', false) || take('-h', false) || !argv.length) { console.log(HELP); process.exit(0); }
const command = argv.shift();
const print = (value, text) => console.log(json ? JSON.stringify(value, null, 2) : text());
const table = rows => {
  const width = rows[0].map((_, j) => Math.max(...rows.map(r => String(r[j]).length)));
  // Numbers align right, text left.
  const number = c => /^[-+−]?[\d,.]+( %|e-?\d+)?$/.test(String(c));
  return rows.map(r => r.map((c, j) => j && number(c) ? String(c).padStart(width[j]) : String(c).padEnd(width[j])).join('  ').trimEnd()).join('\n');
};
const loadHistory = async () => decodeHistory(new Uint8Array(await readFile(fileURLToPath(historyURL))));
const local = async name => JSON.parse(await readFile(fileURLToPath(new URL(name, archive.files)), 'utf8'));

const commands = {
  async census() {
    const c = await readCensus(), p = c.primary, b = c.booked, f = c.footprints;
    const enrolled = p.strict + p.quiet;
    print(c, () => table([
      ['Reporting observers', fmt(c.reporting), ''],
      ['Enrolled pairs (quiet or strict)', fmt(enrolled), ''],
      ['  quiet: no load repair', fmt(p.quiet), pct(p.quiet, enrolled)],
      ['  strict: opposite loads became singles', fmt(p.strict), pct(p.strict, enrolled)],
      ['    with a nonzero electric change', fmt(p.moving), pct(p.moving, p.strict)],
      ['Abstentions (no reading)', fmt(p.abstained), ''],
      ['Strict seams with one reporting end', fmt(p.strict_boundary), ''],
      ['Booked idle exchanges', fmt(b.total), ''],
      ['  between two held singles', fmt(b.held_singles), pct(b.held_singles, b.total)],
      ['  between original partners', fmt(b.original_partner), pct(b.original_partner, b.total)],
      ['  formed to a third observer', fmt(b.formed_third), pct(b.formed_third, b.total)],
      ['  that changed the reading', fmt(b.moving), pct(b.moving, b.total)],
      ['Complete strict footprints', fmt(f.complete_components), `${fmt(f.complete_seams)} seams, 1 to ${f.max_size} per footprint`],
    ]) + `\n\nRest energy: unresolved. ${c.rest_energy.reason}\nmanifest ${c.manifest_sha256} · shot ${c.shot}`);
  },

  async replays() {
    const h = await loadHistory();
    const rows = h.examples.map((x, i) => ({n: i + 1, owners: x.owners, booked: x.booked,
      arrival: x.arrival.map(([t]) => t), loads: x.arrival.map(([, , l]) => l), birth_first: x.priority[0] < x.priority[1], panels: x.panels}));
    print(rows, () => table([['N', 'A (issuer)', 'H (partner)', 'B (receiver)', 'B gets (e/3)', 'arrivals at observer 0', 'first'],
      ...rows.map(r => [r.n, r.owners[0], r.owners[1], r.owners[2], (r.booked[1] > 0 ? '+' : r.booked[1] < 0 ? '−' : '') + Math.abs(r.booked[1]),
        r.arrival.map(fmt).join(' · '), r.birth_first ? 'meeting' : 'gate'])]) +
      `\n\nArrivals are the versions of observer 0 at which A, H and B first reached it. "first" says whether\n` +
      `A met H or opened the gate to B first. Run one with: node tools/v4.mjs replay N (or an offset of A, H or B).`);
  },

  async replay() {
    const which = argv.shift();
    if (which == null) stop('replay needs N (1-39) or a native offset.');
    const field = integer(take('--field') ?? '0', '--field');
    if (field !== 0 && field !== -1) stop('--field is 0 or -1.');
    const counts = [];
    for (let c; (c = take('--count')) != null;) counts.push(integer(c, '--count'));
    const h = await loadHistory(), key = integer(which, 'The replay');
    const index = key >= 1 && key <= h.examples.length ? key - 1 : h.examples.findIndex(x => x.owners.includes(key));
    if (index < 0) stop(`No prepared release is number ${key} or holds the offset ${key}. Run node tools/v4.mjs replays.`);
    const example = h.examples[index], {id, panel} = selectPanel(h, example, field), at = simulate(h, panel);
    const stops = counts.length ? counts : h.stops;
    for (const n of stops) if (n < 0 || n > h.local_horizon) stop(`Counts run from 0 to ${h.local_horizon}.`);
    const readings = stops.map(n => ({count: n, ...Object.fromEntries(columns.map((name, j) => [name, at(n)[j]]))}));
    const pp = x => (100 * x).toFixed(2);
    print({replay: index + 1, owners: example.owners, field, panel: id, readings}, () =>
      `Prepared release ${index + 1} · A ${example.owners[0]}, H ${example.owners[1]}, B ${example.owners[2]} · ` +
      `B starts in gate reference ${field} · ${panel.birth_first ? 'first meeting' : 'gate'} first · ${id}\n` +
      'Detector readings in percent, unmarked and marked (the marked detector records every visit).\n\n' +
      table([['count', 'lower at A', 'lower at H', 'lower at B', 'B occupied', 'odd A-B', 'marked lower B', 'marked B occ.', 'marked odd'],
        ...readings.map(r => [r.count, ...columns.map(name => pp(r[name]))])]));
  },

  async information() {
    const d = await local('information.json'), id = argv.shift();
    if (!id) return print(d.comparisons.map(c => ({id: c.id, x: c.x, y: c.y, n: c.n, mutual_bits: c.mutual_bits})), () =>
      table([['ID', 'reading X', 'reading Y', 'observers', 'I(X;Y) bits'],
        ...d.comparisons.map(c => [c.id, c.x, c.y, fmt(c.n), c.mutual_bits.toPrecision(4)])]) +
      `\n\nThe single readings: ${d.rows.map(r => r.id).join(', ')}.\nPrint one with: node tools/v4.mjs information ID`);
    const c = d.comparisons.find(c => c.id === id), r = d.rows.find(r => r.id === id);
    if (!c && !r) stop(`No comparison or reading named ${id}. Run node tools/v4.mjs information.`);
    if (r) return print(r, () => `${r.observer} · ${r.reading} · ${fmt(r.n)} observers · ${r.bits.toFixed(4)} of ${r.max_bits.toFixed(4)} bits\n\n` +
      table([['value', 'observers', 'share'], ...r.labels.map((l, i) => [l, fmt(r.counts[i]), pct(r.counts[i], r.n)])]));
    print(c, () => `${c.x} against ${c.y} · ${fmt(c.n)} observers\n` +
      `H(X) ${c.x_bits.toFixed(4)} · H(Y) ${c.y_bits.toFixed(4)} · H(X|Y) ${c.x_given_y_bits.toFixed(4)} · I(X;Y) ${c.mutual_bits.toPrecision(4)} bits\n\n` +
      table([['X \\ Y', ...c.y_labels], ...c.x_labels.map((l, i) => [l, ...c.counts[i].map(fmt)])]));
  },

  async pair() {
    const offset = integer(argv.shift(), 'The native offset'), slot = integer(take('--slot') ?? '0', '--slot');
    const c = await readCensus(), row = await archive.locate(c, offset);
    const r = await archive.pair(row, slot), x = r.a.contacts[slot];
    const pick = o => ({row: o.row, offset: o.offset, home: o.home, settled: o.settled, formed: o.formed, charges: o.charges, core: o.core});
    print({...r, a: pick(r.a), b: pick(r.b)}, () => table([
      ['Observers', `${r.a.offset} (slot ${slot}) and ${r.b.offset}`],
      ['Group', r.group],
      ['Primary change', x.primary == null ? 'abstained' : `${x.primary > 0 ? '+' : ''}${x.primary}/3 e at ${r.a.offset}`],
      ['Loads', `${r.a.home} and ${r.b.home}, settled ${r.a.settled} and ${r.b.settled}`],
      ['Charge before → after (e/3)', `${r.a.charges.join(' → ')} and ${r.b.charges.join(' → ')}`],
      ['Booked transfer', r.route ? `${names[r.route]}, ${r.delta > 0 ? '+' : ''}${r.delta}/3 e` : 'none'],
      ['Rest energy', 'unresolved: ' + r.restEnergyReason],
    ]) + `\n\nmanifest ${r.manifest_sha256} · run ${r.run} · shot ${r.shot}`);
  },
};

if (!commands[command]) stop(`Unknown command ${command}.`);
if (argv.length && command !== 'replay' && command !== 'information' && command !== 'pair') stop(`Unexpected ${argv.join(' ')}.`);
await commands[command]();
if (argv.length) stop(`Unexpected ${argv.join(' ')}.`);
