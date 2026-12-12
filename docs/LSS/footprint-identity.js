import {discoveryRun, hashHex} from './discovery-source.js';
import {excitationSurvey, footprintView, ownerView, pageLink, webPage} from './excitation-catalogue.js';
import {element} from './player-shell.js';
import {whenFootprintsShown} from './catalogue-view.js';

const number = new Intl.NumberFormat('en-US');
const panel = document.querySelector('#footprint-identity');
const run = discoveryRun;
const auditURL = new URL('data/excitations/' + run + '-identity-audit.json', import.meta.url);
const electricURL = new URL('data/excitations/' + run + '-electric-weak.json', import.meta.url);

async function checkedJSON(url, checksum) {
  const response = await fetch(url);
  if (!response.ok) throw Error('This comparison is unavailable for the selected cut (HTTP ' + response.status + ').');
  const bytes = await response.arrayBuffer();
  if (await hashHex(bytes) !== checksum) throw Error('This comparison differs from its published checksum.');
  return JSON.parse(new TextDecoder().decode(bytes));
}

async function readAudit() {
  const {survey, roster} = await excitationSurvey(run);
  const pins = roster.runs[run];
  const audit = await checkedJSON(auditURL, pins.identity_audit_sha256);
  const expected = {
    footprints: survey.totals.footprints,
    classes: survey.classes.length,
    strict_seams: survey.totals.seams,
    lower_z_deliveries: survey.weak_branches.lower_z.deliveries,
    upper_z_deliveries: survey.weak_branches.upper_z.deliveries,
    classes_with_both_z: survey.classes.filter(row => row.lower_z && row.upper_z).length,
    minimum_class_errors: survey.classes.reduce((total, row) => total + Math.min(row.lower_z, row.upper_z), 0),
  };
  if (audit.schema !== 'ldc.footprint-identity-audit.v1' || audit.run !== run || audit.release !== survey.release ||
      audit.native_manifest_sha256 !== survey.native_manifest_sha256 || audit.catalogue_sha256 !== survey.catalogue_sha256 ||
      audit.discovery_sha256 !== survey.discovery_sha256 || audit.survey_sha256 !== roster.runs[run].measurement_sha256 ||
      Object.entries(expected).some(([key, value]) => audit.totals?.[key] !== value))
    throw Error('The footprint identity audit and this cut’s signed sources disagree.');
  return {audit, survey, pins};
}

function table(headers) {
  const wrap = element('div', null, 'table-wrap');
  const view = element('table');
  const heading = view.createTHead().insertRow();
  for (const label of headers) {
    const cell = element('th', label);
    cell.scope = 'col';
    heading.append(cell);
  }
  wrap.append(view);
  return {wrap, body: view.createTBody()};
}

function classReadings(survey) {
  const details = element('details');
  details.append(element('summary', 'Weak readings for each footprint class'));
  const {wrap, body} = table(['Class', 'Footprint shape', 'Footprints', 'Lower Z deliveries', 'Upper Z deliveries']);
  for (const row of survey.classes) {
    const tr = body.insertRow();
    tr.insertCell().append(pageLink(String(row.class_id), webPage('reciprocal-seam-particle-catalogue.html', run, {class_id: row.class_id})));
    tr.insertCell().textContent = row.shape.replaceAll('_', ' ');
    for (const count of [row.footprints, row.lower_z, row.upper_z]) tr.insertCell().textContent = number.format(count);
  }
  details.append(element('p', 'Counts are booked deliveries on the Z axis. A zero means that the receiver did not report that sign in this class.'), wrap);
  return details;
}

function matchedReadings(audit) {
  const details = element('details');
  details.id = 'matched-weak';
  details.append(element('summary', 'Matched single-seam footprints with opposite weak readings'));
  const coarse = audit.isolated_dipoles.formation_and_electric;
  const fine = audit.isolated_dipoles.with_booking_settings;
  details.append(element('p', number.format(coarse.signatures_with_both_z) + ' of ' + number.format(coarse.signatures) + ' recorded formation and electric signatures on single-seam footprints recur with both Z signs. After matching the additional reader settings, ' + number.format(fine.signatures_with_both_z) + ' of ' + number.format(fine.signatures) + ' signatures still recur with both signs.'));
  details.append(element('p', 'In the example below, the two footprints match on every listed field. Their booked third receivers report opposite weak Z signs. The counts give the number of deliveries with each sign for this particular signature.'));
  for (const pair of audit.matched_witnesses) {
    const signature = element('dl', null, 'identity-signature');
    for (const [field, value] of Object.entries(pair.signature)) {
      const item = element('div');
      const label = field.replace(/_thirds$/, ' (e/3)').replaceAll('_', ' ');
      item.append(element('dt', label), element('dd', value == null ? 'Unread' : String(value)));
      signature.append(item);
    }
    const {wrap, body} = table(['Receiver result', 'Footprint record', 'Observer records', 'Deliveries with this signature']);
    for (const [sign, label] of [['lower', 'Lower Z'], ['upper', 'Upper Z']]) {
      const witness = pair[sign];
      if ((witness.run && witness.run !== run) || !Number.isSafeInteger(witness.component_id) ||
          !witness.receiver || !Number.isSafeInteger(witness.receiver_row)) throw Error('Incomplete receiver identity in the footprint audit.');
      const source = {...witness, run};
      const partner = {station: witness.partner, row_index: witness.partner_row, run};
      const receiver = {station: witness.receiver, row_index: witness.receiver_row, run};
      const tr = body.insertRow();
      tr.insertCell().textContent = label;
      tr.insertCell().append(pageLink(String(witness.component_id), footprintView(source, run)));
      tr.insertCell().append(pageLink('Source', ownerView(source, run)), ' · ', pageLink('Original partner', ownerView(partner, run)), ' · ', pageLink('Third receiver', ownerView(receiver, run)));
      tr.insertCell().textContent = number.format(pair['matching_' + sign + '_z_deliveries']);
    }
    const fields = element('details');
    fields.append(element('summary', 'Inspect the ' + pair.matching_fields.length + ' matched fields'), signature);
    details.append(element('h3', 'Class ' + pair.class_id + ' · paired footprints'), wrap, fields);
  }
  return details;
}

function electricReadings(survey, pins) {
  const details = element('details');
  details.append(element('summary', 'Electric readings and the weak Z control'));
  const result = element('p', 'Checking the electric and terminal records…');
  details.append(result);
  checkedJSON(electricURL, pins.electric_weak_sha256).then(receipt => {
    if (receipt.schema !== 'ldc.reciprocal-seam.electric-weak-comparison.v1' ||
        receipt.run !== run || receipt.release !== survey.release ||
        receipt.run_manifest_sha256 !== survey.native_manifest_sha256 || receipt.catalogue_sha256 !== survey.catalogue_sha256 ||
        receipt.complete_footprints !== survey.totals.footprints || receipt.delivery_count !== survey.totals.deliveries ||
        receipt.z_deliveries !== survey.weak_branches.lower_z.deliveries + survey.weak_branches.upper_z.deliveries)
      throw Error('The electric and terminal records disagree with this cut’s signed sources.');
    const control = receipt.idle_corrected_same_axis.Z;
    result.textContent = 'Observers compared ' + number.format(receipt.electric_signature_fields.length) + ' electric readings at the source, original partner and third receiver on fresh matched preparations. ' + number.format(receipt.sharp_electrical_signatures_with_both_z) + ' of ' + number.format(receipt.sharp_electrical_signatures_for_z) + ' observed electric signatures recur with both terminal Z signs.';
    details.append(element('p', 'As an idle control, the source and its original partner used the same Z axis. Their chart-corrected outcomes were opposite in ' + number.format(control.opposite) + ' of ' + number.format(control.same + control.opposite) + ' enrolled comparisons.'));
    const links = element('p', null, 'identity-source');
    for (const record of receipt.native_counterexample_pair) {
      if (links.childNodes.length) links.append(' · ');
      links.append(pageLink((record.corrected_active ? 'Upper' : 'Lower') + ' Z footprint ' + record.component_id,
        footprintView({component_id: record.component_id}, run)));
    }
    links.append(' · ', pageLink('Electric comparison and native receipts', electricURL.href));
    details.append(links);
  }).catch(error => { result.textContent = error.message; });
  return details;
}

function show(audit, survey, pins) {
  const total = audit.totals;
  const z = total.lower_z_deliveries + total.upper_z_deliveries;
  const matched = matchedReadings(audit);
  const body = panel.querySelector('[data-identity-body]');
  const birth = element('p');
  const colour = survey.native_stocks.filter(entry => entry.payload === 'prepared_five_code_single' &&
      entry.initial_load === 1 && entry.settled_load === 1 && entry.initial_charge_thirds === 1 && entry.settled_charge_thirds === 1);
  const colourControls = colour.reduce((sum, entry) => sum + entry.owners, 0);
  birth.append('The strict double–vacancy repair produces one weak upper stock and one weak lower stock in every allowed output. Across ' + number.format(total.strict_seams) + ' strict seams in complete footprints, the sharp endpoint meter read 0 and −e, in either order. On ' + number.format(colourControls) + ' retained single-stock owners the same charge assay resolved +e/3. These measurements and the finite repair rule exclude a direct colour-stock birth on that elementary seam. ', pageLink('Endpoint and control readings', webPage('reciprocal-seam-particle-catalogue.html', run) + '#excitation-readings'), ' · ', pageLink('Finite repair rule', 'https://github.com/muellerberndt/large-defect-collider/blob/1fe8ebffd533269d62452c7ec92f0a6fc13eb150/src/electric.rs'));
  const steps = element('details');
  steps.id = 'strict-birth';
  steps.append(element('summary', 'What the endpoint and receiver establish'), birth);
  const tests = element('p');
  tests.append('A receiver sign leaves electron, muon and tau tied on the lower branch, and the three active neutrino flavours tied on the upper branch. A flavour-selective production or detection record must tag the same excitation. Quark composites, vector fields and the scalar channel require their own colour, polarization or coupling comparisons. ', pageLink('See the measurements for each particle', webPage('standard-model.html', run) + '#candidate-results'));
  steps.append(tests);
  const provenance = element('p', null, 'identity-source');
  provenance.append(pageLink('Download this cut’s identity audit', auditURL.href), ' · ', pageLink('Measured classes and observer records', new URL('data/excitations/' + run + '.json', import.meta.url).href), ' · ', pageLink('Methods and reproduction', 'https://github.com/muellerberndt/large-defect-collider/blob/main/science/electric_catalogue/IDENTIFICATION.md'));
  body.replaceChildren(matched, electricReadings(survey, pins), classReadings(survey), steps, provenance);
  const status = panel.querySelector('[data-identity-status]');
  status.textContent = number.format(total.classes_with_both_z) + ' of ' + number.format(total.classes) + ' measured footprint classes contain both receiver signs. Among ' + number.format(z) + ' booked weak Z deliveries, assigning one sign to each class would disagree with at least ' + number.format(total.minimum_class_errors) + ' readings. A particle assignment remains open for these footprints.';
  const openFromLink = () => {
    for (const item of [steps, matched]) {
      if (location.hash === '#' + item.id) {
        item.open = true;
        item.scrollIntoView({block: 'start'});
      }
    }
  };
  addEventListener('hashchange', openFromLink);
  openFromLink();
}

// The panel belongs to the footprint index and reads its sources when the index is first shown.
if (panel) whenFootprintsShown(() => readAudit().then(({audit, survey, pins}) => show(audit, survey, pins)).catch(error => {
  panel.querySelector('[data-identity-status]').textContent = error.message;
}));
