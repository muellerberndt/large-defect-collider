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
