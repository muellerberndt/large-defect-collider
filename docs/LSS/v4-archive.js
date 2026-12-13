// A single directory page and two observer records are enough for a paired reading.
export const pin='da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07';
export const root='https://dovybzrnzxfo1.cloudfront.net/local-replays/joined-law/20261213-v4-r13952-01/observations/';
export const run='level202-r13952';
export const files=new URL('./data/reciprocal_seam_v4/',import.meta.url);
export const total=296040529;
const material=root+run+'/material/';
const require=(ok,why)=>{if(!ok)throw new Error(why);};
const width={'neighbors.u32':12,'reverse.u8':3,'ports.u8':3,'keys.u64':8,'rows.u8':48,'core-mask.u8':1,'electric.i8':8};
export async function checked(response, hash){
  require(response.ok,'Missing file');
  const data=await response.arrayBuffer();
  const bytes=await crypto.subtle.digest('SHA-256',data);
  require(Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')===hash,'Digest mismatch');
  return data;
}
export async function bytes(url,start,count,length,signal){
  const end=start+count-1;
  require(Number.isSafeInteger(start)&&start>=0&&count>0&&end<length,'Invalid interval');
  const result=await fetch(url,{headers:{Range:'bytes='+start+'-'+end},signal});
  require(result.status===206&&result.headers.get('Content-Range')==='bytes '+start+'-'+end+'/'+length,'Incorrect archive range');
  const buffer=await result.arrayBuffer();
  require(buffer.byteLength===count,'Short record');
  return buffer;
}
async function loadIndex(src,hash){
  return JSON.parse(new TextDecoder().decode(await checked(await fetch(new URL(src,files)),hash)));
}
let index, anchors;
export async function openIndex(meta){
  require(meta.manifest_sha256===pin,'Unrecognized catalogue');
  if(!index) index=await loadIndex('directory.json',meta.index_sha256);
  require(index.manifest_sha256===pin,'Wrong observer cut');
  return index;
}
export async function locate(meta,offset,signal){
  const d=await openIndex(meta);
  if(!anchors) anchors=new Uint32Array(await checked(await fetch(new URL('anchors.bin',files)),d.anchors.sha256));
  const next=anchors.findIndex(x=>x>offset);
  const begin=((next<0?anchors.length:next)-1)*d.address_step;
  require(begin>=0&&Number.isSafeInteger(offset)&&offset<=4294967295,'Offset outside the cut');
  const n=Math.min(total-begin,d.address_step);
  const raw=await bytes(material+'keys.u64',begin*8,n*8,total*8,signal);
  const j=new BigUint64Array(raw).indexOf(BigInt(offset));
  require(j>=0,'Offset outside the cut');
  return begin+j;
}
export async function selectRecord(meta,group,ordinal,signal) {
  const idx=await openIndex(meta);
  const shape=group.startsWith('shape/');
  const entry=shape?idx.classes[Number(group.slice(6))-1]:idx.groups[group];
  require(entry&&Number.isInteger(ordinal)&&ordinal>=1&&ordinal<=entry.count,'Ordinal outside group');
  const page=entry.pages[Math.floor((ordinal-1)/idx.page_size)];
  const [pos,n,count,digest]=page;
  const obj=shape?idx.footprints:idx.contacts;
  const raw=await bytes(root+obj.path,pos,n,obj.bytes,signal);
  const verified=await checked(new Response(raw),digest);
  const source=new Blob([verified]).stream().pipeThrough(new DecompressionStream('gzip'));
  const data=new Uint8Array(await new Response(source).arrayBuffer());
  require(data.length===4*count,'Bad page');
  let id=0;
  for(let j=0;j<=(ordinal-1)%idx.page_size;j++)
    id+=data[j]+256*data[count+j]+65536*data[2*count+j]+16777216*data[3*count+j];
  require(id<total*3,'Bad contact address');
  return {row:Math.floor(id/3),slot:id%3};
}
export async function read(i,signal){
  require(Number.isInteger(i)&&i>=0&&i<total,'Unknown row');
  const [links,back,ports,key,record,core,electric]=await Promise.all(Object.entries(width).map(([name,n])=>
    bytes(material+name,i*n,n,total*n,signal)));
  const r=new Uint8Array(record), e=new Int8Array(electric);
  const scope=new Uint8Array(core)[0];
  const offset=Number(new DataView(key).getBigUint64(0,true));
  require(scope<=1&&(!scope||r[47]===1)&&offset<=4294967295,'Missing certification');
  require(r[0]<=2&&r[1]<=2&&r[2]<=2&&new Set(new Uint8Array(ports)).size===3&&
    new Uint8Array(ports).every(p=>p<12),'Invalid home or material ports');
  const validCharge=(load,q)=>load===0?q===0:load===2?q===-3:[-3,0,1].includes(q);
  require(validCharge(r[0],e[5])&&validCharge(r[1],e[6]),'Charge outside the measured load');
  const issuer=r[22]===1, formed=r[2]===2;
  const copy=formed?16+2*(r[35]&1)+(r[36]&1):8+2*r[31]+r[32];
  const contacts=Array.from(new Uint32Array(links),(peer,s)=>({
    slot:s,peer,back:new Uint8Array(back)[s],port:new Uint8Array(ports)[s],
    status:r[4+s]>>4,loads:[r[4+s]&3,(r[4+s]>>2)&3],rank:r[8+2*s]+256*r[9+2*s],
    enrolled:!!(r[7]&(1<<s)),incoming:r[37+s]===255?null:r[37+s],
    primary:e[s]===-128?null:e[s],booking:e[7]===s?[e[3],e[4]]:null
  }));
  require(contacts.reduce((x,c)=>x+(c.primary??0),0)===e[6]-e[5],'Charge balance failed');
  const strict=contacts.filter(c=>c.status===1), incoming=contacts.filter(c=>c.incoming!==null);
  require(strict.length===Number(formed)&&(!formed?(r[0]===r[1]&&r[2]===Number(r[0]===1)):
    (r[0]!==1&&r[1]===1&&r[3]===strict[0].slot&&[-3,0].includes(e[6]))),'Inconsistent settlement');
  require(incoming.length+Number(issuer)<=1&&e[7]===(issuer?r[23]:incoming[0]?.slot??-128)&&
    (e[7]===-128?e[3]===-128&&e[4]===-128:e[7]>=0&&e[7]<3&&e[3]!==-128&&e[4]!==-128),
    'Unmatched reservation');
  return {row:i,offset,core:!!scope,home:r[0],settled:r[1],formed:r[2]===2,charges:[e[5],e[6]],
    issuer,trial:issuer?r[29]:null,materialCopy:issuer?copy:null,
    held:formed&&r[45]!==255?[r[45],r[46]]:null,
    partnerCopy:formed&&issuer?[r[34]>>2,(r[35]>>1)+2*(r[36]>>1)]:null,contacts};
}
export function compare(a,s,b) {
  const x=a.contacts[s], y=b.contacts[x.back];
  require(a.core&&y&&x.peer===b.row&&y.peer===a.row&&y.back===s,'Unmatched observers');
  require(x.status===y.status&&x.rank===y.rank&&[0,1,3].includes(x.status),'Unmatched decision');
  require(x.status===3?x.rank===0&&!(x.enrolled&&y.enrolled):
    x.rank>0&&x.rank<65535&&x.enrolled&&y.enrolled,'Invalid enrolment or rank');
  require(x.loads.every(v=>v<3)&&x.loads[0]===y.loads[1]&&x.loads[1]===y.loads[0],'Disagreeing loads');
  require(x.status===3?x.primary===null&&y.primary===null:
    x.primary!==null&&y.primary!==null&&x.primary===-y.primary,'Unmatched primary');
  require(x.status!==0||(x.primary===0&&Math.abs(x.loads[0]-x.loads[1])!==2),'Quiet charge change');
  require(x.status!==1||(a.formed&&b.formed&&Math.abs(a.home-b.home)===2&&a.settled===1&&b.settled===1&&
    x.loads[0]===a.home&&x.loads[1]===b.home&&a.charges[1]+b.charges[1]===-3&&
    x.primary===a.charges[1]-a.charges[0]&&y.primary===b.charges[1]-b.charges[0]),'Invalid repair');
  require(!!x.booking===!!y.booking,'Unmatched exchange');
  let delta=null,route=null;
  if(x.booking){
    delta=x.booking[0]-x.primary;
    require(a.issuer!==b.issuer&&x.primary!==null&&x.booking[0]===-y.booking[0]&&
      x.booking[1]===x.primary&&y.booking[1]===y.primary&&delta===b.charges[1]-a.charges[1],'Failed exchange or inverse');
    const [u,v]=a.issuer?[a,b]:[b,a];
    require(u.materialCopy===(a.issuer?y:x).incoming,'Material booking copies disagree');
    route=u.formed?(x.status===1?'formed_to_partner':'formed_to_third'):(v.settled===1?'held_to_held':'held_to_nonsingle');
  }
  const group=!b.core?'boundary':x.status===3?'abstained':x.status===0?'quiet':'strict/'+(a.row<b.row?x.primary:-x.primary);
  return {manifest_sha256:pin,run,shot:0,seed:2026120202,
    release:'20261203-electric-seams-v1',
    cohorts:'Material copies check the reservation. Sharp idle charge is a separate reading.',a,b,slot:s,group,route,delta,issuerDelta:delta===null?null:a.issuer?delta:y.booking[0]-y.primary,
    chargeUnit:'e/3',restEnergy:null,restEnergyReason:'No calibrated rest comparison for this excitation',
    fieldEnergyChange:x.primary==null?null:{linear:2*x.primary,constant:x.primary**2,denominator:108,
      condition:'Relative electric term for a specified initial link in the registered release, in generator units'}};
}
export async function pair(i,s,signal){
  const a=await read(i,signal);
  require(a.core,'This address is in the buffer. Select a reporting observer.');
  require([0,1,2].includes(s),'Unknown slot');
  return compare(a,s,await read(a.contacts[s].peer,signal));
}

// The archive records the preparation. Both starting fields are supplied afterwards.
export async function releaseFrom(a, knownPeer, signal) {
  if(!a?.core||!a.formed||!a.issuer)return null;
  const x=a.contacts.find(c=>c.status===1), v=a.contacts.find(c=>c.booking);
  if(!x||!v||v.status!==0||x.peer===v.peer||v.loads[1]!==0)return null;
  const endpoint=c=>knownPeer?.row===c.peer?knownPeer:read(c.peer,signal);
  const [h,b]=await Promise.all([endpoint(x),endpoint(v)]);
  if(!h.core||!b.core||b.settled!==0||b.home!==0)return null;
  compare(a,x.slot,h);compare(a,v.slot,b);
  require(a.partnerCopy&&h.held&&a.partnerCopy.every((value,i)=>value===h.held[i]),
    'Held partner copy disagrees');
  require(v.primary===0&&x.rank!==v.rank&&x.rank>0&&v.rank>0&&
    (x.rank<v.rank)===(v.loads[0]===1)&&v.loads[0]===(x.rank<v.rank?1:a.home)&&
    a.charges[1]+h.charges[1]===-3&&b.charges.every(q=>q===0)&&v.booking[0]===-a.charges[1],
    'Uncertified triple');
  const first=x.rank<v.rank, lower=a.charges[1]===-3;
  require(first||a.home===0,'Impossible quiet double–vacancy');
  const m=!first?(lower?0:2):a.home===2?(lower?6:8):(lower?10:4);
  const gateway=(c,other)=>[a.offset,c.slot,c.port,other.offset,c.back,other.contacts[c.back].port];
  return {group:'archive',owners:[a.offset,h.offset,b.offset],rows:[a.row,h.row,b.row],loads:[a.home,h.home,b.home],
    birth:gateway(x,h),gate:gateway(v,b),priority:[x.rank,v.rank],booked:[v.booking[0],b.contacts[v.back].booking[0]],
    panels:[m,m+1].map(j=>'panel_'+String(j).padStart(2,'0'))};
}
