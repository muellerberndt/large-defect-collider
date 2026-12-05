import {sha256} from './digest.js';
// The release encodes the three actual material mouth labels at each archived
// address. Every triple was compared with the published native port table.
const dataFolder = new URL('./data/', import.meta.url);
const releaseDigest = '8b5d5f4de59faa63cf13df56eb504d4cfe29d5d4247fe4679a9bc9e7a65aaaca';
const charts = new Map();

function reader(certificate, board) {
  const spec = certificate.boards[board];
  const frames = certificate.material_ports_by_slot.map(ports => Object.freeze(ports.slice()));
  const children = certificate.child_frames;
  let from = 0;
  const coverage = [];
  for (let i = 0; i < spec.coverage_gap_length_pairs.length; i += 2) {
    const start = from + spec.coverage_gap_length_pairs[i];
    from = start + spec.coverage_gap_length_pairs[i + 1];
    coverage.push([start, from]);
  }
  function chartFor(node) {
    if (node == null || (typeof node === 'object' && node.coverage != null &&
        !['core', 'halo'].includes(node.coverage))) return null;
    const key = typeof node === 'object' ? node.offset : node;
    if (!Number.isSafeInteger(key) || key < 0) return null;
    let lo = 0, hi = coverage.length;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (coverage[mid][1] <= key) lo = mid + 1;
      else hi = mid;
    }
    if (lo === coverage.length || coverage[lo][0] > key) return null;
    return frameOf(key);
  };
  // The frame rule itself, for every key of the chart. The archived coverage above restricts the chart to the
  // addresses whose labels were compared one by one. The rule gives the same labels on every owner of the
  // largest registered cut, so a live camera checks its port labels with it everywhere.
  function frameOf(key) {
    let state = spec.root_frame;
    for (let shift = 2 * (spec.chart_depth - 1); shift >= 0; shift -= 2) {
      state = children[state][(key >>> shift) & 3];
    }
    return frames[state];
  }
  chartFor.rule = key => Number.isSafeInteger(key) && key >= 0 && key < 4 ** spec.chart_depth ? frameOf(key) : null;
  return chartFor;
}

// Headless tools read the chart from the checkout. A browser fetches it.
const read = async (url, options) => new URL(url).protocol !== 'file:' ? fetch(url, options) : {ok: true, arrayBuffer: async () => {
  const bytes = await (await import('node:fs/promises')).readFile(new URL(url));
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}};

export async function loadMaterialPortChart(board, {base = dataFolder, signal, load = read} = {}) {
  if (board !== 'l13' && board !== 'l202') throw new Error('Unknown material port board.');
  const folder = new URL(base ?? dataFolder, globalThis.location?.href ?? import.meta.url);
  if (!folder.pathname.endsWith('/')) folder.pathname += '/';
  const path = new URL('material-ports.json', folder).href;
  if (!charts.has(path)) {
    const response = await load(path, {signal});
    if (!response.ok) throw new Error('The archived material port chart is unavailable.');
    const bytes = await response.arrayBuffer();
    {
      const checksum = await sha256(bytes);
      const hex = Array.from(new Uint8Array(checksum), b => b.toString(16).padStart(2, '0')).join('');
      if (hex !== releaseDigest) throw new Error('Material port chart differs from the verified release.');
    }
    const certificate = JSON.parse(new TextDecoder().decode(bytes));
    if (certificate.version !== 1) throw new Error('Unknown material port chart format.');
    charts.set(path, {l13: reader(certificate, 'l13'), l202: reader(certificate, 'l202')});
  }
  return charts.get(path)[board];
}

export async function materialPortChart(board, node, options) {
  return (await loadMaterialPortChart(board, options))(node);
}
