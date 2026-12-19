// The complex matrix products of the law, in the operation order of the Apple Accelerate
// BLAS that NumPy 2.3.5 calls on macOS arm64 (cblas_zgemm and cblas_zgemv).
//
// np.matmul on a stack of small matrices calls zgemm once per matrix, a matrix times a
// column calls zgemv, and Accelerate picks its kernel by shape. Every entry of a complex
// product is assembled from four real dot products, rr = sum ar*br, ii = sum ai*bi,
// ri = sum ar*bi and ir = sum ai*br, as re = rr - ii and im = ri + ir. The kernels differ
// only in how each real dot product of length k is accumulated (p_q = x_q * y_q rounded,
// f_q(acc) = fma(x_q, y_q, acc)):
//
//   SEQ   f_{k-1}(... f_1(p_0))                                    k = 2, 3, 5
//   BLOCK f_4(f_2(p_0) + f_3(p_1))                                 two accumulators, k = 5
//   ROWNN f_4(f_2(p_0)) + f_3(p_1)                                 single trailing row
//   ROWNT f_2(p_0) + (f_3(p_1) + p_4)                              single trailing row
//   ROW3  (p_0 + p_1) + p_2                                        single trailing row
//   GEMV  f_3(f_2(f_1(p_0))) + p_4                                 zgemv, transposed call
//
// Which kernel computes which entry was read off NumPy's results for every shape the law
// uses (tools/unison-fixtures.py writes the cases, tools/verify-unison.mjs checks them):
//
//   5 x 5 times 5 x 5        rows 0-3: BLOCK in columns 0-3, SEQ in column 4; row 4: ROWNN
//   5 x 5 times (5 x 5)^T    as above with ROWNT in row 4
//   3 x 3 times (3 x 3)^T    rows 0-1: SEQ; row 2: ROW3
//   2 x 2 times (2 x 2)^T    SEQ
//   m x 5 times (5 x 5)^T    m = 1: GEMV; 2 <= m < 256: pairs of rows as the 5 x 5 case and
//                            ROWNT on an unpaired last row; m >= 256: SEQ everywhere
//   5 x 5 times a column     GEMV (NumPy calls zgemv on the row-major matrix as transposed)
//   (5 x 5)^T times a column ROWNN order (zgemv without transpose on the conjugated copy)
//
// Matrices are Float64Arrays of interleaved (re, im) in row-major order; `a`, `b` and `c`
// are offsets in doubles. A transposed operand is passed as the stored matrix whose
// transpose enters the product (NumPy's conj().swapaxes() is a conjugated copy viewed
// transposed; callers conjugate first). No dependencies; runs in browsers and Node.

import { fma } from './float.js';

// Real dot products of length 5 in the four orders. x and y are read with strides sx, sy
// (in doubles) starting at offsets ox, oy.
function seq5(x, ox, sx, y, oy, sy) {
  let acc = x[ox] * y[oy];
  acc = fma(x[ox + sx], y[oy + sy], acc);
  acc = fma(x[ox + 2 * sx], y[oy + 2 * sy], acc);
  acc = fma(x[ox + 3 * sx], y[oy + 3 * sy], acc);
  return fma(x[ox + 4 * sx], y[oy + 4 * sy], acc);
}
function block5(x, ox, sx, y, oy, sy) {
  const even = fma(x[ox + 2 * sx], y[oy + 2 * sy], x[ox] * y[oy]);
  const odd = fma(x[ox + 3 * sx], y[oy + 3 * sy], x[ox + sx] * y[oy + sy]);
  return fma(x[ox + 4 * sx], y[oy + 4 * sy], even + odd);
}
function rowNN5(x, ox, sx, y, oy, sy) {
  const even = fma(x[ox + 4 * sx], y[oy + 4 * sy], fma(x[ox + 2 * sx], y[oy + 2 * sy], x[ox] * y[oy]));
  const odd = fma(x[ox + 3 * sx], y[oy + 3 * sy], x[ox + sx] * y[oy + sy]);
  return even + odd;
}
function rowNT5(x, ox, sx, y, oy, sy) {
  const even = fma(x[ox + 2 * sx], y[oy + 2 * sy], x[ox] * y[oy]);
  const odd = fma(x[ox + 3 * sx], y[oy + 3 * sy], x[ox + sx] * y[oy + sy]);
  return even + (odd + x[ox + 4 * sx] * y[oy + 4 * sy]);
}
function gemv5(x, ox, sx, y, oy, sy) {
  const acc = fma(x[ox + 3 * sx], y[oy + 3 * sy], fma(x[ox + 2 * sx], y[oy + 2 * sy], fma(x[ox + sx], y[oy + sy], x[ox] * y[oy])));
  return acc + x[ox + 4 * sx] * y[oy + 4 * sy];
}
function seq3(x, ox, sx, y, oy, sy) {
  return fma(x[ox + 2 * sx], y[oy + 2 * sy], fma(x[ox + sx], y[oy + sy], x[ox] * y[oy]));
}
function row3(x, ox, sx, y, oy, sy) {
  return (x[ox] * y[oy] + x[ox + sx] * y[oy + sy]) + x[ox + 2 * sx] * y[oy + 2 * sy];
}
function seq2(x, ox, sx, y, oy, sy) {
  return fma(x[ox + sx], y[oy + sy], x[ox] * y[oy]);
}

// One complex entry: row of A at (A, ao) with stride sa, column of B at (B, bo) with
// stride sb, both strides in complex elements.
function entry(dot, A, ao, sa, B, bo, sb, C, co) {
  const s1 = 2 * sa;
  const s2 = 2 * sb;
  const rr = dot(A, ao, s1, B, bo, s2);
  const ii = dot(A, ao + 1, s1, B, bo + 1, s2);
  const ri = dot(A, ao, s1, B, bo + 1, s2);
  const ir = dot(A, ao + 1, s1, B, bo, s2);
  C[co] = rr - ii;
  C[co + 1] = ri + ir;
}

// C = A B for 5 x 5 matrices.
export function gemm5(A, a, B, b, C, c) {
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 5; j++) {
      const dot = i === 4 ? rowNN5 : j === 4 ? seq5 : block5;
      entry(dot, A, a + 10 * i, 1, B, b + 2 * j, 5, C, c + 10 * i + 2 * j);
    }
  }
}

// C = A B^T for 5 x 5 matrices (B is the stored matrix).
export function gemm5T(A, a, B, b, C, c) {
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 5; j++) {
      const dot = i === 4 ? rowNT5 : j === 4 ? seq5 : block5;
      entry(dot, A, a + 10 * i, 1, B, b + 10 * j, 1, C, c + 10 * i + 2 * j);
    }
  }
}

// C = A B^T for 3 x 3 matrices.
export function gemm3T(A, a, B, b, C, c) {
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) entry(i === 2 ? row3 : seq3, A, a + 6 * i, 1, B, b + 6 * j, 1, C, c + 6 * i + 2 * j);
  }
}

// C = A B^T for 2 x 2 matrices.
export function gemm2T(A, a, B, b, C, c) {
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) entry(seq2, A, a + 4 * i, 1, B, b + 4 * j, 1, C, c + 4 * i + 2 * j);
  }
}

// C = W S^T for W with m rows of five (rows listed in `rows`, offsets in doubles) and a
// 5 x 5 matrix S. The rows of C go to the offsets in `out`.
export function gemmRows5T(W, rows, S, s, C, out) {
  const m = rows.length;
  for (let r = 0; r < m; r++) {
    for (let j = 0; j < 5; j++) {
      let dot;
      if (m === 1) dot = gemv5;
      else if (m >= 256) dot = seq5;
      else if (m % 2 === 1 && r === m - 1) dot = rowNT5;
      else dot = j === 4 ? seq5 : block5;
      entry(dot, W, rows[r], 1, S, s + 10 * j, 1, C, out[r] + 2 * j);
    }
  }
}

// y = A x for a 5 x 5 matrix and a column of five.
export function gemv5N(A, a, x, xo, y, yo) {
  for (let i = 0; i < 5; i++) entry(gemv5, A, a + 10 * i, 1, x, xo, 1, y, yo + 2 * i);
}

// y = B^T x for a stored 5 x 5 matrix B and a column of five.
export function gemv5T(B, b, x, xo, y, yo) {
  for (let i = 0; i < 5; i++) entry(rowNN5, B, b + 2 * i, 5, x, xo, 1, y, yo + 2 * i);
}
