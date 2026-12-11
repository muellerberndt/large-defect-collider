// Display the exact receiver comparison from the balanced Level 202 replay.
const panel = document.querySelector("#lepton-pair-reader");
if (panel) {
  const output = panel.querySelector("output");
  const select = panel.querySelector("select");
  try {
    const response = await fetch(new URL("data/charged-lepton-identification.json", import.meta.url));
    if (!response.ok) throw new Error("Receiver table unavailable");
    const {preparations} = await response.json();
    const display = () => {
      const row = preparations[select.value];
      const [first, second, third] = row.probabilities_receiver_1_2_3_finds_one_neutral;
      output.textContent = `Neutral detection probabilities are ${first} at the first receiver, ${second} at the second and ${third} at the third. The first pair gives an odd exchange with probability ${row.pair_12_odd_exchange_probability}.`;
    };
    select.addEventListener("change", display);
    display();
    panel.hidden = false;
  } catch {
    select.disabled = true;
    output.textContent = "The receiver table could not be loaded.";
    panel.hidden = false;
  }
}
