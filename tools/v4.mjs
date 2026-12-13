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
  census                      The observer census of the Level 202 slice: primary
                              decisions, booked transfers and footprints, as the v4
                              catalogue shows them.
  replays                     The 39 prepared releases: homes, booked transfer, arrivals.
  replay N|HOME [--field 0|-1] [--count C,C,...]
                              Runs prepared release N (1-39) or the release that holds
                              native offset HOME in the v4 kernel and prints the detector
                              readings at the recorded counts, or at the counts given.
                              --field -1 starts B in the second gate reference.
  information [ID]            Mutual information between observer readings (bits).
                              Without ID it lists the comparisons; ID prints one table,
                              single:ID one single reading.
  pair OFFSET [--slot S]      Reads the two observer records of one seam from the archive
                              (network) and prints their comparison and its group.

Examples
  node tools/v4.mjs census
  node tools/v4.mjs replay 1 --count 0,8,20
  node tools/v4.mjs replay 1442341204 --field -1 --json
  node tools/v4.mjs information load_repair
  node tools/v4.mjs pair 1358954518 --slot 1

The other tools in tools/ and target/release/lss run Reciprocal Seam (v3). Choose the
law of any tool with --law v3|v4 or LDC_LAW; node tools/laws.mjs lists both.
The web pages of this law are docs/v4/ (open them with ?law=v4 from any page).`;

const stop = why => { console.error(/ Run node /.test(why) ? why : why + ' Use --help.'); process.exit(2); };
const integer = (text, what) => {
  if (!/^-?\d+$/.test(text ?? '')) stop(`${what} must be an integer.`);
  return Number(text);
};
const fmt = n => n == null ? '—' : n.toLocaleString('en-US');
const pct = (x, n) => (100 * x / n).toFixed(2) + ' %';

// Options in any order, as --name VALUE or --name=VALUE; --count may repeat or list
// several counts with commas. The rest are
// the command and its operands, checked before the command runs.
const VALUED = ['--field', '--count', '--slot'], FLAGS = ['--json', '--help', '-h'];
const options = {count: []}, operands = [];
for (let i = 0; i < argv.length; i++) {
  const [name, inline] = argv[i].startsWith('--') ? argv[i].split(/=(.*)/s) : [argv[i]];
  if (FLAGS.includes(name) && inline === undefined) options[name.replace(/^-+/, '')] = true;
  else if (VALUED.includes(name)) {
    const value = inline ?? argv[++i];
    if (value == null || value === '' || (inline === undefined && /^--/.test(value))) stop(`${name} needs a value.`);
    if (name === '--count') options.count.push(...value.split(',')); else if (name.slice(2) in options) stop(`${name} is given twice.`); else options[name.slice(2)] = value;
  } else if (/^--?[a-z]/i.test(argv[i]) && !/^-\d/.test(argv[i])) stop(`Unknown option ${argv[i]}.`);
  else operands.push(argv[i]);
}
const json = Boolean(options.json);
if (options.help || options.h || !operands.length) { console.log(HELP); process.exit(0); }
const command = operands.shift();
// Each command: the operands it takes (at most, at least) and its options.
const SHAPE = {census: [0, 0, []], replays: [0, 0, []], replay: [1, 1, ['field', 'count']], information: [1, 0, []], pair: [1, 1, ['slot']]};
if (!Object.hasOwn(SHAPE, command)) stop(`Unknown command ${command}.`);
{
  const [most, least, allowed] = SHAPE[command];
  const extra = operands.slice(most);
  if (extra.length) stop(`Unexpected ${extra.join(' ')}.${command === 'replay' && extra.every(x => /^\d+$/.test(x)) ? ' Give several counts as --count 0,8,20.' : ''}`);
  if (operands.length < least) stop(`${command} needs ${command === 'replay' ? 'N (1-39) or a native offset' : command === 'pair' ? 'a native offset' : 'an operand'}.`);
  for (const name of ['field', 'slot']) if (name in options && !allowed.includes(name)) stop(`--${name} applies to ${name === 'field' ? 'replay' : 'pair'} only.`);
  if (options.count.length && !allowed.includes('count')) stop('--count applies to replay only.');
}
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
    const route = key => c.signed_change_from_minus4_to_plus4[key].reduce((x, y) => x + y, 0);
    print(c, () => table([
      ['Reporting observers', fmt(c.reporting), ''],
      ['Enrolled pairs (quiet or strict)', fmt(enrolled), ''],
      ['  quiet: no load repair', fmt(p.quiet), pct(p.quiet, enrolled)],
      ['  strict: opposite loads became singles', fmt(p.strict), pct(p.strict, enrolled)],
      ['    with a nonzero electric change', fmt(p.moving), pct(p.moving, p.strict)],
      ['Abstentions (no reading)', fmt(p.abstained), ''],
      ['Strict seams with one reporting end', fmt(p.strict_boundary), ''],
      ['Booked idle exchanges', fmt(b.total), ''],
      ...['held_to_held', 'held_to_nonsingle', 'formed_to_partner', 'formed_to_third']
        .map(key => ['  ' + names[key].toLowerCase(), fmt(route(key)), pct(route(key), b.total)]),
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
    const key = integer(operands[0], 'The replay');
    const field = integer(options.field ?? '0', '--field');
    if (field !== 0 && field !== -1) stop('--field is 0 or -1.');
    const counts = options.count.map(c => integer(c, '--count'));
    const h = await loadHistory();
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
    const d = await local('information.json'), id = operands[0];
    if (!id) return print(d.comparisons.map(c => ({id: c.id, x: c.x, y: c.y, n: c.n, mutual_bits: c.mutual_bits})), () =>
      table([['ID', 'reading X', 'reading Y', 'observers', 'I(X;Y) bits'],
        ...d.comparisons.map(c => [c.id, c.x, c.y, fmt(c.n), c.mutual_bits.toPrecision(4)])]) +
      `\n\nPrint one with: node tools/v4.mjs information ID\n` +
      `The single readings: ${d.rows.map(r => r.id).join(', ')}.\nPrint one with: node tools/v4.mjs information single:ID`);
    // A comparison and a single reading can share a name: the plain name is the comparison.
    const single = id.startsWith('single:') ? id.slice(7) : null;
    const c = single ? null : d.comparisons.find(c => c.id === id);
    const r = c ? null : d.rows.find(r => r.id === (single ?? id));
    if (!c && !r) stop(`No ${single ? 'single reading' : 'comparison or reading'} named ${single ?? id}. Run node tools/v4.mjs information.`);
    if (r) return print(r, () => `${r.observer} · ${r.reading} · ${fmt(r.n)} observers · ${r.bits.toFixed(4)} of ${r.max_bits.toFixed(4)} bits\n\n` +
      table([['value', 'observers', 'share'], ...r.labels.map((l, i) => [l, fmt(r.counts[i]), pct(r.counts[i], r.n)])]));
    print(c, () => `${c.x} against ${c.y} · ${fmt(c.n)} observers\n` +
      `H(X) ${c.x_bits.toFixed(4)} · H(Y) ${c.y_bits.toFixed(4)} · H(X|Y) ${c.x_given_y_bits.toFixed(4)} · I(X;Y) ${c.mutual_bits.toPrecision(4)} bits\n\n` +
      table([['X \\ Y', ...c.y_labels], ...c.x_labels.map((l, i) => [l, ...c.counts[i].map(fmt)])]));
  },

  async pair() {
    const offset = integer(operands[0], 'The native offset'), slot = integer(options.slot ?? '0', '--slot');
    if (offset < 0 || offset > 4294967295) stop('The native offset runs from 0 to 4294967295.');
    if (![0, 1, 2].includes(slot)) stop('--slot is 0, 1 or 2.');
    let r;
    try {
      const c = await readCensus();
      r = await archive.pair(await archive.locate(c, offset), slot);
    } catch (e) {
      stop(`Cannot read offset ${offset}, slot ${slot}: ${e.message}.`);
    }
    const x = r.a.contacts[slot];
    const issuer = r.a.issuer ? r.a : r.b;
    const pick = o => ({row: o.row, offset: o.offset, home: o.home, settled: o.settled, formed: o.formed, charges: o.charges, core: o.core});
    print({...r, a: pick(r.a), b: pick(r.b)}, () => table([
      ['Observers', `${r.a.offset} (slot ${slot}) and ${r.b.offset}`],
      ['Group', r.group],
      ['Primary change', x.primary == null ? 'abstained' : `${x.primary > 0 ? '+' : ''}${x.primary}/3 e at ${r.a.offset}`],
      ['Loads', `${r.a.home} and ${r.b.home}, settled ${r.a.settled} and ${r.b.settled}`],
      ['Charge before → after (e/3)', `${r.a.charges.join(' → ')} and ${r.b.charges.join(' → ')}`],
      ['Booked transfer', r.route ? `${names[r.route]}, ${r.issuerDelta > 0 ? '+' : ''}${r.issuerDelta}/3 e at the issuer ${issuer.offset}` : 'none'],
      ['Rest energy', 'unresolved: ' + r.restEnergyReason],
    ]) + `\n\nmanifest ${r.manifest_sha256} · run ${r.run} · shot ${r.shot}`);
  },
};

await commands[command]();
