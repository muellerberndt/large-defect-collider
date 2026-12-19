// Exact IEEE-754 binary64 helpers for the Unison kernels.
//
// JavaScript numbers are binary64 and +, -, *, / and Math.sqrt round exactly as the
// reference does. What the language lacks is a fused multiply-add. NumPy's complex
// multiply on arm64, the Accelerate BLAS and LAPACK and the platform libm all use
// hardware FMA, so the kernel reproduces it here exactly: in ordinary ranges with the
// error-free transformations and round-to-odd addition of Boldo and Melquiond
// ("Emulation of FMA and correctly rounded sums: proved algorithms using rounding to
// odd", IEEE Trans. Computers 57, 2008, Algorithm 5), and otherwise with BigInt
// arithmetic. Both give the correctly rounded a * b + c.
// No dependencies; runs unchanged in browsers and in Node.

const scratch = new ArrayBuffer(8);
const F64 = new Float64Array(scratch);
const U32 = new Uint32Array(scratch);
if (new Uint8Array(new Uint16Array([1]).buffer)[0] !== 1) {
  throw new Error('the Unison kernels need a little-endian host');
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
// Inside the safe range: (uh, ul) = a * b exactly, (th, tl) = c + uh exactly,
// v = tl + ul rounded to odd, result = th + v rounded to nearest.
// A zero factor makes the product an exact signed zero, and one IEEE addition is then the
// same as the fused operation. The addend may be as small as the least normal number: the
// two-sums stay exact there, and v below is then either exact or a normal number.
const SAFE_HIGH = 2 ** 500;
const SAFE_LOW = 2 ** -450;
const NORMAL = 2 ** -1022;
export function fma(a, b, c) {
  if (a === 0 || b === 0) return a * b + c;
  const uh = a * b;
  const au = uh < 0 ? -uh : uh;
  const ac = c < 0 ? -c : c;
  const aa = a < 0 ? -a : a;
  const ab = b < 0 ? -b : b;
  if (au < SAFE_HIGH && au > SAFE_LOW && ac < SAFE_HIGH && (c === 0 || ac >= NORMAL) && aa < SAFE_HIGH && ab < SAFE_HIGH) {
    // Dekker and Veltkamp: the rounding error of the product.
    let t = SPLIT * a;
    const ah = t - (t - a);
    const al = a - ah;
    t = SPLIT * b;
    const bh = t - (t - b);
    const bl = b - bh;
    const ul = ((ah * bh - uh) + ah * bl + al * bh) + al * bl;
    // Knuth's two-sum of c and uh.
    const th = c + uh;
    const z = th - c;
    const tl = (c - (th - z)) + (uh - z);
    // tl + ul rounded to odd.
    let v = tl + ul;
    const w = v - tl;
    const err = (tl - (v - w)) + (ul - w);
    if (err !== 0) {
      F64[0] = v;
      if ((U32[0] & 1) === 0) {
        // v is even: the odd neighbour on the side of the exact value.
        const up = (err > 0) === (v > 0);
        if (up) {
          if (U32[0] === 0xffffffff) {
            U32[0] = 0;
            U32[1] += 1;
          } else U32[0] += 1;
        } else if (U32[0] === 0) {
          U32[0] = 0xffffffff;
          U32[1] -= 1;
        } else U32[0] -= 1;
        v = F64[0];
      }
    }
    return th + v;
  }
  return fmaExact(a, b, c);
}

// The same with BigInt arithmetic, valid everywhere.
export function fmaExact(a, b, c) {
  if (a === 0 || b === 0 || !Number.isFinite(a) || !Number.isFinite(b)) {
    // The product is an exact zero, an infinity or NaN: one IEEE addition is the same.
    return a * b + c;
  }
  // A finite exact product never cancels an infinite addend (even where a * b alone
  // would overflow), and a NaN addend stays NaN.
  if (!Number.isFinite(c)) return c;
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
