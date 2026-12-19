// np.linalg.eigh for the small Hermitian matrices of the law, in the operation order of
// the LAPACK that NumPy 2.3.5 calls on macOS arm64 (Apple Accelerate, zheevd with
// jobz 'V' and uplo 'L').
//
// For n <= 25 zheevd runs zhetrd (here the unblocked zhetd2), zstedc (here zsteqr on the
// tridiagonal matrix with Z = I) and zunmtr (here zunm2r with zlarf). This file ports
// those routines from Reference-LAPACK 3.9.1 with the arithmetic Accelerate performs:
//
//   - The LAPACK code contracts a single real product feeding an addition into one fma,
//     preferring the left product (dlaev2, dladiv, the zsteqr inner loop), does not
//     contract squares written as x**2 (dlapy2, dlapy3, dlartg, the zsteqr split test),
//     and computes complex products and real-by-complex products without fma.
//   - The BLAS kernels called inside (dznrm2, zscal, zhemv, zdotc, zaxpy, zher2, zgemv,
//     zgerc) have their own operation orders, written out below for the sizes n <= 3
//     that the law reaches. Any other size or any rescaling branch of LAPACK throws.
//
// Every routine was checked bit for bit against Accelerate's own routine through ctypes,
// and the whole solver against np.linalg.eigh on 3000 random 2 x 2 and 3 x 3 matrices
// (tools/unison-fixtures.py writes the cases, tools/verify-unison.mjs checks them).
//
// Matrices are Float64Arrays of interleaved (re, im) in row-major order. NumPy hands
// LAPACK the column-major copy of the matrix, so LAPACK's A(i, j) is the NumPy entry
// [i][j] and the eigenvector matrix comes back with the same convention.

import { fma } from './float.js';

const EPS = 2 ** -53;
const SAFMIN = 2 ** -1022;
const UNPORTED = 'eigh: a LAPACK branch outside the ported sizes was reached';

function dlapy2(x, y) {
  const xa = Math.abs(x);
  const ya = Math.abs(y);
  const w = Math.max(xa, ya);
  const z = Math.min(xa, ya);
  if (z === 0 || w > Number.MAX_VALUE) return w;
  const q = z / w;
  return w * Math.sqrt(1 + q * q);
}

function dlapy3(x, y, z) {
  const xa = Math.abs(x);
  const ya = Math.abs(y);
  const za = Math.abs(z);
  const w = Math.max(xa, ya, za);
  if (w === 0) return xa + ya + za;
  const p = xa / w;
  const q = ya / w;
  const r = za / w;
  return w * Math.sqrt(p * p + q * q + r * r);
}

// dlartg of LAPACK 3.9.1 (the sign of r follows the larger input). Returns [cs, sn, r].
function dlartg(f, g) {
  if (g === 0) return [1, 0, f];
  if (f === 0) return [0, 1, g];
  const scale = Math.max(Math.abs(f), Math.abs(g));
  if (scale >= 2 ** 484 || scale <= 2 ** -484) throw new Error(UNPORTED + ' (dlartg scaling)');
  let r = Math.sqrt(f * f + g * g);
  let cs = f / r;
  let sn = g / r;
  if (Math.abs(f) > Math.abs(g) && cs < 0) {
    cs = -cs;
    sn = -sn;
    r = -r;
  }
  return [cs, sn, r];
}

// dlaev2: eigen decomposition of [[a, b], [b, c]]. Returns [rt1, rt2, cs1, sn1].
function dlaev2(a, b, c) {
  const sm = a + c;
  const df = a - c;
  const adf = Math.abs(df);
  const tb = b + b;
  const ab = Math.abs(tb);
  let acmx;
  let acmn;
  if (Math.abs(a) > Math.abs(c)) {
    acmx = a;
    acmn = c;
  } else {
    acmx = c;
    acmn = a;
  }
  let rt;
  if (adf > ab) {
    const t = ab / adf;
    rt = adf * Math.sqrt(1 + t * t);
  } else if (adf < ab) {
    const t = adf / ab;
    rt = ab * Math.sqrt(1 + t * t);
  } else {
    rt = ab * Math.SQRT2;
  }
  let rt1;
  let rt2;
  let sgn1;
  if (sm < 0) {
    rt1 = 0.5 * (sm - rt);
    sgn1 = -1;
    rt2 = fma(acmx / rt1, acmn, -((b / rt1) * b));
  } else if (sm > 0) {
    rt1 = 0.5 * (sm + rt);
    sgn1 = 1;
    rt2 = fma(acmx / rt1, acmn, -((b / rt1) * b));
  } else {
    rt1 = 0.5 * rt;
    rt2 = -0.5 * rt;
    sgn1 = 1;
  }
  let cs;
  let sgn2;
  if (df >= 0) {
    cs = df + rt;
    sgn2 = 1;
  } else {
    cs = df - rt;
    sgn2 = -1;
  }
  let cs1;
  let sn1;
  if (Math.abs(cs) > ab) {
    const ct = -tb / cs;
    sn1 = 1 / Math.sqrt(fma(ct, ct, 1));
    cs1 = ct * sn1;
  } else if (ab === 0) {
    cs1 = 1;
    sn1 = 0;
  } else {
    const tn = -cs / tb;
    cs1 = 1 / Math.sqrt(fma(tn, tn, 1));
    sn1 = tn * cs1;
  }
  if (sgn1 === sgn2) {
    const tn = cs1;
    cs1 = -sn1;
    sn1 = tn;
  }
  return [rt1, rt2, cs1, sn1];
}

// dladiv of LAPACK 3.9.1 (robust complex division a + ib over c + id). Returns [p, q].
function dladiv2(a, b, c, d, r, t) {
  if (r !== 0) {
    const br = b * r;
    if (br !== 0) return (a + br) * t;
    return fma(a, t, (b * t) * r);
  }
  return fma(d, b / c, a) * t;
}
function dladiv1(a, b, c, d) {
  const r = d / c;
  const t = 1 / fma(d, r, c);
  return [dladiv2(a, b, c, d, r, t), dladiv2(b, -a, c, d, r, t)];
}
function dladiv(a, b, c, d) {
  const ab = Math.max(Math.abs(a), Math.abs(b));
  const cd = Math.max(Math.abs(c), Math.abs(d));
  let s = 1;
  const be = 2 / (EPS * EPS);
  if (ab >= 0.5 * Number.MAX_VALUE) {
    a *= 0.5;
    b *= 0.5;
    s *= 2;
  }
  if (cd >= 0.5 * Number.MAX_VALUE) {
    c *= 0.5;
    d *= 0.5;
    s *= 0.5;
  }
  if (ab <= (SAFMIN * 2) / EPS) {
    a *= be;
    b *= be;
    s /= be;
  }
  if (cd <= (SAFMIN * 2) / EPS) {
    c *= be;
    d *= be;
    s *= be;
  }
  let p;
  let q;
  if (Math.abs(d) <= Math.abs(c)) {
    [p, q] = dladiv1(a, b, c, d);
  } else {
    [p, q] = dladiv1(b, a, d, c);
    q = -q;
  }
  return [p * s, q * s];
}

// The working matrix: n x n complex, column index fastest, entry (i, j) at 2 * (n * i + j).

// zlarfg on alpha = A(r, col) and x = A(r + 1 .. n - 1, col). Returns tau as [re, im] and
// leaves beta in A(r, col) (imaginary part zero) and the scaled vector in x.
function zlarfg(A, n, r, col) {
  const m = n - r;
  const at = 2 * (n * r + col);
  if (m <= 0) return [0, 0];
  // dznrm2 of the m - 1 entries below alpha: one entry is sqrt(fma(im, im, re * re)); a
  // zero vector has norm zero in any order; longer nonzero vectors are not ported.
  let xnorm = 0;
  let nonzero = 0;
  for (let k = r + 1; k < n; k++) {
    const o = 2 * (n * k + col);
    if (A[o] !== 0 || A[o + 1] !== 0) nonzero++;
  }
  if (nonzero > 0) {
    if (m - 1 !== 1) throw new Error(UNPORTED + ' (dznrm2)');
    const o = 2 * (n * (r + 1) + col);
    xnorm = Math.sqrt(fma(A[o + 1], A[o + 1], A[o] * A[o]));
  }
  const alphr = A[at];
  const alphi = A[at + 1];
  if (xnorm === 0 && alphi === 0) return [0, 0];
  const beta = -sign(dlapy3(alphr, alphi, xnorm), alphr);
  if (Math.abs(beta) < SAFMIN / EPS) throw new Error(UNPORTED + ' (zlarfg rescaling)');
  const tau = [(beta - alphr) / beta, -alphi / beta];
  const [sr, si] = dladiv(1, 0, alphr - beta, alphi);
  // zscal: the BLAS product of alpha and x with the left product fused.
  for (let k = r + 1; k < n; k++) {
    const o = 2 * (n * k + col);
    const xr = A[o];
    const xi = A[o + 1];
    A[o] = fma(sr, xr, -(si * xi));
    A[o + 1] = fma(sr, xi, si * xr);
  }
  A[at] = beta;
  A[at + 1] = 0;
  return tau;
}

// Fortran SIGN(x, y): |x| with the sign bit of y.
function sign(x, y) {
  const ax = Math.abs(x);
  return y < 0 || Object.is(y, -0) ? -ax : ax;
}

// zhetd2 with uplo 'L' on the n x n matrix A (overwritten as LAPACK leaves it).
// Returns d (n), e (n - 1) and tau (n - 1 pairs).
function zhetd2(A, n) {
  const d = new Float64Array(n);
  const e = new Float64Array(n - 1);
  const tau = new Float64Array(2 * (n - 1));
  A[1] = 0;
  const w = new Float64Array(2 * n);
  const v = new Float64Array(2 * n);
  for (let i = 0; i < n - 1; i++) {
    const at = 2 * (n * (i + 1) + i);
    const [tr, ti] = zlarfg(A, n, i + 1, i);
    e[i] = A[at];
    if (tr !== 0 || ti !== 0) {
      A[at] = 1;
      A[at + 1] = 0;
      const m = n - i - 1;
      if (m > 2) throw new Error(UNPORTED + ' (zhemv)');
      for (let k = 0; k < m; k++) {
        v[2 * k] = A[2 * (n * (i + 1 + k) + i)];
        v[2 * k + 1] = A[2 * (n * (i + 1 + k) + i) + 1];
      }
      zhemv(A, n, i + 1, m, tr, ti, v, w);
      // alpha = -(HALF * tau) * zdotc(w, v), complex products without fma.
      const [dr, di] = zdotc(w, v, m);
      const hr = 0.5 * tr - 0 * ti;
      const hi = 0.5 * ti + 0 * tr;
      const alr = -(hr * dr - hi * di);
      const ali = -(hr * di + hi * dr);
      // zaxpy: w += alpha v, the product with the left term fused.
      for (let k = 0; k < m; k++) {
        const xr = v[2 * k];
        const xi = v[2 * k + 1];
        w[2 * k] += fma(alr, xr, -(ali * xi));
        w[2 * k + 1] += fma(alr, xi, ali * xr);
      }
      zher2(A, n, i + 1, m, v, w);
    } else {
      const o = 2 * (n * (i + 1) + i + 1);
      A[o + 1] = 0;
    }
    A[at] = e[i];
    A[at + 1] = 0;
    d[i] = A[2 * (n * i + i)];
    tau[2 * i] = tr;
    tau[2 * i + 1] = ti;
  }
  d[n - 1] = A[2 * (n * (n - 1) + n - 1)];
  return { d, e, tau };
}

// zhemv (lower, beta = 0) on the m x m block of A at (s, s): y = alpha * A * x.
function zhemv(A, n, s, m, ar, ai, x, y) {
  for (let k = 0; k < 2 * m; k++) y[k] = 0;
  for (let j = 0; j < m; j++) {
    const t1r = ar * x[2 * j] - ai * x[2 * j + 1];
    const t1i = ar * x[2 * j + 1] + ai * x[2 * j];
    const dj = A[2 * (n * (s + j) + s + j)];
    y[2 * j] += t1r * dj;
    y[2 * j + 1] += t1i * dj;
    let t2r = 0;
    let t2i = 0;
    for (let i = j + 1; i < m; i++) {
      const o = 2 * (n * (s + i) + s + j);
      const pr = A[o];
      const pi = A[o + 1];
      y[2 * i] += t1r * pr - t1i * pi;
      y[2 * i + 1] += t1r * pi + t1i * pr;
      t2r += pr * x[2 * i] + pi * x[2 * i + 1];
      t2i += pr * x[2 * i + 1] - pi * x[2 * i];
    }
    y[2 * j] += ar * t2r - ai * t2i;
    y[2 * j + 1] += ar * t2i + ai * t2r;
  }
}

// zdotc(x, y) = sum conj(x) y with four fused accumulators (m <= 3).
function zdotc(x, y, m) {
  let rr = 0;
  let ii = 0;
  let ri = 0;
  let ir = 0;
  for (let k = 0; k < m; k++) {
    const xr = x[2 * k];
    const xi = x[2 * k + 1];
    const yr = y[2 * k];
    const yi = y[2 * k + 1];
    rr = fma(xr, yr, rr);
    ii = fma(xi, yi, ii);
    ri = fma(xr, yi, ri);
    ir = fma(xi, yr, ir);
  }
  return [rr + ii, ri - ir];
}

// zher2 (lower, alpha = -1) on the m x m block of A at (s, s): A -= x w^H + w x^H.
function zher2(A, n, s, m, x, y) {
  for (let j = 0; j < m; j++) {
    const od = 2 * (n * (s + j) + s + j);
    if (x[2 * j] === 0 && x[2 * j + 1] === 0 && y[2 * j] === 0 && y[2 * j + 1] === 0) {
      A[od + 1] = 0;
      continue;
    }
    const t1r = -y[2 * j];
    const t1i = y[2 * j + 1];
    const t2r = -x[2 * j];
    const t2i = x[2 * j + 1];
    for (let i = j; i < m; i++) {
      const xr = x[2 * i];
      const xi = x[2 * i + 1];
      const yr = y[2 * i];
      const yi = y[2 * i + 1];
      const ur = fma(xr, t1r, yr * t2r);
      const ui = fma(xr, t1i, yr * t2i);
      const vr = fma(-xi, t1i, -(yi * t2i));
      const vi = fma(xi, t1r, yi * t2r);
      const o = 2 * (n * (s + i) + s + j);
      if (i === j) {
        A[o] = (A[o] + ur) + vr;
        A[o + 1] = 0;
      } else {
        A[o] += ur + vr;
        A[o + 1] += ui + vi;
      }
    }
  }
}

// zlasr('R', 'V', direct) on columns c0 .. c0 + k of the n x n matrix Z, without fma.
function zlasr(Z, n, forward, c0, cs, sn, k) {
  for (let t = 0; t < k; t++) {
    const j = forward ? t : k - 1 - t;
    const ct = cs[j];
    const st = sn[j];
    if (ct === 1 && st === 0) continue;
    for (let i = 0; i < n; i++) {
      const o1 = 2 * (n * i + c0 + j + 1);
      const o0 = 2 * (n * i + c0 + j);
      const tr = Z[o1];
      const ti = Z[o1 + 1];
      const ar = Z[o0];
      const ai = Z[o0 + 1];
      Z[o1] = ct * tr - st * ar;
      Z[o1 + 1] = ct * ti - st * ai;
      Z[o0] = st * tr + ct * ar;
      Z[o0 + 1] = st * ti + ct * ai;
    }
  }
}

// zsteqr with compz 'I': eigenvalues of the tridiagonal (d, e) into d, vectors into Z.
function zsteqr(dIn, eIn, n, Z) {
  Z.fill(0);
  for (let i = 0; i < n; i++) Z[2 * (n * i + i)] = 1;
  if (n === 1) return;
  // One-based copies, as in the Fortran.
  const D = new Float64Array(n + 1);
  const E = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) D[i + 1] = dIn[i];
  for (let i = 0; i < n - 1; i++) E[i + 1] = eIn[i];
  const eps2 = EPS * EPS;
  const ssfmax = Math.sqrt(1 / SAFMIN) / 3;
  const ssfmin = Math.sqrt(SAFMIN) / eps2;
  const nmaxit = n * 30;
  let jtot = 0;
  let l1 = 1;
  const nm1 = n - 1;
  const cw = new Float64Array(n);
  const sw = new Float64Array(n);
  const tst = (a, b) => fma(eps2 * Math.abs(a), Math.abs(b), SAFMIN);
  for (;;) {
    if (l1 > n) break;
    if (l1 > 1) E[l1 - 1] = 0;
    let m = n;
    if (l1 <= nm1) {
      for (let mm = l1; mm <= nm1; mm++) {
        const t = Math.abs(E[mm]);
        if (t === 0) {
          m = mm;
          break;
        }
        if (t <= Math.sqrt(Math.abs(D[mm])) * Math.sqrt(Math.abs(D[mm + 1])) * EPS) {
          E[mm] = 0;
          m = mm;
          break;
        }
      }
    }
    let l = l1;
    const lsv = l;
    let lend = m;
    const lendsv = lend;
    l1 = m + 1;
    if (lend === l) continue;
    // dlanst('I') on the block.
    let anorm;
    if (lend === l) anorm = Math.abs(D[l]);
    else {
      anorm = Math.abs(D[l]) + Math.abs(E[l]);
      let sum = Math.abs(E[lend - 1]) + Math.abs(D[lend]);
      if (anorm < sum || sum !== sum) anorm = sum;
      for (let i = l + 1; i < lend; i++) {
        sum = Math.abs(D[i]) + Math.abs(E[i]) + Math.abs(E[i - 1]);
        if (anorm < sum || sum !== sum) anorm = sum;
      }
    }
    if (anorm === 0) continue;
    if (anorm > ssfmax || anorm < ssfmin) throw new Error(UNPORTED + ' (zsteqr scaling)');
    if (Math.abs(D[lend]) < Math.abs(D[l])) {
      lend = lsv;
      l = lendsv;
    }
    if (lend > l) {
      // QL iteration.
      for (;;) {
        m = lend;
        if (l !== lend) {
          for (let mm = l; mm < lend; mm++) {
            const t = Math.abs(E[mm]) * Math.abs(E[mm]);
            if (t <= tst(D[mm], D[mm + 1])) {
              m = mm;
              break;
            }
          }
        }
        if (m < lend) E[m] = 0;
        let p = D[l];
        if (m === l) {
          D[l] = p;
          l += 1;
          if (l <= lend) continue;
          break;
        }
        if (m === l + 1) {
          const [rt1, rt2, c, s] = dlaev2(D[l], E[l], D[l + 1]);
          cw[0] = c;
          sw[0] = s;
          zlasr(Z, n, false, l - 1, cw, sw, 1);
          D[l] = rt1;
          D[l + 1] = rt2;
          E[l] = 0;
          l += 2;
          if (l <= lend) continue;
          break;
        }
        if (jtot === nmaxit) break;
        jtot += 1;
        let g = (D[l + 1] - p) / (2 * E[l]);
        let r = dlapy2(g, 1);
        g = D[m] - p + E[l] / (g + sign(r, g));
        let s = 1;
        let c = 1;
        p = 0;
        for (let i = m - 1; i >= l; i--) {
          const f = s * E[i];
          const b = c * E[i];
          [c, s, r] = dlartg(g, f);
          if (i !== m - 1) E[i + 1] = r;
          g = D[i + 1] - p;
          r = fma(D[i] - g, s, (2 * c) * b);
          p = s * r;
          D[i + 1] = g + p;
          g = fma(c, r, -b);
          cw[i - l] = c;
          sw[i - l] = -s;
        }
        zlasr(Z, n, false, l - 1, cw, sw, m - l);
        D[l] = D[l] - p;
        E[l] = g;
      }
    } else {
      // QR iteration.
      for (;;) {
        m = lend;
        if (l !== lend) {
          for (let mm = l; mm > lend; mm--) {
            const t = Math.abs(E[mm - 1]) * Math.abs(E[mm - 1]);
            if (t <= tst(D[mm], D[mm - 1])) {
              m = mm;
              break;
            }
          }
        }
        if (m > lend) E[m - 1] = 0;
        let p = D[l];
        if (m === l) {
          D[l] = p;
          l -= 1;
          if (l >= lend) continue;
          break;
        }
        if (m === l - 1) {
          const [rt1, rt2, c, s] = dlaev2(D[l - 1], E[l - 1], D[l]);
          cw[0] = c;
          sw[0] = s;
          zlasr(Z, n, true, l - 2, cw, sw, 1);
          D[l - 1] = rt1;
          D[l] = rt2;
          E[l - 1] = 0;
          l -= 2;
          if (l >= lend) continue;
          break;
        }
        if (jtot === nmaxit) break;
        jtot += 1;
        let g = (D[l - 1] - p) / (2 * E[l - 1]);
        let r = dlapy2(g, 1);
        g = D[m] - p + E[l - 1] / (g + sign(r, g));
        let s = 1;
        let c = 1;
        p = 0;
        for (let i = m; i <= l - 1; i++) {
          const f = s * E[i];
          const b = c * E[i];
          [c, s, r] = dlartg(g, f);
          if (i !== m) E[i - 1] = r;
          g = D[i] - p;
          r = fma(D[i + 1] - g, s, (2 * c) * b);
          p = s * r;
          D[i] = g + p;
          g = fma(c, r, -b);
          cw[i - m] = c;
          sw[i - m] = s;
        }
        zlasr(Z, n, true, m - 1, cw, sw, l - m);
        D[l] = D[l] - p;
        E[l - 1] = g;
      }
    }
    if (jtot === nmaxit) throw new Error('eigh: zsteqr did not converge');
  }
  // Selection sort of the eigenvalues, swapping eigenvector columns.
  for (let ii = 2; ii <= n; ii++) {
    const i = ii - 1;
    let k = i;
    let p = D[i];
    for (let j = ii; j <= n; j++) {
      if (D[j] < p) {
        k = j;
        p = D[j];
      }
    }
    if (k !== i) {
      D[k] = D[i];
      D[i] = p;
      for (let r = 0; r < n; r++) {
        const a = 2 * (n * r + i - 1);
        const b = 2 * (n * r + k - 1);
        const x0 = Z[a];
        const x1 = Z[a + 1];
        Z[a] = Z[b];
        Z[a + 1] = Z[b + 1];
        Z[b] = x0;
        Z[b + 1] = x1;
      }
    }
  }
  for (let i = 0; i < n; i++) dIn[i] = D[i + 1];
}

// zunmtr('L', 'L', 'N'): C = Q C with Q = H(1) ... H(n-1) from zhetd2, applied as zunm2r
// does, H(n-1) first. Each reflector goes through zlarf: zgemv('C') then zgerc.
function zunmtr(A, n, tau, C) {
  const work = new Float64Array(2 * n);
  const v = new Float64Array(2 * n);
  for (let i = n - 1; i >= 1; i--) {
    const tr = tau[2 * (i - 1)];
    const ti = tau[2 * (i - 1) + 1];
    // The reflector acts on rows i .. n - 1 of C (zero based); v = (1, A(i+1.., i-1)).
    let lastv = n - i;
    v[0] = 1;
    v[1] = 0;
    for (let k = 1; k < lastv; k++) {
      const o = 2 * (n * (i + k) + i - 1);
      v[2 * k] = A[o];
      v[2 * k + 1] = A[o + 1];
    }
    if (tr === 0 && ti === 0) continue;
    while (lastv > 0 && v[2 * (lastv - 1)] === 0 && v[2 * (lastv - 1) + 1] === 0) lastv--;
    if (lastv === 0) continue;
    // ilazlc: the last column with a nonzero entry in rows i .. i + lastv - 1.
    const nz = (r, c) => C[2 * (n * r + c)] !== 0 || C[2 * (n * r + c) + 1] !== 0;
    let lastc = n;
    if (!(nz(i, n - 1) || nz(i + lastv - 1, n - 1))) {
      lastc = 0;
      for (let c = n; c >= 1 && lastc === 0; c--) {
        for (let r = i; r < i + lastv; r++) {
          if (nz(r, c - 1)) {
            lastc = c;
            break;
          }
        }
      }
    }
    // zgemv('C'): work_j = sum_r conj(C(r, j)) v_r.
    if (lastv > 2) throw new Error(UNPORTED + ' (zgemv)');
    for (let j = 0; j < lastc; j++) {
      const o0 = 2 * (n * i + j);
      const a0r = C[o0];
      const a0i = C[o0 + 1];
      if (lastv === 1) {
        work[2 * j] = a0r * v[0] + a0i * v[1];
        work[2 * j + 1] = a0r * v[1] - a0i * v[0];
      } else {
        const o1 = 2 * (n * (i + 1) + j);
        const a1r = C[o1];
        const a1i = C[o1 + 1];
        work[2 * j] = (a0r * v[0] + a1r * v[2]) + (a0i * v[1] + a1i * v[3]);
        work[2 * j + 1] = (a0r * v[1] + a1r * v[3]) + (-a0i * v[0] + -a1i * v[2]);
      }
    }
    // zgerc: C += (-tau) v work^H.
    const ar = -tr;
    const ai = -ti;
    for (let j = 0; j < lastc; j++) {
      const yr = work[2 * j];
      const yi = work[2 * j + 1];
      if (yr === 0 && yi === 0) continue;
      const pr = fma(ar, yr, ai * yi);
      const pi = fma(ai, yr, -(ar * yi));
      for (let k = 0; k < lastv; k++) {
        const o = 2 * (n * (i + k) + j);
        const xr = v[2 * k];
        const xi = v[2 * k + 1];
        C[o] = fma(-xi, pi, fma(xr, pr, C[o]));
        C[o + 1] = fma(xr, pi, fma(xi, pr, C[o + 1]));
      }
    }
  }
}

// zlanhe('M') of the lower triangle, used only to decide whether zheevd would rescale.
function needsScaling(A, n) {
  let anrm = 0;
  for (let j = 0; j < n; j++) {
    anrm = Math.max(anrm, Math.abs(A[2 * (n * j + j)]));
    for (let i = j + 1; i < n; i++) anrm = Math.max(anrm, Math.hypot(A[2 * (n * i + j)], A[2 * (n * i + j) + 1]));
  }
  const rmin = Math.sqrt(SAFMIN / EPS);
  const rmax = Math.sqrt(1 / (SAFMIN / EPS));
  return (anrm > 0 && anrm < rmin) || anrm > rmax;
}

// eigh of the n x n Hermitian matrix at M[mo ..] (only the lower triangle is read).
// Eigenvalues (ascending) go to w[wo ..], eigenvectors as columns to V[vo ..] (n x n,
// row-major, interleaved). `work` is a scratch Float64Array of at least 2 * n * n.
export function eighInto(M, mo, n, w, wo, V, vo, work = new Float64Array(2 * n * n)) {
  const A = work;
  for (let k = 0; k < 2 * n * n; k++) A[k] = M[mo + k];
  if (n === 1) {
    w[wo] = A[0];
    V[vo] = 1;
    V[vo + 1] = 0;
    return;
  }
  if (needsScaling(A, n)) throw new Error(UNPORTED + ' (zheevd scaling)');
  const { d, e, tau } = zhetd2(A, n);
  const Z = new Float64Array(2 * n * n);
  zsteqr(d, e, n, Z);
  zunmtr(A, n, tau, Z);
  for (let i = 0; i < n; i++) w[wo + i] = d[i];
  for (let k = 0; k < 2 * n * n; k++) V[vo + k] = Z[k];
}
