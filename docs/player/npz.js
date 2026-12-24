// Readers for the files a run leaves: base64 and zlib streams of home.json, and
// NumPy .npz archives (np.savez and np.savez_compressed, and the replay archives).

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
  const types={'<f8':Float64Array,'<f4':Float32Array,'<i4':Int32Array,'|i1':Int8Array,'|u1':Uint8Array,'<i8':BigInt64Array,'<u4':Uint32Array,'<i2':Int16Array,'<u2':Uint16Array};
  const T=types[descr];
  if(!T) throw Error('Unsupported dtype '+descr+'.');
  return {dtype:descr,shape,data:new T(body.buffer,body.byteOffset,body.byteLength/T.BYTES_PER_ELEMENT)};
}
