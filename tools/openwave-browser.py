"""Compare the OpenWave viewer with every published frame and payment in its data."""

import argparse
import json
from hashlib import sha256
from urllib.parse import parse_qs, urljoin, urlsplit

from playwright.sync_api import expect, sync_playwright
from openwave_followups import ORIGINAL_FRAMES, REPLAY_DOCUMENTS, ROWS_SINCE_FRAME

from browser_site import DOCS, fits, served

ARCHIVE_FOR_DOCUMENT = {document: archive for archive, document in REPLAY_DOCUMENTS.items()}


def records():
    cases = {}
    for path in (DOCS / "player/data").glob("openwave-*.json"):
        for case in json.loads(path.read_bytes()):
            assert case["id"] not in cases
            cases[case["id"]] = (path.stem.removeprefix("openwave-"), case)
    assert {
        "free-flight",
        "free-persistence",
        "priced-echo",
        "priced-current",
        "whole-book",
        "relative-jobs",
        "resting-pair",
        "batch-test",
        "two-payers",
        "two-sides",
        "silent-turn",
        "joint-bill",
        "next-receipt",
        "signal-balance",
        "two-rates",
        "pulse-gate",
        "phase-mixer",
        "relative-sign",
        "tracked-return",
        "parked-charge",
        "rest-energy",
        "electric-work",
        "atomic-orbitals",
        "covered-outlet",
        "carried-reference",
        "flight-detection",
        "exchanged-pair",
        "flight-geometry",
        "field-capacity",
        "flight-kinematics",
        "flight-effects",
        "three-source",
        "four-body-field",
        "unmarked-observer",
        "sequential-response",
        "energy-closure",
        "third-direction",
        "collective-current",
        "signed-source",
        "fixed-sites",
        "spatial-response",
        "held-target",
        "equal-budget",
        "flight-clocks",
        "nested-charge",
        "reference-sign",
        "three-catch-histories",
        "calibrated-echo-clocks",
        "two-receiver-optical-answers",
        "caught-two-reflector-echo",
        "caught-polarization-delay",
        "original-after-optical-capture",
        "caught-extended-reflectors",
        "three-catches-common-receiver",
        "crossed-optical-catch",
        "six-catchers-pair-totals",
        "half-rate-orbit",
        "optical-reciprocal-turn",
        "priced-orbit-beat",
        "three-orbit-phase",
        "interleaved-orbit-clocks",
        "spatial-phase-work-ruler",
        "three-spatial-work-amplitudes",
        "quarter-contact-work",
        "optical-command-clock-gap",
        "finite-survey-boundary",
        "retained-loop-phase-coverage",
        "work-ruler-order-reversal",
        "radiated-clocked-pulse",
        "ruler-after-pulse",
        "capturing-the-passing-crest",
        "dating-one-pulse",
        "ordinary-pulse-survey",
        "one-drive-two-catches",
        "departed-charge-account",
        "two-work-probes",
        "price-a-mobile-phase",
        "four-source-receipt-panel",
        "single-redemption-signed-work",
        "signed-work-with-vacancies",
        "charge-eighteen-task-panel",
        "equal-job-charge-probe",
        "three-payee-charge-balance",
        "fork-receipt-clock",
        "two-buyer-charge-reading",
        "eight-source-spending-meter",
        "two-continuous-inlet-counters",
        "three-source-paid-income",
        "eleven-admission-charge-test",
        "held-current-probe",
        "question-the-arrived-source",
        "shutters-after-launch",
        "two-flank-receipt-dates",
        "free-return-job-prices",
        "blind-phase-standards",
        "two-paid-originals",
        "tripled-source-queries",
        "partitioned-rest-work",
        "one-purchase-optical-clock",
        "charge-source-and-custody",
        "terminal-field-work",
        "three-return-calibration",
        "exchange-at-one-junction",
        "reciprocal-component-work",
        "two-catcher-meeting",
        "polarization-on-one-flight",
        "retained-target-current-reversal",
        "one-turn-pulse-source",
        "one-flight-five-readings",
        "refined-matter-wave-ruler",
        "two-rate-phase-comparison",
        "caught-relative-doors",
        "five-reflected-arrivals",
        "three-timed-departures",
        "next-direct-receipt",
        "two-optical-catches",
        "clocked-target-work",
        "work-ruler-catcher-prices",
        "six-observer-ranges",
        "ordered-half-turn-guides",
        "two-shop-packet",
        "packet-two-catcher-calibration",
        "remote-return-counts",
        "portable-packet-charge",
        "two-register-pair-count",
        "late-tour-report",
        "two-copy-phase-control",
        "localized-turn-work",
        "odd-connector-return",
        "single-grant-double-lap",
        "paid-contour-reporter",
        "screen-sweep-winding",
        "pair-return-work",
        "priced-antipodal-source",
        "courier-order-phase",
        "weak-flip-repeat",
        "guide-capture-clock",
        "two-source-spatial-modes",
        "returned-charge-commands",
        "pair-return-job-price",
        "continuing-catcher-pulses",
        "ask-after-matched-arrival",
        "single-parent-products",
        "pair-release-return",
        "three-catcher-reciprocity",
        "reflected-single-pulses",
        "source-separation-work",
        "measured-separation-price",
        "three-tick-ring-work",
        "continuing-source-work-balance",
        "two-paid-phase-settings",
        "one-turn-endpoints",
        "recurring-source-turn",
        "two-return-clocks",
        "three-arm-charge",
        "binding-source-rank",
        "local-work-optical-lines",
        "signed-source-work",
        "long-wave-motion",
        "boundary-stock-work-unit",
        "calibrated-circuit-caught-unit",
        "free-flight-spatial-response",
        "central-source-approach",
        "free-mode-dispersion",
        "restored-pair-work",
        "single-shot-release-sites",
        "heralded-branch-coincidence",
        "reciprocal-bond-charge",
        "repeated-pair-sources",
        "polarization-herald",
        "spatial-band-tag",
        "recurring-work-clock",
        "third-mark-work",
        "frequency-selected-orbitals",
        "common-source-catcher",
        "two-catcher-work",
        "two-outlet-meters",
        "hydrogen-band-weights",
        "radar-clock-optical-return",
        "reciprocal-loop-work",
        "paired-front-clocks",
        "reflected-flight-race",
        "signed-pulse-237",
        "eight-shell-preparation",
        "same-inlet-237",
        "x-two-clock-reports",
        "x-guide-grant",
        "same-axis-return",
        "reversed-work-charge",
        "x-hold-clock",
        "x-return-work",
        "nucleon-work-resolution",
        "rest-pair",
        "remote-listener",
        "three-listeners",
        "catch-halves",
        "optical-payout",
        "optical-product",
        "signed-boundary",
        "receiver-work",
        "guide-recoil",
        "signed-release",
        "exchanged-sources",
        "peer-period",
        "charge-turns",
        "clocked-work",
        "late-source-report",
        "rail-assignments",
        "radiation-work",
        "meson-echoes",
        "emitter-work",
        "packet-threshold",
        "first-door",
        "quiet-photon-count",
        "flavour-current",
        "successive-colour-axes",
        "colour-phase",
        "constituent-sources",
        "colour-singlet",
        "baryon-release",
        "junction-work",
        "confinement",
        "counterprobe",
        "shared-reference",
        "charge-coverage",
        "target-sign",
        "beta-parity",
    } <= cases.keys()
    return cases


def check_list(page, base, cases):
    page.goto(base + "experiments.html")
    entries = page.locator('li[data-view="openwave"] .ask > a:first-child')
    expect(entries).to_have_count(len(cases))
    registry = page.evaluate(
        "async () => (await import('./player/registry.js')).openwaveCases"
    )
    assert {item["id"] for item in registry} == cases.keys()
    seen = {}
    for link in entries.all():
        address = urljoin(base, link.get_attribute("href"))
        query = parse_qs(urlsplit(address).query)
        assert query["view"] == ["openwave"]
        (key,) = query["experiment"]
        assert key not in seen
        item = next(i for i in registry if i["id"] == key)
        file, case = cases[key]
        assert item["file"] == file and item["rows"] == case["rows"]
        assert item["question"] in link.inner_text()
        assert [s.strip() for s in link.locator(".ow-tag").all_text_contents()] == [
            f"[{r}]" for r in case["rows"]
        ]
        seen[key] = address
    assert fits(page)
    assert page.evaluate("document.documentElement.scrollWidth") <= page.viewport_size["width"]
    return seen


# Dispatch the same range input event used when dragging or pressing arrows,
# and read the visible text without importing the viewer or its renderer.
COMPARE = """({frames, payments, label, source}) => {
    const el = id => document.getElementById(id);
    const text = id => el(id).textContent;
    const pairs = id => [...el(id).children].map(div => ({
        label:div.querySelector('dt').textContent,value:div.querySelector('dd').textContent,
    }));
    const same = (actual,wanted,step,field) => {
        if (JSON.stringify(actual) !== JSON.stringify(wanted))
            throw new Error('Step ' + step + ', ' + field + ': ' + JSON.stringify(actual)
                + ' expected ' + JSON.stringify(wanted));
    };
    const seek = el('ow-seek');
    const table = payments || frames;
    const positions = [];
    for (let i=0; i<table.length; i++) {
        const cut=table[i], step=i+1;
        seek.value=step;
        seek.dispatchEvent(new Event('input',{bubbles:true}));
        const position = (payments ? 'Payment ' : 'Step ') + step + ' of ' + table.length;
        same(text('ow-position'),position,step,'position');
        same(seek.getAttribute('aria-valuetext'),position,step,'slider announcement');
        same(el('ow-prev').disabled,step===1,step,'previous button');
        same(el('ow-next').disabled,step===table.length,step,'next button');
        same(el('ow-source').getAttribute('href'),cut.source || source,step,'evidence link');
        if (payments) {
            const sender=[{label:'Station',value:String(cut.from)},
                {label:'Book entry',value:String(cut.sendEntry)},{label:'Local credit',value:String(cut.sendCredit)}];
            if(cut.door!=null) sender.push({label:'Outgoing door',value:String(cut.door)});
            if(cut.ordinal!=null) sender.push({label:'Door ticket',value:String(cut.ordinal)});
            const receiver=[{label:'Station',value:cut.to==null?'Collector':String(cut.to)}];
            if(cut.receiveEntry!=null) receiver.push({label:'Book entry',value:String(cut.receiveEntry)});
            if(cut.receiveCredit!=null) receiver.push({label:'Local credit',value:String(cut.receiveCredit)});
            same(text('ow-left'),'Sender’s journal',step,'left panel');
            same(text('ow-right'),cut.receiveEntry==null?'Collector boundary':'Receiver’s journal',step,'right panel');
            same(text('ow-event'),'Debit at station '+cut.from,step,'payer');
            same(text('ow-substrate'),label,step,'recorded arm');
            same(text('ow-observer'),cut.receiveEntry==null?'Collector exit':'Receipt at station '+cut.to,step,'destination');
            same(pairs('ow-sender'),sender,step,'sender record');
            same(pairs('ow-values'),receiver,step,'receiver record');
            same(text('ow-clock'),'',step,'shared clock field');
            same(text('ow-reading'),cut.receiveEntry==null
                ? 'The sender records the exit. The collector issues no matching book entry.'
                : 'The two entries record the same payment. Each credit count belongs to its own station.',step,'interpretation');
        } else {
            for(const [id,field] of [['ow-event','label'],['ow-substrate','substrate'],['ow-observer','observer'],
                                     ['ow-clock','clock'],['ow-reading','reading']])
                same(text(id),cut[field],step,field);
            same(pairs('ow-values'),cut.values,step,'readings');
            const active=[...el('ow-cuts').querySelectorAll('[aria-current=step]')];
            same(active.map(b=>b.textContent),[cut.label],step,'current cut');
            const overflow=[...document.querySelectorAll('.ow-card,.ow-values dd,#ow-cuts button')]
                .filter(n=>n.clientWidth && n.scrollWidth>n.clientWidth+1);
            if(overflow.length) throw new Error('Panel overflows at '+position+': '+overflow[0].textContent);
        }
        if(i===0 || step===table.length) positions.push(position);
    }
    return positions;
}"""


def check_layout(page, width):
    assert fits(page), f"Page overflows at {width}px"
    panels = page.locator(".ow-panels > section")
    expect(panels).to_have_count(2)
    left, right = [panel.bounding_box() for panel in panels.all()]
    if width <= 375:
        assert right["y"] >= left["y"] + left["height"] - 1
    else:
        assert right["x"] >= left["x"] + left["width"] - 1


def check_case(page, case, width):
    expect(page.locator("h1")).to_have_text(case["title"])
    assert page.title().startswith(case["title"])
    assert page.locator("#ow-prep").text_content() == case["preparation"]
    assert page.locator("#ow-scope").text_content() == case["scope"]
    assert page.get_attribute("#ow-source", "href") == case["frames"][0].get("source", case["source"])
    assert page.locator("#ow-rows span").all_text_contents() == [
        f"[{r}]" for r in case["rows"]
    ]
    assert page.input_value("#ow-experiment") == case["id"]
    assert page.input_value("#ow-seek") == "1" and page.is_disabled("#ow-prev")
    buttons = page.locator("#ow-cuts button")
    assert buttons.all_text_contents() == [f["label"] for f in case["frames"]]
    check_layout(page, width)
    last = len(case["frames"])
    displayed = page.evaluate(COMPARE, {"frames": case["frames"], "source": case["source"]})
    assert displayed == [f"Step 1 of {last}", f"Step {last} of {last}"]
    expect(page.locator("#ow-play")).to_have_text("Replay")
    page.click("#ow-prev")
    assert page.input_value("#ow-seek") == str(last - 1)
    page.click("#ow-next")
    assert page.input_value("#ow-seek") == str(last)
    buttons.first.click()
    assert page.input_value("#ow-seek") == "1"
    if "payments" in case:
        expect(page.locator("#ow-mode-label")).to_be_visible()
        page.select_option("#ow-mode", "payments")
        expect(page.locator("#ow-cuts")).to_be_hidden()
        count = len(case["payments"])
        assert page.evaluate(
            COMPARE, {"payments": case["payments"], "label": case["paymentsLabel"], "source": case["source"]}
        ) == [f"Payment 1 of {count}", f"Payment {count} of {count}"]
        check_layout(page, width)
        page.locator("#ow-seek").focus()
        page.keyboard.press("Home")
        assert page.input_value("#ow-seek") == "1"
        page.keyboard.press("ArrowRight")
        assert page.input_value("#ow-seek") == "2"
        page.select_option("#ow-mode", "evidence")
        expect(page.locator("#ow-position")).to_have_text(f"Step 1 of {last}")
    else:
        expect(page.locator("#ow-mode-label")).to_be_hidden()


def check_transport(page, base, first_address):
    page.goto(base + "experiments.html")
    setting = page.locator("input[type=checkbox]")
    setting.check()
    page.goto(first_address)
    expect(page.locator("#ow-autoplay input")).to_be_checked()
    expect(page.locator("#ow-play")).to_have_text("Pause")
    page.clock.install()
    page.select_option("#ow-mode", "payments")
    page.clock.run_for(200)
    assert int(page.input_value("#ow-seek")) >= 2
    page.click("#ow-play")
    stopped = page.input_value("#ow-seek")
    page.clock.fast_forward(2000)
    assert page.input_value("#ow-seek") == stopped
    expect(page.locator("#ow-play")).to_have_text("Play")
    page.locator("#ow-seek").focus()
    page.keyboard.press("End")
    expect(page.locator("#ow-play")).to_have_text("Replay")
    page.click("#ow-play")
    assert int(page.input_value("#ow-seek")) <= 2
    page.locator("#ow-autoplay input").uncheck()
    expect(page.locator("#ow-play")).to_have_text("Play")
    page.reload()
    expect(page.locator("#ow-autoplay input")).not_to_be_checked()
    expect(page.locator("#ow-play")).to_have_text("Play")
    assert page.input_value("#ow-seek") == "1"
    # With autoplay off, selecting the last frame and playing restarts at one.
    page.locator("#ow-cuts button").last.click()
    page.click("#ow-play")
    assert page.input_value("#ow-seek") == "1"
    page.clock.run_for(2600)
    assert page.input_value("#ow-seek") == "2"
    page.click("#ow-play")
    page.clock.fast_forward(8000)
    assert page.input_value("#ow-seek") == "2"


def check_failures(page, base):
    url = base + "?view=openwave&experiment=free-flight"
    match = "**/data/openwave-matter.json"
    for operation, needle in [
        (lambda r: r.fulfill(status=404, body="not found"), "HTTP 404"),
        (
            lambda r: r.fulfill(content_type="application/json", body="[]"),
            "missing from the archive",
        ),
        (lambda r: r.abort(), "Could not load the replay"),
    ]:
        page.route(match, operation)
        page.goto(url)
        expect(page.get_by_role("status")).to_contain_text(needle)
        expect(page.locator("#ow-play")).to_have_count(0)
        expect(page.get_by_role("link", name="All experiments")).to_be_visible()
        page.unroute(match, operation)
    page.goto(base + "?view=openwave&experiment=unknown-case")
    expect(page.get_by_role("status")).to_have_text("Unknown OpenWave replay.")
    page.get_by_role("link", name="All experiments").click()
    expect(page.locator("li[data-view=openwave]").first).to_be_visible()


PREVIOUS = (
    "carried-reference", "flight-detection", "exchanged-pair", "flight-geometry",
    "field-capacity", "flight-kinematics", "flight-effects", "energy-closure",
    "four-body-field", "unmarked-observer", "radial-origin",
    "sequential-response", "outlet-gates", "third-direction", "collective-current", "equal-budget", "path-witness",
)
LATEST = ("independent-remote-turn", "three-catcher-tag-memory", "third-receipt-common-source", "driven-capture-field", "free-clock-recurrence", "two-unlabelled-work-sources", "two-interior-receipts", "weighed-capture-guide", "earned-work-return-clocks", "returned-crest-mark", "reversed-probes-weighed-captures", "oriented-rest-capture", "two-remote-signed-currents", "five-readings-one-source", "fifth-pulse-receiver", "anchored-hold-clock", "two-free-return-clocks", "two-outlet-charge-standards", "same-observer-passage", "first-time-page", "reverse-the-free-probe", "paid-catcher-order", "five-doors-two-clocks", "work-at-the-return-deadline", "free-job-circulation", "repeated-channel-half-turn", "one-job-returns", "phase-at-equal-work", "first-payer-interval-order", "opposite-attachment", "paired-exterior-work", "point-drive-work-ratio", "cleared-junction-probe", "shared-guide-clock-phases", "two-remote-buyers", "crest-contact-clock", "probe-arrival-order", "two-guide-releases", "two-catcher-meeting", "polarization-on-one-flight", "retained-target-current-reversal", "one-turn-pulse-source", "one-flight-five-readings", "refined-matter-wave-ruler", "reciprocal-component-work", "exchange-at-one-junction", "three-return-calibration", "terminal-field-work", "charge-source-and-custody", "two-rate-phase-comparison", "caught-relative-doors", "five-reflected-arrivals", "three-timed-departures", "two-paid-originals", "tripled-source-queries", "partitioned-rest-work", "one-purchase-optical-clock", "blind-phase-standards", "question-the-arrived-source", "shutters-after-launch", "two-flank-receipt-dates", "free-return-job-prices", "two-continuous-inlet-counters", "three-source-paid-income", "eleven-admission-charge-test", "held-current-probe", "two-buyer-charge-reading", "eight-source-spending-meter", "charge-eighteen-task-panel", "equal-job-charge-probe", "three-payee-charge-balance", "fork-receipt-clock", "signed-work-with-vacancies", "single-redemption-signed-work", "price-a-mobile-phase", "four-source-receipt-panel", "one-drive-two-catches", "departed-charge-account", "two-work-probes", "ordinary-pulse-survey", "retained-loop-phase-coverage", "work-ruler-order-reversal", "radiated-clocked-pulse", "ruler-after-pulse", "capturing-the-passing-crest", "dating-one-pulse", "finite-survey-boundary", "optical-command-clock-gap", "quarter-contact-work", "three-orbit-phase", "interleaved-orbit-clocks", "spatial-phase-work-ruler", "three-spatial-work-amplitudes", "priced-orbit-beat", "half-rate-orbit", "optical-reciprocal-turn", "three-catches-common-receiver", "crossed-optical-catch", "six-catchers-pair-totals", "caught-extended-reflectors", "two-receiver-optical-answers", "caught-two-reflector-echo", "caught-polarization-delay", "original-after-optical-capture", "next-direct-receipt", "calibrated-echo-clocks", "two-optical-catches", "clocked-target-work", "work-ruler-catcher-prices", "six-observer-ranges", "ordered-half-turn-guides", "two-shop-packet", "packet-two-catcher-calibration", "remote-return-counts", "portable-packet-charge", "two-register-pair-count", "late-tour-report", "two-copy-phase-control", "localized-turn-work", "odd-connector-return", "single-grant-double-lap", "paid-contour-reporter", "screen-sweep-winding", "pair-return-work", "priced-antipodal-source", "courier-order-phase", "weak-flip-repeat", "guide-capture-clock", "two-source-spatial-modes", "returned-charge-commands", "pair-return-job-price", "continuing-catcher-pulses", "ask-after-matched-arrival", "single-parent-products", "pair-release-return", "three-catcher-reciprocity", "reflected-single-pulses", "source-separation-work", "measured-separation-price", "three-tick-ring-work", "continuing-source-work-balance", "two-paid-phase-settings", "one-turn-endpoints", "recurring-source-turn", "two-return-clocks", "three-arm-charge", "binding-source-rank", "local-work-optical-lines", "signed-source-work", "long-wave-motion", "boundary-stock-work-unit", "calibrated-circuit-caught-unit", "free-flight-spatial-response", "central-source-approach", "free-mode-dispersion", "restored-pair-work", "single-shot-release-sites", "heralded-branch-coincidence", "reciprocal-bond-charge", "repeated-pair-sources", "polarization-herald", "spatial-band-tag", "recurring-work-clock", "third-mark-work", "frequency-selected-orbitals", "common-source-catcher", "two-catcher-work", "two-outlet-meters", "hydrogen-band-weights", "radar-clock-optical-return", "reciprocal-loop-work", "paired-front-clocks", "reflected-flight-race", "signed-pulse-237", "eight-shell-preparation", "same-inlet-237", "x-two-clock-reports", "x-guide-grant", "same-axis-return", "reversed-work-charge", "x-hold-clock", "x-return-work", "nucleon-work-resolution", "rest-pair", "remote-listener", "three-listeners", "catch-halves", "optical-payout", "optical-product", "signed-boundary", "receiver-work", "guide-recoil", "signed-release", "exchanged-sources", "peer-period", "charge-turns", "clocked-work", "late-source-report", "rail-assignments", "radiation-work", "meson-echoes", "emitter-work", "packet-threshold", "first-door", "quiet-photon-count", "flavour-current", "successive-colour-axes", "colour-phase", "constituent-sources", "colour-singlet", "baryon-release", "junction-work", "confinement", "counterprobe", "shared-reference", "charge-coverage", "target-sign", "beta-parity", "three-catch-histories", "nested-charge", "reference-sign", "three-source", "signed-source", "parked-charge", "flight-clocks", "fixed-sites", "held-target", "moving-response", "spatial-response")
DEEP_LINKS = (*PREVIOUS, *LATEST, "free-persistence", "relative-sign", "priced-echo", "priced-current", "whole-book", "relative-jobs", "resting-pair", "batch-test", "two-payers", "two-sides", "silent-turn", "joint-bill", "next-receipt", "signal-balance", "two-rates", "pulse-gate", "phase-mixer")


def check_deep_links(browser, base, cases, width=375, experiments=DEEP_LINKS):
    for motion in ("reduce", "no-preference"):
        page = browser.new_page(viewport={"width": width, "height": 850}, reduced_motion=motion)
        page.add_init_script("localStorage.setItem('fp_consent', 'denied')")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.clock.install()
        if motion == "reduce":
            check_list(page, base, cases)
        for key in experiments:
            _, case = cases[key]
            page.goto(base + "?view=openwave&experiment=" + key)
            expect(page.locator("h1")).to_have_text(case["title"])
            auto = page.locator("#ow-autoplay input")
            play = page.locator("#ow-play")
            if motion == "reduce":
                expect(auto).not_to_be_checked()
                expect(play).to_have_text("Play")
                page.clock.run_for(2600)
                assert page.input_value("#ow-seek") == "1"
            else:
                expect(auto).to_be_checked()
                expect(play).to_have_text("Pause")
                page.clock.run_for(2600)
                assert page.input_value("#ow-seek") == "2"
                play.click()
                page.locator("#ow-cuts button").first.click()
            check_case(page, case, width)
            if key == "exchanged-pair":
                witness = next(frame for frame in case["frames"] if frame["observer"] == "Station 4 and eight other witnesses")
                page.get_by_role("button", name=witness["label"], exact=True).click()
                expect(page.locator("#ow-observer")).to_have_text(witness["observer"])
                expect(page.locator("#ow-clock")).to_have_text(witness["clock"])
                expect(page.locator("#ow-reading")).to_have_text(witness["reading"])
        assert not errors, errors
        print(f"{width}px · {motion} · all {len(experiments)} deep links and every evidence cut passed", flush=True)
        page.close()


def public_blob(request, link):
    owner, repo, kind, revision, path = urlsplit(link).path.lstrip("/").split("/", 4)
    assert kind == "blob" and len(revision) == 40, link
    response = request.get(f"https://raw.githubusercontent.com/{owner}/{repo}/{revision}/{path}")
    assert response.ok, (link, response.status)
    return response


def replay_url(source):
    directory, document = source.rsplit("/", 1)
    return directory + "/" + ARCHIVE_FOR_DOCUMENT[document]


def frame_evidence_url(source, index, evidence):
    """Resolve relative evidence at the revision that first published this frame."""
    prefix, relative = source.split("/model/candidate_laws/level_indexed_repair/")
    archive = replay_url(relative.removeprefix("experiments/"))
    for count, revision, _ in ORIGINAL_FRAMES.get(archive, ()):
        if index < count:
            prefix = prefix.rsplit("/", 1)[0] + "/" + revision
            source = prefix + "/model/candidate_laws/level_indexed_repair/" + relative
            break
    return urljoin(source, evidence)


def check_published_sources(request, cases):
    for key in LATEST:
        collection, case = cases[key]
        updates = [frame for frame in case["frames"] if "source" in frame and "evidence" not in frame]
        if updates and collection == "matter":
            source, = {frame["source"] for frame in updates}
            expected = {
                "id": key,
                "rows": case["rows"],
                "frames": [{k: v for k, v in frame.items() if k != "source"} for frame in updates],
            }
        else:
            source = case["source"]
            expected = {k: v for k, v in case.items() if k != "source"}
            expected["frames"] = [{k: v for k, v in frame.items() if k != "source"} for frame in case["frames"]]
            if collection == "followups":
                prefix, relative = source.split("/model/candidate_laws/level_indexed_repair/")
                relative_archive = replay_url(relative)
                filename = relative_archive.removeprefix("experiments/")
                additions = ROWS_SINCE_FRAME.get(filename, {})
                for count, revision, digest in ORIGINAL_FRAMES.get(filename, ()):
                    root = prefix.rsplit("/", 1)[0] + "/" + revision
                    url = f"{root}/model/candidate_laws/level_indexed_repair/{relative_archive}"
                    archived = public_blob(request, url)
                    assert sha256(archived.body()).hexdigest() == digest, url
                    rows = [row for row in expected["rows"] if additions.get(row, 1) <= count]
                    assert archived.json() == {**expected, "frames": expected["frames"][:count], "rows": rows}, url
            for index, frame in enumerate(case["frames"]):
                if "source" in frame:
                    target = frame_evidence_url(source, index, frame.get("evidence", "README.md"))
                    assert frame["source"] == target, key
                    if "evidence" in frame:
                        public_blob(request, target)
        evidence = public_blob(request, replay_url(source))
        assert evidence.json() == expected, key
    print(f"{len(LATEST)} public replay files match their pinned source records.", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--live", action="store_true", help="verify the latest public experiment deep links after deployment")
    args = parser.parse_args()
    cases = records()
    if args.live:
        with sync_playwright() as pw:
            request = pw.request.new_context()
            try:
                check_published_sources(request, cases)
            finally:
                request.dispose()
            browser = pw.chromium.launch()
            check_deep_links(browser, "https://ldc.floatingpragma.ai/", cases)
            check_deep_links(browser, "https://ldc.floatingpragma.ai/", cases, 1280, LATEST)
            browser.close()
        return
    with served() as base, sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width in (1280, 375, 320):
            # Reduced motion leaves auto-run off until the check switches it on.
            page = browser.new_page(
                viewport={"width": width, "height": 850},
                reduced_motion="reduce",
                is_mobile=width < 500,
                has_touch=width < 500,
            )
            page.add_init_script("localStorage.setItem('fp_consent', 'denied')")
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on(
                "console",
                lambda msg: errors.append(msg.text) if msg.type == "error" else None,
            )
            links = check_list(page, base, cases)
            for key, url in links.items():
                if key == next(iter(links)):
                    page.locator(
                        f'li[data-view=openwave] a[href*="experiment={key}"]'
                    ).first.click()
                else:
                    page.select_option("#ow-experiment", key)
                expect(page).to_have_url(url)
                check_case(page, cases[key][1], width)
            assert not errors, errors
            if width == 1280:
                check_transport(page, base, links["free-flight"])
                assert not errors, errors
            print(
                f"{width}px · {len(cases)} decks · {sum(len(c['frames']) for _, c in cases.values())} cuts · "
                f"{sum(len(c.get('payments', [])) for _, c in cases.values())} matched tickets",
                flush=True,
            )
            page.close()
        check_deep_links(browser, base, cases)
        failure_page = browser.new_page()
        failure_page.add_init_script("localStorage.setItem('fp_consent', 'denied')")
        check_failures(failure_page, base)
        browser.close()
        print("Playback, persisted autoplay, data errors and list recovery passed.")


if __name__ == "__main__":
    main()
