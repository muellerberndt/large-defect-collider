#!/usr/bin/env node
import {readFile} from 'node:fs/promises';
import {readOptions} from './options.mjs';
import {loadCamera} from '../docs/LSS/player-camera.js';
import {runWorkMeter,workMeterDefaults} from '../docs/LSS/work-meter.js';

const flags = {
  'donor-excess':'donorExcess', 'bank-excess':'bankExcess', 'controller-work':'controllerWork',
  'initial-rung':'initialRung', circulation:'circulation', coin:'coin',
};
try {
  const {values} = readOptions({options:{
    ...Object.fromEntries(Object.keys(flags).map(flag => [flag,{type:'string'}])),
    disconnected:{type:'boolean'},help:{type:'boolean'},
  }});
  if (values.help) {
    console.log(`Usage: node tools/work-meter.mjs [--donor-excess N] [--bank-excess N]
       [--controller-work N] [--initial-rung N] [--circulation -3|-1.5|0]
       [--coin 0|1] [--disconnected]

Issue a work-meter receipt from the registered Level 202 face camera.
Addition energies and controller work are supplied in half-unit increments.
Starting rung ranges from 0 to 8. The default preparation balances field energy.`);
  } else {
    const config = {...workMeterDefaults,connected:!values.disconnected};
    for (const [flag,key] of Object.entries(flags)) {
      if (values[flag] === undefined) continue;
      if (!values[flag].trim()) throw new Error('Enter a number for --'+flag);
      config[key] = Number(values[flag]);
    }
    const cameraBase = new URL('../docs/LSS/data/',import.meta.url);
    // Use the same registered camera digest check as the browser.
    const camera = await loadCamera('face',{base:cameraBase,fetcher:async url => new Response(await readFile(url))});
    const wasm = await readFile(new URL('../docs/LSS/engine/lss.wasm',import.meta.url));
    const kernel = (await WebAssembly.instantiate(wasm)).instance.exports;
    console.log(JSON.stringify(runWorkMeter(kernel,camera,config),null,2));
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
