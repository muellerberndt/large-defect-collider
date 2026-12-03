// Rebuild every addressed appointment and inverse with the collider's WebAssembly engine.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ElectricField, materialTerms} from '../../docs/LSS/electric-field.js';

const data = new URL('../../docs/LSS/data/excitations/', import.meta.url);
const receipt = JSON.parse(readFileSync(process.argv[2] ?? new URL('level202-r7904-weak-two-hop.json',data)));
const survey = JSON.parse(readFileSync(new URL('level202-r7904.json',data)));
const wasm = readFileSync(new URL('../../docs/LSS/engine/lss.wasm',import.meta.url));
const kernel = (await WebAssembly.instantiate(wasm)).instance.exports;
assert.equal(receipt.schema,'ldc.weak-two-hop.v1');
assert.equal(receipt.run,survey.run);
assert.equal(receipt.native_manifest_sha256,survey.native_manifest_sha256);
assert.equal(receipt.catalogue_sha256,survey.catalogue_sha256);
const loads = [0,1,1,1,1,1,2];

function strictProbability(stock) {
  const terms = materialTerms(kernel,'repair',stock,6);
  const mass = terms.filter(t=>t.collar !== null).reduce((n,t)=>n+t.amplitudeHalves**2,0)/4;
  assert.equal(mass,stock===0?1:0);
  return mass;
}
for (let stock=0;stock<7;stock++) {
  assert.equal(String(strictProbability(stock)),receipt.calibrated_probability_of_strict_collar_given_local_stock[stock]);
}
const seen = new Set();
let paths=0;
for (const specimen of receipt.sources) {
  const owners = specimen.stations.map(s=>BigInt(s.station));
  const [a,b,c,d,e,f]=owners;
  assert.equal(new Set(owners).size,6);
  for (const key of owners) {assert.ok(!seen.has(key)); seen.add(key);}
  const archive = specimen.original_birth_and_booking;
  assert.deepEqual(specimen.stations.slice(0,3).map(s=>s.row),[archive.source_row,archive.partner_row,archive.receiver_row]);
  const gates=[specimen.archived_booked_gate,specimen.commissioned_second_gate,
    specimen.commissioned_first_probe,specimen.commissioned_second_probe];
  assert.deepEqual(gates.map(g=>[g.first_row,g.second_row]),[[0,2],[2,3],[2,4],[3,5]].map(pair=>pair.map(i=>specimen.stations[i].row)));
  assert.ok(gates.every(g=>[g.first_slot,g.second_slot].every(n=>n>=0&&n<3) &&
      [g.first_port,g.second_port].every(n=>n>=0&&n<12)));
  const birthInput=specimen.stations.slice(0,2).map(s=>s.initial_load===2?6:0);
  const branches=materialTerms(kernel,'repair',...birthInput);
  const eligible=branches.map((term,branch)=>({term,branch})).filter(t=>t.term.changeThirds===archive.first_primary_flux_thirds);
  assert.equal(eligible.reduce((n,x)=>n+x.term.amplitudeHalves**2,0),2);
  for (const {branch} of eligible) {
    for (const [arm,ops] of Object.entries(receipt.arms)) {
      const chart=new ElectricField([[a,b],[a,c],[c,d],[c,e],[d,f]]);
      const stocks=new Map(owners.map((id,i)=>[id,i<2 ? birthInput[i] : i<4 ? 0 : 6]));
      chart.compare(kernel,'repair',stocks,a,b,branch);
      const stock=stocks.get(a);
      const held=stocks.get(b);
      assert.equal(kernel.electric_charge_thirds(stock),archive.first_settled_charge_thirds);
      assert.equal(kernel.electric_charge_thirds(held),archive.second_settled_charge_thirds);
      const actual=receipt.panels[specimen.original_electric_stock][arm];
      const first=chart.compare(kernel,ops[0],stocks,a,c,0);
      if (ops[0]==='exchange') assert.deepEqual([Number(first.outward.n),Number(first.peer.n)],
        [archive.booked_outward_thirds,archive.receiver_outward_thirds]);
      chart.compare(kernel,ops[1],stocks,c,d,0);
      assert.deepEqual([a,c,d].map(id=>loads[stocks.get(id)]),actual.final_loads);
      assert.deepEqual([a,c,d].map(id=>kernel.electric_charge_thirds(stocks.get(id))),actual.final_charges_thirds);
      assert.deepEqual([Number(chart.read(a,c).n),Number(chart.read(c,d).n)],actual.forward_outward_thirds);
      assert.deepEqual([Number(chart.read(c,a).n),Number(chart.read(d,c).n)],actual.reciprocal_outward_thirds);
      for (const [index,home,aux] of [[0,c,e],[1,d,f]]) {
        assert.equal(String(strictProbability(stocks.get(home))),actual.strict_probe_probability[index]);
        // Perform each pointer comparison on its separate addressed replica.
        const bank=new Map(stocks);
        for (const [i,t] of materialTerms(kernel,'repair',stocks.get(home),6).entries()) {
          const meter=new ElectricField([[home,aux]]);
          const r=meter.compare(kernel,'repair',new Map(bank),home,aux,i);
          assert.deepEqual(r.term,t);
        }
      }
      chart.compare(kernel,ops[1],stocks,c,d,0);
      const returned=chart.compare(kernel,ops[0],stocks,a,c,0);
      assert.deepEqual([stocks.get(a),stocks.get(b),stocks.get(c),stocks.get(d)],[stock,held,0,0]);
      assert.deepEqual([Number(chart.read(a,c).n),Number(chart.read(c,d).n)],actual.returned_outward_thirds);
      assert.deepEqual([a,c,d].map(id=>loads[stocks.get(id)]),actual.returned_loads);
      if (ops[0]==='exchange') assert.deepEqual([Number(returned.outward.n),Number(returned.peer.n)],
        [archive.booked_returned_thirds,archive.receiver_returned_thirds]);
      paths++;
    }
  }
}
assert.equal(seen.size,6*receipt.disjoint_source_count);
console.log(`Verified ${receipt.disjoint_source_count} disjoint six-owner charts and ${paths} addressed route/coin/arm replays with the collider WASM.`);
