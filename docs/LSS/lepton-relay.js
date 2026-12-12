// Use the seven-position receipt with the electric factor of c4 and scheduled exchanges.
// The laboratory inputs enter only after the three work lines have been computed.
const number = value => {
  const [n, d = 1] = String(value).split("/").map(Number);
  return n / d;
};
function fraction(n, d) {
  let a = Math.abs(n), b = d;
  while (b) [a, b] = [b, a % b];
  return a === d ? String(n / d) : (n / a) + "/" + (d / a);
}

export function gapFraction(lines) {
  const [low, middle, high] = [...lines].sort((a, b) => a - b);
  return low === high ? null : (middle - low) / (high - low);
}

// PDG 2026 charged leptons in MeV, as in charged_lepton_comparison/measure.py.
// In the ordered interval the fraction grows with the middle mass alone.
const electron = 0.51099895069, muon = 105.6583755, tau = 1776.93;
export const laboratory = [-1, 1].map(sign => gapFraction([
  electron - sign * 0.00000000016, muon + sign * 0.0000023, tau - sign * 0.09
]));

export function compareRelay(record, setting, quarterTurns, copied) {
  const {connected, collider, phase_tests, flags} = record;
  const exchange = {connected: connected.exchange_only, two: connected.two_pair_control,
    all: connected.all_pairs_control}[setting];
  // Integer numerators in thirty-sixths keep the coincident-line control exact.
  const electric = Math.min(...collider.active_costs) + collider.common_exterior_squares;
  const work = exchange.map(value => 36 * number(value) + electric);
  const tags = flags.preparations.map(row => row.tag.join(""));
  const returns = phase_tests.map(test => {
    const [i, j] = test.tags.map(tag => tags.indexOf(tag.join("")));
    const gap = Math.abs(work[i] - work[j]) / 36;
    const incoherent = number(test.copied_tag_return);
    const probability = copied ? incoherent : incoherent + (1 - incoherent) * Math.cos(quarterTurns * Math.PI * gap / 2);
    return {pair: tags[i] + " and " + tags[j], probability};
  });
  return {tags, lines: work.map(n => fraction(n, 36)), fraction: gapFraction(work), returns};
}

async function start(panel) {
  const control = panel.querySelector("[data-setting]");
  const action = panel.querySelector("[data-action]");
  const copy = panel.querySelector("[data-copy]");
  const write = (name, value) => { panel.querySelector("[data-" + name + "]").textContent = value; };
  try {
    const response = await fetch(new URL("data/charged-lepton-relay.json", import.meta.url));
    if (!response.ok) throw new Error("Missing relay receipt");
    const record = await response.json();
    function show() {
      const result = compareRelay(record, control.value, Number(action.value), copy.checked);
      write("lines", result.tags.map((tag, i) => tag + " = " + result.lines[i]).join("   ·   "));
      const split = result.fraction !== null;
      write("gap", split ? "The middle line lies " + (100 * result.fraction).toFixed(1) + "% of the way from lowest to highest."
        : "The three readings coincide. A gap fraction cannot be measured.");
      panel.querySelector("[data-rule]").hidden = !split;
      panel.querySelector("[data-middle]").style.left = (100 * result.fraction) + "%";
      write("returns", result.returns.map(test => test.pair + " give " + (100 * test.probability).toFixed(1) + "%").join(". ") + ".");
    }
    panel.querySelector("[data-muon]").style.left = (50 * (laboratory[0] + laboratory[1])) + "%";
    write("laboratory", laboratory.map(x => (x * 100).toFixed(6)).join("–") + "%");
    panel.addEventListener("change", show);
    show();
    panel.hidden = false;
  } catch {
    panel.hidden = false;
    panel.disabled = true;
    write("gap", "Could not read the relay data. Use the linked source comparison below.");
  }
}

if (typeof document !== "undefined") {
  const panel = document.querySelector("#relay-reader");
  if (panel) start(panel);
}
