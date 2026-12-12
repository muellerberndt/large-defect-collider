import {strictLinkEnergy} from '../../LSS/strict-link-energy.js';
import {mountDiscoverySelector} from '../../LSS/discovery-select.js';
import {discoveryRun,cutRoot} from '../../LSS/discovery-source.js';
import {mountExcitationClasses,mountExcitationReadings} from '../../LSS/excitation-catalogue.js';
mountDiscoverySelector();
mountExcitationClasses();
mountExcitationReadings();
import {catalogueCameraParams} from '../../LSS/catalogue-camera-link.js';
'use strict';

const byId = id => document.getElementById(id);
const form = byId('filters');
const editor = byId('editor');
const pageSize = 25;
const integers = new Intl.NumberFormat('en-US');
const decimals = new Intl.NumberFormat('en-US', {maximumFractionDigits: 6});
const boards = new Map([['l202','Level 202 slice']]);
const labels = {
  single_seam_dipole: 'Isolated dipole',
  extended_balanced_path: 'Balanced path',
  path_with_internal_face_sum: 'Interior-mark path',
  branched_component: 'Branched component',
  cycle: 'Unbranched loop',
  lower_only: 'Lower weak only',
  upper_only: 'Upper weak only',
  both: 'Both weak branches',
  other_axes_only: 'Other axes only',
  no_third_receipt: 'No linked third reading',
  no_delivery: 'No linked third delivery',
  coverage_partial: 'Partial coverage',
  screen_compared: 'Screen comparison',
  source_quiet: 'Source faces quiet',
  receiver_quiet: 'Receiver faces quiet',
  shared_only: 'Shared faces only',
  distinct_sign_match: 'Matching sign on distinct faces',
  distinct_nonmatching: 'Distinct faces with differing signs',
  appeared: 'Source zero, receiver nonzero',
  lost: 'Source nonzero, receiver zero',
  same_nonzero: 'Equal nonzero perimeter sums',
  different_nonzero: 'Differing nonzero perimeter sums',
  zero_at_both: 'Zero perimeter sums at both',
  outside_complete_footprint: 'On an incomplete footprint',
  receiver_in_halo: 'Receiver in the buffer',
  no_terminal_acquisition: 'No terminal acquisition',
  third_in_core: 'Third receiver in the recorded region',
  original_partner: 'Original partner',
  exterior_participant: 'Participant outside the recorded region',
  unacquired: 'No recorded acquisition',
  lower_source: 'Lower-address source',
  held_partner: 'Held partner',
  passive_partner: 'Passive partner'
};
const outcomeDescriptions = {
  no_delivery: 'The source has a signed repair footprint. The archive links no third-station delivery to this component.',
  coverage_partial: 'At least one region needed for the source-to-receiver face comparison has incomplete coverage.',
  screen_compared: 'The archive supports a comparison of settled signed faces along a tagged delivery. Inspect the receiver records for the result on each route.'
};
const fieldLabels = {
  board: 'Recorded region', component_id: 'Component ID', class_id: 'Signed class', anchor_offset: 'Screen anchor offset', anchor_address: 'Full screen anchor address',
  edges: 'Marked seams', faces: 'Faces', nonzero_faces: 'Faces with nonzero sum', curl_sum: 'Whole-footprint signed sum',
  absolute_curl_half: 'Half the absolute face-sum total', squared_curl_half: 'Half the squared face-sum total',
  lower_z: 'Lower weak readings', upper_z: 'Upper weak readings', third_receipts: 'Linked deliveries',
  information_bits: 'Signed-class information (bits)', positive_marked_seams: 'Positively marked seams',
  site_work_gaps: 'Site work (gaps)', bond_work_half_gaps: 'Bond work (half-gaps)',
  formation_rank: 'Formation service rank', first_later_quiet_contacts: 'Later quiet contacts at first endpoint',
  second_later_quiet_contacts: 'Later quiet contacts at second endpoint',
  endpoint_load_entropy_change_nats: 'Endpoint load ΔH (nats)', ordered_seam_load_entropy_change_nats: 'Ordered seam ΔH (nats)',
  empirical_signed_entropy_nats: 'Empirical signed entropy (nats)', x: 'Screen x', y: 'Screen y', z: 'Screen z',
  source_offset: 'Source offset', partner_offset: 'Partner offset', receiver_offset: 'Receiver offset',
  chart: 'Chart', trial: 'Trial', active_axis: 'Active axis', partner_axis: 'Partner axis',
  covered_faces: 'Covered faces', shared_nonzero_faces: 'Shared nonzero faces', distinct_nonzero_faces: 'Distinct nonzero faces',
  matching_distinct_faces: 'Distinct sign matches', outcome: 'Face comparison', readout_group: 'Receiver group',
  candidate_interpretation: 'Candidate interpretation', topology_status: 'Topology evidence',
  tested_deliveries: 'Fully covered deliveries', face_key: 'Face key', edge_key: 'Edge key',
  star_comparison: 'Station perimeter comparison', source_star_sum: 'Source perimeter sum', receiver_star_sum: 'Receiver perimeter sum',
  source_left_curl: 'Source left face sum', source_right_curl: 'Source right face sum',
  receiver_curl_0: 'Receiver face 0 sum', receiver_curl_1: 'Receiver face 1 sum', receiver_curl_2: 'Receiver face 2 sum',
  left_curl: 'Left face sum', right_curl: 'Right face sum', curl: 'Signed face sum',
  matched_meter_preparation: 'Matched preparation', archived_code_q: 'Archived code Q',
  meter_lower_Q: 'Lower charge reading', meter_upper_Q: 'Upper charge reading',
  meter_lower_95_low: 'Lower charge 95% bound, low', meter_lower_95_high: 'Lower charge 95% bound, high',
  meter_upper_95_low: 'Upper charge 95% bound, low', meter_upper_95_high: 'Upper charge 95% bound, high',
  triplet_upper_lower_branch: 'Lower-branch triplet upper bound', triplet_upper_upper_branch: 'Upper-branch triplet upper bound'
};
const readable = value => String(value).replace(/_/g, ' ');
const titleCase = value => {
  const words = readable(value);
  return words.charAt(0).toUpperCase() + words.slice(1);
};
const label = value => labels[value] || titleCase(value);
const fieldLabel = field => fieldLabels[field] || titleCase(field);
const fixed = value => value === null || value === undefined ? '—' : decimals.format(value);
const count = value => value === null || value === undefined ? '—' : integers.format(value);
const element = (tag, text, className) => {
  const result = document.createElement(tag);
  if (text !== undefined) result.textContent = text;
  if (className) result.className = className;
  return result;
};

let activeRequest;
let renderedSearch;
let total = 0;
let selected;
let annotationVersion;
let writing = false;
let stationRequest;
let stationOffset = 0;
let selectedStation;
const stationEditor = byId('station-editor');

function jsonRequest(path, options = {}) {
  return window.catalogueRequest(path, options);
}

function display(value, field = '') {
  if (value === null || value === undefined) return '—';
  if (Array.isArray(value)) return value.length ? value.map(item => display(item)).join(', ') : 'None';
  if (typeof value === 'object') return Object.entries(value).map(([key, v]) => fieldLabel(key) + ' ' + display(v, key)).join(' · ');
  if (field === 'board') return boards.get(value) || value;
  if (['shape', 'topology_status', 'readout_group', 'outcome', 'star_comparison', 'disposition', 'station_role'].includes(field)) return label(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number' && !Number.isInteger(value)) return fixed(value);
  return String(value);
}

function addField(list, name, value) {
  const wrapper = element('div');
  wrapper.append(element('dt', name), element('dd', value));
  list.append(wrapper);
}

function setStatus(output, text, error = false) {
  output.textContent = text;
  output.toggleAttribute('data-error', error);
}

function addOptions(select, values, formatter) {
  for (const value of values) select.add(new Option(formatter(value), value));
}

function initialise(meta) {
  for (const board of meta.boards) {
    boards.set(board.id, board.label);
    form.elements.board.add(new Option(board.label, board.id));
  }
  addOptions(form.elements.shape, meta.shapes, label);
  addOptions(form.elements.class_id, meta.classes, String);
  addOptions(form.elements.status, meta.statuses, label);
  addOptions(form.elements.outcome, meta.outcomes || [], label);
  addOptions(form.elements.star, meta.stars || [], label);
  addOptions(form.elements.receiver, meta.receivers || ['lower_only','upper_only','both','other_axes_only','no_third_receipt'], label);
  if (meta.coverage) {
    const lines = Object.entries(meta.coverage).map(([board, inventory]) => {
      const formed = inventory.formed_weak_half_station_records;
      const mapped = 2 * inventory.complete_component_strict_seams;
      return boards.get(board) + ' · ' + count(formed - mapped) + ' outside complete footprints among ' + count(formed) + ' formed-half station records.';
    });
    const bookings = Object.values(meta.coverage).reduce((sum, inventory) => sum + inventory.distinct_third_excluded_incomplete_footprint, 0);
    lines.push(count(bookings) + ' further bookings with a distinct third receiver fall outside the complete footprint table, counting only those with the original partner also in the reporting core.');
    byId('station-coverage').textContent = lines.join(' ');
    byId('station-coverage').hidden = false;
  }
  const coverage = byId('coverage');
  addField(coverage, 'Complete footprints', count(meta.totals.footprints));
  addField(coverage, 'Marked seams', count(meta.totals.seams));
  addField(coverage, 'Tagged deliveries on complete footprints', count(meta.totals.deliveries));
  addField(coverage, 'Established topological particles', count(meta.totals.confirmed));
}

function pageUrl(params) {
  const url = new URL(location.href);
  const custom = new URL(location.href).searchParams.get('dataBase');
  url.search = params.toString();
  url.searchParams.set('run',discoveryRun);
  if (custom) url.searchParams.set('dataBase',custom);
  url.hash = '';
  return url;
}

function listParams(params) {
  const copy = new URLSearchParams(params);
  copy.delete('dataBase');
  copy.delete('id');
  copy.delete('run');
  copy.delete('station_q');
  return copy;
}

function offsetOf(params) {
  const value = Number(params.get('offset'));
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function navigate(params, focus = false) {
  const url = pageUrl(params);
  if (url.href !== location.href) history.pushState(null, '', url);
  renderLocation(focus);
}

function restoreForm(params) {
  for (const control of form.elements) {
    if (!control.name) continue;
    const value = params.get(control.name) || '';
    if (control instanceof HTMLSelectElement && !Array.from(control.options).some(option => option.value === value)) {
      control.selectedIndex = 0;
    } else {
      control.value = value;
    }
  }
}

function filteredParams() {
  const params = new URLSearchParams();
  for (const [field, rawValue] of new FormData(form)) {
    const value = rawValue.trim();
    if (value && !(field === 'sort' && value === 'component_id') && !(field === 'order' && value === 'asc')) params.set(field, value);
  }
  return params;
}

function showRows(rows, params) {
  const fragment = document.createDocumentFragment();
  for (const item of rows) {
    const tr = element('tr');
    const identity = element('td');
    const detailParams = new URLSearchParams(params);
    detailParams.set('board', item.board);
    detailParams.set('id', item.component_id);
    const link = element('a', item.name || String(item.component_id), item.name ? '' : 'identity');
    link.href = pageUrl(detailParams).href;
    identity.append(link, element('small', (item.board === 'l13' ? 'L13' : 'L202') + (item.name ? ' · ' + item.component_id : '')));
    const shape = element('td', label(item.shape));
    shape.append(element('small', 'Signed class ' + display(item.class_id)));
    if (['x','y','z'].includes(params.get('sort'))) {
      shape.append(element('small', 'Screen (x, y, z) · ' + [item.x, item.y, item.z].map(value => display(value)).join(', ')));
    }
    tr.append(identity, shape, element('td', label(item.topology_status)), element('td', count(item.third_receipts), 'number'),
      element('td', item.bond_work_half_gaps == null ? '—' : fixed(item.bond_work_half_gaps / 2), 'number'),
      element('td', fixed(item.ordered_seam_load_entropy_change_nats), 'number'), element('td', fixed(item.information_bits), 'number'));
    fragment.append(tr);
  }
  byId('result-rows').replaceChildren(fragment);
}

async function showList(params, signal, focus) {
  const offset = offsetOf(params);
  byId('inspection').hidden = true;
  byId('browse').hidden = false;
  if (location.hash === '#unmapped' || location.hash === '#guide') byId(location.hash.slice(1)).open = true;
  restoreForm(params);
  byId('prev').disabled = true;
  byId('next').disabled = true;
  byId('page-label').textContent = '';
  byId('result-rows').replaceChildren();
  setStatus(byId('result-count'), 'Reading footprints…');
  const query = filteredParams();
  query.set('limit', pageSize);
  query.set('offset', offset);
  try {
    const data = await jsonRequest('/api/footprints?' + query, {signal});
    if (signal.aborted) return;
    total = data.total;
    if (offset >= total && offset > 0) {
      params.delete('offset');
      history.replaceState(null, '', pageUrl(params));
      renderLocation(false);
      return;
    }
    showRows(data.rows, params);
    setStatus(byId('result-count'), total ? count(total) + ' matching footprints' : 'No matching footprints. Try clearing a filter.');
    byId('page-label').textContent = total ? count(offset + 1) + '–' + count(offset + data.rows.length) + ' of ' + count(total) : '';
    byId('prev').disabled = offset === 0;
    byId('next').disabled = offset + data.rows.length >= total;
    if (focus) byId('results-title').scrollIntoView({block:'nearest'});
  } catch (error) {
    if (!signal.aborted) setStatus(byId('result-count'), error.message, true);
  }
}

function recordFields(row, skip = []) {
  const fields = element('dl', undefined, 'field-grid');
  for (const [key, value] of Object.entries(row)) {
    if (!skip.includes(key)) addField(fields, fieldLabel(key), display(value, key));
  }
  return fields;
}

function addArchiveTable(parent, heading, rows) {
  const group = element('details', undefined, 'archive-records');
  group.append(element('summary', heading + ' (' + count(rows.length) + ')'));
  if (!rows.length) {
    group.append(element('p', 'No linked records in this archive.'));
  } else {
    const scroll = element('div', undefined, 'table-scroll');
    scroll.tabIndex = 0;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', heading);
    const table = element('table', undefined, 'ledger');
    const keys = Object.keys(rows[0]).filter(key => !['component_id','board'].includes(key));
    const header = table.createTHead().insertRow();
    for (const key of keys) {
      const th = element('th', fieldLabel(key));
      th.scope = 'col';
      header.append(th);
    }
    const body = table.createTBody();
    for (const record of rows) {
      const tr = body.insertRow();
      for (const key of keys) tr.append(element('td', display(record[key], key), 'key'));
    }
    scroll.append(table);
    group.append(scroll);
  }
  parent.append(group);
}

function showDeliveries(parent, rows) {
  const group = element('details', undefined, 'archive-records');
  group.open = rows.length > 0;
  group.append(element('summary', 'Tagged deliveries (' + count(rows.length) + ')'));
  if (!rows.length) group.append(element('p', 'No third receiver is linked to this footprint.'));
  const search = new URLSearchParams(location.search);
  const outcome = search.get('outcome');
  const perimeter = search.get('star');
  for (const delivery of rows) {
    const record = element('details', undefined, 'archive-records');
    const title = element('summary', 'Source ' + display(delivery.source_offset) + ' → receiver ' + display(delivery.receiver_offset));
    if ((outcome || perimeter) && (!outcome || delivery.outcome === outcome) && (!perimeter || delivery.star_comparison === perimeter)) {
      record.open = true;
      title.append(element('small', 'Matches delivery filters'));
    }
    const readings = [delivery.outcome, delivery.star_comparison].filter(Boolean).map(label);
    if (readings.length) title.append(element('small', readings.join(' · ')));
    record.append(title, recordFields(delivery, ['board','component_id']));
    group.append(record);
  }
  parent.append(group);
}

function showRoutePanels(tables, data) {
  for (const source of data.metered_sources || []) {
    const group = element('details', undefined, 'archive-records');
    group.append(element('summary', 'Metered formation at service rank ' + display(source.formation_rank)),
      recordFields(source, ['board','component_id','fresh_control_counts']));
    const controls = Object.entries(source.fresh_control_counts || {}).map(([preparation, counts]) => ({preparation:label(preparation), ...counts}));
    if (controls.length) addArchiveTable(group, 'Control readings by preparation', controls);
    tables.append(group);
  }
  for (const trace of data.contacts || []) {
    const group = element('details', undefined, 'archive-records');
    group.append(element('summary', 'Subsequent contacts on the route to ' + display(trace.booked_receiver_offset)),
      recordFields(trace, ['board','component_id','ordinary_contacts_after_formation']));
    const services = (trace.ordinary_contacts_after_formation || []).map(contact => ({
      end: contact.end, rank: contact.rank, peer: contact.peer, incoming_loads: contact.incoming_loads,
      ...contact.staged_collar, site_and_bond_work_gaps: contact.site_work_and_bond_work_in_gaps_at_return
    }));
    addArchiveTable(group, 'Ordinary contacts after formation', services);
    tables.append(group);
  }
}

function showEvidence(evidence, row) {
  const block = element('div', undefined, 'evidence-reading');
  block.append(element('strong', label(row.topology_status)));
  if (outcomeDescriptions[row.topology_status]) block.append(element('p', outcomeDescriptions[row.topology_status]));
  if (typeof evidence === 'string') block.append(element('p', evidence));
  else if (evidence && Object.keys(evidence).length) block.append(recordFields(evidence));
  byId('evidence-body').replaceChildren(block);
}

function showMeasurements(row,seams) {
  const meters = byId('meter-list');
  meters.replaceChildren();
  const primary = strictLinkEnergy(seams,row.edges);
  addField(meters,'Zero-reference U (field units)',primary === null ? 'Unread' : fixed(primary));
  addField(meters,'Whole-excitation rest mass','Unmeasured');
  addField(meters,'Active gravitational mass','Unmeasured');
  const fields = ['edges','faces','nonzero_faces','curl_sum','absolute_curl_half','squared_curl_half','positive_marked_seams',
    'lower_z','upper_z','third_receipts','site_work_gaps','bond_work_half_gaps','endpoint_load_entropy_change_nats',
    'ordered_seam_load_entropy_change_nats','empirical_signed_entropy_nats','information_bits','anchor_offset','anchor_address','x','y','z'];
  for (const key of fields) {
    if (!(key in row)) continue;
    if (key === 'bond_work_half_gaps') addField(meters, 'Bond work (gaps)', row[key] == null ? '—' : fixed(row[key] / 2));
    else addField(meters, fieldLabel(key), display(row[key], key));
  }
  byId('chart-note').textContent = 'Screen x, y and z are barycentric address coordinates of the smallest-address endpoint on this region’s ancestor triangle. Their sum is ' +
    (row.board === 'l13' ? '3,072' : '196,608') + '. The archive supplies no bulk position for this footprint.';
}

function fillAnnotation(target, annotation) {
  target.elements.name.value = annotation.name || '';
  target.elements.note.value = annotation.note || '';
  target.elements.tags.value = (annotation.tags || []).join(', ');
}

function annotationPayload(target, version) {
  return {
    name: target.elements.name.value.trim(),
    note: target.elements.note.value,
    tags: target.elements.tags.value.split(',').map(tag => tag.trim()).filter(Boolean),
    version
  };
}

function putAnnotation(path, payload) {
  return jsonRequest(path, {method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload)});
}

function setEditor(annotation) {
  fillAnnotation(editor, annotation);
  annotationVersion = annotation.version;
  setStatus(byId('save-status'), '');
}

function showDetailContents(data) {
  const row = data.footprint;
  selected = row;
  const lab = new URL('./', location.href);
  const target=catalogueCameraParams(row,data)??{board:row.board,id:row.component_id};
  for(const [key,value] of Object.entries(target))lab.searchParams.set(key,value);
  const dataBase = new URLSearchParams(location.search).get('dataBase');
  if (dataBase) lab.searchParams.set('dataBase', dataBase);
  byId('lab-record').href = lab.href;
  const slice = new URL('slices.html', location.href);
  slice.search = lab.search;
  byId('slice-record').href = slice.href;
  setEditor(data.annotation);
  byId('record-title').textContent = data.annotation.name || 'Footprint ' + row.component_id;
  const identity = [boards.get(row.board), row.component_id, label(row.shape), 'Signed class ' + display(row.class_id)];
  if (row.readout_group) identity.push(label(row.readout_group));
  byId('record-identity').textContent = identity.join(' · ');
  byId('inspection-board').textContent = boards.get(row.board);
  showEvidence(data.evidence, row);
  showMeasurements(row,data.seams);
  const weighing = byId('weighing-body');
  if (window.defectWeighing) window.defectWeighing.mount(weighing, data);
  else weighing.textContent = 'Weighing data could not be loaded.';
  const tables = byId('record-tables');
  tables.replaceChildren();
  showDeliveries(tables, data.deliveries);
  if (data.dispositions) addArchiveTable(tables, 'Terminal dispositions of tagged formations', data.dispositions);
  addArchiveTable(tables, 'Repaired seams', data.seams);
  addArchiveTable(tables, 'Enclosing faces', data.faces);
  const properties = ['candidate_interpretation','matched_meter_preparation','archived_code_q','meter_lower_Q','meter_lower_95_low',
    'meter_lower_95_high','meter_upper_Q','meter_upper_95_low','meter_upper_95_high','weak_angular_assay','physical_spin',
    'code_colour_on_weak_half','colour_meter','triplet_upper_lower_branch','triplet_upper_upper_branch','physical_colour'];
  const assays = Object.fromEntries(properties.filter(key => key in row).map(key => [key, row[key]]));
  if (Object.keys(assays).length) {
    const group = element('details', undefined, 'archive-records');
    group.append(element('summary', 'Particle-property readings'), recordFields(assays));
    tables.append(group);
  }
  showRoutePanels(tables, data);
  byId('record').hidden = false;
}

async function showDetail(board, id, params, signal, focus) {
  byId('inspection').hidden = false;
  byId('browse').hidden = true;
  byId('record').hidden = true;
  byId('back').href = pageUrl(listParams(params)).href;
  byId('inspection-board').textContent = boards.get(board) || board;
  setStatus(byId('detail-status'), 'Reading footprint ' + id + '…');
  try {
    const data = await jsonRequest('/api/footprints/' + encodeURIComponent(board) + '/' + encodeURIComponent(id), {signal});
    if (signal.aborted) return;
    showDetailContents(data);
    setStatus(byId('detail-status'), '');
    if (focus) {
      byId('record-title').focus({preventScroll:true});
      byId('inspection').scrollIntoView({block:'start'});
    }
  } catch (error) {
    if (!signal.aborted) setStatus(byId('detail-status'), error.message, true);
  }
}

function renderLocation(focus = false) {
  renderedSearch = location.search;
  activeRequest?.abort();
  activeRequest = new AbortController();
  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  const board = params.get('board') || (params.has('id') ? 'l202' : null);
  selected = null;
  if (id && board) return showDetail(board, id, params, activeRequest.signal, focus);
  return showList(listParams(params), activeRequest.signal, focus);
}

form.addEventListener('submit', event => {event.preventDefault(); navigate(filteredParams());});
form.addEventListener('change', event => {
  if (event.target instanceof HTMLSelectElement) navigate(filteredParams());
});
byId('clear').addEventListener('click', () => navigate(new URLSearchParams()));
for (const [buttonId, delta] of [['prev', -pageSize], ['next', pageSize]]) {
  byId(buttonId).addEventListener('click', () => {
    const params = listParams(new URLSearchParams(location.search));
    const offset = Math.max(0, offsetOf(params) + delta);
    if (offset) params.set('offset', offset);
    else params.delete('offset');
    navigate(params, true);
  });
}
for (const target of [byId('result-rows'), byId('back')]) {
  target.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(new URL(link.href).searchParams, true);
  });
}
window.addEventListener('hashchange', () => {
  if (location.hash === '#unmapped' || location.hash === '#guide') byId(location.hash.slice(1)).open = true;
});
window.addEventListener('popstate', () => {
  if (renderedSearch !== undefined && renderedSearch !== location.search) renderLocation(false);
});

editor.addEventListener('submit', async event => {
  event.preventDefault();
  if (!selected || writing) return;
  const current = selected;
  const payload = annotationPayload(editor, annotationVersion);
  writing = true;
  const submit = editor.querySelector('button[type=submit]');
  for (const field of editor.elements) field.disabled = true;
  setStatus(byId('save-status'), 'Saving…');
  try {
    const saved = await putAnnotation('/api/footprints/' + current.board + '/' + current.component_id + '/annotation', payload);
    if (selected !== current) return;
    setEditor(saved);
    byId('record-title').textContent = saved.name || 'Footprint ' + current.component_id;
    setStatus(byId('save-status'), 'Saved to the catalogue.');
  } catch (error) {
    if (selected === current) setStatus(byId('save-status'), error.message, true);
  } finally {
    writing = false;
    for (const field of editor.elements) field.disabled = false;
    if (selected === current) submit.focus();
  }
});

async function readStations() {
  stationRequest?.abort();
  stationRequest = new AbortController();
  const signal = stationRequest.signal;
  const controls = byId('station-filters').elements;
  const status = byId('station-status');
  const query = new URLSearchParams({offset: stationOffset, limit: pageSize});
  if (controls.station_board.value) query.set('board', controls.station_board.value);
  if (controls.station_q.value.trim()) query.set('q', controls.station_q.value.trim());
  byId('station-prev').disabled = true;
  byId('station-next').disabled = true;
  byId('station-range').textContent = '';
  byId('station-rows').replaceChildren();
  byId('station-columns').replaceChildren();
  selectedStation = null;
  stationEditor.hidden = true;
  setStatus(status, 'Reading stations…');
  try {
    const data = await jsonRequest('/api/unmapped?' + query, {signal});
    if (signal.aborted) return;
    const nativeFields = [...new Set(data.rows.flatMap(row => Object.keys(row)))].filter(key => !['annotation','name'].includes(key));
    const priority = ['station_offset','board','station_role','disposition','contour','partner_offset','receiver_offset'];
    const keys = [...priority.filter(key => nativeFields.includes(key)), ...nativeFields.filter(key => !priority.includes(key))];
    const header = element('tr');
    if (data.rows.length) {
      const annotationHeading = element('th', 'Annotation');
      annotationHeading.scope = 'col';
      header.append(annotationHeading);
    }
    for (const key of keys) {
      const cell = element('th', fieldLabel(key));
      cell.scope = 'col';
      header.append(cell);
    }
    byId('station-columns').replaceChildren(header);
    for (const row of data.rows) {
      const tr = element('tr');
      const annotation = element('td');
      const button = element('button', row.annotation?.name || 'Annotate');
      button.type = 'button';
      button.setAttribute('aria-label', 'Edit annotation for station ' + row.station_offset);
      button.addEventListener('click', () => {
        selectedStation = {row, button};
        byId('station-editor-title').textContent = boards.get(row.board) + ' · station ' + row.station_offset;
        fillAnnotation(stationEditor, row.annotation);
        setStatus(byId('station-save-status'), '');
        stationEditor.hidden = false;
        stationEditor.elements.name.focus();
      });
      button.disabled = !row.annotation;
      annotation.append(button);
      tr.append(annotation);
      for (const key of keys) {
        const cell = element('td');
        if (key === 'contour' && row.contour) {
          const contour = element('details', undefined, 'station-contour');
          contour.append(element('summary', 'Contour readings'), recordFields(row.contour));
          cell.append(contour);
        } else {
          cell.textContent = display(row[key], key);
          if (key === 'station_address') cell.className = 'station-address';
        }
        tr.append(cell);
      }
      byId('station-rows').append(tr);
    }
    setStatus(status, data.total ? count(data.total) + ' station records' : 'No matching station records.');
    byId('station-range').textContent = data.total ? count(stationOffset + 1) + '–' + count(stationOffset + data.rows.length) + ' of ' + count(data.total) : '';
    byId('station-prev').disabled = stationOffset === 0;
    byId('station-next').disabled = stationOffset + data.rows.length >= data.total;
  } catch (error) {
    if (!signal.aborted) setStatus(status, 'Station index unavailable. ' + error.message, true);
  }
}

stationEditor.addEventListener('submit', async event => {
  event.preventDefault();
  const current = selectedStation;
  if (!current) return;
  const {row, button} = current;
  const payload = annotationPayload(stationEditor, row.annotation.version);
  for (const field of stationEditor.elements) field.disabled = true;
  setStatus(byId('station-save-status'), 'Saving…');
  try {
    const saved = await putAnnotation('/api/unmapped/' + row.board + '/' + row.station_offset + '/annotation', payload);
    row.annotation = saved;
    button.textContent = saved.name || 'Annotate';
    if (selectedStation === current) {
      fillAnnotation(stationEditor, saved);
      setStatus(byId('station-save-status'), 'Saved to the catalogue.');
    }
  } catch (error) {
    if (selectedStation === current) setStatus(byId('station-save-status'), error.message, true);
  } finally {
    for (const field of stationEditor.elements) field.disabled = false;
  }
});
byId('close-station-editor').addEventListener('click', () => {
  stationEditor.hidden = true;
  selectedStation?.button.focus();
  selectedStation = null;
});

byId('unmapped').addEventListener('toggle', () => {
  if (byId('unmapped').open) readStations();
  else stationRequest?.abort();
});
byId('station-filters').addEventListener('submit', event => {
  event.preventDefault();
  stationOffset = 0;
  readStations();
});
byId('station-filters').elements.station_board.addEventListener('change', () => {
  stationOffset = 0;
  readStations();
});
for (const [id, delta] of [['station-prev', -pageSize], ['station-next', pageSize]]) {
  byId(id).addEventListener('click', () => {
    stationOffset = Math.max(0, stationOffset + delta);
    readStations();
  });
}

async function start() {
  try {
    const deepLink = new URLSearchParams(location.search);
    if (deepLink.has('station_q')) {
      byId('station-filters').elements.station_q.value = deepLink.get('station_q');
      byId('station-filters').elements.station_board.value = deepLink.get('board') || '';
    }
    if (location.protocol === 'file:') throw new Error('File view');
    const meta = await jsonRequest('/api/meta');
    initialise(meta);
    const downloads=await jsonRequest('/api/downloads');
    const product=byId('download-product'), link=byId('download-link');
    for(const entry of downloads) product.add(new Option(entry.label));
    function selectDownload() {
      const entry=downloads[product.selectedIndex];
      link.href=entry.url;
      byId('download-hash').textContent='Compressed SHA-256 '+entry.compressed_sha256;
    }
    product.addEventListener('change',selectDownload);
    selectDownload();
    byId('boot-status').hidden = true;
    await renderLocation();
  } catch (error) {
    if(location.protocol !== 'file:') {
      setStatus(byId('boot-status'),error.message,true);
      return;
    }
    const params = new URLSearchParams(location.search);
    const id = params.get('id');
    const board = params.get('board') || (params.has('id') ? 'l202' : null);
    const local = new URL(byId('local-link').href);
    local.search = params.toString();
    byId('local-link').href = local.href;
    byId('static-link').href=new URL('discovery.json',cutRoot(discoveryRun)).href;
    byId('boot-status').hidden = true;
    byId('offline').hidden = false;
  }
}
start();

const labDataBase = new URLSearchParams(location.search).get('dataBase');
if (labDataBase) {
  const lab = new URL('./', location.href);
  lab.searchParams.set('dataBase', labDataBase);
  byId('lab-home').href = lab.href;
}
