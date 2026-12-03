//! Browser ABI for the same sharp-material operation used by the native CLI.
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
