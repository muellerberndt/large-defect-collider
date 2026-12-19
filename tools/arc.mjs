// Kept as a shim. The Unison Arc kernel and its command line were replaced by the Unison
// Spindle and Loom kernels (docs/kernel/) and tools/unison.mjs. The theory repository's
// delivery adapter (model/candidate_laws/unison_spindle/delivery.mjs) imports loadRecord
// from this path, so it is re-exported here unchanged.
export { loadRecord } from './unison.mjs';
