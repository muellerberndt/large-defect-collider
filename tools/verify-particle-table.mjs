// Verify the subjective mapping and the independently computed experimental coverage.
import { data as map, render, renderGuide } from './build-particle-table.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const docs = new URL('../docs/', import.meta.url),
  run = 'level202-r7904';
const bytes = readFileSync(new URL('LSS/data/excitations/' + run + '-lead-ranking.json', docs)),
  ranking = JSON.parse(bytes);
const roster = JSON.parse(readFileSync(new URL('data/top-candidates.json', docs))),
  page = readFileSync(new URL('standard-model.html', docs), 'utf8'),
  guide = readFileSync(new URL('particle-guide.html', docs), 'utf8');
assert.deepEqual(
  [ranking.schema, ranking.run, ranking.release, roster.default_run],
  ['ldc.particle-lead-ranking.v1', run, roster.release, run],
);
// The roster pins the ranking by digest, which remains the benchmark for the catalogue checklist.
assert.equal(roster.runs[run].lead_ranking_sha256, createHash('sha256').update(bytes).digest('hex'));

for (const [file, digest] of Object.entries(ranking.input_sha256)) {
  const input = readFileSync(new URL('LSS/data/excitations/' + file, docs));
  assert.equal(createHash('sha256').update(input).digest('hex'), digest, file);
}
const leads = ranking.leads,
  questions = Object.keys(ranking.questions),
  designs = Object.keys(ranking.designs);
// A score counts the questions credited to a lead, each on a registered design. A rank counts the distinct higher scores.
const rankOf = (scores, id) => 1 + new Set(Object.values(scores).filter((s) => s > scores[id])).size;
const scores = Object.fromEntries(Object.entries(leads).map(([id, lead]) => [id, lead.score]));
// Independently match questions to designs, allowing a displaced question
// to use another eligible design when one comparison is withdrawn.
function coverage(measured, omitted) {
  const assigned = new Map();
  function match(question, seen) {
    for (const { design } of measured[question] ?? []) {
      assert.ok(designs.includes(design));
      if (design === omitted || seen.has(design)) continue;
      seen.add(design);
      if (!assigned.has(design) || match(assigned.get(design), seen)) {
        assigned.set(design, question);
        return true;
      }
    }
    return false;
  }
  for (const question of questions) match(question, new Set());
  return assigned.size;
}
const replacement = { source: [{ design: 'primary' }, { design: 'rim' }], control: [{ design: 'field' }] };
assert.equal(coverage(replacement, 'primary'), 2);
assert.equal(coverage({ source: [{ design: 'rim' }], control: [{ design: 'rim' }] }), 1);
for (const [id, lead] of Object.entries(leads)) {
  const credited = Object.keys(lead.credited);
  assert.ok(
    credited.every((q) => questions.includes(q)),
    id,
  );
  assert.equal(lead.score, credited.length, id + ' score');
  assert.equal(lead.rank, rankOf(scores, id), id + ' rank');
  assert.equal(lead.score, coverage(lead.measured), id + ' maximum matching');
  assert.equal(
    new Set(Object.values(lead.credited).map((p) => p.design)).size,
    lead.score,
    id + ' reused a design',
  );
  for (const [question, proof] of Object.entries(lead.credited)) {
    assert.ok(
      lead.measured[question].some((candidate) => Object.keys(proof).every((k) => candidate[k] === proof[k])),
      id + ' ' + question + ' lacks that measurement',
    );
  }
  // With one design removed, the score and the rank stay inside the stated ranges.
  const without = designs.map((design) => ranking.leave_one_design_out[design][id]);
  assert.deepEqual(
    lead.score_range,
    [Math.min(...without.map((w) => w.score)), Math.max(...without.map((w) => w.score))],
    id + ' score range',
  );
  assert.deepEqual(
    lead.rank_range,
    [Math.min(...without.map((w) => w.rank)), Math.max(...without.map((w) => w.rank))],
    id + ' rank range',
  );
  assert.ok(lead.alternative.length > 10 && lead.score <= 5);
}
for (const design of designs) {
  const reduced = Object.fromEntries(
    Object.entries(ranking.leave_one_design_out[design]).map(([id, w]) => [id, w.score]),
  );
  assert.deepEqual(Object.keys(reduced).sort(), Object.keys(leads).sort());
  for (const [id, w] of Object.entries(ranking.leave_one_design_out[design])) {
    assert.equal(w.rank, rankOf(reduced, id), design + ' ' + id);
    assert.equal(w.score, coverage(leads[id].measured, design), design + ' ' + id + ' score');
  }
}

// The public map can change without changing a single coverage score.
const checklist = JSON.parse(readFileSync(new URL('LSS/data/observer-readings/species.json', docs)));
const footprints = JSON.parse(readFileSync(new URL('LSS/data/observer-readings/footprint-links.json', docs)));
assert.equal(checklist.ranking_sha256, createHash('sha256').update(bytes).digest('hex'));
assert.equal(checklist.identified, 0);
assert.equal(checklist.conventional_targets, 17);
assert.equal(map.schema, 'ldc.particle-guesses.v1');
assert.equal(map.referenceRun, run);
assert.equal(map.referenceManifest, ranking.native_manifest_sha256);
assert.equal(map.release, ranking.release);
assert.equal(map.scale.length, 6);
assert.equal(map.particles.length, 30);
assert.equal(new Set(map.particles.map((t) => t.id)).size, 30);
assert.equal(new Set(map.particles.map((t) => t.test)).size, 30);
assert.equal(new Set(map.particles.map((t) => (t.overbar ? 'bar' : '') + t.symbol)).size, 30);
const rowBlocks = page.match(/<tbody class="map-entry"[^>]*>[\s\S]*?<\/tbody>/g) ?? [],
  articles = guide.match(/<article\b[^>]*>[\s\S]*?<\/article>/g) ?? [];
assert.equal(rowBlocks.length, 30);
assert.equal(articles.length, 13);
assert.equal(render(page), page, 'Rebuild docs/standard-model.html with node tools/build-particle-table.mjs');
assert.equal(
  renderGuide(guide),
  guide,
  'Rebuild docs/particle-guide.html with node tools/build-particle-table.mjs',
);
assert.equal(Object.keys(map.groups).length, 13);
assert.deepEqual(Object.keys(map.groups).sort(), Object.keys(leads).sort());
const normalize = (s) => s.toLowerCase().normalize('NFKC').replaceAll('−', '-');
const html = (s) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const byId = (blocks, id) => blocks.find((b) => b.slice(0, b.indexOf('>')).includes(' id="' + id + '"'));
for (const [id, entry] of Object.entries(map.groups)) {
  const rows = map.particles.filter((t) => t.group === id);
  const expected = roster.studies[id].targets.map(normalize).sort();
  assert.deepEqual(rows.map((t) => normalize(t.name)).sort(), expected, id);
  assert.deepEqual(checklist.rows.find((t) => t.id === id).score, leads[id].score);
  assert(Number.isInteger(entry.vibe) && entry.vibe >= 0 && entry.vibe <= 5);
  assert(entry.reading && entry.scope && entry.alternative && entry.evidence && entry.candidate);
  const article = byId(articles, id);
  assert.ok(article, id + ' guide');
  assert.equal(entry.steps.length, 3, id + ' explanation');
  assert.ok(entry.summary.trim(), id + ' summary');
  const explanation = [entry.title, entry.special, entry.role, ...entry.steps, entry.finding];
  for (const value of [...explanation, entry.evidence, entry.alternative]) {
    assert.ok(value.trim() && article.includes(html(value)), id + ' missing guide text: ' + value);
  }
  assert.ok(article.includes('href="' + html(entry.experiment) + '"'), id + ' experiment link');
  const [file, anchor] = entry.experiment.split('#');
  assert(readFileSync(new URL(file, docs), 'utf8').includes('id="' + anchor + '"'), entry.experiment);
  if (entry.receipt) assert(readFileSync(new URL(entry.receipt, docs)).length);
  if (entry.footprint) assert(leads[id].bookmarks.includes(entry.footprint), id);
  assert(page.includes('id="' + id + '"'), id + ' old group link');
  for (const row of rows) {
    assert(row.symbol && row.test && row.name && row.id && /^[a-z0-9-]+$/.test(row.id));
    const block = byId(rowBlocks, row.id);
    assert.ok(block, row.id);
    assert.equal(block.match(/<tr\b/g)?.length, 1, row.id + ' should be a single summary row');
    const text = block.replace(/<[^>]*>/g, ' ');
    assert.ok(text.includes(html(entry.summary)), row.id + ' summary');
    assert.ok(block.includes('href="particle-guide.html#' + id + '"'), row.id + ' guide link');
    assert.ok(article.includes('href="standard-model.html#' + row.id + '"'), row.id + ' return link');
    assert.ok(article.includes(html(row.test)), row.id + ' individual test');
    for (const detail of [entry.evidence, entry.alternative, row.test]) {
      assert.ok(!text.includes(html(detail)), row.id + ' detail belongs in the guide');
    }
  }
}
const linked = new Set(Object.values(leads).flatMap((g) => g.bookmarks));
assert.equal(linked.size, 4);
assert([...linked].every((id) => !Object.hasOwn(footprints.footprints, id)));
assert.equal(footprints.manifest_sha256, map.referenceManifest);
const hops = JSON.parse(readFileSync(new URL(map.groups.neutrinos.receipt, docs)));
for (const key of ['charged-leptons', 'neutrinos']) {
  const group = map.groups[key],
    source = hops.sources.find((s) => s.component_id === group.footprint);
  for (const role of ['source', 'first_receiver', 'second_receiver']) {
    const ix = source.roles.indexOf(role);
    assert(group.evidence.includes(String(source.stations[ix].offset)));
  }
}
assert.match(page, /No individual species is confirmed/);
assert.match(page, /A subjective match out of 5/);
assert.match(page, /It gives no probability/);
// The roster quotes a lead score in two study notes. Each equals the ranking.
for (const [, text, score] of JSON.stringify(roster).matchAll(
  /(Neutral weak-branch|Negative charged-lepton) lead (\d)\/5/g,
))
  assert.equal(
    Number(score),
    leads[text.startsWith('Neutral') ? 'neutrinos' : 'charged-leptons'].score,
    text,
  );
console.log(
  'Verified 30 particle summaries, 13 guides, individual tests and evidence links. The separate checklist scores, ranks and omission ranges recompute.',
);
