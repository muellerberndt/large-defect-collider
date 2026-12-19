// Compatibility path. The shared kernel moved to docs/kernel/. The theory repository's
// Spindle delivery check (model/candidate_laws/unison_spindle/delivery.mjs) imports
// receipts from docs/arc/kernel/deliver.js of a local Collider checkout, so this file
// re-exports the shared module unchanged.
export * from '../../kernel/deliver.js';
