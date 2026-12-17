# Holographic world in Reciprocal Seam v5

[Open the player](https://ldc.floatingpragma.ai/v5/?mode=world) or choose **Holographic world** on the v5 player. Save readings exports the selected instrument, run, local count and numerical comparison. Copy link restores the controls. The browser uses [public projections](../../docs/LSS/data/reciprocal_seam_v5/world/) only. The native player is a separate instrument.

## 2a and 2b · Named replays

Choose **Holographic world → Replays**. Each [named experiment](https://ldc.floatingpragma.ai/v5/?mode=world&view=replays) has a direct link below the player. Try [The third observer](https://ldc.floatingpragma.ai/v5/?mode=world&view=replays&study=third-observer) or [Five positions](https://ldc.floatingpragma.ai/v5/?mode=world&view=replays&study=five-positions). Copy link retains the launch, reporting detectors, observer, chart, selected position and count. Save readings includes the measured openings, inferred launch, simulated trial counts, forecast, control and spatial probabilities. Anyone can check the comparison without knowing the simulator's internal labels.

1. In the first region, D0 recorded +1 in thirds and D1 and D2 recorded zero. Every enrolled exit ended at a double. The seven observer views locate each position separately in all four charts. Change **Observer** or **Receipt chart** and select any detector to inspect its coordinates.
2. Choose **Recorded start** for the sharp archived profile or a **Preparation** with the same two initial probabilities, 80% and 20%, and a relative phase. **Launch pair** selects an adjacent point where there is a choice. All continuing turns are simulated. The [field calculation](../../docs/LSS/v5-world-release.js) activates all eligible contacts with fixed exterior and no further preparation. Marker size shows detection probability. The trails follow the mean position across repeated trials.
3. Choose **Forecast from** to compare the individual predictions with the joint fit. Each reporting detector supplies four early frequency estimates. At the default +π/2 setting the joint fit predicts 50.88% at the third observer's fifth active visit. An independent simulated bank gives 50.83%. The later readings never enter the fit. With **Copy every turn** the controls ask about location repeatedly after a phase-zero launch. The free prediction then fails.
4. Play or scrub through 24 complete contact lists. Each list adds one active visit at an end and two at an interior point. Counting waits, it adds one local record per layer. For the first path there are two layers per list. At D2 the fifth active visit falls on record nine after release, and its probability stays unchanged through record ten. There is no universal time origin or seconds calibration.

The [twelve records](../../docs/LSS/data/reciprocal_seam_v5/world/replays.json) use the same Level 202 run as the opening viewer. The separate [selection and full release study](https://github.com/FloatingPragma/observer-patch-holography/blob/main/model/candidate_laws/reciprocal_seam_v5/openwave/row_04/FIELD.md) gives the evidence for persistence. Seven paths span a plane and five span a line in the four charts. Activation, repeated access and phase preparation are supplied. The records establish neither Standard Model identity nor motion along three independent directions.

Run `node tools/verify-v5-replays.mjs` for the World solver and the held readings. Run `node tools/import-v5-replays.mjs /path/to/reverse-engineering-reality` to check the source digests and reconstruct the public file byte for byte. Add `--write` to regenerate it. The browser regression is `python3 tools/verify-v5-browser.py --local`.

**Separate preparation.** [Three directions at observer 0](https://ldc.floatingpragma.ai/v5/?mode=world&view=replays&study=three-directions) uses three recorded neighbours with a supplied four-position preparation. Select **Sharp centre** to start a negative signal at observer 0. Switch between positive and negative phases to reverse all three transfers, or copy the launch position to remove the current. The absolute determinant is 8 or 12 across all observer and chart choices. Some names coincide with others outside this aperture. The central archive has a double. This trial measures three movements of the distribution on a selected apparatus.

**Conditional prediction.** [A bend resolved by arrival time](https://ldc.floatingpragma.ai/v5/?mode=world&view=replays&study=timed-bend) uses each receiver's first count alongside its spatial coordinates to distinguish overlapping reports. The archived shot fails the required opening. Repeating the sharp inputs admits the entire four-position path with probability 205/262144. The player reconstructs the four coordinates and reads the calculated probabilities from [the experiment](https://github.com/FloatingPragma/observer-patch-holography/blob/main/model/candidate_laws/reciprocal_seam_v5/openwave/row_04/field_extra.md). Compare the second visit at D0 after copying its first answer once. Try **Same colour** and compare D1. These experiments distinguish a distribution spanning three directions from a single trajectory or a distance calibration.

**One local detector.** [Paired charge](https://ldc.floatingpragma.ai/v5/?mode=world&view=replays&study=paired-charge) opens pair 1 at visit 257. Choose any of 352 under **Launch pair**. D0 is unique in all four charts. Its only single neighbour is D1, located by the local terminal reports. Each further contact adds one visit at each end. Use D0’s rates at visits 1 and 2 to forecast its charge reversal at 103 and 257. Select **Copy at visit 1** to retain an unread answer once. For pair 1 the measured frequency on fresh simulated copies at visit 257 falls from 76.67% to 49.97%. Both homes remain occupied. The archive supplies the start, and the follow-up supplies activation and holds the exterior fixed. [First-home forecast](../../docs/LSS/v5-world-paired.js) · [Paired spectra](#2a-and-2b--paired-spectra-in-the-field-archive) · `node tools/verify-v5-replays.mjs`.

## 2b · Compare first reports

Choose Hologram or Causal set. On Level 202 the first record at C is zero for observer 0. Each of the other six receivers counts from its own home. Use Play, the slider, ±1 or an exact count. Search by origin or select a plotted point. Selecting another observer goes to its own receipt of that origin. The comparison panel uses the completed journals even if the current view has yet to reach a receipt. The causal strips mark which records can have preceded or followed the selected record under the consultation rule. They use measured inter-receiver delays. A version difference has no assigned duration in seconds.

The display samples every 16,384th entry of the sorted shared registration, plus the seven receiver homes, guide sites and reference examples, giving 9,340 distinct origins out of 152,773,440. This sample is for inspection. Numerical studies identify their own denominators. Archive campaign `20261216-v5-r13952-02`, Level 202 radius 13,952, shot 0, manifest SHA-256 `e19aabc637ba02465c032deec76563468ba489a48b94d65d6d530af503b7459a`.

For a selected report subtract the receiver anchor from its four coordinates. The largest absolute difference is the first count. In the wide reconstruction the third component changes. Each lift supports two choices of the common direction, (1,1,1,1) and (1,1,2,1). Subtract the first coordinate times that direction and display the remaining three numbers. A count and a triple recover the four differences by [inversion](../../docs/LSS/v5-world-model.js). Rotate, drag, zoom or reset to inspect coincidences. The geometry describes receipts. The archive alone supplies no physical ruler, proper duration or measured expansion.

## 2a · Run a prepared comparison

Tracking and Scattering use fresh simulated releases on four seven-station guides, with a fixed exterior. The prepared loads undergo one ordered v5 primary pass. The default later comparison leaves the intermediate positions unread. Select a guide, observer, detector, comparison and release count from 0 through 64. Each stop uses independent copies. The opening reports refer to the initial journal. The subsequent horizontal axis counts matched continuing records. The complete-sphere trials have station readings only.

* Direct terminal occupancy and an independent inversion of seven adjacent pair sums estimate the same probability. Other comparisons measure every intervening position, predict the response from the registered process or launch at the opposite end. Each stop uses 33,554,432 simulated trials. The conditional 99.9% simultaneous allowances are in probability units. Add the two radii when comparing estimates. A trail joins intensity centres, averaged over fresh releases.
* The upper triangle gives the joint frequencies for opposite-end launches. The lower triangle uses independent single launches conditioned on distinct final detections. Choose two different detectors or a cell. The controls distinguish the coincidence distributions. They leave the identity of an individual after a collision open.
* Spectroscopy compares two phase panels on 24 prepared guides. Pick a guide and a line. The wavenumber uses the guide spacing and the frequency uses one complete period. Divide by the number of matched records per period for a per-record rate. The observed relation sin(ω) = sin²(k) is specific to the guide. The uniform neutral reference cancels a common additive energy. A rest mass would require an independently calibrated dispersion and clock for the same identified mode.

Run `node tools/verify-v5-world.mjs` from the Collider root for every sampled chart inversion and the detector and spectral checks. Use `python3 tools/verify-v5-browser.py` to check the native player and law switching.

## 2a · Field charge comparison, Level 202 only

Open [Search evidence](https://ldc.floatingpragma.ai/v5/?mode=world&view=search). [Read the public projections](../../docs/v5/holographic-evidence.json). In each of 202-A and 202-B, independently launch each of five permitted single inputs at each of seven positions, with a blank control. Use fixed exteriors and initially zero internal electric fields. Apply the recorded primary pass, then release without reading intermediate positions. Each stop measures occupancy and outward electric imbalance on separate sets of 33,554,432 simulated copies. Combine each reading at equal reconstructed triples before inference. The stored arrays are sums over copies.

Compare changes ΔI in occupancy to changes ΔF in outward electric imbalance. An internal contact cancels between its two ends. With the v5 electric table, a single transported charge q in integer thirds gives ΔF = q ΔI in expectation. The field test asks which q the readings distinguish. A common absolute field and the value of the initial charge drop out. The input to [the reader](field_charge.py) contains no launch labels, origin names or charge table. The scale, sign, integer resolution and allowed range −3 to 3 are supplied.

On observer 0's original chart compare stops 1–16 to zero. Keep every integer q satisfying |ΔF − q ΔI| ≤ 2(6 + |q|)r in every bin. With N copies, set r = √(log(2 × 72 × 49 × 7 × 2 / 0.001) / (2N)). The two bounded detector ranges have widths 1 and at most 6. Hoeffding and a union bound cover all source settings, stops, charts, bins and meters at 99.9% conditional on independent copies within each setting. Freeze the selected slopes. Observer B compares 32, 47, 64, 97, 128, 193 and 256 to stop 23 in each of four charts on new copies. These are guided release counts. The observer change translates the chart and uses fresh trials. It does not create an independently calibrated ruler.

All 12,740 withheld bin differences agree. Reversing a nonzero charge or substituting one third for zero fails every corresponding panel. Permuting spatial bins fails all 224 charged panels. Zero electric response cannot detect that permutation. All 70 nonempty preparations had a unique slope, and both blanks remained silent. Alternative inputs can give the same slope. Repeated stops on fresh copies support reproducibility, with lifetime and individual continuity still open.

Run `node tools/verify-v5-fields.mjs` for an independent interval calculation and a damaged-reading control. To replay the initial inference with Python and NumPy, copy the script beside a copy of [opening.json](../../docs/LSS/data/reciprocal_seam_v5/world/charge/opening.json) and run `python3 field_charge.py` there. Compare the generated prediction.json digest with the forecast recorded in world.json.

## 2b · Seven withheld first reports

The opening comparison selects 3,180 endpoints by service reports from two windows of 65,536 storage rows, removing receivers and their immediate neighbours. Each has a first zero versus two contact and two later services. Match the six available journals on public reports. Receiver delays and supplier priority alone fix 13,287 of 22,260 arrival counts by the tested bounds. Also supply the enrolled contact map and slot registration. A shortest registered path with the earliest slot on ties predicts each withheld count and slot. The initial load is the one reported by the six. All 22,260 triples agree. Rotating predictions by one endpoint leaves 442 matches. These folds share inputs and are dependent. Coordinates follow from those same reports. This comparison supplies no independent later detection in physical space. The sharp meter comparison uses final charge and two later changes to reconstruct the first change by balance. It has 3,180 distinct tests.

## Search the catalogue

Use [Particle catalogue](https://ldc.floatingpragma.ai/v5/?mode=world&view=catalogue), [JSON](../../docs/v5/holographic-particles.json) or `node tools/v5-particles.mjs [words]`. Search matches all terms against identifiers, names, tags, observers, preparation, level, clock, domain and distinguishing observations. The registry accepts only established Level 202 entries. A separate comparison page handles Standard Model hypotheses. The [agent guide](../../docs/v5/llms.txt) links the schema and data.

## 2a and 2b · Standard Model candidates

[Compare all targets](https://ldc.floatingpragma.ai/v5/standard-model.html). The family and compatibility filters intersect with Search. Each target links to its alternatives, the observation needed to separate them and the experiments. The measurements use Level 202 only. The charge screen is one simulated design with repeated settings. The archived field comparison, the phase interventions and the calendar change are separate tests. They identify no shared individual between experiments and add no species scores. The [JSON export](../../docs/v5/standard-model-candidates.json) carries the charge assumption and explicit ties. Run `node tools/v5-candidates.mjs` to verify, or use `--write` and then `node tools/site-pages.mjs` to rebuild after a data change. `python3 tools/verify-v5-browser.py` checks filters, links, family pages and exports.

## 2a and 2b · Spatially isolated responses

[Field responses](https://ldc.floatingpragma.ai/v5/?mode=world&view=fields) queries a separate [archive of measurements](../../docs/LSS/data/reciprocal_seam_v5/world/fields/results.json). Choose the signed electric response and optionally enter the opening count at observer 0 and any coordinates in its selected chart. Find applies the filters. Clear restores the charge class. Previous and Next step between matches. Changing observer translates the reported position and recovers its first delivery from the chart. Save readings exports the selected response, query, four translated positions and control totals. The CSV.gz links give the complete classes in opening count order.

For each opening triple, check that its multiplicity is one among all 152,773,440 reports in each of the four placements. The first and last coordinates are common to all placements, so the search can group by these two components before comparing the middle component separately in each chart. The four multiplicity-one counts are 2,486,794, 26,310,049, 12,680,274 and 26,310,056 respectively. Their intersection contains 2,486,794 registrations. Require three complete local services. This leaves 1,865,244 positions in the shared slice.

Use intensity one and the same signed electric reading at all three incoming comparisons to predict the terminal pair at that registration. Of 1,020,412 forecasts, 896,813 agree. Inspecting endpoints alone would include 69,915 interruptions. Of 1,020,373 forecasts with another complete triple at that same opening count, 896,777 agree on the registered comparison and 337,631 after shifting terminal destinations cyclically one position in lexicographic order. The totals are exact for this archive. This retrospective selection favours isolated locations and supplies no estimate of species abundance.

The field list contains 179,437 negative, 178,689 neutral and 538,687 positive responses. The test holds the opening registration fixed through the local services. A count specifies the first delivery, with no proper-time calibration for the service sequence. A history compatible with all sampled readings can still change in between. The comparison with prepared releases matches charge classes alone. Using either design by itself keeps the same 17 targets. Neither design establishes a stable particle.

Run `node tools/verify-v5-isolated.mjs` to check all three digests, the decompressed coordinates and the example in the seven receiver frames. A query for charge 1 in thirds, count 4 and position (4, 4, 2) has one result.

## 2a · Can the phase imply a rest energy?

[Neutral guide comparison](../../docs/v5/particles-leptons.html#rest-test) · [Regional phase meter](../../docs/v5/particles-leptons.html#phase-meter) · [Input and result index](../../docs/v5/holographic-evidence.json)

Use only the six Level 202 panels from the v5 spectroscopy comparison. These are simulated releases with a supplied uniform neutral reference. For a relative frequency w, a rest frequency R in radians per return, and a guide phase gradient k, test the hypothesis

    (R + w)² = R² + c² k²
    R = (c² k² − w²) / (2w).

A measured beat between the two branches at k = π/2 − p, divided by their unfolded separation 2p, supplies a trial speed. This uses modes 3 and 4, 6 and 8 or 10 and 11 according to length. Only the first two low modes are used for the overlap test, since on seven stations the third low mode also enters the speed estimate. For each line use the envelope of both measured phase panels and their sampling allowances. R increases with speed and decreases with positive w. On L202-4 the intervals for the first two modes are [0.995339, 0.995387] and [0.984614, 0.984641] in radians per complete return, rounded outwards. The six first-versus-second comparisons all disagree. The estimate uses one time unit for both speed and frequency within a guide. A constant rescaling of that unit cannot restore equality.

An independent check follows directly from the guide relation sin w = sin² k. Near π/2 the split about that carrier is 2Ω with Ω = 2 asin(sin |p| / √2). The limiting slope is √2. Use that exact conditional speed on the low branch and solve for R on the first line, then test the next two. Both predictions miss on all six guides. If speed is freely fitted with R on the first two, the third still misses. A synthetic known-offset dispersion passes. The observed low branch expands as w = k² − k⁴/3 + O(k⁶). Matching the first term at speed √2 suggests R = 1. The relativistic formula would then require −k⁴/2. The leading match is a kinetic coefficient under the guide assumptions. It cannot establish a rest energy. A different physical ruler, branch or long-distance theory remains open. Run `node tools/v5-rest-test.mjs` to reproduce, with `--write` to regenerate the [comparison](../../docs/LSS/data/reciprocal_seam_v5/world/rest-test.json).

### Test the detector independently of the mass hypothesis

Use fresh copies of the same two Level 202 seven-station guides, the registered primary pass and one unit initially at either end. Test the three electric classes with zero initial internal fields and a fixed exterior. Use each of the four charts about observer 0. Count matched continuing records after release. At record 16 apply a supplied phase to occupancy in the region of positive third coordinate. Read terminal occupancy anywhere in the region of negative third coordinate at additional counts 8, 16, 24, 32, 48, 64, 96 and 128. All these settings use fresh copies. The 48 panels share guides and calibrations.

With unit occupancy the terminal probability is a constant plus a sine and cosine of the regional phase. At each delay use the four settings 0, π/2, π and 3π/2 to form

    Z = (P₀ − Pπ) + i (P₃π/₂ − Pπ/₂).

Pick the largest baseline |Z|. Compare the argument at that same delay to the baseline, modulo 2π, in three shuffled control settings. They impose +0.10 and −0.10 radian regional increments or a +0.10 radian common phase. The common phase multiplies the whole one-unit amplitude by one scalar of modulus one. It cancels before the terminal probabilities are sampled. A fourth control records regional occupancy first, keeping every result. This removes the fringe.

The 7,680 aggregate binomial frequencies use 2³² copies per setting. With δ = √(log(2 × 7680 / 0.001)/(2 × 2³²)) + 10⁻¹⁰, a simultaneous conditional error bound for each Z is ε = 2√2 δ. The radius on the phase difference is the sum of asin(ε/|Z|) for the two measurements. The bound accounts for selection among delays. The maximum radius is 0.004082 radian. All 96 regional shifts agree and exclude zero, all 48 common controls agree with zero. Every fringe after recording is below ε. Run `node tools/verify-v5-phase-meter.mjs` for a second decoder of the [raw counts](../../docs/LSS/data/reciprocal_seam_v5/world/phase-meter/fields.json).

### 2b · The missing comparison

A possible future test uses two coherent histories that meet again in the same internal state. On separate matched trials compare independently calibrated clocks on both paths. Change their proper-time difference while keeping the phase of every manipulation fixed or independently measured. In a local description with a free action −E₀τ, the slope of corrected unwrapped phase versus proper-time difference gives −E₀/ℏ. A clock that reveals the path can erase interference. A variable phase from the apparatus proportional to the time difference is exactly confounded with this slope. Reversal removes a fixed offset only. A physical test needs a control for such a variable phase and a held-out geometry. [Loriani et al. on proper time and pulse contributions](https://pmc.ncbi.nlm.nih.gov/articles/PMC6777965/) describe the distinction for matter-wave interferometry. Here only the phase readout is calibrated. No two-path proper-time difference has been measured on these v5 releases.

## 2a · Charged waves and recoil

[Guide counts](../../docs/LSS/data/reciprocal_seam_v5/world/mass-gap.json) · [Two-stop and recoil readings](../../docs/LSS/data/reciprocal_seam_v5/world/mass-methods.json) · [Two-tag collisions](../../docs/LSS/data/reciprocal_seam_v5/world/mass-collision.json) · [Archive windows](../../docs/LSS/data/reciprocal_seam_v5/world/mass-windows.json). Run `node tools/verify-v5-gap.mjs`. These files use only the Level 202 cut of job 20261216-v5-r13952-02, shot zero, manifest SHA-256 e19aabc637ba02465c032deec76563468ba489a48b94d65d6d530af503b7459a. The archive supplies contact order, home receipts and selected terminal electric profiles. All later releases, source phases, reference arms, repetitions and collisions are prepared comparisons.

### A calibrated one-dimensional field

On the 12- and 72-seat routes the terminal sensors are 1597150790 and 1597172488. One cell spans two adjacent seats. Here A, B and C denote contact layers with left link indices 0 modulo 4, odd and 2 modulo 4 respectively. Each continuing record includes any local wait. Start after the initial A and count B,C,A as one return. To prepare a specified launch at this origin supply the inverse A before release. The field reversal test instead starts with a sharp tag before A and reads at 3, 6 and 9. Every load is one. The primary writes the same tape on every alternative.

Let q be the background charge minus the tag charge in declared thirds. The background/tag labels for q = 0,1,3,4 are respectively 1/2, 1/4, 4/5 and 1/5. A tag at the first end gives alternating rightward fields f and −q−f. Moving right adds q on each crossed link. On the 12-seat charged path the first field is 3+4f to balance parked chords outside the sensor cone. Its colour pilot starts with fields 1 to 11. Hold the exterior fixed within each configuration. A charge measurement distinguishes the tag for nonzero contrast. The pilot uses a colour readout.

The interior electric price alternates by 2d = q(2f+q)/108. Use g = π/4, u² = g²+d², a = cos u + i d sin(u)/u and p = (g sin(u)/u)². In each pair prepare the same two entries multiplied by exp(i(π+k)j) in cell j, and the additional phases (0,d,d,0) repeated along the guide. After removing a common phase the transfer has determinant one and half its trace is

    cos ω = h + p cos k,    h = Re(a² exp(i d)),    δ = acos(h+p).

The quoted gap is the half splitting δ on the short frequency branch in radians per three matched records. A common price per stock changes neither the currents nor the relative phases. A clock in seconds, a three-dimensional momentum and a free particle at rest remain open.

**Independent comparisons.** The first two sharp return probabilities are R=(1−p)² and T=(1−p²)²−8p(1−p)h². Invert on the positive h branch. For a moving launch prepare the eigenvector of the two-component transfer with eigenvalue exp(−iω). The velocity is the change in even-site occupancy across B multiplied by the number of cells. It equals p sin k / sin ω. On separate copies mix the moving ray with the zero-pitch ray. With the reference multiplied by exp(iθ), read the joint plus and tag event at θ = 0, π/2, π, 3π/2. The phase advance of the four-rate difference gives Δ = ω − δ. Thus δ = asin[p(1−cos k)/(2 sin(Δ/2))] − Δ/2 on this branch. The reference is supplied. At a degenerate zero it is the first seat. An arm record erases the fringe.

For this experiment each binomial count represents 2⁴⁸ shots drawn directly as a count. The allowance √[log(2N/0.001)/(2×2⁴⁸)] + 10⁻¹⁰ per rate covers the original N = 11,395 comparisons including other levels. The published 13 Level 202 panels contain 1,053 later rates through return 2 or 17. In two cases the early single-branch phase increment does not exclude zero at this allowance. The 96 field-reversal rates have their own allowance with N = 96. These bounds cover conditional sampling only.

**Field reversal.** Allow a fixed alternating price ±b. Reverse f to −q−f so the two half differences become D = b ± d. The magnitude of each half-gap is twice the absolute arcsine of cos(u) sin(D/2) + D sinc(u) cos(D/2), using u² = g²+D² and sinc(u) = sin(u)/u. Invert separately on |D| ≤ 0.12 and use opposite signs under |b| ≤ 0.005 and |d| > 0.005. The mean gives b. The 16 pairs recover ±0.0001 injections. With b=0 the inferred interval lies inside ±0.00000397 in each test, including a common addition of 0.25. This bound applies only to that alternating price. For the independent ninth record use X=4h²+2p²−1, Y=h(4p²−2) and predict X²(1−p)²+2XYh+Y². All 32 checks pass.

### Two moving settings and recoil

Mario's two-stop phase comparison uses the stationary launch and its kicked copy. Take the complex difference G from the two complementary real and imaginary outputs summed over the central cell and normalized by the number of cells. For a stationary eigenray and the same phase origin on both arms, half the argument of G₁²−G₂ gives δ when the kicked ray has support on both branches. An added moving-arm delay of 0.005 radian per return shifts the result by 0.005. The controls retain a common phase or copy the arm.

A second method starts with the odd seat in each cell and uses just the even detector. For probabilities B₁,B₂ after one and two returns the determinant-one recurrence gives cos ω = √(B₂/(4B₁)) on the short branch. Fit h and p using k=0.2 and 0.4. Both are measured without fixing a speed or using the zero-pitch ray. The held k=0.8 check passes on eight Level 202 panels. These are simulated counts with 2⁵¹ draws per frequency. The verifier allows √[log(2×512/0.001)/2⁵¹] per square root of frequency plus a rounding allowance on the squared limits.

For the imposed kick use six opposite input axes at each of two carriers and take all three signed current differences at each of sixteen stops. The distance from zero to their plane gives |v|. At +0.1 the two carriers determine A,B from (sin k/v)²+cos² k = A−B cos k, with the cosine sign reversed at the other carrier. Predict velocities at both signs of 0.025, 0.05, 0.2 and 0.4. All 160 held Level 202 velocities agree. The slope at zero gives the inverse curvature √(A−B−1) = sin δ/p for a gapped branch. Multiplying this by the neutral speed squared 1/2 gives 0.034824 and 0.104336 for q=3 at f=−1,0. The measured gaps are 0.034829 and 0.104463. Their small difference follows from the discrete equation. The tested exact continuum relation does not follow from the leading curvature.

**Two-body control.** In a separate equal-charge experiment, labels 2 and 3 propagate among 1s with blank links. At the first A stop the two packets are five cells apart with compact cosine envelopes of radius two, pitches 2.4 and 0. Compare their separate launches with the joint launch after twelve returns and repeat in reflection. Sum over both seats at each output of the supplied Fourier comparison. Reversing the launch reverses the target current change. The histogram of the phase sum modulo a full turn is unchanged to 10⁻¹⁰ in total variation. A blocked intervening contact breaks that equality. Taking the phase interval to begin at −π, −π/2 or 0 changes the first 128-bin impulse-to-current ratio to 3.67, 6.38 or 1.58. The probability that the two tags still occupy the same or neighbouring cells is 0.152. The comparison does not select an ordinary linear momentum or prove that the packets have separated.

### 2b · Transfer to recorded field histories

The sensors are isolated on the selected guides. Across the full overlap the four projections give bin sizes (2,1,2,1) and (149,1,149,1). Adding the sensor's opening count on observer 0's journal resolves each case. Include this count only in a comparison that addresses a named record.

The 896,813 accepted field histories all have zero electric change on each of their three services. Around each centre test two distinct two-link arms with four different other homes, all in the shared records. Require terminal load one and a common background charge distinct from the centre. The first outward link is blank, so the second must have field −q for the alternating price. Fifteen pairs meet these tests. Ten have both inner links earlier than their corresponding outer links or both later, as required by the three-layer pattern. Six seven-seat continuations at four centres keep the electric conditions. Two require a four-record period. None continues the same electric conditions on both arms by two further links.

An isolated sharp release with the four positive neighbours permits 81 sharp label choices. On each of the ten routes only the three uniform ones match the interior prediction through two returns. The ends matter at the third. With six neighbours only three of 729 choices match through three returns and the ends matter at the fourth. For four layers the interior comparison uses h = Re(a² exp(2i d)). This test spans sharp assignments, leaving arbitrary coherent preparations open.

On each of these sixteen routes infer |d| from R with the known exchange g and use the recorded layer order. For the common-colour prediction evolve one tagged position with the alternating diagonal 0,2|d| by distance from the centre, plus g times identity minus swap on each active link. Keep the finite ends. On separate simulated copies, all 644 terminal site rates at returns 5, 8, 13, 21, 34, 55 and 64 are within 0.00004048 of the forecasts (2³² shots per stop, simultaneous conditional risk 0.001). Change the positive label immediately to the left of the tag from 1 to 2. All 644 calculated rates move outside that tolerance. Terminal charge alone cannot decide which preparation the record supports. No species score changes.

### 2a · A charge-only test of the missing symmetry

[Receiver counts and numerical certificates](../../docs/LSS/data/reciprocal_seam_v5/world/mass-symmetry.json). The background may be any density matrix on the positive labels with the central tag sharp. The electric links and the isolated release are fixed. A symmetric background gives the one-tag prediction because exchanges between positive labels act as identity and each tag move just reorders the remaining labels. Off the symmetric subspace the response can change. Test for that possibility with repeated, identical preparations.

Let V insert the tag at the centre, U be one complete return, and D the event that the tag is at the centre. For each listed turn t form the return effect E(t) = (UᵗV)† D (UᵗV). The comparison B is a positive weighted average of these effects. For a five-seat route use one effect at turn 7 for a negative centre or 8 for a neutral one. The three-record period includes all waits. On the extended negative routes use turn 11 on their four-record period. For extended neutral routes use weights 3/4 and 1/4 at turns 5 and 6 respectively on their three-record period.

For each inventory of the three positive labels use every distinct order as an input basis. Identically renamed inventories have the same matrix. Different inventories cannot mix at the charge detector. In each block the equal superposition is an eigenvector of B with eigenvalue C, the predicted rate on the symmetric background. Diagonalizing C I − B on every block numerically gives one zero per block and all remaining eigenvalues above γ. The second computation used the full registered generators, with zero residuals below 10⁻¹⁰. This is a numerical spectral check. For the five-seat routes C = 0.6725994403 or 0.2886272345 and γ = 0.12 suffices. For the extended negative routes C = 0.6067536456 and γ = 0.12. For the extended neutral routes C = 0.2614800618 and γ = 0.0215.

Since B is positive, the weight w outside the symmetric background satisfies

    (C − mean B)/C ≤ w ≤ (C − mean B)/γ.

Use a separate copy at each stop. With 2³² simulated attempts per rate, add and subtract 0.000039524 to the observed weighted mean for a simultaneous 99.9% sampling allowance over 336 rates. Four controls use identical positives, a symmetric superposition containing another positive label, a single changed label, or the equal mixture of all sharp assignments. The last four stops 21,34,55,64 check subsequent centre readings on the same preparations. This procedure tests one premise of the single-tag analysis. An energy common to all positions, the existence of a repeatable natural preparation and the conversion from local records to proper duration remain unresolved.

### 2a · Reading a nonuniform background

[Ten named routes, detector counts and weights](../../docs/LSS/data/reciprocal_seam_v5/world/mass-central.json) · [Independent phase comparison](../../docs/LSS/data/reciprocal_seam_v5/world/mass-controlled.json). Use v5 job `20261216-v5-r13952-02`, Level 202 shot zero, manifest SHA-256 `e19aabc637ba02465c032deec76563468ba489a48b94d65d6d530af503b7459a`. These are fresh isolated follow-ups. The matched opening counts locate each home. The continuing release is timed by that home's matched contact lists, including waits.

The separate terminal sharp records supply the labels on the ten five-site paths and six extensions. None has identical positive labels throughout. A second preparation uses independent maximally entangled originals, selects using colour-blind records and traces the references. Positive singles descend from distinct originals because strict births only supply 4 and 5, and a tie moves the entire stock. Conditional on these assumptions the four neighbours are maximally mixed on 81 words. Uniform individual marginals alone would also permit correlated colours.

On each five-site path place one sharp tag at the centre. Repeat on identical copies with no intermediate measurement. At t = 1 through 96 complete lists of three contacts, count the central returns. Each binary frequency uses 2³⁴ simulated copies. The reader receives only those counts, the denominator and the contact order. It fits exchange angle g, active electric half-price d and idle half-price e. An active tag pair has relative diagonal energies 0 and 2d. An unpaired tag costs 2e on an odd step from the centre, zero on an even one. Unknown positive labels undergo the same exchanges as the tag with zero electric contrast.

For an input order of 1,1,2,3 take all 12 permutations. E(t) is the central effect obtained by evolving all 12 columns and taking the Gram matrix of the central rows. Flatten its real and imaginary parts. The 96 rows have numerical rank 23 at the calibration. For each proposed setting project the measured frequencies onto their column space, allowing even unphysical coefficients in the linear fit. Start g near asin √(1−√R₁), correct for the active price, scan d=e from −0.01 to 0.10 in steps of 0.005, then minimize the residual over all three parameters separately. On this short branch the fitted periodic half-gap is

    u² = g²+d²,   a = cos u + i d sinc u,   p = (g sinc u)²
    δ = acos(p + Re(a² exp(i e))).

The 20 baseline fits and five controls predicted all five terminal rates at returns 97, 101, 113, 127 and 151 to within 0.00001334. The controls include altered contacts, waits, coherent colours and a uniform shift. Largest half-gap error against the settings was 0.00000109. Even the smallest residual norm with zero prices, zero wait price or both signs reversed at fixed other fitted values exceeded 0.037. The fitted norms stayed below 0.000031. This is an empirical test of the chosen branch. It proves neither global uniqueness nor a natural periodic continuation of those five stations.

A separate linear check fixes the gates at the registered calibration. Solve for weights combining the 96 central effects into the symmetric projector and each later terminal effect. Check the identities on the four inventories up to relabelling, of sizes 1, 4, 6 and 12, directly with the full release generator. Inventory counts are conserved and the tag detector does not mix them. Maximum Frobenius residual was below 6.2 × 10⁻¹⁴. This includes arbitrary coherences within each inventory. For weights w the comparison radius is √[(‖w‖² + b) log(2 × 520 / 0.001)/(2 × 2³⁴)] + 10⁻¹⁰ where b is 0 for the known projector expectation and 1 for a fresh held rate. All 520 checks passed. The numerical allowance is separate from the conditional simultaneous sampling bound.

**Controlled phase measurement.** On each of the 16 windows take a sharp first hop p and four joint plus-flag and centre frequencies |a + z i√p|²/4 with z = 1, −1, −i, i. The signed differences recover the imaginary and real parts of a times √p. A second apparatus compares staying at the centre with swapping the tag into a neighbour before a list. Condition on return in each arm, coherently undo the unrelated positive exchanges and reunite the arms. Only a path that never moves can return within a list on a tree. For L matched records the relative phase is 2β with β = 2 arg a + (L−2)d, modulo π. The inferred periodic coefficient satisfies cos δ = p + (1−p) cos β. With 2⁴⁸ simulated copies per rate, 528 held rates agreed including phase and recording controls. On longer runs cancelling exchanges between positives after each contact gives 512 of 512 central predictions. Omitting this intervention on the recorded sharp words misses 495. Centre 1898759388 changes from 0.185611 per three records to 0.237742 per four. Adding the same energy on every placement multiplies the amplitudes by a common phase, which none of these instruments can measure.

### 2a and 2b · Measuring displacement in three directions

[Directional counts, positions, echoes and phases](../../docs/LSS/data/reciprocal_seam_v5/world/mass-directions.json). Of 896,813 isolated centres, 46,966 have three shared single neighbours of equal charge distinct from the centre's. None spans three directions on all four opening projections. Even retaining every shared origin reachable in at most two serviced contacts within the overlap gives 8,761 sets of rank one and 888,052 of rank two in the first standard chart. Cross products against all displacements verify a normal on each rank-two set. A planted unit change along a nonzero component of that normal raises the rank in all 888,052 controls. A phase gradient along any such normal is invisible there. The dimension of space does not follow from this test of a particular chart.

**Independently timed ruler.** Use the measured first change of a return signal on a separate preparation. The sender counts repeated visits after its first send. Six stations have fixed integer coordinates in all 16 placements of the 15-station sum-distance survey with those six anchors fixed. Use each successive four-station path in cyclic order 1118, 1119, 1117, 1114, 1115, 1113, adding 1597150000 to each name. The first is observer 0. Each path has three distinct signed coordinate steps. Prepare label 5 among 1s with initial link readings 0 or −2, or label 4 with 0 or −1, from the first seat. The exterior stays fixed within each trial. Check the range to every other station on sharp launches from either end, with the corresponding dressed links. All 144 first-change times reproduce the distances. This calibration uses local visits and does not fix a proper time or a Euclidean metric.

**Stationary preparation.** On fresh copies supply the pure eigenvector of the full contact list with greatest overlap with the uniform vector. Test its undisturbed probabilities at 0, 1, 2 and 4 lists of two or three continuing records. At a separate launch multiply the amplitude for placement x by exp(i k·x). For coordinate j subtract the mean terminal position at kⱼ = −π/2 from that at +π/2 and divide by two. Each coordinate takes only the values 0 and 1, so the difference is exactly the derivative at zero. The resulting columns form R(t). For the withheld direction whose phases on successive homes alternate 0, 1, 0, 1 in the same units up to a constant, the same rule gives R(t) times that direction. All 216 components agreed to within 0.000022. Each rate uses 2³² simulated copies. A simultaneous 99.9% Hoeffding radius for individual probabilities and coordinate means is 0.00004342, using 24 × 28 × 8 comparisons. A mixed prediction uses at most four such radii.

The least singular value of R(1) exceeds 0.0222 before the three-radius matrix error allowance. In every setting at least one pair of transposed entries differs by more than 0.198, and R(2)/2 differs from R(1) by at least 0.1874 in one component. An invertible change of spatial coordinates A with the corresponding dual change of gradient gives A R Aᵀ. It cannot remove a nonzero antisymmetric part. This excludes reading that single-list response as one scalar inverse inertia in these conjugate variables. The test can respond in three directions even though the motion is restricted to one finite ordered path.

**Contact check.** Each cut is crossed once per list. Stationarity implies zero net transfer across each cut and hence unchanged individual probabilities at every layer before the impulse. Let u and v be the two incident probabilities, p the sharp transfer rate on that contact and J the diagonal derivative along its step. Before the contact a kick across the cut shifts the relative phase by φ. Subsequent contacts stay within their respective sides. The change in far-side probability is

    p(u−v)(1−cos φ) + J sin φ,      J² = 4puv − p²(u+v)².

Indeed the two interfering amplitudes have magnitudes √(pu) and √((1−p)v). At zero kick their output probability is v. Squaring the remaining quadrature gives the identity above. Measured J² differs from this prediction by at most 0.000008. On 2³⁸ simulated copies all 72 held π responses agree with 2p(u−v) within 0.000022. Recording the pre-kick position erases the effect and a common added phase leaves it unchanged. A π response alone cannot recover p when u = v. This accounts for a direct contact contribution without introducing a species mass.

Run `node tools/verify-v5-gap.mjs` to check the public rates and controls.

### 2a · A velocity test without a fitted limiting speed

[Phase counts, currents and intervals](../../docs/LSS/data/reciprocal_seam_v5/world/mass-velocity.json). Use the same 13 Level 202 preparations, two sensor homes and three continuing records per return as the guide-gap measurement. A local branch of the measured discrete equation satisfies

    cos ω = cos δ − p(1−cos k),       v = p sin k / sin ω.
    E = 2 sin(ω/2),       P = 2 sin(k/2),       M = 2 sin(δ/2).
    E² = M² + p P².

This algebra alone does not calibrate E and P as the generators of the measured time and distance. The derivative of this E with respect to this P is v cos(ω/2) / cos(k/2). Test whether the same measured speed v could satisfy any exact free relativistic dispersion relation at fixed c and rest energy R. Require v = dE/dP in the chosen units. Then

    1/v² = 1/c² + (R²/c⁴) / P².

This gives a test without specifying either constant. For each sign and each preparation compare the middle point with the line through the two outer ones. Do this for both P = k and P = 2 sin(k/2). For the sine case an exact check follows by writing x = P² and y = x/v². The measured discrete relation gives

    y = (M² + p x)(1 − (M² + p x)/4) / (p²(1 − x/4)).

On 0 < x < 4 this is strictly convex whenever 0 < M² + 4p < 4 and p > 0. Polynomial division leaves a linear part and a positive multiple of 1/(1−x/4). An exact straight line fails on every three distinct interior pitches. The measured test below does not assume this discrete relation.

On reanalysis of the original 0.025, 0.1 and 0.4 pitches, 24 of 26 signed comparisons exclude a common line for either momentum with observed phase errors. Both signs at contrast 3 and initial field 2 remain inconclusive. On fresh copies use the wider 0.125, 0.35 and 0.65 settings. The extra 0.2 reading checks the wave formula. Keep the measured phase intervals from the pitch experiment and the measured current intervals as above. Each scalar rate uses 2⁴⁸ simulated copies. Allow a simultaneous risk of 0.001 over at most 5,000 rates. The intermediate value of 1/v² must be a weighted average of the endpoint values. Bound that average by checking the eight interval corners in 1/P² and the appropriate upper or lower speed bounds. The weights are monotone in each ordered abscissa. An independent calculation instead bounds the secant of x/v² against x.

All 26 signed comparisons exclude the line at the initial and final stops for both momenta. This counts the same 13 preparations twice by direction. A synthetic relativistic velocity curve at rest energy 0.113 and c² = 0.5 passes every control. The exclusion concerns these exact laws on finite guides with a particular measured velocity. It leaves the limiting theory and other independently calibrated rulers open.

**Positive measurement.** Let b = ω−δ be the observed beat. Eliminating p gives

    ω = atan2(1−cos b, sin b − v tan(k/2)),       δ = ω−b.

Use positive magnitudes on the short branch. At pitch 0.65 this agrees with the calibrated periodic coefficient within 0.000011 radians per return in all signed trials at both stops. This is an observed discrepancy. Propagating the simultaneous errors gives intervals of width up to 0.01220. At small b cancellation can leave the entire prior interval open. The formula does not measure a common energy offset.

## 2a and 2b · Recover spacings from a single receiver

Open [Local returns](../../docs/v5/particles-leptons.html#return-reader) on any v5 family page. Choose a simulated centre or edit the two hit counts. For a preset the link takes you to its opening field record. [Data index](../../docs/v5/holographic-evidence.json) lists centralReturns, returnExamples and relativePhases. Run `node tools/verify-v5-returns.mjs` to check all registered counts, interference examples, forecasts and stationary controls. The browser check also exercises a rejected input and the field link.

**2b · Registration.** Use the Level 202 campaign and SHA-256 above. Of 896,813 sustained, isolated, four-chart single histories, 46,966 centres have three single neighbours of one common charge different from the centre. Verify the terminal sharp labels, three blank links and recorded order. The compressed table gives the centre, three neighbours in that order, the first receipt count for observer 0, all four coordinate lifts, charge, terminal labels, simulated counts and measured numerical rank. The four projections agree on the registration. Independent spatial directions at these centres remain open.

**2a · Fresh simulations.** Isolate these four homes and repeat the three contacts in order, with the exterior fixed. Each return takes three continuing records. There are 62 distinct sharp label words. Separate fresh copies give one terminal reading each. Shared native preparations are repeated many times, so the sample size is no count of independent particle species. The archive provides openings only.

* **Two stops.** Use the 11 possible response patterns on these preparations. Each gives the absolute charge contrast in thirds and for each leaf the number of other leaves with a different label. The pair 24 and 30 maximizes the minimum Euclidean separation d among all pairs from returns 1 to 32. Its value is 0.03359856. Use 35,377 independent binomial exposures per stop. For an exact template, beating the correct one requires a fluctuation of at least half their separation in the direction of the competitor. The Hoeffding bound over all 46,966 × 10 comparisons is at most 0.001 with N = ceil(2 log(46966 × 10 / 0.001)/(d − 10⁻¹⁰)²). This bounds wrong assignments within the library. The browser also abstains outside the closed discs of radius d/2 or on a tie. All 46,966 new trials landed in the correct disc. Counts alone cannot validate the library on a different launch.
* **Independent spectrum.** Take the first 32 centre return rates R on new copies. Set R(0) = 1. The matrix R(|i−j|) for 0 ≤ i,j ≤ 32 has rank at most 13 on any fixed four-position unitary with a sharp start and sharp return. Expanding the squared amplitude gives a constant and at most six pairs of complex conjugate terms. For 2³⁶ exposures at each stop, the simultaneous 0.001 error budget over 37 rates per centre gives a matrix norm radius of 0.00041723. At 13,231 centres the 14th singular value stays below 0.000043 and the 13th exceeds 0.1529. At every other centre the 14th exceeds 0.1469. This excludes the four-position description there. For the first group solve V[:-1] X ≈ V[1:] by least squares on the leading 13 eigenvectors V. Positive eigenangles of X determine the cosine basis. Fit its weights and constant, then predict returns 33, 41, 55, 64 and 101. The largest of 66,155 observed errors is 0.00002136 in probability. This is an observed error on held readings, with no nonlinear confidence claim.
* **Interference check.** Write P for the first four position rates. For leaf j in contact order, pⱼ = Pⱼ/(1 − Σᵢ<ⱼ Pᵢ), summing only earlier leaves. Between two returns apply phases a and b at centre and leaf, in steps of 2π/3. Average the second leaf rate times exp(i(b−a)) over the nine pairs to obtain Cⱼ. Only the two histories through centre and leaf contribute to this Fourier component. In a scalar model Cⱼ = Pⱼ U₀₀ conjugate(Uⱼⱼ). Its visibility |Cⱼ|/(Pⱼ √(P₀ (1−pⱼ))) is one. With different labels each of the mⱼ unequal other leaves has to stay unchanged in the interfering history. The v5 exchange gives visibility cos(g)^mⱼ with g = π/4. The measured intervals distinguish mⱼ = 0,1,2 in every case before reading the labels.
* **Predicting motion.** In a rephased tree basis use stay √(1−pⱼ) and transfer i√pⱼ on contacts involving the tag. On a mixed preparation estimate g by averaging arccos(visibility^(1/mⱼ)). Use exp(−ig)(cos g I + i sin g swap) on untagged pairs. Multiply the leaf rows after the list by exp(i(g mⱼ − arg Cⱼ)). The scalar model sets g mⱼ to zero and ignores label exchange. It misses all 539,760 later probabilities on mixed preparations. The exchange extension covers all 751,456 site rates at returns 3, 5, 8 and 13. The extension was specified before inspecting the later rates and implemented after their generation. With 2³⁶ simulated exposures, the simultaneous sampling radius over 47 rates per centre is 0.000012712 at risk 0.001. Propagate intervals through the three arcsine hop angles, the largest phase error and up to eight times the g error. Multiply this operator bound by the return number and add the terminal sampling radius.

**What remains tied.** On the uniform backgrounds the smallest spacings are 0.39272, 0.38437 and 0.37805 radians per return at charge contrasts ⅓, 1 and 4/3. The interference and single-receiver spacings agree within 0.000018. Changing the surroundings at fixed central charge changes the lines. Interchanging centre and uniform neighbour charges reverses the signed field difference, leaving its square and these position readings unchanged. Every frequency here is a difference modulo 2π.

## 2a · Stationary waves on six paths with echo distances

[Stationary measurements](../../docs/v5/particles-leptons.html#stationary-phases) use 24 prepared waves with nonzero weight on four sites. A return takes the two or three continuing records listed in relativePhases.keys. The apparatus supplies a pure stationary ray and a single contact on each cut per return. Thus the probability across each cut is unchanged by its contact. Choose phases at each stage to make the ray positive. For measured neighbouring populations u,v the contact fixes (√u,√v). On the orthogonal direction it acts by exp(iβ), with cos β = 1 − p(u+v)²/(2uv) for measured isolated transfer p. The sign of β is opposite to the odd cut response to a ±π/2 pulse on the far side. Multiplication in recorded order reconstructs the list up to rephasing and a common phase.

A second reader pulses one site j at a time. The minus hit rate less the plus rate divided by four times the initial weight equals the imaginary part of the return amplitude in the stationary frame. Summing over sites gives three signed sine modes. Recover them from stops 1–32 and test 33–64. The spacings agree with the contact prediction to 0.00000033 radians per list. Use 2⁴⁸ simulated exposures per setting, risk 0.001 across up to 50,000 scalar rates, interval propagation through the projectors and eigenangles, and initial error plus t times operator error plus sampling error at stop t. All 12,288 returns and 864 driven probabilities fit. Adding 0.25 radians per layer to all energies is invisible. Changing one relative phase by 0.02 per list breaks 854 of 864 driven predictions, at least one for every preparation. This checks sensitivity to relative motion. A freely propagating identity with an independently calibrated mass relation remains open.

## 2a and 2b · Transfer a calibration from one contact

[Three-rate test](../../docs/v5/particles-leptons.html#one-contact) · [Raw calibration and predictions](../../docs/LSS/data/reciprocal_seam_v5/world/mass-transfer.json) · [Fresh terminal counts](../../docs/LSS/data/reciprocal_seam_v5/world/mass-transfer.csv.gz). Same campaign, shot and manifest as above. Use `node tools/verify-v5-returns.mjs` for an independent calculation with two-position rotations and all terminal controls.

**2a.** On a fresh copy of the first path opening, isolate the blank link between observer 0 (1118) and 1119. The launch has sharp labels 5 and 1 and charge contrast q = 4 in thirds. Read the transfer to 1119 after one continuing comparison (p), or after two with a ±π/2 pulse on 1119 in between (P±). Each setting uses 2⁵⁰ simulated exposures. The frequencies are 0.49904625, 0.59371416 and 0.40628224.

Assume the v5 exchange form g(I−swap) and squared field coefficient χ, in radians per continuing layer. After removing a common phase the contact has diagonal amplitudes a ± ib and transfer ic. With d = χ q²/2, r = √(g²+d²), we have a = cos r, b = d sin(r)/r, c = g sin(r)/r. Thus p = c² and P± = 2p(a ± b)². On the short branch with a > |b| and positive g, use

    u = √(P+/(2p)),  v = √(P−/(2p)),  r = acos((u+v)/2)
    g = √p r/sin r,  χ = (u−v) r/(q² sin r).

The estimates are g = 0.785398142 ± 0.000000117 and χ = 0.009259258 ± 0.000000020. Use the same parameters without refitting on 62 distinct sharp words across the 46,966 stars and 24 new sharp launches on the six echo paths. Given initial link reading f and signed background minus centre charge q, each outward crossing changes the relative diagonal energy by χ((f+q)²−f²). Apply that price at the current position on every layer, with exchange on each active link. Retain the exchange phase relative to inactive positions. Opening charges, label equalities, priorities and the form of the law are inputs. No catalogue label or observed rest mass enters.

**2b.** Each stop uses the same central receiver after 4, 11 or 29 returns. The path version starts at its first home. These clocks count two or three continuing comparisons per return as registered. The isolated follow-ups hold the remaining environment fixed. Transfer of the two rates is tested on these records. Neither proper time nor the distance of free motion is inferred.

Each forecast faces 2⁴⁰ fresh simulated exposures per setting. At risk 0.001 over up to 440,000 scalar rates, use ε(N) = √(log(880000/0.001)/(2N)) + 10⁻¹⁰. Bound u and v by taking opposite numerator and denominator extremes. Propagate through the displayed formulas using monotonic r/sin r. Bound each layer's operator error by twice the g error per contact plus the χ error times the largest absolute change in the sum of squared fields from the launch. Sum over the layers elapsed and add the terminal ε. All 140,970 readings fit. The maximum absolute residual is 0.000002363. Adding 0.25 to every position shifts none of the probabilities. Adding 0.001 only at the first home breaks 132,421 bounds, covering all 46,990 preparations.

**Earlier spectrometers.** This comparison uses existing measurements. At the 13,231 uniform stars the largest disagreement was 0.00001010 radians per return. Six balanced paths admit two stationary references with the same populations. The measured direction of the response to the first cut pulse separates the two in all six. On all 24 paths the independent sine estimates agree with the predicted signed angles within 0.000000131 radians per return. These are observed discrepancies. A spatially uniform energy per conserved load would cancel in the entire test.

## 2a and 2b · Paired spectra in the field archive

Open [Paired lines](../../docs/v5/particles-leptons.html#paired-lines) on any v5 family page. Filter by either home or by charge contrast, select a pair and follow its first home to the registered field. [Data](../../docs/LSS/data/reciprocal_seam_v5/world/mass-pairs.json) · [Source](../../docs/LSS/data/reciprocal_seam_v5/world/mass-source.json) · [Neutral controls](../../docs/LSS/data/reciprocal_seam_v5/world/mass-fork.json). Run `node tools/verify-v5-pairs.mjs` for the independent frequency, response and entropy calculations. The browser test checks filtering, a missing home and the field link.

**2b · Archive.** Use Level 202 shot zero of 20261216-v5-r13952-02, SHA-256 `e19aabc637ba02465c032deec76563468ba489a48b94d65d6d530af503b7459a`. From 896,813 sustained four-chart centres take every enrolled contact with a shared final single of a different charge. The common electric reading is zero. Require every other enrolled neighbour of either end to have a shared terminal double. Of 1,302,367 directed starts, 1,302,001 have another available exit and one lacks a witness. The remaining 365 yield 352 distinct pairs. In 13 pairs either home qualifies as a starting centre. Both ends are distinct in all four projections. The registration includes seven first-receipt counts per home. A separate pass verified both charges, the link and the blocking neighbours directly against the production files. The v5 release prescription allows vacancies and singles with the exterior fixed. In that prescription these two sites make a whole local component. The condition does not establish indefinite settlement under further primary passes.

**2a · Later comparisons.** From the sharp terminal charge arrangement, let pₙ be the probability of the reversed arrangement after n additional contacts between the two homes. Only these contacts count as visits. Each stop uses a fresh simulated copy with no intermediate position measurement. On a two-level release let g be the exchange coefficient, 2d the increase in electric energy upon reversal, and r² = g²+d². A common offset cancels. On the short branch with 0 < r < π/2 and positive g,

    pₙ = (g sin(nr)/r)²
    ω = 2r = 2 acos √(p₂/(4p₁))
    E above lower mode = r − d,   d = r √(1−p₁/sin²r).

The last sign comes from the initially blank link and the positive squared-field term. The first home uses only p₁ and p₂. The second home estimates its own p₁ and the two pulse readings from the one-contact experiment. That inversion determines the sign without an input electric price. Both estimates of ω and E are in radians per paired visit. The gap is the energy to promote the lower stationary mode to the upper. E is the mean excess energy of the sharp launch. Neither is an isolated constituent mass.

Each home uses 2⁴⁸ simulated exposures per setting. For m scalar rates use ε = √(log(2m/0.001)/(2N)) + 10⁻¹⁰. Use m = 10,000 for this comparison. Take the interval extremes of the positive ratios and inverse cosines, then of p₁/sin²r and the square root. For the second method use the phase-pulse intervals above. The transfer error at n is bounded by the error in g²/r² plus n times the r error plus terminal ε. At visits 103 and 257 all 1,408 forecasts pass. Recording the position after the first visit breaks all 704 predictions at 257. At six other stops, with 2⁴⁰ trials per rate, predictions based on the three source pairs below pass 4,224 checks. Assigning either alternative charge contrast misses all six stops in every case. Estimates from separate preparations have separate error budgets.

For measured absolute contrast q in thirds, the declared electric term gives 2d = χq². Thus √(ω²−χ²q⁴) should equal 2g. Using the independent 1118–1119 calibration, the intersection of the propagated intervals from the pairs, calibration and neutral controls is [1.57079605, 1.57079652] radians per encounter, rounded outward. This is consistent with π/2. The observations resolve the exchange term specified by the law. A phase common to the sector has no effect on these records.

## 2a and 2b · Entropy at the source and the later detector

The [entropy comparison](../../docs/v5/particles-leptons.html#entropy-source) uses two distinct studies on the same Level 202 campaign. Add 1,597,150,000 to abbreviated observer names. No entropy rate here is a measured proper area or a curvature response.

**The 53-contact completion.** Use the [entrance conditions, changed histories and probability changes](../../docs/LSS/data/reciprocal_seam_v5/world/mass-source.json) of the 15-home study. Under G, including the +3 transfer at 790–1113, require the observed entrances at 787, 1104, 338, 1161 and 788. G has probability 35/4096. Additionally conditioning on the incoming double at 799 as in shot zero gives 35/16384. The sharp archive is a single history, field 340. The changes in weights are comparisons on simulated copies. In field 346 move t/12 from the two-single encounter at 7 to that at 11, for |t| ≤ 1/512. This is the shield comparison. The fixed comparison moves t/12 from 9 to 7 and another t/12 from 9 to 11. At 799 either condition on the incoming double, use the unaltered 3/4 single and 1/4 double mix, or apply the change within each entrance only to the unchanged outcomes. The reference probabilities of unequal stay, unequal move and two singles at 790–796 are 3/8, 3/8 and 1/4. The derivative of the joint input-load and transfer entropy is ln(3/2)/12.

Keep the later 796–799 encounter. On a matched double entrance the chance of a releasable 4,5 at 790–796 increases by t/24. Its other enrolled neighbours 1113, 785 and 799 are doubles in the changed field-346 branch. Conditional on that pair, the measured gap is 1.573005 and the sharp excess E₄₅ is 0.744836. At 785–787 the corresponding E₅₁ is 0.714809. For each preparation include refusals in the denominator, scoring zero released energy on that detector when the pair is unavailable. This convention does not set the energy of an unavailable stock to zero.

| Preparation for 796–799 | Response at 790–796 per unit t | Radians per paired visit per unit t |
|---|---|---:|
| Matched double at 799 | E₄₅/24 | 0.031035 |
| Natural continuation under G | 7E₄₅/96 − E₄₂/32 | 0.029912 |
| Select unchanged outgoing stocks within each input | E₄₅/12 | 0.062070 |

The last row conditions on a later outcome. The middle one includes the 4,2 contribution with E₄₂ = 0.780782. These differ despite the same earlier entropy derivative. On other permitted branches, including the third single at 799 or 785 instead of holding it fixed changes the closest relative phase by at least 0.0094 per 790 visit and breaks all 12 two-home forecasts. Neither triple is a release of a double.

**Neutral forks.** In 249 registered neutral-on-vacancy openings the final contacts are AB followed by AC and BD. Of these, 96 separate all four homes in all 28 observer and chart views. In every case keep the origin keys. The terminal single starts at A, B, C or D, each with probability 1/4 in new matched primary trials. D distinguishes AC, B and D from its final incoming and outgoing reports. At this reference its entropy derivative is ln(2) dx for x = P(B or D). Hence the predicted probability of a load change on BD alone is x sin²g. Use the expectation of the fixed reference scores −ln p to estimate the first variation, valid as a linear statistic. The two finite reweightings are not assumed to give exactly linear Shannon entropy away from the reference. At all 12 directed transfers with t = ±1/32, all 5,976 isolated comparisons passed on 2³⁶ simulated copies per setting with m = 40,000. Full motion can change at fixed x. Moving probability from C to A increases D’s occupancy after the full first return by 1/4 per unit transferred while D’s primary record distribution stays fixed.

For the 125 archived C or D starts, two histories reach the same outer home on its second visit. The inner arm has one additional active encounter on AB. Insert a phase θ there between the first outer visit and AB. With a = exp(−iλ) cos g and b = i exp(−iλ) sin g, the return probability is |a² + exp(iθ)b²a|². Four quarter-turn samples recover λ from the cross term. Compare it with g from a separate first transfer. All residuals are below 0.00000248 with simultaneous allowances up to 0.00001841 radians. Adding 0.001 per active encounter is detected in every case. A common 0.25 per layer is invisible. A position record destroys the contrast. Each setting uses 2⁴⁰ trials and m = 10,000. The two alternatives have the same number of scheduled local visits at each home. Different encounter counts do not establish a difference in proper durations.

## 2a and 2b · One negative charge and an independent field calibration

[Catalogue](../../docs/v5/catalogue.html?fields=single#field-pairs) · [Charged leptons](../../docs/v5/standard-model.html?family=leptons&charge=-3) · [Data](../../docs/LSS/data/reciprocal_seam_v5/world/field-register.json). Run `node tools/verify-v5-field-register.mjs`. All numbers below concern v5 Level 202 shot zero of `20261216-v5-r13952-02`, manifest SHA-256 `e19aabc637ba02465c032deec76563468ba489a48b94d65d6d530af503b7459a`. The clocks are first receipts on the seven home journals for registration and additional local contact counts for the fresh simulated releases. The two uses of counts are separate.

**2b · Registration.** For each first report take its receiver-relative triple in each of the four charts. Count all origins occupying the same triple among the 152,773,440 shared reports. Count again including the first receipt count. Translation by the receiver anchor preserves spatial coincidences. The counted triple together with the first count recovers the corresponding lift, so the latter coincidence check agrees at all seven receivers too. Repeated projections reuse the same records. No physical metric is assumed. The catalogue joins 63 of its 120 gateway examples at both ends and two more at one end. Each link opens the exact receipt in the hologram. Later field reports are local comparisons of the participants, joined by origin and service. The seven journals alone carry initial loads.

For [example 4791452355](../../docs/v5/catalogue.html?id=4791452355), observer 0 first receives 1597150785 at count 2 and 1597150796 at count 3. Ten origins project to the former position in the original chart, one at that count. At this contact both ends report a double with charge −1 and zero electric change. The second home becomes a neutral single later in a different comparison. This gateway supplies no isolated single-particle history.

**2a · Negative response.** Of 179,437 isolated sustained −1 centres, 292 end with one vacancy and two doubles as neighbours. Eight also have shared double reports at every other enrolled neighbour of the vacancy. Five resolve both positions individually against every other shared origin in all four charts. Three unresolved alternatives remain in the download. This search covers an explicitly defined two-position preparation. It does not count all negative fields. In a follow-up, release only the single and vacancy, keeping exterior fluxes fixed. Doubles have no role in the continuing two-site generator. The five share one contact design. At each stop use a fresh copy. The stationary wave and pulses are supplied preparations.

**Where the field comes from.** Each primary electric change is the change of local charge in integer thirds, recorded from the run's zero link reference. The other end gets its negative. The release starts with those link readings. All five active links have f = 0. The field on other links need not vanish. The boundary term is held fixed on each release. Preparing another f at fixed stocks requires a corresponding boundary change. It is a control, never a fit of the archive. These are link units without an SI electric field calibration.

**Two calibrations.** Use the three rates in the one-contact comparison above, with u and v from the two opposite phase pulses. Use r = acos((u+v)/2) and signed d = (u−v)r/(2 sin r). On the short branch with positive mixing and cos r larger than the absolute detuning amplitude, d is half the difference of the two diagonal costs. For the negative launch the oriented change is +3. In the first method use χ from the separate 1118–1119 pulse experiment. In the second, prepare the opposite launch with the *same* directed link reading f before transfer. Simply reversing observer names or returning after the first hop would change the comparison. With the v5 squared electric term,

    2d₊ = χ(9 + 6f)                 2d₋ = χ(9 − 6f)
    f = (2d₊/χ − 9)/6             χ = (d₊ + d₋)/9
    f = 3(d₊ − d₋)/(2(d₊ + d₋)).

Read 25 shuffled pairs of count triples, across five registrations and integer settings −2 through 2. Each inversion recovers all settings. Maximum absolute errors are 0.00000159 and 0.00000127 respectively. Simultaneous allowances are at most 0.00001759 and 0.00001318. The first method also predicts all 25 reversed first-contact transfer readings. The second assumes the same coupling on both launches. Without a calibrated χ or another comparison, one detuning alone gives only the product. A physical unit conversion is a separate question.

**The stationary comparison.** In the two-position model write the generator relative to the initial electric energy as g(I−swap) + diag(0,2d). In this convention the lower stationary interaction energy is g + d − r with r² = g² + d². Estimate the three quantities from the first contact and the two pulses. On separate copies prepare the lower real stationary wave. The occupancy of the second position p remains stationary at visits 0, 1, 61 and 257 within sampling bounds. Pulse that position by ±π/2 immediately before the contact and measure its final occupancy P±. With the separate g and χ calibration, the swap expectation is (P₊−P₋)r/(g sin(2r)). Then add g(1−⟨swap⟩) and 2dp. Both methods give about 0.040562 radians per visit at f = 0 and 0.013766 at f = −1 after subtracting that control's own initial electric energy. A zero initial link can store energy when charge moves.

These results are relative to a specified exchange and electric zero. Adding a constant per negative charge shifts the entire one-charge Hamiltonian by a multiple of the identity. Every probability, including those with local pulses, stays fixed. A common shift of 0.25 and a change of 0.001 confined to the second position check both predictions. Replacing the vacancy by a neutral single preserves the electric response under this generator but changes the intensity reading. Resolving a rest energy would require an independent reference sensitive to that common contribution, or a measured dispersion with calibrated momentum and speed for the same free identity. Neither experiment identifies a lepton species.

**Paired field comparison.** Of 352 two-charge preparations, 156 resolve both positions in every projection. Of these, 13 have three ordered unit intensity inputs and a final unit reading with unchanged charge on both ends. Six include a negative charge. For one spatial bin let F(n) be the mean electric change after n paired visits. On a single frequency branch F(n) = A(1−cos(nω)). Its successive differences D(n) obey D(10)+D(8)=2 cos(ω) D(9). This determines the short-branch gap from stops 8–11 without a pulse or a charge scale. The opposite bin reads −F(n). All 468 forecasts at 31, 67 and 127 agree. The largest discrepancy with the earlier pulse or return gap is 0.000000236 radians per paired visit. The sum of the two electric changes vanishes. All 418 compatible assignments of the single labels across these 156 cases give the same electric comparison within each case. No information from which of the three +⅓ labels was used enters the inference.

**Uncertainty.** Use 2⁴⁸ simulated trials per rate. In each series take ε = sqrt(log(2m/0.001)/(2N)) + 10⁻¹⁰ with m = 10,000. For the pulse reader bound u and v by placing their numerators and denominators at opposite extremes, propagate through decreasing acos and increasing r/sin r, and use all endpoints for signed products and ratios. For the stationary reader let q = g sin(2r)/r. An entry of a contact rotation changes by at most δg + δd after removing the common phase. The error in the product q is bounded by 4(δg + δd). For the field recurrence each F has radius 4ε. Bound the cosine error by 8ε(1+|cos ω|)/(|D(9)|−8ε) and propagate through acos. Use |A| ≤ 4 and |Δcos(nω)| ≤ n δω. Allowances cover counting on the tested model. They do not cover the physical reference, stationarity premise or choice of law.

**Neutral control.** On the 249 four-home neutral follow-ups, read the outer intensity D, the inner B just before BD, and the outer intensity P after a positive quarter turn on B and the balanced contact. For a pure stationary wave relative to the uniform ray, the outer amplitude after one list is its old amplitude times exp(−iω). With a = (1−i)/2 and b = (1+i)/2 its new value is a times the old outer amplitude plus b times the inner one. Eliminating their ratio gives cos ω = 1−P/(2D) and sin ω = (D+P−B)/(2D). For a stationary mixture the resulting point is an outer-intensity-weighted circular mean. Its radius drops below one for distinct visible phases. All 1,992 pure readings fit and all 3,984 mixtures fail the single-line test. Independent temporal interference agrees on 1,494 nonuniform checks. [Counts](../../docs/LSS/data/reciprocal_seam_v5/world/field-phases.csv.gz) use 2⁴⁰ simulated trials per setting, m = 100,000 and separate fresh copies. Although 96 forks separate the four sites from each other, none has four unique spatial bins against the entire archive. These are method checks only.

## Stationary negative charge on three positions

[Lepton comparison](https://ldc.floatingpragma.ai/v5/particles-leptons.html#field-inertia) · [Measurements](../../docs/LSS/data/reciprocal_seam_v5/world/mass-motion.json) · [Numerical checks](../../tools/verify-v5-motion.mjs)

### 2b · Positions and clocks

Reciprocal Seam v5, Level 202, 20261216-v5-r13952-02 shot 0, manifest SHA-256
`e19aabc637ba02465c032deec76563468ba489a48b94d65d6d530af503b7459a`.
The registration covers twelve closed paths. The seven receivers C (observer 0),
A₀, A₁, A₂, B, B⁻ and B⁺ can distinguish the positions in each of the four
charts. Case 10 has one negative charge among neutral neighbours. Call
1576626790 the centre and 1576626791 and 1576629657 the first and second
leaves. C first registers them at counts 4626, 4627 and 4625 respectively.
The initial signed internal fields are zero. The two exits end on doubles.

The continued experiment is simulated. On each fresh copy hold the exterior
fixed and activate each contact once in its recorded order. One such list
gives the centre two visits, first to one leaf then to the other. Each leaf
has one visit. Set this duration to one, one path edge to one and ℏ to one.
Contact order and the opening counts supply no physical clock rate.

### 2a · Four readings on Case 10

1. **Charge spectroscopy.** At one and two lists record the position of the
   distinct charge. Use sharp launches and each pair in equal proportions
   at four relative quarter turns, with no intermediate reading. For each
   position projector P the two sets of probabilities determine the matrices
   A = U†PU and B = U†AU. Solve PU = UA and AU = UB simultaneously for all
   positions. Use the smallest right singular vector and its unitary polar
   factor. A common phase remains arbitrary. On the shortest arc the two
   spacings are 0.901375 and 2.248140 radians per list.
2. **Recoil.** Prepare the stationary mode with largest uniform overlap.
   Multiply by exp(iqx), using x = (0,1,−1). Five equally spaced kicks over
   a turn give the derivative at zero of the observed mean position, since
   the largest position difference is two. The first four stops determine
   a two-frequency sine sum. The remaining twenty confirm it. Both spacings
   agree with spectroscopy. The derivative at time zero of this interpolation
   gives inverse inertia 1.362686. Its reciprocal is 0.733845 with sampling
   interval [0.73319,0.73450] from spectroscopy. Adding one turn to the lower
   frequency changes the inferred inertia to 0.119808 at identical list
   readings. The response per list changes sign by list four.
3. **Unequal encounters.** In two lists compare a stay at the centre with
   excursions via either leaf. All return to the same charge and links.
   Reversing both incoming fields by f ↦ −3−f on new matched preparations
   cancels the signed electric detuning in the average of paired phases.
   With the exchange angle g from first-leaf counts, the residual cost η
   per active encounter is −0.00000017 ± 0.00000860. Injected costs +0.0125
   and −0.027 are recovered. A charge present even while waiting acquires
   a common phase invisible to the comparison.
4. **Mean energy and entropy.** At each stationary mode measure the centre
   probability x. On separate copies mark the second leaf at release,
   retaining both outcomes, then measure the first leaf probability y on
   list two. The contact calibration on these stationary mixtures gives
   differences of integrated generator expectation
   ΔK = 3.042607 Δx − 8.036933 Δy. Around the equal mixture both rates
   are 1/3. Their binary entropies in nats obey δS = ln(2) δp there.
   This gives δK = 4.389554 δS₁ − 11.594844 δS₂. The finite differences
   use probabilities. Applying the local entropy derivative to a large
   change would be incorrect.

**What fixes the zero?** Set the cost of symmetric exchange and the cost
at zero field to zero. Assume no other cost for carrying the negative
through the list. Let d be half the price of an excited link. Each contact
has exchange trace 2g, active trace 2η and two leaf alternatives at electric
cost 2d each. The two traces sum to T = 4(g+η) + 8d = 3.474926.
The determinant of the ordered product fixes the sum of stationary phases
modulo a turn. Choose zero extra turns. Completeness gives the same sum for
the three mean energies. For either set of gaps the lowest value is
(T − gap₁ − gap₂)/3.

| Reading per list | Conditional estimate | Sampling allowance |
|---|---:|---:|
| Stationary phase, radians | 0.108471 | ±0.000053 |
| Mean energy, ℏ per list | 0.108553 | ±0.000022 |
| Mean minus phase in these units | 0.0000823 | ±0.0000424 |

The source candidate and return phase differ because the contact generators
switch. Their difference cancels T. These are complementary readings of one
preparation, so averaging them would lose information. At a flat time-symmetric
slice, assigning all varying stress to contact midpoints in the proposed
linearized constraint predicts a fixed-volume area variation ratio of 14/9
at radii 3 and 2. The detector has measured neither these areas nor the
stress distribution. This calculation supplies no independent energy zero.

### What transfers

The forecast bank covers seven launches at 5, 12, 37 and 101 lists on each
of twelve paths. All 1,064 scalar probabilities pass. Copying the location
after each layer fails 1,018 checks. A 0.0125 cost at the original position
fails 998. Adding 0.25 to all positions per layer fails none. It shifts
both Case 10 estimates by 0.50. Changing the two opening fields to −1
with the corresponding boundary adjustment gives 0.073785 ± 0.000052 for
the stationary phase and 0.036748 ± 0.000053 after subtracting the initial
electric cost throughout both contacts. Only (0,0) was the archived setting.

One positive third among neutral singles gives effective inertia 0.732291
on three positions and 0.499714 on five. Unit-speed relativistic dispersion
fails on every path for both p = πj/n and p = 2 sin(πj/(2n)). On the
five-position path even fitting speed and rest energy on the first two gaps
misses the fourth. These are limited tests of two supplied momentum rules.
Neither a lepton identity nor an intrinsic rest energy follows.

Use `node tools/verify-v5-motion.mjs` from the repository root. The JSON
orders the cases from 0 to 11. The simulated rate banks use multinomial or
binomial draws. The main bank uses 2^46 trials per setting and a simultaneous
Hoeffding allowance over up to 200,000 rates at risk 0.001. The separate
interference bank uses 2^44 and up to 8,192 rates at the same risk. The
joint bounds add the two risks. Exact probability recoil and earlier,
lower-count entropy runs serve as cross-checks. These sampling bounds
exclude errors in the supplied preparation, response calibration, clock,
winding and reference. An arbitrary additional cost for the negative charge
remains compatible with the records.

### 2b · Conditional electron clock

[Calibration](../../docs/LSS/data/reciprocal_seam_v5/world/electron-clock.json) · [Calculator](../../tools/v5-electron-clock.mjs)

For a user-selected reference assign the Case 10 stationary return phase θ
on the (0,0) opening to the electron. Use the [NIST constants](https://physics.nist.gov/cuu/Constants/Table/allascii.txt)
for ℏ in eV s, the electron mass energy equivalent and the Planck time.
Then T = ℏθ/(mₑc²) gives (1.39720 ± 0.00068) × 10⁻²² s per complete list.
This is the average of 6.9860 × 10⁻²³ s per centre contact. Equal durations
for the individual contacts would be an additional hypothesis. The phase
allowance gives the stated bound. The standard uncertainty from the
external electron energy alone is 4.4 × 10⁻³² s. A change of reference,
winding or preparation is outside these uncertainties.

**2a.** Hold this calibration fixed when comparing energies on the same
clock. For a phase φ per list the assigned energy is φ mₑc²/θ. On the
(−1,−1) control this gives 347.6 keV, with the conservative sampling range
347.18 to 348.01 keV. The response includes the field. The clock assumes
the identity and cannot establish it. A Planck time per centre contact
would require about 4.19 × 10⁻²³ radians per contact for the electron,
whereas the measured stationary phase averages 0.054235 radians per contact
on the chosen branch and reference.

Run `node tools/v5-electron-clock.mjs` to check the conversions and input
digest. Use `--write` to rebuild the calibration after a reviewed input change.

## Stationary energies at sustained Level 202 openings

[Group readings and controls](../../docs/LSS/data/reciprocal_seam_v5/world/stationary-openings.json) · [Individual estimates](../../docs/LSS/data/reciprocal_seam_v5/world/stationary-openings.csv.gz) · [Replay](../../tools/verify-v5-openings.mjs)

**2b · Natural openings.** Use the same Level 202 campaign, manifest and
seven receivers as the three-position experiment. Match the first count at
observer 0, the coordinates in all four charts and the signed charge to the
four-reading archive. Of 896,813 sustained centres, 46,966 have three
distinct contacts with neighbours of one common charge different from that
of the centre. The subsequent isolated release on fresh copies supplies
the timing and motion. Use the observed exchange angle at 1118–1119 and
transfer the Case 10 calibration by equal duration per ordered contact
layer. Each four-position release takes three such layers at the centre.
The duration transfer is a hypothesis. The JSON also gives the value
under equal duration per whole list.

**2a · Energy inversion.** Use the first 32 centre return probabilities
on the [single-receiver test](#2a-and-2b--recover-spacings-from-a-single-receiver).
Keep the 13,231 cases giving six positive spacings compatible with a
four-position unitary. They passed 66,155 reserved comparisons. An
additional 33,735 cases exceed the rank bound. Do not assign them an
energy through this inversion.

Let q be the absolute difference in thirds. The calibrated generator at
each contact gives trace 2g from exchange and 3χq² from the three
displaced positions with one excited link. With the same zero and
winding choices as Case 10, the sum of the four phases is 6g + 9χq².
For each of q = 1, 3, 4 the contact calibration orders the six ascending
spacings with the second, third and sixth measured from the low mode.
An unlabelled return spectrum alone has a reflection ambiguity. Subtract
those three spacings and divide by four. Multiply by two thirds of
the Case 10 eV factor to account for the list duration. The CSV reports
this estimate per opening. The four-site transfer prediction separately
uses the low eigenphase of the three ordered contacts, without any
measured spacing. The largest spacing discrepancy is below 0.000022 rad.
The calibration bound propagates an operator change of at most
6δg + 3q²δχ through the ordered product and the electron clock interval.
It excludes the choice of reference, timing model and release. The JSON
reports the empirical spread of the per-opening inversion separately.

| Centre and surrounding charge, either order | All spectra | Four sustained positions | Predicted stationary response in keV |
|---|---:|---:|---:|
| 0 and +⅓ | 5,522 | 307 | 65.29 ± 0.04 |
| 0 and −1 | 2,313 | 111 | 577.01 ± 0.29 |
| −1 and +⅓ | 5,396 | 309 | 1,008.37 ± 0.50 |

On reversing the charges the median estimates agree within 0.1 eV for
each pair. Equal neighbouring labels in the four-position description
make this symmetry explicit. Only the squared difference enters the
electric term. The measured frequencies confirm the dependence. Varying
the neighbours of a fixed charge changes the energy. Treating the three
values as three intrinsic species would fail both comparisons.

**Closure control.** Among all 46,966 centres, 3,199 have independent
four-reading matches at all four positions. Of these, 727 pass the
spectral test, with at least two exterior contacts lacking a witnessed
double in each case. A negative external load in the JSON denotes a
missing witness. Keep the isolation assumption on every such release.
The 13 separate closed, resolved pairs with four matching readings at
each end have a different schedule. Using one layer per visit, their
lower energy is the measured exchange angle minus the sharp launch
excess. The same three contrasts give 43.49, 382.17 and 665.08 keV.
The five sustained negative openings with a vacancy also give 382.17 keV.
Of the twelve closed paths, six distinct charges match the four-reading
register, and only Case 0 passes at every position. Its +⅓ against two
neutrals gives 86.03 keV. No record satisfies the seven particle
identification tests. The conditional response files stay separate from
the particle catalogue.

Run `node tools/verify-v5-openings.mjs` for the archive joins, three
orientation reversals, phase arithmetic and smaller controls. Use
`node tools/verify-v5-returns.mjs` for the earlier detector checks.

## Matched field reversals and the charged lepton ratio

[Readings](../../docs/LSS/data/reciprocal_seam_v5/world/field-reversal.json) · [Numerical checks](../../tools/verify-v5-reversal.mjs)

**2b · Registration.** On the same v5 Level 202 shot and manifest as
the stationary openings, use one previously registered example per
ordered charge pair. The seven first counts for each of the four positions
are in `meta.times`. On fresh isolated copies keep each set of positions,
charge labels and contact order fixed. One return repeats three contacts
at the centre and one at each leaf. Compensate each changed internal field
at the boundary. This matches the preparation only. A replacement giving
all the same records remains possible.

**2a · Ratios.** Normalize the three responses to the smallest. The contact
calibration gives 1 ∶ 8.83791 ∶ 15.44490, the medians of the 727 groups
with four sustained positions give 1 ∶ 8.83794 ∶ 15.44495, and the 13
closed pairs give 1 ∶ 8.78737 ∶ 15.29230. In each comparison the common
duration cancels. For energies a < b < c, (c−a)/(b−a) also cancels
a common additive offset. Its value 1.84295 on the four-position release
disagrees with 16.89391 for the [NIST charged lepton masses](https://physics.nist.gov/cuu/Constants/Table/allascii.txt).
The ratio ranges use extrema of input intervals. For the NIST comparison
the interval endpoints are one quoted standard uncertainty on each ratio.

**Matched field test.** Let d be neighbour minus centre charge in thirds,
f the common signed starting field, and D = d² + 2fd. The electric
increment of one displaced link in a layer is χD. Replacing f by −d−f
negates it. To distinguish a centre energy κ relative to a leaf, measure
first-leaf arrival p from the centre and a,b from the equal and opposite
coherent combinations of centre and first leaf. No other contact in that
list changes the first leaf occupancy. On the small exchange branch let
z = (b−a)/(2p) and g = asin(√(p(1+z²)))/√(1+z²). Then 2gz = χD−κ.
Negating the mean of this reading and its mirror recovers κ. This
distinguishes a cost at the centre from one following the charge everywhere.

Independently reconstruct the four-mode phase gaps from one- and two-list
readings as above. Remove the initial field cost on each setting. With
zero common price and the original phase branch, the sum of the phases
is 6g + 9χD. At D = 3 the two smaller bands give the same lowest phase,
0.062090 ± 0.000090 radians per return in either charge orientation.
At D = 0 the highest band gives zero within the same allowance. These
are simulated controls. The new rate bank uses 2^46 trials per setting
and a simultaneous sampling risk of 0.001 for at most 200,000 rates.
The previously measured exchange and field calibration has its own
allowance. Check the 936 held probabilities at returns 5, 12 and 37
with `node tools/verify-v5-reversal.mjs`.

### Common external fields and regional entropy

[Field grid and held detector readings](../../docs/LSS/data/reciprocal_seam_v5/world/field-environment.json)

Use the six openings and clocks above. For each common field triple in
{−4,…,4}³ allow either sign for each charge difference separately. These
limits span the preceding controlled fields. Other external preparations
remain possible. Order the lowest phases a ≤ b ≤ c from the three
responses. Give a fit the freedom to change both scale and common origin.
For the reference spacing ratio R test (c−a) − R(b−a) = 0. Sorting
changes no component by more than the maximum input error e. Thus with
the quoted reference radius δR the allowance is 2(R+δR)e + δR(b−a).
No combination passes. Even the best case has absolute residual 0.00027043
against allowance 0.00009247. This is a finite calibration test. The
choice closest to the target uses the target itself and has no predictive
standing.

**2a · Reproduction.** For centre 0 and three leaves i set
Dᵢ = d² + 2d fᵢ, for signed contrast d in thirds. Each of the three
successive generators is the common diagonal χ(0,D₁,D₂,D₃) plus
g times the outer product of the centre minus active leaf unit vectors.
The diagonal removes the common opening electric cost. Multiply the three
exp(−iH) matrices in time order and use the lowest phase on the branch
continued from symmetric exchange. With zero electric term the phases
span 0 to 2.921 radians. Turning on the electric term moves any phase
by at most 3χ max|Dᵢ| ≤ 1.334 radians, so the cut at −1.6 is safe.
The bound follows by integrating the generator variation, at most the
sum of the three operator norms. For calibration errors the product
distance is bounded by 6δg + 3 max|Dᵢ| δχ. Convert chord to angle by
twice the arcsine of half that bound. Direct native propagation confirms
all 4,374 signed settings. With the original electron scale even the
muon phase modulo one turn lies above this low branch. Additional full
turns alone cannot repair the comparison.

**2a and 2b · Regional control.** Use the same sites at zero opening
field. Prepare populations (.35,.25,.20,.20) in centre and contact order,
with only the centre and first leaf coherent. Set their off-diagonal
entry to (X−iY)/2, X=.20, with Y=.05 or .35 on separate copies.
The first-contact generator is real. Its mean and all initial populations
agree between these mixtures. On other copies rotate the first leaf by
π/2 or π and measure its charge after the list. With u the first-leaf
row of the first contact, the rate minus the diagonal prediction is
Re(u₀ conjugate(u₁) exp(−i angle) (X−iY)). The two readings determine
X and Y and predict the held zero-rotation rate. All twelve pass.
For centre and leaf populations a,b let N = a+b and
L = √((a−b)²+X²+Y²). The entropy of the regional detector uses
probabilities 1−N and (N±L)/2. The change is −0.11337 nats within
0.00003. Adding a common generator offset changes neither that entropy
nor the held probability, as the evolution acquires only a common phase.
This test does not supply a calibrated area response or identify the
detector entropy with the entire gravitational source.
