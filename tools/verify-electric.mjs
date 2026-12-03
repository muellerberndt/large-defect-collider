// Cross-runtime reconstruction of the native term table, reciprocal copies and
// the source-free kick, independent of previously published experiment data.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {ElectricField,materialTerms,rational,showFraction} from '../docs/LSS/electric-field.js';
const root=new URL('../',import.meta.url);
const wasm=(await WebAssembly.instantiate(await readFile(new URL('docs/LSS/engine/lss.wasm',root)))).instance.exports;
const cli=fileURLToPath(new URL('target/release/lss',root));
const q=[0,1,1,1,0,-3,-3];
assert.equal(wasm.electric_abi_version(),1);
const third=x=>rational(x);
for(const op of ['repair','exchange','withhold']){
  for(let a=0;a<7;a++)for(let b=0;b<7;b++){
    assert.equal(wasm.electric_charge_thirds(a),q[a]);
    const pair=materialTerms(wasm,op,a,b);
    const out=execFileSync(cli,[op,String(a),String(b),'11'],{encoding:'utf8'}).trim().split('\n').map(JSON.parse);
    const strict=op==='repair' && ((a===6&&b===0)||(a===0&&b===6));
    assert.equal(pair.length,strict?4:1);
    assert.equal(out.length,pair.length);
    for(let i=0;i<pair.length;i++){
      const t=pair[i],row=out[i];
      const [x,y]=strict?(i%2?[5,4]:[4,5]):op==='exchange'?[b,a]:[a,b];
      const delta=q[x]-q[a];
      assert.equal(delta,q[b]-q[y]);
      assert.deepEqual([x,y],[t.left,t.right]);assert.deepEqual(row.output,[x,y]);
      assert.equal(t.amplitudeHalves,strict?(i%2?-1:1):2);
      assert.equal(row.amplitude_halves,t.amplitudeHalves);
      assert.equal(row.outward_change_thirds,delta);assert.equal(delta,t.changeThirds);
      assert.equal(t.coin,strict?i>>1:null);assert.equal(t.collar,strict?(a===6?2:-2):null);
      assert.equal(row.collar,t.collar);assert.equal(row.coin,t.coin);
      assert.deepEqual(row.outward_flux_thirds,[11+delta,-11-delta]);
    }
  }
}
const field=new ElectricField([[0,1],[1,2],[2,0]],[[0,1,2]],[[0,1,third(1)]]);
let stocks=new Map([[0n,1],[1n,4],[2n,0]]);
const exchange=field.compare(wasm,'exchange',stocks,0,1,0);
assert.deepEqual(exchange.outward,third(0));assert.deepEqual(exchange.peer,third(0));
field.compare(wasm,'exchange',stocks,0,1,0);
assert.deepEqual(stocks,new Map([[0n,1],[1n,4],[2n,0]]));
const budgets=[0,1,2].map(i=>field.enclosed([i]));
field.step();
assert.equal(showFraction(field.read(0,1)),'8/9');assert.equal(showFraction(field.read(1,2)),'-1/9');
assert.deepEqual([0,1,2].map(i=>field.enclosed([i])),budgets);
field.step(rational(1,3),true);assert.equal(showFraction(field.read(0,1)),'1');
assert.equal(showFraction(field.read(1,2)),'0');
assert.deepEqual(field.enclosed([0,1,2]),third(0));
assert.throws(()=>new ElectricField([[0,1]],[[0,1,2]]));
assert.throws(()=>field.compare(wasm,'repair',stocks,0,1,9));
console.log('All 147 material comparisons, both endpoint receipts, a reversible face and enclosing budgets verified.');
