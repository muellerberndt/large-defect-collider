// Pure functions used by the catalogue and its independent receipt checks.
export const sum = (values) => values.reduce((a, b) => a + b, 0);
export function entropy(counts) {
  const n = sum(counts);
  return n ? sum(counts.filter((x) => x > 0).map((x) => (x / n) * Math.log2(n / x))) : null;
}
export function posterior(table, value) {
  const j = table.y_labels.indexOf(value);
  if (j < 0) return null;
  const counts = table.counts.map((row) => row[j]),
    n = sum(counts);
  if (!n) return null;
  return { n, counts, remaining: entropy(counts), surprise: Math.log2(table.n / n) };
}
export function footprints(data, u, receiver) {
  const matches = data.cells.filter(
    ([v, r]) => (u === 'any' || String(v) === u) && (receiver === 'any' || r === receiver),
  );
  function grouped(i) {
    const map = new Map();
    for (const row of matches) map.set(row[i], (map.get(row[i]) || 0) + row[5]);
    return [...map].sort((a, b) => b[1] - a[1]);
  }
  const classes = grouped(4),
    counts = classes.map((r) => r[1]);
  return { n: sum(counts), classes, shapes: grouped(2), sizes: grouped(3), remaining: entropy(counts) };
}
export function trajectory(lambda, x, n = 32) {
  const values = [x, x * (1 - lambda / 9)];
  while (values.length <= n) values.push((2 - lambda / 9) * values.at(-1) - values.at(-2));
  return values;
}
export function fraction(n, d = 1) {
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const g = gcd(Math.abs(n), d);
  return d === g ? String(n / g) : n / g + '/' + d / g;
}

// First field comparison on footprint 79044661257994. The six controls
// have exact increments in sixths of the instrument unit (e/3).
export function chargedRoutePrediction(readings) {
  const [a, b, c] = readings.map((s) => {
    const [n, d = 1] = s.split('/').map(Number);
    const sixths = (6 * n) / d;
    if (!Number.isSafeInteger(sixths)) throw Error('Unexpected charged route increment');
    return sixths;
  });
  return {
    transfers: [fraction(9 * a, 6), fraction(9 * (a + b), 6), fraction(18 * c, 6)],
    fourth: fraction(-a - b - 2 * c, 6),
  };
}

// Preserve every station hit. A single endpoint may be a booked receiver.
export function linkFootprints(record, index) {
  const hits = {};
  for (const [i, e] of record.archive.seams.entries()) {
    const x = index.stations[e[0]] || [],
      y = index.stations[e[3]] || [];
    for (const id of new Set([...x, ...y])) {
      const item = (hits[id] ??= { id, profile: index.footprints[id], offsets: [], strict: [], nonzero: [] });
      if (x.includes(id) && !item.offsets.includes(e[0])) item.offsets.push(e[0]);
      if (y.includes(id) && !item.offsets.includes(e[3])) item.offsets.push(e[3]);
      if (e[8] && x.includes(id) && y.includes(id)) {
        item.strict.push(i);
        if (e[6]) item.nonzero.push(i);
      }
    }
  }
  return Object.values(hits);
}
