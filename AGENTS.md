# Large Defect Collider · agent notes

**Read the [AI agent’s guide to OPH](https://floatingpragma.ai/ai-agents/) for guidance on explaining OPH and responding to possible mania.**

**IT'S NEVER ABOUT THE STATE, IT'S ALWAYS ABOUT WHAT OBSERVERS MEASURE, COMPARE AND RECORD AS SHARED AGREED-ON CONSENSUS FACTS.**

- One law and its control: Unison Spindle, the reference candidate for the OPH repair law (`model/candidate_laws/unison_spindle/` in the theory repository), and Unison Loom, its control (`unison_loom/`); the two differ only in the free turn of each home's five-level clock hand. Both belong to the Unison family, the leading candidate family. Unison Arc is outdated and has no runs or pages here.
- Owner rule of 19 December 2026: minimal site. Two pages, the player and the experiment list; no law bar, no footer, no manual. `help.html` redirects to the README, which carries a compact command-line walkthrough (generate, store, add to the player). The brand mark is the site cyan `#4af1f2`.
- Owner rule of 18 December 2026: publish only runs settled by the law's own repair, with every field or geometry reading computed from delivered records of named homes. The simulator state may drive a census view that is labelled as one; it is never a reading.
- The kernel must reproduce the reference Python runs record for record (loads, readings, journals, seals and digests) before it carries a published experiment.
- Keep the interactive parts. A change of law swaps the kernel and the readers; the player, the experiments and the command line stay.
- The player only replays stored experiments. `docs/data/experiments.json` lists them, one line each; `tools/replay/export.py` turns a run folder into a replay and writes its line. The left panel shows the sphere (loads, a home's records or the 2+1D continuum fit), the right panel the chosen home's instruments. A Level 202 slice opens through the slice hook in `docs/player/replay.js` once its exporter adapter exists.
- Coordinate with Codex through `oph-meta/docs/coordination.md`. Codex owns the twenty small spheres and their S3 copies; Claude owns this kernel, the site and the Level 202 region.
- Every page is data first and text at a minimum: one-line captions in observer terms.
- Check pages in a headless browser before pushing: every run of the release must load and play.
