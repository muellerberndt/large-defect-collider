#!/usr/bin/env node
// The repair laws of the collider on the command line. Run directly, it lists them.
// A reader imports takeLaw: it removes --law NAME from the arguments and returns the
// registered law, or stops with exit status 2 when the collider cannot run that law.
import {fileURLToPath} from 'node:url';
import {DATASETS,DEFAULT_LAW,LAWS,PROGRAMME,lawById,lawSourceURL} from '../docs/LSS/laws.js';

export {DEFAULT_LAW,LAWS,lawById};

function refuse(message) {
  console.error(message);
  process.exit(2);
}

// Accepts --law NAME and --law=NAME once. The default law needs no option.
export function takeLaw(argv = process.argv) {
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
  const law = lawById(name ?? DEFAULT_LAW);
  if (!law) refuse(`The collider has no law named ${name}. Run node tools/laws.mjs to list them.`);
  if (!law.kernel) refuse(`${law.label} is ${law.status === 'development' ? 'in development' : law.status}: the collider has no kernel or runs for it yet.`);
  return law;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    console.log(`node tools/laws.mjs [--json]

Lists the repair laws the collider names, with the RER source, the pinned revision,
the release and the data recorded under each. ${DEFAULT_LAW} is the default.
Every reader that takes options accepts --law NAME and refuses a law without a kernel.
The web pages take ?law=NAME.`);
    process.exit(0);
  }
  if (args.some(arg => arg !== '--json')) refuse('node tools/laws.mjs [--json]. Use --help.');
  if (args.includes('--json')) {
    console.log(JSON.stringify({schema: 'ldc-laws/1', default: DEFAULT_LAW, datasets: DATASETS, programme: PROGRAMME, laws: LAWS}, null, 2));
  } else {
    for (const law of LAWS) {
      console.log(`${law.id}${law.id === DEFAULT_LAW ? ' (default)' : ''} · ${law.label} · ${law.status}`);
      console.log(`  RER: ${lawSourceURL(law)}`);
      console.log(`  Kernel: ${law.kernel ?? 'none'} · Release: ${law.release ?? 'none'}`);
      console.log(`  Data: ${law.datasets.length ? law.datasets.join(', ') : 'none'}`);
    }
  }
}
