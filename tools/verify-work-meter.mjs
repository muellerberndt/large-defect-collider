import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadCamera} from '../docs/LSS/player-camera.js';
import {runWorkMeter,workMeterSource} from '../docs/LSS/work-meter.js';

const base = new URL('../docs/LSS/data/',import.meta.url);
const camera = await loadCamera('face',{base,fetcher:async url => new Response(await readFile(url))});
const wasm = await readFile(new URL('../docs/LSS/engine/lss.wasm',import.meta.url));
const {instance:{exports:kernel}} = await WebAssembly.instantiate(wasm);
const run = settings => {
  const result = runWorkMeter(kernel,camera,settings);
  assert.equal(result.nativeDonorRemovalEnergy,null);
  return result.readings;
};
const startedAndReturned = records => {
  const observed = ({stage,status,currentThirds,...unchanged}) => unchanged;
  assert.deepEqual(observed(records[0]),observed(records.at(-1)));
  assert.ok(records.every(stage => stage.balanceResidual === 0));
};

const standard = run({});
assert.deepEqual(standard.map(r => r.weightRung),[2,4,2,4,2]);
assert.deepEqual(standard.map(r => r.workReceiverEnergy),[0,0,1,0,0]);
assert.deepEqual(standard.map(r => r.holder),[
  workMeterSource.donor,workMeterSource.bank,workMeterSource.bank,workMeterSource.bank,workMeterSource.donor,
]);
assert.deepEqual(standard.map(r => r.port),[10,2,2,2,10]);
assert.deepEqual(standard.map(r => r.currentThirds),[0,3,0,0,-3]);
assert.deepEqual(standard.map(r => r.fieldEnergy),Array(5).fill('37/36'));
startedAndReturned(standard);

// An independently computed field difference, a calibrated local contrast,
// and a common unknown energy offset have distinct effects on the meter.
for (const [circulation,work] of [[-3,1.5],[-1.5,1],[0,.5]]) {
  for (const coin of [0,1]) {
    const readings = run({circulation,coin,controllerWork:.5});
    assert.equal(readings[1].weightEnergy-readings[0].weightEnergy,work+.5);
    assert.equal(readings[1].controllerWorkIn,.5);
    startedAndReturned(readings);
  }
}
const visible = readings => readings.map(r => [
  r.holder,r.port,r.currentThirds,r.seamFluxThirds,r.weightRung,r.workReceiverEnergy,r.controllerWorkIn,
]);
assert.deepEqual(visible(run({donorExcess:30,bankExcess:29})),visible(standard));
assert.equal(run({donorExcess:2.5})[1].weightRung,5);

for (const config of [{connected:false},{initialRung:8},{initialRung:0,donorExcess:0}]) {
  const records = run(config);
  assert.deepEqual(records.map(r => r.stage),['Ready','Withheld']);
  startedAndReturned(records);
}
assert.throws(() => run({bankExcess:.25}),/half-unit/);
assert.throws(() => run({initialRung:9}),/Starting rung/);
assert.throws(() => runWorkMeter(kernel,{...camera,cameraSha256:'bad'}),/registered radius/);
console.log('Verified both heralded collar outcomes, field work, common-offset and local controls, finite capacity, separate storage, and exact return.');
