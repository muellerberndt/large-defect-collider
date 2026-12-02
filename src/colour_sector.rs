//! Three occupied colour stocks in either the alternating or symmetric internal flavour word.
//! Indices in each positional word are strictly ordered. All background stocks are weak-upper.
use std::cell::RefCell;
use std::f64::consts::PI;
#[derive(Clone, Copy, Default)]
struct Z {
    r: f64,
    i: f64,
}
impl Z {
    fn p(x: f64) -> Self {
        Self {
            r: x.cos(),
            i: x.sin(),
        }
    }
    fn scale(self, v: f64) -> Self {
        Self {
            r: self.r * v,
            i: self.i * v,
        }
    }
    fn mul(self, b: Self) -> Self {
        Self {
            r: self.r * b.r - self.i * b.i,
            i: self.r * b.i + self.i * b.r,
        }
    }
    fn add(&mut self, b: Self) {
        self.r += b.r;
        self.i += b.i;
    }
    fn delta(self, b: Self) -> Self {
        Self {
            r: self.r - b.r,
            i: self.i - b.i,
        }
    }
    fn w(self) -> f64 {
        self.r * self.r + self.i * self.i
    }
}
fn determinant(m: [[Z; 3]; 3]) -> Z {
    let mut d = Z::default();
    for a in 0..3 {
        let b = (a + 1) % 3;
        let c = (a + 2) % 3;
        d.add(m[0][a].mul(m[1][b].mul(m[2][c]).delta(m[1][c].mul(m[2][b]))));
    }
    d
}
#[derive(Default)]
struct Sector {
    n: usize,
    singlet: bool,
    stock: Vec<[usize; 3]>,
    singles: Vec<Vec<(usize, usize, f64)>>,
    doubles: Vec<Vec<usize>>,
    v: Vec<Z>,
    launch: Vec<Z>,
}
impl Sector {
    fn init(n: usize, singlet: bool) -> Option<Self> {
        if !(6..=30).contains(&n) {
            return None;
        }
        let mut stock = Vec::new();
        let mut bits = Vec::new();
        for c in 2..n {
            for b in 1..c {
                for a in 0..b {
                    stock.push([a, b, c]);
                    bits.push((1u32 << a) | (1 << b) | (1 << c));
                }
            }
        }
        let mut singles = Vec::new();
        let mut doubles = Vec::new();
        for a in 0..n {
            let b = (a + 1) % n;
            let ea = 1 << a;
            let eb = 1 << b;
            let mut list = Vec::new();
            let mut both = Vec::new();
            let between = (ea.max(eb) - 1) & (!(ea.min(eb) - 1)) & !(ea | eb);
            for (i, &mask) in bits.iter().enumerate() {
                if mask & ea != 0 && mask & eb == 0 {
                    let j = bits.binary_search(&(mask ^ ea ^ eb)).unwrap();
                    let sign = if singlet && (mask & between).count_ones() % 2 != 0 {
                        -1.
                    } else {
                        1.
                    };
                    list.push((i, j, sign));
                } else if mask & ea != 0 && mask & eb != 0 {
                    both.push(i);
                }
            }
            singles.push(list);
            doubles.push(both);
        }
        Some(Self {
            n,
            singlet,
            v: vec![Z::default(); stock.len()],
            stock,
            singles,
            doubles,
            ..Self::default()
        })
    }
    fn prepare(&mut self, kind: i32, origin: usize) -> bool {
        if !(0..=4).contains(&kind) {
            return false;
        }
        self.v.fill(Z::default());
        let n = self.n;
        let shift = origin % n;
        if kind < 2 {
            let mut s = if kind == 0 {
                [shift, (shift + 1) % n, (shift + 2) % n]
            } else {
                [shift, (shift + n / 3) % n, (shift + 2 * n / 3) % n]
            };
            s.sort_unstable();
            let i = self.stock.iter().position(|x| *x == s).unwrap();
            self.v[i] = Z::p(0.);
        } else {
            let modes = match kind {
                2 => [-1, 0, 1],
                3 => [0, 1, 2],
                _ => [-2, 0, 2],
            };
            for (i, sites) in self.stock.iter().enumerate() {
                let mat = sites.map(|x| {
                    modes.map(|k| {
                        Z::p(2. * PI * (x as f64) * (k as f64) / (n as f64))
                            .scale(1. / (n as f64).sqrt())
                    })
                });
                self.v[i] = determinant(mat);
            }
        }
        self.launch = self.v.clone();
        true
    }
    fn operator(&self, v: &[Z], out: &mut [Z]) {
        out.fill(Z::default());
        for (edge, transitions) in self.singles.iter().enumerate() {
            for &(i, j, s) in transitions {
                let d = v[i].delta(v[j].scale(s)).scale(0.5);
                out[i].add(d);
                out[j].add(d.scale(-s));
            }
            if self.singlet {
                for &i in &self.doubles[edge] {
                    out[i].add(v[i]);
                }
            }
        }
    }
    fn step(&mut self, t: f64) -> bool {
        if !t.is_finite() || t.abs() > 0.25 || self.launch.is_empty() {
            return false;
        }
        // Each three-stock sector has generator norm at most six on a degree-two loop.
        let mut term = self.v.clone();
        let mut next = vec![Z::default(); self.v.len()];
        for o in 1..=23 {
            self.operator(&term, &mut next);
            let s = t / (o as f64);
            for j in 0..term.len() {
                term[j] = Z {
                    r: next[j].i * s,
                    i: -next[j].r * s,
                };
                self.v[j].add(term[j]);
            }
        }
        true
    }
    fn meter(&self, e: usize) -> f64 {
        if e >= self.n {
            return f64::NAN;
        }
        let one = self.singles[e]
            .iter()
            .map(|&(i, j, s)| 0.5 * self.v[i].delta(self.v[j].scale(s)).w())
            .sum::<f64>();
        one + if self.singlet {
            self.doubles[e].iter().map(|&i| self.v[i].w()).sum::<f64>()
        } else {
            0.
        }
    }
}
thread_local! {static S:RefCell<Sector>=RefCell::new(Sector::default());}
#[no_mangle]
pub extern "C" fn colour_start(n: usize, op: i32, kind: i32, origin: usize) -> i32 {
    if let Some(mut s) = Sector::init(n, op != 0) {
        if s.prepare(kind, origin) {
            S.with(|v| *v.borrow_mut() = s);
            return 1;
        }
    }
    0
}
#[no_mangle]
pub extern "C" fn colour_step(t: f64) -> i32 {
    S.with(|v| v.borrow_mut().step(t) as i32)
}
#[no_mangle]
pub extern "C" fn colour_contact(e: usize) -> f64 {
    S.with(|v| v.borrow().meter(e))
}
#[no_mangle]
pub extern "C" fn colour_basis_len() -> usize {
    S.with(|v| v.borrow().stock.len())
}
#[no_mangle]
pub extern "C" fn colour_basis_site(j: usize, u: usize) -> usize {
    S.with(|v| v.borrow().stock[j][u])
}
#[no_mangle]
pub extern "C" fn colour_basis_prob(i: usize) -> f64 {
    S.with(|v| v.borrow().v[i].w())
}
#[no_mangle]
pub extern "C" fn colour_return(quadrature: i32) -> f64 {
    S.with(|v| {
        let s = v.borrow();
        s.launch
            .iter()
            .zip(&s.v)
            .map(|(a, b)| {
                if quadrature == 0 {
                    a.r * b.r + a.i * b.i
                } else {
                    a.r * b.i - a.i * b.r
                }
            })
            .sum()
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn compact_word_order_price() {
        for (singlet, h) in [(true, 3.), (false, 1.)] {
            let mut s = Sector::init(18, singlet).unwrap();
            assert!(s.prepare(0, 0));
            assert_eq!((0..18).map(|e| s.meter(e)).sum::<f64>(), h);
            for _ in 0..6 {
                s.step(0.25);
            }
            assert!((s.v.iter().map(|a| a.w()).sum::<f64>() - 1.).abs() < 1e-12);
        }
    }
    #[test]
    fn alternating_slater_has_sum_of_three_individual_frequencies() {
        let mut s = Sector::init(18, true).unwrap();
        s.prepare(2, 0);
        let h = 2. * (1. - (2. * PI / 18.).cos());
        let mut out = s.v.clone();
        s.operator(&s.v, &mut out);
        assert!(
            out.iter()
                .zip(&s.v)
                .map(|(&a, &b)| a.delta(b.scale(h)).w())
                .sum::<f64>()
                < 1e-26
        );
    }
}
