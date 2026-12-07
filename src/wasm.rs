//! Browser ABI for the same sharp-material operation used by the native CLI.
mod coherent;
mod electric;
use electric::{term, term_count, Operation};

fn operation(code: i32) -> Option<Operation> {
    match code {
        0 => Some(Operation::Repair),
        1 => Some(Operation::Exchange),
        2 => Some(Operation::Withhold),
        _ => None,
    }
}
#[no_mangle]
pub extern "C" fn electric_abi_version() -> u32 {
    1
}

#[no_mangle]
pub extern "C" fn electric_charge_thirds(stock: u32) -> i32 {
    electric::CHARGE_THIRDS
        .get(stock as usize)
        .copied()
        .unwrap_or(i32::MIN)
}
#[no_mangle]
pub extern "C" fn electric_term_count(op: i32, left: u32, right: u32) -> i32 {
    operation(op)
        .and_then(|o| term_count(o, left as usize, right as usize))
        .map(|n| n as i32)
        .unwrap_or(-1)
}
#[no_mangle]
pub extern "C" fn electric_term_value(
    op: i32,
    left: u32,
    right: u32,
    branch: u32,
    field: u32,
) -> i32 {
    let Some(t) =
        operation(op).and_then(|o| term(o, left as usize, right as usize, branch as usize))
    else {
        return i32::MIN;
    };
    match field {
        0 => t.left as i32,
        1 => t.right as i32,
        2 => t.amplitude_halves,
        3 => t.coin.map(|n| n as i32).unwrap_or(-1),
        4 => t.collar.unwrap_or(0),
        5 => t.outward_change,
        _ => i32::MIN,
    }
}

#[allow(dead_code)]
mod detector;
#[allow(dead_code)]
mod engine;
mod ensemble;
use engine::Engine;
use ensemble::Ensemble;
use std::cell::RefCell;

thread_local! { static MODEL: RefCell<Engine> = RefCell::new(Engine::default()); }
thread_local! { static MANY: RefCell<Option<Ensemble>> = RefCell::new(None); }
thread_local! { static COHERENT: RefCell<Option<coherent::Workspace>> = RefCell::new(None); }
const INVALID: i32 = -2;

// Optional coherent work-code acceleration. All operator and density buffers
// use row-major interleaved f64 real/imaginary values. No observable or law is
// hardcoded here: the exact work-bay compiler supplies the 2x2 code operator.
#[no_mangle]
pub extern "C" fn coherent_abi_version() -> u32 {
    1
}
#[no_mangle]
pub extern "C" fn coherent_pair_max_reference_dim() -> u32 {
    coherent::MAX_REFERENCE_DIM as u32
}
#[no_mangle]
pub extern "C" fn coherent_pair_max_sequence() -> u32 {
    coherent::MAX_SEQUENCE as u32
}
#[no_mangle]
pub extern "C" fn coherent_pair_reserve(reference: u32) -> i32 {
    COHERENT.with(|slot| {
        let mut slot = slot.borrow_mut();
        if slot
            .as_ref()
            .is_some_and(|w| w.reference == reference as usize)
        {
            return 0;
        }
        match coherent::Workspace::new(reference as usize) {
            Ok(workspace) => {
                *slot = Some(workspace);
                0
            }
            Err(code) => code,
        }
    })
}
#[no_mangle]
pub extern "C" fn coherent_pair_buffer_f64_len() -> u32 {
    COHERENT.with(|slot| slot.borrow().as_ref().map_or(0, |w| w.input.len() as u32))
}
#[no_mangle]
pub extern "C" fn coherent_pair_operator_ptr() -> *mut f64 {
    COHERENT.with(|slot| {
        slot.borrow_mut()
            .as_mut()
            .map_or(std::ptr::null_mut(), |w| w.operator.as_mut_ptr())
    })
}
#[no_mangle]
pub extern "C" fn coherent_pair_input_ptr() -> *mut f64 {
    COHERENT.with(|slot| {
        slot.borrow_mut()
            .as_mut()
            .map_or(std::ptr::null_mut(), |w| w.input.as_mut_ptr())
    })
}
#[no_mangle]
pub extern "C" fn coherent_pair_output_ptr() -> *const f64 {
    COHERENT.with(|slot| {
        slot.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |w| w.output.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn coherent_pair_apply() -> i32 {
    COHERENT.with(|slot| {
        slot.borrow_mut()
            .as_mut()
            .ok_or(coherent::NOT_READY)
            .and_then(|w| w.apply())
            .map_or_else(|code| code, |_| 0)
    })
}
#[no_mangle]
pub extern "C" fn coherent_pair_trace() -> f64 {
    COHERENT.with(|slot| slot.borrow().as_ref().map_or(f64::NAN, |w| w.trace()))
}
#[no_mangle]
pub extern "C" fn coherent_pair_sequence_reserve(count: u32) -> i32 {
    COHERENT.with(|slot| {
        slot.borrow_mut()
            .as_mut()
            .ok_or(coherent::NOT_READY)
            .and_then(|w| w.reserve_sequence(count as usize))
            .map_or_else(|code| code, |_| 0)
    })
}
#[no_mangle]
pub extern "C" fn coherent_pair_sequence_ptr() -> *mut f64 {
    COHERENT.with(|slot| {
        slot.borrow_mut()
            .as_mut()
            .map_or(std::ptr::null_mut(), |w| {
                if w.sequence.is_empty() {
                    std::ptr::null_mut()
                } else {
                    w.sequence.as_mut_ptr()
                }
            })
    })
}
#[no_mangle]
pub extern "C" fn coherent_pair_sequence_apply() -> i32 {
    COHERENT.with(|slot| {
        slot.borrow_mut()
            .as_mut()
            .ok_or(coherent::NOT_READY)
            .and_then(|w| w.apply_sequence())
            .map_or_else(|code| code, |_| 0)
    })
}

fn size<T: TryInto<i32>>(v: T) -> i32 {
    v.try_into().unwrap_or(INVALID)
}

#[no_mangle]
pub extern "C" fn abi_version() -> i32 {
    1
}
#[no_mangle]
pub extern "C" fn reset_graph(nodes: i32) -> i32 {
    match Engine::new(nodes as usize) {
        Ok(model) => {
            MODEL.with(|m| *m.borrow_mut() = model);
            MANY.with(|m| *m.borrow_mut() = None);
            0
        }
        Err(_) => INVALID,
    }
}
#[no_mangle]
pub extern "C" fn add_edge(a: i32, b: i32) -> i32 {
    MODEL.with(|m| {
        m.borrow_mut()
            .add_edge(a as usize, b as usize)
            .map(size)
            .unwrap_or(INVALID)
    })
}
#[no_mangle]
pub extern "C" fn path_push(node: i32) -> i32 {
    MODEL.with(|m| {
        m.borrow_mut()
            .path_push(node as usize)
            .map(|_| 0)
            .unwrap_or(INVALID)
    })
}
#[no_mangle]
pub extern "C" fn select_protocol(mode: i32, holds: i32) -> i32 {
    MODEL.with(|m| {
        m.borrow_mut()
            .select_protocol(mode as usize, holds as usize)
            .map(size)
            .unwrap_or(INVALID)
    })
}
#[no_mangle]
pub extern "C" fn restart() -> i32 {
    MODEL.with(|m| m.borrow_mut().restart());
    0
}
#[no_mangle]
pub extern "C" fn step() -> i32 {
    MODEL.with(|m| m.borrow_mut().step().unwrap_or(-1))
}
#[no_mangle]
pub extern "C" fn flip_edge(edge: i32) -> i32 {
    MODEL.with(|m| m.borrow_mut().flip_edge(edge as usize).unwrap_or(INVALID))
}
#[no_mangle]
pub extern "C" fn hold() -> i32 {
    MODEL.with(|m| m.borrow_mut().hold())
}
#[no_mangle]
pub extern "C" fn q(node: i32) -> i32 {
    MODEL.with(|m| {
        m.borrow()
            .q(node as usize)
            .map(i32::from)
            .unwrap_or(INVALID)
    })
}
#[no_mangle]
pub extern "C" fn edge_active(edge: i32) -> i32 {
    MODEL.with(|m| {
        m.borrow()
            .active(edge as usize)
            .map(i32::from)
            .unwrap_or(INVALID)
    })
}
#[no_mangle]
pub extern "C" fn region_clear() -> i32 {
    MODEL.with(|m| m.borrow_mut().region_clear());
    0
}
#[no_mangle]
pub extern "C" fn region_set(node: i32, inside: i32) -> i32 {
    if inside != 0 && inside != 1 {
        return INVALID;
    }
    MODEL.with(|m| {
        m.borrow_mut()
            .region_set(node as usize, inside == 1)
            .map(|_| 0)
            .unwrap_or(INVALID)
    })
}
#[no_mangle]
pub extern "C" fn event_edge() -> i32 {
    MODEL.with(|m| m.borrow().event_edge().map(size).unwrap_or(-1))
}
#[no_mangle]
pub extern "C" fn event_kind() -> i32 {
    MODEL.with(|m| m.borrow().event_kind())
}
#[no_mangle]
pub extern "C" fn step_no() -> i32 {
    MODEL.with(|m| size(m.borrow().step_no()))
}
#[no_mangle]
pub extern "C" fn step_count() -> i32 {
    MODEL.with(|m| size(m.borrow().step_count()))
}
#[no_mangle]
pub extern "C" fn odd_count() -> i32 {
    MODEL.with(|m| size(m.borrow().odd_count()))
}
#[no_mangle]
pub extern "C" fn enclosed_count() -> i32 {
    MODEL.with(|m| size(m.borrow().enclosed_count()))
}
#[no_mangle]
pub extern "C" fn enclosed_parity() -> i32 {
    enclosed_count() & 1
}
#[no_mangle]
pub extern "C" fn cut_count() -> i32 {
    MODEL.with(|m| size(m.borrow().cut_count()))
}
#[no_mangle]
pub extern "C" fn cut_parity() -> i32 {
    cut_count() & 1
}
#[no_mangle]
pub extern "C" fn flip_count() -> i32 {
    MODEL.with(|m| size(m.borrow().flip_count()))
}
#[no_mangle]
pub extern "C" fn native_service_kind(a: i32, b: i32, enrolled: i32) -> i32 {
    engine::native_service(a, b, enrolled)
        .map(|(kind, _, _)| kind)
        .unwrap_or(INVALID)
}
#[no_mangle]
pub extern "C" fn native_service_after(a: i32, b: i32, enrolled: i32, side: i32) -> i32 {
    engine::native_service(a, b, enrolled)
        .and_then(|(_, l, r)| match side {
            0 => Some(l),
            1 => Some(r),
            _ => None,
        })
        .unwrap_or(INVALID)
}
#[no_mangle]
pub extern "C" fn native_pair_quarters(
    mode: i32,
    pair: i32,
    left: i32,
    right: i32,
    outcome: i32,
) -> i32 {
    engine::native_pair_quarters(mode, pair, left, right, outcome).unwrap_or(INVALID)
}
#[no_mangle]
pub extern "C" fn ensemble_init(mode: i32, seed: i32, pairs: i32) -> i32 {
    match MODEL.with(|g| Ensemble::new(&g.borrow(), mode as usize, seed as u32, pairs as usize)) {
        Ok(e) => {
            MANY.with(|m| *m.borrow_mut() = Some(e));
            0
        }
        Err(_) => INVALID,
    }
}
#[no_mangle]
pub extern "C" fn ensemble_step() -> i32 {
    MANY.with(|m| {
        m.borrow_mut()
            .as_mut()
            .map(|e| size(e.step()))
            .unwrap_or(INVALID)
    })
}
#[no_mangle]
pub extern "C" fn ensemble_set_inverse_temperature(beta: f64) -> i32 {
    MANY.with(|m| {
        m.borrow_mut()
            .as_mut()
            .and_then(|e| e.set_inverse_temperature(beta).ok())
            .map_or(INVALID, |_| 0)
    })
}
#[no_mangle]
pub extern "C" fn ensemble_close_edge(edge: i32) -> i32 {
    MANY.with(|m| {
        m.borrow_mut()
            .as_mut()
            .and_then(|e| e.close_gateway(edge as usize).ok())
            .map_or(INVALID, |_| 0)
    })
}
fn stat(reader: impl FnOnce(&Ensemble) -> i32) -> i32 {
    MANY.with(|m| m.borrow().as_ref().map(reader).unwrap_or(INVALID))
}
#[no_mangle]
pub extern "C" fn ensemble_sweep() -> i32 {
    stat(|e| size(e.sweep))
}
#[no_mangle]
pub extern "C" fn ensemble_pairs() -> i32 {
    stat(|e| size(e.pairs))
}
#[no_mangle]
pub extern "C" fn ensemble_net_charge() -> i32 {
    stat(|e| e.net_charge())
}
#[no_mangle]
pub extern "C" fn ensemble_count() -> i32 {
    stat(|e| size(e.count()))
}
#[no_mangle]
pub extern "C" fn ensemble_attempts() -> i32 {
    stat(|e| size(e.attempts))
}
#[no_mangle]
pub extern "C" fn ensemble_accepted() -> i32 {
    stat(|e| size(e.accepted))
}
#[no_mangle]
pub extern "C" fn ensemble_idle() -> i32 {
    stat(|e| size(e.idle))
}
#[no_mangle]
pub extern "C" fn ensemble_blocked() -> i32 {
    stat(|e| size(e.blocked))
}
#[no_mangle]
pub extern "C" fn ensemble_rejected() -> i32 {
    stat(|e| size(e.rejected))
}
#[no_mangle]
pub extern "C" fn ensemble_closed_proposals() -> i32 {
    stat(|e| size(e.closed_proposals))
}
#[no_mangle]
pub extern "C" fn ensemble_crossings(edge: i32) -> i32 {
    stat(|e| {
        e.crossings
            .get(edge as usize)
            .copied()
            .map(size)
            .unwrap_or(INVALID)
    })
}
#[no_mangle]
pub extern "C" fn ensemble_population_flow(edge: i32) -> i64 {
    MANY.with(|m| {
        m.borrow()
            .as_ref()
            .and_then(|e| e.population_flow.get(edge as usize).copied())
            .unwrap_or(i64::MIN)
    })
}
#[no_mangle]
pub extern "C" fn ensemble_charge_flow(edge: i32) -> i64 {
    MANY.with(|m| {
        m.borrow()
            .as_ref()
            .and_then(|e| e.charge_flow.get(edge as usize).copied())
            .unwrap_or(i64::MIN)
    })
}
#[no_mangle]
pub extern "C" fn ensemble_last_from() -> i32 {
    stat(|e| e.last_from.map(size).unwrap_or(-1))
}
#[no_mangle]
pub extern "C" fn ensemble_last_to() -> i32 {
    stat(|e| e.last_to.map(size).unwrap_or(-1))
}
#[no_mangle]
pub extern "C" fn ensemble_last_status() -> i32 {
    stat(|e| e.last_status)
}
#[no_mangle]
pub extern "C" fn ensemble_cell(i: i32) -> i32 {
    stat(|e| e.cells.get(i as usize).copied().unwrap_or(INVALID))
}
#[no_mangle]
pub extern "C" fn ensemble_potential(i: i32) -> f64 {
    MANY.with(|m| {
        m.borrow()
            .as_ref()
            .and_then(|e| e.potential.get(i as usize).copied())
            .unwrap_or(f64::NAN)
    })
}
#[no_mangle]
pub extern "C" fn ensemble_energy() -> f64 {
    MANY.with(|m| {
        m.borrow()
            .as_ref()
            .map(Ensemble::energy)
            .unwrap_or(f64::NAN)
    })
}
#[no_mangle]
pub extern "C" fn ensemble_bath_received() -> f64 {
    MANY.with(|m| {
        m.borrow()
            .as_ref()
            .map(|e| e.bath_received)
            .unwrap_or(f64::NAN)
    })
}
#[no_mangle]
pub extern "C" fn ensemble_bath_supplied() -> f64 {
    MANY.with(|m| {
        m.borrow()
            .as_ref()
            .map(|e| e.bath_supplied)
            .unwrap_or(f64::NAN)
    })
}
#[no_mangle]
pub extern "C" fn ensemble_residual() -> f64 {
    MANY.with(|m| {
        m.borrow()
            .as_ref()
            .map(Ensemble::residual)
            .unwrap_or(f64::NAN)
    })
}

#[no_mangle]
pub extern "C" fn detector_halves(prep: i32, reader: i32, open: i32) -> i32 {
    detector::probability_halves(prep, reader, open).map_or(INVALID, |x| x as i32)
}
#[no_mangle]
pub extern "C" fn detector_acquire(
    prep: i32,
    reader: i32,
    open: i32,
    seed: u32,
    trial: u32,
) -> i32 {
    detector::acquire(prep, reader, open, seed, trial).map_or(INVALID, |x| x as i32)
}
