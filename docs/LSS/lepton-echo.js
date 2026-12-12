// The two comparisons share a charge and detector. Only the second circuit's
// reference changes. Work was tested separately on the original setup.
const panel = document.querySelector("#lepton-echo-reader");
const select = panel.querySelector("select");
const output = panel.querySelector("output");
try {
  const response = await fetch(new URL("data/lepton-echo.json", import.meta.url));
  if (!response.ok) throw new Error("Echo comparison unavailable");
  const {trials: {charged}} = await response.json();
  const display = () => {
    const original = select.value === "colour";
    const phase = original ? charged.phase : charged.neutral_reference_phase;
    const clicks = original ? charged.ports_by_tag.map(row => row[0]) : charged.neutral_reference;
    const [low, mid, high] = [...clicks].sort((a, b) => a - b);
    // The receipt gives ratios before rounding only for the original setting.
    const ratios = original ? charged.bright_ratios : [mid / low, high / low];
    output.textContent = `The phase is ${phase.replace("-", "−")} radians. The three tags give bright clicks in ${clicks.map(p => (100 * p).toFixed(4) + "%").join(", ")} of trials respectively. From rarest to most frequent the ratio is 1 : ${ratios.map(r => r.toFixed(3)).join(" : ")}.`;
  };
  select.addEventListener("change", display);
  display();
} catch {
  select.disabled = true;
  output.textContent = "The detector readings could not be loaded.";
}
panel.hidden = false;
