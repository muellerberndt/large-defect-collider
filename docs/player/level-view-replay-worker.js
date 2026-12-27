// Worker of the replay view. It downloads one published archive, settles the
// stored opening with the kernel and compares every array (replay.js), then
// keeps the replayed history to expand journals on request.
import {journal, registerSummary, replayBuffer, summarize} from '../kernel/level-indexed/replay.js';

let held = null;
const books = new Map();
const post = message => self.postMessage(message);

async function download(url, expected) {
  let response;
  try {
    response = await fetch(url, {mode: 'cors', credentials: 'omit'});
  } catch (error) {
    throw Error(`The archive did not load from ${url}: the server gave no answer this page may read (${error.message}).`);
  }
  if (!response.ok) throw Error(`The archive did not load from ${url} (HTTP ${response.status}).`);
  if (!response.body) return new Uint8Array(await response.arrayBuffer());
  const reader = response.body.getReader();
  let out = new Uint8Array(expected || Number(response.headers.get('content-length')) || 1 << 20), at = 0, shown = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    if (at + value.length > out.length) {
      const grown = new Uint8Array(Math.max(2 * out.length, at + value.length));
      grown.set(out.subarray(0, at));
      out = grown;
    }
    out.set(value, at);
    at += value.length;
    if (Date.now() - shown > 120) {
      shown = Date.now();
      post({type: 'bytes', received: at, total: expected});
    }
  }
  post({type: 'bytes', received: at, total: expected});
  return out.subarray(0, at);
}

async function replay({url, run}) {
  held = null;
  books.clear();
  let stage = 'download', shown = 0;
  try {
    post({type: 'stage', stage});
    const bytes = await download(url, run.bytes);
    const result = await replayBuffer(bytes, run, {
      onStage: s => { stage = s; post({type: 'stage', stage: s}); },
      onField: field => post({type: 'field', field}),
      onProgress: (done, total) => {
        if (Date.now() - shown < 120 && done < total) return;
        shown = Date.now();
        post({type: 'progress', done, total});
      },
    });
    held = {prepared: result.prepared, x: result.x};
    post({type: 'result', summary: summarize(result)});
  } catch (error) {
    post({type: 'error', stage, message: error.message, field: error.field ?? null, setting: error.setting ?? null});
  }
}

function page({register, offset, limit}) {
  try {
    if (!held) throw Error('No replayed history is held.');
    const {sink, active} = held.prepared;
    if (!Number.isInteger(register) || register < 0 || register >= sink) {
      throw Error(`Choose a register from 0 to ${sink - 1}.`);
    }
    if (!active[register]) throw Error(`Register ${register} is a collector: it gathers absorbed units and keeps no journal.`);
    if (!books.has(register)) {
      if (books.size > 6) books.delete(books.keys().next().value);
      books.set(register, journal(held.prepared, held.x, register));
    }
    const book = books.get(register);
    const from = Math.max(0, Math.min(offset, book.length - 1));
    post({type: 'journal', register, offset: from, total: book.length,
      summary: registerSummary(held.prepared, held.x, register), entries: book.slice(from, from + limit)});
  } catch (error) {
    post({type: 'journal-error', register, message: error.message});
  }
}

self.onmessage = ({data}) => {
  if (data.type === 'replay') replay(data);
  else if (data.type === 'journal') page(data);
};
