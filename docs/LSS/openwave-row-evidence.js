// Every replay declares a measured electric comparison, a supporting reader, or an open measurement.
import {dataDirectory} from './asset-directory.js';
import {sha256} from './digest.js';
import {packetDigest,rowIndex} from './openwave-row-index.js';
import {runRow4Controls,runRow12Controls} from './row-04-12-controls.js';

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
  if (packet.law !== 'Reciprocal Seam' || packet.release!=='20261203-electric-seams-v1' || !/^[0-9a-f]{40}$/.test(packet.revision) ||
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
  if(record.standing!==meta.standing || !['Electric-seam measurement','Supporting comparison','Open measurement'].includes(record.standing))
    throw Error('The acquisition standing differs from the registered source.');
  if(record.standing==='Open measurement' && record.readings.length)throw Error('An open measurement unexpectedly contains observations.');
  const stages=[
    {title:'Identify the observer comparison',description:meta.scope,
      rows:[['Candidate law',packet.law],['Electric release',packet.release],['Preparation',meta.domain],['Acquisition',record.standing],['Source record',record.source.split('/').at(-1)],['Source SHA-256',record.sha256]]},
    record.standing==='Open measurement'
      ? {title:'Measurement needed',description:meta.scope,rows:[['Observed row-specific outcome','Unmeasured on the registered electric preparation']]}
      : {title:meta.title,description:record.standing==='Supporting comparison'
           ? 'These current-law readings test a prerequisite on the named preparation. The remaining species or physical measurement is stated in the first stage.'
           : 'These readings come from the registered electric preparation. The source fields and digest identify the comparison.',
         rows:record.readings.map(({label,value})=>[label,display(value)])}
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
  category:study.standing==='Open measurement'?'OpenWave measurement needed':study.standing==='Supporting comparison'?'OpenWave prerequisite comparison':'OpenWave observer comparison',
  scope:study.scope,
  summary:study.domain+'. '+study.scope,
  receiptURL:study.receiptURL,
  load:async() => (kernel,options) => runOpenWaveStudy(study.row,kernel,options)
}));
