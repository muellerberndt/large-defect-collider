import {sphereFrame} from './sphere-frame.js';

export const icosahedron={vertices:sphereFrame.vertices,faces:sphereFrame.faces};
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
const child=(v,d)=>{
  const [a,b,c]=v,ab=unit(add(a,b)),bc=unit(add(b,c)),ca=unit(add(c,a));
  return [[a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]][d];
};

export function refinedFace(rootFace, digits=[]) {
  if (!Number.isInteger(rootFace) || rootFace<0 || rootFace>=20 ||
      digits.some(d=>!Number.isInteger(d)||d<0||d>3)) throw new Error('Invalid native face address.');
  let tri=icosahedron.faces[rootFace].map(i=>icosahedron.vertices[i]);
  for(const d of digits) tri=child(tri,d);
  return tri;
}
