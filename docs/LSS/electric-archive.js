// A bounded read from the versioned material objects. The API can look up
// arbitrary full addresses; this reader indexes the stored row and its peers.
export const release = '20261203-electric-seams-v1';
export const archiveRoot = new URL('https://dovybzrnzxfo1.cloudfront.net/local-replays/joined-law/'+release+'/observations/');
export const runs = ['level1','level2','level3','level4','level8','level10','level13','level15-patch','level202-r2582','level202-r3000'];
const missing = -128;
function validateRow(index,owners) {
  if(!Number.isSafeInteger(index)||index<0||index>=owners)throw new RangeError('Observer row is outside this run.');
}
async function readRange(folder,name,index,width,load,signal){
  const start=index*width,end=start+width-1;
  const response=await load(new URL(name,folder),{headers:{Range:'bytes='+start+'-'+end},signal});
  if(response.status!==206)throw new Error('The archive did not supply the requested byte range for '+name+'.');
  const contentRange=response.headers.get('Content-Range');
  if(contentRange&&!contentRange.startsWith('bytes '+start+'-'+end+'/'))throw new Error('Wrong archive range for '+name+'.');
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength!==width)throw new Error('Incomplete archive row for '+name+'.');
  return bytes;
}
function signed(bytes){return Array.from(new Int8Array(bytes));}
function readLinks(bytes){const view=new DataView(bytes);return [0,4,8].map(offset=>view.getUint32(offset,true));}
export async function observe(run,index,{base=archiveRoot,load=fetch,signal}={}) {
  if(!runs.includes(run))throw new RangeError('Unknown settled run.');
  const folder=new URL(run+'/material/',base);
  const response=await load(new URL('electric-summary.json',folder),{signal});
  if(!response.ok)throw new Error('The verified electric release is unavailable for this run.');
  const summary=await response.json();
  if(summary.schema!=='oph.reciprocal-seam.electric.v1'||summary.record_bytes!==8||
    summary.unit!=='e/3'||!Number.isSafeInteger(summary.owners)||summary.owners<1||
    !/^[0-9a-f]{64}$/.test(summary.electric_sha256))throw new Error('Unrecognized signed electric archive.');
  validateRow(index,summary.owners);
  const get=(name,i,width)=>readRange(folder,name,i,width,load,signal);
  const row=async i=>{
    const [electric,adjacency,reverse]=await Promise.all([get('electric.i8',i,8),get('neighbors.u32',i,12),get('reverse.u8',i,3)]);
    return {electric:signed(electric),neighbors:readLinks(adjacency),reverse:Array.from(new Uint8Array(reverse))};
  };
  const home=await row(index);
  const sparse=run.endsWith('-patch') || run.startsWith('level202-');
  const core=sparse ? new Uint8Array(await get('core-mask.u8',index,1))[0] : 1;
  if(core!==0&&core!==1)throw new Error('Invalid core membership.');
  const readings=await Promise.all(home.neighbors.map(async(peer,slot)=>{
    const value=home.electric[slot],back=home.reverse[slot];
    if(peer===0xffffffff){
      if(value!==missing || home.electric[7]===slot)throw new Error('An exterior seam carries an unattested receipt.');
      return {slot,peer:null,back:null,primary:null,booked:null};
    }
    validateRow(peer,summary.owners);
    if(peer===index||back>2)throw new Error('Invalid gateway address.');
    const remote=await row(peer);
    if(remote.neighbors[back]!==index||remote.reverse[back]!==slot)throw new Error('Peers disagree on gateway addressing.');
    const opposite=remote.electric[back];
    if(value===missing?opposite!==missing:opposite!==-value)throw new Error('Peers disagree on primary flux.');
    const booked=home.electric[7]===slot;
    if(booked!==(remote.electric[7]===back))throw new Error('Peers disagree on the booked route.');
    if(booked&&[3,4].some(k=>home.electric[k]===missing||remote.electric[k]!==-home.electric[k]))
      throw new Error('Peers disagree on booked outward flux.');
    return {slot,peer,back,primary:value===missing?null:value,booked:booked?[home.electric[3],home.electric[4]]:null};
  }));
  if(home.electric[7]===missing&&[3,4].some(k=>home.electric[k]!==missing))
    throw new Error('Missing booked slot for an electric reading.');
  if(home.electric[7]!==missing && ![0,1,2].includes(home.electric[7]))throw new Error('Invalid booked gateway.');
  const charge=home.electric.slice(5,7).map(v=>v===missing?null:v);
  return {release,run,index,owners:summary.owners,core:!!core,seed:summary.seed,shot:summary.shot,readings,charge,
    digest:summary.electric_sha256,summaryURL:new URL('electric-summary.json',folder).href};
}
