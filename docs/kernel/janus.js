// Janus v1: the moves of model/candidate_laws/janus (law.py, network.py) on a screen of any
// level, move for move as the C kernel janus_kernel.c makes them. Every home answers its
// three neighbours through signed pulses, seals when its replies and receipts are complete,
// and grows its collection by union with the neighbours' collections of the same radius.
// No reply is computed by the direct sign formula and no collection from contact distance.
//
//   sphere mode   the complete screen of level L (20 * 4^L homes)
//   face mode     one triangle refined k times: the homes 4^A - 4^k + local of the level-A
//                 screen, the surroundings of the centre of parent face 0
//   full          every home collects until a union adds nothing (the law's own end)
//   radius R      named observers collect to radius R; a home at distance d from one of
//                 them collects to radius R - d. Every move made is an enabled move of the
//                 law, so the records are a prefix of the full settlement.
//
// Supplied above 80 homes: the law's atlas gives no local frames there. A pulse is then
// required to carry its signed code unchanged in all 3,600 ordered pairs of the sixty
// frames (CARRIED, certified by the PULSE table). At 20 and 80 homes every pulse uses the
// frame pair of its contact from the atlas.
//
// A prepared tape (option `prepare`) replaces the private input of named homes: the opening
// direction, the requested directions and the poles of the three slots. Nothing else
// changes: every move is the same move of the law on another input. A prepared run is a
// different preparation from the seeded one and says so in its info (`prepared`).
//
// The files of a run are byte-identical with those the C kernel writes, and every check of
// the C kernel is a thrown Error here. No dependencies; runs unchanged in browsers and Node.

import { SIDE, OPP, CUT, STRICT, CARRIED, BASE_ACROSS, BASE_BACK, FRAME_L0, FRAME_L1, PULSE, PULSE_SHA256 } from './janus-tables.js';
import { sha256Hex } from './sha256.js';

const OUT = 0xffffffff; // no neighbour: the side lies on the edge of a face
const NOPAGE = 0xff;

function fail(message) {
  throw new Error(message);
}
const now = () => performance.now() / 1000;

// --- SHA-512 -------------------------------------------------------------------------------
// Python seeds random.Random(text) with the text followed by its SHA-512. A 64-bit word is
// held as two 32-bit halves, high then low.

const K512 = new Int32Array([
  0x428a2f98, 0xd728ae22, 0x71374491, 0x23ef65cd, 0xb5c0fbcf, 0xec4d3b2f, 0xe9b5dba5, 0x8189dbbc,
  0x3956c25b, 0xf348b538, 0x59f111f1, 0xb605d019, 0x923f82a4, 0xaf194f9b, 0xab1c5ed5, 0xda6d8118,
  0xd807aa98, 0xa3030242, 0x12835b01, 0x45706fbe, 0x243185be, 0x4ee4b28c, 0x550c7dc3, 0xd5ffb4e2,
  0x72be5d74, 0xf27b896f, 0x80deb1fe, 0x3b1696b1, 0x9bdc06a7, 0x25c71235, 0xc19bf174, 0xcf692694,
  0xe49b69c1, 0x9ef14ad2, 0xefbe4786, 0x384f25e3, 0x0fc19dc6, 0x8b8cd5b5, 0x240ca1cc, 0x77ac9c65,
  0x2de92c6f, 0x592b0275, 0x4a7484aa, 0x6ea6e483, 0x5cb0a9dc, 0xbd41fbd4, 0x76f988da, 0x831153b5,
  0x983e5152, 0xee66dfab, 0xa831c66d, 0x2db43210, 0xb00327c8, 0x98fb213f, 0xbf597fc7, 0xbeef0ee4,
  0xc6e00bf3, 0x3da88fc2, 0xd5a79147, 0x930aa725, 0x06ca6351, 0xe003826f, 0x14292967, 0x0a0e6e70,
  0x27b70a85, 0x46d22ffc, 0x2e1b2138, 0x5c26c926, 0x4d2c6dfc, 0x5ac42aed, 0x53380d13, 0x9d95b3df,
  0x650a7354, 0x8baf63de, 0x766a0abb, 0x3c77b2a8, 0x81c2c92e, 0x47edaee6, 0x92722c85, 0x1482353b,
  0xa2bfe8a1, 0x4cf10364, 0xa81a664b, 0xbc423001, 0xc24b8b70, 0xd0f89791, 0xc76c51a3, 0x0654be30,
  0xd192e819, 0xd6ef5218, 0xd6990624, 0x5565a910, 0xf40e3585, 0x5771202a, 0x106aa070, 0x32bbd1b8,
  0x19a4c116, 0xb8d2d0c8, 0x1e376c08, 0x5141ab53, 0x2748774c, 0xdf8eeb99, 0x34b0bcb5, 0xe19b48a8,
  0x391c0cb3, 0xc5c95a63, 0x4ed8aa4a, 0xe3418acb, 0x5b9cca4f, 0x7763e373, 0x682e6ff3, 0xd6b2b8a3,
  0x748f82ee, 0x5defb2fc, 0x78a5636f, 0x43172f60, 0x84c87814, 0xa1f0ab72, 0x8cc70208, 0x1a6439ec,
  0x90befffa, 0x23631e28, 0xa4506ceb, 0xde82bde9, 0xbef9a3f7, 0xb2c67915, 0xc67178f2, 0xe372532b,
  0xca273ece, 0xea26619c, 0xd186b8c7, 0x21c0c207, 0xeada7dd6, 0xcde0eb1e, 0xf57d4f7f, 0xee6ed178,
  0x06f067aa, 0x72176fba, 0x0a637dc5, 0xa2c898a6, 0x113f9804, 0xbef90dae, 0x1b710b35, 0x131c471b,
  0x28db77f5, 0x23047d84, 0x32caab7b, 0x40c72493, 0x3c9ebe0a, 0x15c9bebc, 0x431d67c4, 0x9c100d4c,
  0x4cc5d4be, 0xcb3e42b6, 0x597f299c, 0xfc657e2a, 0x5fcb6fab, 0x3ad6faec, 0x6c44198c, 0x4a475817,
]);
const START512 = new Int32Array([
  0x6a09e667, 0xf3bcc908, 0xbb67ae85, 0x84caa73b, 0x3c6ef372, 0xfe94f82b, 0xa54ff53a, 0x5f1d36f1,
  0x510e527f, 0xade682d1, 0x9b05688c, 0x2b3e6c1f, 0x1f83d9ab, 0xfb41bd6b, 0x5be0cd19, 0x137e2179,
]);
const H512 = new Int32Array(16);
const W512 = new Int32Array(160);
const TAIL512 = new Uint8Array(256);
const WORD = 4294967296;

// One 128-byte block from p[o..], updating H512. A sum of low halves is exact as a double;
// its overflow is carried into the sum of the high halves.
function sha512Block(p, o) {
  const W = W512;
  for (let i = 0; i < 32; i++, o += 4) W[i] = (p[o] << 24) | (p[o + 1] << 16) | (p[o + 2] << 8) | p[o + 3];
  for (let i = 32; i < 160; i += 2) {
    const xh = W[i - 30], xl = W[i - 29]; // word 15 back: rotations by 1 and 8, shift by 7
    const yh = W[i - 4], yl = W[i - 3]; // word 2 back: rotations by 19 and 61, shift by 6
    const s0h = ((xh >>> 1) | (xl << 31)) ^ ((xh >>> 8) | (xl << 24)) ^ (xh >>> 7);
    const s0l = ((xl >>> 1) | (xh << 31)) ^ ((xl >>> 8) | (xh << 24)) ^ ((xl >>> 7) | (xh << 25));
    const s1h = ((yh >>> 19) | (yl << 13)) ^ ((yl >>> 29) | (yh << 3)) ^ (yh >>> 6);
    const s1l = ((yl >>> 19) | (yh << 13)) ^ ((yh >>> 29) | (yl << 3)) ^ ((yl >>> 6) | (yh << 26));
    const lo = (W[i - 31] >>> 0) + (s0l >>> 0) + (W[i - 13] >>> 0) + (s1l >>> 0);
    W[i + 1] = lo | 0;
    W[i] = (W[i - 32] + s0h + W[i - 14] + s1h + Math.floor(lo / WORD)) | 0;
  }
  let ah = H512[0], al = H512[1], bh = H512[2], bl = H512[3], ch = H512[4], cl = H512[5], dh = H512[6], dl = H512[7];
  let eh = H512[8], el = H512[9], fh = H512[10], fl = H512[11], gh = H512[12], gl = H512[13], hh = H512[14], hl = H512[15];
  for (let i = 0; i < 160; i += 2) {
    // t1 = h + (e rotated by 14, 18 and 41) + (e ? f : g) + K + W
    const r1h = ((eh >>> 14) | (el << 18)) ^ ((eh >>> 18) | (el << 14)) ^ ((el >>> 9) | (eh << 23));
    const r1l = ((el >>> 14) | (eh << 18)) ^ ((el >>> 18) | (eh << 14)) ^ ((eh >>> 9) | (el << 23));
    let lo = (hl >>> 0) + (r1l >>> 0) + (((el & fl) ^ (~el & gl)) >>> 0) + (K512[i + 1] >>> 0) + (W[i + 1] >>> 0);
    const t1l = lo | 0;
    const t1h = (hh + r1h + ((eh & fh) ^ (~eh & gh)) + K512[i] + W[i] + Math.floor(lo / WORD)) | 0;
    // t2 = (a rotated by 28, 34 and 39) + majority(a, b, c)
    const r0h = ((ah >>> 28) | (al << 4)) ^ ((al >>> 2) | (ah << 30)) ^ ((al >>> 7) | (ah << 25));
    const r0l = ((al >>> 28) | (ah << 4)) ^ ((ah >>> 2) | (al << 30)) ^ ((ah >>> 7) | (al << 25));
    lo = (r0l >>> 0) + (((al & bl) ^ (al & cl) ^ (bl & cl)) >>> 0);
    const t2l = lo | 0;
    const t2h = (r0h + ((ah & bh) ^ (ah & ch) ^ (bh & ch)) + Math.floor(lo / WORD)) | 0;
    hh = gh; hl = gl; gh = fh; gl = fl; fh = eh; fl = el;
    lo = (dl >>> 0) + (t1l >>> 0);
    el = lo | 0;
    eh = (dh + t1h + Math.floor(lo / WORD)) | 0;
    dh = ch; dl = cl; ch = bh; cl = bl; bh = ah; bl = al;
    lo = (t1l >>> 0) + (t2l >>> 0);
    al = lo | 0;
    ah = (t1h + t2h + Math.floor(lo / WORD)) | 0;
  }
  const add = (k, h, l) => {
    const lo = (H512[k + 1] >>> 0) + (l >>> 0);
    H512[k + 1] = lo | 0;
    H512[k] = (H512[k] + h + Math.floor(lo / WORD)) | 0;
  };
  add(0, ah, al); add(2, bh, bl); add(4, ch, cl); add(6, dh, dl);
  add(8, eh, el); add(10, fh, fl); add(12, gh, gl); add(14, hh, hl);
}

// SHA-512 of bytes[0..n), written to out[at..at + 64). out may be the same buffer behind n.
export function sha512Into(bytes, n, out, at) {
  H512.set(START512);
  let i = 0;
  for (; i + 128 <= n; i += 128) sha512Block(bytes, i);
  const r = n - i;
  TAIL512.fill(0);
  for (let j = 0; j < r; j++) TAIL512[j] = bytes[i + j];
  TAIL512[r] = 0x80;
  const total = r + 17 <= 128 ? 128 : 256;
  const bits = n * 8;
  const high = Math.floor(bits / WORD);
  for (let j = 0; j < 4; j++) {
    TAIL512[total - 5 - j] = high >>> (8 * j);
    TAIL512[total - 1 - j] = bits >>> (8 * j);
  }
  for (let j = 0; j < total; j += 128) sha512Block(TAIL512, j);
  for (let k = 0; k < 16; k++) {
    const v = H512[k];
    out[at + 4 * k] = v >>> 24;
    out[at + 4 * k + 1] = v >>> 16;
    out[at + 4 * k + 2] = v >>> 8;
    out[at + 4 * k + 3] = v;
  }
  return out;
}

export function sha512(bytes) {
  return sha512Into(bytes, bytes.length, new Uint8Array(64), 0);
}

// --- Python's random.Random(text) ------------------------------------------------------------

const UTF8 = new TextEncoder();
const KEY_BYTES = new Uint8Array(512);
const KEY_TEXT = KEY_BYTES.subarray(0, 448); // room for the text; its SHA-512 follows it
const KEY = new Uint32Array(128);

// The Mersenne Twister as Python uses it: seeded by a string, read by randrange(12) and
// getrandbits(64).
export class PyRandom {
  constructor(text) {
    this.mt = new Uint32Array(624);
    this.at = 624;
    this.low = 0; // the two halves of the last bits64()
    this.high = 0;
    if (text !== undefined) this.seed(text);
  }

  // random.seed(text): the integer of the UTF-8 bytes followed by their SHA-512, big-endian,
  // handed to init_by_array in 32-bit words, least significant first.
  seed(text) {
    const { read, written: n } = UTF8.encodeInto(text, KEY_TEXT);
    if (read !== text.length) fail('seed string too long');
    sha512Into(KEY_BYTES, n, KEY_BYTES, n);
    const total = n + 64;
    const len = (total + 3) >> 2;
    for (let i = 0; i < len; i++) {
      let w = 0;
      for (let b = 0; b < 4; b++) {
        const p = total - 4 * (i + 1) + b;
        w = (w << 8) | (p >= 0 ? KEY_BYTES[p] : 0);
      }
      KEY[i] = w;
    }
    // init_genrand(19650218), then init_by_array(key)
    const mt = this.mt;
    mt[0] = 19650218;
    for (let i = 1; i < 624; i++) mt[i] = Math.imul(1812433253, mt[i - 1] ^ (mt[i - 1] >>> 30)) + i;
    let i = 1;
    let j = 0;
    for (let k = 624 > len ? 624 : len; k; k--) {
      mt[i] = (mt[i] ^ Math.imul(mt[i - 1] ^ (mt[i - 1] >>> 30), 1664525)) + KEY[j] + j;
      i++;
      j++;
      if (i >= 624) { mt[0] = mt[623]; i = 1; }
      if (j >= len) j = 0;
    }
    for (let k = 623; k; k--) {
      mt[i] = (mt[i] ^ Math.imul(mt[i - 1] ^ (mt[i - 1] >>> 30), 1566083941)) - i;
      i++;
      if (i >= 624) { mt[0] = mt[623]; i = 1; }
    }
    mt[0] = 0x80000000;
    this.at = 624;
    return this;
  }

  // The next 32-bit output.
  u32() {
    const mt = this.mt;
    if (this.at >= 624) {
      let k = 0;
      for (; k < 227; k++) {
        const y = (mt[k] & 0x80000000) | (mt[k + 1] & 0x7fffffff);
        mt[k] = mt[k + 397] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
      }
      for (; k < 623; k++) {
        const y = (mt[k] & 0x80000000) | (mt[k + 1] & 0x7fffffff);
        mt[k] = mt[k - 227] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
      }
      const y = (mt[623] & 0x80000000) | (mt[0] & 0x7fffffff);
      mt[623] = mt[396] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
      this.at = 0;
    }
    let y = mt[this.at++];
    y ^= y >>> 11;
    y ^= (y << 7) & 0x9d2c5680;
    y ^= (y << 15) & 0xefc60000;
    y ^= y >>> 18;
    return y >>> 0;
  }

  // random.randrange(12): four bits, redrawn while not below twelve.
  below12() {
    let r;
    do r = this.u32() >>> 28;
    while (r >= 12);
    return r;
  }

  // random.getrandbits(64): two outputs, the low word first. Left in this.low and this.high.
  bits64() {
    this.low = this.u32();
    this.high = this.u32();
  }
}

// --- the screen ----------------------------------------------------------------------------

// across[3 h + k] is the home across side k of home h (OUT on the edge of a face) and
// back[3 h + k] the side of that home which faces h. Children of home H are 4H..4H+3 with
// corners (a,x,z), (b,y,x), (c,z,y), (x,y,z), where x, y, z are the midpoints of sides 0, 1,
// 2. Side k of the parent splits into its start half (child k, side 0) and its end half
// (child k+1, side 2); the start half of one home is the end half of its neighbour.
export function screen(face, level) {
  let n = face ? 1 : 20;
  let ac = new Uint32Array(3 * n);
  let bk = new Uint8Array(3 * n);
  for (let h = 0; h < n; h++) {
    for (let k = 0; k < 3; k++) {
      ac[3 * h + k] = face ? OUT : BASE_ACROSS[h][k];
      bk[3 * h + k] = face ? 0 : BASE_BACK[h][k];
    }
  }
  for (let l = 0; l < level; l++) {
    if (!(4 * n < OUT)) fail('screen too large for 32-bit home numbers');
    const nac = new Uint32Array(12 * n);
    const nbk = new Uint8Array(12 * n);
    for (let H = 0; H < n; H++) {
      const c = 4 * H;
      for (let k = 0; k < 3; k++) {
        const N = ac[3 * H + k];
        const m = bk[3 * H + k];
        const s = c + k;
        const e = c + ((k + 1) % 3);
        if (N === OUT) {
          nac[3 * s] = OUT; nbk[3 * s] = 0;
          nac[3 * e + 2] = OUT; nbk[3 * e + 2] = 0;
        } else {
          nac[3 * s] = 4 * N + ((m + 1) % 3); nbk[3 * s] = 2;
          nac[3 * e + 2] = 4 * N + m; nbk[3 * e + 2] = 0;
        }
      }
      nac[3 * c + 1] = c + 3; nbk[3 * c + 1] = 2;
      nac[3 * (c + 1) + 1] = c + 3; nbk[3 * (c + 1) + 1] = 0;
      nac[3 * (c + 2) + 1] = c + 3; nbk[3 * (c + 2) + 1] = 1;
      nac[3 * (c + 3)] = c + 1; nbk[3 * (c + 3)] = 1;
      nac[3 * (c + 3) + 1] = c + 2; nbk[3 * (c + 3) + 1] = 1;
      nac[3 * (c + 3) + 2] = c; nbk[3 * (c + 3) + 2] = 1;
    }
    ac = nac;
    bk = nbk;
    n *= 4;
  }
  return { n, across: ac, back: bk };
}

// A home of a face carries the number 4^A - 4^k + local of the level-A screen. The C kernel
// holds this number in 22 limbs of nine digits; 4^328 is the largest power that fits.
function indexOffset(face, level, label) {
  if (!face) return 0n;
  if (!(label >= level)) fail('face mode needs --label-level >= --level');
  if (label > 328) fail('index too large');
  return 4n ** BigInt(label) - 4n ** BigInt(level);
}

// --- the exchange --------------------------------------------------------------------------

// A page is one byte: bit 0 x > 0, bit 1 y > 0, bit 2 w > 0, bits 3..6 the request q.
const page = (x, q, y, w) => (x > 0 ? 1 : 0) | (y > 0 ? 2 : 0) | (w > 0 ? 4 : 0) | (q << 3);
export const pageOf = (b) => [b & 1 ? 1 : -1, (b >> 3) & 15, b & 2 ? 1 : -1, b & 4 ? 1 : -1];

// A signed code is 2 p + (w > 0): a direction and a sign.
const code = (p, w) => 2 * p + (w > 0 ? 1 : 0);
const sign = (c) => (c & 1 ? 1 : -1);

// One signed pulse. With the atlas: the entry of the reference actuator for this frame
// pair. Without: the code must be carried in every ordered frame pair.
function pulse(f, g, c) {
  if (f >= 0) return PULSE[(f * 60 + g) * 24 + c];
  if (!CARRIED[c]) fail(`code ${c} is not carried in every frame pair`);
  return c;
}

// The pulse table certifies CARRIED.
function certify() {
  for (let c = 0; c < 24; c++) {
    let ok = 1;
    for (let fg = 0; fg < 3600; fg++) if (PULSE[fg * 24 + c] !== c) ok = 0;
    if (ok !== CARRIED[c]) fail('pulse table and carried flags disagree');
  }
}

// The cuts of the pole bins as 32-bit halves, so that a ticket is placed without BigInt.
const CUT_WORDS = new Uint32Array(12 * 11 * 2);
CUT.forEach((row, q) => row.forEach((cut, i) => {
  CUT_WORDS[22 * q + 2 * i] = Number(cut >> 32n);
  CUT_WORDS[22 * q + 2 * i + 1] = Number(cut & 0xffffffffn);
}));

const RNG = new PyRandom();
const REQUESTS = new Int32Array(3);
const POLES = new Int32Array(3);
const OWN = new Uint8Array(3);
const SCRATCH = new Uint8Array(3);

// The private input of a home, drawn from its own labelled streams before any work: the
// opening direction, the requested direction of each slot and the pole of its shared probe.
// `prepared` (from a prepared tape) then replaces the values it names; -1 keeps the draw.
function homeInput(seed, index, h, q, u, prepared) {
  RNG.seed(`two reports/${seed}/${index}`);
  let p0 = RNG.below12();
  for (let k = 0; k < 3; k++) {
    q[k] = RNG.below12();
    RNG.below12();
    RNG.below12();
  }
  for (let k = 0; k < 3; k++) {
    RNG.seed(`shared probe/${seed}/${index}/${k}`);
    RNG.bits64();
    const hi = RNG.high;
    const lo = RNG.low;
    let pole = 11;
    for (let i = 0; i < 11; i++) {
      const ch = CUT_WORDS[22 * q[k] + 2 * i];
      const cl = CUT_WORDS[22 * q[k] + 2 * i + 1];
      if (hi < ch || (hi === ch && lo < cl)) {
        pole = i;
        break;
      }
      if (hi === ch && lo === cl && STRICT[q[k]][i]) {
        fail(`home ${h} slot ${k}: ticket on a pole boundary, the exact sampler needs a second block`);
      }
    }
    u[k] = pole;
  }
  if (prepared) {
    if (prepared.opening >= 0) p0 = prepared.opening;
    for (let k = 0; k < 3; k++) {
      if (prepared.requests[k] >= 0) q[k] = prepared.requests[k];
      if (prepared.poles[k] >= 0) u[k] = prepared.poles[k];
    }
  }
  return p0;
}

// The three replies of home h, in slot order. Returns the pulses sent. S holds the screen,
// the seed and the book of this seed; without a book only the home's own input and pages
// are computed and written to `tape` (opening, three requests, three poles, three pages).
function replies(S, h, index, tape) {
  const B = S.book;
  const q = REQUESTS;
  const u = POLES;
  const own = OWN;
  const p0 = homeInput(S.seed, index, h, q, u, S.prepare ? S.prepare.get(Number(h)) : undefined);
  if (B) B.opening[4 * h] = p0;
  if (tape) tape[0] = p0;
  let p = p0;
  let pulses = 0;
  for (let k = 0; k < 3; k++) {
    if (B) B.opening[4 * h + 1 + k] = u[k];
    if (tape) {
      tape[1 + k] = q[k];
      tape[4 + k] = u[k];
    }
    const j = B ? S.across[3 * h + k] : 0;
    if (j === OUT) fail(`home ${h} has no neighbour on side ${k}`);
    let fo = -1, go = -1, fi = -1, gi = -1;
    if (B && S.frames) [fo, go, fi, gi] = S.frames[h][k];
    // service: the neighbour asks q, the author reports two signs, the neighbour decides
    const req = pulse(fi, gi, code(q[k], 1));
    if (req !== code(q[k], 1)) fail('request changed in transit');
    const rq = req >> 1;
    const x = SIDE[p][u[k]];
    const y = SIDE[rq][u[k]];
    const first = pulse(fo, go, code(rq, x));
    const second = pulse(fo, go, code(rq, y));
    const a = sign(first);
    const b = sign(second);
    const w = a === b ? 1 : -1;
    const ret = pulse(fi, gi, code(q[k], w));
    pulses += 4;
    if (first >> 1 !== q[k] || second >> 1 !== q[k] || ret >> 1 !== q[k]) fail('direction changed in transit');
    if (a !== x || b !== y || sign(ret) !== w) fail('sign changed in transit');
    own[k] = page(a, q[k], b, w);
    if (tape) tape[7 + k] = own[k];
    // relay: the author's earlier pages, three signed pulses each, then the new page. They
    // fill the receipt slot the neighbour keeps for this author.
    const slot = B ? S.back[3 * h + k] : 0;
    const inbox = B ? B.inbox : SCRATCH;
    const at = B ? 9 * j + 3 * slot : 0;
    for (let e = 0; e < k; e++) {
      const [ox, qq, oy, ow] = pageOf(own[e]);
      const ra = pulse(fo, go, code(qq, ox));
      const rb = pulse(fo, go, code(qq, oy));
      const rc = pulse(fo, go, code(qq, ow));
      pulses += 3;
      if (ra >> 1 !== qq || rb >> 1 !== qq || rc >> 1 !== qq) fail('direction changed in relay');
      inbox[at + e] = page(sign(ra), qq, sign(rb), sign(rc));
    }
    inbox[at + k] = own[k];
    if (B) {
      B.inlen[3 * j + slot] = k + 1;
      B.pages[3 * h + k] = own[k];
    }
    // working memory: keep the requested direction on agreement, reverse it otherwise
    p = w > 0 ? q[k] : OPP[q[k]];
    if (SIDE[p][u[k]] !== a) fail('updated direction disagrees with the first report');
  }
  return pulses;
}

// A home seals when its three replies and its three receipt slots are filled. The receipt
// from neighbour j holds j's pages up to the slot in which j answered h.
function seal(S, h) {
  const B = S.book;
  for (let k = 0; k < 3; k++) {
    if (B.pages[3 * h + k] === NOPAGE) return 0;
    const j = S.across[3 * h + k];
    if (j === OUT) return 0;
    const m = S.back[3 * h + k];
    if (B.inlen[3 * h + k] !== m + 1) return 0;
    for (let e = 0; e <= m; e++) {
      if (B.inbox[9 * h + 3 * k + e] !== B.pages[3 * j + e]) fail(`receipt of home ${h} differs from the author's page`);
    }
  }
  return 1;
}

// --- collections ---------------------------------------------------------------------------
// A collection is a sorted list of runs of home numbers: the words a, b stand for the homes
// a..b-1. The collections of one radius lie in one buffer and those of the next radius are
// written to the other, so a round reads only what the round before wrote.

const HEAD = new Uint32Array(4); // next word of each list entering a union
const STOP = new Uint32Array(4); // the end of each list (equal to HEAD for a list not used)
let HOMES = 0; // homes in the last union

// Union of four sorted run lists of `src`, written to out[at..]. Returns its runs. Each
// step takes the run that starts first (the earlier list on a tie) and joins it to the run
// in hand if it touches it. A list that has ended shows WORD, above every home number.
function unite(src, out, at) {
  let p0 = HEAD[0], p1 = HEAD[1], p2 = HEAD[2], p3 = HEAD[3];
  const e0 = STOP[0], e1 = STOP[1], e2 = STOP[2], e3 = STOP[3];
  let a0 = p0 < e0 ? src[p0] : WORD;
  let a1 = p1 < e1 ? src[p1] : WORD;
  let a2 = p2 < e2 ? src[p2] : WORD;
  let a3 = p3 < e3 ? src[p3] : WORD;
  let n = at;
  let total = 0;
  let have = false;
  let ca = 0;
  let cb = 0;
  for (;;) {
    let lo = a0;
    if (a1 < lo) lo = a1;
    if (a2 < lo) lo = a2;
    if (a3 < lo) lo = a3;
    if (lo === WORD) break;
    let rb;
    if (lo === a0) {
      rb = src[p0 + 1];
      p0 += 2;
      a0 = p0 < e0 ? src[p0] : WORD;
    } else if (lo === a1) {
      rb = src[p1 + 1];
      p1 += 2;
      a1 = p1 < e1 ? src[p1] : WORD;
    } else if (lo === a2) {
      rb = src[p2 + 1];
      p2 += 2;
      a2 = p2 < e2 ? src[p2] : WORD;
    } else {
      rb = src[p3 + 1];
      p3 += 2;
      a3 = p3 < e3 ? src[p3] : WORD;
    }
    if (have && lo <= cb) {
      if (rb > cb) cb = rb;
    } else {
      if (have) {
        out[n++] = ca;
        out[n++] = cb;
        total += cb - ca;
      }
      ca = lo;
      cb = rb;
      have = true;
    }
  }
  if (have) {
    out[n++] = ca;
    out[n++] = cb;
    total += cb - ca;
  }
  HOMES = total;
  return (n - at) / 2;
}

// The digest of a home's arrivals is a 64-bit chain, digest = mix64(digest ^ value), kept as
// two words (low, then high: the bytes of collections.u64). mix64 is the finalizer of
// splitmix64 and runs here on 32-bit halves, without BigInt.

// High half of (h, l) * (ch, cl) modulo 2^64; the low half is Math.imul(l, cl). The high
// half of l * cl is put together from 16-bit pieces, each product exact as a double.
function mulHigh(h, l, ch, cl) {
  const l0 = l & 0xffff;
  const l1 = l >>> 16;
  const c0 = cl & 0xffff;
  const c1 = cl >>> 16;
  const a = l0 * c0;
  const b = l1 * c0 + (a >>> 16);
  const c = l0 * c1 + (b & 0xffff);
  return (l1 * c1 + (b >>> 16) + (c >>> 16) + Math.imul(h, cl) + Math.imul(l, ch)) >>> 0;
}

// D[at] (low) and D[at + 1] (high) take the value (hi, lo):
// z = digest ^ value; z += 0x9e3779b97f4a7c15; z = (z ^ z >> 30) * 0xbf58476d1ce4e5b9;
// z = (z ^ z >> 27) * 0x94d049bb133111eb; digest = z ^ z >> 31.
function absorb(D, at, hi, lo) {
  let l = (D[at] ^ lo) >>> 0;
  let h = (D[at + 1] ^ hi) >>> 0;
  let t = l + 0x7f4a7c15;
  h = (h + 0x9e3779b9 + (t >= WORD ? 1 : 0)) >>> 0;
  l = t >>> 0;
  l = (l ^ ((l >>> 30) | (h << 2))) >>> 0;
  h = (h ^ (h >>> 30)) >>> 0;
  t = mulHigh(h, l, 0xbf58476d, 0x1ce4e5b9);
  l = Math.imul(l, 0x1ce4e5b9) >>> 0;
  h = t;
  l = (l ^ ((l >>> 27) | (h << 5))) >>> 0;
  h = (h ^ (h >>> 27)) >>> 0;
  t = mulHigh(h, l, 0x94d049bb, 0x133111eb);
  l = Math.imul(l, 0x133111eb) >>> 0;
  h = t;
  D[at] = l ^ ((l >>> 31) | (h << 1));
  D[at + 1] = h ^ (h >>> 31);
}

// mix64 of one 64-bit value, for checks of the halves against BigInt arithmetic.
const ONE = new Uint32Array(2);
export function mix64(z) {
  ONE.fill(0);
  absorb(ONE, 0, Number((z >> 32n) & 0xffffffffn), Number(z & 0xffffffffn));
  return (BigInt(ONE[1]) << 32n) | BigInt(ONE[0]);
}

// A growing list of 32-bit words: the journal of a named home.
class Words {
  constructor() {
    this.d = new Uint32Array(16);
    this.n = 0;
  }
  push(x) {
    if (this.n === this.d.length) {
      const d = new Uint32Array(2 * this.n);
      d.set(this.d);
      this.d = d;
    }
    this.d[this.n++] = x;
  }
}

// The homes of `big` that are not in `small` (small is a subset of big), run by run: the
// arrivals of one growth move. Each run enters the home's digest (words at hashAt of hash,
// if kept) and the journal of a named home. Returns the number of runs.
function difference(big, bAt, bRuns, small, sAt, sRuns, hash, hashAt, journal) {
  const sEnd = sAt + 2 * sRuns;
  let j = sAt;
  let runs = 0;
  for (let i = bAt; i < bAt + 2 * bRuns; i += 2) {
    let a = big[i];
    const b = big[i + 1];
    while (j < sEnd && small[j + 1] <= a) j += 2;
    for (let jj = j; ; jj += 2) {
      // from a up to the next run of small that starts inside this run, or to its end
      const inside = jj < sEnd && small[jj] < b;
      const stop = inside ? small[jj] : b;
      if (stop > a) {
        if (hash) absorb(hash, hashAt, a, stop);
        if (journal) {
          journal.push(a);
          journal.push(stop);
        }
        runs++;
      }
      if (!inside) break;
      a = small[jj + 1];
    }
  }
  return runs;
}

// --- files -----------------------------------------------------------------------------------

const LITTLE = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;

// The first `count` words as bytes, least significant byte first (as the C kernel writes
// them on the machines it runs on).
function bytesOf(words, count = words.length) {
  const out = new Uint8Array(4 * count);
  if (LITTLE) out.set(new Uint8Array(words.buffer, words.byteOffset, 4 * count));
  else {
    const view = new DataView(out.buffer);
    for (let i = 0; i < count; i++) view.setUint32(4 * i, words[i], true);
  }
  return out;
}

// The 32-bit words of a .u32 file.
export function wordsOf(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = new Uint32Array(bytes.byteLength >> 2);
  for (let i = 0; i < out.length; i++) out[i] = view.getUint32(4 * i, true);
  return out;
}

// A journal is, per version, the words (version, runs, a b ...): the runs of home numbers
// whose seals are new at that version. Returns [{ version, runs }], runs as a word view.
export function journalVersions(words) {
  const out = [];
  for (let k = 0; k < words.length; ) {
    const runs = words[k + 1];
    if (k + 2 + 2 * runs > words.length) fail('broken journal');
    out.push({ version: words[k], runs: words.subarray(k + 2, k + 2 + 2 * runs) });
    k += 2 + 2 * runs;
  }
  return out;
}

// --- options -------------------------------------------------------------------------------

const DIGITS = /^\d+$/;

// A seed is an unsigned 64-bit number; its decimal text enters the labels of the streams.
function seedTexts(seeds) {
  const list = Array.isArray(seeds) ? seeds : String(seeds).split(',');
  return list.filter((s) => s !== '').map((s) => {
    if (typeof s === 'number' ? !Number.isSafeInteger(s) || s < 0 : typeof s !== 'bigint' && !DIGITS.test(s)) {
      fail(`seed ${s} is not an unsigned integer`);
    }
    const v = BigInt(s);
    if (v < 0n || v >= 1n << 64n) fail(`seed ${s} is not an unsigned 64-bit integer`);
    return v.toString();
  });
}
// The seed as it stands in kernel.json: a number, or a BigInt above 2^53 - 1.
const seedValue = (text) => (Number.isSafeInteger(Number(text)) ? Number(text) : BigInt(text));

// A prepared tape: { home: { opening: p0, requests: [q1, q2, q3], poles: [u1, u2, u3] } }.
// Every part may be left out, and an entry of a list may be null: what is not given stays as
// the seed drew it. A replaced request keeps the pole drawn for its slot unless a pole is
// given too. Returns a Map from the home number to { opening, requests, poles } with -1 for
// a value that is kept, or null for no tape.
function preparedTape(prepare) {
  if (prepare === undefined || prepare === null) return null;
  if (typeof prepare !== 'object' || Array.isArray(prepare)) fail('a prepared tape is an object: home -> { opening, requests, poles }');
  const direction = (v, what) => {
    if (v === null || v === undefined) return -1;
    if (!Number.isInteger(v) || v < 0 || v > 11) fail(`prepared ${what} must be a direction 0 to 11 or null`);
    return v;
  };
  const three = (list, what) => {
    if (list === undefined || list === null) return [-1, -1, -1];
    if (!Array.isArray(list) || list.length !== 3) fail(`prepared ${what} must list three slots`);
    return list.map((v) => direction(v, what));
  };
  const out = new Map();
  for (const [key, value] of prepare instanceof Map ? prepare : Object.entries(prepare)) {
    const home = typeof key === 'number' ? key : DIGITS.test(key) ? Number(key) : NaN;
    if (!Number.isSafeInteger(home) || home < 0) fail(`prepared home ${key} is not a home number`);
    if (typeof value !== 'object' || value === null || Array.isArray(value)) fail(`prepared home ${key} needs { opening, requests, poles }`);
    for (const name of Object.keys(value)) if (name !== 'opening' && name !== 'requests' && name !== 'poles') fail(`prepared home ${key} has an unknown part ${name}`);
    const entry = { opening: direction(value.opening, 'opening'), requests: three(value.requests, 'requests'), poles: three(value.poles, 'poles') };
    if (entry.opening >= 0 || entry.requests.some((v) => v >= 0) || entry.poles.some((v) => v >= 0)) out.set(home, entry);
  }
  return out.size ? out : null;
}

// The prepared tape as it stands in the info of a run: the replaced values only, by home.
function preparedInfo(tape) {
  return [...tape.keys()].sort((a, b) => a - b).map((home) => {
    const e = tape.get(home);
    const keep = (v) => (v >= 0 ? v : null);
    const entry = { home };
    if (e.opening >= 0) entry.opening = e.opening;
    if (e.requests.some((v) => v >= 0)) entry.requests = e.requests.map(keep);
    if (e.poles.some((v) => v >= 0)) entry.poles = e.poles.map(keep);
    return entry;
  });
}

function settings(options) {
  const mode = options.mode ?? 'sphere';
  if (mode !== 'sphere' && mode !== 'face') fail('mode must be sphere or face');
  const level = options.level;
  if (!Number.isInteger(level) || level < 0) fail('level must be a nonnegative integer');
  const label = options.labelLevel ?? -1;
  if (!Number.isInteger(label)) fail('label level must be an integer');
  const radius = options.radius ?? -1;
  if (!Number.isInteger(radius) || radius > 0x7ffffffe) fail('radius must be an integer below 2^31 - 1');
  let named = options.named ?? '0';
  if (named !== 'all') {
    named = (Array.isArray(named) ? named.map(String) : String(named).split(',')).filter((t) => t !== '');
    for (const t of named) if (t !== 'centre' && t !== 'last' && !DIGITS.test(t)) fail(`named home ${t} is not a home number, centre or last`);
  }
  return {
    face: mode === 'face',
    level,
    label,
    radius,
    named,
    seeds: seedTexts(options.seeds ?? [321]),
    neighbours: Boolean(options.neighbours),
    full: Boolean(options.full),
    atlas: options.atlas !== false,
    prepare: preparedTape(options.prepare),
    receipts: Boolean(options.receipts),
    onProgress: options.onProgress ?? null,
  };
}

// --- a run ---------------------------------------------------------------------------------

// run(options) settles a screen and returns { files, info }: the files the C kernel writes
// (pages-<seed>.bin, opening-<seed>.bin, last_version.u32, collections.u64 and
// journal-<home>.u32 or journals-all.u32) and the content of its kernel.json.
//
//   mode         'sphere' (default) or 'face'
//   level        refinements of the screen, or of the one triangle of a face
//   labelLevel   face mode: the level A whose home numbers the face carries
//   seeds        list of unsigned 64-bit seeds (default [321])
//   named        'all', or a list such as '0,centre,last' (default '0')
//   neighbours   also name the three neighbours of every named home
//   full         every home collects to the end; otherwise radius
//   radius       named observers collect to this radius
//   atlas        false: at 20 and 80 homes too, require every pulse in all frame pairs
//   prepare      a prepared tape: { home: { opening, requests: [q1, q2, q3], poles: [u1, u2, u3] } }
//                replaces the private input of the named homes, for every seed; parts left
//                out and null entries keep the seeded value. The info then lists `prepared`.
//   receipts     also return receipts-<seed>.bin: per home and slot the three bytes of the
//                receipt it keeps from that neighbour (0xff where the receipt is shorter)
//   onProgress   called after every seed and every round of collections
export function run(options = {}) {
  const t0 = now();
  const o = settings(options);
  const { face, level, full, radius } = o;
  if (full === (radius >= 0)) fail('give exactly one of --full and --radius');
  if (face && full) fail('a face is no closed screen: use --radius');
  certify();

  const { n, across, back } = screen(face, level);
  const atlas = !face && level <= 1 && o.atlas; // the law's atlas covers 20 and 80 homes
  const offset = indexOffset(face, level, o.label);
  if (o.prepare) for (const h of o.prepare.keys()) if (!(h < n)) fail(`prepared home ${h} is outside the screen`);
  const S = { across, back, frames: atlas ? (level === 0 ? FRAME_L0 : FRAME_L1) : null, seed: '', book: null, prepare: o.prepare };
  const tScreen = now() - t0;

  // named observers
  const centre = (face ? n : n / 20) - 1;
  const all = o.named === 'all';
  const obs = [];
  const listed = new Uint8Array(n);
  const name = (h) => {
    if (!listed[h]) {
      listed[h] = 1;
      obs.push(h);
    }
  };
  if (all) {
    if (n > 100000) fail('--named all is for small screens');
    for (let h = 0; h < n; h++) name(h);
  } else {
    for (const t of o.named) {
      const h = t === 'centre' ? centre : t === 'last' ? n - 1 : Number(t);
      if (!(h < n)) fail('named home outside the screen');
      name(h);
    }
  }
  const primary = obs.length;
  if (o.neighbours) {
    for (let i = 0; i < primary; i++) {
      for (let k = 0; k < 3; k++) {
        const j = across[3 * obs[i] + k];
        if (j !== OUT) name(j);
      }
    }
  }

  // target radius of every home: the largest R - distance over the primary observers
  let T = null;
  let need = null; // homes that reply (face mode: within R + 1)
  let members = null;
  let pos = null;
  let nmem = n;
  if (!full) {
    T = new Int32Array(n).fill(-2);
    const queue = new Uint32Array(n);
    const dist = new Int32Array(n).fill(-1);
    for (let i = 0; i < primary; i++) {
      let head = 0;
      let tail = 0;
      queue[tail++] = obs[i];
      dist[obs[i]] = 0;
      while (head < tail) {
        const h = queue[head++];
        const d = dist[h];
        if (radius - d > T[h]) T[h] = radius - d; // -1 for the ring that only replies
        if (d === radius + 1) continue;
        for (let k = 0; k < 3; k++) {
          const j = across[3 * h + k];
          if (j !== OUT && dist[j] < 0) {
            dist[j] = d + 1;
            queue[tail++] = j;
          }
        }
      }
      for (let x = 0; x < tail; x++) dist[queue[x]] = -1;
    }
    nmem = 0;
    for (let h = 0; h < n; h++) if (T[h] >= 0) nmem++;
    members = new Uint32Array(nmem);
    pos = new Uint32Array(n).fill(OUT);
    for (let h = 0, c = 0; h < n; h++) {
      if (T[h] >= 0) {
        pos[h] = c;
        members[c++] = h;
      }
    }
    if (face) {
      need = new Uint8Array(n);
      for (let h = 0; h < n; h++) need[h] = T[h] >= -1 ? 1 : 0;
    }
  }
  const tTargets = now() - t0 - tScreen;

  // ---- replies and seals, once per seed
  const files = new Map();
  const inbox = new Uint8Array(9 * n); // per home and slot: the neighbour's pages so far
  const inlen = new Uint8Array(3 * n); // pages in each receipt slot
  const sealed = new Uint8Array(n);
  const stats = [];
  o.seeds.forEach((seed, s) => {
    const ts = now();
    // pages: the author's own three pages. opening: its opening direction and three poles
    // (private input).
    const B = { pages: new Uint8Array(3 * n).fill(NOPAGE), opening: new Uint8Array(4 * n).fill(0xff), inbox: inbox.fill(NOPAGE), inlen: inlen.fill(0) };
    S.seed = seed;
    S.book = B;
    let pulses = 0;
    let authors = 0;
    let dis = 0;
    let nsealed = 0;
    for (let h = 0; h < n; h++) {
      if (need && !need[h]) continue;
      pulses += replies(S, h, offset ? String(offset + BigInt(h)) : String(h), null);
      authors++;
    }
    const tr = now() - ts;
    for (let h = 0; h < n; h++) {
      const ok = T && T[h] < 0 && face ? 0 : seal(S, h);
      if (s === 0) sealed[h] = ok;
      else if (sealed[h] !== ok) fail('sealing differs between seeds');
      nsealed += ok;
      if (B.pages[3 * h] !== NOPAGE) for (let k = 0; k < 3; k++) if (!(B.pages[3 * h + k] & 4)) dis++;
    }
    if (!face && nsealed !== n) fail('a home of the sphere did not seal');
    files.set(`pages-${seed}.bin`, B.pages);
    files.set(`opening-${seed}.bin`, B.opening);
    if (o.receipts) files.set(`receipts-${seed}.bin`, inbox.slice());
    stats.push({ seed: seedValue(seed), authors, exchanges: 3 * authors, disagreements: dis, pulses, sealed: nsealed, seconds_replies: tr, seconds_seals: now() - ts - tr });
    if (o.onProgress) o.onProgress({ phase: 'seed', seed, authors, disagreements: dis, seconds: now() - ts });
  });
  S.book = null;

  // ---- collections: the first is the home's own seal, then unions with the neighbours
  const tc = now();
  const state = new Uint8Array(nmem); // 0 unsealed, 1 live, 2 stopped with every seal
  const flag = new Uint8Array(nmem); // this round: 1 grew, 2 stopped
  const rad = new Uint32Array(nmem);
  const hash = full ? new Uint32Array(2 * nmem) : null; // digest of each home's arrivals, low word then high
  const namedOf = new Int32Array(nmem).fill(-1);
  const journal = obs.map(() => new Words());
  obs.forEach((h, i) => {
    const p = full ? h : pos[h];
    if (p === OUT) fail('named home outside the collected region');
    namedOf[p] = i;
  });
  // The collection of member i is curRuns[i] runs from word curAt[i] of the buffer its
  // radius was written to, and holds curHomes[i] homes.
  const curAt = new Uint32Array(nmem);
  const curRuns = new Uint32Array(nmem);
  const curHomes = new Uint32Array(nmem);
  const nxtAt = new Uint32Array(nmem);
  const nxtRuns = new Uint32Array(nmem);
  const nxtHomes = new Uint32Array(nmem);
  const singles = new Uint32Array(2 * nmem);
  let live = 0;
  for (let i = 0; i < nmem; i++) {
    const h = full ? i : members[i];
    if (!sealed[h]) continue;
    state[i] = 1;
    live++;
    singles[2 * i] = h;
    singles[2 * i + 1] = h + 1;
    curAt[i] = 2 * i;
    curRuns[i] = 1;
    curHomes[i] = 1;
    if (hash) {
      // version 4 and its one arrival, the home's own seal
      absorb(hash, 2 * i, 0, 4);
      absorb(hash, 2 * i, h, h + 1);
    }
    if (namedOf[i] >= 0) {
      const J = journal[namedOf[i]];
      J.push(4);
      J.push(1);
      J.push(h);
      J.push(h + 1);
    }
  }
  if (!full && live !== nmem) fail('a home of the collected region did not seal');
  const gen = [new Uint32Array(0), new Uint32Array(0)];
  let growth = 0;
  let stops = 0;
  let runsteps = 0;
  let maxruns = 0;
  let peak = 0;
  let r = 0;
  for (; ; r++) {
    const src = r === 0 ? singles : gen[r & 1];
    let dst = gen[(r + 1) & 1];
    let used = 0;
    let done = 0;
    let grew = 0;
    let stopped = 0;
    let steps = 0;
    let mx = 0;
    for (let i = 0; i < nmem; i++) {
      if (state[i] !== 1) continue;
      if (!full && T[members[i]] <= r) continue;
      const h = full ? i : members[i];
      if (rad[i] !== r) fail(`home ${h} is not at the radius of the round`);
      // the lists of the union: the home's own collection and those of its neighbours
      let complete = false;
      HEAD[0] = curAt[i];
      STOP[0] = curAt[i] + 2 * curRuns[i];
      let reserve = curRuns[i];
      for (let s = 0; s < 3; s++) {
        HEAD[s + 1] = STOP[s + 1] = 0;
        const j = across[3 * h + s];
        if (j === OUT) fail(`home ${h} lacks a neighbour`);
        const pj = full ? j : pos[j];
        // enabled only when every neighbour has reached this radius or stopped
        if (pj === OUT || state[pj] === 0) fail(`home ${h} reads an unsealed neighbour`);
        if (state[pj] === 2) {
          complete = true;
          continue;
        }
        if (rad[pj] !== r) fail(`home ${h} reads a neighbour at another radius`);
        HEAD[s + 1] = curAt[pj];
        STOP[s + 1] = curAt[pj] + 2 * curRuns[pj];
        reserve += curRuns[pj];
      }
      const room = used + 2 * (complete ? 1 : reserve);
      if (room > dst.length) {
        const wider = new Uint32Array(Math.max(room, 2 * dst.length, 1024));
        wider.set(dst.subarray(0, used));
        gen[(r + 1) & 1] = dst = wider;
      }
      let runs;
      let homes;
      if (complete) {
        // a neighbour has stopped with every seal of the screen
        dst[used] = 0;
        dst[used + 1] = n;
        runs = 1;
        homes = n;
      } else {
        runs = unite(src, dst, used);
        homes = HOMES;
        steps += reserve;
      }
      done++;
      if (homes === curHomes[i]) {
        // nothing new: the collection holds every seal of the screen
        if (!full || homes !== n) fail(`home ${h} stopped before holding every seal`);
        flag[i] = 2;
        stopped++;
      } else {
        // the new version 5 + r and its arrivals enter the digest and a named home's journal
        const J = namedOf[i] >= 0 ? journal[namedOf[i]] : null;
        let at = 0;
        if (hash) absorb(hash, 2 * i, 0, 5 + r);
        if (J) {
          J.push(5 + r);
          at = J.n;
          J.push(0);
        }
        if (hash || J) {
          const arrivals = difference(dst, used, runs, src, curAt[i], curRuns[i], hash, 2 * i, J);
          if (J) J.d[at] = arrivals;
        }
        nxtAt[i] = used;
        nxtRuns[i] = runs;
        nxtHomes[i] = homes;
        used += 2 * runs;
        flag[i] = 1;
        grew++;
        if (runs > mx) mx = runs;
      }
    }
    if (!done) break;
    for (let i = 0; i < nmem; i++) {
      if (flag[i] === 1) {
        curAt[i] = nxtAt[i];
        curRuns[i] = nxtRuns[i];
        curHomes[i] = nxtHomes[i];
        rad[i] = r + 1;
      } else if (flag[i] === 2) state[i] = 2;
      flag[i] = 0;
    }
    growth += grew;
    stops += stopped;
    runsteps += steps;
    if (mx > maxruns) maxruns = mx;
    const bytes = gen[0].byteLength + gen[1].byteLength;
    if (bytes > peak) peak = bytes;
    if (o.onProgress) o.onProgress({ phase: 'round', radius: r + 1, grew, stopped, widest: mx, bytes, seconds: now() - tc });
  }
  const tCollections = now() - tc;

  // ---- records of the delivery
  let maxver = 0;
  let minver = OUT;
  if (full) {
    const last = new Uint32Array(n);
    for (let i = 0; i < n; i++) {
      if (state[i] !== 2) fail('a home did not finish');
      last[i] = 4 + rad[i];
      if (last[i] > maxver) maxver = last[i];
      if (last[i] < minver) minver = last[i];
    }
    files.set('last_version.u32', bytesOf(last));
    files.set('collections.u64', bytesOf(hash));
  }
  if (!all) {
    obs.forEach((h, i) => files.set(`journal-${h}.u32`, bytesOf(journal[i].d, journal[i].n)));
  } else {
    // small screens: every journal in one file, each preceded by its home and length
    const cat = new Words();
    obs.forEach((h, i) => {
      cat.push(h);
      cat.push(journal[i].n);
      for (let x = 0; x < journal[i].n; x++) cat.push(journal[i].d[x]);
    });
    files.set('journals-all.u32', bytesOf(cat.d, cat.n));
  }

  const info = {
    mode: face ? 'face' : 'sphere',
    level,
    label_level: face ? o.label : level,
    homes: n,
    index_offset: offset.toString(),
    pulses: atlas ? 'atlas frame pair of each contact' : 'every ordered frame pair',
    pulse_table_sha256: PULSE_SHA256,
    // a prepared run only: the homes whose private input was replaced, with the replaced values
    ...(o.prepare ? { prepared: preparedInfo(o.prepare) } : {}),
    delivery: full ? 'full' : 'named observers',
    radius,
    collecting_homes: nmem,
    growth_moves: growth,
    stop_checks: stops,
    rounds: r,
    run_steps: runsteps,
    widest_set_runs: maxruns,
    peak_set_bytes: peak,
    ...(full ? { last_version_min: minver, last_version_max: maxver } : {}),
    named: obs.map((h, i) => {
      const p = full ? h : pos[h];
      return { home: h, primary: i < primary, last_version: 4 + rad[p], finished: state[p] === 2 };
    }),
    seeds: stats,
    threads: 1,
    seconds: { screen: tScreen, targets: tTargets, collections: tCollections, total: now() - t0 },
  };
  if (o.onProgress) o.onProgress({ phase: 'done', growth, stops, rounds: r, seconds: info.seconds.total });
  return { files, info };
}

// kernel.json as the C kernel writes it: the same keys in the same order, seconds to three
// decimals. A prepared run adds the key "prepared" (the C kernel has no prepared tapes).
export function infoText(info) {
  const f = (v) => v.toFixed(3);
  let s = `{"mode":"${info.mode}","level":${info.level},"label_level":${info.label_level},"homes":${info.homes},"index_offset":"${info.index_offset}",`;
  s += `"pulses":"${info.pulses}","pulse_table_sha256":"${info.pulse_table_sha256}",`;
  if ('prepared' in info) s += `"prepared":${JSON.stringify(info.prepared)},`;
  s += `"delivery":"${info.delivery}","radius":${info.radius},"collecting_homes":${info.collecting_homes},`;
  s += `"growth_moves":${info.growth_moves},"stop_checks":${info.stop_checks},"rounds":${info.rounds},"run_steps":${info.run_steps},"widest_set_runs":${info.widest_set_runs},"peak_set_bytes":${info.peak_set_bytes},`;
  if ('last_version_min' in info) s += `"last_version_min":${info.last_version_min},"last_version_max":${info.last_version_max},`;
  s += `"named":[${info.named.map((e) => `{"home":${e.home},"primary":${e.primary},"last_version":${e.last_version},"finished":${e.finished}}`).join(',')}],`;
  s += `"seeds":[${info.seeds
    .map((e) => `{"seed":${e.seed},"authors":${e.authors},"exchanges":${e.exchanges},"disagreements":${e.disagreements},"pulses":${e.pulses},"sealed":${e.sealed},"seconds_replies":${f(e.seconds_replies)},"seconds_seals":${f(e.seconds_seals)}}`)
    .join(',')}],`;
  s += `"threads":${info.threads},"seconds":{"screen":${f(info.seconds.screen)},"targets":${f(info.seconds.targets)},"collections":${f(info.seconds.collections)},"total":${f(info.seconds.total)}}}\n`;
  return s;
}

// --- single homes --------------------------------------------------------------------------

// tape(options, homes): the own input and the pages of single homes, without a screen, as
// the C kernel prints them with --tape. options: mode, level, labelLevel, seeds, prepare. A
// home is a number or a decimal string; in face mode it is the local number. A home of a
// prepared tape shows its prepared input and carries `prepared: true`.
export function tape(options, homes) {
  const o = settings(options);
  const offset = indexOffset(o.face, o.level, o.label);
  const S = { across: null, back: null, frames: null, seed: '', book: null, prepare: o.prepare };
  const v = new Int32Array(10);
  const out = [];
  for (const seed of o.seeds) {
    S.seed = seed;
    for (const home of Array.isArray(homes) ? homes : String(homes).split(',')) {
      if (typeof home === 'number' ? !Number.isSafeInteger(home) || home < 0 : !DIGITS.test(home)) fail(`home ${home} is not a home number`);
      const local = BigInt(home);
      if (local >= 1n << 64n) fail(`home ${home} is not a home number`);
      replies(S, local, String(offset + local), v);
      out.push({
        seed: seedValue(seed),
        home: String(offset + local),
        opening: v[0],
        requests: [v[1], v[2], v[3]],
        poles: [v[4], v[5], v[6]],
        pages: [pageOf(v[7]), pageOf(v[8]), pageOf(v[9])],
        ...(o.prepare && o.prepare.has(Number(local)) ? { prepared: true } : {}),
      });
    }
  }
  return out;
}

// The JSON text of a tape, as the C kernel prints it. A home of a prepared tape is marked.
export function tapeText(entries) {
  const one = (e) => `{"seed":${e.seed},"home":"${e.home}","opening":${e.opening},"requests":[${e.requests}],"poles":[${e.poles}],"pages":[${e.pages.map((p) => `[${p}]`)}]${e.prepared ? ',"prepared":true' : ''}}`;
  return `[${entries.map(one).join(',')}]\n`;
}

// --- the digest of the Python reference -------------------------------------------------------

// A growing buffer of ASCII text.
class Text {
  constructor() {
    this.bytes = new Uint8Array(1 << 16);
    this.length = 0;
  }
  put(s) {
    if (this.length + s.length > this.bytes.length) {
      const wider = new Uint8Array(Math.max(2 * this.bytes.length, this.length + s.length));
      wider.set(this.bytes.subarray(0, this.length));
      this.bytes = wider;
    }
    for (let i = 0; i < s.length; i++) this.bytes[this.length++] = s.charCodeAt(i);
  }
}

// Python's repr of a tuple of already written items.
const tuple = (items) => (items.length === 1 ? `(${items[0]},)` : `(${items.join(', ')})`);

// referenceDigest(level, seed): network.digest(pages, balls) of the Python reference for
// the full settlement of the sphere, that is sha256(repr((events, shell))).
//
//   events   (every page under its key (author, neighbour), keys sorted;
//             the seal of every home: its three pages, then per slot the receipt from
//             that neighbour, the neighbour's pages up to its answer to this home)
//   shell    per home and version, from version 4 on, the sorted homes whose seals it holds
//
// The text is built whole: levels 0 to 2 take a moment, level 3 a quarter of a gigabyte.
// options.prepare: the prepared tape of the run, as for run().
export function referenceDigest(level, seed, options = {}) {
  if (!Number.isInteger(level) || level < 0 || level > 3) fail('the reference digest is for levels 0 to 3');
  const [text] = seedTexts([seed]);
  const { files } = run({ mode: 'sphere', level, seeds: [text], named: 'all', full: true, prepare: options.prepare });
  return digestOfRun(level, text, files);
}

// The same digest from the files of a run of the complete sphere with every home named
// (mode sphere, named 'all', full), for the seed given.
export function digestOfRun(level, seed, files) {
  if (!Number.isInteger(level) || level < 0 || level > 3) fail('the reference digest is for levels 0 to 3');
  const [text] = seedTexts([seed]);
  const { n, across, back } = screen(false, level);
  const pages = files.get(`pages-${text}.bin`);
  const all = files.get('journals-all.u32');
  if (!pages || !all || pages.length !== 3 * n) fail('the reference digest needs the pages and journals-all.u32 of a complete sphere');
  const words = wordsOf(all);
  const P = (b) => {
    const [x, q, y, w] = pageOf(b);
    return `Page(x=${x}, q=${q}, y=${y}, w=${w})`;
  };
  const out = new Text();
  // events: the pages. A seal check has required every receipt to equal the author's
  // pages, so one copy per author writes them all.
  const items = [];
  const seals = [];
  for (let h = 0; h < n; h++) {
    const slots = [0, 1, 2].sort((a, b) => across[3 * h + a] - across[3 * h + b]);
    for (const k of slots) items.push(`((${h}, ${across[3 * h + k]}), ${P(pages[3 * h + k])})`);
    const own = tuple([0, 1, 2].map((k) => P(pages[3 * h + k])));
    const receipts = tuple([0, 1, 2].map((k) => {
      const j = across[3 * h + k];
      const got = [];
      for (let e = 0; e <= back[3 * h + k]; e++) got.push(P(pages[3 * j + e]));
      return tuple(got);
    }));
    seals.push(tuple([own, receipts]));
  }
  out.put(`((${tuple(items)}, ${tuple(seals)}), (`);
  // shell: the journals of all homes follow one another, each behind its home and length
  const number = Array.from({ length: n }, (_, i) => String(i));
  const held = new Uint8Array(n);
  let at = 0;
  for (let h = 0; h < n; h++) {
    if (words[at] !== h) fail('broken journals');
    const versions = journalVersions(words.subarray(at + 2, at + 2 + words[at + 1]));
    at += 2 + words[at + 1];
    held.fill(0);
    out.put(h ? ', (' : '(');
    versions.forEach(({ version, runs }, v) => {
      if (version !== 4 + v) fail('broken journals');
      for (let i = 0; i < runs.length; i += 2) held.fill(1, runs[i], runs[i + 1]);
      out.put(v ? ', (' : '(');
      let count = 0;
      for (let x = 0; x < n; x++) {
        if (!held[x]) continue;
        if (count++) out.put(', ');
        out.put(number[x]);
      }
      out.put(count === 1 ? ',)' : ')');
    });
    out.put(versions.length === 1 ? ',)' : ')');
  }
  out.put(n === 1 ? ',))' : '))');
  return sha256Hex(out.bytes.subarray(0, out.length));
}
