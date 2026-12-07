# Deployed unified instrument: live check

The [public player](https://ldc.floatingpragma.ai/?experiment=work-bay) was
inspected after GitHub Pages deployed commit
[`54d7f0c595e0fd2eb894d407ac59915dbd665d00`](https://github.com/muellerberndt/large-defect-collider/commit/54d7f0c595e0fd2eb894d407ac59915dbd665d00)
on 7 December 2026. The interface exposes 14 stages, labels its records
as calculated readings of specified coherent apparatus, and provides the
complete instrument download.

![Deployed unified coherent instrument](player.jpg)

The browser-generated [complete export](live-export.json.gz), losslessly
compressed, retains both Level 2 source endpoint records, all 27 complete
read/refusal branches, all 256 simulated three-record draw histories and
all 1,536 controlled-response pulses. The deliberately refused appointment
is present. Its shared fields agree with the independently retained
`instrument-record.json`; the only discrepancy is 3.55 × 10⁻¹⁵ in the
displayed modular clock parameter. No history or outcome is discarded.

The [deployment receipt](receipt.json) binds the screenshot and export
bytes, the canonical-record comparison and the exact deployment identity.

| Gate | Result |
|---|---|
| [Pre-merge CI](https://github.com/muellerberndt/large-defect-collider/actions/runs/47813646223) | 58 core checks passed, zero failed or skipped; 74 browser pages/replays/links, zero problems |
| [Pages deployment](https://github.com/muellerberndt/large-defect-collider/actions/runs/47817018413) | Build, status and deployment jobs succeeded; build version is the merge commit above |
| Live browser | New player loaded; exported record downloaded and checked against the retained canonical computation |

This is deployment and software-output verification. The archive source,
specified controls and seeded simulated draws keep the evidence scope
shown by the player and described in the [implementation report](../REPORT.md).
