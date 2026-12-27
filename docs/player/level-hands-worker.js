import {decodeHands} from '../kernel/level-indexed/hands.js';
import {handStudy} from '../kernel/level-indexed/locate.js';
let openings;
self.onmessage=async ({data:{level,arm,serial}})=>{
  try{
    if(!openings) {
      const response=await fetch(new URL('../kernel/level-indexed/hands.json',import.meta.url));
      if(!response.ok) throw Error('Local opening unavailable.');
      openings=decodeHands(await response.arrayBuffer());
    }
    self.postMessage({serial,study:handStudy(openings,level,arm)});
  }catch(e){self.postMessage({serial,error:e.message});}
};
