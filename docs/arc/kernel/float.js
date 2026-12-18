// Exact IEEE-754 binary64 helpers for the Unison Arc kernel.
//
// JavaScript numbers are binary64 and +, -, *, / and Math.sqrt round exactly as the
// reference does. What the language lacks is a fused multiply-add. NumPy's complex
// multiply on arm64 and the platform log1p and exp that the ziggurat calls use
// hardware FMA, so the kernel reproduces it here exactly with BigInt arithmetic.
// No dependencies; runs unchanged in browsers and in Node.

const scratch = new ArrayBuffer(8);
const F64 = new Float64Array(scratch);
const U32 = new Uint32Array(scratch);
if (new Uint8Array(new Uint16Array([1]).buffer)[0] !== 1) {
  throw new Error('the Unison Arc kernel needs a little-endian host');
}

// High and low 32-bit words of the binary64 pattern of x.
export function hiWord(x) {
  F64[0] = x;
  return U32[1];
}
export function loWord(x) {
  F64[0] = x;
  return U32[0];
}
export function fromWords(hi, lo) {
  U32[1] = hi >>> 0;
  U32[0] = lo >>> 0;
  return F64[0];
}
// "3fe62e42f0000000" -> 0.6931471526622772 (exact bit pattern).
export function fromHex(hex) {
  return fromWords(parseInt(hex.slice(0, 8), 16), parseInt(hex.slice(8, 16), 16));
}
export function toHex(x) {
  return hiWord(x).toString(16).padStart(8, '0') + loWord(x).toString(16).padStart(8, '0');
}

// 2**e as an exact binary64 for -1074 <= e <= 1023.
export function pow2(e) {
  if (e > 1023 || e < -1074 || e !== Math.trunc(e)) throw new RangeError('pow2 exponent ' + e);
  if (e >= -1022) return fromWords((e + 1023) * 1048576, 0);
  const k = e + 1074; // subnormal: a single bit of the significand
  return k >= 32 ? fromWords(2 ** (k - 32), 0) : fromWords(0, 2 ** k);
}

// x = (-1)**sign * m * 2**e with m a BigInt; x finite and nonzero.
function decompose(x) {
  F64[0] = x;
  const lo = U32[0];
  const hi = U32[1];
  const field = (hi >>> 20) & 0x7ff;
  let top = hi & 0xfffff;
  let e;
  if (field === 0) e = -1074;
  else {
    top += 0x100000;
    e = field - 1075;
  }
  const m = BigInt(top) * 4294967296n + BigInt(lo);
  return [hi >>> 31, m, e];
}

function bitLength(n) {
  // n > 0n
  const hex = n.toString(16);
  return (hex.length - 1) * 4 + (32 - Math.clz32(parseInt(hex[0], 16)));
}

// Round the exact value n * 2**e (n a nonzero BigInt) to the nearest binary64, ties to even.
export function roundScaled(n, e) {
  const negative = n < 0n;
  if (negative) n = -n;
  const len = bitLength(n);
  const shift = Math.max(len - 53, -1074 - e);
  let q;
  let exp;
  if (shift <= 0) {
    q = n;
    exp = e;
  } else {
    const s = BigInt(shift);
    q = n >> s;
    const rest = n - (q << s);
    const half = 1n << (s - 1n);
    if (rest > half || (rest === half && (q & 1n) === 1n)) q += 1n;
    exp = e + shift;
  }
  // q <= 2**53 and exp >= -1074, so q * 2**exp is representable and the product
  // below is exact; past the top of the range it overflows to Infinity as it must.
  const value = exp > 1023 ? Infinity : Number(q) * pow2(exp);
  return negative ? -value : value;
}

// Fused multiply-add: a * b + c with a single rounding, exactly as the arm64 FMADD.
export function fma(a, b, c) {
  if (a === 0 || b === 0 || !Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c)) {
    // The product is an exact zero or an infinity: one IEEE addition is the same.
    return a * b + c;
  }
  const [sa, ma, ea] = decompose(a);
  const [sb, mb, eb] = decompose(b);
  const product = (sa ^ sb ? -1n : 1n) * ma * mb;
  const ep = ea + eb;
  if (c === 0) return roundScaled(product, ep);
  const [sc, mc, ec] = decompose(c);
  const addend = sc ? -mc : mc;
  const e0 = Math.min(ep, ec);
  const sum = (product << BigInt(ep - e0)) + (addend << BigInt(ec - e0));
  if (sum === 0n) return 0; // exact cancellation rounds to +0
  return roundScaled(sum, e0);
}

// Error-free product: a * b = p + err exactly (Dekker and Veltkamp), for |a*b| well inside range.
const SPLIT = 134217729; // 2**27 + 1
export function twoProduct(a, b) {
  const p = a * b;
  let t = SPLIT * a;
  const ah = t - (t - a);
  const al = a - ah;
  t = SPLIT * b;
  const bh = t - (t - b);
  const bl = b - bh;
  return [p, ((ah * bh - p) + ah * bl + al * bh) + al * bl];
}
