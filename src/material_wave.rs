//! Coherent equal-load single-stock exchange on all requested true material seams.
use std::cell::RefCell;
#[derive(Clone, Copy, Default)]
struct C {
    r: f64,
    i: f64,
}
impl C {
    fn abs2(self) -> f64 {
        self.r * self.r + self.i * self.i
    }
    fn minus(self, b: Self) -> Self {
        Self {
            r: self.r - b.r,
            i: self.i - b.i,
        }
    }
    fn scale(self, x: f64) -> Self {
        Self {
            r: self.r * x,
            i: self.i * x,
        }
    }
    fn add(&mut self, b: Self) {
        self.r += b.r;
        self.i += b.i;
    }
}
#[derive(Default)]
struct G {
    edges: Vec<(usize, usize, f64)>,
    v: Vec<C>,
    source: Vec<C>,
    degree: Vec<f64>,
}
impl G {
    fn step(&mut self, t: f64) -> bool {
        if t.abs() > 0.25 || !t.is_finite() || self.source.is_empty() {
            return false;
        }
        let mut term = self.v.clone();
        let mut next = vec![C::default(); self.v.len()];
        for j in 1..=23 {
            next.fill(C::default());
            for &(a, b, w) in &self.edges {
                let f = term[a].minus(term[b]).scale(w / 2.);
                next[a].add(f);
                next[b].add(f.scale(-1.));
            }
            let scale = t / j as f64;
            for i in 0..term.len() {
                term[i] = C {
                    r: next[i].i * scale,
                    i: -next[i].r * scale,
                };
                self.v[i].add(term[i]);
            }
        }
        true
    }
}
thread_local! {static W:RefCell<G>=RefCell::new(G::default());}
#[no_mangle]
pub extern "C" fn material_reset(n: usize) -> i32 {
    if !(12..=16384).contains(&n) {
        return 0;
    }
    W.with(|v| {
        *v.borrow_mut() = G {
            v: vec![C::default(); n],
            degree: vec![0.; n],
            ..G::default()
        }
    });
    1
}
#[no_mangle]
pub extern "C" fn material_edge(a: usize, b: usize, w: f64) -> i32 {
    W.with(|g| {
        let mut g = g.borrow_mut();
        if a == b
            || a >= g.v.len()
            || b >= g.v.len()
            || !(0.0..=1.).contains(&w)
            || g.degree[a] + w > 6.
            || g.degree[b] + w > 6.
        {
            return 0;
        }
        g.edges.push((a, b, w));
        g.degree[a] += w;
        g.degree[b] += w;
        1
    })
}
#[no_mangle]
pub extern "C" fn material_prepare(i: usize, re: f64, im: f64) -> i32 {
    W.with(|g| {
        let mut g = g.borrow_mut();
        if i >= g.v.len() || !re.is_finite() || !im.is_finite() {
            return 0;
        }
        g.v[i] = C { r: re, i: im };
        1
    })
}
#[no_mangle]
pub extern "C" fn material_seal() -> i32 {
    W.with(|g| {
        let mut g = g.borrow_mut();
        if (g.v.iter().map(|z| z.abs2()).sum::<f64>() - 1.).abs() > 1e-10 {
            return 0;
        }
        g.source = g.v.clone();
        1
    })
}
#[no_mangle]
pub extern "C" fn material_step(t: f64) -> i32 {
    W.with(|g| g.borrow_mut().step(t) as i32)
}
#[no_mangle]
pub extern "C" fn material_component(i: usize, im: i32) -> f64 {
    W.with(|g| {
        g.borrow()
            .v
            .get(i)
            .map_or(f64::NAN, |z| if im != 0 { z.i } else { z.r })
    })
}
#[no_mangle]
pub extern "C" fn material_overlap(im: i32) -> f64 {
    W.with(|g| {
        let g = g.borrow();
        g.v.iter()
            .zip(&g.source)
            .map(|(z, s)| {
                if im != 0 {
                    s.r * z.i - s.i * z.r
                } else {
                    s.r * z.r + s.i * z.i
                }
            })
            .sum()
    })
}
#[no_mangle]
pub extern "C" fn material_energy(e: usize) -> f64 {
    W.with(|g| {
        let g = g.borrow();
        g.edges
            .get(e)
            .map_or(f64::NAN, |&(a, b, w)| 0.5 * w * g.v[a].minus(g.v[b]).abs2())
    })
}
/// Full pi dwell on exactly one registered native seam, with the other exchanges held.
#[no_mangle]
pub extern "C" fn material_swap(a: usize, b: usize) -> i32 {
    W.with(|v| {
        let mut g = v.borrow_mut();
        if !g
            .edges
            .iter()
            .any(|&(i, j, w)| w == 1. && ((i == a && j == b) || (i == b && j == a)))
        {
            return 0;
        }
        g.v.swap(a, b);
        1
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn unitarity_and_relative_phase() {
        assert_eq!(material_reset(12), 1);
        assert_eq!(material_edge(3, 8, 1.), 1);
        material_prepare(3, 1. / 2f64.sqrt(), 0.);
        material_prepare(8, -1. / 2f64.sqrt(), 0.);
        assert_eq!(material_seal(), 1);
        for _ in 0..16 {
            assert_eq!(material_step(0.25), 1);
        }
        assert!((material_overlap(0) - 4f64.cos()).abs() < 2e-13);
        assert!((material_energy(0) - 1.).abs() < 2e-13);
    }
}
