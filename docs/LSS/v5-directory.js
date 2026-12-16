// One 24-byte, little-endian core comparison. Ordinals start at one.
// Only an exact 206 is admissible. A full response can be several GiB.
const loads = [0, 1, 1, 1, 1, 1, 2];
const thirds = [0, 1, 1, 1, 0, -3, -3];
const groups = ['strict_electric', 'strict_silent', 'tie_exchange', 'tie_stay', 'quiet', 'abstain'];
function need(ok) {
  if (!ok) throw new Error('The archived comparison failed its consistency check.');
}
function pair(code) {
  const a = code & 15;
  const b = code >>> 4;
  need(a < 7 && b < 7);
  return [a, b];
}
export function decodeContact(bytes, groupName) {
  const d = new DataView(bytes);
  need(d.byteLength === 24 && groups.includes(groupName));
  const u = i => d.getUint8(i);
  const keyA = d.getUint32(0, true);
  const keyB = d.getUint32(4, true);
  const slotA = d.getUint32(8, true) % 3;
  const depth = d.getUint16(12, true);
  const current = d.getInt8(19);
  const final = pair(u(23));
  need(keyA !== keyB && u(14) < 3 && u(15) < 12 && u(16) < 12);
  need(u(20) < 2 && u(21) < 6 && u(22) < 6);
  const skip = groupName === 'abstain';
  const before = skip ? [null, null] : pair(u(17));
  const after = skip ? [null, null] : pair(u(18));
  const read = (labels, table) => labels.map(n => n === null ? null : table[n]);
  const incoming = read(before, loads);
  const outgoing = read(after, loads);
  const chargesIn = read(before, thirds);
  const chargesOut = read(after, thirds);
  const gap = Math.abs(incoming[0] - incoming[1]);
  const residual = !skip && Math.abs(loads[final[0]] - loads[final[1]]) === 2;
  need(Boolean(u(20)) === residual);
  if (skip) {
    need(!depth && u(17) === 255 && u(18) === 255 && current === -128);
  } else {
    need(depth > 0 && chargesOut[0] - chargesIn[0] === current && chargesIn[1] - chargesOut[1] === current);
    need(incoming[0] + incoming[1] === outgoing[0] + outgoing[1]);
    if (gap === 2) {
      need(groupName === (current ? 'strict_electric' : 'strict_silent'));
      need(after[0] + after[1] === 9 && [4, 5].includes(after[0]));
    } else if (u(17) === u(18)) {
      need(groupName === (gap ? 'tie_stay' : 'quiet'));
    } else {
      need(gap === 1 && groupName === 'tie_exchange' && before[0] === after[1] && before[1] === after[0]);
    }
  }
  return {
    panel: 'sample', id: 3 * keyA + slotA, owners: [keyA, keyB], slots: [slotA, u(14)],
    ports: [u(15), u(16)], depth, incoming, outgoing, charges_in: chargesIn, charges_out: chargesOut,
    kind: skip ? 'abstain' : ['quiet', 'tie', 'strict'][gap],
    residual_strict: residual, flux: skip ? null : current
  };
}

export async function readContact(catalogue, groupName, ordinal) {
  const entry = groups.includes(groupName) && catalogue.directory?.[groupName];
  if (!entry || !Number.isSafeInteger(ordinal) || ordinal < 1 || ordinal > entry.count) {
    throw new RangeError('Choose a comparison number in the selected group.');
  }
  const start = (ordinal - 1) * 24;
  const end = start + 23;
  need(entry.bytes === entry.count * 24);
  const response = await fetch(entry.url, { headers: { Range: 'bytes=' + start + '-' + end } });
  const range = response.headers.get('Content-Range');
  if (response.status !== 206 || (range && range !== 'bytes ' + start + '-' + end + '/' + entry.bytes)) {
    await response.body?.cancel();
    throw new Error('The archive did not return the requested 24-byte range.');
  }
  return decodeContact(await response.arrayBuffer(), groupName);
}
