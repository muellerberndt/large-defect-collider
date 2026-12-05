import {dataDirectory} from './asset-directory.js';
import {loadKernel} from './electric-kernel.js';
import {loadCamera} from './player-camera.js';
import {runWorkMeter} from './work-meter.js';

const form = document.getElementById('work-meter-form');
const status = document.getElementById('work-meter-status');
const result = document.getElementById('work-meter-result');
const rows = document.getElementById('work-meter-rows');
const button = form.querySelector('button');
const base = dataDirectory(new URLSearchParams(location.search).get('dataBase'));
let camera;
let receipt;

form.addEventListener('submit', async event => {
  event.preventDefault();
  const input = new FormData(form);
  const settings = {};
  for (const key of ['donorExcess','bankExcess','controllerWork','initialRung','circulation'])
    settings[key] = Number(input.get(key));
  settings.connected = input.get('connected') === 'yes';
  button.disabled = true;
  result.hidden = true;
  status.textContent = 'Checking the archived gateways and running the meter…';
  try {
    camera ??= loadCamera('face',{base}).catch(error => { camera = undefined; throw error; });
    const [kernel,decoded] = await Promise.all([loadKernel(),camera]);
    receipt = runWorkMeter(kernel,decoded,settings);
    rows.replaceChildren(...receipt.readings.map(record => {
      const row = document.createElement('tr');
      const heading = document.createElement('th');
      heading.scope = 'row';
      heading.textContent = record.stage;
      row.append(heading);
      for (const value of [
        record.holder+' / '+record.port, record.modeledDonorEnergy+' / '+record.modeledBankEnergy,
        record.donorOutwardThirds+' / '+record.bankOutwardThirds, record.fieldEnergy,
        record.weightEnergy, record.workReceiverEnergy, record.controllerWorkIn, record.balanceResidual,
      ]) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      }
      return row;
    }));
    status.textContent = receipt.readings.at(-1).status;
    result.hidden = false;
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

document.getElementById('work-meter-download').addEventListener('click', () => {
  const source = URL.createObjectURL(new Blob([JSON.stringify(receipt,null,2)+'\n'],{type:'application/json'}));
  const link = document.createElement('a');
  link.href = source;
  link.download = 'ldc-work-meter.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(source),1000);
});

button.disabled = false;
