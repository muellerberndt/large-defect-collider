# Independent scientific and replay review

Review date: **2026-12-08**. Reviewed LDC checkout: **`99e95f015a4f9751683e4ab60bfeb6d01fac87b4`**. The precise artifact and executed-source bytes are bound below; the repository head alone does not identify these new research files.

## Decision

**PASS for the stated finite-source classification, conditional detector construction, and retained computational records. HOLD for completing OpenWave row 1.** No blocking mathematical or implementation error was found within the scope asserted in [REPORT.md](REPORT.md), [proof.md](proof.md), and [classification.md](classification.md).

This is a source/code review with separately executed replays and an additional direct symbolic reconstruction. The evidence is computational and conditional on the declared source. It is not an independent acquisition of a physical electric phase or an external experimental replication. Independence between calculation routes is described explicitly below.

The report correctly keeps three distinct statements separate:

1. The registered electric implementation has an explicit charge table and exact whole-unit results on its stated domains.
2. The new five-word echo can expose an otherwise hidden local load offset **if the proposed electric phase is physically attached to that source**.
3. Integer topological charge, with the required correspondence on every admitted daughter sector, has not been established by this package.

The local Reciprocal Seam assessment therefore remains **Partial**. The official upstream M10 entry is a separate pinned-candidate record and remains **not yet tested (🚧)**. This review neither requests nor authorizes a standing, grade, source-law, archived-record, or upstream-pin change.

## Scientific findings

### 1. The charge classification is complete for the inspected menu

The supplied raw census contains 147 native input/operation columns with 153 nonzero terms, together with 49 joined-write columns and 102 terms. For additive stock charges, their conservation equations have rank one:

\[
q_v+q_{\rm double}=q_u+q_d.
\]

After vacancy zero, equal colour charges, and a unit weak gap, the family is correctly reported as

\[
q(c,t)=(0,c,c,c,t,t-1,2t-1).
\]

The reduction to \(q_0+tN\) needs the additional condition \(c-t=1/3\). Keeping the second parameter explicit is essential: the strict pair experiment contains no colour coordinate and cannot fix it.

The four-setting regression has full rank and correctly recovers the implemented assignment, including gain and a difference-record intercept. All 149 held terms and the 36 synthetic controls pass. This identifies the shipped electric lift; it does not derive it from the material coefficients. Direct source inspection confirms that `src/electric.rs` declares `CHARGE_THIRDS` and computes the field increment by subtracting the corresponding entries. The report does not confuse recovery of that implementation with an independent topological origin of charge.

The two half-charge comparison laws are also distinguished correctly. Pure hypercharge gives a literal whole-to-two-halves assignment before weak-gap calibration. The normalized load-offset example has half-unit currents but a changed source charge; it is not the same literal decay. Neither is reported as an event observed under the registered electric law.

### 2. The fixed-load limitation and its scope are correct

When \(N=nI\), adding \(tN\) changes the electric phase by a scalar. That scalar cancels in every conditional density operator, including operators correlated with an untouched reference. Induction on a classical record history then gives equality of every complete adaptive journal law, with refusals retained.

The proof correctly excludes coherent control of the operation and visits to different local loads from this restricted result. It also does not assert equivalence of the complete differently dressed electric laws. Absolute current labels and unchanged-flux predicates may change under \(q_0+tN\). This distinction prevents an overbroad observational-equivalence claim.

### 3. The five-word echo is a valid constructive result

Let \(b\) be the normalized blank input and \(\beta\) its normalized four-term strict write, with \(\langle b,\beta\rangle=0\). Then

\[
J_b=I-(b-\beta)(b-\beta)^*
\]

is an involution because \(\|b-\beta\|^2=2\). It exchanges \(b\) and \(\beta\) and fixes their orthogonal complement. Its nontrivial support is exactly the blank word and the four strict output words. Thus its construction does not require the other 48 joined-write columns. The surrounding full work bay supplies a separate comparison and the already specified reader implementation.

On the pair code, the strict singlet maps to the blank source of endpoint load \(n=0\) or \(2\); its orthogonal component stays written with endpoint load one. Consequently the stronger polynomial identity is

\[
J_b z^{N_a}J_b V
 =V\big[z^nE+z(I-E)\big].
\]

This is equality before compression, so it also proves zero leakage. At \(z=-1\), it gives \(J_b(-1)^{N_a}J_bV=-VX\). At a candidate full electric turn, it yields the stated same-bit probability \(\cos^2(\pi t)\).

In addition to rerunning the package's two exact routes, this review rebuilt a separate **five-dimensional** matrix directly from the two exported strict native columns. It used only their four signed half-amplitudes, the two released stock labels, and endpoint loads. It imported neither the JavaScript matrix implementation nor the package's SymPy reconstruction. Both orientations and both endpoints satisfied the polynomial identity symbolically. This confirms that the detector's essential proof does not depend on a 49-column extension.

The full-turn zero/half comparison has total-variation distance one. Publishing the phase outcome first leaves four nonzero histories of weight one quarter, so it removes the discrimination. Both launch bits obey the exact result; retaining the launch label is necessary. The integer-offset alias is real, not a software defect. The numerical residual of about \(7.5\times10^{-33}\) for that alias is consistent with the exact zero predicted by the formula.

The echo is a compiled, commissioned operation. Algebraic availability of this echo is not evidence that the inserted phase has acquired a native electric coupling. The report states this limitation prominently and does not infer a measured charge from a gate programmed with that charge.

### 4. The topological obstruction is appropriately limited

The flux and phase projections generate the full pair algebra \(M_2\). The booked exchange satisfies \(SPS^*=I-P\), so the two rank-one projections represent the same unrestricted \(K_0(M_2)\) class while their **local** electric labels differ. Their total pair charge does not differ. Thus the proposed unrestricted matrix-algebra invariant cannot determine local charge.

This does not exclude a relative invariant retaining the cut or boundary, a compact physical character, or another source-selected topological construction. Multiplying the electric observable by a positive scalar also leaves its nonzero spectral projector unchanged; nonprojectivity of \(P/2\) does not exclude a sharp half-valued charge observable. Both qualifications in the proof are necessary and correct.

### 5. The remaining completion theorem is conditional

A single-valued physical circle character with independently established correspondence

\[
\chi_q(e^{i\phi})=e^{i(q/e)\phi}
\]

does imply \(q/e\in\mathbb Z\). Together with charge conservation and cut correspondence on each admitted isolated daughter, this excludes two isolated half units. The theorem is sufficient, but its operational antecedent has not been acquired here.

A channel's return after a full turn cannot by itself establish that antecedent: a scalar phase may be hidden. The report also correctly distinguishes the physical circle's normalization from arbitrary dial settings and retains the global-group/colour-singlet qualification. Neither a trace-free matrix convention nor the assigned stock alphabet closes these gaps by itself.

## Verification performed

All three commands completed successfully in read-only verification mode:

```sh
node science/row1_charge_attachment/study.mjs --verify
node science/row1_charge_attachment/echo_exact.mjs --verify
python3 science/row1_charge_attachment/charge_audit.py --verify
```

Review runtime: Node **v24.22.3**, Python **3.12.16**, SymPy **1.14.0**. No receipt was regenerated by this review.

| Evidence | Independently replayed result |
|---|---:|
| Complete numerical fixed-load journals | 72 panels; 1,944 terminal branches |
| Echo and dephasing numerical journals | 168 panels; 2,016 terminal branches |
| Changed-gap sensitivity journals | 2 controls; 108 terminal branches |
| Complete retained numerical total | 4,068 terminal branches |
| Maximum scalar-offset complete-record difference | \(2.220446049250313\times10^{-16}\) |
| Maximum echo probability discrepancy | \(1.1102230246251565\times10^{-16}\) |
| Exact source cases | 12 |
| Exact coherent / dephased terminal branches | 96 / 192 |
| Exact triplet nulls | 12 |
| Exact half-offset discrimination probability | 1 |
| Exact source-code leakage | 0 |
| Independently reconstructed conservation rank | 1 |
| Independent normalized charge parameters | 2 |
| Held native terms / gain-and-intercept controls | 149 / 36 |

The numerical receipt retains explicit refusal branches, including nonzero refusals, and uses the specified software tolerance only for numerical density/probability fields. Discrete journal fields and source hashes are exact. The exact pointer/read/reset route is granted-operation algebra; it does not simulate a new acquisition of missing booking or electric-phase resources. The numerical route separately retains admission outcomes.

The two exact routes are independent in a specific sense. The JavaScript route uses exact full-bay matrices and the compiled pointer/read/reset operation, bypassing the compressed numerical runtime, but shares the source compiler and exact matrix library. The Python route reconstructs the matrices from exported source coefficients and checks the entire polynomial in \(z\), bypassing those JavaScript matrices. Both intentionally target the same shipped kernel/source coefficients. Agreement is evidence for the finite implementation and theorem; it is not independent evidence that the chosen native law describes physical electric charge.

The checked observer mounts agree with the corrected report: owner **1, gateway slot 2**, and owner **66, gateway slot 0**, source service rank **12**. These are regenerated source receipts with fresh commissioned preparations. The service rank is not elapsed time. No new Lean theorem is claimed or verified by this package.

## Full-row HOLD conditions

The row must remain open until evidence supplies the following missing premises in the claimed domain:

1. **Actual electric coupling:** establish that the local operation during the echo is the source's physical electric phase and connect its reference to the independently identified cut/current readout.
2. **Unit and assignment:** establish the physical compact period and elementary normalization, the absolute charge assignment and colour normalization; retain integer aliases until an independent constraint or appropriate comparison resolves them.
3. **Topological and sector coverage:** establish the compact character or equivalent localized invariant, with the same charge correspondence on every admitted isolated daughter sector covered by the no-half-splitting assertion.

The supplied detector materially reduces the apparatus needed for one missing comparison. It does not settle these remaining premises. No full-row acceptance is supported by the reviewed artifacts.

## Exact artifact binding

Hashes below are SHA-256 of the reviewed files. Paths in the first table are relative to `science/row1_charge_attachment/`. The manifest is generated after this review and is intentionally not included in its own dependency chain. Any change to these bytes requires a scoped re-review of the affected claim and re-execution of the corresponding verifier.

| Artifact | SHA-256 |
|---|---|
| [REPORT.md](REPORT.md) | `0b80c9139a11907cfdb934dc4cc12cd68f9ec5a16b9e6c4644c4c7b19a76d236` |
| [proof.md](proof.md) | `676580f15d8d5e66d423707bb0506882750036ed3b6a285fb867b005762edadd` |
| [classification.md](classification.md) | `9e8122a2218e0745a3bcfe41a163f475be62624e0cf1ed6dd5fbef11efe43865` |
| [DESIGN.md](DESIGN.md) | `7fbd36f2e79c107805ddbc1a034dc0436aaea7ff55243a02d806f7a5681ce5fe` |
| [protocol.json](protocol.json) | `a54b930cd15cc9905f46f80702e008d2a13121215ee4d788f73ef3908aba72e8` |
| [study.mjs](study.mjs) | `e8f4f6503e6de2fc0198d80e190857af99401ee84cfaf1ed495a5c2716a9dcc4` |
| [result.json](result.json) | `fdc7b49bb9d6495bbe54d708fd1771203f0c8ffbaf93c765feb9aa3682e3fd22` |
| [records.json.gz](records.json.gz) | `52c579625dae909ee9b3dba8391e78730859c62b2ad922fc4f07cdb96c2682b2` |
| [echo_exact.mjs](echo_exact.mjs) | `6d2219fe80341801d1dfd15ee88f254be5ff045f8eb137f0142fef31ee41b8ea` |
| [echo_exact.json](echo_exact.json) | `0718c8ec4b8b25ed4a09d5dae0f5cf30bed7a8e5ebb218df9f4e4cfa6e55fefc` |
| [charge_audit.py](charge_audit.py) | `f226a8b602b090498fd152964da4153ba2f16becee4251c028c5afc1397a2c06` |
| [charge_audit.json](charge_audit.json) | `799b036ca3df94b5ae91afa060a0eade2c6f7616469ce8d0755f1223ec4cd8d4` |
| [export_source.mjs](export_source.mjs) | `d21f7814f16e944356818b3da7fde32519ad40d421561379e0aac450c947657e` |
| [source_terms.json](source_terms.json) | `1dfb1019c2863fdb6d3dbefdb87d45dfc8bfd5dff9b03ab1b9d9cc1b630b5fe1` |

The following executed-source paths are relative to the LDC root. They separately bind the checked implementation behind the new research files.

| Executed source | SHA-256 |
|---|---|
| `src/electric.rs` | `000560947db08f7aaa06d698092c4b775c3e9f0c7b138b739610e3193c139c28` |
| `docs/LSS/electric-field.js` | `6ce1b645705dfc526f1aaf113cae019658b14aa7c821b0f57c1e810334f434c6` |
| `docs/LSS/work-bay.js` | `abfa5923c5220871ef23eeda3f6d88d944118a27357dccba313391328d6d8f9f` |
| `docs/LSS/work-bay-runtime.js` | `c9155b8d08f04e12f94aed70554b66ece2add516bc779e19444f8a28ba5c248a` |
| `docs/LSS/engine/lss.wasm` | `2942b3a5d670dceea255782c1ec41f2b06817da0b794d75f14c83c35918f5916` |

The implemented electric-law provenance pin is `161baf823dbdb809627b254cf5c2020964460dc2`. The contextual OPH and OpenWave pins used by the report are respectively `9092e32f1e463289b8ce44b20247c350cd81275d` and `a592cc61258c1f786aa7d8ceec5b17746bc5de3f`. These provenance references do not substitute for the file hashes above.
