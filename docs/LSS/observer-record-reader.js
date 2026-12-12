import {archiveRoot} from './electric-archive.js';

const directory = new URL('data/observer-directory/',import.meta.url);
const pin='3ab5fb46dfc9789fe5cb77fadcd2ad258faf16f4cf510b4e75f7800f4ae9600e';
export const run='level202-r7904';
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
function check(ok,what){ if(!ok)throw Error(what); }
const status=['','Acquired','No single stock','Passive formed partner','Endpoint declined','Ambiguous frame','Outside certificate','Lost reservation','Protected receiver'];
const payload=['Vacancy or double','Prepared single','Formed weak half'];
const guard=['Quiet','Strict',null,'Abstained'];

export function decodeOwner(index,offset,row,bytes,flux,links,arrival,base){
  const words=Uint8Array.from(bytes), view=new DataView(words.buffer);
  const word=i=>view.getUint16(i,true);
  const [a,b,c,outward,returned,initial,settled,slot]=flux;
  const expected=words[37+slot];
  const gateway=links.map((link,s)=>{
    const mark=words[4+s], change=[a,b,c][s];
    check(guard[mark>>4] && ((change===-128)===(mark>>4===3)),'Guard and readout disagree.');
    return {...link,slot:s,guard:guard[mark>>4],load:mark&3,peerLoad:(mark>>2)&3,dependencyRank:word(8+2*s),
      offered:!!(words[7]&(1<<s)),change:change===-128?null:change};
  });
  check(words[47]===1 && gateway.reduce((sum,g)=>sum+(g.change??0),0)===settled-initial,'Charge or coverage check failed.');
  const booking=slot===-128?null:{slot,role:words[22]===1?'Issuer':'Receiver',primary:flux[slot],outward,returned,transfer:outward-flux[slot]};
  if(booking)check(slot>=0 && slot<3 && returned===flux[slot] && (words[22]===1 || expected!==255),'Invalid exchange.');
  const material={status:status[words[22]],route:words[23]===255?null:words[23],received:[]};
  if(words[22]===1){
    Object.assign(material,{chart:words[24],ports:[words[25],words[26]],mouthPointers:[words[27],words[28]],trial:words[29],
      exposure:[word(40),word(42)],clockClicks:[0,1,2,3].map(k=>(words[33]>>k)&1),
      collar:{phase:words[44]&1?'-i':'+i',copy:!!(words[44]&2),positive:!!(words[44]&4)}});
    if(words[2]===1)Object.assign(material,{analyzer:words[30],plus:[words[31],words[32]]});
    else Object.assign(material,{weakAxes:[words[34]&3,words[34]>>2],weakBits:[words[35],words[36]].map(i=>[i&1,i>>1&1])});
  }
  for(let s=0;s<3;s++){
    const v=words[37+s];
    if(v!==255)material.received.push({slot:s,kind:v&8?'Prepared single':'Formed half',raw:v>>1&1,corrected:v&1});
  }
  if(words[45]!==255)material.held={axis:words[45],raw:words[46]&1,corrected:words[46]>>1&1};
  return {run,release:index.release,manifest_sha256:index.manifest_sha256,journal_sha256:index.journal_sha256,
    offset,row,address:String(BigInt(base)+BigInt(offset)),load:[words[0],words[1]],charge:[initial,settled],
    chargeUnit:'e/3',reference:'Change from prepared seam flux. Sharp idle and driven material comparisons are separate preparations.',
    ballot:String(view.getBigUint64(14,true)),payload:payload[words[2]],partner:words[3]===255?null:words[3],gateway,
    booking,material,observer0:arrival===65535?null:{version:arrival>>2,ingress:arrival%4===3?'Home':arrival%4,load:words[0]},
    through:index.through,raw:{material:Array.from(words),electric:Array.from(flux)}};
}

export async function reader(load=fetch){
  async function bytes(url,hash,options){
    let r;
    try{
      r=await load(url,options);
    }catch(cause){
      if(!(cause instanceof TypeError))throw cause;
      const source=url.href.startsWith(archiveRoot.href)?'Level 202 observation archive':'observer directory';
      throw new Error('The '+source+' could not be reached.',{cause});
    }
    check(r.ok,'Could not read '+url.pathname.split('/').pop()+' ('+r.status+').');
    if(options)check(r.status===206 && r.headers.get('Content-Range')===options.expected,'Archive range unavailable.');
    const data=await r.arrayBuffer();
    check(await sha(data)===hash,'Downloaded records differ from the verified release.');
    return data;
  }
  const json=b=>JSON.parse(new TextDecoder().decode(b));
  const d=json(await bytes(new URL('index.json',directory),pin));
  check(d.run===run && d.schema==='oph.observer-directory.v1','Unknown acquisition.');
  const manifest=json(await bytes(new URL(run+'/manifest.json',archiveRoot),d.manifest_sha256));
  const geometry=json(await bytes(new URL(run+'/material/geometry.json',archiveRoot),manifest.files[run+'/material/geometry.json'].sha256));
  const cache=new Map();
  function memo(key,f){
    if(!cache.has(key)){
      if(cache.size>=48)cache.delete(cache.keys().next().value);
      cache.set(key,f().catch(e=>{cache.delete(key);throw e;}));
    }
    return cache.get(key);
  }
  function tile(name,b){
    const width=d.widths[name],start=b*d.block*width,end=Math.min(d.owners*width,start+d.block*width)-1;
    return memo(name+'-'+b,async()=>{
      const path=run+'/material/'+name;
      check(manifest.files[path].bytes===d.owners*width,'Unexpected native length.');
      return new DataView(await bytes(new URL(path,archiveRoot),d.blocks[name][b],
        {headers:{Range:'bytes='+start+'-'+end},expected:'bytes '+start+'-'+end+'/'+(d.owners*width)}));
    });
  }
  const read=async(name,row)=>{
    const v=await tile(name,Math.floor(row/d.block)), start=(row%d.block)*d.widths[name];
    return new DataView(v.buffer,start,d.widths[name]);
  };
  async function arrival(row){
    const b=Math.floor(row/d.chunk);
    const data=await memo('arrival-'+b,async()=>{
      const r=await load(new URL(b+'.bin',directory));
      check(r.ok,'Arrival index unavailable.');
      const a=new Uint8Array(await r.arrayBuffer());
      // Hosts may already have removed content encoding.
      const raw=a[0]===31 && a[1]===139 ? await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():a.buffer;
      check(await sha(raw)===d.arrivals[b],'Journal block differs.');
      const v=new DataView(raw), values=new Uint16Array(v.byteLength/2);
      for(let i=0;i<values.length;i++)values[i]=(i?values[i-1]:0)+v.getUint16(2*i,true);
      return values;
    });
    return data[row%d.chunk];
  }
  async function locate(offset){
    check(Number.isSafeInteger(offset)&&offset>=d.first[0]&&offset<=4294967295,'Native offset outside this slice.');
    let i=0,j=d.first.length;
    while(i+1<j){const mid=Math.floor((i+j)/2); if(d.first[mid]>offset)j=mid;else i=mid;}
    const keys=await tile('keys.u64',i);
    let lo=0,hi=keys.byteLength/8;
    while(lo<hi){const mid=Math.floor((lo+hi)/2); if(Number(keys.getBigUint64(mid*8,true))<offset)lo=mid+1;else hi=mid;}
    check(lo<keys.byteLength/8&&Number(keys.getBigUint64(lo*8,true))===offset,'Offset absent from this acquisition.');
    const row=i*d.block+lo;
    check((await read('core-mask.u8',row)).getUint8(0)===1,'This offset is in the buffer. No certified observer record.');
    return row;
  }
  async function lookup(value){
    check(/^\d{1,130}$/.test(value),'Use digits for a native offset or full address.');
    const k=BigInt(value),base=BigInt(geometry.address_base);
    const offset=Number(k>=base?k-base:k);
    const row=await locate(offset);
    const [m,e,g,p,s,ingress]=await Promise.all(['rows.u8','electric.i8','neighbors.u32','ports.u8','reverse.u8'].map(n=>read(n,row)).concat(arrival(row)));
    const links=await Promise.all([0,1,2].map(async slot=>{
      const other=g.getUint32(4*slot,true),reverse=s.getUint8(slot);
      const [key,port,core,back]=await Promise.all(['keys.u64','ports.u8','core-mask.u8','neighbors.u32'].map(n=>read(n,other)));
      check(back.getUint32(4*reverse,true)===row,'Nonreciprocal peer.');
      return {offset:Number(key.getBigUint64(0,true)),port:p.getUint8(slot),peerSlot:reverse,peerPort:port.getUint8(reverse),reporting:!!core.getUint8(0)};
    }));
    return decodeOwner(d,offset,row,new Uint8Array(m.buffer,m.byteOffset,48),new Int8Array(e.buffer,e.byteOffset,8),links,ingress,base);
  }
  return {lookup,index:d};
}
