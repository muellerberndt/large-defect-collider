mod electric;
mod electric_cli;
#[allow(dead_code)]
mod detector;
#[allow(dead_code)]
mod engine;
mod ensemble;

use engine::{Engine, EVENTS, PROTOCOLS};
use ensemble::Ensemble;
use std::{
    env, fs,
    io::{self, Write},
    process::ExitCode,
};

const HELP: &str = "lss --board l13|l202 --protocol travel|park|sustain|split|fuse|decay|gas|tracer|plasma
    [--steps N] [--holds N] [--region-offset native_offset] [--radius N]
    [--seed U32] [--pairs N] [--inverse-temperature BETA] [--fixture path] [--closed-edge-index I ...]
    [--law reciprocal_seam]

Writes one JSON observer snapshot per model step (including step zero).
The parity sector uses patch-cut readers. The ensemble sector advances seeded
directed-edge proposals on a reflecting graph. Steps, sweeps and energies are
dimensionless comparison settings. Both archived patches are embedded in the binary.";

struct Options {
    board: String,
    protocol: String,
    radius: usize,
    holds: usize,
    pairs: usize,
    seed: u32,
    steps: Option<usize>,
    center: Option<StationAddress>,
    fixture: Option<String>,
    closed_edges: Vec<usize>,
    inverse_temperature: Option<f64>,
}

// The repair laws this binary runs, with their short names. node tools/laws.mjs lists every
// law the collider names and the command line that runs each.
const LAWS: [(&str, &str); 1] = [("reciprocal_seam", "v3")];
// Laws the collider runs elsewhere, with the command that runs them.
const ELSEWHERE: [(&str, &str, &str); 2] = [
    ("reciprocal_seam_v4", "v4", "node tools/v4.mjs"),
    ("reciprocal_seam_v5", "v5", "node tools/v5.mjs"),
];

// Removes --law NAME or --law=NAME from the arguments and refuses a law without a kernel here.
// Without the option the law comes from `fallback`, the variable LDC_LAW in main.
fn take_law(args: &mut Vec<String>, fallback: Option<&str>) -> Result<&'static str, String> {
    let mut name: Option<String> = None;
    let mut i = 0;
    while i < args.len() {
        let value = if args[i] == "--law" {
            let value = args.get(i + 1).cloned().ok_or("missing value for --law")?;
            args.drain(i..i + 2);
            value
        } else if let Some(value) = args[i].strip_prefix("--law=") {
            let value = value.to_string();
            args.remove(i);
            value
        } else {
            i += 1;
            continue;
        };
        if name.replace(value).is_some() {
            return Err("--law is given twice".into());
        }
    }
    let from = if name.is_none() && fallback.is_some() { " (from LDC_LAW)" } else { "" };
    let name = name.or(fallback.map(String::from)).unwrap_or_else(|| LAWS[0].0.into());
    if let Some((id, _)) = LAWS.iter().find(|(id, short)| *id == name || *short == name) {
        return Ok(id);
    }
    let here = LAWS.map(|(id, short)| format!("{id} ({short})")).join(", ");
    match ELSEWHERE.iter().find(|(id, short, _)| *id == name || *short == name) {
        Some((id, _, command)) => Err(format!(
            "this build runs no kernel of the law {id}{from}; it runs {here}. For {id} use {command}"
        )),
        None => Err(format!("this build runs no kernel of the law {name}{from}; it runs {here}")),
    }
}

fn options(arguments: &[String]) -> Result<Options, String> {
    let mut config = Options {
        board: "l13".into(),
        protocol: "travel".into(),
        radius: 1,
        holds: 4,
        pairs: 8,
        seed: 1,
        steps: None,
        center: None,
        fixture: None,
        closed_edges: Vec::new(),
        inverse_temperature: None,
    };
    let mut args = arguments.iter().cloned();
    while let Some(arg) = args.next() {
        let value = args
            .next()
            .ok_or_else(|| format!("missing value for {arg}"))?;
        let bad = || format!("invalid value for {arg}");
        match arg.as_str() {
            "--board" => config.board = value,
            "--protocol" => config.protocol = value,
            "--steps" => config.steps = Some(value.parse().map_err(|_| bad())?),
            "--holds" => config.holds = value.parse().map_err(|_| bad())?,
            "--inverse-temperature" => config.inverse_temperature = Some(value.parse().map_err(|_| bad())?),
            "--pairs" => config.pairs = value.parse().map_err(|_| bad())?,
            "--radius" => config.radius = value.parse().map_err(|_| bad())?,
            "--seed" => config.seed = value.parse().map_err(|_| bad())?,
            "--region-offset" => config.center = Some(StationAddress::parse(&value)?),
            "--fixture" => config.fixture = Some(value),
            "--closed-edge-index" => config.closed_edges.push(value.parse().map_err(|_| bad())?),
            _ => return Err(format!("unknown option {arg}")),
        }
    }
    if !["l13", "l202"].contains(&config.board.as_str()) {
        return Err("unknown board".into());
    }
    if !config.closed_edges.is_empty() && !["gas","plasma","tracer"].contains(&config.protocol.as_str()) {
        return Err("--closed-edge-index applies to a gas or plasma preparation".into());
    }
    if config.inverse_temperature.is_some() && config.protocol != "plasma" {
        return Err("--inverse-temperature applies to a charged plasma preparation".into());
    }
    if config.steps.unwrap_or(0) > 1_000_000 {
        return Err("maximum --steps is 1,000,000".into());
    }
    Ok(config)
}

#[derive(Clone, PartialEq, Eq, PartialOrd, Ord)]
struct StationAddress(String);

impl StationAddress {
    fn parse(digits: &str) -> Result<Self, String> {
        if digits.is_empty() || digits.len() > 160 || !digits.bytes().all(|b| b.is_ascii_digit()) {
            return Err("invalid decimal native address".into());
        }
        let canonical = digits.trim_start_matches('0');
        Ok(Self(
            if canonical.is_empty() { "0" } else { canonical }.to_owned(),
        ))
    }
}

// Small historical offsets remain JSON numbers. Full addresses that exceed
// the exact integer range of browser readers are emitted as decimal strings.
impl std::fmt::Display for StationAddress {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        if self
            .0
            .parse::<u64>()
            .map_or(false, |n| n <= 9_007_199_254_740_991)
        {
            write!(f, "{}", self.0)
        } else {
            write!(f, "\"{}\"", self.0)
        }
    }
}

struct Fixture {
    graph: Engine,
    offsets: Vec<StationAddress>,
    center: usize,
    digest: String,
}
fn fixture(data: &str, board: &str) -> Result<Fixture, String> {
    let mut offsets = Vec::new();
    let mut graph = None;
    let mut center = None;
    let mut digest = None;
    let mut name = None;
    for line in data.lines() {
        let parts = line.split_whitespace().collect::<Vec<_>>();
        let integer = |s: &str| {
            s.parse::<usize>()
                .map_err(|_| "invalid patch node index".to_string())
        };
        match parts.as_slice() {
            ["board", v] => name = Some(*v),
            ["center", v] => center = Some(integer(v)?),
            ["digest", v] if v.len() == 64 && v.bytes().all(|c| c.is_ascii_hexdigit()) => {
                digest = Some(v.to_string())
            }
            ["nodes", ids @ ..] if graph.is_none() => {
                offsets = ids
                    .iter()
                    .map(|s| StationAddress::parse(s))
                    .collect::<Result<Vec<_>, _>>()
                    .map_err(|_| "invalid native offset")?;
                let mut unique = offsets.clone();
                unique.sort();
                unique.dedup();
                if offsets.len() != unique.len() {
                    return Err("duplicate native offsets".into());
                }
                graph = Some(Engine::new(offsets.len())?);
            }
            ["edge", a, b] => {
                graph
                    .as_mut()
                    .ok_or("missing nodes")?
                    .add_edge(integer(a)?, integer(b)?)?;
            }
            ["path", v @ ..] => {
                let g = graph.as_mut().ok_or("missing nodes")?;
                for s in v {
                    g.path_push(integer(s)?)?;
                }
            }
            _ => return Err("unrecognized patch record".into()),
        }
    }
    let center = center.ok_or("missing center")?;
    if center >= offsets.len() || name != Some(board) {
        return Err("wrong board or center offset".into());
    }
    Ok(Fixture {
        graph: graph.ok_or("missing nodes")?,
        offsets,
        center,
        digest: digest.ok_or("missing source digest")?,
    })
}

fn join_offsets<'a>(stations: impl Iterator<Item = &'a StationAddress>) -> String {
    stations
        .map(|k| k.to_string())
        .collect::<Vec<_>>()
        .join(",")
}
fn parity(out: &mut impl Write, p: &mut Fixture, c: &Options) -> Result<(), String> {
    let mode = PROTOCOLS
        .iter()
        .position(|&m| m == c.protocol)
        .ok_or("unknown protocol")?;
    let e = &mut p.graph;
    let limit = e.select_protocol(mode, c.holds)?;
    let survey = if let Some(target) = &c.center {
        p.offsets
            .iter()
            .position(|o| o == target)
            .ok_or("region center outside patch")?
    } else {
        p.center
    };
    let mut complete = true;
    for (node, d) in e.distances(survey)?.into_iter().enumerate() {
        if d <= c.radius {
            complete &= e.degree(node) == Some(3);
            e.region_set(node, true)?;
        }
    }
    for tick in 0..=c.steps.unwrap_or(limit).min(limit) {
        if tick > 0 {
            e.step().ok_or("incomplete schedule")?;
        }
        let members = join_offsets(
            p.offsets
                .iter()
                .enumerate()
                .filter(|(i, _)| e.q(*i) == Some(true))
                .map(|(_, o)| o),
        );
        let edge = match e.event_edge().and_then(|id| e.edge_nodes(id)) {
            Some((a, b)) => format!("[{},{}]", p.offsets[a], p.offsets[b]),
            None => "null".into(),
        };
        let active = e
            .edges()
            .iter()
            .enumerate()
            .filter(|(i, _)| e.active(*i) == Some(true))
            .map(|(_, &(a, b))| format!("[{},{}]", p.offsets[a], p.offsets[b]))
            .collect::<Vec<_>>()
            .join(",");
        writeln!(out,concat!("{{\"sector\":\"z2-comparison\",\"board\":\"{}\",\"patch_sha256\":\"{}\",",
                "\"protocol\":\"{}\",\"step\":{},\"event\":\"{}\",\"flipped_edge\":{},\"flip_count\":{},",
                "\"odd_offsets\":[{}],\"active_edges\":[{}],\"region_offset\":{},\"radius\":{},",
                "\"all_incident_native_ports\":{},\"cut_count\":{},\"cut_parity\":{},",
                "\"enclosed_count\":{},\"enclosed_parity\":{}}}"),
            c.board,p.digest,c.protocol,e.step_no(),EVENTS[e.event_kind() as usize],edge,e.flip_count(),
            members,active,p.offsets[survey],c.radius,complete,e.cut_count(),e.cut_count()%2,
            e.enclosed_count(),e.enclosed_count()%2).map_err(|x|x.to_string())?;
    }
    Ok(())
}
fn ensemble_run(out: &mut impl Write, p: &Fixture, c: &Options) -> Result<(), String> {
    let mut run = Ensemble::new(
        &p.graph,
        match c.protocol.as_str() { "plasma"=>1, "tracer"=>2, _=>0 },
        c.seed,
        c.pairs,
    )?;
    if let Some(beta) = c.inverse_temperature {
        run.set_inverse_temperature(beta)?;
    }
    for &gateway in &c.closed_edges {
        run.close_gateway(gateway)?;
    }
    for tick in 0..=c.steps.unwrap_or(10) {
        if tick > 0 {
            run.step();
        }
        let cells = run
            .cells
            .iter()
            .enumerate()
            .filter(|(_, v)| **v != 0)
            .map(|(i, v)| format!("[{},{}]", p.offsets[i], v))
            .collect::<Vec<_>>()
            .join(",");
        let fields = run
            .potential
            .iter()
            .map(f64::to_string)
            .collect::<Vec<_>>()
            .join(",");
        let order = join_offsets(p.offsets.iter());
        let from = run
            .last_from
            .map(|i| p.offsets[i].to_string())
            .unwrap_or_else(|| "null".into());
        let to = run
            .last_to
            .map(|i| p.offsets[i].to_string())
            .unwrap_or_else(|| "null".into());
        writeln!(out,concat!("{{\"sector\":\"ensemble-comparison\",\"board\":\"{}\",\"patch_sha256\":\"{}\",",
             "\"protocol\":\"{}\",\"seed\":{},\"pairs\":{},\"sweep\":{},\"carriers\":{},\"net_charge\":{},",
             "\"occupied\":[{}],\"potential_order\":[{}],\"potential\":[{}],\"energy\":{},\"residual\":{},",
             "\"attempts\":{},\"accepted\":{},\"blocked\":{},\"idle\":{},\"rejected\":{},",
             "\"bath_received\":{},\"bath_supplied\":{},\"closed_proposals\":{},",
             "\"last_from\":{},\"last_to\":{},\"last_status\":{}}}"),
            c.board,p.digest,c.protocol,c.seed,run.pairs,run.sweep,run.count(),run.net_charge(),cells,order,
            fields,run.energy(),run.residual(),run.attempts,run.accepted,run.blocked,run.idle,run.rejected,
            run.bath_received,run.bath_supplied,run.closed_proposals,from,to,run.last_status).map_err(|x|x.to_string())?;
    }
    Ok(())
}
fn execute() -> Result<(), String> {
    let mut args: Vec<String> = env::args().skip(1).collect();
    // Help is always available: a shell's LDC_LAW does not apply to it, an explicit --law does.
    let help = args.iter().any(|a| a == "--help" || a == "-h");
    let fallback = env::var("LDC_LAW").ok().filter(|name| !name.is_empty() && !help);
    take_law(&mut args, fallback.as_deref())?;
    if matches!(args.first().map(String::as_str), Some("repair" | "exchange" | "withhold")) {
        return electric_cli::run(&args);
    }
    if args.iter().any(|a| a == "--help" || a == "-h") {
        println!("{HELP}\n\nlss repair|exchange|withhold LEFT_STOCK RIGHT_STOCK [INITIAL_FLUX_THIRDS]");
        return Ok(());
    }
    let c = options(&args)?;
    let raw = match &c.fixture {
        Some(file) => fs::read_to_string(file).map_err(|x| x.to_string())?,
        None => {
            if c.board == "l13" {
                include_str!("../fixtures/l13.patch").to_string()
            } else {
                include_str!("../fixtures/l202.patch").to_string()
            }
        }
    };
    let mut p = fixture(&raw, &c.board)?;
    let mut out = io::BufWriter::new(io::stdout().lock());
    if matches!(c.protocol.as_str(), "gas" | "plasma" | "tracer") {
        ensemble_run(&mut out, &p, &c)?;
    } else {
        parity(&mut out, &mut p, &c)?;
    }
    out.flush().map_err(|x| x.to_string())
}
fn main() -> ExitCode {
    match execute() {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("lss: {e}");
            ExitCode::FAILURE
        }
    }
}

#[cfg(test)]
mod law_tests {
    use super::take_law;

    fn args(list: &[&str]) -> Vec<String> {
        list.iter().map(|s| s.to_string()).collect()
    }

    #[test]
    fn the_default_law_needs_no_option() {
        let mut a = args(&["--board", "l13"]);
        assert_eq!(take_law(&mut a, None), Ok("reciprocal_seam"));
        assert_eq!(a, args(&["--board", "l13"]));
    }

    #[test]
    fn the_option_is_removed_in_both_spellings() {
        let mut a = args(&["repair", "--law", "reciprocal_seam", "1", "0"]);
        assert_eq!(take_law(&mut a, None), Ok("reciprocal_seam"));
        assert_eq!(a, args(&["repair", "1", "0"]));
        let mut b = args(&["--law=reciprocal_seam", "--board", "l202"]);
        assert_eq!(take_law(&mut b, None), Ok("reciprocal_seam"));
        assert_eq!(b, args(&["--board", "l202"]));
    }

    #[test]
    fn the_short_name_and_the_variable_choose_the_law() {
        assert_eq!(take_law(&mut args(&["--law", "v3"]), None), Ok("reciprocal_seam"));
        assert_eq!(take_law(&mut args(&[]), Some("v3")), Ok("reciprocal_seam"));
        // The option wins over the variable.
        assert_eq!(take_law(&mut args(&["--law", "v3"]), Some("v4")), Ok("reciprocal_seam"));
        let refused = take_law(&mut args(&[]), Some("v4")).unwrap_err();
        assert!(refused.contains("no kernel of the law reciprocal_seam_v4 (from LDC_LAW)"), "{refused}");
    }

    #[test]
    fn a_law_without_a_kernel_here_is_refused() {
        for name in ["reciprocal_seam_v4", "v4"] {
            let refused = take_law(&mut args(&["--law", name]), None).unwrap_err();
            assert!(refused.contains("no kernel of the law reciprocal_seam_v4"), "{refused}");
            assert!(refused.contains("node tools/v4.mjs"), "{refused}");
        }
        for name in ["reciprocal_seam_v5", "v5"] {
            let refused = take_law(&mut args(&["--law", name]), None).unwrap_err();
            assert!(refused.contains("no kernel of the law reciprocal_seam_v5"), "{refused}");
            assert!(refused.contains("node tools/v5.mjs"), "{refused}");
        }
        assert!(take_law(&mut args(&["--law", "nope"]), None).is_err());
        assert!(take_law(&mut args(&["--law"]), None).is_err());
        assert!(take_law(&mut args(&["--law", "reciprocal_seam", "--law=reciprocal_seam"]), None).is_err());
    }
}
