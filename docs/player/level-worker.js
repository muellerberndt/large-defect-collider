import {attachExtended,decodeInputs,runExperiment,checkReplay,experiments} from '../kernel/level-indexed/experiments.js';
self.onmessage=async ({data:{id,arm,seed,replay}})=>{
  try {
    const r=await fetch(new URL('../kernel/level-indexed/inputs.json',import.meta.url));
    if(!r.ok) throw Error('Opening data unavailable');
    const data=decodeInputs(new Uint8Array(await r.arrayBuffer()));
    if(arm==='wide'){
      const w=await fetch(new URL('../kernel/level-indexed/extended.json',import.meta.url));
      if(!w.ok) throw Error('Extended opening unavailable');
      attachExtended(data,new Uint8Array(await w.arrayBuffer()));
    }
    const result=runExperiment(data,id,arm,seed);
    if(replay) checkReplay(replay,result);
    self.postMessage({result,opening:data.openings[arm==='wide'?'wide':experiments[id].key]});
  } catch(error){ self.postMessage({error:error.message}); }
};
