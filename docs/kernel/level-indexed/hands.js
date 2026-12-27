// Labelled collisions and three-grant controls. Both clients use this exact
// ordinary settlement. The native reference is read only after quiescence.
import {sha256Hex} from '../sha256.js';
import {law, verifyResult} from './experiments.js';
import {settle} from './kernel.js';

export const handsDigest = 'fdbcf0876991b0128b902cb17583d6032397a048b9450cc9288985c1226ca119';

export function decodeHands(bytes) {
  if (bytes instanceof ArrayBuffer) bytes = new Uint8Array(bytes);
  if (!(bytes instanceof Uint8Array) || sha256Hex(bytes) !== handsDigest)
    throw Error('Two-hand opening or reference data have changed.');
  const data = JSON.parse(new TextDecoder().decode(bytes));
  if (data.law !== law) throw Error('Wrong law');
  return data;
}

function choose(opening, arm) {
  // First and second refer to source order in the preparation. A receiver
  // may record their arrivals in the opposite order.
  const [first, second] = opening.donors;
  switch (arm) {
    case 'joint': return [first, second];
    case 'first': return [first];
    case 'second': return [second];
    case 'blank': return [];
    case 'three': return [0, 0, 0];
    case 'spread': return opening.near.slice(0, 3);
    default: throw RangeError('Unknown two-hand preparation');
  }
}

export function simulateHands(data, level, arm) {
  if (level !== 202 && level !== 4) throw RangeError('Expected level 202 or 4');
  const opening = data.openings[level];
  if (data.law !== law || opening?.level !== level || opening.stock !== 1)
    throw Error('Invalid two-hand opening');
  const grants = choose(opening, arm);
  // The selected pairs are (1,4) and (0,4) in lexicographic order.
  const pairIndex = level === 202 ? 6 : 3;
  const x = settle(opening, {grants, pairIndex});
  verifyResult(opening, x, opening.reference[arm]);
  return {opening, x, grants};
}
