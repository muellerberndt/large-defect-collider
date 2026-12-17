// Target names and conventional electric charges in thirds. No earlier-law candidates or scores.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {readPanels} from '../docs/LSS/v5-field-charge.js';
import {job,pin} from '../docs/LSS/v5-world-model.js';
const load=file=>JSON.parse(readFileSync(new URL('../docs/LSS/data/reciprocal_seam_v5/world/charge/'+file+'.json',import.meta.url)));
const panels=readPanels(load('opening'),load('later'),load('world'));
const classes=new Map();
for(const p of panels)if(p.early)classes.set(p.early.q,(classes.get(p.early.q)??0)+1);
const archive=JSON.parse(readFileSync(new URL('../docs/LSS/data/reciprocal_seam_v5/world/fields/results.json',import.meta.url)));
assert.equal(archive.manifest,pin);
const list=[];
function target(family,id,name,symbol,thirds,test){
  const response=archive.response.find(a=>a.thirds===thirds);
  const matches=classes.has(thirds)&&!!response?.confirmed;
  list.push({id,name,symbol,family,chargeThirds:thirds,chargeCompatible:matches,
    archivedResponses:response?.confirmed??0,
    fieldPairs:matches?'catalogue.html?fields=persistent&charge='+thirds+'#field-pairs':null,
    oneNegative:thirds===-3?'catalogue.html?fields=single#field-pairs':null,
    individualRestEnergy:null,
    archiveFile:response?'../LSS/data/reciprocal_seam_v5/world/fields/'+response.csv:null,
    fieldSearch:response?'./?mode=world&view=fields&charge='+thirds:null,
    status:matches?'charge-compatible':'no-match-in-preparations',
    stability:'unmeasured',species:'unresolved',nextComparison:test,
    record:'particles-'+family+'.html#'+id});
}
const charged='Measure spin, a common-clock rest frequency and survival against replacement.';
const neutral='Compare flavour-sensitive reactions, helicity and propagation across preparations.';
const quark='Resolve colour-sensitive response and flavour in a composite with independently measured charge.';
for(const [id,name,sym,anti,opposite,nu] of [
  ['electron','Electron','e','positron','Positron','ₑ'],['muon','Muon','μ','antimuon','Antimuon','μ'],['tau','Tau','τ','antitau','Antitau','τ']]){
  target('leptons',id,name,sym+'⁻',-3,charged);
  target('leptons',anti,opposite,sym+'⁺',3,charged);
  target('leptons',id+'-neutrino',name+' neutrino','ν'+nu,0,neutral);
  target('leptons',id+'-antineutrino',name+' antineutrino','ν̅'+nu,0,neutral);
}
for(const [name,sym,q] of [['Up','u',2],['Down','d',-1],['Charm','c',2],['Strange','s',-1],['Top','t',2],['Bottom','b',-1]]){
  target('quarks',name.toLowerCase(),name+' quark',sym,q,quark);
  target('quarks','anti-'+name.toLowerCase(),name+' antiquark',sym+'̅',-q,quark);
}
for(const [id,name,sym,q,test] of [
  ['photon','Photon','γ',0,'Test transverse polarization and gapless propagation with an independent light range.'],
  ['gluon','Gluon','g',0,'Test colour response and a vector interaction in a composite.'],
  ['w-plus','W⁺ boson','W⁺',3,'Resolve a charged weak transition, spin and a resonance.'],
  ['w-minus','W⁻ boson','W⁻',-3,'Resolve a charged weak transition, spin and a resonance.'],
  ['z-boson','Z boson','Z',0,'Measure a neutral weak transition and a vector resonance.'],
  ['higgs','Higgs boson','H',0,'Test spin zero and coupling ratios in independent decay channels.']
]) target('bosons',id,name,sym,q,test);
for(const t of list)t.tiedWith=list.filter(s=>s!==t&&s.chargeThirds===t.chargeThirds).map(s=>s.id);
const result={title:'Standard Model candidates',law:'reciprocal_seam_v5',level:202,campaign:job,manifest:pin,
  updated:'2026-12-17',archive:'../LSS/data/reciprocal_seam_v5/world/fields/results.json',source:'../LSS/data/reciprocal_seam_v5/world/charge/world.json',
  targets:'https://pdg.lbl.gov/2026/tables/contents_tables.html',catalogue:'./holographic-particles.json',
  comparison:'One charge test in the supplied v5 polarity. A charge class must occur both among spatially isolated Level 202 archive responses and in the independent prepared Level 202 field comparison. There is no individual match between the two designs. A compatible target is a hypothesis. An unmatched charge leaves the target open outside these preparations.',
  sensitivity:'Each design alone yields the same three classes. Omitting the electric comparison leaves every target tied. No field test here resolves spin, lifetime or rest mass.',
  chargeClasses:[...classes].sort(([a],[b])=>a-b).map(([thirds,runs])=>({thirds,runs,targets:list.filter(t=>t.chargeThirds===thirds).map(t=>t.id)})),
  total:list.length,preselected:list.filter(t=>t.chargeCompatible).length,stableIdentifications:0,candidates:list};
assert.equal(new Set(list.map(t=>t.id)).size,30);
assert.deepEqual(result.chargeClasses.map(r=>[r.thirds,r.runs,r.targets.length]),[[-3,14,4],[0,14,10],[1,42,3]]);
const file=new URL('../docs/v5/standard-model-candidates.json',import.meta.url);
if(process.argv.includes('--write'))writeFileSync(file,JSON.stringify(result,null,2)+'\n');
else assert.deepEqual(JSON.parse(readFileSync(file)),result);
console.log('v5 · '+result.preselected+' of '+list.length+' targets compatible by charge alone, '+classes.size+' responses');
