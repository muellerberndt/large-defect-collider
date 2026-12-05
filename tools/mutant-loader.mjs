// Module hook of the mutation run: serves one module with one piece of its source replaced.
// tools/verify-mutants.mjs registers it for a child process and names the change in LDC_MUTANT.
import {readFileSync} from 'node:fs';
const {url:target,search,replace}=JSON.parse(process.env.LDC_MUTANT??'{}');
export async function load(url,context,next){
  if(url!==target)return next(url,context);
  const source=readFileSync(new URL(url),'utf8');
  if(source.split(search).length!==2)throw Error('The mutated text does not occur exactly once in '+url);
  return {format:'module',shortCircuit:true,source:source.replace(search,()=>replace)};
}
