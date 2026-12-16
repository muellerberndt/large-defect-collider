// The v5 protected home journal uses enrollment and initial loads only. This
// projection compares versions, excluding the separate seal and material visits.
import {homeLoad,enrolledBall} from './native-preparation.js';
import {causalSet,firstReceipts,agreement,orderRecord} from './causal-set.js';
import {law,ring,siteSeed} from './v5-contacts.js';

export function histories({level,seed,keys,tips,rule='credited'}) {
  if(![1,2,3,4,202].includes(level) || !Number.isSafeInteger(seed) || seed<0 ||
    (level===202 && seed!==siteSeed)) throw Error('Select a valid preparation.');
  if(keys.length!==2 || new Set(keys).size!==2 || keys.some(k=>!Number.isSafeInteger(k)||k<0||
    (level===202?ring(k)>13952:k>=20*4**level))) throw Error('Choose two distinct owners inside the reporting cut.');
  if(tips.length!==2 || tips.some(t=>!Number.isInteger(t)||t<0||t>16)) throw Error('Choose a local version from 0 to 16.');
  const source={law:law.id,level,seed,mode:'Reconstructed home journals · initial loads and mutual enrollment only'};
  const cuts=keys.map((observer,i)=>enrolledBall({level,seed,observer,radius:tips[i]}));
  const sets=cuts.map((c,i)=>causalSet(c.wiring,c.observer,{tip:tips[i],rule}));
  const {shared,onlyFirst,onlySecond,sharedLinks,sameSources}=agreement(...sets);
  const journals=sets.map((s,i)=>{
    const info=firstReceipts(s.wiring,keys[i],s.tip);
    if (!info.complete) throw Error('Requested receipts outside the angular cut.');
    const records=info.receipts.map(({offset,version,slot})=>({origin:offset,version,
      slot:version===0?null:slot,load:homeLoad(seed,offset)}));
    const members=Array.from({length:s.size},(_,j)=>j);
    return {records,order:orderRecord(s,members,{scope:'past',addressBase:cuts[i].addressBase,source})};
  });
  const second=new Map(journals[1].records.map(x=>[x.origin,x]));
  const common=[];
  for(const row of journals[0].records) {
    const other=second.get(row.origin);
    if(other) common.push({origin:row.origin,loads:[row.load,other.load],versions:[row.version,other.version],
      slots:[row.slot,other.slot]});
  }
  return {source,keys,tips,rule,shared,onlyFirst,onlySecond,sharedLinks,sameSources,common,journals};
}
