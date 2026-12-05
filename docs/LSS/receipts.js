// Digest receipts of the shipped data files. A page reads a data file through `checkedJSON`, which compares the
// bytes with the receipt before it parses them. tools/data-receipts.mjs writes and verifies the receipts.
import {sha256} from './digest.js';

const loaded = new Map();
function receipts(base, signal) {
  const url = new URL('receipts.json', base).href;
  if (!loaded.has(url)) loaded.set(url, (async () => {
    const response = await fetch(url, {signal});
    if (!response.ok) throw Error('The data receipts are unavailable.');
    const record = await response.json();
    if (record.schema !== 'ldc.data-receipts.v1' || !record.files) throw Error('Unknown data receipts.');
    return record.files;
  })().catch(error => { loaded.delete(url); throw error; }));
  return loaded.get(url);
}
// `name` is the path of the file below the data folder `base`.
export async function checkedBytes(name, {base, signal} = {}) {
  const [files, response] = await Promise.all([receipts(base, signal), fetch(new URL(name, base), {signal})]);
  if (!response.ok) throw Error('The data file ' + name + ' is unavailable.');
  const bytes = await response.arrayBuffer();
  const sum = Array.from(new Uint8Array(await sha256(bytes)), v => v.toString(16).padStart(2, '0')).join('');
  if (!Object.hasOwn(files, name) || files[name] !== sum) throw Error('The data file ' + name + ' differs from its receipt.');
  return bytes;
}
export const checkedJSON = async (name, options) => JSON.parse(new TextDecoder().decode(await checkedBytes(name, options)));
