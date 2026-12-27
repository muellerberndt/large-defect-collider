// Cross-check the portable reader against the native study's independently audited tables.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import '../docs/player/level-sources-data.js';
import '../docs/player/level-sources-reader.js';

const [directory,keysText,exchangesText] = process.argv.slice(2);
const q = JSON.parse(fs.readFileSync(path.join(directory,'dose.json')));
const e = JSON.parse(fs.readFileSync(path.join(directory,'exchange.json')));
const data = globalThis.lirSources, reader = globalThis.lirSourceReader;
const keys = JSON.parse(keysText), exchanges = JSON.parse(exchangesText);
const blank = data.runs[4];
const siteIndex = new Map(data.sites.map((s,i)=>[s[0],i]));
for (const [i,key] of keys.entries()) {
  const ref = q.results[key] ?? q.nativeControls[key], expected = ref.stamps ?? ref.monitors;
  const runs = data.runs[i];
  for (const u of [0,5]) {
    const local = reader.dose(runs[u],data.readers[u],u);
    assert.equal(local.peerClose,expected[u].stamp.peerAtScienceClose);
    assert.equal(local.credit,expected[u].credits);
    assert.deepEqual(local.nets,local.contacts.map(h=>expected[u].net[h]));
  }
  for (const [view,indices] of Object.entries(data.modes)) {
    if (!ref.harmonic) continue;
    const u = view.startsWith('Bea') ? 5 : 0;
    const a = reader.dose(runs[u],data.readers[u],u);
    let numbers = [...a.nets,a.credit];
    if (view.endsWith('Stamp')) numbers.push(a.peerClose-reader.dose(blank[u],data.readers[u],u).peerClose);
    if (view==='pooled') {
      const b=reader.dose(runs[5],data.readers[5],5);
      numbers=[...a.nets,...b.nets,a.credit,b.credit];
    }
    const bands=reader.intervals(data.sites,data.coefficients,indices,numbers);
    const rows=[...bands].map(([h,[lo,hi]])=>[h,Number(lo),hi===null?null:Number(hi)]);
    assert.deepEqual(rows,ref.harmonic[view]);
    if (ref.exactOnKnownHands) {
      assert.deepEqual(data.exact[view][numbers.join(',')],ref.exactOnKnownHands[view].matches);
      assert.equal(rows.filter(([h])=>data.sites[siteIndex.get(h)][4]>16).length,
        ref.exactOnKnownHands[view].remainingSitesBeyondAuditedRegion);
    }
  }
}
for (const [i,[seed,key]] of exchanges.entries()) {
  for (const u of [0,5]) {
    const result=reader.message(data.messages[i].readers[u],u), r=e.seeds[seed][key].readers[u];
    assert.deepEqual(result.triple,r.coordinates);
    assert.deepEqual(result.markers.map(m=>[m.version,m.credit,m.paid,m.close]),
      r.markerReceipts.map(m=>[m.version,m.credit,m.heardPeerCredit,m.peerAtScienceClose]));
    assert.equal(result.k,r.directIntakes);
    assert.equal(result.center,r.center);
    assert.equal(result.report,r.peerCurrent);
  }
}
console.log('All source intervals, unresolved sites, stamp counts, twelve delivered messages and paired clocks match.');
