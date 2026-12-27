// Checks the registry of the player's views (docs/player/registry.js): every view names a
// module that exports mount, style sheets and checks that exist, and questions in one of
// the three groups. Run identifiers have the form of the release; given the folder of the
// release (first argument or LIR_RELEASE), each one must be a run of its manifest.
//
//   node tools/level-registry-test.mjs [RELEASE-DIR]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {groups, views, viewNamed, optionsOf, entryHref} from '../docs/player/registry.js';

const root = new URL('../', import.meta.url);
const file = path => fileURLToPath(new URL(path, root));
const exists = path => fs.existsSync(file(path));
const player = path => new URL(path, new URL('docs/player/', root));

const names = new Set();
const groupIds = new Set(groups.map(group => group.id));
const runIds = new Set();
let questions = 0;

for (const view of views) {
  assert.match(view.name, /^[a-z]+$/, 'view name');
  assert(!names.has(view.name), 'two views named ' + view.name);
  names.add(view.name);
  assert(view.title?.length, view.name + ' has a title');
  const module = player(view.module);
  assert(fs.existsSync(module), view.name + ': ' + view.module + ' exists');
  assert.match(fs.readFileSync(module, 'utf8'), /export function mount\(/, view.name + ' exports mount');
  for (const sheet of view.css) assert(fs.existsSync(player(sheet)), view.name + ': ' + sheet + ' exists');
  assert(view.tests?.length, view.name + ' names its checks');
  for (const test of view.tests) assert(exists(test), view.name + ': ' + test + ' exists');
  assert(view.entries.length, view.name + ' answers a question');
  for (const entry of view.entries) {
    questions++;
    assert(groupIds.has(entry.group), view.name + ': group ' + entry.group);
    assert.match(entry.question, /\?$/, view.name + ': a question ends with a question mark');
    for (const id of [...(entry.runs ?? []), ...(entry.bank ? [entry.bank] : [])]) {
      assert.match(id, /^[A-Z0-9]+(-[A-Z0-9]+)+$/, view.name + ': run identifier ' + id);
      runIds.add(id);
    }
    const href = entryHref(view, entry);
    const address = new URL(href, 'https://example.org/');
    const query = address.searchParams;
    assert.equal(viewNamed(query.get('view')), view, href + ' opens ' + view.name);
    if (entry.hash) {
      assert.match(entry.hash, /^[a-z]+(-[a-z]+)*$/, view.name + ': section ' + entry.hash);
      assert.equal(address.hash, '#' + entry.hash, href + ' names its section');
      assert(fs.readFileSync(module, 'utf8').includes('id="' + entry.hash + '"'), view.name + ' has a section ' + entry.hash);
    }
    for (const [key, value] of Object.entries(entry.params ?? {})) {
      if (!view.options) assert.equal(optionsOf(view, query)[key], String(value), href + ' passes ' + key);
    }
    for (const [label, params] of entry.links ?? []) {
      assert(label.length, view.name + ': a link has a label');
      assert.equal(viewNamed(new URL(entryHref(view, {params}), 'https://example.org/').searchParams.get('view')), view);
    }
  }
}
assert.equal(viewNamed(null)?.name, 'settle', 'the player opens the settling screen by default');
assert.equal(viewNamed('nothing'), null);

// The README lists every view of the player.
const readme = fs.readFileSync(file('README.md'), 'utf8');
for (const view of views) {
  if (view.name !== 'settle') assert(readme.includes('?view=' + view.name), 'README lists ?view=' + view.name);
}

// A view module in the folder that the registry does not name is reported.
const named = new Set(views.map(view => view.module.replace('./', '')));
const loose = fs.readdirSync(file('docs/player'))
  .filter(name => /^level-view-[a-z]+\.js$/.test(name) && !named.has(name));
if (loose.length) console.log('Not in the registry: ' + loose.join(', '));

const release = process.argv[2] ?? process.env.LIR_RELEASE;
let checked = 0;
if (release) {
  const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', 'file://' + fs.realpathSync(release) + '/'), 'utf8'));
  const known = new Set(manifest.runs.map(run => run.id));
  for (const id of runIds) assert(known.has(id), id + ' is a run of release ' + manifest.release);
  checked = runIds.size;
}
console.log(`${views.length} views, ${questions} questions in ${groups.length} groups, ${runIds.size} run identifiers` +
  (checked ? `, each a run of the release` : ' (give the release folder to check them against its manifest)') + '.');
