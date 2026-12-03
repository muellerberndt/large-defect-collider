// Each row reads the original selected fields at one immutable RER revision.
// Four source files are executable comparisons evaluated during export.
import {dataDirectory} from './asset-directory.js';
import {sha256} from './digest.js';
import {packetDigest,rowIndex} from './openwave-row-index.js';
import {runRow4Controls,runRow12Controls} from './row-04-12-controls.js';

const nonspecific = new Set([6,7,8,10,11,13,14,15,16,17,18,22,23,24,31]);
// These studies explicitly couple the material to the updated electric seam.
// The other original instruments measured material, clock or apparatus records.
const electricStudies = new Set([1,4,5,12,20,21,29]);
const byRow = new Map(rowIndex.map(study => [study.row,study]));
const cache = new Map();
const pending = new Map();

async function readPacket(url,signal) {
  const response = await fetch(url,{signal});
  if (!response.ok) throw Error('The OpenWave observer records could not be loaded.');
  const bytes = await response.arrayBuffer();
  const sum = Array.from(new Uint8Array(await sha256(bytes)),v => v.toString(16).padStart(2,'0')).join('');
  if (sum !== packetDigest) throw Error('The OpenWave observer records differ from the release digest.');
  const packet = JSON.parse(new TextDecoder().decode(bytes));
  if (packet.law !== 'Reciprocal Seam' || !/^[0-9a-f]{40}$/.test(packet.revision) ||
      Object.keys(packet.records).length !== byRow.size) throw Error('Unexpected observer record register.');
  cache.set(url.href,packet);
  return packet;
}

function loadPacket({base=dataDirectory(),signal}={}) {
  const url = new URL('openwave-evidence/records.json',base);
  if (cache.has(url.href)) return cache.get(url.href);
  if (signal) return readPacket(url,signal);
  if (!pending.has(url.href)) {
    pending.set(url.href,readPacket(url).finally(() => pending.delete(url.href)));
  }
  return pending.get(url.href);
}

function display(value) {
  if (value === null) return 'Unmeasured';
  if (value === true || value === false) return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.map(item => Array.isArray(item) ? '['+item.map(display).join(', ')+']' : display(item)).join(' · ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export async function runOpenWaveStudy(row,kernel,options={}) {
  const meta = byRow.get(row);
  if (!meta) throw Error('Unknown OpenWave record.');
  const packet = await loadPacket(options), record = packet.records[row];
  if (meta.receiptURL !== record.sourceURL) {
    throw Error('The source identity differs from the registered experiment.');
  }
  const execution = record.source.endsWith('.py');
  let acquisition = 'Archived material or apparatus comparison on its original preparation. Its transfer to the coupled electric law is unverified here.';
  if (electricStudies.has(row)) {
    acquisition = [4,12].includes(row)
      ? 'Electric-seam comparison with a live kernel control in this player.'
      : 'Electric-seam comparison on the source chart and preparation specified in the linked record.';
  }
  const stages = [
    {title:'Identify the observer comparison',description:meta.scope,
      rows:[['Candidate law',packet.law],['Preparation',meta.domain],['Acquisition',acquisition],
            ['Source record',record.source.split('/').at(-1)],
            ['Source SHA-256',record.sha256]]},
    {title:meta.title,description:execution
      ? 'These results were obtained by running the named executable comparison at the linked revision.'
      : 'These are selected fields of the linked research record. The player verifies the release digest before displaying them.',
      rows:record.readings.map(({label,value}) => [label,display(value)])}
  ];
  if (row === 4) stages.push(...runRow4Controls(kernel,record));
  if (row === 12) stages.push(...runRow12Controls(kernel,record));
  return stages;
}

export const openWaveStudies = rowIndex.map(study => ({
  id:'row-'+study.row,
  label:'Row '+study.row+' · '+study.title,
  title:study.title,
  board:'',
  evidence:true,
  category:nonspecific.has(study.row) ? 'OpenWave prerequisite comparison' : 'OpenWave observer comparison',
  scope:study.scope,
  summary:study.domain+'. '+study.scope,
  receiptURL:study.receiptURL,
  load:async() => (kernel,options) => runOpenWaveStudy(study.row,kernel,options)
}));
