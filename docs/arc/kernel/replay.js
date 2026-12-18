// Compact replay files, built from a run of the law or a stored record in the browser
// worker or by tools/arc.mjs export.
//
//   home.json      the home record, canonical JSON (sorted keys, no spaces) and a newline
//   field.f32      little-endian float32, passes x corners x 2: rate[t, c, 1], rate[t, c, 2]
//   seams.f32      little-endian float32, passes x seams x 3: lo, hi, close
//   book.json      { passes, versions, seal, active_root, local_root, hand_sha256 }
//   receipts.json  { first, last }: observer.delivered receipts of home 0 and the last home
//
// No dependencies beyond the kernel; runs unchanged in browsers, workers and Node.

import { canonical } from './canonical.js';
import { hex, sha256Hex } from './sha256.js';

export const homeText = (log) => canonical(log) + '\n';

export function replayFiles(log, tape, book, delivered) {
  const [T, V, width] = tape.rate.shape;
  if (width !== 4) throw new Error('the replay files need the corner bundle of the Arc meter');
  const E = tape.lo.shape[1];
  const field = new Float32Array(T * V * 2);
  for (let q = 0; q < T * V; q++) {
    field[2 * q] = tape.rate.data[4 * q + 1];
    field[2 * q + 1] = tape.rate.data[4 * q + 2];
  }
  const seams = new Float32Array(T * E * 3);
  for (let q = 0; q < T * E; q++) {
    seams[3 * q] = tape.lo.data[q];
    seams[3 * q + 1] = tape.hi.data[q];
    seams[3 * q + 2] = tape.close.data[q];
  }
  const n = log.faces.length;
  const rows = (bytes) => Array.from({ length: n }, (_, i) => hex(bytes, 32 * i, 32));
  const book_ = {
    passes: book.passes,
    versions: book.handShape[0],
    seal: Array.from(book.seal),
    active_root: rows(book.active_root),
    local_root: rows(book.local_root),
    hand_sha256: sha256Hex(new Uint8Array(book.hand.buffer, book.hand.byteOffset, book.hand.byteLength)),
  };
  return {
    'home.json': homeText(log),
    'field.f32': field,
    'seams.f32': seams,
    'book.json': canonical(book_) + '\n',
    'receipts.json': canonical({ first: delivered[0], last: delivered[delivered.length - 1] }) + '\n',
  };
}
