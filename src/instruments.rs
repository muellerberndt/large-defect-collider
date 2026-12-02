//! Independent finite instruments on archived native gateway graphs.
//! All preparations and coupling constants in these assays are simulator controls.
use std::cell::RefCell;

const PORTS: usize = 3;
const MAX_STATIONS: usize = 256;

#[derive(Default)]
struct Instruments {
    n: usize,
    facing: Vec<usize>,
    beam: Vec<[f64; 2]>,
    next_beam: Vec<[f64; 2]>,
    target: usize,
    witness: usize,
    phase: [f64; 2],
    absorb: f64,
    loss: [f64; 2],
    profile: Vec<f64>,
    previous: Vec<f64>,
    current: Vec<f64>,
    next: Vec<f64>,
    mass_term: f64,
    speed_term: f64,
}

impl Instruments {
    fn new(n: usize) -> Self {
        Self {
            n,
            facing: (0..PORTS * n).collect(),
            beam: vec![[0.; 2]; PORTS * n],
            next_beam: vec![[0.; 2]; PORTS * n],
            profile: vec![0.; n],
            previous: vec![0.; n],
            current: vec![0.; n],
            next: vec![0.; n],
            ..Default::default()
        }
    }
    fn wire(&mut self, a: usize, s: usize, b: usize, t: usize) -> bool {
        if a >= self.n || b >= self.n || a == b || s >= PORTS || t >= PORTS {
            return false;
        }
        let x = PORTS * a + s;
        let y = PORTS * b + t;
        if self.facing[x] != x || self.facing[y] != y {
            return false;
        }
        self.facing[x] = y;
        self.facing[y] = x;
        true
    }
    fn prepare_beam(
        &mut self,
        launch: usize,
        target: usize,
        witness: usize,
        angle: f64,
        absorb: f64,
    ) -> bool {
        if [launch, target, witness].iter().any(|&i| i >= self.n)
            || target == witness
            || launch == target
            || !angle.is_finite()
            || !(0. ..=1.).contains(&absorb)
        {
            return false;
        }
        self.beam.fill([0., 0.]);
        for slot in 0..PORTS {
            self.beam[PORTS * launch + slot][0] = 1. / (PORTS as f64).sqrt();
        }
        self.target = target;
        self.witness = witness;
        self.phase = [angle.cos(), angle.sin()];
        self.absorb = absorb;
        self.loss = [0., 0.];
        true
    }
    fn optical_tick(&mut self) {
        // A Grover coin at each station, followed by a reciprocal gateway swap.
        // A missing outward channel reflects back onto its own incoming slot.
        for n in 0..self.n {
            let start = PORTS * n;
            let mut twice_mean = [0., 0.];
            for w in &self.beam[start..start + PORTS] {
                twice_mean[0] += 2. * w[0] / PORTS as f64;
                twice_mean[1] += 2. * w[1] / PORTS as f64;
            }
            for s in start..start + PORTS {
                self.next_beam[self.facing[s]] = [
                    twice_mean[0] - self.beam[s][0],
                    twice_mean[1] - self.beam[s][1],
                ];
            }
        }
        std::mem::swap(&mut self.beam, &mut self.next_beam);
        self.loss = [
            self.intensity(self.target) * self.absorb,
            self.intensity(self.witness),
        ];
        let gain = (1. - self.absorb).sqrt();
        for s in 0..PORTS {
            let slot = PORTS * self.target + s;
            let [re, im] = self.beam[slot];
            self.beam[slot] = [
                gain * (self.phase[0] * re - self.phase[1] * im),
                gain * (self.phase[1] * re + self.phase[0] * im),
            ];
            self.beam[PORTS * self.witness + s] = [0., 0.];
        }
    }
    fn intensity(&self, n: usize) -> f64 {
        self.beam[PORTS * n..PORTS * (n + 1)]
            .iter()
            .map(|w| w[0] * w[0] + w[1] * w[1])
            .sum()
    }
    fn acceleration(&self, n: usize) -> f64 {
        let gradient: f64 = (PORTS * n..PORTS * (n + 1))
            .map(|slot| self.current[self.facing[slot] / PORTS] - self.current[n])
            .sum();
        self.speed_term * gradient - self.mass_term * self.current[n]
    }
    fn prepare_mode(&mut self, gap: f64, speed: f64, dt: f64) -> bool {
        // The maximum combinatorial Laplacian eigenvalue is at most twice the degree.
        if ![gap, speed, dt].iter().all(|v| v.is_finite())
            || gap < 0.
            || speed <= 0.
            || dt <= 0.
            || dt * dt * (gap * gap + 6. * speed * speed) >= 4.
        {
            return false;
        }
        self.mass_term = (dt * gap).powi(2);
        self.speed_term = (dt * speed).powi(2);
        self.current.clone_from_slice(&self.profile);
        for n in 0..self.n {
            self.previous[n] = self.current[n] + 0.5 * self.acceleration(n);
        }
        true
    }
    fn mode_tick(&mut self) {
        for n in 0..self.n {
            self.next[n] = 2. * self.current[n] - self.previous[n] + self.acceleration(n);
        }
        std::mem::swap(&mut self.current, &mut self.previous);
        std::mem::swap(&mut self.current, &mut self.next);
    }
}

thread_local! {static LAB: RefCell<Instruments> = RefCell::new(Instruments::default());}

#[no_mangle]
pub extern "C" fn graph_init(n: usize) -> bool {
    if n < 2 || n > MAX_STATIONS {
        return false;
    }
    LAB.with(|lab| *lab.borrow_mut() = Instruments::new(n));
    true
}
#[no_mangle]
pub extern "C" fn gateway(a: usize, s: usize, b: usize, t: usize) -> bool {
    LAB.with(|lab| lab.borrow_mut().wire(a, s, b, t))
}
#[no_mangle]
pub extern "C" fn beam_start(
    emitter: usize,
    target: usize,
    witness: usize,
    angle: f64,
    absorb: f64,
) -> bool {
    LAB.with(|lab| {
        lab.borrow_mut()
            .prepare_beam(emitter, target, witness, angle, absorb)
    })
}
#[no_mangle]
pub extern "C" fn beam_tick() {
    LAB.with(|lab| lab.borrow_mut().optical_tick());
}
#[no_mangle]
pub extern "C" fn station_click_weight(n: usize) -> f64 {
    LAB.with(|lab| {
        let x = lab.borrow();
        if n < x.n {
            x.intensity(n)
        } else {
            f64::NAN
        }
    })
}
#[no_mangle]
pub extern "C" fn first_click_weight(detector: usize) -> f64 {
    LAB.with(|lab| lab.borrow().loss.get(detector).copied().unwrap_or(f64::NAN))
}
#[no_mangle]
pub extern "C" fn prepare_profile(n: usize, amplitude: f64) -> bool {
    LAB.with(|lab| {
        let mut x = lab.borrow_mut();
        if n >= x.n || !amplitude.is_finite() {
            return false;
        }
        x.profile[n] = amplitude;
        true
    })
}
#[no_mangle]
pub extern "C" fn mode_start(gap: f64, speed: f64, dt: f64) -> bool {
    LAB.with(|lab| lab.borrow_mut().prepare_mode(gap, speed, dt))
}
#[no_mangle]
pub extern "C" fn mode_tick() {
    LAB.with(|lab| lab.borrow_mut().mode_tick());
}
#[no_mangle]
pub extern "C" fn local_antenna(n: usize) -> f64 {
    LAB.with(|lab| lab.borrow().current.get(n).copied().unwrap_or(f64::NAN))
}

#[cfg(test)]
mod tests {
    use super::Instruments;
    #[test]
    fn click_mass_survives_only_until_registered() {
        let mut lab = Instruments::new(4);
        assert!(lab.wire(0, 0, 1, 1) && lab.wire(1, 2, 2, 0) && lab.wire(1, 0, 3, 1));
        assert!(lab.prepare_beam(0, 1, 2, 0.6, 0.75));
        let mut observed = 0.;
        for tick in 1..80 {
            lab.optical_tick();
            if tick == 1 {
                assert!((lab.loss[0] - 0.25).abs() < 1e-13);
                assert_eq!(lab.loss[1], 0.);
            }
            observed += lab.loss.iter().sum::<f64>();
            let remaining: f64 = (0..4).map(|n| lab.intensity(n)).sum();
            assert!((observed + remaining - 1.).abs() < 1e-12);
        }
    }
    #[test]
    fn uniform_massless_mode_and_odd_two_site_mode() {
        let mut lab = Instruments::new(2);
        assert!(lab.wire(0, 1, 1, 2));
        lab.profile = [1., 1.].to_vec();
        assert!(lab.prepare_mode(0., 0.8, 0.2));
        for _ in 0..50 {
            lab.mode_tick();
            assert_eq!(lab.current, [1., 1.]);
        }
        lab.profile = [1., -1.].to_vec();
        assert!(lab.prepare_mode(0.4, 0.8, 0.2));
        let omega_dt: f64 =
            (1. - 0.5 * 0.2_f64.powi(2) * (0.4_f64.powi(2) + 2. * 0.8_f64.powi(2))).acos();
        for t in 1..80 {
            lab.mode_tick();
            assert!((lab.current[0] - (t as f64 * omega_dt).cos()).abs() < 1e-12);
        }
        assert!(!lab.prepare_mode(12., 1., 1.));
    }
}
