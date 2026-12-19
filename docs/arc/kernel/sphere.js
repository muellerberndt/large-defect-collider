// Compatibility path. The shared kernel moved to docs/kernel/. The theory repository's
// Spindle adapter (model/candidate_laws/unison_spindle/repair.mjs) imports layers and
// repairPass from docs/arc/kernel/sphere.js of a local Collider checkout, so this file
// re-exports the shared module unchanged.
export * from '../../kernel/sphere.js';
