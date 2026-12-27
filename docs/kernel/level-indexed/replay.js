// Replay of a published history of the rule alone. An archive in the format
// level-indexed-repair-native-1 (one NumPy .npz per history) holds the opening,
// every working register's compact journal and the closing arrays. This module
// converts the stored opening into the opening of kernel.js, settles it again,
// compares every stored array byte for byte with the array the kernel writes,
// and recomputes the history fingerprint over the replayed arrays in the order
// of the law's engine (engine.py, Settlement.fingerprint). It also expands one
// register's journal as engine.py, Settlement.journal does for an ordinary
// opening. Pure functions: no DOM; runs in Node 22+ and in browsers.
import {settle} from './kernel.js';

export const FORMAT = 'level-indexed-repair-native-1';
export const LAW = 'level_indexed_repair/0.1';
// The fingerprint order: the opening hand, stock and labels, then FIELDS of engine.py.
export const ORDER = ['opening_hand', 'opening_stock', 'opening_mask', 'near', 'priority', 'start',
  'stock', 'hand', 'sent', 'credit', 'debit', 'tape', 'mask', 'page', 'offer', 'ack', 'known', 'front',
  'direct', 'progress', 'first'];
export const MEMBERS = [...ORDER, 'metadata', 'names', 'sources', 'active'];
// Where each array of the fingerprint comes from in a replay.
export const ROLE = {
  opening_hand: 'opening', opening_stock: 'opening', opening_mask: 'opening', near: 'opening',
  priority: 'derived',
};
const SETTINGS = ['level', 'placement', 'seed', 'stock', 'mute_fifth', 'reverse_priority'];
// Sides 0, 1 and 2 of a home leave through ports 0, 1 and 7 (ports.py, GATEWAYS).
export const GATEWAYS = [0, 1, 7];
// Source pairs in lexicographic order, as label masks (service.c, pair()).
export const PAIRS = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]];

export class ReplayError extends Error {
  constructor(message, detail = {}) {
    super(message);
    this.name = 'ReplayError';
    Object.assign(this, detail);
  }
}
const fail = (message, detail) => { throw new ReplayError(message, detail); };

// ---------------------------------------------------------------- SHA-256
// Incremental SHA-256 (FIPS 180-4). The fingerprint runs over every array of a
// history in order; no array is copied into one buffer.
const K = new Int32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
const W = new Int32Array(64);

function blocks(H, bytes, p, count) {
  let h0 = H[0], h1 = H[1], h2 = H[2], h3 = H[3], h4 = H[4], h5 = H[5], h6 = H[6], h7 = H[7];
  for (let blk = 0; blk < count; blk++, p += 64) {
    for (let i = 0; i < 16; i++) {
      const q = p + 4 * i;
      W[i] = (bytes[q] << 24) | (bytes[q + 1] << 16) | (bytes[q + 2] << 8) | bytes[q + 3];
    }
    for (let i = 16; i < 64; i++) {
      const x = W[i - 15], y = W[i - 2];
      W[i] = ((((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10)) + W[i - 7] +
        (((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)) + W[i - 16]) | 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const t1 = (((((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) +
        (g ^ (e & (f ^ g)))) | 0) + ((h + ((K[i] + W[i]) | 0)) | 0) | 0;
      const t2 = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) +
        ((a & b) | (c & (a | b)))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
  }
  H[0] = h0; H[1] = h1; H[2] = h2; H[3] = h3; H[4] = h4; H[5] = h5; H[6] = h6; H[7] = h7;
}

export class Sha256 {
  constructor() {
    this.H = new Int32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
    this.rest = new Uint8Array(64);
    this.fill = 0;
    this.length = 0;
  }
  update(bytes) {
    const n = bytes.length;
    let p = 0;
    this.length += n;
    if (this.fill) {
      p = Math.min(64 - this.fill, n);
      this.rest.set(bytes.subarray(0, p), this.fill);
      this.fill += p;
      if (this.fill < 64) return this;
      blocks(this.H, this.rest, 0, 1);
      this.fill = 0;
    }
    const full = (n - p) >> 6;
    // Large inputs go through in slices so that a long array keeps an optimised loop.
    for (let done = 0; done < full;) {
      const count = Math.min(full - done, 4096);
      blocks(this.H, bytes, p + 64 * done, count);
      done += count;
    }
    p += 64 * full;
    if (p < n) {
      this.rest.set(bytes.subarray(p), 0);
      this.fill = n - p;
    }
    return this;
  }
  hex() {
    const tail = new Uint8Array(128);
    tail.set(this.rest.subarray(0, this.fill));
    tail[this.fill] = 0x80;
    const size = this.fill + 9 > 64 ? 128 : 64;
    const bits = this.length * 8, high = Math.floor(bits / 4294967296);
    const view = new DataView(tail.buffer);
    view.setUint32(size - 8, high);
    view.setUint32(size - 4, bits >>> 0);
    const H = this.H.slice();
    blocks(H, tail, 0, size / 64);
    let out = '';
    for (const v of H) out += (v >>> 0).toString(16).padStart(8, '0');
    return out;
  }
}
export const sha256Hex = bytes => new Sha256().update(bytes).hex();

// ---------------------------------------------------------- .npz archives
// The archive is a zip file of .npy members (np.savez_compressed). The zip
// directory gives every member's place and sizes; members are inflated with the
// platform's DecompressionStream.
export function zipMembers(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
  }
  if (end < 0) fail('The file is no zip archive.');
  let count = view.getUint16(end + 10, true), offset = view.getUint32(end + 16, true);
  if (offset === 0xffffffff || count === 0xffff) {
    const loc = end - 20;
    if (view.getUint32(loc, true) !== 0x07064b50) fail('Broken zip64 directory.');
    const z = Number(view.getBigUint64(loc + 8, true));
    count = Number(view.getBigUint64(z + 32, true));
    offset = Number(view.getBigUint64(z + 48, true));
  }
  const out = [];
  for (let k = 0, p = offset; k < count; k++) {
    if (view.getUint32(p, true) !== 0x02014b50) fail('Broken zip directory.');
    const method = view.getUint16(p + 10, true), flags = view.getUint16(p + 8, true);
    let csize = view.getUint32(p + 20, true), usize = view.getUint32(p + 24, true);
    let local = view.getUint32(p + 42, true);
    const nlen = view.getUint16(p + 28, true), xlen = view.getUint16(p + 30, true), clen = view.getUint16(p + 32, true);
    const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nlen));
    for (let e = p + 46 + nlen; e < p + 46 + nlen + xlen;) {
      const id = view.getUint16(e, true), size = view.getUint16(e + 2, true);
      if (id === 1) {
        let q = e + 4;
        if (usize === 0xffffffff) { usize = Number(view.getBigUint64(q, true)); q += 8; }
        if (csize === 0xffffffff) { csize = Number(view.getBigUint64(q, true)); q += 8; }
        if (local === 0xffffffff) { local = Number(view.getBigUint64(q, true)); q += 8; }
      }
      e += 4 + size;
    }
    p += 46 + nlen + xlen + clen;
    if (flags & 1) fail('Encrypted member ' + name + '.');
    if (view.getUint32(local, true) !== 0x04034b50) fail('Broken zip member ' + name + '.');
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    if (start + csize > bytes.length) fail('Truncated zip member ' + name + '.');
    if (method !== 0 && method !== 8) fail('Unsupported compression in ' + name + '.');
    out.push({name: name.replace(/\.npy$/, ''), method, csize, usize, start});
  }
  return out;
}

async function eachChunk(bytes, m, onChunk) {
  const raw = bytes.subarray(m.start, m.start + m.csize);
  if (m.method === 0) { onChunk(raw); return; }
  const source = new ReadableStream({start(c) { c.enqueue(raw); c.close(); }});
  const reader = source.pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  for (;;) {
    const {done, value} = await reader.read();
    if (done) return;
    onChunk(value);
  }
}

// Inflate one member into a buffer of its stated size, without a second copy.
export async function inflateMember(bytes, m) {
  const out = new Uint8Array(m.usize);
  let at = 0;
  await eachChunk(bytes, m, chunk => {
    if (at + chunk.length > out.length) fail('Member ' + m.name + ' exceeds its stated size.');
    out.set(chunk, at);
    at += chunk.length;
  });
  if (at !== out.length) fail('Member ' + m.name + ' is shorter than its stated size.');
  return out;
}

const TYPES = {
  '|b1': Uint8Array, '|u1': Uint8Array, '|i1': Int8Array, '<i2': Int16Array, '<u2': Uint16Array,
  '<i4': Int32Array, '<u4': Uint32Array, '<i8': BigInt64Array, '<u8': BigUint64Array,
  '<f4': Float32Array, '<f8': Float64Array,
};
const product = shape => shape.reduce((a, b) => a * b, 1);

// The header of a .npy member, or null while it is incomplete.
function npyHeader(head) {
  if (head.length < 10) return null;
  if (head[0] !== 0x93 || String.fromCharCode(...head.subarray(1, 6)) !== 'NUMPY') fail('A member is no .npy array.');
  const major = head[6];
  const dv = new DataView(head.buffer, head.byteOffset, head.byteLength);
  if (major !== 1 && head.length < 12) return null;
  const hlen = major === 1 ? dv.getUint16(8, true) : dv.getUint32(8, true);
  const hstart = major === 1 ? 10 : 12;
  if (head.length < hstart + hlen) return null;
  const text = new TextDecoder(major === 3 ? 'utf-8' : 'latin1').decode(head.subarray(hstart, hstart + hlen));
  const descr = /'descr':\s*'([^']+)'/.exec(text)?.[1];
  const shape = /'shape':\s*\(([^)]*)\)/.exec(text)?.[1];
  if (!descr || shape == null) fail('Unreadable .npy header.');
  if (/'fortran_order':\s*True/.test(text)) fail('Fortran-ordered arrays are not supported.');
  const dims = shape.split(',').map(s => s.trim()).filter(Boolean).map(Number);
  let itemsize;
  if (TYPES[descr]) itemsize = TYPES[descr].BYTES_PER_ELEMENT;
  else if (/^<U\d+$/.test(descr)) itemsize = 4 * Number(descr.slice(2));
  else fail('Unsupported array type ' + descr + '.');
  return {descr, shape: dims, offset: hstart + hlen, itemsize, size: product(dims)};
}

// One .npy member as {dtype, shape, data, bytes}. Strings come as an array of text.
export function parseNpy(data) {
  const header = npyHeader(data);
  if (!header) fail('Truncated .npy member.');
  const {descr, shape, offset, itemsize, size} = header;
  const length = data.length - offset;
  if (length !== size * itemsize) fail('A .npy member has the wrong length.');
  const bytes = data.subarray(offset);
  const T = TYPES[descr];
  if (!T) {
    // Fixed-width UTF-32 text, padded with zeros.
    const k = itemsize / 4, codes = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const text = [];
    for (let i = 0; i < size; i++) {
      let s = '';
      for (let j = 0; j < k; j++) {
        const c = codes.getUint32(4 * (i * k + j), true);
        if (!c) break;
        s += String.fromCodePoint(c);
      }
      text.push(s);
    }
    return {dtype: descr, shape, data: text, bytes};
  }
  const aligned = bytes.byteOffset % T.BYTES_PER_ELEMENT === 0;
  const body = aligned ? bytes : bytes.slice();
  return {dtype: descr, shape, data: new T(body.buffer, body.byteOffset, size), bytes: body};
}

// Read every member. Members named in `defer` stay compressed: their header is
// read when they are streamed, so a large journal never needs a second copy.
export async function readArchive(buffer, {defer = []} = {}) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const arrays = {};
  for (const m of zipMembers(bytes)) {
    if (Object.hasOwn(arrays, m.name)) fail('The archive holds two members named ' + m.name + '.');
    arrays[m.name] = defer.includes(m.name)
      ? {deferred: true, member: m, stream: (onHeader, onBody) => streamNpy(bytes, m, onHeader, onBody)}
      : parseNpy(await inflateMember(bytes, m));
  }
  return arrays;
}

async function streamNpy(bytes, m, onHeader, onBody) {
  let head = new Uint8Array(0), header = null, at = 0;
  await eachChunk(bytes, m, chunk => {
    if (header) { onBody(chunk, at); at += chunk.length; return; }
    const joined = new Uint8Array(head.length + chunk.length);
    joined.set(head);
    joined.set(chunk, head.length);
    head = joined;
    header = npyHeader(head);
    if (!header) return;
    onHeader(header);
    const body = head.subarray(header.offset);
    head = null;
    if (body.length) { onBody(body, 0); at = body.length; }
  });
  if (!header) fail('Truncated .npy member ' + m.name + '.');
  return {header, length: at};
}

export function archiveMetadata(arrays) {
  const m = arrays.metadata;
  if (!m || m.deferred || !Array.isArray(m.data) || m.data.length !== 1) fail('The archive has no metadata.');
  try { return JSON.parse(m.data[0]); } catch { fail('The archive metadata is no JSON.'); }
}

// ------------------------------------------------------- the stored opening
const numbers = a => Array.from(a, Number);
function expect(arrays, name, dtype, shape) {
  const a = arrays[name];
  if (!a || a.deferred) fail('The archive lacks the array ' + name + '.', {field: name});
  if (a.dtype !== dtype) fail(`The array ${name} has type ${a.dtype}; the format stores ${dtype}.`, {field: name});
  if (shape && (a.shape.length !== shape.length || a.shape.some((v, i) => v !== shape[i]))) {
    fail(`The array ${name} has shape (${a.shape}); the opening needs (${shape}).`, {field: name});
  }
  return a.data;
}

// The receiving priority as kernel.js and opening.py derive it from the contacts.
function derivedPriority(near, working, sink, reverse) {
  const n = sink + 1, out = new Int32Array(3 * n).fill(-1);
  for (let v = 0; v < sink; v++) {
    if (!working[v]) continue;
    const peers = [];
    for (let k = 0; k < 3; k++) if (near[3 * v + k] !== sink) peers.push(near[3 * v + k]);
    peers.sort((a, b) => reverse ? b - a : a - b);
    peers.forEach((h, r) => { out[3 * v + r] = h; });
  }
  return out;
}

/**
 * Convert a native-1 archive to the opening and settings of kernel.js.
 * Throws a ReplayError that names the array or setting the kernel cannot take.
 * Placement, hand seed and level have no kernel parameter: they reach the
 * kernel through the stored source registers, opening hands and contacts.
 */
export function openingFromArchive(arrays, metadata = archiveMetadata(arrays)) {
  const missing = MEMBERS.filter(k => !(k in arrays));
  if (missing.length) fail('The archive lacks ' + missing.join(', ') + '.', {field: missing[0]});
  const extra = Object.keys(arrays).filter(k => !MEMBERS.includes(k));
  if (extra.length) {
    fail('The archive also holds ' + extra.join(', ') + '. The kernel settles ordinary openings with no grant ' +
      'ledger, controller or mounted instrument.', {field: extra[0]});
  }
  if (metadata.law !== LAW) fail(`The archive was written by ${metadata.law}; the kernel settles ${LAW}.`);
  const settings = metadata.settings ?? {};
  const unknown = Object.keys(settings).filter(k => !SETTINGS.includes(k));
  if (unknown.length) {
    fail('The archive was settled with the setting ' + unknown.join(', ') + ', for which the kernel has no parameter.',
      {setting: unknown[0]});
  }
  const n = arrays.opening_hand.shape?.[0];
  if (!Number.isInteger(n) || n < 3 || n % 2 !== 1) fail('The opening has no register count of the form 2N+1.');
  const sink = n - 1;
  if (metadata.sink !== undefined && metadata.sink !== sink) fail('The metadata names another collector row.');
  const hand = expect(arrays, 'opening_hand', '<i4', [n]);
  const stockIn = expect(arrays, 'opening_stock', '<i4', [n]);
  const maskIn = expect(arrays, 'opening_mask', '|u1', [n]);
  const near = expect(arrays, 'near', '<i4', [n, 3]);
  const priority = expect(arrays, 'priority', '<i4', [n, 3]);
  const active = expect(arrays, 'active', '|b1', [n]);
  const names = expect(arrays, 'names', arrays.names?.dtype?.startsWith('<U') ? arrays.names.dtype : '<U', [sink / 2]);
  const sources = numbers(expect(arrays, 'sources', '<i8', [5]));
  const bea = metadata.bea;
  if (!Number.isInteger(bea) || bea <= 0 || bea >= sink || bea % 2 !== 1) fail('The metadata names no reader Bea in lane 1.');
  if (near[1] !== bea) fail('Bea is no contact on side 1 of Ada.');
  if (hand.some(k => k < 0 || k > 2)) fail('An opening hand lies outside the three sides.', {field: 'opening_hand'});
  if (near.some(v => v < 0 || v > sink)) fail('A contact names no register.', {field: 'near'});
  if (active[sink]) fail('The collector row is marked as working.', {field: 'active'});

  // Funding: the kernel gives every working register the same stock of 1 to 4 units.
  const inactive = [];
  let stock = null;
  for (let h = 0; h < sink; h++) {
    if (!active[h]) { inactive.push(h); continue; }
    if (stock === null) stock = stockIn[h];
    if (stockIn[h] !== stock) {
      fail(`Register ${h} opens with ${stockIn[h]} units and register 0 with ${stock}. The kernel funds every ` +
        'working register equally; extra grants have no place in a replay of the stored opening.', {field: 'opening_stock'});
    }
  }
  if (inactive.some(h => stockIn[h] !== 0) || stockIn[sink] !== 0) {
    fail('A collector opens with units.', {field: 'opening_stock'});
  }
  if (!Number.isInteger(stock) || stock < 1 || stock > 4) {
    fail(`The opening gives ${stock} units per working register; the kernel funds 1 to 4.`, {field: 'opening_stock'});
  }
  if (settings.stock !== undefined && settings.stock !== stock) fail('The stated stock differs from the stored opening.');
  if (!active[0] || !active[bea]) fail('Ada or Bea is no working register.');

  // Labels: the five sources carry bits 1, 2, 4, 8, 16; muting clears the fifth.
  if (new Set(sources).size !== 5 || sources.some(h => !Number.isInteger(h) || h < 0 || h >= sink || !active[h])) {
    fail('The five sources are no distinct working registers.', {field: 'sources'});
  }
  const mute = settings.mute_fifth ?? maskIn[sources[4]] === 0;
  if (typeof mute !== 'boolean') fail('The mute setting is no yes or no.', {setting: 'mute_fifth'});
  const mask = new Uint8Array(n);
  sources.forEach((h, i) => { if (!mute || i !== 4) mask[h] = 1 << i; });
  const badLabel = mask.findIndex((v, i) => v !== maskIn[i]);
  if (badLabel >= 0) {
    fail(`Register ${badLabel} opens with labels ${maskIn[badLabel]}; the kernel labels only the five sources.`,
      {field: 'opening_mask'});
  }

  // Priority: the kernel sorts the working contacts of each receiver; reverse sorts them downward.
  const reverse = settings.reverse_priority ?? false;
  if (typeof reverse !== 'boolean') fail('The priority setting is no yes or no.', {setting: 'reverse_priority'});
  const working = Uint8Array.from(active);
  const derived = derivedPriority(near, working, sink, reverse);
  const badSlot = derived.findIndex((v, i) => v !== priority[i]);
  if (badSlot >= 0) {
    fail(`Receiver ${Math.floor(badSlot / 3)} lists its senders in an order the kernel does not derive. ` +
      'The kernel orders the working contacts upward, or downward with the reverse priority.', {field: 'priority'});
  }
  const openingStock = new Int32Array(n);
  for (let h = 0; h < sink; h++) if (active[h]) openingStock[h] = stock;
  const opening = {
    level: metadata.level ?? settings.level, placement: metadata.placement ?? settings.placement,
    seed: metadata.seed ?? settings.seed, stock, near, hand, sources, inactive, bea, names,
  };
  return {
    opening, options: {stock, mute, reverse}, settings, metadata, n, sink, bea, names, active: working,
    working: sink - inactive.length, collectors: inactive, openingStock, openingMask: mask,
  };
}

// --------------------------------------------------------------- the replay
const asBytes = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
const DTYPE = {Int32Array: '<i4', BigInt64Array: '<i8', Uint8Array: '|u1'};

// The replayed arrays in fingerprint order, with the dtype and shape of the native books.
export function replayFields(prepared, x) {
  const {n, opening, openingStock, openingMask} = prepared;
  const start = new BigInt64Array(x.start.length);
  for (let i = 0; i < start.length; i++) start[i] = BigInt(x.start[i]);
  const width = x.front.length / 2;
  const fields = {
    opening_hand: [Int32Array.from(opening.hand), [n]], opening_stock: [openingStock, [n]],
    opening_mask: [openingMask, [n]], near: [Int32Array.from(opening.near), [n, 3]],
    priority: [x.priority, [n, 3]], start: [start, [n + 1]], stock: [x.stock, [n]], hand: [x.hand, [n]],
    sent: [x.sent, [n, 3]], credit: [x.credit, [n]], debit: [x.debit, [n]], tape: [x.tape, [x.tape.length]],
    mask: [x.mask, [n]], page: [x.page, [n, 10]], offer: [x.offer, [10]], ack: [x.ack, [10]],
    known: [x.known, [n, 2]], front: [x.front, [2, width]], direct: [x.direct, [6]],
    progress: [x.progress, [2]], first: [x.first, [4]],
  };
  return Object.fromEntries(ORDER.map(name => {
    const [array, shape] = fields[name];
    return [name, {array, shape, dtype: DTYPE[array.constructor.name], bytes: asBytes(array)}];
  }));
}

function firstDifference(a, b, offset = 0) {
  const n = Math.min(a.length, b.length - offset);
  for (let i = 0; i < n; i++) if (a[i] !== b[offset + i]) return offset + i;
  return -1;
}

function describe(name, mine, byte, stored) {
  const size = mine.array.BYTES_PER_ELEMENT, index = Math.floor(byte / size);
  const cols = mine.shape.length === 2 ? mine.shape[1] : 0;
  const at = cols ? [Math.floor(index / cols), index % cols] : [index];
  const value = v => (v === undefined ? null : String(v));
  return {byte, index, at, replayed: value(mine.array[index]), stored: value(stored?.[index])};
}

// Compare one replayed array with the stored member, byte for byte.
async function compareField(name, mine, stored, onBytes = () => {}) {
  const row = {name, role: ROLE[name] ?? 'history', dtype: mine.dtype, shape: mine.shape, bytes: mine.bytes.length};
  if (!stored) return {...row, equal: false, reason: 'missing'};
  if (!stored.deferred) {
    if (stored.dtype !== mine.dtype) return {...row, equal: false, reason: 'type', stored: stored.dtype};
    if (stored.shape.join() !== mine.shape.join()) return {...row, equal: false, reason: 'shape', stored: stored.shape};
    const byte = firstDifference(mine.bytes, stored.bytes);
    return byte < 0 ? {...row, equal: true} : {...row, equal: false, reason: 'value', difference: describe(name, mine, byte, stored.data)};
  }
  let header = null, byte = -1, length = 0, sample = null;
  await stored.stream(h => { header = h; }, (chunk, at) => {
    length = at + chunk.length;
    onBytes(length);
    if (byte >= 0 || header.descr !== mine.dtype) return;
    const local = firstDifference(chunk, mine.bytes, at);
    if (local >= 0) { byte = local; sample = chunk[local - at]; }
    else if (at + chunk.length > mine.bytes.length) byte = mine.bytes.length;
  });
  if (header.descr !== mine.dtype) return {...row, equal: false, reason: 'type', stored: header.descr};
  if (header.shape.join() !== mine.shape.join()) return {...row, equal: false, reason: 'shape', stored: header.shape};
  if (byte < 0 && length !== mine.bytes.length) byte = Math.min(length, mine.bytes.length);
  if (byte < 0) return {...row, equal: true};
  // A streamed member is never held whole; give the stored byte where the stream diverged.
  const difference = describe(name, mine, byte, null);
  if (mine.array.BYTES_PER_ELEMENT === 1) difference.stored = sample == null ? null : String(sample);
  return {...row, equal: false, reason: 'value', difference};
}

/**
 * Settle the stored opening with kernel.js and compare every array.
 * `arrays` is the result of readArchive; members may be deferred.
 * Returns {prepared, x, fields, fingerprint, counts, reproduced}; x is the
 * kernel's result. reproduced: every array equal and the recomputed
 * fingerprint equal to the one the archive states.
 * onProgress(done, total) counts the bytes hashed and compared.
 */
export async function replayArchive(arrays, {onStage = () => {}, onField = () => {}, onProgress = () => {}} = {}) {
  const clock = () => (globalThis.performance ?? Date).now();
  onStage('opening');
  const prepared = openingFromArchive(arrays);
  onStage('settle');
  const t0 = clock();
  const x = settle(prepared.opening, prepared.options);
  const settleMs = clock() - t0;
  onStage('compare');
  const t1 = clock();
  const mine = replayFields(prepared, x), hash = new Sha256(), fields = [];
  const total = 2 * ORDER.reduce((s, name) => s + mine[name].bytes.length, 0);
  let done = 0;
  for (const name of ORDER) {
    const bytes = mine[name].bytes, slice = 1 << 23;
    for (let at = 0; at < bytes.length; at += slice) {
      hash.update(bytes.subarray(at, at + slice));
      onProgress(done + Math.min(bytes.length, at + slice), total);
    }
    done += bytes.length;
    const row = await compareField(name, mine[name], arrays[name], seen => onProgress(done + seen, total));
    done += bytes.length;
    onProgress(done, total);
    fields.push(row);
    onField(row);
  }
  const replayed = hash.hex(), stored = prepared.metadata.history ?? null;
  const fingerprint = {replayed, stored, equal: stored !== null && replayed === stored};
  const {sink, bea} = prepared;
  const counts = {
    homes: prepared.names.length, registers: prepared.n, working: prepared.working,
    collectors: prepared.collectors.length, payments: x.payments, absorbed: x.stock[sink],
    paired: x.payments - x.stock[sink], entries: x.tape.length,
    credits: [Number(x.credit[0]), Number(x.credit[bea])], debits: [Number(x.debit[0]), Number(x.debit[bea])],
  };
  return {
    prepared, x, fields, fingerprint, counts, reproduced: fields.every(f => f.equal) && fingerprint.equal,
    timing: {settleMs, compareMs: clock() - t1},
  };
}

/**
 * The whole replay of one downloaded archive: the file digest against the
 * published entry, the stored opening, the settlement and the comparison.
 * `run` is a published entry ({id, file, bytes, sha256, history}) or null.
 */
export async function replayBuffer(buffer, run = null, hooks = {}) {
  const {onStage = () => {}} = hooks;
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  onStage('digest');
  const file = {bytes: bytes.length, sha256: sha256Hex(bytes)};
  if (run) {
    file.listed = {bytes: run.bytes, sha256: run.sha256};
    file.equal = file.bytes === run.bytes && file.sha256 === run.sha256;
  }
  onStage('read');
  const arrays = await readArchive(bytes, {defer: ['tape']});
  const result = await replayArchive(arrays, hooks);
  result.file = file;
  // published: the file is the listed one and the replay gives the listed fingerprint.
  result.published = run ? file.equal && run.history === result.fingerprint.replayed : null;
  if (run) result.fingerprint.listed = run.history;
  return result;
}

// A copy of a replay without typed arrays, for a page or a report.
export function summarize(result) {
  const {prepared: p, fields, fingerprint, counts, reproduced, published = null, timing, file = null} = result;
  const reader = (name, h, i) => ({name, register: h, address: address(p, h), credits: counts.credits[i], debits: counts.debits[i]});
  return {
    format: FORMAT, law: LAW, level: p.opening.level, placement: p.opening.placement, seed: p.opening.seed,
    settings: p.settings, kernel: {...p.options}, file, counts, fields, fingerprint, reproduced, published, timing,
    readers: [reader('Ada', 0, 0), reader('Bea', p.bea, 1)],
  };
}

// ------------------------------------------------- one register's journal
export const gateway = side => GATEWAYS[side];
export const address = (p, h) => (h >= 0 && h < p.sink ? [p.names[h >> 1], h & 1] : null);
// The dial of engine.py: credits, completed laps of three and the sector (credit mod 3).
export const dial = credit => ({credit, laps: Math.floor(credit / 3), sector: credit % 3});
const bits = v => [0, 1, 2, 3, 4].filter(i => v & (1 << i));
const ones = v => bits(v).length;

// Rows of engine.py witnesses(): the first original of each pair that Ada saw confirmed.
export function witnesses(p, x) {
  const rows = [];
  for (let k = 0; k < 10; k++) {
    if (!x.ack[k]) continue;
    const word = x.page[k], stamp = Number(word >> 32n), h = Number(word & 0xffffffffn);
    rows.push({sources: PAIRS[k].slice(), writer: address(p, h - 1), writerCredit: stamp,
      AdaAcknowledgementCredit: Number(x.ack[k])});
  }
  return rows;
}

/**
 * The ordered entries of one working register's journal, as engine.py,
 * Settlement.journal yields them for an ordinary opening. Version 0 is the
 * opening; every later entry is one debit or one credit. clock is the dial of
 * the owner's own credit count after the entry.
 */
export function journal(p, x, h) {
  if (!Number.isInteger(h) || h < 0 || h >= p.sink || !p.active[h]) throw new RangeError('Choose a working register');
  const near = p.opening.near, me = address(p, h);
  const notes = new Map();
  if (h === 0) {
    for (const row of witnesses(p, x)) {
      const note = notes.get(row.AdaAcknowledgementCredit) ?? {};
      (note.acknowledged ??= []).push(row);
      notes.set(row.AdaAcknowledgementCredit, note);
    }
  }
  const reader = h === 0 || h === p.bea, side0 = h === p.bea ? 1 : 0, width = x.front.length / 2;
  const out = [{owner: me, version: 0, kind: 'opening', clock: dial(0), labels: p.openingMask[h],
    stock: p.openingStock[h], hand: p.opening.hand[h]}];
  const outgoing = [0, 0, 0], incoming = [0, 0, 0];
  let credit = 0, labels = p.openingMask[h];
  const begin = Number(x.start[h]), end = Number(x.start[h + 1]);
  for (let i = begin; i < end; i++) {
    const word = x.tape[i], op = word & 7, packet = word >> 3, version = i - begin + 1;
    let kind, peer, other, key, side;
    const details = {};
    if (op < 3) {
      outgoing[op]++;
      peer = near[3 * h + op];
      other = peer !== p.sink ? address(p, peer) : null;
      key = [me, op, outgoing[op]];
      side = op;
      kind = 'debit';
    } else {
      credit++;
      const slot = op - 3;
      peer = x.priority[3 * h + slot];
      other = address(p, peer);
      incoming[slot]++;
      let sendSide = 0;
      while (near[3 * peer + sendSide] !== h) sendSide++;
      side = 0;
      while (near[3 * h + side] !== peer) side++;
      key = [other, sendSide, incoming[slot]];
      kind = 'credit';
      const joined = labels | packet;
      if (joined !== labels && ones(joined) === 2) details.original = {sources: bits(joined), writer: me, writerCredit: credit};
      labels = joined;
      Object.assign(details, notes.get(credit) ?? {});
      if (reader) {
        details.latestForeignCredit = Number(x.front[side0 * width + credit - 1]);
        if (peer === (h === 0 ? p.bea : 0)) details.peerFirstGateway = gateway(Number(x.first[side0]) - 1);
      }
    }
    out.push({owner: me, version, previous: version - 1, kind, peer: other, gateway: gateway(side),
      clock: dial(credit), packetLabels: packet, contact: key, ...details});
  }
  return out;
}

// What one register holds at the end, as the records API reports it.
export function registerSummary(p, x, h) {
  if (!Number.isInteger(h) || h < 0 || h >= p.sink) throw new RangeError('Choose a register of the opening');
  const near = p.opening.near, credits = Number(x.credit[h]), debits = Number(x.debit[h]);
  return {
    register: h, address: address(p, h), working: !!p.active[h],
    opening: {stock: p.openingStock[h], hand: p.opening.hand[h], labels: p.openingMask[h]},
    closing: {stock: x.stock[h], hand: x.hand[h], labels: x.mask[h]},
    credits, debits, entries: credits + debits, clock: dial(credits),
    near: [0, 1, 2].map(k => (near[3 * h + k] === p.sink ? null : near[3 * h + k])),
    priority: [0, 1, 2].map(r => x.priority[3 * h + r]).filter(v => v >= 0),
  };
}
