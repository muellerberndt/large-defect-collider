// Separate browser/headless instrument for witnessed, externally clocked interventions.
#[allow(dead_code)]
mod engine;
#[allow(dead_code)]
mod ensemble {
    include!("ensemble.rs");

    // Changing access alters only the proposal guard. The native field graph
    // and its grounded Green operator remain the original physical preparation.
    pub fn set_gate(run: &mut Ensemble, edge: usize, open: bool) -> bool {
        let Some(closed) = run.closed_edges.get_mut(edge) else {
            return false;
        };
        *closed = !open;
        true
    }
}
use engine::Engine;
use ensemble::Ensemble;
use std::cell::RefCell;

thread_local! {
    static GRAPH: RefCell<Engine> = RefCell::new(Engine::default());
    static RUN: RefCell<Option<Ensemble>> = const {RefCell::new(None)};
}
#[no_mangle]
pub extern "C" fn chamber_reset(nodes: u32) -> i32 {
    match Engine::new(nodes as usize) {
        Ok(g) => {
            GRAPH.with(|slot| *slot.borrow_mut() = g);
            RUN.with(|r| *r.borrow_mut() = None);
            0
        }
        Err(_) => -1,
    }
}
#[no_mangle]
pub extern "C" fn chamber_add(a: u32, b: u32) -> i32 {
    GRAPH.with(|g| {
        g.borrow_mut()
            .add_edge(a as usize, b as usize)
            .map(|i| i as i32)
            .unwrap_or(-1)
    })
}
#[no_mangle]
pub extern "C" fn chamber_start(mode: u32, seed: u32, pairs: u32) -> i32 {
    let result = GRAPH.with(|g| Ensemble::new(&g.borrow(), mode as usize, seed, pairs as usize));
    match result {
        Ok(run) => {
            RUN.with(|r| *r.borrow_mut() = Some(run));
            0
        }
        Err(_) => -1,
    }
}
#[no_mangle]
pub extern "C" fn chamber_temperature(beta: f64) -> i32 {
    if !beta.is_finite() || beta < 0.0 {
        return -1;
    }
    RUN.with(|r| {
        let mut slot = r.borrow_mut();
        match slot.as_mut() {
            Some(run) if run.mode == 1 => {
                run.inverse_temperature = beta;
                0
            }
            // Neutral carriers do not couple to the external thermostat.
            Some(_) => 0,
            None => -1,
        }
    })
}
#[no_mangle]
pub extern "C" fn chamber_gate(edge: u32, open: u32) -> i32 {
    if open > 1 {
        return -1;
    }
    RUN.with(|r| match r.borrow_mut().as_mut() {
        Some(run) => {
            if ensemble::set_gate(run, edge as usize, open == 1) {
                0
            } else {
                -1
            }
        }
        None => -1,
    })
}
#[no_mangle]
pub extern "C" fn chamber_step() -> i32 {
    RUN.with(|r| {
        r.borrow_mut()
            .as_mut()
            .map(|e| e.step() as i32)
            .unwrap_or(-1)
    })
}
#[no_mangle]
pub extern "C" fn chamber_cell(i: u32) -> i32 {
    RUN.with(|r| {
        r.borrow()
            .as_ref()
            .and_then(|s| s.cells.get(i as usize).copied())
            .unwrap_or(-2)
    })
}
#[no_mangle]
pub extern "C" fn chamber_meter(which: u32) -> f64 {
    RUN.with(|r| {
        let b = r.borrow();
        let Some(s) = b.as_ref() else {
            return f64::NAN;
        };
        match which {
            0 => s.energy(),
            1 => s.bath_received,
            2 => s.bath_supplied,
            3 => s.accepted as f64,
            4 => s.attempts as f64,
            5 => s.closed_proposals as f64,
            6 => s.idle as f64,
            7 => s.blocked as f64,
            8 => s.rejected as f64,
            9 => s.net_charge() as f64,
            10 => s.residual(),
            _ => f64::NAN,
        }
    })
}
#[no_mangle]
pub extern "C" fn chamber_crossings(edge: u32) -> i32 {
    RUN.with(|r| {
        r.borrow()
            .as_ref()
            .and_then(|s| s.crossings.get(edge as usize).copied())
            .map(|v| v as i32)
            .unwrap_or(-1)
    })
}
