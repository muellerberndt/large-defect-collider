//! Complex linear algebra for a source-compiled two-level work code and an
//! untouched reference. No projector, repair law, clock rate or branch weight
//! is built into this module: callers provide the compiled operator.
//!
//! Basis order is `(pair, reference)`. The matrix is interleaved real/imaginary
//! `f64`, row major. Applying `A tensor I` takes O(r^2), not a dense O(r^3)
//! multiplication on an unnecessarily expanded bay. The exact intertwining
//! certificate is checked by the JavaScript compiler before this path is used.

pub const MAX_REFERENCE_DIM: usize = 256;
pub const MAX_SEQUENCE: usize = 65_536;
pub const INVALID: i32 = -2;
pub const NOT_READY: i32 = -3;
pub const NONFINITE: i32 = -4;
pub const ALLOCATION: i32 = -5;

#[derive(Clone, Copy, Debug, Default)]
struct Complex {
    re: f64,
    im: f64,
}

impl Complex {
    #[inline]
    fn from(values: &[f64], index: usize) -> Self {
        Self {
            re: values[2 * index],
            im: values[2 * index + 1],
        }
    }

    #[inline]
    fn mul(self, rhs: Self) -> Self {
        Self {
            re: self.re * rhs.re - self.im * rhs.im,
            im: self.re * rhs.im + self.im * rhs.re,
        }
    }

    #[inline]
    fn conj(self) -> Self {
        Self {
            re: self.re,
            im: -self.im,
        }
    }
}

pub fn buffer_len(reference: usize) -> Result<usize, i32> {
    if reference == 0 || reference > MAX_REFERENCE_DIM {
        return Err(INVALID);
    }
    Ok(8 * reference * reference)
}

/// Apply `(A tensor I_r) rho (A^dagger tensor I_r)`. No normalization, clamp,
/// dephasing or reference trace occurs. Hermiticity/positivity and support are
/// preparation contracts of the public runtime; matrix units are also useful
/// inputs for independent acceptance checks.
pub fn apply_into(
    operator: &[f64; 8],
    input: &[f64],
    output: &mut [f64],
    reference: usize,
) -> Result<(), i32> {
    let len = buffer_len(reference)?;
    if input.len() != len || output.len() != len {
        return Err(INVALID);
    }
    if !operator.iter().chain(input.iter()).all(|v| v.is_finite()) {
        return Err(NONFINITE);
    }
    output.fill(0.0);
    let n = 2 * reference;
    for a in 0..2 {
        for b in 0..2 {
            for c in 0..2 {
                for d in 0..2 {
                    let coefficient = Complex::from(operator, 2 * a + c)
                        .mul(Complex::from(operator, 2 * b + d).conj());
                    if coefficient.re == 0.0 && coefficient.im == 0.0 {
                        continue;
                    }
                    for u in 0..reference {
                        let target = 2 * ((a * reference + u) * n + b * reference);
                        let source = 2 * ((c * reference + u) * n + d * reference);
                        for v in 0..reference {
                            let x = Complex::from(input, source / 2 + v);
                            let y = coefficient.mul(x);
                            output[target + 2 * v] += y.re;
                            output[target + 2 * v + 1] += y.im;
                        }
                    }
                }
            }
        }
    }
    if !output.iter().all(|v| v.is_finite()) {
        return Err(NONFINITE);
    }
    Ok(())
}

/// Compose a finite coherent command segment in execution order. The final
/// operator is A_last ... A_first. This does not supply intermediate work or
/// measurement records; a caller needing those readings must retain them.
pub fn compose_sequence(operators: &[f64]) -> Result<[f64; 8], i32> {
    if operators.is_empty() || operators.len() % 8 != 0 || operators.len() / 8 > MAX_SEQUENCE {
        return Err(INVALID);
    }
    if !operators.iter().all(|v| v.is_finite()) {
        return Err(NONFINITE);
    }
    let mut product = [1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0];
    for operator in operators.chunks_exact(8) {
        let mut next = [0.0; 8];
        for a in 0..2 {
            for b in 0..2 {
                for c in 0..2 {
                    let z =
                        Complex::from(operator, 2 * a + c).mul(Complex::from(&product, 2 * c + b));
                    next[2 * (2 * a + b)] += z.re;
                    next[2 * (2 * a + b) + 1] += z.im;
                }
            }
        }
        product = next;
    }
    if !product.iter().all(|v| v.is_finite()) {
        return Err(NONFINITE);
    }
    Ok(product)
}

fn zeros(len: usize) -> Result<Vec<f64>, i32> {
    let mut values = Vec::new();
    values.try_reserve_exact(len).map_err(|_| ALLOCATION)?;
    values.resize(len, 0.0);
    Ok(values)
}

/// Private scratch for the C ABI. Public JavaScript copies its immutable input
/// into `input`; `output` is published only after the full operation succeeds.
pub struct Workspace {
    pub reference: usize,
    pub operator: [f64; 8],
    pub input: Vec<f64>,
    pub output: Vec<f64>,
    scratch: Vec<f64>,
    pub sequence: Vec<f64>,
}

impl Workspace {
    pub fn new(reference: usize) -> Result<Self, i32> {
        let len = buffer_len(reference)?;
        Ok(Self {
            reference,
            operator: [0.0; 8],
            input: zeros(len)?,
            output: zeros(len)?,
            scratch: zeros(len)?,
            sequence: Vec::new(),
        })
    }

    pub fn reserve_sequence(&mut self, count: usize) -> Result<(), i32> {
        if count == 0 || count > MAX_SEQUENCE {
            return Err(INVALID);
        }
        // Allocate before replacing the prior command segment.
        self.sequence = zeros(8 * count)?;
        Ok(())
    }

    pub fn apply(&mut self) -> Result<(), i32> {
        apply_into(
            &self.operator,
            &self.input,
            &mut self.scratch,
            self.reference,
        )?;
        self.output.copy_from_slice(&self.scratch);
        Ok(())
    }

    pub fn apply_sequence(&mut self) -> Result<(), i32> {
        let operator = compose_sequence(&self.sequence)?;
        apply_into(&operator, &self.input, &mut self.scratch, self.reference)?;
        self.output.copy_from_slice(&self.scratch);
        Ok(())
    }

    pub fn trace(&self) -> f64 {
        let n = 2 * self.reference;
        (0..n).map(|i| self.output[2 * (i * n + i)]).sum()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn density(reference: usize) -> Vec<f64> {
        let n = 2 * reference;
        let vector: Vec<_> = (0..n)
            .map(|i| Complex {
                re: (i as f64 + 0.3).sin(),
                im: (2.0 * i as f64 - 0.7).cos(),
            })
            .collect();
        let norm: f64 = vector.iter().map(|x| x.re * x.re + x.im * x.im).sum();
        let mut rho = vec![0.0; 2 * n * n];
        for i in 0..n {
            for j in 0..n {
                let x = vector[i].mul(vector[j].conj());
                rho[2 * (i * n + j)] = x.re / norm;
                rho[2 * (i * n + j) + 1] = x.im / norm;
            }
        }
        rho
    }

    // Independent dense Kronecker matrix multiplication. It deliberately does
    // not share the reference-block algorithm under test.
    fn dense(operator: &[f64; 8], input: &[f64], reference: usize) -> Vec<f64> {
        let n = 2 * reference;
        let mut a = vec![Complex::default(); n * n];
        for i in 0..n {
            for j in 0..n {
                if i % reference == j % reference {
                    a[i * n + j] = Complex::from(operator, (i / reference) * 2 + j / reference);
                }
            }
        }
        let mut left = vec![Complex::default(); n * n];
        for i in 0..n {
            for j in 0..n {
                for k in 0..n {
                    let z = a[i * n + k].mul(Complex::from(input, k * n + j));
                    left[i * n + j].re += z.re;
                    left[i * n + j].im += z.im;
                }
            }
        }
        let mut out = vec![0.0; 2 * n * n];
        for i in 0..n {
            for j in 0..n {
                for k in 0..n {
                    let z = left[i * n + k].mul(a[j * n + k].conj());
                    out[2 * (i * n + j)] += z.re;
                    out[2 * (i * n + j) + 1] += z.im;
                }
            }
        }
        out
    }

    fn close(actual: &[f64], expected: &[f64]) {
        assert_eq!(actual.len(), expected.len());
        for (a, b) in actual.iter().zip(expected) {
            assert!((a - b).abs() < 2e-12, "{a} differs from {b}");
        }
    }

    #[test]
    fn complex_reference_action_agrees_with_dense_multiplication() {
        let operator = [0.5, 0.2, -0.1, 0.3, 0.6, -0.4, 0.2, 0.1];
        for r in 1..=4 {
            let rho = density(r);
            let original = rho.clone();
            let mut out = vec![0.0; rho.len()];
            apply_into(&operator, &rho, &mut out, r).unwrap();
            close(&out, &dense(&operator, &rho, r));
            assert_eq!(rho, original);
        }
    }

    #[test]
    fn identity_preserves_every_reference_coherence_and_absolute_weight() {
        let identity = [1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0];
        let rho: Vec<_> = density(3).into_iter().map(|x| x / 7.0).collect();
        let mut out = vec![0.0; rho.len()];
        apply_into(&identity, &rho, &mut out, 3).unwrap();
        close(&out, &rho);
    }

    #[test]
    fn complete_pair_read_retains_bell_correlations_and_branch_weights() {
        let mut rho = vec![0.0; 32];
        for (i, j) in [(0, 0), (0, 3), (3, 0), (3, 3)] {
            rho[2 * (4 * i + j)] = 0.5;
        }
        let hit = [1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0];
        let miss = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0];
        let mut workspace = Workspace::new(2).unwrap();
        workspace.input.copy_from_slice(&rho);
        workspace.operator = hit;
        workspace.apply().unwrap();
        assert_eq!(workspace.trace(), 0.5);
        let first = workspace.output.clone();
        workspace.operator = miss;
        workspace.apply().unwrap();
        assert_eq!(workspace.trace(), 0.5);
        assert_eq!(first[0], 0.5);
        assert_eq!(workspace.output[30], 0.5);
        assert_eq!(first.iter().sum::<f64>(), 0.5);
        assert_eq!(workspace.output.iter().sum::<f64>(), 0.5);
    }

    #[test]
    fn command_order_and_long_complex_segments_match_dense_action() {
        let swap = [0.0, 0.0, 1.0, 0.0, 1.0, 0.0, 0.0, 0.0];
        let phase = [0.3_f64.cos(), -0.3_f64.sin(), 0.0, 0.0, 0.0, 0.0, 1.0, 0.0];
        let rho = density(2);
        let mut sequence = Vec::new();
        let mut reference = rho.clone();
        for _ in 0..512 {
            sequence.extend_from_slice(&phase);
            sequence.extend_from_slice(&swap);
            reference = dense(&swap, &dense(&phase, &reference, 2), 2);
        }
        let product = compose_sequence(&sequence).unwrap();
        close(&dense(&product, &rho, 2), &reference);
        let ordered = compose_sequence(&[phase.as_slice(), swap.as_slice()].concat()).unwrap();
        close(
            &dense(&ordered, &rho, 2),
            &dense(&swap, &dense(&phase, &rho, 2), 2),
        );
    }

    #[test]
    fn invalid_or_overflowing_commands_do_not_publish_partial_results() {
        assert!(Workspace::new(0).is_err());
        assert!(Workspace::new(MAX_REFERENCE_DIM + 1).is_err());
        let mut w = Workspace::new(1).unwrap();
        w.operator = [1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0];
        w.input.copy_from_slice(&density(1));
        w.apply().unwrap();
        let previous = w.output.clone();
        w.input[0] = f64::NAN;
        assert_eq!(w.apply(), Err(NONFINITE));
        assert_eq!(w.output, previous);
        w.input[0] = 1.0;
        w.operator[0] = f64::MAX;
        assert_eq!(w.apply(), Err(NONFINITE));
        assert_eq!(w.output, previous);
        assert_eq!(w.reserve_sequence(MAX_SEQUENCE + 1), Err(INVALID));
        w.reserve_sequence(1).unwrap();
        w.sequence[0] = f64::INFINITY;
        assert_eq!(w.apply_sequence(), Err(NONFINITE));
        assert_eq!(w.output, previous);
    }
}
