import {files,checked,pin} from './v4-archive.js';
import {historyDigest} from './v4-player-kernel.js';

export const beatDigest='1a09cd8d2f88929e5b31022abcd88d96da328c0c34c984feef9454d5b9a37f0e';
export const beatURL=new URL('beat.json',files);
export async function loadGaps(response){
  const data=JSON.parse(new TextDecoder().decode(await checked(response||await fetch(beatURL),beatDigest)));
  if(data.manifest_sha256!==pin||data.source_sha256!==historyDigest||data.sweeps_per_window!==1024)
    throw Error('Mismatched line comparison');
  return data.panels;
}
export function lineText(line){
  return line.gap.toFixed(8)+' radians per two local counts'+(line.coincident_high?' (two coincident lines)':'');
}
export function result(line,row) {
  return {
    quantity:'Relative phase on a prepared copy of H–A–B',
    radians_per_two_local_counts:line.gap,
    coincident_high:line.coincident_high,
    vacancy_minus_upper_at_B:1+row[2]-2*row[3],
    window_sweeps:1024,
    windows:line.readings,
    comparison_sha256:beatDigest,
    rest_energy:null
  };
}
