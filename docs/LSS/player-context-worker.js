import {readScreenContext} from './player-context.js';
self.onmessage=async({data:{scene,options}})=>{
  try { self.postMessage({context:await readScreenContext(scene,options)}); }
  catch(error) { self.postMessage({error:error.message}); }
};
