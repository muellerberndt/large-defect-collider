//! Coherent evolution in one- and two-down-stock sectors of the blank-collar exchange.
//! Each specified native port has load one. Active seams implement (I - Swap)/2.
use std::cell::RefCell;

#[derive(Clone, Copy, Default, Debug)]
struct C {
    re: f64,
    im: f64,
}
impl C {
    fn phase(x: f64) -> Self {
        Self {
            re: x.cos(),
            im: x.sin(),
        }
    }
    fn scaled(self, f: f64) -> Self {
        Self {
            re: self.re * f,
            im: self.im * f,
        }
    }
    fn add(&mut self, b: Self) {
        self.re += b.re;
        self.im += b.im;
    }
    fn minus(self, b: Self) -> Self {
        Self {
            re: self.re - b.re,
            im: self.im - b.im,
        }
    }
    fn abs2(self) -> f64 {
        self.re * self.re + self.im * self.im
    }
}
#[derive(Default)]
struct Graph {
    n: usize,
    q: usize,
    ring: usize,
    labels: Vec<u32>,
    edges: Vec<(usize, usize)>,
    pairs: Vec<Vec<(usize, usize)>>,
    state: Vec<C>,
    initial: Vec<C>,
}
impl Graph {
    fn new(n: usize, q: usize, ring: usize) -> Option<Self> {
        if !(6..=30).contains(&n) || !(6..=n).contains(&ring) || !(1..=2).contains(&q) {
            return None;
        }
        let mut labels = Vec::new();
        for i in 0..n {
            if q == 1 {
                labels.push(1 << i);
            } else {
                for j in 0..i {
                    labels.push((1 << i) | (1 << j));
                }
            }
        }
        Some(Self {
            n,
            q,
            ring,
            state: vec![C::default(); labels.len()],
            labels,
            ..Self::default()
        })
    }
    fn edge(&mut self, a: usize, b: usize) -> bool {
        if a >= self.n
            || b >= self.n
            || a == b
            || self.edges.contains(&(a, b))
            || self.edges.contains(&(b, a))
        {
            return false;
        }
        let mut moves = Vec::new();
        for (i, &mask) in self.labels.iter().enumerate() {
            if mask & (1 << a) != 0 && mask & (1 << b) == 0 {
                let j = self
                    .labels
                    .binary_search(&(mask ^ (1 << a) ^ (1 << b)))
                    .unwrap();
                moves.push((i, j));
            }
        }
        self.edges.push((a, b));
        self.pairs.push(moves);
        true
    }
    fn launch(&mut self, kind: i32, mode: i32, dist: usize, origin: usize) -> bool {
        if self.edges.is_empty()
            || self.q == 2 && (dist == 0 || 2 * dist >= self.ring)
            || !(0..=1).contains(&kind)
        {
            return false;
        }
        self.state.fill(C::default());
        let factor = if kind == 0 {
            1. / (self.ring as f64).sqrt()
        } else {
            1.
        };
        let k = 2. * std::f64::consts::PI * mode as f64 / self.ring as f64;
        for a in 0..self.ring {
            if kind == 1 && a != origin % self.ring {
                continue;
            }
            let mut mask = 1 << a;
            if self.q == 2 {
                mask |= 1 << ((a + dist) % self.ring);
            }
            let j = self.labels.binary_search(&mask).unwrap();
            self.state[j] = C::phase(k * a as f64).scaled(factor);
        }
        self.initial = self.state.clone();
        true
    }
    fn apply_h(&self, v: &[C], out: &mut [C]) {
        out.fill(C::default());
        for moves in &self.pairs {
            for &(a, b) in moves {
                let delta = v[a].minus(v[b]).scaled(0.5);
                out[a].add(delta);
                out[b].add(delta.scaled(-1.));
            }
        }
    }
    fn step(&mut self, t: f64) -> bool {
        if !t.is_finite() || t.abs() > 0.25 || self.initial.is_empty() {
            return false;
        }
        // On these supplied graphs the largest degree is three. The norm of H
        // is at most q*degree; the local Taylor remainder is below 1e-16.
        let degree = (0..self.n)
            .map(|v| {
                self.edges
                    .iter()
                    .filter(|&&(a, b)| v == a || v == b)
                    .count()
            })
            .max()
            .unwrap_or(0);
        if degree > 3 {
            return false;
        }
        let mut term = self.state.clone();
        let mut next = vec![C::default(); term.len()];
        for j in 1..=24 {
            self.apply_h(&term, &mut next);
            for i in 0..term.len() {
                term[i] = C {
                    re: next[i].im * t / (j as f64),
                    im: -next[i].re * t / (j as f64),
                };
                self.state[i].add(term[i]);
            }
        }
        true
    }
    fn meter(&self, e: usize, read: i32) -> f64 {
        let Some(moves) = self.pairs.get(e) else {
            return f64::NAN;
        };
        moves
            .iter()
            .map(|&(i, j)| {
                let (a, b) = (self.state[i], self.state[j]);
                let single = a.abs2() + b.abs2();
                let current = a.re * b.im - a.im * b.re;
                match read {
                    0 => 0.5 * a.minus(b).abs2(), // antisymmetric port pair
                    1 => 0.5 * single + current,
                    2 => 0.5 * single - current, // positive/negative current
                    _ => f64::NAN,
                }
            })
            .sum()
    }
}
thread_local! {static G:RefCell<Graph>=RefCell::new(Graph::default());}
#[no_mangle]
pub extern "C" fn exchange_init(n: usize, q: usize, ring: usize) -> i32 {
    if let Some(g) = Graph::new(n, q, ring) {
        G.with(|v| *v.borrow_mut() = g);
        1
    } else {
        0
    }
}
#[no_mangle]
pub extern "C" fn exchange_edge(a: usize, b: usize) -> i32 {
    G.with(|v| v.borrow_mut().edge(a, b) as i32)
}
#[no_mangle]
pub extern "C" fn exchange_launch(kind: i32, mode: i32, dist: usize, origin: usize) -> i32 {
    G.with(|v| v.borrow_mut().launch(kind, mode, dist, origin) as i32)
}
#[no_mangle]
pub extern "C" fn exchange_step(dt: f64) -> i32 {
    G.with(|v| v.borrow_mut().step(dt) as i32)
}
#[no_mangle]
pub extern "C" fn exchange_meter(edge: usize, meter: i32) -> f64 {
    G.with(|v| v.borrow().meter(edge, meter))
}
#[no_mangle]
pub extern "C" fn exchange_return(imag: i32) -> f64 {
    G.with(|v| {
        let g = v.borrow();
        g.initial
            .iter()
            .zip(&g.state)
            .map(|(a, b)| {
                if imag != 0 {
                    a.re * b.im - a.im * b.re
                } else {
                    a.re * b.re + a.im * b.im
                }
            })
            .sum()
    })
}
/// Ramsey overlap with an independently commanded cyclic permutation of the
/// ring material ports. Side ports are stationary during this comparison.
#[no_mangle]
pub extern "C" fn exchange_translation(imag: i32) -> f64 {
    G.with(|v| {
        let g = v.borrow();
        let mask = (1u32 << g.ring) - 1;
        g.labels
            .iter()
            .zip(&g.state)
            .map(|(&bits, a)| {
                let primary = bits & mask;
                let rotated = (bits & !mask) | ((primary << 1) & mask) | (primary >> (g.ring - 1));
                let b = g.state[g.labels.binary_search(&rotated).unwrap()];
                if imag != 0 {
                    b.re * a.im - b.im * a.re
                } else {
                    b.re * a.re + b.im * a.im
                }
            })
            .sum()
    })
}
#[no_mangle]
pub extern "C" fn exchange_at(site: usize) -> f64 {
    G.with(|v| {
        let g = v.borrow();
        if site >= g.n {
            return f64::NAN;
        }
        g.labels
            .iter()
            .zip(&g.state)
            .filter(|(m, _)| *m & (1 << site) != 0)
            .map(|(_, a)| a.abs2())
            .sum()
    })
}
#[no_mangle]
pub extern "C" fn exchange_adjacent() -> f64 {
    G.with(|v| {
        let g = v.borrow();
        g.edges
            .iter()
            .map(|&(a, b)| {
                let mask = (1 << a) | (1 << b);
                g.labels
                    .binary_search(&mask)
                    .ok()
                    .map_or(0., |i| g.state[i].abs2())
            })
            .sum()
    })
}
#[no_mangle]
pub extern "C" fn exchange_norm() -> f64 {
    G.with(|v| v.borrow().state.iter().map(|a| a.abs2()).sum())
}
#[no_mangle]
pub extern "C" fn exchange_basis_count() -> usize {
    G.with(|v| v.borrow().labels.len())
}
#[no_mangle]
pub extern "C" fn exchange_basis_mask(i: usize) -> u32 {
    G.with(|v| v.borrow().labels.get(i).copied().unwrap_or(0))
}
#[no_mangle]
pub extern "C" fn exchange_basis_weight(i: usize) -> f64 {
    G.with(|v| v.borrow().state.get(i).map_or(f64::NAN, |z| z.abs2()))
}
/// Two disjoint, oppositely directed three-port wave packets on the supplied ring.
/// "near" moves their centres four ports apart while retaining disjoint supports.
#[no_mangle]
pub extern "C" fn exchange_packets(near: i32) -> i32 {
    G.with(|v| {
        let mut g = v.borrow_mut();
        if g.q != 2 || g.ring < 12 {
            return 0;
        }
        let n = g.ring;
        let center = 2;
        let other = if near != 0 {
            center + 4
        } else {
            center + n / 2
        };
        g.state.fill(C::default());
        let k = 2. * std::f64::consts::PI * 3. / (n as f64);
        let envelope = [0.5, 1. / 2f64.sqrt(), 0.5];
        for u in 0..3 {
            for w in 0..3 {
                let a = center + u - 1;
                let b = other + w - 1;
                let index = g.labels.binary_search(&((1 << a) | (1 << b))).unwrap();
                g.state[index] =
                    C::phase(k * (a as f64 - b as f64)).scaled(envelope[u] * envelope[w]);
            }
        }
        g.initial = g.state.clone();
        1
    })
}
#[no_mangle]
pub extern "C" fn exchange_single_seam(e: usize, t: f64) -> i32 {
    G.with(|v| {
        let mut g = v.borrow_mut();
        if e >= g.pairs.len() || !t.is_finite() {
            return 0;
        }
        let p = C::phase(-t).minus(C { re: 1., im: 0. }).scaled(0.5);
        for h in 0..g.pairs[e].len() {
            let (i, j) = g.pairs[e][h];
            let d = g.state[i].minus(g.state[j]);
            let delta = C {
                re: p.re * d.re - p.im * d.im,
                im: p.re * d.im + p.im * d.re,
            };
            g.state[i].add(delta);
            g.state[j].add(delta.scaled(-1.));
        }
        1
    })
}
#[no_mangle]
pub extern "C" fn exchange_component(i: usize, imag: i32) -> f64 {
    G.with(|v| {
        v.borrow()
            .state
            .get(i)
            .map_or(f64::NAN, |a| if imag != 0 { a.im } else { a.re })
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    fn ring(q: usize) -> Graph {
        let mut g = Graph::new(18, q, 18).unwrap();
        for i in 0..18 {
            assert!(g.edge(i, (i + 1) % 18));
        }
        g
    }
    #[test]
    fn signed_single_plane_and_persistent_pair() {
        for (q, k, d, energy) in [
            (1, 2, 1, 1. - (2. * std::f64::consts::PI * 2. / 18.).cos()),
            (2, 9, 1, 1.),
            (2, 9, 2, 2.),
        ] {
            let mut g = ring(q);
            assert!(g.launch(0, k, d, 0));
            for _ in 0..28 {
                assert!(g.step(0.25));
            }
            let mut h = vec![C::default(); g.state.len()];
            g.apply_h(&g.state, &mut h);
            let error: f64 = h
                .iter()
                .zip(&g.state)
                .map(|(a, b)| a.minus(b.scaled(energy)).abs2())
                .sum();
            assert!(error < 1e-24);
            let current: f64 = (0..g.edges.len())
                .map(|e| (g.meter(e, 1) - g.meter(e, 2)) / 2.)
                .sum();
            if q == 1 {
                assert!((current - (2. * std::f64::consts::PI * 2. / 18.).sin()).abs() < 1e-13);
            }
        }
    }
    #[test]
    fn sharp_mark_spreads_and_conserves_charge() {
        let mut g = ring(2);
        g.launch(1, 0, 1, 0);
        for _ in 0..20 {
            g.step(0.2);
        }
        assert!(g.state[0].abs2() < 0.5);
        assert!((g.state.iter().map(|v| v.abs2()).sum::<f64>() - 1.).abs() < 1e-12);
    }
}
