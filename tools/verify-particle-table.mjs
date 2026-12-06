// The particle table of the page against the ranking data it summarises, and the ranking data against itself.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const docs=new URL('../docs/',import.meta.url),run='level202-r7904';
const bytes=readFileSync(new URL('LSS/data/excitations/'+run+'-lead-ranking.json',docs)),ranking=JSON.parse(bytes);
const roster=JSON.parse(readFileSync(new URL('data/top-candidates.json',docs))),page=readFileSync(new URL('standard-model.html',docs),'utf8');
assert.deepEqual([ranking.schema,ranking.run,ranking.release,roster.default_run],['ldc.particle-lead-ranking.v1',run,roster.release,run]);
// The roster pins the ranking by digest, and the page reads the ranking through that pin.
assert.equal(roster.runs[run].lead_ranking_sha256,createHash('sha256').update(bytes).digest('hex'));

for(const [file,digest] of Object.entries(ranking.input_sha256)){
  const input=readFileSync(new URL('LSS/data/excitations/'+file,docs));
  assert.equal(createHash('sha256').update(input).digest('hex'),digest,file);
}
const leads=ranking.leads,questions=Object.keys(ranking.questions),designs=Object.keys(ranking.designs);
// A score counts the questions credited to a lead, each on a registered design. A rank counts the distinct higher scores.
const rankOf=(scores,id)=>1+new Set(Object.values(scores).filter(s=>s>scores[id])).size;
const scores=Object.fromEntries(Object.entries(leads).map(([id,lead])=>[id,lead.score]));
// Independently match questions to designs, allowing a displaced question
// to use another eligible design when one comparison is withdrawn.
function coverage(measured,omitted){
  const assigned=new Map();
  function match(question,seen){
    for(const {design} of measured[question]??[]){
      assert.ok(designs.includes(design));
      if(design===omitted||seen.has(design))continue;
      seen.add(design);
      if(!assigned.has(design)||match(assigned.get(design),seen)){
        assigned.set(design,question);
        return true;
      }
    }
    return false;
  }
  for(const question of questions)match(question,new Set());
  return assigned.size;
}
const replacement={source:[{design:'primary'},{design:'rim'}],control:[{design:'field'}]};
assert.equal(coverage(replacement,'primary'),2);
assert.equal(coverage({source:[{design:'rim'}],control:[{design:'rim'}]}),1);
for(const [id,lead] of Object.entries(leads)){
  const credited=Object.keys(lead.credited);
  assert.ok(credited.every(q=>questions.includes(q)),id);
  assert.equal(lead.score,credited.length,id+' score');
  assert.equal(lead.rank,rankOf(scores,id),id+' rank');
  assert.equal(lead.score,coverage(lead.measured),id+' maximum matching');
  assert.equal(new Set(Object.values(lead.credited).map(p=>p.design)).size,lead.score,id+' reused a design');
  for(const [question,proof] of Object.entries(lead.credited)){
    assert.ok(lead.measured[question].some(candidate=>Object.keys(proof).every(k=>candidate[k]===proof[k])),id+' '+question+' lacks that measurement');
  }
  // With one design removed, the score and the rank stay inside the stated ranges.
  const without=designs.map(design=>ranking.leave_one_design_out[design][id]);
  assert.deepEqual(lead.score_range,[Math.min(...without.map(w=>w.score)),Math.max(...without.map(w=>w.score))],id+' score range');
  assert.deepEqual(lead.rank_range,[Math.min(...without.map(w=>w.rank)),Math.max(...without.map(w=>w.rank))],id+' rank range');
  assert.ok(lead.alternative.length>10&&lead.score<=5);
}
for(const design of designs){
  const reduced=Object.fromEntries(Object.entries(ranking.leave_one_design_out[design]).map(([id,w])=>[id,w.score]));
  assert.deepEqual(Object.keys(reduced).sort(),Object.keys(leads).sort());
  for(const [id,w] of Object.entries(ranking.leave_one_design_out[design])){
    assert.equal(w.rank,rankOf(reduced,id),design+' '+id);
    assert.equal(w.score,coverage(leads[id].measured,design),design+' '+id+' score');
  }
}

// The rows of the page: one per lead, with the score of the ranking, listed from the highest score down.
const rows=[...page.matchAll(/<tr id="([a-z0-9-]+)"><th scope="row">.*?<\/th><td>.*?<\/td><td>([^<]*)<\/td><\/tr>/g)].map(m=>[m[1],m[2]]);
const scored=rows.filter(([,score])=>score!=='Unscored');
assert.deepEqual(scored.map(([id])=>id).sort(),Object.keys(leads).sort());
for(const [id,score] of scored)assert.equal(score,leads[id].score+'/5',id+' on the page');
assert.deepEqual(scored.map(([,score])=>Number(score[0])),scored.map(([,score])=>Number(score[0])).sort((a,b)=>b-a));
assert.deepEqual(rows.filter(([,score])=>score==='Unscored').map(([id])=>id),['baryon-candidates']);
assert.match(page,/The points order the next measurements and estimate no probability\./);
// The roster quotes a lead score in two study notes. Each equals the ranking.
for(const [,text,score] of JSON.stringify(roster).matchAll(/(Neutral weak-branch|Negative charged-lepton) lead (\d)\/5/g))
  assert.equal(Number(score),leads[text.startsWith('Neutral')?'neutrinos':'charged-leptons'].score,text);
console.log('Verified the particle table: '+scored.length+' scored rows equal the ranking, whose scores, ranks and leave-one-out ranges recompute.');
