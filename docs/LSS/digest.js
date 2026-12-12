/** Check the same release bytes on local servers and static hosts, including HTTP previews. */
export async function sha256(bytes) {
  if (globalThis.crypto?.subtle) return globalThis.crypto.subtle.digest('SHA-256', bytes);
  await import('./vendor/js-sha256.js');
  return globalThis.sha256.arrayBuffer(bytes);
}
export async function sha256Hex(bytes) {
  return Array.from(new Uint8Array(await sha256(bytes)), v => v.toString(16).padStart(2, '0')).join('');
}
