#!/usr/bin/env node
// The repair laws of the collider on the command line. Run directly, it lists them.
// A reader imports takeLaw: it removes --law NAME from the arguments and returns the
// registered law, or stops with exit status 2 when that tool cannot run the law.
import {fileURLToPath} from 'node:url';
import {DATASETS,DEFAULT_LAW,LAWS,LAW_ALIASES,PROGRAMME,lawById,lawSourceURL,resolveLaw} from '../docs/LSS/laws.js';

export {DEFAULT_LAW,LAWS,lawById};

function refuse(message) {
  console.error(message);
  process.exit(2);
}

// Accepts --law NAME and --law=NAME once, a registered name or its short form (v3, v4).
// Without the option the law comes from the environment variable LDC_LAW, else it is
// `fallback`. `runs` lists the laws the calling tool can run; any other registered law is
// refused with the command that runs it.
export function takeLaw(argv = process.argv, {runs = [DEFAULT_LAW], fallback = runs[0], tool = toolName()} = {}) {
  let name = null;
  for (let i = 0; i < argv.length; i++) {
    const match = /^--law(?:=(.*))?$/.exec(argv[i]);
    if (!match) continue;
    if (name != null) refuse('--law is given twice. Use --help.');
    const value = match[1] ?? argv[i + 1];
    if (value == null || value === '' || (match[1] == null && value.startsWith('--'))) refuse('--law needs the name of a law. Run node tools/laws.mjs to list them.');
    argv.splice(i, match[1] == null ? 2 : 1);
    name = value;
    i--;
  }
  // Help is always available: a shell's LDC_LAW does not apply to it, an explicit --law does.
  const env = argv.some(a => a === '--help' || a === '-h') ? '' : process.env.LDC_LAW;
  const from = name != null ? '' : env ? ' (from LDC_LAW)' : '';
  name ??= env || fallback;
  const law = resolveLaw(name);
  if (!law) refuse(`The collider has no law named ${name}${from}. Run node tools/laws.mjs to list them.`);
  if (!law.kernel) refuse(`${law.label} is ${law.status === 'development' ? 'in development' : law.status}: the collider has no kernel or runs for it yet.`);
  if (!runs.includes(law.id)) {
    const can = runs.map(id => lawById(id).label).join(' and ');
    refuse(`${tool} runs ${can}, not ${law.label}${from}. For ${law.label} use ${law.command}.`);
  }
  return law;
}

function toolName() {
  const script = process.argv[1] ?? '';
  return script ? 'node ' + script.split(/[\\/]/).slice(-2).join('/') : 'This tool';
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    console.log(`node tools/laws.mjs [--json]

Lists the repair laws the collider names, with the RER source, the pinned revision,
the release, the data recorded under each and the command line that runs it.
${DEFAULT_LAW} is the default.

Choosing a law on the command line:
  --law NAME     on any tool, with NAME a registered name or its short form
                 (${Object.entries(LAW_ALIASES).map(([k, v]) => k + ' = ' + v).join(', ')})
  LDC_LAW=NAME   the same for every command of a shell, e.g. export LDC_LAW=v4
A tool refuses a law it cannot run and names the command that runs it:
${LAWS.map(law => '  ' + (Object.keys(LAW_ALIASES).find(k => LAW_ALIASES[k] === law.id) ?? law.id) + '  ' + law.command).join('\n')}
The web pages take ?law=NAME and move to that law's pages.`);
    process.exit(0);
  }
  if (args.some(arg => arg !== '--json')) refuse('node tools/laws.mjs [--json]. Use --help.');
  if (args.includes('--json')) {
    console.log(JSON.stringify({schema: 'ldc-laws/1', default: DEFAULT_LAW, datasets: DATASETS, programme: PROGRAMME, laws: LAWS}, null, 2));
  } else {
    for (const law of LAWS) {
      console.log(`${law.id}${law.id === DEFAULT_LAW ? ' (default)' : ''} · ${law.label} · ${law.status}`);
      console.log(`  RER: ${lawSourceURL(law)}`);
      console.log(`  Kernel: ${law.kernel ?? 'none'} · Release: ${law.release ?? 'none'}${law.campaign ? ' · Campaign: ' + law.campaign : ''}`);
      console.log(`  Command line: ${law.command ?? 'none'}`);
      console.log(`  Data: ${law.datasets.length ? law.datasets.join(', ') : 'none'}`);
    }
  }
}
