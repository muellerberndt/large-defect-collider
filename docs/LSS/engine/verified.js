// The compiled engine, read once and compared with its receipt before any page runs it.
import {sha256} from '../digest.js';

let bytes;
export function moduleBytes() {
  bytes ??= (async () => {
    const [wasm, receipt] = await Promise.all([fetch(new URL('lss.wasm', import.meta.url)), fetch(new URL('module.json', import.meta.url))]);
    if (!wasm.ok || !receipt.ok) throw Error('The collider engine is unavailable.');
    const data = await wasm.arrayBuffer();
    const sum = Array.from(new Uint8Array(await sha256(data)), v => v.toString(16).padStart(2, '0')).join('');
    if (sum !== (await receipt.json()).sha256) throw Error('The compiled engine differs from its receipt.');
    return data;
  })().catch(error => { bytes = undefined; throw error; });
  return bytes;
}
