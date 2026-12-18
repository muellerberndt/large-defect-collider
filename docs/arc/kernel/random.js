// NumPy 2.3.5 random generation, bit for bit: numpy.random.default_rng(seed) is
// Generator(PCG64(SeedSequence(seed))).
//
// SeedSequence: numpy/random/bit_generator.pyx (pool of four uint32 words, hashmix/mix,
// generate_state). PCG64: numpy/random/src/pcg64 (128-bit LCG with the default multiplier,
// XSL-RR output, seeded by pcg64_set_seed from generate_state(4, uint64)). The generator
// methods follow numpy/random/src/distributions/distributions.c and _generator.pyx as
// compiled in the arm64 wheel: random() is next_double, normal() is loc + scale * z with
// a fused multiply-add and the ziggurat sampler z, integers(high) is Lemire's method on
// buffered 32-bit draws, permutation(n) is Generator.shuffle of arange(n).
//
// The 128-bit state is held in eight 16-bit limbs so that every partial product is exact
// in a double. No dependencies; runs unchanged in browsers and in Node.

import { fma } from './float.js';
import { log1p, exp } from './libm.js';
import { KI, WI, FI, NOR_R, NOR_INV_R } from './data/ziggurat.js';

const MASK32 = 0xffffffff;
const INIT_A = 0x43b0d7e5;
const MULT_A = 0x931e8875;
const INIT_B = 0x8b51f9dd;
const MULT_B = 0x58f38ded;
const MIX_MULT_L = 0xca01f9dd;
const MIX_MULT_R = 0x4973f715;

function hashmix(value, hc) {
  value = (value ^ hc[0]) >>> 0;
  hc[0] = Math.imul(hc[0], MULT_A) >>> 0;
  value = Math.imul(value, hc[0]) >>> 0;
  return (value ^ (value >>> 16)) >>> 0;
}

function mix(x, y) {
  const result = (Math.imul(MIX_MULT_L, x) - Math.imul(MIX_MULT_R, y)) >>> 0;
  return (result ^ (result >>> 16)) >>> 0;
}

// Python ints (Numbers up to 2**53 or BigInts) and sequences of them, as uint32 words.
function uint32Words(x) {
  if (Array.isArray(x)) return x.flatMap(uint32Words);
  let n = typeof x === 'bigint' ? x : BigInt(x);
  if (typeof x === 'number' && !Number.isSafeInteger(x)) throw new TypeError('seed must be an integer');
  if (n < 0n) throw new RangeError('expected non-negative integer');
  if (n === 0n) return [0];
  const out = [];
  while (n > 0n) {
    out.push(Number(n & 0xffffffffn));
    n >>= 32n;
  }
  return out;
}

export class SeedSequence {
  constructor(entropy, poolSize = 4) {
    this.entropy = entropy;
    const words = uint32Words(entropy);
    const pool = new Array(poolSize).fill(0);
    const hc = [INIT_A];
    for (let i = 0; i < poolSize; i++) pool[i] = hashmix(i < words.length ? words[i] : 0, hc);
    for (let src = 0; src < poolSize; src++) {
      for (let dst = 0; dst < poolSize; dst++) {
        if (src !== dst) pool[dst] = mix(pool[dst], hashmix(pool[src], hc));
      }
    }
    for (let src = poolSize; src < words.length; src++) {
      for (let dst = 0; dst < poolSize; dst++) pool[dst] = mix(pool[dst], hashmix(words[src], hc));
    }
    this.pool = pool;
  }

  // generate_state(n, uint32) as numbers; uint64 words come back as BigInts.
  generateState(nWords, dtype = 'uint32') {
    const n = dtype === 'uint64' ? 2 * nWords : nWords;
    const out = [];
    let hc = INIT_B;
    for (let i = 0; i < n; i++) {
      let v = (this.pool[i % this.pool.length] ^ hc) >>> 0;
      hc = Math.imul(hc, MULT_B) >>> 0;
      v = Math.imul(v, hc) >>> 0;
      out.push((v ^ (v >>> 16)) >>> 0);
    }
    if (dtype !== 'uint64') return out;
    const wide = [];
    for (let i = 0; i < n; i += 2) wide.push((BigInt(out[i + 1]) << 32n) | BigInt(out[i]));
    return wide;
  }
}

// PCG_DEFAULT_MULTIPLIER_128 = 0x2360ed051fc65da44385df649fccf645, 16-bit limbs, low first.
const M0 = 0xf645, M1 = 0x9fcc, M2 = 0xdf64, M3 = 0x4385, M4 = 0x5da4, M5 = 0x1fc6, M6 = 0xed05, M7 = 0x2360;
const MASK128 = (1n << 128n) - 1n;
const MULT128 = 0x2360ed051fc65da44385df649fccf645n;

export class PCG64 {
  constructor(seed) {
    const seq = seed instanceof SeedSequence ? seed : new SeedSequence(seed);
    this.seedSequence = seq;
    const [s0, s1, i0, i1] = seq.generateState(4, 'uint64');
    const initstate = (s0 << 64n) | s1;
    const initseq = (i0 << 64n) | i1;
    const inc = ((initseq << 1n) | 1n) & MASK128;
    let state = (0n * MULT128 + inc) & MASK128;
    state = (state + initstate) & MASK128;
    state = (state * MULT128 + inc) & MASK128;
    this.setState(state, inc);
    this.hasUint32 = 0;
    this.uinteger = 0;
    this.hi = 0; // last 64-bit output, high and low words
    this.lo = 0;
  }

  setState(state, inc) {
    const limbs = (v) => Array.from({ length: 8 }, (_, k) => Number((v >> BigInt(16 * k)) & 0xffffn));
    [this.a0, this.a1, this.a2, this.a3, this.a4, this.a5, this.a6, this.a7] = limbs(state);
    [this.c0, this.c1, this.c2, this.c3, this.c4, this.c5, this.c6, this.c7] = limbs(inc);
  }

  // bit_generator.state as NumPy reports it (state and inc as BigInts).
  get state() {
    const join = (l) => l.reduceRight((acc, v) => (acc << 16n) | BigInt(v), 0n);
    return {
      bit_generator: 'PCG64',
      state: {
        state: join([this.a0, this.a1, this.a2, this.a3, this.a4, this.a5, this.a6, this.a7]),
        inc: join([this.c0, this.c1, this.c2, this.c3, this.c4, this.c5, this.c6, this.c7]),
      },
      has_uint32: this.hasUint32,
      uinteger: this.uinteger,
    };
  }

  // Advance the LCG and leave the XSL-RR output in this.hi and this.lo (uint32 each).
  next64() {
    const a0 = this.a0, a1 = this.a1, a2 = this.a2, a3 = this.a3;
    const a4 = this.a4, a5 = this.a5, a6 = this.a6, a7 = this.a7;
    let t = a0 * M0 + this.c0;
    let r = t & 0xffff;
    t = (t - r) / 65536 + a0 * M1 + a1 * M0 + this.c1;
    const b1 = t & 0xffff;
    t = (t - b1) / 65536 + a0 * M2 + a1 * M1 + a2 * M0 + this.c2;
    const b2 = t & 0xffff;
    t = (t - b2) / 65536 + a0 * M3 + a1 * M2 + a2 * M1 + a3 * M0 + this.c3;
    const b3 = t & 0xffff;
    t = (t - b3) / 65536 + a0 * M4 + a1 * M3 + a2 * M2 + a3 * M1 + a4 * M0 + this.c4;
    const b4 = t & 0xffff;
    t = (t - b4) / 65536 + a0 * M5 + a1 * M4 + a2 * M3 + a3 * M2 + a4 * M1 + a5 * M0 + this.c5;
    const b5 = t & 0xffff;
    t = (t - b5) / 65536 + a0 * M6 + a1 * M5 + a2 * M4 + a3 * M3 + a4 * M2 + a5 * M1 + a6 * M0 + this.c6;
    const b6 = t & 0xffff;
    t = (t - b6) / 65536 + a0 * M7 + a1 * M6 + a2 * M5 + a3 * M4 + a4 * M3 + a5 * M2 + a6 * M1 + a7 * M0 + this.c7;
    const b7 = t & 0xffff;
    this.a0 = r; this.a1 = b1; this.a2 = b2; this.a3 = b3;
    this.a4 = b4; this.a5 = b5; this.a6 = b6; this.a7 = b7;
    // XSL-RR: rotate (state >> 64) ^ (state & 2**64-1) right by state >> 122
    const w0 = r + b1 * 65536, w1 = b2 + b3 * 65536, w2 = b4 + b5 * 65536, w3 = b6 + b7 * 65536;
    const xh = (w3 ^ w1) >>> 0;
    const xl = (w2 ^ w0) >>> 0;
    const rot = w3 >>> 26;
    if (rot === 0) {
      this.hi = xh;
      this.lo = xl;
    } else if (rot < 32) {
      this.lo = ((xl >>> rot) | (xh << (32 - rot))) >>> 0;
      this.hi = ((xh >>> rot) | (xl << (32 - rot))) >>> 0;
    } else if (rot === 32) {
      this.hi = xl;
      this.lo = xh;
    } else {
      const q = rot - 32;
      this.lo = ((xh >>> q) | (xl << (32 - q))) >>> 0;
      this.hi = ((xl >>> q) | (xh << (32 - q))) >>> 0;
    }
  }

  nextUint64() {
    this.next64();
    return (BigInt(this.hi) << 32n) | BigInt(this.lo);
  }

  nextUint32() {
    if (this.hasUint32) {
      this.hasUint32 = 0;
      return this.uinteger;
    }
    this.next64();
    this.hasUint32 = 1;
    this.uinteger = this.hi;
    return this.lo;
  }

  nextDouble() {
    this.next64();
    return (this.hi * 2097152 + (this.lo >>> 11)) * 1.1102230246251565e-16;
  }
}

// Reference implementation with BigInt state, for the parity tests only.
export class PCG64Reference {
  constructor(seed) {
    const seq = seed instanceof SeedSequence ? seed : new SeedSequence(seed);
    const [s0, s1, i0, i1] = seq.generateState(4, 'uint64');
    this.inc = ((((i0 << 64n) | i1) << 1n) | 1n) & MASK128;
    this.s = this.inc;
    this.s = (this.s + ((s0 << 64n) | s1)) & MASK128;
    this.s = (this.s * MULT128 + this.inc) & MASK128;
  }
  nextUint64() {
    this.s = (this.s * MULT128 + this.inc) & MASK128;
    const x = ((this.s >> 64n) ^ this.s) & 0xffffffffffffffffn;
    const rot = this.s >> 122n;
    return ((x >> rot) | (x << ((64n - rot) & 63n))) & 0xffffffffffffffffn;
  }
}

// Ziggurat constants as the compiled sampler uses them.
const NEG_INV_R = -NOR_INV_R;
const WEDGE_TOL = 2 ** -46; // far wider than the error of Math.exp and of an unfused multiply-add

export class Generator {
  constructor(bitGenerator) {
    this.bitGenerator = bitGenerator;
  }

  // random_standard_normal (distributions.c), operation for operation as compiled.
  standardNormal() {
    const g = this.bitGenerator;
    for (;;) {
      g.next64();
      const lo = g.lo;
      const hi = g.hi;
      const idx = lo & 0xff;
      const rabs = (hi & 0x1fffffff) * 8388608 + (lo >>> 9);
      let x = rabs * WI[idx];
      if (lo & 0x100) x = -x;
      if (rabs < KI[idx]) return x;
      if (idx === 0) {
        for (;;) {
          const xx = NEG_INV_R * log1p(-g.nextDouble());
          const l = log1p(-g.nextDouble());
          if (-l - l > xx * xx) return lo & 0x20000 ? -(NOR_R + xx) : NOR_R + xx;
        }
      } else {
        const d = FI[idx - 1] - FI[idx];
        const u = g.nextDouble();
        const arg = -0.5 * x * x;
        // The compiled test is fma(d, u, FI[idx]) < exp(arg) with the platform exp. Away
        // from the boundary the unfused form and Math.exp decide the same way; near it
        // the exact operations decide.
        const left = d * u + FI[idx];
        const right = Math.exp(arg);
        if (Math.abs(left - right) > WEDGE_TOL * right) {
          if (left < right) return x;
        } else if (fma(d, u, FI[idx]) < exp(arg)) {
          return x;
        }
      }
    }
  }

  // Generator.normal(loc=0, scale=1, size): random_normal = fma(scale, z, loc).
  normal(size, loc = 0.0, scale = 1.0) {
    const out = new Float64Array(size);
    this.fillNormal(out, 0, size, loc, scale);
    return out;
  }

  fillNormal(out, offset, count, loc = 0.0, scale = 1.0) {
    if (loc === 0 && scale === 1) {
      for (let i = 0; i < count; i++) out[offset + i] = this.standardNormal() + 0.0;
    } else {
      for (let i = 0; i < count; i++) out[offset + i] = fma(scale, this.standardNormal(), loc);
    }
    return out;
  }

  // Generator.random(size): next_double.
  random(size) {
    const out = new Float64Array(size);
    for (let i = 0; i < size; i++) out[i] = this.bitGenerator.nextDouble();
    return out;
  }

  // Generator.integers(high, size) with low = 0, dtype int64 and endpoint=False:
  // random_bounded_uint64_fill with Lemire's method on 32-bit draws.
  integers(high, size) {
    if (!Number.isSafeInteger(high) || high < 1) throw new RangeError('high must be a positive integer');
    const out = new Float64Array(size);
    const rng = high - 1;
    if (rng === 0) return out;
    if (rng > MASK32) throw new RangeError('ranges above 2**32 are not used by the law');
    const g = this.bitGenerator;
    if (rng === MASK32) {
      for (let i = 0; i < size; i++) out[i] = g.nextUint32();
      return out;
    }
    const excl = rng + 1;
    for (let i = 0; i < size; i++) {
      let v = g.nextUint32();
      let leftover = Math.imul(v, excl) >>> 0;
      if (leftover < excl) {
        const threshold = (MASK32 - rng) % excl;
        while (leftover < threshold) {
          v = g.nextUint32();
          leftover = Math.imul(v, excl) >>> 0;
        }
      }
      // high 32 bits of the 64-bit product v * excl
      const vh = Math.floor(v / 65536);
      const t = (v - vh * 65536) * excl;
      out[i] = Math.floor((vh * excl + Math.floor(t / 65536)) / 65536);
    }
    return out;
  }

  // random_interval(max) for max < 2**32.
  interval(max) {
    if (max === 0) return 0;
    let mask = max;
    mask |= mask >>> 1;
    mask |= mask >>> 2;
    mask |= mask >>> 4;
    mask |= mask >>> 8;
    mask |= mask >>> 16;
    mask >>>= 0;
    let value;
    while ((value = (this.bitGenerator.nextUint32() & mask) >>> 0) > max);
    return value;
  }

  // Generator.permutation(n) = shuffle(arange(n)): Fisher-Yates from the end.
  permutation(n) {
    if (n > MASK32) throw new RangeError('permutation size above 2**32');
    const out = new Int32Array(n);
    for (let i = 0; i < n; i++) out[i] = i;
    for (let i = n - 1; i >= 1; i--) {
      const j = this.interval(i);
      const tmp = out[j];
      out[j] = out[i];
      out[i] = tmp;
    }
    return out;
  }
}

export function defaultRng(seed) {
  return new Generator(new PCG64(new SeedSequence(seed)));
}
