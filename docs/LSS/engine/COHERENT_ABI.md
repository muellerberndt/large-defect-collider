# Coherent work-code accelerator, ABI 1

The Rust implementation in `src/coherent.rs` applies a supplied complex
two-level operator to a pair with an untouched reference. The source-derived
write, echo, guard, code and reader definitions remain in the exact work-bay
compiler. Its intertwining/reset certificate justifies executing the code
action. This ABI supplies numerical linear algebra and introduces no repair
law, projector, clock rate, sample selection or physical identification.

The exports are additive. `electric_abi_version()` and the existing engine
ABI remain version 1. Check `coherent_abi_version() === 1` before using the
new functions. The public adapter is `PairBackend` in
`../work-bay-runtime.js`; experiments normally use `UnifiedInstrument`, which
owns preparation, complete selective branches and immutable journal records.

## Data convention

Let `r` be the reference dimension. Index a pair/reference basis word by
`a*r+u`, where `a` is 0 or 1 and `0 <= u < r`. A complex matrix is row major,
with each entry stored as consecutive real and imaginary `f64` values.

- The supplied operator has 8 values, representing a 2 by 2 complex matrix.
- Input and output densities each have `8*r*r` values.
- The output is `(A tensor I_r) rho (A† tensor I_r)`, with its absolute
  subnormalized weight. The reference coherences are retained.
- The implementation supports `1 <= r <= 256`. Call
  `coherent_pair_max_reference_dim()` to obtain the limit.

The raw ABI also accepts complex matrix units for complete-channel checks;
the public instrument separately validates physical preparations. No output
is renormalized, clamped or traced over its reference.

## Single operation

| Export | Contract |
|---|---|
| `coherent_pair_reserve(r)` | Allocate the workspace; return 0 on success. Reusing the same `r` preserves the existing buffers. An invalid or failed reservation preserves the prior workspace. |
| `coherent_pair_buffer_f64_len()` | Return the number of values in each density buffer, or zero before reservation. |
| `coherent_pair_operator_ptr()` | Pointer to the 8-value operator buffer. |
| `coherent_pair_input_ptr()` | Pointer to the input density buffer. |
| `coherent_pair_output_ptr()` | Pointer to the separate output density buffer. |
| `coherent_pair_apply()` | Validate finite inputs, calculate the complete action and publish the output only on success. |
| `coherent_pair_trace()` | Real trace of the last published output; NaN before reservation. |

Pointer getters return zero before reservation. Obtain fresh typed-array
views after a reservation, since WebAssembly memory may grow. Copy the
output before another operation uses the shared scratch workspace. The
public JavaScript adapter does both. Calls are synchronous and the workspace
belongs to one module instance; independent workers use their own instances.

## Coherent command segments

`coherent_pair_sequence_reserve(count)` allocates a buffer for `count`
operators, each using the same 8-value convention. The limit returned by
`coherent_pair_max_sequence()` is 65,536. Write commands in execution order
to `coherent_pair_sequence_ptr()`, then call
`coherent_pair_sequence_apply()`. The module composes
`A_last ... A_first` and applies that operator to the input once.

This batching returns the final density of a segment with no intervening
read. The caller retains the control tape. It does not produce intermediate
measurement results, controller-work readings or per-pulse energy budgets.
Protocols requiring those records execute and account for the individual
operations. A recorded flag is never reinterpreted as a private coherent
control by this optimization.

## Errors

| Return | Meaning |
|---|---|
| `0` | Success. |
| `-2` | Invalid dimension, sequence length or buffer shape. |
| `-3` | No workspace has been reserved. |
| `-4` | Nonfinite input or numerical overflow. |
| `-5` | Allocation failed. |

Failed operations preserve the last published output. Scratch calculations
may change internally; no partial result is returned as a successful
operation. Input density buffers are never changed by an apply call.

## Acceptance and performance

`tools/verify-coherent-wasm.mjs [module.wasm]` compares the compiled module
with independent dense complex Kronecker multiplication. It covers 160
complex matrix units, 35 correlated-reference cases, Bell read branches,
absolute weights, command order and a 1,024-operation coherent segment.
Invalid-input controls check that errors retain the previous output.
The Rust module has additional native unit tests.

`tools/benchmark-work-bay.mjs --wasm module.wasm --output result.json`
compares the actual public JavaScript and WebAssembly adapters on identical
numerical inputs. Its five-round medians include transfer and output-copy
costs; timings depend on the host and are not acceptance thresholds.
The exact symbolic compiler is a separate correctness oracle, not one side
of that numerical speed comparison.

The public adapter's `auto` mode reports `hybrid`. It keeps individual
operations with reference dimension below 8 in JavaScript and uses WASM for
larger references or coherent segments of at least 32 operators. Named
`js` and `wasm` modes remain available for parity checks and measurements.
This crossover avoids the observed bridge overhead on tiny operations;
it is an implementation choice, not a physical threshold or a guarantee
about every browser's timing.
