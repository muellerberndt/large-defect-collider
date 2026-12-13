// Settles a complete sphere of the v4 campaign off the page's thread and returns the settlement, observer 0's
// journal, the two digests and the number of new reports per version and home load.
import {settleSphere,observerJournal,sphereDigests,journalCounts} from './v4-spheres.js';

self.onmessage=async({data:{level,seed}})=>{
  try{
    const sphere=settleSphere(level,seed),journal=observerJournal(sphere),digests=await sphereDigests(sphere,journal);
    const counts=journalCounts(sphere,journal);
    const result={level,seed,owners:sphere.owners,strict:sphere.strict,quiet:sphere.quiet,abstained:sphere.abstained,maxDepth:sphere.maxDepth,
      peers:sphere.peers,back:sphere.back,home:sphere.home,load:sphere.load,words:sphere.words,ranks:sphere.ranks,offered:sphere.offered,
      journal:{words:journal.words,origins:journal.origins,last:journal.last},digests,counts};
    self.postMessage(result,[sphere.peers.buffer,sphere.back.buffer,sphere.home.buffer,sphere.load.buffer,sphere.words.buffer,
      sphere.ranks.buffer,sphere.offered.buffer,journal.words.buffer,counts.buffer]);
  }catch(error){self.postMessage({error:error.message});}
};
