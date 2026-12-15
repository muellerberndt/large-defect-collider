// The reading panel of the excitation catalogue, shared by every law. A law's catalogue
// page supplies its own measurement tables in the schema oph.observer-census.information.v1
// and its own wording; the controls, figures and information measures are the same.
import { posterior, sum } from './reading-model.js';

export const fmt = (x) => x.toLocaleString('en-US');
// 8.8e-10 is printed as 8.80 × 10⁻¹⁰.
const power = (x) => x.toExponential(2).replace(/e([+-])(\d+)$/, (_, sign, digits) => ' × 10' + (sign === '-' ? '⁻' : '') + [...digits].map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]).join(''));
export const bits = (x) => (x == null ? '—' : x === 0 ? '0' : x < 0.0001 ? power(x) : x.toFixed(4));
export const pct = (x) =>
  x === 1 ? '100%' : x < 0.0001 ? '<0.01%' : x > 0.9999 ? '>99.99%' : (x * 100).toFixed(2) + '%';
export const missing = 'No matches for this comparison.';
export const heading = (tag, title, intro) =>
  '<p class="micro">' + tag + '</p><h2>' + title + '</h2><p>' + intro + '</p>';
export const stats = (items) =>
  '<div class="stats">' +
  items.map(([n, label]) => '<div><b>' + n + '</b>' + label + '</div>').join('') +
  '</div>';
export const more = (label, info) => '<details><summary>' + label + '</summary>' + info + '</details>';
export const table = (titles, rows) =>
  '<div class="scroll" role="table">' +
  [titles, ...rows]
    .map(
      (row, i) =>
        '<div class="grid-line" role="row">' +
        row.map((s) => '<span role="' + (i ? 'cell' : 'columnheader') + '">' + s + '</span>').join('') +
        '</div>',
    )
    .join('') +
  '</div>';
export function bars(rows) {
  const n = sum(rows.map((x) => x[1]));
  return (
    '<div class="distribution">' +
    rows
      .filter((x) => x[1])
      .map(
        ([label, count]) =>
          '<div class="dist"><span>' +
          label +
          '</span><div class="bar"><i style="width:' +
          (100 * count) / n +
          '%"></i></div><span>' +
          fmt(count) +
          '</span><span>' +
          pct(count / n) +
          '</span></div>',
      )
      .join('') +
    '</div>'
  );
}
export const select = (id, title, items, chosen) =>
  '<label>' +
  title +
  '<select id="' +
  id +
  '">' +
  items
    .map(
      ([value, name]) =>
        '<option value="' +
        value +
        '"' +
        (String(value) === String(chosen) ? ' selected' : '') +
        '>' +
        name +
        '</option>',
    )
    .join('') +
  '</select></label>';
export const controls = (...items) => '<div class="choices">' + items.join('') + '</div>';
export const methods = more(
  'What do the bits mean?',
  '<p>Give each eligible record one vote. A reading seen in a fraction p of those records has surprisal −log₂ p bits. Entropy averages this quantity. The remaining entropy uses the distribution of possible explanations <strong>within that reading</strong>. Zero means one recorded alternative in this sample. It can still hide distinctions the experiment never tested.</p><p>Information gain for a particular reading compares the proportions after selection with those before selection using KL divergence. Its average is mutual information. Both depend on the chosen population. These figures describe record frequencies. They supply no thermodynamic entropy or independent probability law for the universe.</p>',
);
// One information reading: choose a comparison and an outcome, read the matching records,
// the bits of surprisal and the remaining uncertainty. entry is [tag, title, intro, tests,
// scope, example] in the law's wording, sources the closing links of the panel.
export function informationReading({ body, data, entry, key, args: [test, value], sources, noMatch, route }) {
  const el = (id) => document.getElementById(id);
  const on = (id, fn) => (el(id).onchange = () => fn(el(id).value));
  const focus = (id) => el(id)?.focus({ preventScroll: true });
  const [tag, title, intro, tests, scope, example] = entry;
  const choice = test == null ? tests[0] : tests.find((t) => t[0] === test);
  if (!choice) return noMatch(key);
  const [id, y, x] = choice;
  const t = data.comparisons.find((c) => c.id === id),
    opts = t.y_labels;
  if (value != null && !opts.includes(value)) return noMatch(key);
  if (value == null) value = opts.includes('0') ? '0' : opts[0];
  const sel = posterior(t, value);
  const find = (id) => data.comparisons.find((c) => c.id === id);
  const note =
    key === 'primary' && find('pair_primary') && find('pair_U')
      ? '<p class="note">Signing keeps the two possible directions distinct. Reading only U loses ' +
        bits(
          data.comparisons.find((c) => c.id === 'pair_primary').mutual_bits -
            data.comparisons.find((c) => c.id === 'pair_U').mutual_bits,
        ) +
        ' bits about the ordered loads on average. It keeps all the evidence for the strict versus quiet decision.</p>'
      : key === 'load' && data.substrate
        ? '<p class="note">Across all prepared owners the remaining code uncertainty averages at most ' +
          bits(data.substrate.load_only_unresolved_upper_bits) +
          ' bits with load alone and ' +
          bits(data.substrate.load_charge_unresolved_upper_bits) +
          ' with load and charge. These are bounds from the declared code.</p>'
        : '';
  const change = (test, v, what) => {
    informationReading({ body, data, entry, key, args: [test, v], sources, noMatch, route });
    route(key, test, el('outcome').value);
    focus(what);
  };
  body.innerHTML =
    heading(tag, title, intro) +
    controls(
      select(
        'comparison',
        'Comparison',
        tests.map(([i, a, b]) => [
          i,
          a
            .replace('Signed change in thirds of e', 'Signed d')
            .replace('Transfer in thirds of e', 'Transfer')
            .replace(' in thirds of e', '')
            .replace(/Coverage through version [\d,]+/, 'Coverage') +
            ' → ' +
            b,
        ]),
        id,
      ),
      select(
        'outcome',
        y,
        opts.map((v) => [v, v]),
        value,
      ),
    ) +
    (sel
      ? stats([
          [fmt(sel.n), 'matching records'],
          [bits(sel.surprise), 'bits of surprisal'],
          [bits(sel.remaining), 'bits still unresolved'],
        ]) +
        '<h3>' +
        x +
        ' consistent with this reading</h3>' +
        bars(t.x_labels.map((v, i) => [v.replaceAll('_', ' '), sel.counts[i]])) +
        '<p>' +
        scope +
        '</p><p>' +
        example +
        '</p>' +
        '<h3>Information about the substrate</h3><p>Among ' +
        fmt(t.n) +
        ' eligible records the reading has entropy <strong>' +
        bits(t.y_bits) +
        ' bits</strong>. This outcome shifts the distribution of ' +
        t.x.toLowerCase() +
        ' by <strong>' +
        bits(t.given_y[opts.indexOf(value)].shift_bits) +
        ' bits</strong>. The average gain over outcomes is ' +
        bits(t.mutual_bits) +
        ' bits.</p>' +
        note
      : missing) +
    methods +
    more(
      'All recorded outcomes',
      table(
        ['Reading', 'Records', 'Entropy (bits)'],
        data.rows.map((r) => [r.reading + ' · ' + r.observer, fmt(r.n), bits(r.bits)]),
      ),
    ) +
    sources;
  on('comparison', (v) => change(v, undefined, 'comparison'));
  on('outcome', (v) => change(id, v, 'outcome'));
}
