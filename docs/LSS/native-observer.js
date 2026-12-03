/** Select only the native register entries attributable to one screen station.
 * Service bytes are from the wiring tiles. Terminal comparisons use the spatial
 * replay export checked against the Reciprocal Seam v3 coupled material rows.
 */
export function observerStations(seam, follow) {
  if (!seam) return [];
  const stations = new Map();
  function add(offset, role) {
    if (!Number.isSafeInteger(offset)) return;
    if (!stations.has(offset)) stations.set(offset, {offset, roles: []});
    const roles = stations.get(offset).roles;
    if (!roles.includes(role)) roles.push(role);
  }
  add(seam.source_offset, 'source');
  add(seam.partner_offset, 'forming partner');
  add(seam.receiver_offset, 'booked receiver');
  for (const service of follow?.later ?? []) add(service.peer_offset, 'ordinary contact');
  return [...stations.values()];
}

export function observerStageKeys(follow) {
  const ordinary = follow?.later?.length ? follow.later.map((_, i) => 'q' + i) : ['quiet'];
  return ['formation', ...ordinary, 'delivery', 'return'];
}

function serviceAt(service, station) {
  if (!service) return null;
  if (station === service.endpoint_offset) return service;
  if (station !== service.peer_offset || !service.reciprocal) return null;
  return {...service, endpoint_offset: station, peer_offset: service.endpoint_offset,
    slot: service.reverse_slot, reverse_slot: service.slot, receipt: service.peer_receipt,
    peer_receipt: service.receipt, endpoint_load: service.peer_load, peer_load: service.endpoint_load};
}

const bit = value => value === 0 || value === 1;
const gatewayLabel = slot => Number.isInteger(slot) ? 'Gateway slot ' + slot : 'My gateway inbox';
const terminalStatus = [null, 'acquired', 'no single stock', 'passive formed partner', 'endpoint declined',
  'ambiguous pointed frame', 'outside the dependency certificate', 'lost exclusive sibling reservation',
  'receiver protects formed stock'];

export function observerStage(seam, follow, station, stage, disposition) {
  const view = {stage, station_offset: station, local: [], comparisons: [], coverage: 'outside-stage'};
  if (!seam || !Number.isSafeInteger(station)) return {...view, coverage: 'unavailable'};
  const {source_offset: source, partner_offset: partner, receiver_offset: receiver} = seam;
  const audited = ['third_in_core', 'original_partner'].includes(seam.disposition);
  const {raw_active: raw, corrected_active: corrected, raw_partner: heldRaw,
    corrected_partner: heldCorrected} = seam;
  const activeWords = bit(raw) && bit(corrected);
  const heldWords = bit(heldRaw) && bit(heldCorrected);
  const heldByte = heldWords ? heldRaw + 2 * heldCorrected : null;
  const inbox = seam.incoming_byte;
  const hasInbox = audited && Number.isInteger(inbox) && inbox >= 16 && inbox <= 19;
  const sourcePort = follow?.route?.source_slot ?? null;
  const receiverPort = follow?.route?.receiver_slot ?? seam.receiver_slot ?? null;

  const local = (kind, values, text) => view.local.push({kind, ...values, text});
  const compare = (kind, values, text) => view.comparisons.push({kind, ...values, text});

  function addService(service) {
    const {slot, rank, receipt, peer_receipt, reverse_slot, peer_offset, endpoint_load, peer_load, outcome} = service;
    local('gateway_receipt', {gateway_slot: slot, peer_offset, byte: receipt, rank, own_load: endpoint_load, other_load: peer_load, outcome},
      gatewayLabel(slot) + ' recorded byte ' + receipt + ' at rank ' + rank + '. My incoming load was ' + endpoint_load +
      ', the neighbor’s was ' + peer_load + '. The service was ' + (outcome === 'strict' ? 'a strict repair.' : 'quiet.'));
    if (service.reciprocal) compare('reciprocal_gateway', {peer_offset, gateway_slot: reverse_slot, byte: peer_receipt, rank},
      'Station ' + peer_offset + ' recorded byte ' + peer_receipt + ' at gateway slot ' + reverse_slot +
      ' and the same rank. Its load order is reversed.');
  }

  if (stage === 'formation' && (station === source || station === partner)) {
    const receipt = follow?.formation?.endpoint_records?.find(row => row.endpoint_offset === station);
    if (receipt) addService(receipt);
    else view.coverage = 'unavailable';
  } else if (/^q\d+$/.test(stage)) {
    const service = follow?.later?.[Number(stage.slice(1))];
    const seen = serviceAt(service, station);
    if (seen) addService(seen);
    else if (!service || service.peer_offset === station) view.coverage = 'unavailable';
  } else if (stage === 'quiet' && follow?.coverage !== 'complete' && (station === source || station === partner)) {
    view.coverage = 'unavailable';
  } else if (stage === 'delivery') {
    if (station === source && activeWords && heldWords) {
      const rawJoint = raw + 2 * heldRaw, correctedJoint = corrected + 2 * heldCorrected;
      local('terminal_joint', {gateway_slot: sourcePort, peer_offset: receiver, active_axis: seam.active_axis,
        held_axis: seam.partner_axis, raw_active: raw, corrected_active: corrected, raw_held: heldRaw,
        corrected_held: heldCorrected, raw_joint_word: rawJoint, corrected_joint_word: correctedJoint},
        'My terminal register stored joint words ' + rawJoint + ' (raw) and ' + correctedJoint +
        ' (corrected). My active ' + seam.active_axis + ' bits were ' + raw + ' / ' + corrected +
        '. The held ' + seam.partner_axis + ' bits were ' + heldRaw + ' / ' + heldCorrected + '.');
      if (hasInbox) compare('receiver_copy', {peer_offset: receiver, gateway_slot: receiverPort, byte: inbox},
        'Station ' + receiver + ' stored the active bits in its incoming copy, byte ' + inbox + '.');
      if (audited) compare('partner_copy', {peer_offset: partner, byte: heldByte},
        'Station ' + partner + ' stored the held bits in its own register, byte ' + heldByte + '.');
    } else if (station === source && seam.disposition === 'unacquired' && !disposition) {
      local('booking_status', {disposition: seam.disposition}, 'My terminal status records no acquired booking for this formation.');
    } else if (station === source) {
      view.coverage = 'unavailable';
    }
    if (station === partner && audited && heldWords) {
      local('held_partner_register', {peer_offset: source, byte: heldByte, axis: seam.partner_axis,
        raw: heldRaw, corrected: heldCorrected},
        'My held-partner register recorded axis ' + seam.partner_axis + ' and byte ' + heldByte +
        ', with raw / corrected bits ' + heldRaw + ' / ' + heldCorrected + '.');
      compare('source_held_bits', {peer_offset: source, raw: heldRaw, corrected: heldCorrected},
        'The held bits in station ' + source + '’s joint register agree.');
    } else if (station === partner && seam.disposition !== 'unacquired') {
      view.coverage = 'unavailable';
    }
    if (station === receiver && hasInbox) {
      const copiedRaw = (inbox >> 1) & 1, copiedCorrected = inbox & 1;
      local('terminal_inbox', {gateway_slot: receiverPort, peer_offset: source, byte: inbox, raw: copiedRaw, corrected: copiedCorrected},
        gatewayLabel(receiverPort) + ' received byte ' + inbox + ' from station ' + source +
        ', carrying raw / corrected bits ' + copiedRaw + ' / ' + copiedCorrected + '.');
      if (activeWords) compare('source_active_bits', {peer_offset: source, axis: seam.active_axis, raw, corrected},
        'The source registered axis ' + seam.active_axis + ' and active bits ' + raw + ' / ' + corrected +
        (raw === copiedRaw && corrected === copiedCorrected ? ', matching my copy.' : ', differing from my copy.'));
    } else if (station === receiver) {
      view.coverage = 'unavailable';
    }
    if (!view.local.length && (station === source || station === partner)) {
      const code = station === source ? disposition?.source_terminal_status : disposition?.partner_terminal_status;
      if (terminalStatus[code]) local('booking_status', {byte: code, disposition: seam.disposition},
        'My terminal status register read ' + code + ' (' + terminalStatus[code] + ').');
      else if (station === partner) view.coverage = 'unavailable';
    }
  } else if (stage === 'return' && station === source && receiver != null) {
    const {outbound_clock_steps: outbound, roundtrip_clock_steps: roundtrip} = seam;
    if (Number.isInteger(outbound) && Number.isInteger(roundtrip)) {
      local('source_exposure_words', {peer_offset: receiver, outbound_steps: outbound, roundtrip_steps: roundtrip},
        'My booked clock comparison registers contain ' + outbound + ' outbound word steps and ' +
        roundtrip + ' roundtrip word steps.');
    } else view.coverage = 'unavailable';
  }
  if (view.local.length) view.coverage = 'recorded';
  return view;
}
