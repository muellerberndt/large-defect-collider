import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {readPanels} from '../docs/LSS/v5-field-charge.js';
const load=name=>JSON.parse(readFileSync(new URL('../docs/LSS/data/reciprocal_seam_v5/world/charge/'+name+'.json',import.meta.url)));
const opening=load('opening'),later=load('later'),study=load('world');
const panels=readPanels(opening,later,study),forecast=load('prediction').rows;
assert.equal(panels.filter(p=>!p.early).length,study.blank);
for(const [j,p] of panels.entries())assert.equal(p.early?.q,forecast[j].slopes?.[0]);
for(const r of study.responses){
  const rows=panels.filter(p=>p.early?.q===r.thirds).flatMap(p=>p.held);
  assert.equal(rows.length,r.panels);
  assert.equal(Math.max(...rows.map(p=>p.error)),r.maxError);
  assert.equal(rows.flatMap(p=>p.diffs).length,r.comparisons);
  assert.equal(rows.filter(p=>p.diffs.some(({x,y})=>Math.abs(y-(-p.q||1)*x)>2*(6+Math.abs(p.q||1))*p.bound/(2*(6+Math.abs(p.q))))).length,r.wrongChargeRejected);
}
const broken=structuredClone(later);
broken.rows[0][0].imbalance[2][0]+=opening.N;
assert.throws(()=>readPanels(opening,broken,study));
console.log('v5 · independent Level 202 field interval inversion agrees, damaged meter rejected');
