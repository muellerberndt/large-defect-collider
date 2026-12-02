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
