import {sphereFrame} from './sphere-frame.js';

export const icosahedron={vertices:sphereFrame.vertices,faces:sphereFrame.faces};
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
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

export function sphereAddress(board,offset) {
  if (!Object.hasOwn(sphereFrame.boards,board)) throw new Error('Unknown sphere level.');
  const frame=sphereFrame.boards[board];
  if (!Number.isSafeInteger(offset)||offset<0||offset>=4**frame.depth) throw new Error('Station offset is outside the chart.');
  const full=BigInt(frame.address_base)+BigInt(offset), prefix=full>>BigInt(2*frame.level);
  const digits=[];
  for(let i=frame.level-1;i>=0;i--) digits.push(Number((full>>BigInt(2*i))&3n));
  // Level 202 cells are approximately 1e-61 radians wide. Rounding a
  // common direction to Float64 is meaningful; rounding distinct corners is not.
  const precise=frame.level<45;
  const vertices=precise?refinedFace(Number(prefix),digits):[frame.world_anchor,frame.world_anchor,frame.world_anchor];
  return {address:full.toString(),root_face:Number(prefix),child_digits:digits,world:precise?unit(add(add(vertices[0],vertices[1]),vertices[2])):frame.world_anchor,
          vertices,float_resolved:precise};
}

function deepCoordinates(frame,p) {
  const den=3*2**frame.depth;
  const delta=[p.x,p.y,p.z];
  return [0,1].map(j=>delta.reduce((sum,v,i)=>sum+v*frame.ancestor_uv[i][j],0)/den);
}

export function placeSlice(board,center,nodes) {
  const frame=sphereFrame.boards[board],anchor=sphereAddress(board,center).world;
  const source=nodes.find(n=>n.offset===center);
  if (!source) throw new Error('Slice does not contain its requested native center.');
  const resolved=board==='l13',scale=frame.local_scale;
  // Reproject the fixed ancestor AB direction onto the tangent plane at the
  // selected center. Even the local Level 13 fallback follows true geodesic midpoints.
  const ex=unit(sub(frame.basis_x,anchor.map(v=>v*dot(frame.basis_x,anchor))));
  const ey=unit(cross(anchor,ex)),origin=deepCoordinates(frame,source);
  for(const node of nodes) {
    const world=resolved?sphereAddress(board,node.offset).world:frame.world_anchor;
    const rel=resolved?sub(world,anchor):null, deep=resolved?null:deepCoordinates(frame,node);
    const u=resolved?dot(rel,ex)/scale:deep[0]-origin[0];
    const v=resolved?dot(rel,ey)/scale:deep[1]-origin[1];
    // Exact identity for the near hemisphere. Rearranging sqrt(1-h²)-1
    // preserves its tiny signed curvature displacement in native local units.
    const q=u*u+v*v, w=-scale*q/(1+Math.sqrt(Math.max(0,1-scale*scale*q)));
    node.world=world; node.tangent=[u,v,w];
  }
  return {root_face:frame.root_face,world_anchor:anchor,basis_x:ex,basis_y:ey,local_scale:scale,
          chart_mode:resolved?'unit_sphere':'tangent_chart',position_scope:resolved
            ?'Native radial midpoints and normalized cell centers on the unit icosphere.'
            :'Absolute centers round to one unit direction. This enlarged tangent chart uses the Level 186 native ancestor frame evaluated at 145 and 175 decimal digits.',
          curvature_scope:'Tangent u and v and the signed normal offset w are in the same magnified units. One local unit equals local_scale unit-sphere radii; world and chart coordinates describe the screen carrier.'};
}

export function nativeOffset(board, value) {
  if (!Object.hasOwn(sphereFrame.boards,board)) throw new Error('Unknown sphere level.');
  const frame=sphereFrame.boards[board], text=String(value);
  if (!/^[0-9]{1,160}$/.test(text)) throw new Error('Use a complete decimal native station address or offset.');
  let n=BigInt(text); const width=BigInt(4**frame.depth);
  if(n>=width) n-=BigInt(frame.address_base);
  if(n<0n||n>=width) throw new Error('Station is outside the archived native chart.');
  return Number(n);
}
