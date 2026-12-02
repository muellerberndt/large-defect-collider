//! Four-stock calculation for a local antisymmetric exchange pointer at an
//! ordinary two-single meeting. Bit order is remote A, facing A, facing B, remote B.
type Density = [[f64; 16]; 16];
const SINGLET: [f64; 4] = [0.0, 0.7071067811865475, -0.7071067811865475, 0.0];
const MODES: usize = 10;

fn swap(i: usize) -> usize {
    if ((i >> 2) ^ (i >> 1)) & 1 != 0 {
        i ^ 6
    } else {
        i
    }
}
fn face(i: usize) -> usize {
    (i >> 1) & 3
}
fn rem(i: usize) -> usize {
    ((i >> 2) & 2) | (i & 1)
}
fn state_index(r: usize, f: usize) -> usize {
    ((r & 2) << 2) | (f << 1) | (r & 1)
}

fn source(mode: usize) -> Density {
    let mut rho = [[0.0; 16]; 16];
    for i in 0..16 {
        for j in 0..16 {
            rho[i][j] = match mode {
                7 => {
                    if i == j {
                        1.0 / 16.0
                    } else {
                        0.0
                    }
                }
                8 => {
                    if rem(i) == rem(j) {
                        SINGLET[face(i)] * SINGLET[face(j)] / 4.0
                    } else {
                        0.0
                    }
                }
                9 => {
                    if i == j && face(i) == 0 {
                        0.25
                    } else {
                        0.0
                    }
                }
                _ => SINGLET[i >> 2] * SINGLET[i & 3] * SINGLET[j >> 2] * SINGLET[j & 3],
            };
            if mode == 3 && face(i) != face(j) {
                rho[i][j] = 0.0;
            }
        }
    }
    rho
}
fn branches(mode: usize) -> usize {
    match mode {
        1 | 2 => 1,
        4 => 8,
        5 => 4,
        0 | 3 | 6 | 7 | 8 | 9 => 2,
        _ => 0,
    }
}
fn pointer(mode: usize, b: usize) -> i32 {
    match mode {
        1 | 2 => -1,
        4 => (b % 2) as i32,
        5 => (b / 2) as i32,
        _ => b as i32,
    }
}
fn density(mode: usize, b: usize) -> Option<Density> {
    if mode >= MODES || b >= branches(mode) {
        return None;
    }
    let mut input = source(mode);
    if mode == 1 {
        return Some(input);
    }
    if mode == 4 {
        let sharp = b / 2;
        for i in 0..16 {
            for j in 0..16 {
                if face(i) != sharp || face(j) != sharp {
                    input[i][j] = 0.0;
                }
            }
        }
    }
    let mut out = [[0.0; 16]; 16];
    let sign = if pointer(mode, b) == 1 { -1.0 } else { 1.0 };
    for i in 0..16 {
        for j in 0..16 {
            let si = swap(i);
            let sj = swap(j);
            out[i][j] = match mode {
                // Unread projective exchange still dephases the two exchange eigenspaces.
                2 => (input[i][j] + input[si][sj]) * 0.5,
                // Orthogonal durable direct/swap marks remove the interference term.
                5 => {
                    if b % 2 == 0 {
                        input[i][j] * 0.25
                    } else {
                        input[si][sj] * 0.25
                    }
                }
                _ => {
                    (input[i][j] + sign * input[si][j] + sign * input[i][sj] + input[si][sj]) * 0.25
                }
            };
        }
    }
    Some(out)
}
#[no_mangle]
pub extern "C" fn swap_branches(mode: u32) -> u32 {
    branches(mode as usize) as u32
}
#[no_mangle]
pub extern "C" fn swap_pointer(mode: u32, branch: u32) -> i32 {
    if branch as usize >= branches(mode as usize) {
        -2
    } else {
        pointer(mode as usize, branch as usize)
    }
}
#[no_mangle]
pub extern "C" fn swap_full(mode: u32, branch: u32, row: u32, col: u32) -> f64 {
    density(mode as usize, branch as usize)
        .and_then(|r| {
            r.get(row as usize)
                .and_then(|v| v.get(col as usize))
                .copied()
        })
        .unwrap_or(f64::NAN)
}
fn remote(rho: &Density, row: usize, col: usize) -> f64 {
    (0..4)
        .map(|f| rho[state_index(row, f)][state_index(col, f)])
        .sum()
}
#[no_mangle]
pub extern "C" fn swap_remote(mode: u32, branch: u32, row: u32, col: u32) -> f64 {
    if row >= 4 || col >= 4 {
        return f64::NAN;
    }
    density(mode as usize, branch as usize)
        .map(|r| remote(&r, row as usize, col as usize))
        .unwrap_or(f64::NAN)
}
#[no_mangle]
pub extern "C" fn swap_frequency(mode: u32, branch: u32) -> f64 {
    density(mode as usize, branch as usize)
        .map(|r| (0..16).map(|i| r[i][i]).sum())
        .unwrap_or(f64::NAN)
}
// Matrix element of (I + o n∙σ)/2 in the signed weak basis.
fn effect(axis: [f64; 3], o: f64, row: usize, col: usize) -> (f64, f64) {
    if row == col {
        return (
            (1.0 + if row == 0 { o * axis[2] } else { -o * axis[2] }) * 0.5,
            0.0,
        );
    }
    (
        o * axis[0] * 0.5,
        if row == 0 {
            -o * axis[1] * 0.5
        } else {
            o * axis[1] * 0.5
        },
    )
}
#[no_mangle]
pub extern "C" fn swap_outcome(
    mode: u32,
    branch: u32,
    lo: i32,
    ro: i32,
    ax: f64,
    ay: f64,
    az: f64,
    bx: f64,
    by: f64,
    bz: f64,
) -> f64 {
    let a = [ax, ay, az];
    let b = [bx, by, bz];
    if lo.abs() != 1
        || ro.abs() != 1
        || [a, b].iter().any(|n| {
            let size = n.iter().map(|v| v * v).sum::<f64>();
            !size.is_finite() || (size - 1.0).abs() > 2e-9
        })
    {
        return f64::NAN;
    }
    let Some(r) = density(mode as usize, branch as usize) else {
        return f64::NAN;
    };
    let mut value = 0.0;
    for i in 0..4 {
        for j in 0..4 {
            let (x, y) = effect(a, lo as f64, j >> 1, i >> 1);
            let (u, v) = effect(b, ro as f64, j & 1, i & 1);
            value += remote(&r, i, j) * (x * u - y * v);
        }
    }
    value
}

#[cfg(test)]
mod tests {
    use super::*;
    fn near(x: f64, y: f64) {
        assert!((x - y).abs() < 1e-13);
    }
    #[test]
    fn all_receipts_preserve_remote_unconditional_words() {
        for mode in 0..MODES {
            let mut total = 0.0;
            for b in 0..branches(mode) {
                total += swap_frequency(mode as u32, b as u32);
            }
            near(total, 1.0);
            for i in 0..4 {
                for j in 0..4 {
                    let sum = (0..branches(mode))
                        .map(|b| swap_remote(mode as u32, b as u32, i, j))
                        .sum();
                    near(sum, if i == j { 0.25 } else { 0.0 });
                }
            }
        }
        near(swap_frequency(0, 1), 0.25);
        near(swap_frequency(8, 1), 1.0);
        near(swap_frequency(9, 1), 0.0);
    }
    #[test]
    fn marked_or_dephased_controls_have_different_x_sectors() {
        let x = |m, b, a, c| swap_outcome(m, b, a, c, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0);
        near(x(0, 1, 1, 1), 0.0);
        near(x(0, 1, 1, -1), 0.125);
        near(x(3, 1, 1, 1), 1.0 / 16.0);
        near(x(5, 2, 1, 1) + x(5, 3, 1, 1), 0.125);
    }
}

/// Joint probability of the initial pointer branch and the fresh terminal
/// antisymmetric (one) or symmetric (zero) energy measurement. The two final
/// physical mouths can receive any named original stock or an independent spare.
#[no_mangle]
pub extern "C" fn swap_return_joint(
    mode: u32,
    branch: u32,
    first: u32,
    second: u32,
    high: u32,
) -> f64 {
    if first >= 6
        || second >= 6
        || first == second
        || high > 1
        || mode as usize >= MODES
        || branch as usize >= branches(mode as usize)
    {
        return f64::NAN;
    }
    let Some(density) = density(mode as usize, branch as usize) else {
        return f64::NAN;
    };
    let a = 1 << (5 - first);
    let b = 1 << (5 - second);
    let mut trace = 0.0;
    let mut exchange = 0.0;
    for i in 0..64 {
        let j = if (i & a != 0) == (i & b != 0) {
            i
        } else {
            i ^ (a | b)
        };
        trace += density[i >> 2][i >> 2] / 4.0;
        if i & 3 == j & 3 {
            exchange += density[i >> 2][j >> 2] / 4.0;
        }
    }
    (trace + if high == 0 { exchange } else { -exchange }) / 2.0
}

/// Independently contract outgoing stock energy and load occupation after a
/// pulse joining |singlet,blank> and |triplet-zero,paid>. Sector zero is the
/// singlet, sectors one through three span the full symmetric stock subspace.
/// The outcome index is twice final stock energy plus load occupation.
#[no_mangle]
pub extern "C" fn swap_weight_law(sector: u32, coupling: u32, outcome: u32) -> f64 {
    if sector > 3 || coupling > 2 || outcome > 3 {
        return f64::NAN;
    }
    let h = std::f64::consts::FRAC_1_SQRT_2;
    let (cosine, sine) = match coupling {
        0 => (0.0, 1.0),
        1 => (h, h),
        _ => (1.0, 0.0),
    };
    let mut v = [0.0; 8];
    match sector {
        0 => {
            v[2] = h;
            v[4] = -h;
        }
        1 => {
            v[2] = h;
            v[4] = h;
        }
        2 => v[0] = 1.0,
        _ => v[6] = 1.0,
    }
    let upper = h * (v[2] - v[4]);
    let lower = h * (v[3] + v[5]);
    let upper_shift = (cosine - 1.0) * upper - sine * lower;
    let lower_shift = sine * upper + (cosine - 1.0) * lower;
    v[2] += h * upper_shift;
    v[4] -= h * upper_shift;
    v[3] += h * lower_shift;
    v[5] += h * lower_shift;
    let load = (outcome & 1) as usize;
    let high = (h * (v[2 + load] - v[4 + load])).powi(2);
    let total = (0..4).map(|stock| v[2 * stock + load].powi(2)).sum::<f64>();
    if outcome < 2 {
        total - high
    } else {
        high
    }
}

#[cfg(test)]
mod work_tests {
    use super::*;
    #[test]
    fn returned_originals_and_real_missed_ports() {
        let near = |a: f64, b: f64| assert!((a - b).abs() < 1e-12);
        near(swap_return_joint(0, 1, 0, 3, 1), 0.25);
        near(swap_return_joint(0, 0, 0, 3, 1), 0.0);
        near(swap_return_joint(0, 1, 4, 3, 1), 1.0 / 16.0);
        near(swap_return_joint(0, 1, 1, 2, 1), 0.25);
        for sector in 0..4 {
            for coupling in 0..3 {
                let law = (0..4)
                    .map(|k| swap_weight_law(sector, coupling, k))
                    .collect::<Vec<_>>();
                near(law.iter().sum(), 1.0);
                near(law[3], 0.0);
                near(law[1] + law[2], if sector == 0 { 1.0 } else { 0.0 });
            }
        }
        near(swap_weight_law(0, 0, 1), 1.0);
        near(swap_weight_law(0, 1, 1), 0.5);
        near(swap_weight_law(0, 2, 1), 0.0);
    }
}
