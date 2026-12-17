// Paired-charge replay. Use the first home's two early rates, never its partner's.
import {job,pin,position} from './v5-world-model.js';

export const pairedId='paired-charge';
export const samples=2**48, lastVisit=257;
const epsilon=Math.sqrt(Math.log(2*1760/.001)/(2*samples))+1e-10;

export function pairedRecords(bank){
  if(bank.campaign!==job||bank.level!==202||bank.law!=='reciprocal_seam_v5'||bank.manifest!==pin||
     bank.confirmation.earlyN!==samples||bank.confirmation.stops.join()!=='103,257'||bank.records.length!==352)
    throw Error('Unrecognized paired-charge bank');
  for(const r of bank.records){
    if(r.charges[0]===r.charges[1]||r.early.length<2||r.late[0].length!==3||
       ![...r.early.slice(0,2),...r.late[0]].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=samples))
      throw Error('Invalid charge comparison');
    for(const i of [0,1]){
      const j=r.terminalLoads[i].indexOf(1),k=r.adjacent[1-i].indexOf(r.homes[i]);
      if(j<0||r.adjacent[i][j]!==r.homes[1-i]||r.fields[i][j]!==0||
         r.priority[i][j]!==r.priority[1-i][k]||!r.priority[i][j]||r.times[i].length!==7||
         r.priority[i].some((t,s)=>t?r.terminalLoads[i][s]!== (s===j?1:2):r.terminalLoads[i][s]!==null))
        throw Error('Unverified terminal pair');
    }
  }
  return bank.records;
}

export function pairedPoints(record,sky,who,chart){
  const offset=position(sky.anchors[who],sky.anchors[0],chart);
  return record.homes.map((home,i)=>({
    i,home,charge:record.charges[i],opening:record.times[i][who],
    xyz:record.coords[i][chart].map((x,j)=>x-offset[j])
  }));
}

export function pairedForecast(record){
  const counts=[...record.early.slice(0,2),...record.late[0]];
  const [p,y,...held]=counts.map(n=>n/samples);
  // The integer-visit response uses only cos(omega). No absolute frequency is inferred.
  const c=y/(2*p)-1,omega=Math.acos(c),amplitude=2*p/(1-c);
  const lo=(y-epsilon)/(2*(p+epsilon))-1, hi=(y+epsilon)/(2*(p-epsilon))-1;
  if(!(p>epsilon&&lo>-.008&&hi<.008&&amplitude>0&&amplitude<=1))
    throw Error('Paired calibration outside the verified range');
  const da=Math.max(amplitude-2*(p-epsilon)/(1-lo),2*(p+epsilon)/(1-hi)-amplitude);
  const dw=Math.max(omega-Math.acos(hi),Math.acos(lo)-omega);
  const free=Array.from({length:lastVisit+1},(_,n)=>amplitude*Math.sin(n*omega/2)**2);
  const copied=free.map((_,n)=>n?p+(1-2*p)*free[n-1]:0);
  const checks=[103,257,257].map((visit,i)=>{
    const interrupted=i===2;
    const margin=interrupted?epsilon+Math.abs(1-2*p)*(da+(visit-1)*dw/2):da+visit*dw/2;
    return {visit,arm:interrupted?'copy once':'free',observed:held[i],
      predicted:(interrupted?copied:free)[visit],allowance:margin+epsilon+1e-10};
  });
  return {counts,samples,epsilon,early:[p,y],omega,amplitude,free,copied,checks};
}
