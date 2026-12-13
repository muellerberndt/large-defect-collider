// One way to read command-line options for every tool. A mistyped option or a missing value ends with one
// line and the hint to use --help, and a negative number may follow its option after a space.
// Every tool also accepts --law NAME (or LDC_LAW) and refuses a law it cannot run. The result carries the law.
import {parseArgs} from 'node:util';
import {takeLaw} from './laws.mjs';

// laws: the laws the tool runs and the fallback without --law, as takeLaw takes them.
export function readOptions(config,argv=process.argv.slice(2),laws={}){
  argv=[...argv];
  const law=takeLaw(argv,laws);
  const args=[];
  for(let i=0;i<argv.length;i++){
    const name=argv[i].startsWith('--')&&!argv[i].includes('=')?argv[i].slice(2):null;
    // parseArgs reads "-1.5" after an option as another option. Join the two.
    if(name&&config.options?.[name]?.type==='string'&&/^-[\d.]/.test(argv[i+1]??''))args.push(argv[i]+'='+argv[++i]);
    else args.push(argv[i]);
  }
  try{return {...parseArgs({...config,args}),law};}
  catch(error){
    console.error(String(error.message).split(/\. |\n/)[0].replace(/\.$/,'')+'. Use --help.');
    process.exit(2);
  }
}
