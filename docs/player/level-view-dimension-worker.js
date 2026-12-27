// Worker of the view `dimension`: settles one stored opening with the kernel,
// hashes the history and reads the survey (../kernel/level-indexed/dimension.js).
// The region's opening comes from the Collider's inputs.json, checked by digest.
import {historyFingerprint, readDomain, settleOpening} from '../kernel/level-indexed/dimension.js';
import {decodeInputs} from '../kernel/level-indexed/experiments.js';

export async function compute(item, {stage = () => {}, routes = false} = {}) {
  let opening = item.opening;
  if (!opening) {
    stage('inputs');
    const response = await fetch(new URL('../kernel/level-indexed/' + item.inputs.file, import.meta.url));
    if (!response.ok) throw new Error('The stored openings could not be loaded');
    opening = decodeInputs(new Uint8Array(await response.arrayBuffer())).openings[item.inputs.key];
  }
  stage('settle');
  const x = settleOpening(opening);
  stage('hash');
  const fingerprint = historyFingerprint(opening, x);
  stage('read');
  const result = readDomain(opening, x, {routes});
  result.fingerprint = fingerprint;
  result.level = opening.level;
  result.bea = opening.bea;
  result.inactive = opening.inactive.slice();
  result.names = item.opening ? null : opening.names;
  return result;
}

if (typeof self !== 'undefined' && typeof self.postMessage === 'function' && typeof document === 'undefined') {
  self.onmessage = async ({data}) => {
    const {id, item, routes} = data;
    try {
      const result = await compute(item, {routes, stage: name => self.postMessage({id, stage: name})});
      self.postMessage({id, result});
    } catch (error) {
      self.postMessage({id, error: error?.message ?? String(error)});
    }
  };
}
