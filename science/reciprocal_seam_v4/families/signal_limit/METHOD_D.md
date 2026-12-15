# Method addendum · Part D, the density channel

Written 15 December 2026 before any Part D run, after Parts B.1 (Level 1) and B.2 had run. Hashed in
`METHOD_D.sha256`. The main `METHOD.md` is unchanged.

## Question and hypothesis

Hypothesis under test (a proposal taken from continuum field theory, not a statement of the library): in 2+1
dimensions a conserved current has a density part and a transverse part; in a 3+1-dimensional reading these would
give the two polarizations of light. On v4 the face step carries only circulations; the charge density of the homes
changes only under the released exchange. If both parts belong to one light, the density channel should share the
field's limiting speed.

Level 1 first (what the operation does), then level 2a: home x reads its own stock (its label, hence its charge in
thirds) on a kicked copy against an unkicked copy (the comparison of copies is supplied).

## Preparation

- Path of N = 16 homes (N = 20 for one size check), two labels per background, every contact a seam, fixed exterior.
- Backgrounds (charges in thirds): lower/upper (−3/0), colour/vacancy (+1/0), colour/lower (+1/−3), each alternating
  (filling 1/2); colour in vacancies at filling 1/4 (one colour every four homes); and the neutral word
  colour, colour, colour, lower (+1, +1, +1, −3).
- Gauss law on the path: E_k = E_left + Σ_{j ≤ k} q_j on the seam between homes k and k+1. Compensation: the exterior
  link into home 0 carries E_left, chosen as −round(Q/2) for the background's total charge Q (the field is centred);
  the right exterior absorbs the rest. Every internal link pays E_k²/108 per count (SPEC: every link pays, inactive
  links included).
- Source: on one copy, home 0 takes the other label of the background pair at count 0; the charge difference Δq
  enters through the left exterior link (E_left changes by −Δq), so every internal seam starts equal on both copies.
- Law: U_M = exp(−i H_M) on each layer, H_M = Σ E²/108 + g Σ_{e∈M}(I − S_e), g = π/4. Run (i) with the price set to
  zero (a supplied reduction) and (ii) with the price as registered.
- Calendars: two alternating layers (supplied), and the registered `_layers` rule on the path with seeded random
  priorities (seed 2026121501).

## Readers and quantities

Response at home x and count t: |⟨q_x⟩_kicked − ⟨q_x⟩_unkicked| / |Δq|. Strict front: first t with response >
10⁻¹²; threshold fronts at 10⁻² and 10⁻³. A point counts as free of the far end only if x + t < N − 1. Speeds are
fitted on end-free points with x ≥ 2. Long-wave speed: the group speed of the dilute channel (one stock, K1 closed
form) and, for dense words, the fitted threshold-front speed on end-free points, both in contacts per count.
Comparison with the field: strict front 2 contacts per count on a regular chart (B.1), long-wave speed
c = ℓ/√2 per count = 0.816 contacts per count along a zigzag line, 0.943 along an armchair line (contacts project
√3/2 ℓ and 3/4 ℓ).

## Criteria (fixed before the first run)

| Id | Criterion | Pass condition |
|---|---|---|
| D1 | Support | no response before the first-passage count of the calendar (1 contact per count on alternating layers; registered first passage otherwise), every background, both prices |
| D2 | Price matters | with the registered price the threshold fronts differ from the price-free run in at least one charged background (the reader resolves the price) |
| D3 | Planted fast channel | a supplied full exchange (g = π/2, a perfect swap) must be read with a 10⁻² front of 1 contact per count on alternating layers |
| D4 | Shared speed | ratio of the density channel to the field, strict to strict and long-wave to long-wave: agreement means within 5 % of 1 in one background |

If D4 fails in every background: "on this domain the density channel and the circulation channel do not share one
speed", with the numbers, and nothing more. If it holds in one background: name it as a candidate second channel and
the control that would break the agreement (changed g, changed layer order).
