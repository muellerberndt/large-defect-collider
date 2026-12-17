// The registry is curated. Measurements have no route to create a particle entry.
import {job,pin} from './v5-world-model.js';
export const tests=['detectability','identity','persistence','localization','propagation','independence','species'];
const text=v=>typeof v==='string'&&v.trim().length>0;
export function checkRegistry(r){
  if(r.schemaVersion!==1||r.law!=='reciprocal_seam_v5'||r.campaign!==job||r.manifest!==pin||
     !Array.isArray(r.particles)||tests.some(k=>!text(r.admission?.[k])))throw Error('Unknown particle catalogue');
  const seen=new Set();
  for(const p of r.particles){
    if(!/^P(?!0+$)\d{3,}$/.test(p.id)||seen.has(p.id)||p.status!=='established'||
       ![p.name,p.preparation,p.clock,p.domain,p.discriminator,p.uncertainty].every(text)||
       !Array.isArray(p.observers)||new Set(p.observers).size<2||!p.observers.every(text)||
       !r.levels.includes(p.level)||!Array.isArray(p.tags)||!p.tags.every(text)||
       tests.some(k=>!text(p.evidence?.[k]?.reading)||!text(p.evidence[k].source)||!text(p.evidence[k].control)))
      throw Error('Incomplete or duplicate particle identity');
    seen.add(p.id);
  }
  return r;
}
export function searchRegistry(registry,query=''){
  const terms=query.toLowerCase().trim().split(/\s+/);
  return checkRegistry(registry).particles.filter(p=>{
    const record=[p.id,p.name,p.level,...p.tags,...p.observers,p.domain,p.preparation,p.clock,p.discriminator].join(' ').toLowerCase();
    return terms.every(q=>record.includes(q));
  });
}
