// The repair law, version 0.1, ordinary paid service. The opening supplies the
// actual compact neighbour table and hands. No reference output enters a run.
const pairMasks = [3, 5, 9, 17, 6, 10, 18, 12, 20, 24];
const maxEntries = 1_000_000_000;
const asLongs = values => BigInt64Array.from(values, BigInt);

function prepare(opening, stock, mute, reverse) {
  const {bea, sources, inactive} = opening;
  const n = opening.hand.length, sink = n - 1;
  if (sink !== 2 * opening.names.length || opening.near.length !== 3 * n ||
      !Number.isInteger(bea) || bea <= 0 || bea >= sink || bea % 2 !== 1 ||
      !Number.isInteger(stock) || stock < 1 || stock > 4 ||
      opening.hand.some(k => !Number.isInteger(k) || k < 0 || k > 2) ||
      opening.near.some(v => !Number.isInteger(v) || v < 0 || v > sink)) {
    throw Error('Invalid opening of the repair law');
  }
  const near = Int32Array.from(opening.near);
  const load = new Int32Array(n).fill(stock, 0, sink);
  for (const h of inactive) {
    if (!Number.isInteger(h) || !load[h]) throw Error('Invalid collector');
    load[h] = 0;
  }
  if (!load[0] || !load[bea] || near[1] !== bea ||
      sources.length !== 5 || new Set(sources).size !== 5) {
    throw Error('Invalid reader or source list');
  }
  const mask = new Uint8Array(n);
  for (const [i, h] of sources.entries()) {
    if (!Number.isInteger(h) || !load[h]) throw Error('Invalid source');
    if (!mute || i !== 4) mask[h] = 1 << i;
  }

  // Each receiver has up to three distinct working neighbours. A credit
  // records its slot in this list, even when earlier slots are idle.
  const priority = new Int32Array(3 * n).fill(-1);
  const slot = new Uint8Array(3 * n);
  const reached = new Uint8Array(n), queue = [];
  let active = 0;
  for (let v = 0; v < sink; v++) {
    if (!load[v]) continue;
    active++;
    const peers = [];
    for (let i = 3 * v; i < 3 * v + 3; i++) {
      const h = near[i];
      if (h === sink) {
        if (!reached[v]) queue.push(v);
        reached[v] = 1;
      } else {
        if (!load[h] || (h & 1) === (v & 1) || peers.includes(h))
          throw Error('Invalid working contact');
        peers.push(h);
      }
    }
    peers.sort((a, b) => reverse ? b - a : a - b);
    for (let r = 0; r < peers.length; r++) {
      const h = peers[r];
      priority[3 * v + r] = h;
      let i = 3 * h;
      while (i < 3 * h + 3 && near[i] !== v) i++;
      if (i === 3 * h + 3) throw Error('Nonreciprocal contact');
      slot[i] = r;
    }
  }
  for (let i = 0; i < queue.length; i++) {
    const v = queue[i];
    for (let k = 3 * v; k < 3 * v + 3; k++) {
      const h = near[k];
      if (h !== sink && !reached[h]) {
        reached[h] = 1;
        queue.push(h);
      }
    }
  }
  if (queue.length !== active) throw Error('A working register cannot reach a collector');
  return {near, load, priority, slot, mask, n, sink, bea};
}

// Independent legal queue order, as in rotor.c. With fixed cyclic hands the
// terminal directed counts agree for every legal settlement. Use them to
// reserve the exact tape size and check the ordered run, never to date events.
function reserve(near, openingStock, openingHand) {
  const n = openingStock.length, sink = n - 1;
  const stock = openingStock.slice(), hand = openingHand.slice();
  const queue = new Int32Array(n), pending = new Uint8Array(n);
  const sent = new Int32Array(3 * n), incoming = new Int32Array(n);
  let head = 0, tail = 0, entries = 0;
  for (let h = 0; h < sink; h++) {
    if (stock[h] > 1) {
      queue[tail++] = h;
      pending[h] = 1;
    }
  }
  // At most n-1 distinct senders can be pending, so head == tail means empty.
  while (head !== tail) {
    const h = queue[head];
    head = (head + 1) % n;
    pending[h] = 0;
    const count = stock[h] - 1;
    stock[h] = 1;
    const turns = Math.floor(count / 3), remainder = count % 3;
    for (let offset = 0; offset < 3; offset++) {
      const amount = turns + (offset < remainder ? 1 : 0);
      if (!amount) break;
      const i = 3 * h + (hand[h] + offset) % 3, v = near[i];
      entries += amount * (v === sink ? 1 : 2);
      if (entries > maxEntries) throw Error('Opening exceeds journal capacity');
      sent[i] += amount;
      stock[v] += amount;
      if (v === sink) continue;
      incoming[v] += amount;
      if (!pending[v] && stock[v] > 1) {
        queue[tail] = v;
        tail = (tail + 1) % n;
        pending[v] = 1;
      }
    }
    hand[h] = (hand[h] + remainder) % 3;
  }
  const start = new Int32Array(n + 1);
  for (let h = 0; h < n; h++) {
    const i = 3 * h;
    start[h + 1] = start[h] + incoming[h] + sent[i] + sent[i + 1] + sent[i + 2];
  }
  return {stock, hand, sent, incoming, start};
}

/**
 * Settle a fresh ordinary opening. reverse changes receipt priorities.
 * grant adds 0, 1 or 2 units at Ada before service, without a clock tick.
 * grants adds one unit per listed working register, counting repetitions.
 * These are additional to any grant at Ada or remote register.
 * pairIndex selects only the first-held reading, in lexicographic pair order.
 * Matrices are flat in register-major order. The two rows of front have
 * width front.length / 2. All 64-bit result words match the native books.
 */
export function settle(opening, {
  reverse = false, mute = false, stock = opening.stock, grant = 0, remote = null, pairIndex = 0,
  grants = [],
} = {}) {
  if (!Number.isInteger(pairIndex) || pairIndex < 0 || pairIndex >= pairMasks.length)
    throw RangeError('Expected a pair index from 0 to 9');
  if (!Number.isInteger(grant) || grant < 0 || grant > 2)
    throw RangeError('Expected an extra grant of 0, 1 or 2 at Ada');
  const {near, load, priority, slot, mask, n, sink, bea} = prepare(opening, stock, mute, reverse);
  load[0] += grant;
  if (remote !== null) {
    if (!Number.isInteger(remote) || remote<=0 || remote>=sink || !load[remote]) throw Error('Invalid remote grant');
    load[remote]++;
  }
  // Every extra unit eventually makes at least one journal entry. Keep the
  // entire funding representable in the signed 32-bit native stock arrays.
  if (!Array.isArray(grants) || grants.length > maxEntries ||
      stock * (sink - opening.inactive.length) + grant + Number(remote !== null) + grants.length > 0x7fffffff)
    throw RangeError('Invalid opening grant list or total');
  for (const h of grants) {
    if (!Number.isInteger(h) || h < 0 || h >= sink || !load[h])
      throw RangeError('Invalid opening grant register');
    load[h]++;
  }
  const hand = Int32Array.from(opening.hand);
  const expected = reserve(near, load, hand);
  const {start} = expected, cursor = start.slice();
  const tape = new Uint8Array(start[n]);
  // The journal limit bounds all counters. Only the packed writer/stamp
  // needs 64 bits during service. Convert the other counters once at export.
  const sent = new Int32Array(3 * n), credit = new Int32Array(n), debit = new Int32Array(n);
  const page = new BigInt64Array(10 * n), present = new Uint16Array(n);
  const offer = new BigInt64Array(10), ack = new BigInt64Array(10);
  const width = Math.max(1, expected.incoming[0], expected.incoming[bea]);
  const known = new Int32Array(2 * n), front = new Int32Array(2 * width);
  const direct = new Int32Array(6), first = new Int32Array(4), firstHeld = [0, 0];

  const deliveredToBea = [];
  function receive(h, v, r) {
    tape[cursor[v]++] = (mask[h] << 3) | (3 + r);
    load[v]++;
    const j = ++credit[v], joined = mask[v] | mask[h];
    // Seal before copying. A first local original can differ from the
    // original offered on the very same payment.
    if (joined !== mask[v]) {
      const k = pairMasks.indexOf(joined);
      if (k >= 0) {
        if (present[v] & (1 << k)) throw Error('Original already indexed');
        page[10 * v + k] = (BigInt(j) << 32n) | BigInt(v + 1);
        present[v] |= 1 << k;
      }
      mask[v] = joined;
    }
    let missing = present[h] & ~present[v];
    while (missing) {
      const k = 31 - Math.clz32(missing);
      page[10 * v + k] = page[10 * h + k];
      missing ^= 1 << k;
    }
    present[v] |= present[h];
    known[2 * v] = Math.max(known[2 * v], known[2 * h]);
    known[2 * v + 1] = Math.max(known[2 * v + 1], known[2 * h + 1]);
    if (v !== 0 && v !== bea) return;

    const side = v === bea ? 1 : 0, other = 1 - side;
    if (!firstHeld[side] && (present[v] & (1 << pairIndex))) firstHeld[side] = j;
    known[2 * v + side] = j;
    front[side * width + j - 1] = known[2 * v + other];
    if (h !== (side ? 0 : bea)) return;
    first[side] = 1 + opening.hand[h];
    first[2 + side] = first[other];
    direct[other] = credit[h];
    // Read exactly the fields of Bea's direct receipt before a later delivery replaces them.
    if (side) deliveredToBea.push([j,first[side]-1,direct[other]]);
    direct[2 + side] = direct[side];
    if (credit[0] < 200 || (v === 0 && j === 200)) direct[4 + side] = direct[side];
    for (let k = 0; k < 10; k++) {
      if (side) offer[k] = page[k];
      else if (!ack[k] && offer[k] && offer[k] === page[k]) ack[k] = BigInt(j);
    }
  }

  let visits = 0, empty = 0, payments = 0;
  while (empty < 2) {
    const lane = visits & 1, before = payments;
    // Senders and receivers are disjoint in this visit. Traversing senders
    // in the common priority order gives every receiver its ordered slots,
    // so delivery can be immediate without storing an inbox per register.
    const step = reverse ? -2 : 2;
    for (let h = reverse ? sink - 2 + lane : lane; h >= 0 && h < sink; h += step) {
      const count = Math.min(3, load[h] - 1);
      for (let t = 0; t < count; t++) {
        const k = hand[h], i = 3 * h + k, v = near[i];
        tape[cursor[h]++] = (mask[h] << 3) | k;
        load[h]--;
        hand[h] = (k + 1) % 3;
        sent[i]++;
        debit[h]++;
        payments++;
        if (v === sink) load[sink]++;
        else receive(h, v, slot[i]);
      }
    }
    visits++;
    empty = payments === before ? empty + 1 : 0;
  }
  for (let h = 0; h < n; h++) {
    if (cursor[h] !== start[h + 1] || credit[h] !== expected.incoming[h] ||
        load[h] !== expected.stock[h] || hand[h] !== expected.hand[h])
      throw Error('Incomplete journal or inconsistent final balance');
  }
  for (let i = 0; i < sent.length; i++) {
    if (sent[i] !== expected.sent[i]) throw Error('Inconsistent door count');
  }
  return {
    tape, start, priority, stock: load, hand, sent: asLongs(sent), credit: asLongs(credit),
    debit: asLongs(debit), mask, page, offer, ack, known: asLongs(known), front: asLongs(front),
    direct: asLongs(direct), first: asLongs(first), progress: asLongs([visits, empty]),
    payments, firstHeld, deliveredToBea,
  };
}
