// Module worker that settles one sphere with the Unison Arc law and returns its replay
// files. Start it with new Worker(new URL('./kernel/worker.js', import.meta.url),
// { type: 'module' }) and post
//
//   { level, seed, launches: [[version, corner or null, momentum], ...], series: false }
//
// launches defaults to the launches of the stored runs (a pulse of 2**18 at version 1 on
// the first corner of home 0 at Level 3, none below); series: true runs the Series meter.
// The worker posts { type: 'pass', t, flag, loads } after each repair (loads: Uint8Array,
// the loads of all homes) and finally { type: 'done', files, summary }, where files are
// the replay files of kernel/replay.js (strings and Float32Arrays), or
// { type: 'error', message }.

import { Arc, Series, simulate, standardLaunches } from './arc.js';
import { receipts } from './deliver.js';
import { replayFiles } from './replay.js';

self.onmessage = (event) => {
  const { level, seed, launches = null, series = false, progress = true } = event.data || {};
  try {
    if (!Number.isInteger(level) || level < 0 || level > 5) throw new Error('level must be 0 to 5');
    if (!Number.isInteger(seed) || seed < 0) throw new Error('seed must be a nonnegative integer');
    const meter = series ? new Series() : new Arc(launches === null ? standardLaunches(level) : launches);
    const onPass = progress ? (t, loads, flag) => self.postMessage({ type: 'pass', t, flag, loads: loads.slice() }) : null;
    const t0 = performance.now();
    const result = simulate(level, seed, { meter, onPass });
    const n = result.log.faces.length;
    const delivered = receipts(result.log, result.codes, result.tape, result.book, [0, n - 1]);
    const files = replayFiles(result.log, result.tape, result.book, delivered);
    const summary = {
      level,
      seed,
      passes: result.log.passes,
      strict_repairs: result.log.strict_repairs,
      seal: result.book.seal[0],
      active_sha256: delivered[0].active_sha256,
      seconds: (performance.now() - t0) / 1000,
    };
    self.postMessage({ type: 'done', files, summary }, [files['field.f32'].buffer, files['seams.f32'].buffer]);
  } catch (err) {
    self.postMessage({ type: 'error', message: err.message });
  }
};
