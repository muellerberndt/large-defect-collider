// zlib.compress(data) of the reference Python, byte for byte: the zlib 1.2.12 stream
// (deflate.c and trees.c) at the default level 6 (deflate_slow with lazy matching,
// good 8, lazy 16, nice 128, chain 128), window bits 15, memory level 8, default
// strategy, with the zlib header and the Adler-32 trailer. home.json stores the
// comparison codes as base64 of this stream, so the bytes must match exactly.
// No dependencies; runs unchanged in browsers and in Node.

const MIN_MATCH = 3;
const MAX_MATCH = 258;
const W_BITS = 15;
const W_SIZE = 1 << W_BITS;
const W_MASK = W_SIZE - 1;
const WINDOW_SIZE = 2 * W_SIZE;
const HASH_BITS = 8 + 7; // memLevel 8
const HASH_SIZE = 1 << HASH_BITS;
const HASH_MASK = HASH_SIZE - 1;
const HASH_SHIFT = Math.floor((HASH_BITS + MIN_MATCH - 1) / MIN_MATCH);
const MIN_LOOKAHEAD = MAX_MATCH + MIN_MATCH + 1;
const MAX_DIST = W_SIZE - MIN_LOOKAHEAD;
const LIT_BUFSIZE = 1 << (8 + 6);
const SYM_END = (LIT_BUFSIZE - 1) * 3;
const TOO_FAR = 4096;
const CONFIG = { 6: [8, 16, 128, 128] }; // good, lazy, nice, chain

const LENGTH_CODES = 29;
const LITERALS = 256;
const L_CODES = LITERALS + 1 + LENGTH_CODES;
const D_CODES = 30;
const BL_CODES = 19;
const HEAP_SIZE = 2 * L_CODES + 1;
const MAX_BITS = 15;
const MAX_BL_BITS = 7;
const END_BLOCK = 256;
const REP_3_6 = 16;
const REPZ_3_10 = 17;
const REPZ_11_138 = 18;
const STORED_BLOCK = 0;
const STATIC_TREES = 1;
const DYN_TREES = 2;

const EXTRA_LBITS = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const EXTRA_DBITS = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const EXTRA_BLBITS = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 3, 7];
const BL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

// tr_static_init
const LENGTH_CODE = new Uint8Array(256);
const DIST_CODE = new Uint8Array(512);
const BASE_LENGTH = new Int32Array(LENGTH_CODES);
const BASE_DIST = new Int32Array(D_CODES);
const STATIC_LTREE_CODE = new Uint16Array(L_CODES + 2);
const STATIC_LTREE_LEN = new Uint16Array(L_CODES + 2);
const STATIC_DTREE_CODE = new Uint16Array(D_CODES);
const STATIC_DTREE_LEN = new Uint16Array(D_CODES);

function biReverse(code, len) {
  let res = 0;
  do {
    res |= code & 1;
    code >>>= 1;
    res <<= 1;
  } while (--len > 0);
  return res >>> 1;
}

function genCodes(code, len, maxCode, blCount) {
  const nextCode = new Uint16Array(MAX_BITS + 1);
  let c = 0;
  for (let bits = 1; bits <= MAX_BITS; bits++) {
    c = ((c + blCount[bits - 1]) << 1) & 0xffff;
    nextCode[bits] = c;
  }
  for (let n = 0; n <= maxCode; n++) {
    const l = len[n];
    if (l === 0) continue;
    code[n] = biReverse(nextCode[l]++, l);
  }
}

(function trStaticInit() {
  let length = 0;
  let code;
  for (code = 0; code < LENGTH_CODES - 1; code++) {
    BASE_LENGTH[code] = length;
    for (let n = 0; n < 1 << EXTRA_LBITS[code]; n++) LENGTH_CODE[length++] = code;
  }
  LENGTH_CODE[length - 1] = code;
  let dist = 0;
  for (code = 0; code < 16; code++) {
    BASE_DIST[code] = dist;
    for (let n = 0; n < 1 << EXTRA_DBITS[code]; n++) DIST_CODE[dist++] = code;
  }
  dist >>= 7;
  for (; code < D_CODES; code++) {
    BASE_DIST[code] = dist << 7;
    for (let n = 0; n < 1 << (EXTRA_DBITS[code] - 7); n++) DIST_CODE[256 + dist++] = code;
  }
  const blCount = new Uint16Array(MAX_BITS + 1);
  let n = 0;
  while (n <= 143) { STATIC_LTREE_LEN[n++] = 8; blCount[8]++; }
  while (n <= 255) { STATIC_LTREE_LEN[n++] = 9; blCount[9]++; }
  while (n <= 279) { STATIC_LTREE_LEN[n++] = 7; blCount[7]++; }
  while (n <= 287) { STATIC_LTREE_LEN[n++] = 8; blCount[8]++; }
  genCodes(STATIC_LTREE_CODE, STATIC_LTREE_LEN, L_CODES + 1, blCount);
  for (n = 0; n < D_CODES; n++) {
    STATIC_DTREE_LEN[n] = 5;
    STATIC_DTREE_CODE[n] = biReverse(n, 5);
  }
})();

const dCode = (dist) => (dist < 256 ? DIST_CODE[dist] : DIST_CODE[256 + (dist >>> 7)]);

export function adler32(data) {
  let a = 1;
  let b = 0;
  let i = 0;
  const n = data.length;
  while (i < n) {
    const end = Math.min(n, i + 5552);
    for (; i < end; i++) {
      a += data[i];
      b += a;
    }
    a %= 65521;
    b %= 65521;
  }
  return ((b << 16) | a) >>> 0;
}

class Tree {
  constructor(size, stat) {
    this.fc = new Uint16Array(size); // Freq or Code
    this.dl = new Uint16Array(size); // Dad or Len
    this.maxCode = 0;
    this.stat = stat;
  }
}

class Deflater {
  constructor(input, level) {
    const cfg = CONFIG[level];
    if (!cfg) throw new RangeError('only zlib level 6 is implemented');
    [this.goodMatch, this.maxLazyMatch, this.niceMatch, this.maxChainLength] = cfg;
    this.input = input;
    this.nextIn = 0;
    this.out = new Uint8Array(Math.max(64, input.length + (input.length >>> 3) + 64));
    this.outLen = 0;
    this.window = new Uint8Array(WINDOW_SIZE);
    this.prev = new Uint16Array(W_SIZE);
    this.head = new Uint16Array(HASH_SIZE);
    this.insH = 0;
    this.blockStart = 0;
    this.matchLength = MIN_MATCH - 1;
    this.prevMatch = 0;
    this.matchAvailable = 0;
    this.strstart = 0;
    this.matchStart = 0;
    this.lookahead = 0;
    this.prevLength = MIN_MATCH - 1;
    this.insert = 0;
    this.ltree = new Tree(HEAP_SIZE, { code: STATIC_LTREE_CODE, len: STATIC_LTREE_LEN, extra: EXTRA_LBITS, base: LITERALS + 1, elems: L_CODES, maxLength: MAX_BITS });
    this.dtree = new Tree(2 * D_CODES + 1, { code: STATIC_DTREE_CODE, len: STATIC_DTREE_LEN, extra: EXTRA_DBITS, base: 0, elems: D_CODES, maxLength: MAX_BITS });
    this.bltree = new Tree(2 * BL_CODES + 1, { code: null, len: null, extra: EXTRA_BLBITS, base: 0, elems: BL_CODES, maxLength: MAX_BL_BITS });
    this.blCount = new Uint16Array(MAX_BITS + 1);
    this.heap = new Int32Array(HEAP_SIZE);
    this.heapLen = 0;
    this.heapMax = 0;
    this.depth = new Uint8Array(HEAP_SIZE);
    this.symBuf = new Uint8Array(LIT_BUFSIZE * 3);
    this.symNext = 0;
    this.optLen = 0;
    this.staticLen = 0;
    this.biBuf = 0;
    this.biValid = 0;
    this.initBlock();
  }

  putByte(b) {
    if (this.outLen === this.out.length) {
      const grown = new Uint8Array(this.out.length * 2);
      grown.set(this.out);
      this.out = grown;
    }
    this.out[this.outLen++] = b & 0xff;
  }

  putShort(w) {
    this.putByte(w & 0xff);
    this.putByte((w >>> 8) & 0xff);
  }

  sendBits(value, length) {
    if (this.biValid > 16 - length) {
      this.biBuf = (this.biBuf | (value << this.biValid)) & 0xffff;
      this.putShort(this.biBuf);
      this.biBuf = (value >>> (16 - this.biValid)) & 0xffff;
      this.biValid += length - 16;
    } else {
      this.biBuf = (this.biBuf | (value << this.biValid)) & 0xffff;
      this.biValid += length;
    }
  }

  biWindup() {
    if (this.biValid > 8) this.putShort(this.biBuf);
    else if (this.biValid > 0) this.putByte(this.biBuf);
    this.biBuf = 0;
    this.biValid = 0;
  }

  initBlock() {
    for (let n = 0; n < L_CODES; n++) this.ltree.fc[n] = 0;
    for (let n = 0; n < D_CODES; n++) this.dtree.fc[n] = 0;
    for (let n = 0; n < BL_CODES; n++) this.bltree.fc[n] = 0;
    this.ltree.fc[END_BLOCK] = 1;
    this.optLen = 0;
    this.staticLen = 0;
    this.symNext = 0;
  }

  // --- trees.c ---------------------------------------------------------------------------

  smaller(tree, n, m) {
    const fn = tree.fc[n];
    const fm = tree.fc[m];
    return fn < fm || (fn === fm && this.depth[n] <= this.depth[m]);
  }

  pqdownheap(tree, k) {
    const heap = this.heap;
    const v = heap[k];
    let j = k << 1;
    while (j <= this.heapLen) {
      if (j < this.heapLen && this.smaller(tree, heap[j + 1], heap[j])) j++;
      if (this.smaller(tree, v, heap[j])) break;
      heap[k] = heap[j];
      k = j;
      j <<= 1;
    }
    heap[k] = v;
  }

  genBitlen(tree) {
    const { fc, dl } = tree;
    const maxCode = tree.maxCode;
    const stree = tree.stat.len;
    const extra = tree.stat.extra;
    const base = tree.stat.base;
    const maxLength = tree.stat.maxLength;
    const heap = this.heap;
    let overflow = 0;
    this.blCount.fill(0);
    dl[heap[this.heapMax]] = 0;
    let h;
    for (h = this.heapMax + 1; h < HEAP_SIZE; h++) {
      const n = heap[h];
      let bits = dl[dl[n]] + 1;
      if (bits > maxLength) {
        bits = maxLength;
        overflow++;
      }
      dl[n] = bits;
      if (n > maxCode) continue;
      this.blCount[bits]++;
      let xbits = 0;
      if (n >= base) xbits = extra[n - base];
      const f = fc[n];
      this.optLen += f * (bits + xbits);
      if (stree) this.staticLen += f * (stree[n] + xbits);
    }
    if (overflow === 0) return;
    do {
      let bits = maxLength - 1;
      while (this.blCount[bits] === 0) bits--;
      this.blCount[bits]--;
      this.blCount[bits + 1] += 2;
      this.blCount[maxLength]--;
      overflow -= 2;
    } while (overflow > 0);
    for (let bits = maxLength; bits !== 0; bits--) {
      let n = this.blCount[bits];
      while (n !== 0) {
        const m = heap[--h];
        if (m > maxCode) continue;
        if (dl[m] !== bits) {
          this.optLen += (bits - dl[m]) * fc[m];
          dl[m] = bits;
        }
        n--;
      }
    }
  }

  buildTree(tree) {
    const { fc, dl } = tree;
    const stree = tree.stat.len;
    const elems = tree.stat.elems;
    const heap = this.heap;
    let maxCode = -1;
    this.heapLen = 0;
    this.heapMax = HEAP_SIZE;
    for (let n = 0; n < elems; n++) {
      if (fc[n] !== 0) {
        heap[++this.heapLen] = maxCode = n;
        this.depth[n] = 0;
      } else {
        dl[n] = 0;
      }
    }
    while (this.heapLen < 2) {
      const node = (heap[++this.heapLen] = maxCode < 2 ? ++maxCode : 0);
      fc[node] = 1;
      this.depth[node] = 0;
      this.optLen--;
      if (stree) this.staticLen -= stree[node];
    }
    tree.maxCode = maxCode;
    for (let n = this.heapLen >> 1; n >= 1; n--) this.pqdownheap(tree, n);
    let node = elems;
    do {
      const n = heap[1];
      heap[1] = heap[this.heapLen--];
      this.pqdownheap(tree, 1);
      const m = heap[1];
      heap[--this.heapMax] = n;
      heap[--this.heapMax] = m;
      fc[node] = fc[n] + fc[m];
      this.depth[node] = (this.depth[n] >= this.depth[m] ? this.depth[n] : this.depth[m]) + 1;
      dl[n] = dl[m] = node;
      heap[1] = node++;
      this.pqdownheap(tree, 1);
    } while (this.heapLen >= 2);
    heap[--this.heapMax] = heap[1];
    this.genBitlen(tree);
    genCodes(fc, dl, maxCode, this.blCount);
  }

  scanTree(tree, maxCode) {
    const dl = tree.dl;
    const bl = this.bltree.fc;
    let prevlen = -1;
    let nextlen = dl[0];
    let count = 0;
    let maxCount = 7;
    let minCount = 4;
    if (nextlen === 0) {
      maxCount = 138;
      minCount = 3;
    }
    dl[maxCode + 1] = 0xffff;
    for (let n = 0; n <= maxCode; n++) {
      const curlen = nextlen;
      nextlen = dl[n + 1];
      if (++count < maxCount && curlen === nextlen) continue;
      else if (count < minCount) bl[curlen] += count;
      else if (curlen !== 0) {
        if (curlen !== prevlen) bl[curlen]++;
        bl[REP_3_6]++;
      } else if (count <= 10) bl[REPZ_3_10]++;
      else bl[REPZ_11_138]++;
      count = 0;
      prevlen = curlen;
      if (nextlen === 0) {
        maxCount = 138;
        minCount = 3;
      } else if (curlen === nextlen) {
        maxCount = 6;
        minCount = 3;
      } else {
        maxCount = 7;
        minCount = 4;
      }
    }
  }

  sendCode(c, tree) {
    this.sendBits(tree.fc[c], tree.dl[c]);
  }

  sendTree(tree, maxCode) {
    const dl = tree.dl;
    const bt = this.bltree;
    let prevlen = -1;
    let nextlen = dl[0];
    let count = 0;
    let maxCount = 7;
    let minCount = 4;
    if (nextlen === 0) {
      maxCount = 138;
      minCount = 3;
    }
    for (let n = 0; n <= maxCode; n++) {
      const curlen = nextlen;
      nextlen = dl[n + 1];
      if (++count < maxCount && curlen === nextlen) continue;
      else if (count < minCount) {
        do this.sendCode(curlen, bt);
        while (--count !== 0);
      } else if (curlen !== 0) {
        if (curlen !== prevlen) {
          this.sendCode(curlen, bt);
          count--;
        }
        this.sendCode(REP_3_6, bt);
        this.sendBits(count - 3, 2);
      } else if (count <= 10) {
        this.sendCode(REPZ_3_10, bt);
        this.sendBits(count - 3, 3);
      } else {
        this.sendCode(REPZ_11_138, bt);
        this.sendBits(count - 11, 7);
      }
      count = 0;
      prevlen = curlen;
      if (nextlen === 0) {
        maxCount = 138;
        minCount = 3;
      } else if (curlen === nextlen) {
        maxCount = 6;
        minCount = 3;
      } else {
        maxCount = 7;
        minCount = 4;
      }
    }
  }

  buildBlTree() {
    this.scanTree(this.ltree, this.ltree.maxCode);
    this.scanTree(this.dtree, this.dtree.maxCode);
    this.buildTree(this.bltree);
    let maxBlindex;
    for (maxBlindex = BL_CODES - 1; maxBlindex >= 3; maxBlindex--) {
      if (this.bltree.dl[BL_ORDER[maxBlindex]] !== 0) break;
    }
    this.optLen += 3 * (maxBlindex + 1) + 5 + 5 + 4;
    return maxBlindex;
  }

  sendAllTrees(lcodes, dcodes, blcodes) {
    this.sendBits(lcodes - 257, 5);
    this.sendBits(dcodes - 1, 5);
    this.sendBits(blcodes - 4, 4);
    for (let rank = 0; rank < blcodes; rank++) this.sendBits(this.bltree.dl[BL_ORDER[rank]], 3);
    this.sendTree(this.ltree, lcodes - 1);
    this.sendTree(this.dtree, dcodes - 1);
  }

  compressBlock(lcode, llen, dcodeArr, dlen) {
    const sym = this.symBuf;
    let sx = 0;
    if (this.symNext !== 0) {
      do {
        let dist = sym[sx++];
        dist += sym[sx++] << 8;
        let lc = sym[sx++];
        if (dist === 0) {
          this.sendBits(lcode[lc], llen[lc]);
        } else {
          let code = LENGTH_CODE[lc];
          this.sendBits(lcode[code + LITERALS + 1], llen[code + LITERALS + 1]);
          let extra = EXTRA_LBITS[code];
          if (extra !== 0) {
            lc -= BASE_LENGTH[code];
            this.sendBits(lc, extra);
          }
          dist--;
          code = dCode(dist);
          this.sendBits(dcodeArr[code], dlen[code]);
          extra = EXTRA_DBITS[code];
          if (extra !== 0) {
            dist -= BASE_DIST[code];
            this.sendBits(dist, extra);
          }
        }
      } while (sx < this.symNext);
    }
    this.sendBits(lcode[END_BLOCK], llen[END_BLOCK]);
  }

  storedBlock(bufStart, storedLen, last) {
    this.sendBits((STORED_BLOCK << 1) + last, 3);
    this.biWindup();
    this.putShort(storedLen & 0xffff);
    this.putShort(~storedLen & 0xffff);
    for (let i = 0; i < storedLen; i++) this.putByte(this.window[bufStart + i]);
  }

  flushBlock(bufStart, storedLen, last) {
    this.buildTree(this.ltree);
    this.buildTree(this.dtree);
    const maxBlindex = this.buildBlTree();
    let optLenb = (this.optLen + 3 + 7) >>> 3;
    const staticLenb = (this.staticLen + 3 + 7) >>> 3;
    if (staticLenb <= optLenb) optLenb = staticLenb;
    if (storedLen + 4 <= optLenb && bufStart >= 0) {
      this.storedBlock(bufStart, storedLen, last);
    } else if (staticLenb === optLenb) {
      this.sendBits((STATIC_TREES << 1) + last, 3);
      this.compressBlock(STATIC_LTREE_CODE, STATIC_LTREE_LEN, STATIC_DTREE_CODE, STATIC_DTREE_LEN);
    } else {
      this.sendBits((DYN_TREES << 1) + last, 3);
      this.sendAllTrees(this.ltree.maxCode + 1, this.dtree.maxCode + 1, maxBlindex + 1);
      this.compressBlock(this.ltree.fc, this.ltree.dl, this.dtree.fc, this.dtree.dl);
    }
    this.initBlock();
    if (last) this.biWindup();
  }

  // FLUSH_BLOCK_ONLY
  flushBlockOnly(last) {
    const start = this.blockStart >= 0 ? this.blockStart : -1;
    this.flushBlock(start, this.strstart - this.blockStart, last);
    this.blockStart = this.strstart;
  }

  tallyLit(c) {
    this.symBuf[this.symNext++] = 0;
    this.symBuf[this.symNext++] = 0;
    this.symBuf[this.symNext++] = c;
    this.ltree.fc[c]++;
    return this.symNext === SYM_END;
  }

  tallyDist(distance, length) {
    this.symBuf[this.symNext++] = distance & 0xff;
    this.symBuf[this.symNext++] = (distance >>> 8) & 0xff;
    this.symBuf[this.symNext++] = length;
    distance--;
    this.ltree.fc[LENGTH_CODE[length] + LITERALS + 1]++;
    this.dtree.fc[dCode(distance)]++;
    return this.symNext === SYM_END;
  }

  // --- deflate.c -------------------------------------------------------------------------

  slideHash() {
    for (let n = 0; n < HASH_SIZE; n++) {
      const m = this.head[n];
      this.head[n] = m >= W_SIZE ? m - W_SIZE : 0;
    }
    for (let n = 0; n < W_SIZE; n++) {
      const m = this.prev[n];
      this.prev[n] = m >= W_SIZE ? m - W_SIZE : 0;
    }
  }

  fillWindow() {
    const win = this.window;
    do {
      let more = WINDOW_SIZE - this.lookahead - this.strstart;
      if (this.strstart >= W_SIZE + MAX_DIST) {
        win.copyWithin(0, W_SIZE, W_SIZE + W_SIZE - more);
        this.matchStart -= W_SIZE;
        this.strstart -= W_SIZE;
        this.blockStart -= W_SIZE;
        if (this.insert > this.strstart) this.insert = this.strstart;
        this.slideHash();
        more += W_SIZE;
      }
      const avail = this.input.length - this.nextIn;
      if (avail === 0) break;
      const n = Math.min(avail, more);
      win.set(this.input.subarray(this.nextIn, this.nextIn + n), this.strstart + this.lookahead);
      this.nextIn += n;
      this.lookahead += n;
      if (this.lookahead + this.insert >= MIN_MATCH) {
        let str = this.strstart - this.insert;
        this.insH = win[str];
        this.insH = ((this.insH << HASH_SHIFT) ^ win[str + 1]) & HASH_MASK;
        while (this.insert) {
          this.insH = ((this.insH << HASH_SHIFT) ^ win[str + MIN_MATCH - 1]) & HASH_MASK;
          this.prev[str & W_MASK] = this.head[this.insH];
          this.head[this.insH] = str;
          str++;
          this.insert--;
          if (this.lookahead + this.insert < MIN_MATCH) break;
        }
      }
    } while (this.lookahead < MIN_LOOKAHEAD && this.nextIn < this.input.length);
    // The window starts zeroed, which is what zlib's high-water zeroing guarantees for
    // every byte its match routines read.
  }

  insertString(str) {
    this.insH = ((this.insH << HASH_SHIFT) ^ this.window[str + MIN_MATCH - 1]) & HASH_MASK;
    const head = this.head[this.insH];
    this.prev[str & W_MASK] = head;
    this.head[this.insH] = str;
    return head;
  }

  longestMatch(curMatch) {
    const win = this.window;
    let chainLength = this.maxChainLength;
    let scan = this.strstart;
    let bestLen = this.prevLength;
    let niceMatch = this.niceMatch;
    const limit = this.strstart > MAX_DIST ? this.strstart - MAX_DIST : 0;
    const strend = this.strstart + MAX_MATCH;
    let scanEnd1 = win[scan + bestLen - 1];
    let scanEnd = win[scan + bestLen];
    if (this.prevLength >= this.goodMatch) chainLength >>>= 2;
    if (niceMatch > this.lookahead) niceMatch = this.lookahead;
    do {
      let match = curMatch;
      if (
        win[match + bestLen] !== scanEnd ||
        win[match + bestLen - 1] !== scanEnd1 ||
        win[match] !== win[scan] ||
        win[++match] !== win[scan + 1]
      ) {
        continue;
      }
      scan += 2;
      match++;
      do {
        // eight comparisons per check of the end, as in zlib
      } while (
        win[++scan] === win[++match] && win[++scan] === win[++match] &&
        win[++scan] === win[++match] && win[++scan] === win[++match] &&
        win[++scan] === win[++match] && win[++scan] === win[++match] &&
        win[++scan] === win[++match] && win[++scan] === win[++match] &&
        scan < strend
      );
      const len = MAX_MATCH - (strend - scan);
      scan = strend - MAX_MATCH;
      if (len > bestLen) {
        this.matchStart = curMatch;
        bestLen = len;
        if (len >= niceMatch) break;
        scanEnd1 = win[scan + bestLen - 1];
        scanEnd = win[scan + bestLen];
      }
    } while ((curMatch = this.prev[curMatch & W_MASK]) > limit && --chainLength !== 0);
    if (bestLen <= this.lookahead) return bestLen;
    return this.lookahead;
  }

  deflateSlow() {
    let bflush;
    for (;;) {
      if (this.lookahead < MIN_LOOKAHEAD) {
        this.fillWindow();
        if (this.lookahead === 0) break;
      }
      let hashHead = 0;
      if (this.lookahead >= MIN_MATCH) hashHead = this.insertString(this.strstart);
      this.prevLength = this.matchLength;
      this.prevMatch = this.matchStart;
      this.matchLength = MIN_MATCH - 1;
      if (hashHead !== 0 && this.prevLength < this.maxLazyMatch && this.strstart - hashHead <= MAX_DIST) {
        this.matchLength = this.longestMatch(hashHead);
        if (this.matchLength <= 5 && this.matchLength === MIN_MATCH && this.strstart - this.matchStart > TOO_FAR) {
          this.matchLength = MIN_MATCH - 1;
        }
      }
      if (this.prevLength >= MIN_MATCH && this.matchLength <= this.prevLength) {
        const maxInsert = this.strstart + this.lookahead - MIN_MATCH;
        bflush = this.tallyDist(this.strstart - 1 - this.prevMatch, this.prevLength - MIN_MATCH);
        this.lookahead -= this.prevLength - 1;
        this.prevLength -= 2;
        do {
          if (++this.strstart <= maxInsert) this.insertString(this.strstart);
        } while (--this.prevLength !== 0);
        this.matchAvailable = 0;
        this.matchLength = MIN_MATCH - 1;
        this.strstart++;
        if (bflush) this.flushBlockOnly(0);
      } else if (this.matchAvailable) {
        bflush = this.tallyLit(this.window[this.strstart - 1]);
        if (bflush) this.flushBlockOnly(0);
        this.strstart++;
        this.lookahead--;
      } else {
        this.matchAvailable = 1;
        this.strstart++;
        this.lookahead--;
      }
    }
    if (this.matchAvailable) {
      this.tallyLit(this.window[this.strstart - 1]);
      this.matchAvailable = 0;
    }
    this.insert = this.strstart < MIN_MATCH - 1 ? this.strstart : MIN_MATCH - 1;
    this.flushBlockOnly(1);
  }

  run(raw = false) {
    if (raw) {
      // A raw deflate stream (window bits -15), as zipfile writes the entries of an npz.
      this.deflateSlow();
      return this.out.slice(0, this.outLen);
    }
    // zlib header for window bits 15 and level 6: 0x78 0x9c
    this.putByte(0x78);
    this.putByte(0x9c);
    this.deflateSlow();
    const adler = adler32(this.input);
    this.putByte(adler >>> 24);
    this.putByte(adler >>> 16);
    this.putByte(adler >>> 8);
    this.putByte(adler);
    return this.out.slice(0, this.outLen);
  }
}

export function zlibCompress(input, level = 6) {
  return new Deflater(input, level).run();
}

// The same stream without the zlib header and trailer (zlib.compressobj(6, DEFLATED, -15)).
export function deflateRaw(input, level = 6) {
  return new Deflater(input, level).run(true);
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function base64Encode(bytes) {
  let s = '';
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const v = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    s += B64[v >>> 18] + B64[(v >>> 12) & 63] + B64[(v >>> 6) & 63] + B64[v & 63];
  }
  if (i + 1 === bytes.length) {
    const v = bytes[i] << 16;
    s += B64[v >>> 18] + B64[(v >>> 12) & 63] + '==';
  } else if (i + 2 === bytes.length) {
    const v = (bytes[i] << 16) | (bytes[i + 1] << 8);
    s += B64[v >>> 18] + B64[(v >>> 12) & 63] + B64[(v >>> 6) & 63] + '=';
  }
  return s;
}

const B64_INDEX = new Int16Array(128).fill(-1);
for (let i = 0; i < 64; i++) B64_INDEX[B64.charCodeAt(i)] = i;
export function base64Decode(text) {
  const clean = text.replace(/=+$/, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let bits = 0;
  let acc = 0;
  let j = 0;
  for (let i = 0; i < clean.length; i++) {
    const v = B64_INDEX[clean.charCodeAt(i)];
    if (v < 0) throw new Error('invalid base64');
    acc = (acc << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[j++] = (acc >>> bits) & 0xff;
    }
  }
  return out;
}
