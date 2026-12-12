// Replay the full joint distributions. Randomized sharp launches give I/3.
const panel = document.querySelector("#registration-reader");
const [action, left, right] = panel.querySelectorAll("select");
const message = panel.querySelector("output");
const cables = ["ABC", "ACB", "BAC", "BCA", "CAB", "CBA"];
const index = [0, 1, 2];
const transpose = M => index.map(i => M.map(row => row[i]));
const times = (A, B) => A.map(row => transpose(B).map(col =>
  row.reduce((sum, x, i) => sum + x * col[i], 0)));
const percent = x => (Math.abs(x) * 100).toFixed(2) + "%";

function calibrate(p, code) {
  const leads = [...code].map(c => "ABC".indexOf(c));
  const pilot = leads.map(i => p[i]);
  const sorted = index.slice().sort((a, b) => pilot[b] - pilot[a]);
  const order = [sorted[0], sorted[2], sorted[1]];
  const row = order.map(i => pilot[i]);
  const P = index.map(k => index.map(j => row[(j - k + 3) % 3]));
  // PP^T acts by 1 on constants and d on zero-sum contrasts.
  const d = (3 * row.reduce((s, x) => s + x*x, 0) - 1) / 2;
  if (d < 1e-8 || new Set(pilot).size !== 3) throw Error("Ambiguous pilot");
  const inverse = transpose(P).map(r => r.map(x => (x - (1 - d) / 3) / d));
  return {leads, order, inverse, pilot};
}
function paint(selector, values) {
  const cells = panel.querySelectorAll(selector + " td");
  cells.forEach((cell, i) => {
    const value = values.flat()[i];
    cell.textContent = percent(value);
    cell.style.backgroundColor = "rgba(91, 221, 142," + (0.34 * Math.abs(value)) + ")";
  });
}

try {
  const response = await fetch(new URL("data/lepton-registration.json", import.meta.url));
  if (!response.ok) throw Error("Receipt unavailable");
  const {probabilities, tests} = await response.json();
  for (const select of [left, right]) {
    for (const code of cables) select.add(new Option(code, code));
  }
  right.value = "BCA";
  function render() {
    const X = calibrate(probabilities[0], left.value);
    const Y = calibrate(probabilities[1], right.value);
    const {joint} = tests[action.value];
    const raw = X.leads.map(i => Y.leads.map(j => joint[i][j]));
    const aligned = X.order.map(i => Y.order.map(j => raw[i][j]));
    const D = times(times(transpose(X.inverse), aligned), Y.inverse);
    paint("[data-pilots]", [X.pilot, Y.pilot]);
    paint("[data-tags]", D.map(row => row.map(v => 3*v)));
    const match = raw.reduce((s, row, i) => s + row[i], 0);
    const retained = D.reduce((s, row, i) => s + row[i], 0);
    const text = {
      delivery: "All three labels survive.",
      transposition: "Labels 1 and 2 switch places.",
      location_copy: "Each label gives all three outcomes equally often."
    };
    message.textContent = "Matching cable numbers " + percent(match) +
      ". Same label after calibration " + percent(retained) + ". " + text[action.value];
  }
  for (const select of [action, left, right]) select.addEventListener("change", render);
  render();
} catch {
  for (const select of [action, left, right]) select.disabled = true;
  message.textContent = "Calibration unavailable. The record download contains all three tests.";
}
panel.hidden = false;
