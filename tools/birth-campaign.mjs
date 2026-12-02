#!/usr/bin/env node
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import {birthMenu, compactTrial} from '../docs/LSS/compact-exchange.js';

const root = new URL('../docs/LSS/', import.meta.url);
const read = p => readFile(new URL(p, root));
const sha = b => createHash('sha256').update(b).digest();
const argv = process.argv.slice(2);
const [geometry, kernel, source] = await Promise.all(['data/compact-cells.json','engine/material-wave.wasm','data/encounter-swap-sources.json'].map(read));
const packet = JSON.parse(geometry), menu = birthMenu(packet);
const api = (await WebAssembly.instantiate(kernel)).instance.exports;
const execute = (cfg, detail = false) => compactTrial(cfg, packet.cases.find(c => c.id === cfg.fixture), packet, api, detail);
if (argv[0] === '--trial') {
 const cfg = menu.find(c => c.id === argv[1]);
 assert(cfg, 'Unknown catalogue-birth preparation');
 const result = execute(cfg, argv.includes('--detail'));
 console.log(JSON.stringify({cfg, reading: result.reading, ...(argv.includes('--detail') ? {frames: result.frames} : {})}));
} else {
 assert(['--run','--verify'].includes(argv[0]), 'Supply --run, --verify, or --trial ID [--detail]');
 const marks = [], examples = [], matched = new Map();
 const report = {schema:1, completed:menu.length, by_board:{l13:0,l202:0}, matched_sharp_histograms:0, exchange_intervals_cover:0,
  open_singlet_local_heralds:0, open_singlet_local_shots:0, compact_reentries:0, compact_surveys:0,
  native_absolute_mass:null, unit:'One antisymmetric material-exchange gap. Every other material port starts weak-upper.',
  inputs_sha256:[geometry,kernel,source].map(b => sha(b).toString('hex')), examples};
 for (const cfg of menu) {
  const {reading:r, idealEnergy, idealCompact, idealPartner}=execute(cfg);
  const local=cfg.prep==='birth-singlet'?1:cfg.prep==='birth-marked'?.5:0;
  const internalReduction=cfg.pattern==='half-seam'?.125:cfg.pattern==='cut-seam'?.25:0;
  const ideal=2.5-internalReduction+(cfg.pattern==='external-cut'?0:local);
  assert(Math.abs(idealEnergy-ideal)<1e-9,cfg.id);
  if(['open','external-cut'].includes(cfg.pattern))assert(Math.abs(idealCompact)+Math.abs(idealPartner)<1e-12,cfg.id);
  if(local!==.5)assert.equal(r.forming_singlet_clicks,local*r.shots);
  const signature=[cfg.fixture,cfg.radius,cfg.pattern,cfg.t].join('/');
  const initial=JSON.stringify(r.initial_both_mouth_hits);
  if(matched.has(signature))assert.equal(initial,matched.get(signature));
  else matched.set(signature,initial);
  report.by_board[cfg.board]++;
  report.exchange_intervals_cover+=Number(r.energy_interval[0]<=ideal&&ideal<=r.energy_interval[1]);
  if(['open','external-cut'].includes(cfg.pattern)){report.compact_reentries+=r.center_compact_clicks+r.partner_compact_clicks;report.compact_surveys+=2*r.shots;}
  if(cfg.pattern==='open'&&local===1){report.open_singlet_local_heralds+=r.forming_singlet_clicks;report.open_singlet_local_shots+=r.shots;}
  if(cfg.fixture===4293383343&&cfg.radius===5&&[4,60].includes(cfg.t))examples.push({id:cfg.id,expected:ideal,reading:r});
  marks.push(sha(JSON.stringify(r)));
 }
 report.matched_sharp_histograms=matched.size;
 const receipts=Buffer.concat(marks);
 report.receipt_sha256=sha(receipts).toString('hex');
 for(const [file,data] of [['birth-campaign.json',Buffer.from(JSON.stringify(report,null,2)+'\n')],['birth-receipts.bin',receipts]]){
  if(argv[0]==='--run')await writeFile(new URL('data/'+file,root),data);
  else assert((await read('data/'+file)).equals(data),'Different acquisition in '+file);
 }
 const {examples:skipped,...totals}=report;
 console.log(JSON.stringify(totals));
}
