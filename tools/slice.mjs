#!/usr/bin/env node
/** Extract graph-distance rings in a local archive or on the complete native carrier. */
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {generateNativeSlice} from '../docs/LSS/native-slice.js';
import {takeLaw} from './laws.mjs';

const usage=`node tools/slice.mjs --board l13|l202 --station OFFSET | --footprint ID | --address FULL_FACE
  --mode archive|geometry    Archive uses actual local records. Geometry accepts any full address on the sphere.
  --radius N                 Graph-distance radius, 0–3000 (default 8)
  --budget N                 Maximum stations, 1–65536 (default 4096); complete rings only
  --output FILE              Write complete node/edge/path/geometry JSON
  --fixture FILE             Emit exact-address native Rust CLI fixture
  --assets DIRECTORY         Read local static data (defaults to docs/LSS/data).
  --law NAME                 Repair law (default reciprocal_seam). node tools/laws.mjs lists them.
Name the centre. --station takes a chart offset and reads the wiring shipped with the checkout.
--address takes a full face address and builds fresh geometry anywhere on the sphere, with no archived
load or enrollment readings. --footprint takes a formation of the catalogue and needs the screen-replay
products of its cut, which the checkout does not ship: download them and pass their folder with --assets.`;
if(process.argv.includes('--help')){console.log(usage);process.exit(0);}
takeLaw();
const keyMap={board:'board',station:'station_offset',footprint:'component_id',address:'address',mode:'mode',
              radius:'radius',budget:'budget',output:'output',fixture:'fixture',assets:'assets'};
async function main(argv) {
  const config={};
  for(let i=0;i<argv.length;i+=2){
    const flag=argv[i],key=keyMap[flag.slice(2)],value=argv[i+1];
    if(!flag.startsWith('--')||!key||value==null)throw new Error('Invalid option '+flag+'. Use --help.');
    if(key in config)throw new Error('Duplicate option '+flag+'.');
    config[key]=value;
  }
  if(config.address!=null&&config.mode==null)config.mode='geometry';
  if(config.mode==='geometry'&&(config.station_offset!=null||config.component_id!=null))throw new Error('Use --address in geometry mode.');
  if(config.mode==='archive'&&config.address!=null)throw new Error('Use --station or --footprint in archive mode.');
  const base=config.assets?pathToFileURL(resolve(config.assets)+'/'):new URL('../docs/LSS/data/',import.meta.url);
  // A centre is named by a station, an address or a formation. A formation is read from the screen-replay
  // products of its cut, which are downloaded separately.
  if(config.mode==='geometry'&&config.address==null)throw new Error('Geometry mode needs --address FULL_FACE.');
  if(config.station_offset==null&&config.address==null){
    if(config.component_id==null)throw new Error('Name the centre with --station OFFSET, --address FULL_FACE or --footprint ID. Use --help.');
    const product=new URL('screen-replay/manifest.json',base);
    if(!await readFile(product).then(()=>true,()=>false))
      throw new Error('A formation centre needs the screen-replay products of its cut, and '+fileURLToPath(product)+' is missing. Download the products and pass their folder with --assets, or name the centre with --station or --address.');
  }
  // The native browser provider uses static files only. Supply the equivalent
  // filesystem read in this Node process so the CLI works without a web server.
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async(resource,opts)=>{
    const address=new URL(resource);
    if(address.protocol!=='file:')return originalFetch(resource,opts);
    try{return new Response(await readFile(fileURLToPath(address)),{status:200});}
    catch{return new Response('Missing local dataset',{status:404});}
  };
  const p=await generateNativeSlice(config,{base});
  const payload=JSON.stringify(p);
  const digest=createHash('sha256').update(payload).digest('hex');
  if(config.output)await writeFile(config.output,payload+'\n');
  if(config.fixture){
    const index=new Map(p.nodes.map((node,i)=>[node.offset,i]));
    const lines=['board '+p.board,'digest '+digest,'center '+index.get(p.center),
                 'nodes '+p.nodes.map(n=>n.offset).join(' '),
                 ...p.edges.map(([a,b])=>'edge '+index.get(a)+' '+index.get(b)),
                 'path'+p.path.map(v=>' '+index.get(v)).join('')];
    await writeFile(config.fixture,lines.join('\n')+'\n');
  }
  const {nodes,edges,boundary,...description}=p;
  console.log(JSON.stringify({...description,stations:nodes.length,gateways:edges.length,boundary_stations:boundary.length,
                              fixture_digest:digest}));
}
main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
