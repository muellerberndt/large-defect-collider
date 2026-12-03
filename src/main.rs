//! Emit all exact material/field terms of a single native seam comparison.
mod electric;
use electric::{term, term_count, Operation};
use std::{env, process::ExitCode};
const HELP:&str="lss repair|exchange|withhold LEFT_STOCK RIGHT_STOCK [INITIAL_FLUX_THIRDS]\nStocks: 0 vacancy, 1–3 colours, 4 upper weak, 5 lower weak, 6 double.\nOutputs every exact material term, its collar and amplitude, and opposite outward readings.";
fn run() -> Result<(), String> {
    let args: Vec<_> = env::args().skip(1).collect();
    if args.as_slice() == ["--help"] || args.as_slice() == ["-h"] {
        println!("{HELP}");
        return Ok(());
    }
    if !(3..=4).contains(&args.len()) {
        return Err(HELP.into());
    }
    let op = match args[0].as_str() {
        "repair" => Operation::Repair,
        "exchange" => Operation::Exchange,
        "withhold" => Operation::Withhold,
        _ => return Err(HELP.into()),
    };
    let parse = |s: &str| {
        s.parse::<usize>()
            .map_err(|_| "stock must be 0 through 6".to_string())
    };
    let left = parse(&args[1])?;
    let right = parse(&args[2])?;
    let prior = match args.get(3) {
        Some(s) => s
            .parse::<i64>()
            .map_err(|_| "initial flux must be a signed integer in thirds of e")?,
        None => 0,
    };
    let count = term_count(op, left, right).ok_or("stock must be 0 through 6")?;
    let mut lines = Vec::with_capacity(count);
    for i in 0..count {
        let t = term(op, left, right, i).unwrap();
        let flux = i128::from(prior) + i128::from(t.outward_change);
        let coin = t
            .coin
            .map(|n| n.to_string())
            .unwrap_or_else(|| "null".into());
        let collar = t
            .collar
            .map(|n| n.to_string())
            .unwrap_or_else(|| "null".into());
        lines.push(format!(r#"{{"candidate":"{}","operation":"{}","input":[{},{}],"output":[{},{}],"coin":{},"collar":{},"amplitude_halves":{},"initial_flux_thirds":{},"outward_flux_thirds":[{},{}],"outward_change_thirds":{}}}"#,electric::PIN,args[0],left,right,t.left,t.right,coin,collar,t.amplitude_halves,prior,flux,-flux,t.outward_change));
    }
    println!("{}", lines.join("\n"));
    Ok(())
}
fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("{e}");
            ExitCode::FAILURE
        }
    }
}
