//! Two-way controlled shift on a surveyed native simple cycle.
//! The two directions may be assigned to a weak register or a separate path register.
use std::cell::RefCell;

#[derive(Clone, Copy, Default)]
struct C {
    re: f64,
    im: f64,
}
impl C {
    fn new(re: f64, im: f64) -> Self {
        Self { re, im }
    }
    fn phase(angle: f64) -> Self {
        Self::new(angle.cos(), angle.sin())
    }
    fn times(self, b: Self) -> Self {
        Self::new(
            self.re * b.re - self.im * b.im,
            self.re * b.im + self.im * b.re,
        )
    }
    fn plus(self, b: Self) -> Self {
        Self::new(self.re + b.re, self.im + b.im)
    }
    fn conj(self) -> Self {
        Self::new(self.re, -self.im)
    }
    fn weight(self) -> f64 {
        self.re * self.re + self.im * self.im
    }
}
#[derive(Default)]
struct Guide {
    coin: [[C; 2]; 2],
    reference: Vec<[C; 2]>,
    bus: Vec<[C; 2]>,
    next: Vec<[C; 2]>,
    twist: C,
}
impl Guide {
    fn start(&mut self, n: usize, k: f64, spin: [C; 2], localized: bool) -> bool {
        if !(3..=256).contains(&n)
            || !k.is_finite()
            || (spin.iter().map(|z| z.weight()).sum::<f64>() - 1.).abs() > 1e-8
        {
            return false;
        }
        self.twist = C::phase(k * n as f64);
        self.bus = (0..n)
            .map(|i| {
                let wave = if localized {
                    C::new(if i == 0 { 1. } else { 0. }, 0.)
                } else {
                    C::phase(k * i as f64).times(C::new(1. / (n as f64).sqrt(), 0.))
                };
                [wave.times(spin[0]), wave.times(spin[1])]
            })
            .collect();
        self.reference = self.bus.clone();
        self.next = vec![[C::default(); 2]; n];
        true
    }
    fn step(&mut self) {
        let n = self.bus.len();
        for (i, site) in self.bus.iter().enumerate() {
            let [a, b] = *site;
            let right = self.coin[0][0].times(a).plus(self.coin[0][1].times(b));
            let left = self.coin[1][0].times(a).plus(self.coin[1][1].times(b));
            self.next[(i + 1) % n][0] = if i + 1 == n {
                right.times(self.twist.conj())
            } else {
                right
            };
            self.next[(i + n - 1) % n][1] = if i == 0 { left.times(self.twist) } else { left };
        }
        std::mem::swap(&mut self.bus, &mut self.next);
    }
    fn overlap(&self) -> C {
        self.bus
            .iter()
            .zip(&self.reference)
            .flat_map(|(a, b)| a.iter().zip(b))
            .fold(C::default(), |acc, (a, b)| acc.plus(b.conj().times(*a)))
    }
}
thread_local! {static GUIDE:RefCell<Guide>=RefCell::new(Guide::default());}
#[no_mangle]
pub extern "C" fn guide_coin(
    ar: f64,
    ai: f64,
    br: f64,
    bi: f64,
    cr: f64,
    ci: f64,
    dr: f64,
    di: f64,
) -> bool {
    let u = [
        [C::new(ar, ai), C::new(br, bi)],
        [C::new(cr, ci), C::new(dr, di)],
    ];
    for i in 0..2 {
        for j in 0..2 {
            let dot = u[0][i]
                .conj()
                .times(u[0][j])
                .plus(u[1][i].conj().times(u[1][j]));
            if !dot.re.is_finite()
                || !dot.im.is_finite()
                || (dot.re - if i == j { 1. } else { 0. }).abs() > 1e-8
                || dot.im.abs() > 1e-8
            {
                return false;
            }
        }
    }
    GUIDE.with(|g| g.borrow_mut().coin = u);
    true
}
#[no_mangle]
pub extern "C" fn guide_start(
    n: usize,
    k: f64,
    ar: f64,
    ai: f64,
    br: f64,
    bi: f64,
    point: bool,
) -> bool {
    GUIDE.with(|g| {
        g.borrow_mut()
            .start(n, k, [C::new(ar, ai), C::new(br, bi)], point)
    })
}
#[no_mangle]
pub extern "C" fn guide_step() {
    GUIDE.with(|g| g.borrow_mut().step());
}
#[no_mangle]
pub extern "C" fn guide_return(component: usize) -> f64 {
    GUIDE.with(|g| {
        let z = g.borrow().overlap();
        match component {
            0 => z.re,
            1 => z.im,
            _ => f64::NAN,
        }
    })
}
#[no_mangle]
pub extern "C" fn guide_port_weight(station: usize, port: usize) -> f64 {
    GUIDE.with(|g| {
        g.borrow()
            .bus
            .get(station)
            .and_then(|x| x.get(port))
            .map(|z| z.weight())
            .unwrap_or(f64::NAN)
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn independent_channel_propagation_and_twist() {
        let mut g = Guide::default();
        let one = C::new(1., 0.);
        let z = C::default();
        g.coin = [[one, z], [z, one]];
        assert!(g.start(6, 0.31, [z, one], false));
        g.step();
        assert!((g.overlap().re - 0.31_f64.cos()).abs() < 1e-12);
        assert!((g.overlap().im - 0.31_f64.sin()).abs() < 1e-12);
        assert!(g.start(6, 0., [z, one], true));
        g.step();
        assert_eq!(g.bus[5][1].weight(), 1.);
    }
    #[test]
    fn swapped_directions_return_after_two_gates() {
        let mut g = Guide::default();
        let one = C::new(1., 0.);
        let z = C::default();
        g.coin = [[z, one], [C::new(-1., 0.), z]];
        assert!(g.start(7, -0.74, [one, z], false));
        g.step();
        g.step();
        assert!((g.overlap().re + 1.).abs() < 1e-12);
    }
}
