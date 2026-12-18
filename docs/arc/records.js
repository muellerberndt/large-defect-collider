// Reading the records of a settled sphere: home.json (the comparison codes every home
// committed), pass.npz (the meter readings on seams and corners) and the receivers'
// result.json. Nothing here reads the simulator state: codes and readings are the
// columns the homes wrote into their journals.

export async function inflate(bytes,format='deflate'){
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export function base64(text){
  const s=atob(text);
  const out=new Uint8Array(s.length);
  for(let i=0;i<s.length;i++) out[i]=s.charCodeAt(i);
  return out;
}

export async function sha256hex(bytes){
  const d=await crypto.subtle.digest('SHA-256',bytes);
  return [...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,'0')).join('');
}

// Code of one comparison at one end: 27a + 9b + 3x + y, local end first.
export const digits=c=>[Math.floor(c/27),Math.floor(c/9)%3,Math.floor(c/3)%3,c%3];

export async function decodeHistory(home){
  const n=home.faces.length, P=home.passes;
  const codes=P?await inflate(base64(home.records)):new Uint8Array(0);
  if(codes.length!==n*3*P) throw Error('The comparison stream has the wrong length.');
  const digest=P?await sha256hex(codes):null;
  if(P && digest!==home.records_sha256) throw Error('The comparison stream does not match its SHA-256.');
  // loads[t*n+i]: the load of home i after pass t (t = 0 is the opening).
  const loads=new Uint8Array((P+1)*n);
  loads.set(home.initial_loads,0);
  const strict=new Uint32Array(P+1), exchanges=new Uint32Array(P+1);
  for(let i=0;i<n;i++){
    const row=codes.subarray(i*3*P,(i+1)*3*P);
    for(let t=1;t<=P;t++){
      loads[t*n+i]=Math.floor(row[3*t-1]/3)%3;
      for(let s=0;s<3;s++){
        const [a,b,x]=digits(row[3*(t-1)+s]);
        if(a===2&&b===0) strict[t]++;
        if(x!==a) exchanges[t]++;
      }
    }
  }
  const census=[];
  for(let t=0;t<=P;t++){
    const c=[0,0,0];
    for(let i=0;i<n;i++) c[loads[t*n+i]]++;
    census.push(c);
  }
  // Every strict repair and every exchange is recorded at both ends.
  for(let t=1;t<=P;t++){exchanges[t]/=2;}
  return {codes,loads,census,strict,exchanges,digest,n,P};
}

// A minimal reader of NumPy .npz archives (np.savez and np.savez_compressed).
export async function readNpz(buffer){
  const bytes=new Uint8Array(buffer);
  const view=new DataView(buffer);
  let end=-1;
  for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--) if(view.getUint32(i,true)===0x06054b50){end=i;break;}
  if(end<0) throw Error('Not a zip archive.');
  let count=view.getUint16(end+10,true), offset=view.getUint32(end+16,true);
  if(offset===0xffffffff||count===0xffff){
    const loc=end-20;
    if(view.getUint32(loc,true)!==0x07064b50) throw Error('Unsupported zip64 archive.');
    const z=Number(view.getBigUint64(loc+8,true));
    count=Number(view.getBigUint64(z+32,true));
    offset=Number(view.getBigUint64(z+48,true));
  }
  const out={};
  for(let k=0,p=offset;k<count;k++){
    if(view.getUint32(p,true)!==0x02014b50) throw Error('Broken zip directory.');
    const method=view.getUint16(p+10,true);
    let csize=view.getUint32(p+20,true), usize=view.getUint32(p+24,true), local=view.getUint32(p+42,true);
    const nlen=view.getUint16(p+28,true), xlen=view.getUint16(p+30,true), clen=view.getUint16(p+32,true);
    const name=new TextDecoder().decode(bytes.subarray(p+46,p+46+nlen));
    for(let e=p+46+nlen;e<p+46+nlen+xlen;){
      const id=view.getUint16(e,true), size=view.getUint16(e+2,true);
      if(id===1){
        let q=e+4;
        if(usize===0xffffffff){usize=Number(view.getBigUint64(q,true));q+=8;}
        if(csize===0xffffffff){csize=Number(view.getBigUint64(q,true));q+=8;}
        if(local===0xffffffff){local=Number(view.getBigUint64(q,true));q+=8;}
      }
      e+=4+size;
    }
    p+=46+nlen+xlen+clen;
    const start=local+30+view.getUint16(local+26,true)+view.getUint16(local+28,true);
    const raw=bytes.subarray(start,start+csize);
    const data=method===0?raw.slice():method===8?await inflate(raw,'deflate-raw'):null;
    if(!data) throw Error('Unsupported compression in '+name+'.');
    out[name.replace(/\.npy$/,'')]=readNpy(data);
  }
  return out;
}

export function readNpy(data){
  if(data[0]!==0x93||String.fromCharCode(...data.subarray(1,6))!=='NUMPY') throw Error('Not a .npy array.');
  const major=data[6];
  const dv=new DataView(data.buffer,data.byteOffset,data.byteLength);
  const hlen=major===1?dv.getUint16(8,true):dv.getUint32(8,true);
  const hstart=major===1?10:12;
  const header=new TextDecoder().decode(data.subarray(hstart,hstart+hlen));
  const descr=/'descr':\s*'([^']+)'/.exec(header)[1];
  const fortran=/'fortran_order':\s*True/.test(header);
  const shape=(/'shape':\s*\(([^)]*)\)/.exec(header)[1].split(',').map(s=>s.trim()).filter(Boolean)).map(Number);
  if(fortran) throw Error('Fortran-ordered arrays are not supported.');
  const body=data.slice(hstart+hlen);
  const types={'<f8':Float64Array,'<f4':Float32Array,'<i4':Int32Array,'|i1':Int8Array,'|u1':Uint8Array,'<i8':BigInt64Array,'<u4':Uint32Array,'<i2':Int16Array};
  const T=types[descr];
  if(!T) throw Error('Unsupported dtype '+descr+'.');
  return {dtype:descr,shape,data:new T(body.buffer,body.byteOffset,body.byteLength/T.BYTES_PER_ELEMENT)};
}
