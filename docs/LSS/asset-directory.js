// Pages can move independently of their data, workers and compiled kernels.
export function dataDirectory(override) {
  const base = new URL(override || 'data/', override ? location.href : import.meta.url);
  if (!base.pathname.endsWith('/')) base.pathname += '/';
  return base;
}
