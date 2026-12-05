import {icosahedron,refinedFace} from './sphere-geometry.js';

const levels={l2:2,l13:13,l202:202};
const top=new Map();
icosahedron.faces.forEach((face,id)=>{
  for(let slot=0;slot<3;slot++)top.set(face[slot]+'/'+face[(slot+1)%3],[BigInt(id),slot]);
});
const rootPorts=icosahedron.faces.map(face=>face.map((value,slot)=>top.get(face[(slot+1)%3]+'/'+value)));

export function fullNativeKey(board,address) {
  const level=levels[board];
  if(level==null||!/^[0-9]{1,160}$/.test(String(address))) throw new Error('Enter a full native decimal face address.');
  const key=BigInt(address);
  if(key>=20n<<(2n*BigInt(level)))throw new Error('The face address is outside the complete Level '+level+' sphere.');
  return key;
}

// The peer across gateway `slot` of face `face` on the complete sphere of this level, with the peer's slot.
export function portAt(level,face,slot) {
  if(!level) return rootPorts[Number(face)][slot];
  const prefix=face>>2n, child=Number(face&3n), base=prefix<<2n;
  if(child===3) return [base+BigInt((slot+1)%3),1];
  if(slot===1) return [base+3n,(child+2)%3];
  const parentPort=slot===0?child:(child+2)%3;
  const [neighbor,back]=portAt(level-1,prefix,parentPort);
  return [(neighbor<<2n)+BigInt(slot===0?(back+1)%3:back),slot===0?2:0];
}

export function wholeSpherePorts(board,address) {
  const key=fullNativeKey(board,address),level=levels[board];
  return [0,1,2].map(slot=>{
    const [neighbor,back]=portAt(level,key,slot);
    return {slot,offset:neighbor.toString(),reverse_slot:back,verified:true,
            coverage:'geometry',enrolled:null,peer_enrolled:null,service_rank:null,service_receipt:null};
  });
}

function digitsOf(level,key){
  const digits=Array(level);let part=key;
  for(let i=level-1;i>=0;i--){digits[i]=Number(part&3n);part>>=2n;}
  return [Number(part),digits];
}

// 448 fractional bits preserve over 240 binary digits beyond the L202 cell
// separation. The whole-sphere local chart is derived from the actual named
// curved cell corners, including neighborhoods that cross a base-face seam.
const unit=1n<<448n,scale=Number(unit);
function sqrt(n) {
  if(n<2n)return n;
  let x=1n<<BigInt((n.toString(2).length+1)>>1);
  while(true){const y=(x+n/x)>>1n;if(y>=x)return x;x=y;}
}
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const normalize=v=>{const n=sqrt(v[0]*v[0]+v[1]*v[1]+v[2]*v[2]);return v.map(x=>x*unit/n);};
const phi=(unit+sqrt(5n*unit*unit))/2n;
const raw=[[-unit,phi,0n],[unit,phi,0n],[-unit,-phi,0n],[unit,-phi,0n],[0n,-unit,phi],[0n,unit,phi],
           [0n,-unit,-phi],[0n,unit,-phi],[phi,0n,-unit],[phi,0n,unit],[-phi,0n,-unit],[-phi,0n,unit]].map(normalize);
const roots=icosahedron.faces.map(f=>f.map(i=>raw[i]));
const numeric=v=>v.map(x=>Number(x)/scale);
const unitVec=v=>{const n=Math.hypot(...v);return v.map(x=>x/n);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

function triangles(board) {
  const level=levels[board],cache=new Map();
  function get(depth,key) {
    if(!depth)return roots[Number(key)];
    const tagged=(1n<<BigInt(2*depth+5))|key;
    if(cache.has(tagged))return cache.get(tagged);
    const parent=key>>2n, [a,b,c]=get(depth-1,parent);
    const ab=normalize(add(a,b)),bc=normalize(add(b,c)),ca=normalize(add(c,a)),base=tagged&~3n;
    const children=[[a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]];
    children.forEach((v,i)=>cache.set(base+BigInt(i),v));
    return children[Number(key&3n)];
  }
  return key=>get(level,key);
}

export function fullSphereAddress(board,address) {
  const key=fullNativeKey(board,address),level=levels[board], [root_face,child_digits]=digitsOf(level,key);
  const vertices=level<45?refinedFace(root_face,child_digits):triangles(board)(key).map(numeric);
  const world=unitVec(add(add(vertices[0],vertices[1]),vertices[2]));
  return {address:key.toString(),root_face,child_digits,world,vertices,float_resolved:level<45};
}

export function placeWholeSphere(board,center,nodes) {
  const tri=triangles(board),origin=tri(BigInt(center)), level=levels[board];
  const centerVector=v=>normalize(add(add(v[0],v[1]),v[2]));
  const anchor=centerVector(origin),global=numeric(anchor);
  const aToB=origin[1].map((v,i)=>Number(v-origin[0][i])/scale);
  const localScale=Math.hypot(...aToB)/3;
  const xAxis=unitVec(aToB.map((v,i)=>v-dot(aToB,global)*global[i]));
  const yAxis=unitVec(cross(global,xAxis));
  const div=scale*localScale;
  for(const n of nodes) {
    const t=centerVector(tri(BigInt(n.offset))),d=t.map((v,i)=>Number(v-anchor[i])/div);
    const u=dot(d,xAxis),v=dot(d,yAxis),q=u*u+v*v;
    n.world=numeric(t);
    n.tangent=[u,v,-localScale*q/(1+Math.sqrt(Math.max(0,1-localScale*localScale*q)))];
  }
  const root=Number(BigInt(center)>>BigInt(level*2));
  return {root_face:root,world_anchor:global,basis_x:xAxis,basis_y:yAxis,local_scale:localScale,
          chart_mode:level<45?'unit_sphere':'tangent_chart',
          position_scope:'Native outward icosahedron with normalized edge-midpoint subdivision. Tangent positions subtract the selected cell center at 448-bit fixed-point precision before rounding.',
          curvature_scope:'Magnified tangent units use one third of the selected triangle’s AB chord. The normal component retains sphere curvature in those same units.'};
}
