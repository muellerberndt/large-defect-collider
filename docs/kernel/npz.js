// .npy and .npz files exactly as np.savez_compressed writes them with NumPy 2.3.5 and
// the reference Python's zipfile, and a reader for any npz that np.load reads.
//
// Each array becomes an .npy entry (format 1.0 header padded to a multiple of 64 bytes,
// with NumPy's spare room for growing the first axis), deflated as a raw zlib 1.2.12
// level-6 stream. zipfile opens every entry with force_zip64, so the local header asks
// for version 4.5 and carries a ZIP64 extra field with both sizes; the central directory
// gives the sizes directly. Entries are dated 1980-01-01 00:00 with mode 0600.
// No dependencies; runs unchanged in browsers and in Node.

import { deflateRaw } from './deflate.js';

export const TYPES = {
  '<f8': Float64Array,
  '<i4': Int32Array,
  '|i1': Int8Array,
  '|u1': Uint8Array,
  '<i8': BigInt64Array,
  '|b1': Uint8Array,
};

const ascii = (text) => Uint8Array.from(text, (c) => c.charCodeAt(0));
const latin = (bytes, start, end) => String.fromCharCode(...bytes.subarray(start, end));

function npyHeader(descr, shape) {
  const repr = shape.length === 0 ? '()' : shape.length === 1 ? `(${shape[0]},)` : `(${shape.join(', ')})`;
  let header = `{'descr': '${descr}', 'fortran_order': False, 'shape': ${repr}, }`;
  if (shape.length) header += ' '.repeat(21 - String(shape[0]).length);
  const pad = 64 - ((10 + header.length + 1) % 64);
  const text = header + ' '.repeat(pad) + '\n';
  const out = new Uint8Array(10 + text.length);
  out.set(ascii('\x93NUMPY'), 0);
  out[6] = 1;
  out[7] = 0;
  out[8] = text.length & 0xff;
  out[9] = text.length >>> 8;
  out.set(ascii(text), 10);
  return out;
}

// The bytes of one .npy file: { descr, shape, data } with data a typed array in C order.
export function npyBytes({ descr, shape, data }) {
  const count = shape.reduce((a, b) => a * b, 1);
  if (data.length !== count) throw new Error('array size does not match its shape');
  const head = npyHeader(descr, shape);
  const out = new Uint8Array(head.length + data.byteLength);
  out.set(head, 0);
  out.set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), head.length);
  return out;
}

export function parseNpy(bytes) {
  if (latin(bytes, 0, 6) !== '\x93NUMPY') throw new Error('not a .npy entry');
  const major = bytes[6];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const hlen = major === 1 ? view.getUint16(8, true) : view.getUint32(8, true);
  const start = major === 1 ? 10 : 12;
  const header = latin(bytes, start, start + hlen);
  const descr = /'descr':\s*'([^']+)'/.exec(header)[1];
  if (/'fortran_order':\s*True/.test(header)) throw new Error('Fortran order is not read');
  const shapeText = /'shape':\s*\(([^)]*)\)/.exec(header)[1];
  const shape = shapeText.split(',').map((s) => s.trim()).filter(Boolean).map(Number);
  const Type = TYPES[descr];
  if (!Type) throw new Error('unsupported dtype ' + descr);
  const count = shape.reduce((a, b) => a * b, 1);
  const data = new Type(count);
  new Uint8Array(data.buffer).set(bytes.subarray(start + hlen, start + hlen + count * Type.BYTES_PER_ELEMENT));
  return { descr, shape, data };
}

const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
export function crc32(bytes) {
  let c = -1;
  for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

// np.savez_compressed(file, **arrays): the archive bytes, entries in the given order.
export function npzBytes(arrays) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const [name, array] of Object.entries(arrays)) {
    const raw = npyBytes(array);
    const packed = deflateRaw(raw);
    if (raw.length >= 0xffffffff || packed.length >= 0xffffffff || offset >= 0xffffffff) {
      throw new Error('archive beyond 4 GiB');
    }
    const fname = ascii(name + '.npy');
    const crc = crc32(raw);
    const local = new Uint8Array(30 + 20);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 45, true); // version needed: ZIP64
    lv.setUint16(6, 0, true);
    lv.setUint16(8, 8, true); // deflate
    lv.setUint16(10, 0, true); // 00:00:00
    lv.setUint16(12, 0x21, true); // 1980-01-01
    lv.setUint32(14, crc, true);
    lv.setUint32(18, 0xffffffff, true);
    lv.setUint32(22, 0xffffffff, true);
    lv.setUint16(26, fname.length, true);
    lv.setUint16(28, 20, true);
    // ZIP64 extra field: id 1, 16 bytes, uncompressed then compressed size.
    lv.setUint16(30, 1, true);
    lv.setUint16(32, 16, true);
    lv.setBigUint64(34, BigInt(raw.length), true);
    lv.setBigUint64(42, BigInt(packed.length), true);
    const head = new Uint8Array(46);
    const hv = new DataView(head.buffer);
    hv.setUint32(0, 0x02014b50, true);
    hv.setUint16(4, 0x032d, true); // made by Unix, version 4.5
    hv.setUint16(6, 45, true);
    hv.setUint16(8, 0, true);
    hv.setUint16(10, 8, true);
    hv.setUint16(12, 0, true);
    hv.setUint16(14, 0x21, true);
    hv.setUint32(16, crc, true);
    hv.setUint32(20, packed.length, true);
    hv.setUint32(24, raw.length, true);
    hv.setUint16(28, fname.length, true);
    hv.setUint32(38, 0x01800000, true); // -rw------- as Unix attributes
    hv.setUint32(42, offset, true);
    central.push(head, fname);
    parts.push(local.subarray(0, 30), fname, local.subarray(30), packed);
    offset += 30 + fname.length + 20 + packed.length;
  }
  let dirLength = 0;
  for (const p of central) dirLength += p.length;
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  const count = Object.keys(arrays).length;
  ev.setUint16(8, count, true);
  ev.setUint16(10, count, true);
  ev.setUint32(12, dirLength, true);
  ev.setUint32(16, offset, true);
  const all = [...parts, ...central, end];
  const out = new Uint8Array(all.reduce((a, p) => a + p.length, 0));
  let at = 0;
  for (const p of all) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

// The arrays of an npz archive. inflateRaw(bytes) -> bytes is supplied by the caller
// (node:zlib inflateRawSync in Node, DecompressionStream('deflate-raw') in a browser).
export function readNpzBytes(buf, inflateRaw) {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const u16 = (p) => view.getUint16(p, true);
  const u32 = (p) => view.getUint32(p, true);
  const u64 = (p) => Number(view.getBigUint64(p, true));
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (u32(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('not a zip archive');
  let entries = u16(eocd + 10);
  let cdOffset = u32(eocd + 16);
  if ((cdOffset === 0xffffffff || entries === 0xffff) && eocd >= 20 && u32(eocd - 20) === 0x07064b50) {
    const z = u64(eocd - 12);
    entries = u64(z + 32);
    cdOffset = u64(z + 48);
  }
  const out = {};
  let p = cdOffset;
  for (let k = 0; k < entries; k++) {
    if (u32(p) !== 0x02014b50) throw new Error('broken central directory');
    const method = u16(p + 10);
    let csize = u32(p + 20);
    let usize = u32(p + 24);
    const nameLen = u16(p + 28);
    const extraLen = u16(p + 30);
    const commentLen = u16(p + 32);
    let local = u32(p + 42);
    const name = latin(buf, p + 46, p + 46 + nameLen);
    let q = p + 46 + nameLen;
    const extraEnd = q + extraLen;
    while (q + 4 <= extraEnd) {
      const id = u16(q);
      const size = u16(q + 2);
      if (id === 0x0001) {
        let r = q + 4;
        if (usize === 0xffffffff) {
          usize = u64(r);
          r += 8;
        }
        if (csize === 0xffffffff) {
          csize = u64(r);
          r += 8;
        }
        if (local === 0xffffffff) local = u64(r);
      }
      q += 4 + size;
    }
    p = extraEnd + commentLen;
    if (u32(local) !== 0x04034b50) throw new Error('broken local header');
    const dataStart = local + 30 + u16(local + 26) + u16(local + 28);
    const packed = buf.subarray(dataStart, dataStart + csize);
    const raw = method === 8 ? inflateRaw(packed) : method === 0 ? packed : null;
    if (!raw || raw.length !== usize) throw new Error('unreadable entry ' + name);
    out[name.replace(/\.npy$/, '')] = parseNpy(raw instanceof Uint8Array ? raw : new Uint8Array(raw));
  }
  return out;
}
