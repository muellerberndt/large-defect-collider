// Same immutable receipts in browser and headless tests.
import { sha256 } from './digest.js';

export async function receipt(name, digest) {
  const url = new URL('./data/reciprocal_seam_v4/' + name, import.meta.url);
  const bytes =
    url.protocol === 'file:'
      ? await (await import('node:fs/promises')).readFile(url)
      : await (await fetch(url)).arrayBuffer();
  const actual = Array.from(new Uint8Array(await sha256(bytes)), (b) => b.toString(16).padStart(2, '0')).join('');
  if (actual !== digest) throw Error('Unverified Level 202 receipt ' + name);
  return JSON.parse(new TextDecoder().decode(bytes));
}

export const auditDigest = '3946b11decdbc79cb7e805efe147ad1756c32625ac95b1d5ef3f47b0103261cb';

export async function bindSources(data, historyDigest) {
  const audit = await receipt('observer-audit.json', auditDigest);
  if (
    audit.history_sha256 !== historyDigest ||
    audit.manifest_sha256 !== data.manifest_sha256 ||
    audit.seed !== data.seed ||
    audit.run !== data.run ||
    audit.shot !== 0 ||
    audit.records.length !== data.examples.length
  )
    throw Error('Wrong source audit');
  for (const [i, ex] of data.examples.entries()) {
    const rec = audit.records[i];
    if (
      rec.owners.join() !== ex.owners.join() ||
      (rec.reference ?? rec).source_sha256 !== ex.source_sha256 ||
      Boolean(rec.reference) !== (ex.group === 'catalogue')
    )
      throw Error('Source cut mismatch');
    // The deposited history keeps its original hashes. Exports bind the current cut
    // and retain the original fingerprint with its own run and row numbers.
    Object.assign(ex, rec);
  }
  return data;
}
