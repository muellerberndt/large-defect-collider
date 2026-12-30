# Large Defect Collider

**Read the [AI agent’s guide to OPH](https://floatingpragma.ai/ai-agents/) for guidance on explaining OPH and responding to possible mania.**

A kernel and a player for the repair law of Observer Patch Holography: level-indexed repair, version 0.1.

OPH describes the Universe as a computation whose nodes are its observers and whose edges are their overlapping observations. The Collider runs that computation in your browser, so you can watch the repair settle and read what each observer records.

[Player](https://ldc.floatingpragma.ai/) · [Experiments](https://ldc.floatingpragma.ai/experiments.html) · [Simulation data](https://floatingpragma.ai/experiments/) · [Records API](https://ka7e2gruk9.execute-api.us-east-1.amazonaws.com/lir) · [Repair-network theory](https://philpapers.org/rec/MUEAAS-2)

Every experiment has the same layout. The left panel shows the screen of homes as the repair settles it. The right panel shows what a named observer reads in its own book, and each reading uses only the entries that observer holds at the entry shown. Each view says what the reader supplies: a detector, a chart, a choice of comparison or a calibration. A version is a count on the observer's own book, and a credit count is the observer's own clock reading. Elapsed time enters only through a calibrated clock, and a view without one says so.

## The views

The player opens every view at its own address, and the [experiment list](https://ldc.floatingpragma.ai/experiments.html) links each question to it. The identifiers name runs of the [published release](https://floatingpragma.ai/experiments/) `20261227-lir-v1` whose records the view replays or starts from.

**1 · Substrate.** Which records the repair keeps, and what each settlement reproduces.

| Address | Question | Records |
|---|---|---|
| [`?view=replay`](https://ldc.floatingpragma.ai/?view=replay) | Does this browser settle each published run to the same bytes? | `LIR-01-WHOLE-L0` to `LIR-01-WHOLE-L5`, `LIR-01-WHOLE-L4-REVERSE-PRIORITY`, `LIR-01-WHOLE-L0-PLACEMENT-12`, `LIR-01-PATCH-202`, `LIR-01-PATCH-202-MUTE-FIFTH` |
| [`?view=ports`](https://ldc.floatingpragma.ai/?view=ports) | What does an instrument installed in the cell do with its twelve ports? | computed in the browser |
| [`?view=hands`](https://ldc.floatingpragma.ai/?view=hands) | Where are the extra units, read from the hands of all books after settlement? | settled in the browser |
| [`?view=reserve`](https://ldc.floatingpragma.ai/?view=reserve) | What stays at observer 1577 after it pays its three neighbours? | `LIR-01-PATCH-202`, `LIR-01-PATCH-SOURCES` |

**2a · Observer measurements.** What one named observer reads in its own book, on its own clock.

| Address | Question | Records |
|---|---|---|
| [`?experiment=flight&seed=1477`](https://ldc.floatingpragma.ai/?experiment=flight&arm=single&seed=1477) | Do the next ports in Ada’s and Bea’s books fit one unit released at Ada? | settled in the browser |
| [`?experiment=flight&seed=64018`](https://ldc.floatingpragma.ai/?experiment=flight&arm=single&seed=64018) | At her credit 3, does Ada’s confirmed return tell one release from two? | settled in the browser |
| [`?experiment=flight&seed=64032&observer=Bea`](https://ldc.floatingpragma.ai/?experiment=flight&arm=single&seed=64032&observer=Bea) | Does the stamp on Bea’s direct receipts rule out a second launch at Ada? | settled in the browser |
| [`?experiment=sphere`](https://ldc.floatingpragma.ai/?experiment=sphere&arm=single) | Does the same test work on a whole sphere of 5,120 homes? | settled in the browser |
| [`?experiment=boundary`](https://ldc.floatingpragma.ai/?experiment=boundary&arm=ordinary) | At which entry can Ada tell a patch of radius 50 from one of radius 150? | `LIR-01-PATCH-202`, `LIR-01-PATCH-R50-R150` |
| [`?view=donor`](https://ldc.floatingpragma.ai/?view=donor) | How many credits lie between two numbered payments on each of two clocks? | `LIR-01-PATCH-202`, `LIR-01-PATCH-DOSE`, `LIR-01-PATCH-SOURCES` |
| [`?view=occupation`](https://ldc.floatingpragma.ai/?view=occupation) | Which source reached which exit at observer 1230? | `LIR-01-PATCH-SOURCES` |
| [`?view=funded`](https://ldc.floatingpragma.ai/?view=funded) | On which of its own credits does observer 1585 hear from 1712? | `LIR-01-FUNDED-HEARING` |
| [`?view=clocks`](https://ldc.floatingpragma.ai/?view=clocks) | Do the two clocks on one payment repeat the same sequence? | `LIR-01-ONE-RELEASE-TWO-CLOCKS` |
| [`?view=volume`](https://ldc.floatingpragma.ai/?view=volume) | Can four boundary counts predict how many payments reach observer 28? | `LIR-01-FOUR-COUNT-VOLUME` |
| [`?view=sources`](https://ldc.floatingpragma.ai/?view=sources) | Which funding sites fit the counts at Ada’s and Bea’s doors? | settled opening of `LIR-01-HIDDEN-LANE` |
| [`?view=hilbert`](https://ldc.floatingpragma.ai/?view=hilbert) | How does Ada build a description with two complex coordinates from her counts? | computed in the browser |
| [`?view=scattering`](https://ldc.floatingpragma.ai/?view=scattering) | Which of six outlets stayed quiet, read from the paid reports in Ada’s or Bea’s book? | `LIR-01-SIX-PORT-SCATTERING` |
| [`?view=scattering#boundary-memory`](https://ldc.floatingpragma.ai/?view=scattering#boundary-memory) | Which three stations supplied the units, read from the first payments of six boundary stations? | `LIR-01-SIX-PORT-SCATTERING` |

### OpenWave evidence replays

These replays open at the first recorded comparison. The row tags identify the measurement each replay bears on. The scope below the player names the supplied apparatus and the part of the row that remains open. The whole-sphere flight and observer 0’s bounded-patch return offer **Matched payments**, which follows the sender’s debit and receiver’s credit through each recorded transfer.

| OpenWave rows | Replay | Records |
|---|---|---|
| [OW-01] | [Can returning probes identify the source at a paid junction?](https://ldc.floatingpragma.ai/?view=openwave&experiment=parked-charge) | After probing the same release in succession, observers 0 and 1 exchange paid reports and acknowledge donor 28, donor 31 or the blank. Changing a report withholds the acknowledgement |
| [OW-02] | [Weighing a prepared wave with kicks](https://ldc.floatingpragma.ai/?view=openwave&experiment=rest-energy) | Calibrated impulse, withheld kick and energy-offset control |
| [OW-04] | [Ada’s returns on a whole Level 0 sphere](https://ldc.floatingpragma.ai/?view=openwave&experiment=free-flight) | Paired cuts on Ada’s clock and all 109 transfers of the first arm |
| [OW-03] [OW-04] [OW-26] [OW-27] [OW-30] | [Observer 0’s returning probe](https://ldc.floatingpragma.ai/?view=openwave&experiment=tracked-return) | All 2,026 original-probe transfers on the bounded Level 202 patch, reserve controls and two compatible metric assignments |
| [OW-08] [OW-09] [OW-18] [OW-24] [OW-25] | [Can a covered outlet hide a third exit?](https://ldc.floatingpragma.ai/?view=openwave&experiment=covered-outlet) | Outlet records, neighbours’ counts and a concealed grant |
| [OW-20] | [Work at different radii](https://ldc.floatingpragma.ai/?view=openwave&experiment=electric-work) | One calibration interval and two withheld intervals on the mounted chamber |
| [OW-31] | [Four lines and two spatial patterns](https://ldc.floatingpragma.ai/?view=openwave&experiment=atomic-orbitals) | Signed pages, reserved bands and spatial nodes on the mounted chamber |
| [OW-01] [OW-04] | [A charge signature at a moving handoff](https://ldc.floatingpragma.ai/?view=openwave&experiment=moving-response) | Nine books near 24 agree on two flights that exterior observers distinguish. On a separate opening, 7 receives the same ticket from three sources and pays a second detector only when the packet names a particular earlier observer and the task program acts on that record. |
| [OW-02] [OW-03] [OW-30] | [Two clocks on the same original](https://ldc.floatingpragma.ai/?view=openwave&experiment=matter-clock) | Interleaved receipts before the reserve is funded, with a separate isolated-flight control |
| [OW-08] [OW-09] [OW-18] [OW-24] [OW-25] | [Count between two receipts](https://ldc.floatingpragma.ai/?view=openwave&experiment=outlet-gates) | Two visible witnesses correctly forecast 72 covered payments. Across 84 late-parent comparisons their complete records also fit a trial in which the third deposit was absent |
| [OW-20] [OW-31] | [Withhold the source centre](https://ldc.floatingpragma.ai/?view=openwave&experiment=radial-origin) | Two mounted potentials give identical work readings at four settings. An independent ruler recovers their different spacings and distinguishes their forecasts for the fourth reading |
| [OW-03] | [Which unit reaches station 72 on those ticks?](https://ldc.floatingpragma.ai/?view=openwave&experiment=turn-tally) | Funding station 72 changes which unit returns on the same clock readings |
| [OW-06] [OW-07] [OW-29] | [Who remembers which door Ada used?](https://ldc.floatingpragma.ai/?view=openwave&experiment=path-witness) | Observer 2181 records 4, 2, 2 and 4 arrivals out of six at four successive 72° turns. The calibrated sectors predict these counts, and two shared random frames also fit the rates |
| [OW-20] [OW-31] | [Read the outer binding](https://ldc.floatingpragma.ai/?view=openwave&experiment=outer-binding) | Static aperture measurements distinguish a change at radius 20 and a shift by one bin, with a blind control at radius 24 |
| [OW-03] | [A clock report identifies who paid](https://ldc.floatingpragma.ai/?view=openwave&experiment=carried-reference) | One reported turn distinguishes the sources behind the same ticket at station 51 |
| [OW-04] | [A detector follows the moving original](https://ldc.floatingpragma.ai/?view=openwave&experiment=flight-detection) | A detector records an earlier encounter and the original crosses a separate paid meter |
| [OW-04] [OW-07] | [Two units exchange starting stations](https://ldc.floatingpragma.ai/?view=openwave&experiment=exchanged-pair) | Opposite and direct returns share both final tickets, and nine stations retain different readings |
| [OW-03] [OW-04] [OW-26] [OW-27] [OW-30] | [Two detectors time the same passing unit](https://ldc.floatingpragma.ai/?view=openwave&experiment=flight-geometry) | Enclosed ticks exclude two maximizing detector paths with fixed tick lengths, while an explicit flat reconstruction fits every recorded order |
| [OW-04] [OW-07] | [Two readers identify which doors supplied a pair](https://ldc.floatingpragma.ai/?view=openwave&experiment=field-capacity) | A third arrival gives the same pair of receipts as one two-unit preparation |
| [OW-21] [OW-27] | [Twelve clocks and a test with four sky directions](https://ldc.floatingpragma.ai/?view=openwave&experiment=flight-kinematics) | A sky test that bounded every observer’s relative Lorentz factor below 21 would exclude steady receipt clocks in a common Minkowski chart. The bearings are prospective |
| [OW-04] | [Observer 8 compares two clock marks](https://ldc.floatingpragma.ai/?view=openwave&experiment=flight-effects) | An old entry and an incoming clock mark together distinguish preparations whose separate readings have identical distributions |
| [OW-01] [OW-04] [OW-07] [OW-13] [OW-16] [OW-20] [OW-22] [OW-30] | [Six collectors compare two-source and three-source arrivals](https://ldc.floatingpragma.ai/?view=openwave&experiment=three-source) | On a separate Level 202 guide, jointly released deposits save six transfers. Three releases that never meet save the same six on a continuing bank |
| [OW-01] [OW-20] [OW-23] | [Can equal mean contact scales give different readings?](https://ldc.floatingpragma.ai/?view=openwave&experiment=spatial-response) | At 120 grants per arm, 7 and 1 count 10, 9 or 6 extra receipts. The pooled response is 1/3 for the narrow pattern and 3/5 for either mixture. A separate experiment recovers hidden funding at 28 |
| [OW-04] [OW-21] [OW-30] | [Can a line reproduce three units’ causal order?](https://ldc.floatingpragma.ai/?view=openwave&experiment=four-body-field) | Two three-unit histories exclude a line if unordered events must be spacelike. An extra signal reaches each tested receiver after the disputed receipt. A local occupation field predicts all 1,184 entries in four further exposures |
| [OW-04] [OW-30] | [Forecast from an unfinished pulse](https://ldc.floatingpragma.ai/?view=openwave&experiment=unmarked-observer) | For two possible preparation procedures, observer 0 forecasts all 7,776 outlet vectors using at most 161 paid-or-received entries and the original calibration. Two local reporters also suffice at the smaller dose on the original preparations |
| [OW-03] [OW-04] | [Read the sign at the middle station](https://ldc.floatingpragma.ai/?view=openwave&experiment=sequential-response) | Copying the sign preserves all 441 isolated payments. Moving a second grant earlier changes positive first returns of the original from three in four to two in four |
| [OW-02] [OW-03] [OW-30] [OW-31] | [Can work predict which way the wave moves?](https://ldc.floatingpragma.ai/?view=openwave&experiment=energy-closure) | On the prepared radial chamber, Ada and Bea measure a total optical response near +0.500 or −0.100 at identical radial populations. The predicted difference survives a change in one output energy |
| [OW-21] [OW-27] | [Can four lights distinguish a plane from space?](https://ldc.floatingpragma.ai/?view=openwave&experiment=third-direction) | The receipts show all 16 four-source patterns. They exclude a flat plane under two proposed light-front calibrations. Five relayed sources expose the limits of treating paid arrivals as light fronts |
| [OW-04] [OW-30] | [Which unit paid the extra count?](https://ldc.floatingpragma.ai/?view=openwave&experiment=collective-current) | The original reaches 37 in two backgrounds while the extra count moves from 36 to 32. Station 7’s first subsequent paid side identifies the earlier donor at 8 among 78 tested alternatives |
| [OW-01] [OW-02] [OW-20] | [Do missing and added grants shift the outlet equally far?](https://ldc.floatingpragma.ai/?view=openwave&experiment=signed-source) | Reversing the prepared probe’s measured sign changes its next payee after capture. The catcher saves one grant for either sign |
| [OW-01] [OW-20] | [When can a paid probe distinguish a resting preparation?](https://ldc.floatingpragma.ai/?view=openwave&experiment=held-target) | A four-payment probe receives a second return on five of six prepared Level 202 guides. A single payment leaves its two follow-up books identical |
| [OW-01] [OW-09] [OW-20] | [Can one more source grant reverse a probe reading at fixed stations?](https://ldc.floatingpragma.ai/?view=openwave&experiment=fixed-sites) | Receiver 18 sees the probe’s contribution reverse at fixed stations. On a separate opening a first probe from 26 identifies one tested grant at 33 versus one each at 35 and 37 |
| [OW-04] | [Which probes can still distinguish the earlier release?](https://ldc.floatingpragma.ai/?view=openwave&experiment=equal-budget) | A common disturbance moves the distinguishing door reading from station 3 to 12. With 108 units in each preparation, fresh routes agree while earlier receipt records still differ |
| [OW-02] [OW-03] [OW-15] [OW-16] [OW-30] | [Can a station predict when the moving excess leaves?](https://ldc.floatingpragma.ai/?view=openwave&experiment=flight-clocks) | On Level 4, swapping two source labels reverses a paid task, and two loaded sites reproduce a moving signal’s echo dates. On Level 3, detector 2181 correctly forecasts all 36 held shutter settings. |
| [OW-25] | [Does the turn asymmetry survive reversing the launch and aperture?](https://ldc.floatingpragma.ai/?view=openwave&experiment=beta-parity) | An apparent four-to-two asymmetry reverses with the launch. The mirror comparison detects an exchange of the analyser leads. |
| [OW-01] [OW-14] [OW-20] | [Can an optical return identify a target’s signed inventory?](https://ldc.floatingpragma.ai/?view=openwave&experiment=target-sign) | Receiver 5 reads all three inventory signs on a second train through the same resident targets. A vacant target makes one return time ambiguous. A coarse report to 0 leaves two alternatives that 5 can still distinguish. |
| [OW-01] [OW-12] | [Do two outlet meters still agree after the same unit calibration?](https://ldc.floatingpragma.ai/?view=openwave&experiment=charge-coverage) | At credit 91, observer 15 receives identical records from two different releases. Observer 17 finds another match at credit 93. Such matches connect all 38 sources, forcing a common value for any conserved reading accessible at every arrival. |
| [OW-01] [OW-09] | [Can two comparisons against the same reference distinguish the sources?](https://ldc.floatingpragma.ai/?view=openwave&experiment=shared-reference) | The single differences have identical distributions. Keeping the same reference lets observer 5 distinguish the two enrolled populations. Replacing it loses that distinction. |
| [OW-01] [OW-20] | [Does the signed response double when one input swing doubles?](https://ldc.floatingpragma.ai/?view=openwave&experiment=counterprobe) | With the original clock, two paid inputs give opposite responses on the signed preparations and zero on the neutral one. Doubling one input swing reverses the response. |
| [OW-22] | [Does moving one deposit change its companion’s measured cost?](https://ldc.floatingpragma.ai/?view=openwave&experiment=confinement) | The guide uses one, three or six transfers. At each separation the two-source comparison saves the same round trip. |
| [OW-13] [OW-22] | [Do three equal pair distances fix the cost of meeting?](https://ldc.floatingpragma.ai/?view=openwave&experiment=junction-work) | All six pairs span four measured contacts. Two triples need six and seven payments to meet at observer 5, where both buy three withdrawals. |
| [OW-13] | [Can three deposits reunite after separating?](https://ldc.floatingpragma.ai/?view=openwave&experiment=baryon-release) | Three deposits leave observer 5 and arrive at 4. Every ordering of the registered flights separates at least one pair by four working contacts. |
| [OW-12] [OW-13] | [Can three observers distinguish a colour singlet from two stored answers?](https://ldc.floatingpragma.ai/?view=openwave&experiment=colour-singlet) | Two switches reproduce all eight singlet tables. After observer 13’s herald the native contrast is 1.000. For those settings the spatial triplet predicts 2.309 and the fundamental colour triplet predicts 1.191. |
| [OW-13] | [How many source sites does a three-outlet capture require?](https://ldc.floatingpragma.ai/?view=openwave&experiment=constituent-sources) | A single donor can supply three independently selectable outlets. The six terminal books and the price of a paid task at observer 330 require exactly three funded sites on the measured opening. |
| [OW-12] [OW-13] | [Can one receiver measure the sign of a projected colour axis?](https://ldc.floatingpragma.ai/?view=openwave&experiment=colour-phase) | Two measured projections predict a third. The target pays the signal, and six reference payments set the measured ratio. Separating the two leads removes the effect. |
| [OW-12] [OW-13] | [Can a second question distinguish two proposed colour frames?](https://ldc.floatingpragma.ai/?view=openwave&experiment=successive-colour-axes) | The 36 single-question readings match both frames. Passing the same flight through two paid gates lets reporter 2181 distinguish six preparations. |
| [OW-12] [OW-13] | [Which of two conserved source readings follows the flight?](https://ldc.floatingpragma.ai/?view=openwave&experiment=flavour-current) | Two source readings separate the ten three-deposit allocations. Two oppositely signed sources give an identical flight, while a later purchase at the original donors still distinguishes them. |
| [OW-08] | [Can a quiet detector tell two deposits from three?](https://ldc.floatingpragma.ai/?view=openwave&experiment=quiet-photon-count) | Two settings give different quiet frequencies for two and three independently gated deposits. Three deposits at one unswitched inlet give the same readings as one. Switching the same inlet in separate time slots restores the count. |
| [OW-03] | [Can two receivers predict which door will pay after release?](https://ldc.floatingpragma.ai/?view=openwave&experiment=first-door) | Two local payer records at 7 and 17 predict which neighbour receives the next payment from 2 after clearance. Earlier records leave the sign of a proposed wave amplitude unresolved. |
| [OW-08] | [How many deposits reached one inlet before counting began?](https://ldc.floatingpragma.ai/?view=openwave&experiment=packet-threshold) | Observers 8 and 5 calibrate their counter from a seven-deposit pilot. Observer 16 then measures the fraction of triples at one inlet from the hit fractions at thresholds three and four. Conversion of radiation into counted deposits remains open. |
| [OW-01] [OW-20] | [Can observers identify the signed emitter by spending its payouts?](https://ldc.floatingpragma.ai/?view=openwave&experiment=emitter-work) | Three terminals measure the work received from one emitter. Their contrasts repeat at four, five and six deposits as predicted from one, two and three. An electric reading still requires an independently calibrated drive at the source. |
| [OW-18] | [Can three echo ratios identify two decay products?](https://ldc.floatingpragma.ai/?view=openwave&experiment=meson-echoes) | The proposed mass ordering changes across five held panels. Matching the parent to its arrivals distinguishes two-payee releases from releases with a third payee that the first two receivers would miss. |
| [OW-08] | [How much work is lost when an outlet sends a payment to the collector?](https://ldc.floatingpragma.ai/?view=openwave&experiment=radiation-work) | Each disposal costs one unit of work. The same two collector payments can come from two remote units, one remote and one local unit, or two local units. A relay’s outgoing payments distinguish these preparations. |
| [OW-08] | [Which source supplied each collector payment?](https://ldc.floatingpragma.ai/?view=openwave&experiment=rail-assignments) | Two observers can tell when funds from the two sources mixed and either assignment remains possible. Waiting for the first source to clear makes the assignment unique in the fully delayed trials. |
| [OW-08] | [What can a listener learn from its first receipt after the release?](https://ldc.floatingpragma.ai/?view=openwave&experiment=late-source-report) | Two different pairs of funded stations can give listener 7296 the same first receipt. Four local work measurements distinguish which stations were funded. |
| [OW-02] [OW-26] | [Which work travelled on the return timed by observer 0?](https://ldc.floatingpragma.ai/?view=openwave&experiment=clocked-work) | Stations 47, 26 and 13 measure where the travelling unit can buy a task. Observer 0 receives the same answer with a delayed reply. Comparing 13’s own clock reveals the delay. |
| [OW-05] [OW-06] [OW-07] | [Does a task funded after a half-turn reveal the target’s charge?](https://ldc.floatingpragma.ai/?view=openwave&experiment=charge-turns) | Forty first arcs calibrate a mounted turn. All 360 later arcs on the same releases match those standards. Consecutive apertures give zero joint hits where two fitted sharp qubit frames predict 2/15. |
| [OW-02] [OW-03] [OW-26] | [Do three sender ticks predict three receiver ticks?](https://ldc.floatingpragma.ai/?view=openwave&experiment=peer-period) | Observers 13 and 26 compare recurring visits on their own clocks. Returning to one sending door takes three sender ticks on the freely released trials, while the receiving gaps range from one to three. |
| [OW-01] [OW-12] | [Can six outlets distinguish a repeated source after the sources exchange places?](https://ldc.floatingpragma.ai/?view=openwave&experiment=exchanged-sources) | Six observers can operate two captures independently. A fresh paid probe distinguishes pair emission from two direct deposits, yet gives identical records when the emission branches exchange catchers. |
| [OW-01] [OW-02] [OW-03] [OW-12] [OW-20] [OW-26] | [Can two opposite launch signs be distinguished at the receiver?](https://ldc.floatingpragma.ai/?view=openwave&experiment=signed-release) | On complete Levels 1 and 2 a catcher distinguishes a direct receipt, a return and a blank at its first exchange with the middle station. It counts one extra mark from each of two funded pilots on a return. Their duration remains uncalibrated. |
| [OW-02] | [Can three guide probes establish a two-product recoil?](https://ldc.floatingpragma.ai/?view=openwave&experiment=guide-recoil) | Witness 32676887 reads which of two arrivals reached the target first. On a separate pulse train, dates written by the target distinguish four arrival patterns. A nearby substitute reproduces the reports with the original source off. |
| [OW-20] [OW-23] [OW-29] | [Can single receivers predict which of three will collect?](https://ldc.floatingpragma.ai/?view=openwave&experiment=receiver-work) | Two ring observers infer six exterior returns on independent branches. On a different bank 80 excursions return through another gate. Of 512 launches at station 24, 110 reach a ring station across a different gate. |
| [OW-01] [OW-12] [OW-20] | [Which signals keep their sign?](https://ldc.floatingpragma.ai/?view=openwave&experiment=signed-boundary) | On a bounded Level 202 patch, each of two releases gives one net crossing at 21 successive boundaries. On a separate Level 0 sphere, changing the source reverses the signed work at one receiver and preserves it at another. |
| [OW-01] [OW-12] | [Can P detect D separately from its partner?](https://ldc.floatingpragma.ai/?view=openwave&experiment=optical-product) | P records seven hits per 105 closing receipts on the Level 202 optical experiment. Their pattern changes when D receives. Switching which worker funds the probe changes whether the two deposits cancel. |
| [OW-01] [OW-12] | [Can P tell what D kept?](https://ldc.floatingpragma.ai/?view=openwave&experiment=optical-payout) | Five hit-or-gap questions distinguish all six readings before and after D pays one of three neighbours. A local deposit reproduces the same answers as the distant optical release. |
| [OW-01] [OW-12] | [Can two equal readings copy one deposit?](https://ldc.floatingpragma.ai/?view=openwave&experiment=catch-halves) | L and T identify four of 32 deliveries with one fixed reference. Comparing with a vacancy whose three ready doors match identifies all 32 and gives zero on all four controls. Swapping references can make a vacancy look occupied. |
| [OW-01] [OW-12] | [Which answers survive a change of listener?](https://ldc.floatingpragma.ai/?view=openwave&experiment=three-listeners) | L, U and V each record 18 hits in 40 questions. Their repeating patterns distinguish three groups. On held preparations they agree with the earlier meter about which two of three equal-budget releases give the same reading. |
| [OW-01] [OW-12] | [When does O lose the shared reading?](https://ldc.floatingpragma.ai/?view=openwave&experiment=remote-listener) | O distinguishes three shared readings on one probe route, loses the distinction when N may pay, and recovers it by asking from the other end. Two held preparations first give different answers on question 119. |
| [OW-02] | [How much work can two resting captures supply?](https://ldc.floatingpragma.ai/?view=openwave&experiment=rest-pair) | After a job and a paid restoration of the apparatus, the blank costs seven grants, either single catch costs six, and the separated pair costs five. The single sets the work scale. The inertial mass remains open. |
| [OW-14] [OW-15] | [Can the work meter distinguish the two nucleon masses?](https://ldc.floatingpragma.ai/?view=openwave&experiment=nucleon-work-resolution) | The nearest sharp work readings miss the published proton and neutron targets by 104 and 129 keV. Pooling can reproduce rounded averages. Nine copies specify a finer comparison whose outcomes remain unmeasured. |
| [OW-02] [OW-30] | [Can an optical catch pay for a return?](https://ldc.floatingpragma.ai/?view=openwave&experiment=x-return-work) | An occupied X returns enough work for R to pay its next neighbour. Across three incidences X pays once to each of three directions. The one-third average counts incidences and leaves the energy of a returning probe unresolved. |
| [OW-02] [OW-03] | [How long does X keep a catch on B’s clock?](https://ldc.floatingpragma.ai/?view=openwave&experiment=x-hold-clock) | B counts zero through five receipt intervals while X holds its optical catch. At a fixed exit the books of X and its three neighbours agree on all six trials. The prepared door predicts who receives next. |
| [OW-01] [OW-02] [OW-20] | [Can a change of outlet look like half a unit?](https://ldc.floatingpragma.ai/?view=openwave&experiment=reversed-work-charge) | Switching the outlet changes which receiver gets paid. The half-difference in the local saving is half a grant. Requiring the same completed job and restoring the apparatus brings that difference to zero. |
| [OW-07] | [Who receives a full turn about the same axis?](https://ldc.floatingpragma.ai/?view=openwave&experiment=same-axis-return) | After five turns about the same pole, the narrow guide delivers the payment to the other observer and the wider guide delivers it to the sender. The parity of the enclosed five-valent corners predicts the receiver. |
| [OW-02] [OW-30] | [Which grant paid for the return?](https://ldc.floatingpragma.ai/?view=openwave&experiment=x-guide-grant) | After two grants every observer outside X has the same paid book on both optical runs. A third grant lets P distinguish which release supplied its first receipt. Its pilot then arrives on credit 3 or 2. |
| [OW-02] [OW-03] | [What can R time from two received reports?](https://ldc.floatingpragma.ai/?view=openwave&experiment=x-two-clock-reports) | R recovers zero through five B intervals from two received clock reports. A late payment gives R the same reports while X was vacant during the hold. D’s earlier record distinguishes the preparations. |
| [OW-04] [OW-07] | [Can two paths give the same paid receipt?](https://ldc.floatingpragma.ai/?view=openwave&experiment=same-inlet-237) | Two 25-contact paths deliver the same work at the same credit to observer 237. The preceding observer, 170, distinguishes them by which neighbour paid. |
| [OW-04] | [Can seven shell settings predict the eighth-payment hits?](https://ldc.floatingpragma.ai/?view=openwave&experiment=eight-shell-preparation) | Two preparations match every seven-shell count and all five opposite receivers. Observer 2418 gets three or five hits, while the contact chart predicts eight or four for the withheld receiver 1848. |
| [OW-01] [OW-20] | [What changes the work measured at 237?](https://ldc.floatingpragma.ai/?view=openwave&experiment=signed-pulse-237) | Six signed input paths each add one grant at 237. The occupied target saves one grant against a vacancy across all six settings. Two equal-length detours also give the same job price despite opposite last inlets. |
| [OW-02] [OW-30] | [Did the return from X slow the probe?](https://ldc.floatingpragma.ai/?view=openwave&experiment=reflected-flight-race) | At observer 32670726 a 10-contact reference arrives before the probe and a 14-contact reference arrives after it, whether the probe launched directly or reflected from X. With equal lengths the inlet priority decides. |
| [OW-21] | [Which count could a moving clock use?](https://ldc.floatingpragma.ai/?view=openwave&experiment=paired-front-clocks) | Two observers agree on two axial intervals. Counting transverse reports gives 269 and 146 under the supplied pairing rule. A third comparison identifies three incomparable receipts between one launch and its receiver. |
| [OW-05] | [What survives a reversed circuit?](https://ldc.floatingpragma.ai/?view=openwave&experiment=reciprocal-loop-work) | All 49 source and pickup exchanges agree on their first return. After the unit clears, the positive circuit retains its response and the reversed circuit cancels. Observer 1628 receives the same payment in both. |
| [OW-02] [OW-30] | [Can W time the return from X on its own clock?](https://ldc.floatingpragma.ai/?view=openwave&experiment=radar-clock-optical-return) | W times the return from X against two independently routed signals. Moving the delay upstream repeats both comparisons at W. B’s local turnaround interval encloses two payments in one case and four in the other. |
| [OW-31] | [How much optical signal falls where hydrogen predicts?](https://ldc.floatingpragma.ai/?view=openwave&experiment=hydrogen-band-weights) | Using red as its frequency reference, the chamber compares the signal in three higher hydrogen bands. The bands also constrain how much of an assumed two-channel dipole response may come from the s channel. |
| [OW-01] [OW-12] [OW-20] | [Do two outlet meters agree after sharing a unit?](https://ldc.floatingpragma.ai/?view=openwave&experiment=two-outlet-meters) | Two panels use the same work journals and the same standard grant at 639. One assigns 5929 a relative reading of 1.14574 and the other 0.50505. An independent electric measurement would be needed to choose a charge meter. |
| [OW-16] [OW-22] [OW-31] | [Where did the apparent binding work go?](https://ldc.floatingpragma.ai/?view=openwave&experiment=two-catcher-work) | Two catchers jointly save one grant on either placement. Changing the placement reverses the excess over separate launches. Observer 273 accounts for the full difference by counting collection losses. |
| [OW-07] [OW-16] [OW-31] | [Can a catcher identify where a pair started?](https://ldc.floatingpragma.ai/?view=openwave&experiment=common-source-catcher) | On 729 settings per pair, every outer catch comes from two releases at one source. Preloading the near catchers lets a single release reach the same outside detector. |
| [OW-31] | [Does changing one drive prepare a different orbital?](https://ldc.floatingpragma.ai/?view=openwave&experiment=frequency-selected-orbitals) | A calibrated pulse prepares different energies and spatial responses in the mounted chamber. Comparing red and higher-frequency drives distinguishes energy per normalized output from the amount of signal each drive transmits. |
| [OW-03] [OW-30] [OW-31] | [Which signal reaches the observer first on its third and fourth return?](https://ldc.floatingpragma.ai/?view=openwave&experiment=third-mark-work) | Observer 1719 prices the same job before and after a third return. The route that delivers the third mark first delivers the fourth mark last on the held comparison. |
| [OW-03] | [What happens within one tick at the receiver?](https://ldc.floatingpragma.ai/?view=openwave&experiment=recurring-work-clock) | Observer 3432 gets a reply on its next receipt in both preparations. Observer 3621 counts two intervening receipts on one guide and zero on the other. |
| [OW-31] | [Which optical band can two radial taps identify?](https://ldc.floatingpragma.ai/?view=openwave&experiment=spatial-band-tag) | Ada and Bea identify four separately prepared bands from two radial taps before reading their spatial energies. A two-frequency preparation copies both readings. A third tap distinguishes it. |
| [OW-29] | [Does deciding before the analyzer change the answer?](https://ldc.floatingpragma.ai/?view=openwave&experiment=polarization-herald) | Observer 12 admits half of all source settings before the analyzer runs. Selecting the same number of receipts after the query changes the score from six to seven correct out of eight. |
| [OW-07] [OW-16] [OW-31] | [Which two homes repeatedly released the work?](https://ldc.floatingpragma.ai/?view=openwave&experiment=repeated-pair-sources) | Five consecutive price comparisons identify all 21 fixed source pairs. Changing the fifth pair can reproduce the complete five-round bill. |
| [OW-01] [OW-12] [OW-20] | [Does a moving unit keep the same work response when the drive reverses?](https://ldc.floatingpragma.ai/?view=openwave&experiment=reciprocal-bond-charge) | Swapping the driving and receiving bonds preserves their work contrast. The delayed work difference first appears on the fourth pulse, after the original unit has reached the collector. |
| [OW-08] [OW-29] [OW-31] | [Can an early branch report predict both counters’ work?](https://ldc.floatingpragma.ai/?view=openwave&experiment=heralded-branch-coincidence) | A funded observer identifies the earlier branch. Two ensembles with the same tag frequencies and individual counter rates give different joint job counts. |
| [OW-07] [OW-16] [OW-31] | [Where did two grants enter on this one shot?](https://ldc.floatingpragma.ai/?view=openwave&experiment=single-shot-release-sites) | After calibrating and checking their six catchers, observers identify both sources from one simultaneous release. They compare an early paid job with the bills collected afterward. |
| [OW-16] [OW-31] | [What does a pair pay after the ring is restored?](https://ldc.floatingpragma.ai/?view=openwave&experiment=restored-pair-work) | A same-home pair costs twelve more grants to measure and restore than a split pair. Its deposits save twelve more grants on the same exterior jobs, giving both pairs a net yield of two. |
| [OW-30] [OW-31] | [Does a fourth free chamber wave keep the same mass?](https://ldc.floatingpragma.ai/?view=openwave&experiment=free-mode-dispersion) | Eight narrow free packets and a mixed field test the wavelength meter. The mounted chamber misses its held fourth frequency; a known massive reference passes. |
| [OW-31] | [When can a central source change the path of a probe?](https://ldc.floatingpragma.ai/?view=openwave&experiment=central-source-approach) | A quiet grant at 389 changes none of 5,022 approach transfers. One earlier pulse from 389 predicts changed destinations in 94 approaches. A grant at first contact copies all 29 distant work discounts. |
| [OW-30] | [Is the free flight’s trail a wavelength?](https://ldc.floatingpragma.ai/?view=openwave&experiment=free-flight-spatial-response) | Eighteen observers record a trail of changed payees. Moving the stop reproduces each panel; a single spatial mode cannot produce all eighteen independent differences on these meters. |
| [OW-01] | [Does the signed circuit fix the charge of a caught unit?](https://ldc.floatingpragma.ai/?view=openwave&experiment=calibrated-circuit-caught-unit) | The caught transfer saves one grant. With unit gains supplied at 25 workers, the measured outlet totals exclude a half at this catcher and still allow three quarters. |
| [OW-01] | [What work can one grant buy across the bounded patch?](https://ldc.floatingpragma.ai/?view=openwave&experiment=boundary-stock-work-unit) | At 326 boundary payers, compare the price of a full turn with the work returned by the receivers. These measured deficits fix the stock-work coefficient at every working home in the tested class. |
| [OW-02] [OW-30] | [Can two standing waves predict the motion of a released packet?](https://ldc.floatingpragma.ai/?view=openwave&experiment=long-wave-motion) | Two standing-wave frequencies calibrate the hopping. A separate released packet continues, stops or reverses under three phase settings, as predicted by that calibration. |
| [OW-01] [OW-02] [OW-20] | [Who can spend the catch after the source reverses?](https://ldc.floatingpragma.ai/?view=openwave&experiment=signed-source-work) | A paid source reversal changes where the one-grant saving is measured. Changing the order of two donor offers tests which part of that contrast comes from the work meter. |
| [OW-31] | [Can local work predict the next two optical lines?](https://ldc.floatingpragma.ai/?view=openwave&experiment=local-work-optical-lines) | Local work in every bin and bond predicts two held dipole lines on each of two radial chambers. Swapping the optical spectra fails both predictions. |
| [OW-31] | [How many independent changes does the binding source cause?](https://ldc.floatingpragma.ai/?view=openwave&experiment=binding-source-rank) | Paired-bin work measurements distinguish an extended source response from one that acts on a single combination of bins. Even allowing a common energy offset, at least six independent directions respond. |
| [OW-01] | [Can three matched paths compare one daughter with two charge standards?](https://ldc.floatingpragma.ai/?view=openwave&experiment=three-arm-charge) | Three independently funded inputs travel equal-length paths and leave three paid catcher jobs. The same notebooks allow six assignments. A proposed phase comparison distinguishes whole from half charge under stated premises. |
| [OW-03] [OW-31] | [Can two observers read regular returns from the same release?](https://ldc.floatingpragma.ai/?view=openwave&experiment=two-return-clocks) | Each observer counts four returns. The exchanged dates exclude two constant return periods in any common dating. The same two journals can accompany an extra paid job elsewhere. |
| [OW-31] | [Can a source change later probes after their earlier trails agree?](https://ldc.floatingpragma.ai/?view=openwave&experiment=recurring-source-turn) | Two freely paid probes share their early trails. A later local turn changes the returning payments, the remote count and the independently measured work needed to replace the source. |
| [OW-20] [OW-31] | [Can one local turn change twelve detectors?](https://ldc.floatingpragma.ai/?view=openwave&experiment=one-turn-endpoints) | A single paid turn changes the pattern at twelve collectors. Each dose moves at most one deposit. A two-turn control moves two. |
| [OW-01] | [Can a late observer compare two three-position settings?](https://ldc.floatingpragma.ai/?view=openwave&experiment=two-paid-phase-settings) | One observer recovers relative settings from two paid reports. A separate witness distinguishes a substitute reference, and a scalar two-path phase comparison gives a different prediction. |
| [OW-31] | [Can the first excess of three receipts persist on a continuing source?](https://ldc.floatingpragma.ai/?view=openwave&experiment=continuing-source-work-balance) | Observer 148 counts three versus six receipts on the first probe and 920 on both arms after 512. Two corrective flights account for the cumulative work at every door. |
| [OW-30] | [What can two sellers predict in three ticks?](https://ldc.floatingpragma.ai/?view=openwave&experiment=three-tick-ring-work) | Two paid work readings predict the other four stations on 33 held ring returns. An independent clock counts three ticks on each of five distinct spatial patterns. |
| [OW-31] | [What does it cost to move the packet outside?](https://ldc.floatingpragma.ai/?view=openwave&experiment=measured-separation-price) | A reversible pulse measures the work to separate a compact packet on the finite chamber. Four held optical outputs remain below the measured separation threshold. |
| [OW-16] [OW-31] | [Where is the work while the deposits are apart?](https://ldc.floatingpragma.ai/?view=openwave&experiment=source-separation-work) | Two separated endpoints each pay for real jobs. Extra grants needed to separate them are found as work available outside the transport path. |
| [OW-29] [OW-30] | [Does the early signal reverse with the guide?](https://ldc.floatingpragma.ai/?view=openwave&experiment=reflected-single-pulses) | Mirror-match six paid opening jobs. A repeated seller is the first point where the routes can differ; a slower clock makes two distinct routes report the same arrival date. |
| [OW-29] [OW-30] | [Can reciprocal routing predict the sixth arrival time?](https://ldc.floatingpragma.ai/?view=openwave&experiment=three-catcher-reciprocity) | Five routes predict eight calibrated intervals under reciprocal timing. The held route averages three and a half with the same final number of arrivals. |
| [OW-16] [OW-31] | [Can two separated deposits trigger a return that either alone misses?](https://ldc.floatingpragma.ai/?view=openwave&experiment=pair-release-return) | Two adjacent deposits provide the extra payment for a late return at 390. Delaying the grant shows which source opportunity matters. |
| [OW-01] | [Can a single parent prepare two separately testable products?](https://ldc.floatingpragma.ai/?view=openwave&experiment=single-parent-products) | Calibrate local jobs and change one relay door to test which single-source controls can reach both paired catchers. Electric charge remains to be identified. |
| [OW-29] [OW-30] | [Can a catcher identify two identical arrivals by asking a relay?](https://ldc.floatingpragma.ai/?view=openwave&experiment=ask-after-matched-arrival) | A later purchase distinguishes both remote launches on all six matched openings. A nearer launch reproduces each reading. |
| [OW-30] [OW-31] | [Does a catcher remember its first arrival?](https://ldc.floatingpragma.ai/?view=openwave&experiment=continuing-catcher-pulses) | Of 144 first catches, only 22 are followed by a second catch. Delaying the later grant by a clock tick preserves every paid route. |
| [OW-16] [OW-31] | [Who can spend the extra return at 389?](https://ldc.floatingpragma.ai/?view=openwave&experiment=pair-return-job-price) | Two buyers register opposite changes in their job prices. Restoring the apparatus and redeeming its receipts leaves two spendable units for the two inputs. |
| [OW-01] [OW-12] | [Who can tell which paid command came first?](https://ldc.floatingpragma.ai/?view=openwave&experiment=returned-charge-commands) | Every catcher records the same local payments in either order. Its neighbour can distinguish the orders at all six catchers. |
| [OW-31] | [When does a second spatial work mode appear?](https://ldc.floatingpragma.ai/?view=openwave&experiment=two-source-spatial-modes) | The work correction changes from positive to zero to negative at three source separations. Two independently launched pulse trains test the static forecast. |
| [OW-31] | [Which return pays the central catcher on its third contact?](https://ldc.floatingpragma.ai/?view=openwave&experiment=guide-capture-clock) | Two preparations deliver 24 grants each. Which neighbour returns the grant predicts a capture between the third and fourth local motor ticks. |
| [OW-01] | [Which sign flip survives a second turn?](https://ldc.floatingpragma.ai/?view=openwave&experiment=weak-flip-repeat) | The first command flips both calibrated signs. Repeating it changes half the linear readings, which tests the proposed common weak rotation. |
| [OW-01] [OW-12] | [What can the neighbours remember during a phase test?](https://ldc.floatingpragma.ai/?view=openwave&experiment=courier-order-phase) | The same three local payments leave six, four, two or one distinguishable exterior records depending on where the courier reports are delivered. |
| [OW-11] | [Can the source ports verify a two-to-one work ratio?](https://ldc.floatingpragma.ai/?view=openwave&experiment=priced-antipodal-source) | Two incident stations price grants before release. Withholding one grant drops the delivered total to three; two lower releases reproduce the high-setting flight records. |
| [OW-01] | [What can a local job reveal after a paired loop?](https://ldc.floatingpragma.ai/?view=openwave&experiment=pair-return-work) | Read the returning work and try a shorter source at the final payer. Four different clock records can also be reproduced by supplying their recorded date. |
| [OW-01] | [Can a full sweep distinguish odd and even winding?](https://ldc.floatingpragma.ai/?view=openwave&experiment=screen-sweep-winding) | The recorded return lanes agree for two different phase assignments. Six qualified real phase comparisons would distinguish their winding parity. |
| [OW-01] | [Can a separate reporter identify the paid contour?](https://ldc.floatingpragma.ai/?view=openwave&experiment=paid-contour-reporter) | Two equally long routes give identical local journals until a passive reporter marks an existing payment. The returning receipt then distinguishes the routes. |
| [OW-01] | [When does a single grant make two laps?](https://ldc.floatingpragma.ai/?view=openwave&experiment=single-grant-double-lap) | A grant on an odd contour circles back through the other register before reaching its sender. A marked receipt distinguishes two routes of 6 and 530 contacts. |
| [OW-01] | [Can the opposite-lane tour return on one grant?](https://ldc.floatingpragma.ai/?view=openwave&experiment=odd-connector-return) | Two different connectors let one grant return through both lanes on Level 1. Trying the same return connector or blocking a later payment tests the route. |
| [OW-31] | [Does a local return lower the price at a distance?](https://ldc.floatingpragma.ai/?view=openwave&experiment=localized-turn-work) | Six service turns cost four grants at the returning station and six at each tested distance. The exterior receivers can spend the full two-grant difference. |
| [OW-01] [OW-12] | [Can two copies reveal a phase?](https://ldc.floatingpragma.ai/?view=openwave&experiment=two-copy-phase-control) | The counter reports one hit in four for independent fair marks and none when one fair mark is copied. A change of source correlation reproduces a dip with both marginal counts fixed. |
| [OW-01] | [Can a later payment reveal which tour was prepared?](https://ldc.floatingpragma.ai/?view=openwave&experiment=late-tour-report) | A late paid report distinguishes a tour from its matched bypass after three or six pilot issues. Removing the timing difference makes the two reports coincide. |
| [OW-01] | [Can two independent routes imitate a pair coincidence?](https://ldc.floatingpragma.ai/?view=openwave&experiment=two-register-pair-count) | An equal mix of two known routes splits each single evenly between the counters. Every pair gives one hit at each counter, as predicted from the two single launches. |
| [OW-01] | [Can sign and work alone define the charge of a travelling packet?](https://ldc.floatingpragma.ai/?view=openwave&experiment=portable-packet-charge) | The receiver follows one spendable grant out and back. Conserving a common sum based on local sign and work gives the same reading for two oppositely prepared packets. |
| [OW-20] [OW-31] | [How far does a local return change the arrival count?](https://ldc.floatingpragma.ai/?view=openwave&experiment=remote-return-counts) | The fourth receiver records 109 extra payments. Three neighbouring receivers predict 99–120 on this guide. |
| [OW-01] | [Which charge reading returns with the packet?](https://ldc.floatingpragma.ai/?view=openwave&experiment=packet-two-catcher-calibration) | Two sources predict all twelve catcher counts for the third source. A pair of independent electrical measurements could distinguish the two signed readings that fit the returning packet. |
| [OW-01] | [What does the same delivery cost after a return?](https://ldc.floatingpragma.ai/?view=openwave&experiment=two-shop-packet) | The returning grant changes two sellers’ prices. Funding the same holdings directly leaves a two-grant difference in one seller’s next bill. |
| [OW-07] | [Which register receives the grant when two half-turns are reversed?](https://ldc.floatingpragma.ai/?view=openwave&experiment=ordered-half-turn-guides) | Both orders reach the same register. Adding three contacts to one guide switches the output for both orders, and a marked waypoint makes their order readable. |
| [OW-20] | [Can five stations predict what the sixth will read?](https://ldc.floatingpragma.ai/?view=openwave&experiment=six-observer-ranges) | Two fitted spatial placements miss the held receiver pair. A separately calibrated boundary response predicts the observed counts of 168 and 64 on the guide. |
| [OW-20] [OW-26] | [Can fifteen range readings price a job at another station?](https://ldc.floatingpragma.ai/?view=openwave&experiment=work-ruler-catcher-prices) | Fifteen bilateral work readings predict two catchers’ savings of 24 and 63 grants over the 321-release cycle. These readings calibrate the work ruler used in the gravity comparison. |
| [OW-03] [OW-30] | [Does the moving target carry the work later priced at rest?](https://ldc.floatingpragma.ai/?view=openwave&experiment=clocked-target-work) | Across 86 handoffs, each receiver saves one grant on its next job. Relating the flight to a rest frequency still requires a beat on the retained target. |
| [OW-02] [OW-09] | [What can the other optical catch pay?](https://ldc.floatingpragma.ai/?view=openwave&experiment=two-optical-catches) | Either optical catch saves one grant on the same restored job. Two terminal calibrations give the second catch different signed readings. |
| [OW-03] [OW-20] [OW-30] | [Can Ada predict an echo after Bea waits?](https://ldc.floatingpragma.ai/?view=openwave&experiment=calibrated-echo-clocks) | Ada times a reply on her own clock. Delaying launch by a single tick exposes the offset of Bea’s divided clock, and a one-tick trial predicts the longer waits. |
| [OW-03] | [Can Bea predict Ada’s next payment?](https://ldc.floatingpragma.ai/?view=openwave&experiment=next-direct-receipt) | Bea forecasts the next payment on both local clocks in 3,922 selected cases. The surrounding observers reconstruct 16 withheld contact books after settlement. |
| [OW-24] | [Which payments precede three captures?](https://ldc.floatingpragma.ai/?view=openwave&experiment=three-catch-histories) | The same three trap receipts need three causal lines in all thirteen admission schedules. Comparing the source and trap books distinguishes nine histories. |
| [OW-14] [OW-20] | [Where does the compensating signed reading go?](https://ldc.floatingpragma.ai/?view=openwave&experiment=nested-charge) | A neighbour pays 8, and the core and shell changes cancel. In the matched centre-0 trials, observer 11 distinguishes the two histories by the clock mark on its first fresh receipt. |
| [OW-12] [OW-14] [OW-20] | [Can two measured source pairs predict a third?](https://ldc.floatingpragma.ai/?view=openwave&experiment=reference-sign) | Receiver 11 counts zero where interference predicts four. On a separate Level 202 preparation, observer 1601 confirms the mounted phase pickup’s below-quarter forecast. Summing single-pulse powers gives the opposite report. |

Each replay links its pinned evidence. To verify all the browser data, use the [candidate checkout containing the follow-ups](https://github.com/FloatingPragma/observer-patch-holography/tree/9ac435b296ac03314c3063351990ca7bba77bac9/model/candidate_laws/level_indexed_repair). Set `candidate` to the candidate directory and run the following with Python, NumPy and SciPy installed.

```sh
for reader in tools/openwave_*.py; do
  python3 -B "$reader" "$candidate" --check || exit 1
done
```

**2b · Shared order and geometry.** What several observers agree on, and which charts fit their records.

| Address | Question | Records |
|---|---|---|
| [`?experiment=neighbours`](https://ldc.floatingpragma.ai/?experiment=neighbours&arm=ordinary) | How do Ada and Bea come to agree on the marks they hold? | `LIR-01-WHOLE-L0-PLACEMENT-12` |
| [`?experiment=deadline`](https://ldc.floatingpragma.ai/?experiment=deadline&arm=ordinary) | Does Ada hold Bea’s confirmation by her tick 80? | `LIR-01-WHOLE-L4`, `LIR-01-WHOLE-L4-REVERSE-PRIORITY` |
| [`?experiment=receipt`](https://ldc.floatingpragma.ai/?experiment=receipt&arm=ordinary) | Did Bea keep the same original as Ada? | `LIR-01-PATCH-202`, `LIR-01-PATCH-202-MUTE-FIFTH` |
| [`?view=order`](https://ldc.floatingpragma.ai/?view=order&screen=neighbours) | Which order of events does each book fix, alone and pooled? | `LIR-01-WHOLE-L0-PLACEMENT-12` |
| [`?view=order&screen=deadline`](https://ldc.floatingpragma.ai/?view=order&screen=deadline) | Does the pooled order survive a reversed receiving priority? | `LIR-01-WHOLE-L4`, `LIR-01-WHOLE-L4-REVERSE-PRIORITY` |
| [`?view=order&screen=receipt`](https://ldc.floatingpragma.ai/?view=order&screen=receipt) | Which first report reaches Bea in the region of 3,226 homes? | `LIR-01-PATCH-202` |
| [`?view=sharing`](https://ldc.floatingpragma.ai/?view=sharing) | How does a book grow until every observer holds every original? | `SHARING-WHOLE-L4` |
| [`?view=reunion`](https://ldc.floatingpragma.ai/?view=reunion) | Which of two paths reaches observer 28 first, in 28’s own book? | settled opening of `LIR-01-WHOLE-L0` |
| [`?view=scattering#tree-flight`](https://ldc.floatingpragma.ai/?view=scattering#tree-flight) | Which route does one unit released at station 21 take, matched payment by payment across the books? | `LIR-01-SIX-PORT-SCATTERING` |
| [`?view=folded`](https://ldc.floatingpragma.ai/?view=folded) | Which chart of Ada’s neighbourhood fits her two direct returns? | `LIR-01-PATCH-202` |
| [`?view=dimension`](https://ldc.floatingpragma.ai/?view=dimension) | Which flat charts and which surface hold the pairs of first payments that Ada and Bea share? | `LIR-01-UNLABELLED-SURVEY`, `LIR-01-WHOLE-L1`, `LIR-01-WHOLE-L2`, `LIR-01-PATCH-202` |

A view that settles in the browser runs the same kernel as the command line. A view on stored native records reads an extract whose history digests identify the full histories it comes from, and the release run named in its row holds those histories.

## What runs

The screen is a sphere of triangles. A home is one triangle, and the complete sphere of Level L has 20 · 4^L homes. Every home has two registers. A register holds units, pays one unit at a time to one of its three neighbours and writes every debit and every credit into its own journal. A named observer is one register, and its book is that journal. A payment appears twice: as the n-th debit of the sender on one side and as the n-th credit of the receiver in the slot of that sender.

The repair law has two forms. **The rule alone** settles every register under the local rule from a supplied opening: the graph of contacts, the receiving priorities, the starting hands, the opening amounts and the five source labels. **The sketch** adds benches with prepared instruments, and each of its views names the pieces it supplies. The kernel executes the moves of the rule alone and nothing else. It reproduces the law's Python reference record for record, and the checks below hold it to those records before a view shows a reading.

A bounded region of the sphere of Level 202 is a patch with an absorbing edge, and the collector absorbs the units that leave through it. A run on a patch says nothing about the complete sphere of that size. The drawing of the screen is a contact diagram: its shape and its playback speed carry no distance and no time calibration.

## Start locally

Use an HTTP server, because the views load modules and the solver runs in a module worker:

```sh
python3 -m http.server 8791 --bind 127.0.0.1 --directory docs
```

Open [the player](http://127.0.0.1:8791/) or [the experiment list](http://127.0.0.1:8791/experiments.html), and press Ctrl+C in the terminal to stop the server.

- **Experiment**, **Preparation** and **Hand seed** choose the opening and run it. **Auto-run**, beside them, plays each run from its start as soon as it settles. It is on unless the system asks for reduced motion; this browser remembers the choice, and switching it on again reruns a stopped preparation. **Save replay** writes a portable recipe with the law, the data digest, the settings, the results, the selected reader and the frame. **Open replay** runs that recipe again and checks its readings before it restores the frame. The address keeps the position.
- **Play**, **Start**, **End**, the arrows, the speed menu and the slider move through the run. Every view opens at its start, and the same **Auto-run** box with the controls of each view and on the list of experiments runs it from there. Drag to turn a whole sphere or to pan a patch, and use + and − to zoom. **Recentre** restores the full drawing.
- **Ada** and **Bea** show one local book at a time. A tick counts incoming payments only. Confirmed is the highest own credit mark that the other reader has returned. Stock counts the units at that register. Each debit or receipt advances the journal version. A direct exchange lets **Match** open the other side, and **Inspect the local entry** shows the entry with decimal home names. A # marks a compact triangle index.
- **One release** starts Ada with one extra unit above one resident per working register. Each matched payment enables its recipient alone. The path on the left pools the local books, and the last debit enters the collector. In that preparation a frame is a payment ordinal, and in every other preparation it selects a local version. A blank has no ticking exposure. A count of frames is no elapsed lifetime.

## Command line

Node 22 or newer is enough: there are no packages to install. The command line runs the kernel of the player with the same experiments, preparations and seeds. Journal and track output is one JSON record per line, and a replay file needs a new file name.

```sh
node tools/ldc.mjs list                                                    # experiments and preparations
node tools/ldc.mjs run --experiment flight --arm single --out flight.json  # settle one preparation and save it
node tools/ldc.mjs replay flight.json                                      # run a saved recipe again and check its readings
node tools/ldc.mjs run --experiment flight --seed 64032 --arm double --observer Bea --journal   # Bea's book, entry by entry
node tools/ldc.mjs run --experiment sphere --arm single --track            # the pooled path of one unit on a whole sphere
node tools/ldc.mjs run --experiment boundary --arm wide                    # the patch of radius 150: 28,426 homes
node tools/ldc.mjs verify                                                  # every preparation against its native reference
```

The patch of radius 150 settles 106,317,854 payments and needs memory for about 212 MB of journal bytes plus working arrays.

**A meeting at Ada.** The `hands` command returns the same JSON as **Save measurements** in the view `?view=hands`. The default is bounded Level 202 with both donors. Choose `--level 202` or `--level 4` and an arm from `joint`, `first`, `second`, `blank`, `three` and `spread`.

```sh
node tools/ldc.mjs hands
node tools/ldc.mjs hands --level 4 --arm spread
```

**One release in traffic.** `current` compares three openings on bounded Level 202, radius 50, with placement 1 and hand seed 1477: a reference with four counters per register, then one and two opening extras at Ada. The checker predicts the path of the one extra unit from the settled reference before it runs the other two openings. It matches each payment above its reference door count to the other end by sender, side and ordinal, infers the difference of the grants from the books and checks the full native history digests of all three runs. One extra gives a chain of 145 payments through 71 registers that ends in one loss. Two extras give 821 more payments and two losses. At Bea's credit 1,892 the one-unit forecast for Ada's mark is 1,914: Bea reads 1,914 with one extra and 1,913 with two. The pooled chain compares books after settlement, and it establishes neither the identity of an individual counter nor a shared clock.

```sh
node tools/ldc.mjs current
node tools/ldc.mjs current --track       # the checked path of the one extra unit
node tools/ldc.mjs current --level 4     # the same test on whole Level 4
```

`--track` writes the path as rows of sender register, side, ordinal, sender version, sender credit, label mask, recipient register, recipient version and recipient credit. The collector has zero in both receipt fields.

**Two paths and the folded chart.** `reunion` prints the twelve archived contacts of the view `?view=reunion`, and `folded` prints the evidence of the view `?view=folded`.

```sh
node tools/ldc.mjs reunion
node tools/ldc.mjs folded
```

## Checks

`node tools/test.mjs` runs every Node check in turn:

| Check | What it holds |
|---|---|
| `tools/level-indexed-test.mjs` | the kernel on 399 registered preparations, including all hand seeds, against the native references, and the rejection of altered openings and saved readings |
| `tools/level-current-test.mjs` | the three openings of `current` against the digests of every field of every native row |
| `tools/level-hands-test.mjs` | the twelve native references of the meeting at Ada |
| `tools/level-view-replay-test.mjs` | every published history of the replay view, array by array, from local copies of the archives |
| `tools/level-view-ports-test.mjs`, `tools/level-view-hilbert-test.mjs`, `tools/level-view-order-test.mjs`, `tools/level-view-sharing-test.mjs`, `tools/level-view-dimension-test.mjs` | the readers of those views against their stored references |
| `tools/level-registry-test.mjs` | the registry of the views: modules, style sheets, checks, questions and run identifiers |

The replay check reads the archives of the release. Give their folder, which holds `runs/<RUN-ID>/<file>.npz`, as `LIR_ARCHIVES=DIR node tools/test.mjs` or as `node tools/level-view-replay-test.mjs DIR`. The same folder lets the registry check test each run identifier against the manifest of the release.

The browser checks need Python 3 with Playwright and Chromium. Each starts its own loopback server, opens its view from the experiment list and checks controls, bookmarks, downloads and the layout at desktop and phone widths:

```sh
python3 -B tools/level-browser.py              # the settling screen: every preparation, save, open, tamper and phone checks
python3 -B tools/level-hands-browser.py
python3 -B tools/level-reserve-browser.py
python3 -B tools/level-donor-browser.py
python3 -B tools/level-occupation-browser.py
python3 -B tools/level-funded-browser.py
python3 -B tools/level-clocks-browser.py
python3 -B tools/level-volume-browser.py
python3 -B tools/level-scattering-browser.py
python3 -B tools/level-tree-flight-browser.py
python3 -B tools/level-sources-browser.py
python3 -B tools/level-reunion-browser.py      # the reunion and the folded chart
```

The extract tools `tools/level-*.py` write the data of the views on stored records from the law's reference code and native archives, which are no part of this repository. Set `LDC_LAW_DIR` to that folder, then run any of them with `--verify` to compare the published extract with a fresh one without replacing it, for example `python3 -B tools/level-indexed-inputs.py --verify`.

## Files

| Path | What it holds |
|---|---|
| `docs/index.html` | the player: it opens the view named by `?view=` and the settling screen without one |
| `docs/experiments.html` | the experiment list, written from the registry |
| `docs/player/registry.js` | the registry of the views: module, style sheets, checks and the questions each answers |
| `docs/player/level-view-<name>.js` | one view with `mount(root, options)` |
| `docs/kernel/level-indexed/` | the kernel, the readers of the views and their stored data |
| `fixtures/level-indexed/` | stored references of the readers |
| `tools/ldc.mjs` | the command line |
| `tools/*-test.mjs`, `tools/*-browser.py` | the checks |
| `tools/level-*.py` | the extract tools |
