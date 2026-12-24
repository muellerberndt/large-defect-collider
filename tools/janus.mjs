#!/usr/bin/env node
// Command line of the Janus kernel (docs/kernel/janus.js), the Janus v1 law. It settles a
// screen and writes the files of the C kernel, prints single homes, reads run folders and
// checks the kernel against the C kernel and the Python reference of the law.
//
//   node tools/janus.mjs run --mode sphere|face --level L [--label-level A] --seeds a,b
//                            --named 0,centre,last|all [--neighbours] (--full | --radius R)
//                            [--no-atlas] [--prepare FILE.json] [--receipts] --out DIR
//   node tools/janus.mjs tape --level L [--mode face --label-level A] --seeds a,b --homes h1,h2
//                            [--prepare FILE.json]
//   node tools/janus.mjs info DIR
//   node tools/janus.mjs journal DIR --home H [--seed S]
//   node tools/janus.mjs verify [--native PATH_TO_C_BINARY]
//
// run takes the flags of the C kernel and writes the same files byte for byte, and
// kernel.json with the same keys (one thread, its own timings). tape prints the own input
// and the pages of single homes as the C kernel's --tape does. Two flags go beyond the C
// kernel. --prepare FILE.json runs a prepared tape: the file names homes and the private
// input that replaces their seeded one,
//     {"2": {"poles": [null, null, 5]}, "7": {"opening": 0, "requests": [0, 1, 0], "poles": [0, 0, 8]}}
// (opening direction, requested directions and poles of the three slots; a part left out
// or null keeps the seeded value). The moves of the law are unchanged, the preparation is
// another one, and kernel.json lists it under "prepared". --receipts also writes
// receipts-<seed>.bin, the receipts every home keeps from its three neighbours. info summarises a run folder
// and journal lists what one named home holds, version by version. verify runs the parity
// check: SHA-512 and the tables, the tapes and digests of the Python reference
// (fixtures/janus/tapes.json, digests.json), the runs of the C kernel recorded in
// fixtures/janus/runs.json and, with --native, fresh runs of the C kernel.
// A usage error prints one line and exits 2; a stop of the law or a failed check exits 1.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { run, tape, tapeText, infoText, referenceDigest, sha512, mix64, PyRandom, wordsOf, journalVersions } from '../docs/kernel/janus.js';
import { PULSE, PULSE_SHA256, CARRIED } from '../docs/kernel/janus-tables.js';
import { sha256Hex } from '../docs/kernel/sha256.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const LDC = path.dirname(HERE);
const FIXTURES = path.join(LDC, 'fixtures', 'janus');

class UsageError extends Error {}

// --- flags ----------------------------------------------------------------------------------

function integer(text, what) {
  if (!/^-?\d+$/.test(text)) throw new UsageError(`${what} must be an integer`);
  return Number(text);
}

// A prepared tape from a JSON file: home -> { opening, requests, poles }.
function readPrepared(file) {
  if (!fs.existsSync(file)) throw new UsageError(`no prepared tape at ${file}`);
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    throw new UsageError(`${file} is no JSON: ${err.message}`);
  }
}

// The flags of the C kernel as options of run() and tape(), with its defaults.
function parseFlags(args) {
  const o = { mode: 'sphere', seeds: '321', named: '0' };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const value = () => {
      if (i + 1 >= args.length) throw new UsageError(`${a} needs a value`);
      return args[++i];
    };
    if (a === '--mode') o.mode = value();
    else if (a === '--level') o.level = integer(value(), a);
    else if (a === '--label-level') o.labelLevel = integer(value(), a);
    else if (a === '--seeds') o.seeds = value();
    else if (a === '--named') o.named = value();
    else if (a === '--neighbours') o.neighbours = true;
    else if (a === '--radius') o.radius = integer(value(), a);
    else if (a === '--full') o.full = true;
    else if (a === '--no-atlas') o.atlas = false;
    else if (a === '--prepare') o.prepare = readPrepared(value());
    else if (a === '--receipts') o.receipts = true;
    else if (a === '--out') o.out = value();
    else if (a === '--homes') o.homes = value();
    else throw new UsageError('unknown argument ' + a);
  }
  if (o.level === undefined) throw new UsageError('--level is missing');
  return o;
}

// Options of run() as the flags of the C kernel.
export function nativeArgs(o) {
  const a = ['--mode', o.mode ?? 'sphere', '--level', String(o.level)];
  if (o.labelLevel !== undefined) a.push('--label-level', String(o.labelLevel));
  a.push('--seeds', [].concat(o.seeds).join(','), '--named', [].concat(o.named).join(','));
  if (o.neighbours) a.push('--neighbours');
  if (o.full) a.push('--full');
  else a.push('--radius', String(o.radius));
  if (o.atlas === false) a.push('--no-atlas');
  return a;
}

// --- run folders ------------------------------------------------------------------------------

// kernel.json without the fields that depend on the machine and the kernel that ran.
export function comparable(kernel) {
  const { threads, seconds, peak_set_bytes, ...rest } = kernel;
  rest.seeds = rest.seeds.map(({ seconds_replies, seconds_seals, ...seed }) => seed);
  return rest;
}

// Runs the C kernel and returns every file it wrote, kernel.json included.
export function nativeRun(binary, options) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'janus-native-'));
  try {
    execFileSync(binary, [...nativeArgs(options), '--out', dir], { stdio: ['ignore', 'ignore', 'pipe'] });
    const files = new Map();
    for (const name of fs.readdirSync(dir).sort()) files.set(name, new Uint8Array(fs.readFileSync(path.join(dir, name))));
    return files;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

export const sha256 = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');

function fileSha256(file) {
  const hash = crypto.createHash('sha256');
  const fd = fs.openSync(file, 'r');
  const chunk = Buffer.alloc(1 << 20);
  for (let n; (n = fs.readSync(fd, chunk, 0, chunk.length, null)) > 0; ) hash.update(chunk.subarray(0, n));
  fs.closeSync(fd);
  return hash.digest('hex');
}

function readKernel(dir) {
  const file = path.join(dir, 'kernel.json');
  if (!fs.existsSync(file)) throw new UsageError(`no kernel.json in ${dir}`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

const describe = (k) => (k.mode === 'face' ? `face of level ${k.level} in the level ${k.label_level} screen` : `sphere of level ${k.level}`);

// --- commands -------------------------------------------------------------------------------

function progress(e) {
  if (e.phase === 'seed') process.stderr.write(`seed ${e.seed}: ${e.authors} authors, ${e.disagreements} disagreements, ${e.seconds.toFixed(1)} s\n`);
  else if (e.phase === 'round' && (((e.radius - 1) & 63) === 63 || e.grew === 0)) {
    process.stderr.write(`radius ${e.radius}: ${e.grew} grew, ${e.stopped} stopped, widest set ${e.widest} runs, ${(e.bytes / 1e9).toFixed(1)} GB, ${e.seconds.toFixed(0)} s\n`);
  } else if (e.phase === 'done') process.stderr.write(`done: ${e.growth} growth moves, ${e.stops} stops, ${e.rounds} rounds, ${e.seconds.toFixed(1)} s\n`);
}

function cmdRun(args) {
  const { out, homes, ...options } = parseFlags(args);
  if (!out) throw new UsageError('--out is missing');
  if (homes !== undefined) throw new UsageError('--homes belongs to tape');
  const { files, info } = run({ ...options, onProgress: progress });
  fs.mkdirSync(out, { recursive: true });
  for (const [name, bytes] of files) fs.writeFileSync(path.join(out, name), bytes);
  fs.writeFileSync(path.join(out, 'kernel.json'), infoText(info));
}

function cmdTape(args) {
  const { homes, ...options } = parseFlags(args);
  if (homes === undefined) throw new UsageError('--homes is missing');
  process.stdout.write(tapeText(tape(options, homes)));
}

function cmdInfo(args) {
  if (args.length !== 1) throw new UsageError('info needs DIR');
  const [dir] = args;
  const k = readKernel(dir);
  console.log(`Janus v1, ${describe(k)}: ${k.homes} homes, index offset ${k.index_offset}; pulses: ${k.pulses}`);
  if (k.prepared) {
    const part = (e) => [e.opening !== undefined ? `opening ${e.opening}` : '', e.requests ? `requests ${JSON.stringify(e.requests)}` : '', e.poles ? `poles ${JSON.stringify(e.poles)}` : ''].filter(Boolean).join(', ');
    console.log(`prepared tape, not the seeded preparation: ${k.prepared.map((e) => `home ${e.home} (${part(e)})`).join('; ')}`);
  }
  console.log(
    k.delivery === 'full'
      ? `delivery full: ${k.collecting_homes} homes collect to the end, ${k.growth_moves} growth moves, ${k.stop_checks} stop checks, ${k.rounds} rounds, last versions ${k.last_version_min} to ${k.last_version_max}`
      : `delivery to named observers at radius ${k.radius}: ${k.collecting_homes} homes collect, ${k.growth_moves} growth moves, ${k.rounds} rounds`,
  );
  if (k.named.length <= 24) {
    for (const e of k.named) console.log(`named home ${e.home}${e.primary ? '' : ' (neighbour)'}: last version ${e.last_version}${e.finished ? ', finished' : ''}`);
  } else {
    console.log(`named homes: ${k.named.length}, ${k.named.filter((e) => e.finished).length} finished`);
  }
  for (const s of k.seeds) console.log(`seed ${s.seed}: ${s.authors} authors, ${s.exchanges} exchanges, ${s.disagreements} disagreements, ${s.pulses} pulses, ${s.sealed} sealed`);
  const record = /^((pages|opening|receipts)-\d+\.bin|journal-\d+\.u32|journals-all\.u32|last_version\.u32|collections\.u64)$/;
  for (const name of fs.readdirSync(dir).filter((f) => record.test(f)).sort()) console.log(`${fileSha256(path.join(dir, name))}  ${name}`);
}

// The journal of a named home: its own file, or its part of journals-all.u32.
function readJournal(dir, home) {
  const own = path.join(dir, `journal-${home}.u32`);
  if (fs.existsSync(own)) return wordsOf(new Uint8Array(fs.readFileSync(own)));
  const every = path.join(dir, 'journals-all.u32');
  if (fs.existsSync(every)) {
    const words = wordsOf(new Uint8Array(fs.readFileSync(every)));
    for (let k = 0; k < words.length; k += 2 + words[k + 1]) if (words[k] === home) return words.subarray(k + 2, k + 2 + words[k + 1]);
  }
  throw new UsageError(`no journal of home ${home} in ${dir}`);
}

function cmdJournal(args) {
  if (args.length < 1 || args[0].startsWith('--')) throw new UsageError('journal needs DIR');
  const dir = args[0];
  let home = null;
  let seed = null;
  for (let i = 1; i < args.length; i++) {
    if (args[i] === '--home' && i + 1 < args.length) home = integer(args[++i], '--home');
    else if (args[i] === '--seed' && i + 1 < args.length) seed = args[++i];
    else throw new UsageError('unknown argument ' + args[i]);
  }
  if (home === null) throw new UsageError('--home is missing');
  const k = readKernel(dir);
  if (seed === null) seed = String(k.seeds[0].seed);
  const file = path.join(dir, `pages-${seed}.bin`);
  if (!fs.existsSync(file)) throw new UsageError(`no pages-${seed}.bin in ${dir}`);
  const pages = fs.readFileSync(file);
  const versions = journalVersions(readJournal(dir, home));
  const index = BigInt(k.index_offset) + BigInt(home);
  console.log(`Janus v1, ${describe(k)}, home ${home}${k.mode === 'face' ? ` (number ${index})` : ''}, seed ${seed}`);
  console.log('version  new seals  seals held  sum of w');
  let held = 0;
  for (const { version, runs } of versions) {
    let fresh = 0;
    let sum = 0;
    for (let i = 0; i < runs.length; i += 2) {
      for (let h = runs[i]; h < runs[i + 1]; h++) {
        for (let s = 0; s < 3; s++) {
          const b = pages[3 * h + s];
          if (b === undefined || b === 0xff) throw new Error(`the seal of home ${h} has no pages in pages-${seed}.bin`);
          sum += b & 4 ? 1 : -1;
        }
      }
      fresh += runs[i + 1] - runs[i];
    }
    held += fresh;
    console.log(`${String(version).padStart(7)}  ${String(fresh).padStart(9)}  ${String(held).padStart(10)}  ${String(sum).padStart(8)}`);
  }
}

// --- verify ---------------------------------------------------------------------------------

function cmdVerify(args) {
  let native = null;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--native' && i + 1 < args.length) native = args[++i];
    else throw new UsageError('unknown argument ' + args[i]);
  }
  if (native !== null && !fs.existsSync(native)) throw new UsageError(`no C kernel at ${native}`);
  let checks = 0;
  let failures = 0;
  const report = (ok, name, detail = '') => {
    checks++;
    if (!ok) failures++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ': ' + detail : ''}`);
  };
  const fixture = (name) => {
    const file = path.join(FIXTURES, name);
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
    report(false, name, 'missing in fixtures/janus');
    return null;
  };
  const guarded = (name, check) => {
    try {
      check();
    } catch (err) {
      report(false, name, err.message);
    }
  };
  const seconds = (t0) => `${((performance.now() - t0) / 1000).toFixed(1)} s`;

  // a. SHA-512 against Node, the digest chain against BigInt, the pulse table
  guarded('SHA-512', () => {
    const texts = ['', 'abc', 'two reports/321/0', `shared probe/20261224/${4n ** 202n - 1n}/2`, 'ü'.repeat(300)];
    const cases = texts.map((t) => new TextEncoder().encode(t));
    for (let n = 100; n <= 260; n++) cases.push(Uint8Array.from({ length: n }, (_, i) => (7 * i + n) & 255));
    const bad = cases.filter((m) => Buffer.from(sha512(m)).toString('hex') !== crypto.createHash('sha512').update(m).digest('hex'));
    report(!bad.length, 'SHA-512', bad.length ? `${bad.length} of ${cases.length} messages differ from node:crypto` : `${cases.length} messages equal node:crypto, lengths 0 to 600 bytes`);
  });
  guarded('digest chain', () => {
    const mask = (1n << 64n) - 1n;
    const reference = (z) => {
      z = (z + 0x9e3779b97f4a7c15n) & mask;
      z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & mask;
      z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & mask;
      return z ^ (z >> 31n);
    };
    let z = 4n;
    let bad = 0;
    for (let i = 0; i < 20000; i++) {
      if (mix64(z) !== reference(z)) bad++;
      z = reference(z) ^ BigInt(i);
    }
    for (const v of [0n, 1n, mask, 0xffffffffn, 0xffffffff00000000n, 1n << 63n, 0x61c8864680b583ebn]) if (mix64(v) !== reference(v)) bad++;
    report(!bad, 'mix64 on 32-bit halves', bad ? `${bad} values differ from BigInt arithmetic` : '20007 values equal BigInt arithmetic');
  });
  guarded('pulse table', () => {
    const digest = sha256(PULSE);
    const carried = CARRIED.every((flag, c) => flag === (PULSE.every((v, i) => i % 24 !== c || v === c) ? 1 : 0));
    const ok = PULSE.length === 86400 && digest === PULSE_SHA256 && sha256Hex(PULSE) === digest && digest === 'be5078d58dae0a946aed88c17d7ed0f9a40507ff5da9a3624b26e7acace14f82' && carried;
    report(ok, 'pulse table', `${PULSE.length} codes, SHA-256 ${digest}, ${CARRIED.reduce((a, b) => a + b, 0)} of 24 codes carried in every frame pair`);
  });

  // b. own input and pages of single homes against the Python reference
  const tapes = fixture('tapes.json');
  if (tapes) {
    guarded('tapes', () => {
      const top = 4n ** 202n;
      const rng = new PyRandom();
      const bad = [];
      let near = 0;
      let tickets = 0;
      for (const e of tapes) {
        const home = BigInt(e.home);
        // a home near 4^202 is the local home of a face of depth 12 or 13 in the level 202 screen
        const calls = [];
        for (const depth of [12, 13]) {
          const local = home - (top - 4n ** BigInt(depth));
          if (local >= 0n && local < 4n ** BigInt(depth)) calls.push([{ mode: 'face', level: depth, labelLevel: 202, seeds: [e.seed] }, local.toString()]);
        }
        if (calls.length) near++;
        else calls.push([{ mode: 'sphere', level: 12, seeds: [e.seed] }, e.home]);
        const want = JSON.stringify({ seed: e.seed, home: e.home, opening: e.opening, requests: e.requests, poles: e.poles, pages: e.pages });
        for (const [options, local] of calls) {
          if (JSON.stringify(tape(options, [local])[0]) !== want) bad.push(`seed ${e.seed} home ${e.home} (${options.mode} level ${options.level})`);
        }
        e.first_ticket.forEach((ticket, k) => {
          rng.seed(`shared probe/${e.seed}/${e.home}/${k}`).bits64();
          tickets++;
          if (((BigInt(rng.high) << 32n) | BigInt(rng.low)).toString() !== ticket) bad.push(`first ticket of seed ${e.seed} home ${e.home} slot ${k}`);
        });
      }
      report(!bad.length && tapes.length === 33, 'tapes of the Python reference', bad.length ? `differ: ${bad.slice(0, 3).join('; ')}` : `${tapes.length} homes (opening, requests, poles, pages), ${near} of them near 4^202 as face homes of level 202; ${tickets} first tickets`);
    });
  }

  // c. the recorded runs of the C kernel
  const stored = fixture('runs.json');
  for (const c of stored ? stored.runs : []) {
    const name = `run ${nativeArgs(c.options).join(' ').replace(/--/g, '')}`;
    guarded(name, () => {
      const t0 = performance.now();
      const { files, info } = run(c.options);
      const bad = [];
      if ([...files.keys()].sort().join() !== Object.keys(c.files).sort().join()) bad.push('file names');
      for (const [file, bytes] of files) if (c.files[file] !== sha256(bytes)) bad.push(file);
      if (JSON.stringify(comparable(JSON.parse(infoText(info)))) !== JSON.stringify(c.kernel)) bad.push('kernel.json');
      report(!bad.length, name, bad.length ? `differ: ${bad.join(', ')}` : `${files.size} files and kernel.json equal the C kernel (${seconds(t0)})`);
    });
  }

  // d. the digest of the Python reference for complete small spheres
  const digests = fixture('digests.json');
  for (const d of digests ? digests.digests : []) {
    const name = `reference digest level ${d.level} seed ${d.seed}`;
    guarded(name, () => {
      const t0 = performance.now();
      const { info } = run({ mode: 'sphere', level: d.level, seeds: [d.seed], named: 'all', full: true });
      const got = referenceDigest(d.level, d.seed);
      const ok = got === d.digest && info.seeds[0].disagreements === d.disagreements && info.last_version_max === d.last_version;
      report(ok, name, ok ? `${got}, ${d.disagreements} disagreements, last version ${d.last_version} (${seconds(t0)})` : `${got} with ${info.seeds[0].disagreements} disagreements and last version ${info.last_version_max}; the reference has ${d.digest}, ${d.disagreements} and ${d.last_version}`);
    });
  }

  // e. fresh runs of the C kernel, folder against folder
  if (native !== null) {
    const sets = [
      { mode: 'sphere', level: 2, seeds: ['7', '18446744073709551615'], named: '5,centre,last', neighbours: true, full: true },
      { mode: 'face', level: 5, labelLevel: 202, seeds: ['20261224'], named: 'centre', neighbours: true, radius: 14 },
    ];
    for (const options of sets) {
      const name = `native ${nativeArgs(options).join(' ').replace(/--/g, '')}`;
      guarded(name, () => {
        const theirs = nativeRun(native, options);
        const { files, info } = run(options);
        const mine = new Map([...files, ['kernel.json', new TextEncoder().encode(infoText(info))]]);
        const bad = [];
        if ([...mine.keys()].sort().join() !== [...theirs.keys()].join()) bad.push('file names');
        for (const [file, bytes] of mine) {
          const other = theirs.get(file);
          if (!other) continue;
          if (file === 'kernel.json') {
            const parse = (b) => JSON.stringify(comparable(JSON.parse(new TextDecoder().decode(b))));
            if (parse(bytes) !== parse(other)) bad.push(file);
          } else if (Buffer.compare(bytes, other) !== 0) bad.push(file);
        }
        report(!bad.length, name, bad.length ? `differ: ${bad.join(', ')}` : `${files.size} files byte for byte, kernel.json field for field`);
      });
    }
    guarded('native tape', () => {
      const homes = ['0', '1', '4095', '16777215'];
      const flags = ['--mode', 'face', '--level', '12', '--label-level', '202', '--seeds', '321,18446744073709551615'];
      const theirs = execFileSync(native, [...flags, '--tape', homes.join(',')], { encoding: 'utf8' });
      const mine = tapeText(tape({ mode: 'face', level: 12, labelLevel: 202, seeds: '321,18446744073709551615' }, homes));
      report(mine === theirs, 'native tape', mine === theirs ? `${homes.length} homes of a level 202 face, two seeds, the same text` : 'the printed tapes differ');
    });
  }

  console.log(`${checks - failures} of ${checks} checks passed`);
  if (failures) throw new Error(`${failures} of ${checks} checks failed`);
}

// --- main -----------------------------------------------------------------------------------

const USAGE =
  'usage: janus.mjs run --mode sphere|face --level L [--label-level A] --seeds a,b --named 0,centre,last|all [--neighbours] (--full | --radius R) [--no-atlas] [--prepare FILE.json] [--receipts] --out DIR | tape --level L [--mode face --label-level A] --seeds a,b --homes h1,h2 [--prepare FILE.json] | info DIR | journal DIR --home H [--seed S] | verify [--native PATH]';

export function main(argv) {
  const [command, ...args] = argv;
  try {
    const commands = { run: cmdRun, tape: cmdTape, info: cmdInfo, journal: cmdJournal, verify: cmdVerify };
    if (!commands[command]) throw new UsageError(command ? 'unknown command ' + command : '');
    commands[command](args);
    return 0;
  } catch (err) {
    if (err instanceof UsageError) {
      console.error(err.message ? `${USAGE} (${err.message})` : USAGE);
      return 2;
    }
    console.error('janus: ' + err.message);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
