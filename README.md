# Large Defect Collider

**Unison Arc is the reference candidate for the repair law of Observer Patch Holography.** The Collider plays complete spheres that the law's own repair settled and shows what the native observers on them record. Unison Arc is the reference member of the Unison family of repair laws, our leading candidate family. In these laws observers reconstruct a quantum field in two space dimensions and one time from their own records, and a reconstruction of de Sitter space with gravity has been shown only conditionally. Other laws are under investigation. The final law, the one that unifies the theory and discharges all premises, has not been found.

[Open the Collider](https://ldc.floatingpragma.ai/) · [Experiments](https://ldc.floatingpragma.ai/experiments.html) · [Manual](https://ldc.floatingpragma.ai/help.html) · [The law](https://github.com/FloatingPragma/observer-patch-holography/tree/main/model/candidate_laws/unison/round_screen) · [The theory](https://github.com/FloatingPragma/observer-patch-holography)

## What the site shows

| View | What it shows | Where the readings come from |
| --- | --- | --- |
| [Native screen](https://ldc.floatingpragma.ai/) | The load of every home after each pass, until no vacancy and double remain together | The comparison codes that every home committed, in `home.json`. A census over all homes, which no single observer holds |
| [Observer records](https://ldc.floatingpragma.ai/?mode=observer) | What one named home has received by each of its own versions: the ball of homes within as many contacts | The same codes, delivered one contact per version |
| Rate readings | The rate readings on the three corners of each home, on a logarithmic scale | The meter columns of `pass.npz` |
| Field description | Five zonal profiles of the rate and closing-pin readings, one fitted frequency each, with the error on the writes held back | `result.json`, computed from the sealed inboxes of home 0 and the last home |
| [Experiments](https://ldc.floatingpragma.ai/experiments.html) | The twenty settled spheres with their files and checksums | The release manifest |

## The rule for this site

Only runs in which the law's own repair settled the sphere, and in which every field reading is computed from the records that named homes received on that settled sphere. The simulator state serves the census views and the audit, and it is never presented as a reading. Before playing a run the page checks the SHA-256 of the release manifest, of the run's home records and receiver result, and of the comparison stream.

## Data

Release `20261218-spectra-v1`: Levels 0 to 4, 20 to 5,120 homes, four seeds per level, each with one recorded impulse of 2¹⁸ at the first corner of home 0. Top manifest SHA-256 `a16924a79d171568b4d6d84876bbc6272068f22a7ab90d16cfe354e6851d75c8`, served from `https://dovybzrnzxfo1.cloudfront.net/local-replays/unison-arc/20261218-spectra-v1/`. [Data page](https://floatingpragma.ai/experiments/lss202-data.html)

## Run locally

~~~sh
git clone https://github.com/muellerberndt/large-defect-collider.git
cd large-defect-collider
python3 -m http.server 8080 --directory docs
~~~

Open `http://localhost:8080/`. The pages need no build step and read the runs from the public archive. A replay folder with `home.json` and `pass.npz` opens from your own computer through **Replay from this computer** in the run list.

## Layout

| Path | Contents |
| --- | --- |
| `docs/index.html`, `docs/experiments.html`, `docs/help.html` | The player, the list of runs and the manual |
| `docs/arc/` | The browser modules: the screen geometry, the record readers, the sphere view, the player and the field plots |
