// The screen of the Unison laws: the icosahedron split `level` times, homes and corners
// numbered exactly as model/candidate_laws/chime/sphere.py numbers them. Positions are the
// drawing chart: each new corner is the normalised midpoint of its two parents. The
// exporter (tools/replay/export.py) fits the continuum on the same positions.
const T=(1+Math.sqrt(5))/2;
const BASE_V=[[-1,T,0],[1,T,0],[-1,-T,0],[1,-T,0],[0,-1,T],[0,1,T],[0,-1,-T],[0,1,-T],[T,0,-1],[T,0,1],[-T,0,-1],[-T,0,1]];
const BASE_F=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],
  [3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
const unit=v=>{const n=Math.hypot(v[0],v[1],v[2]);return [v[0]/n,v[1]/n,v[2]/n];};
const cache=new Map();

export function sphere(level){
  if(!Number.isInteger(level)||level<0||level>7) throw Error('level must be an integer from 0 to 7');
  if(cache.has(level)) return cache.get(level);
  let faces=BASE_F.map(f=>f.slice());
  const verts=BASE_V.map(unit);
  for(let l=0;l<level;l++){
    const keys=new Set();
    for(const f of faces) for(let i=0;i<3;i++){
      const a=f[i],b=f[(i+2)%3];
      keys.add(Math.min(a,b)*2097152+Math.max(a,b));
    }
    const sorted=[...keys].sort((x,y)=>x-y);
    const mid=new Map();
    let next=faces.length/2+2;
    for(const k of sorted){
      const a=Math.floor(k/2097152),b=k%2097152;
      mid.set(k,next++);
      const p=verts[a],q=verts[b];
      verts.push(unit([p[0]+q[0],p[1]+q[1],p[2]+q[2]]));
    }
    const m=(a,b)=>mid.get(Math.min(a,b)*2097152+Math.max(a,b));
    const out=[];
    for(const [a,b,c] of faces){
      const x=m(a,b),y=m(b,c),z=m(c,a);
      out.push([a,x,z],[b,y,x],[c,z,y],[x,y,z]);
    }
    faces=out;
  }
  const neighbors=adjacency(faces);
  const slots=seamSlots(faces);
  const centres=faces.map(([a,b,c])=>unit([verts[a][0]+verts[b][0]+verts[c][0],verts[a][1]+verts[b][1]+verts[c][1],verts[a][2]+verts[b][2]+verts[c][2]]));
  const result={level,faces,verts,neighbors,slots,centres,homes:faces.length,corners:verts.length,seams:faces.length*3/2};
  cache.set(level,result);
  return result;
}

export function adjacency(faces){
  const sides=new Map();
  faces.forEach((f,i)=>{for(let s=0;s<3;s++) sides.set(f[s]*4194304+f[(s+1)%3],i);});
  return faces.map(f=>[0,1,2].map(s=>sides.get(f[(s+1)%3]*4194304+f[s])));
}

// Seam of each side of each home: seams are the corner pairs in lexicographic order, as
// model/candidate_laws/chime/memory.py numbers them. Side s of home i joins corners
// faces[i][s] and faces[i][s+1] and faces neighbors[i][s].
export function seamSlots(faces){
  const keys=new Set();
  for(const f of faces) for(let s=0;s<3;s++){const a=f[s],b=f[(s+1)%3];keys.add(Math.min(a,b)*4194304+Math.max(a,b));}
  const index=new Map([...keys].sort((x,y)=>x-y).map((k,i)=>[k,i]));
  return faces.map(f=>[0,1,2].map(s=>{const a=f[s],b=f[(s+1)%3];return index.get(Math.min(a,b)*4194304+Math.max(a,b));}));
}

// Contacts from one home: the number of versions a record needs to reach it.
export function distances(neighbors,from){
  const d=new Int32Array(neighbors.length).fill(-1);
  d[from]=0;
  const queue=[from];
  for(let q=0;q<queue.length;q++){
    const i=queue[q];
    for(const j of neighbors[i]) if(j>=0&&d[j]<0){d[j]=d[i]+1;queue.push(j);}
  }
  return d;
}
