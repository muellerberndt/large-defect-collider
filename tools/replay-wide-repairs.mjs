// Run the same registered Wasm repair history as the player, offline.
import {readFile} from 'node:fs/promises';
import {loadScreenScene} from '../docs/LSS/player-screen-data.js';

const base=new URL('../docs/LSS/data/',import.meta.url);
globalThis.fetch=async url=>new Response(await readFile(new URL(url)));
for(const level of [13,202]){
  const scene=await loadScreenScene({board:'L'+level,id:'level-'+level+'-wide-repairs'},{base});
  const result=scene.repairSurvey;
  console.log(JSON.stringify({level,cells:scene.contextTarget,checkedFinalLoads:result.interior,
    strict:result.strict,quiet:result.quiet,trackedFormations:result.tracks.length,
    laterEndpointComparisons:result.tracks.reduce((sum,t)=>sum+t.contacts.length,0),lastServiceRank:scene.frames.at(-1).rank,
    observer0:result.centralGateways.filter(g=>g.rank!=null).map(g=>({rank:g.rank,words:g.receipts}))}));
}
