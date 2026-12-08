// The field on a complete sphere, in exact rational arithmetic.
//
// Chart. The chart of an observer of a complete sphere is built from the wiring and the settlement words of the
// whole sphere, and no single observer holds it. Its owners are the observers of the enrolled component of that
// observer. Its seams are the enrolled gateways between them. Its faces are the regions of the screen that the
// seams enclose. The native wiring has one face per orbit of the dart map
// (a, s) -> (peer(a, s), (back(a, s) + 1) mod 3): hexagons and twelve pentagons. A chart face joins the native
// faces that meet across a gateway that is no seam of the chart. Such a gateway is abstained, or it is enrolled
// between two owners outside the component. The area of a face is its number of native corners over six. The
// native weights are inputs: a hexagon has area 1, the weight of the registered step, and a pentagon 5/6 by
// declaration. A joined face adds the areas of its native faces.
//
// Orientation. The dart (a, s) is gateway slot s of owner a, read from a toward its peer. The dart walk of a
// face follows its boundary with the face on the left, in the orientation of the screen in which the slots
// 0, 1, 2 of every owner run clockwise. In the layout of whole-sphere.js that is the screen seen from its
// centre. Seam i joins owners a < b and stores the reading from a toward b.
// C[i][f] = +1 for the face that holds the dart from a to b, the face on the left of a -> b, and -1 for the
// face on the right. A seam with one face on both sides is a bridge and has a zero row: it holds a reading that
// the step leaves unchanged. An enrolled gateway outside the component is no seam of the chart. (C^T E)_f is
// the sum of the readings along the dart walk of f: the circulation of E around f. D[a][i] = +1 at the smaller
// owner of seam i and -1 at the larger, so (D E)_a is the sum of the outward readings of owner a, and D C = 0.
//
// Field. E holds one rational per seam, in thirds of e. b holds one rational per face, the magnetic reading
// per unit area. The flux of a face is A_f b_f. One step with h is
//     b'_f = b_f - (h / A_f) (C^T E)_f ,     E' = E + h C b' ,
// and the inverse step undoes it exactly. On a chart of elementary hexagons this is the registered step of
// ElectricField. ElectricField.step weighs a pentagon 1, and PatchField.step of the registered replays weighs a
// joined face 1: both are other maps than this area-weighted step. A face step is one update of the declared
// chart and no reading of a clock. The form Q = E^T E + b^T A b - h b^T C^T E is no calibrated energy.
//
// Two charts. The fully enrolled chart of a sphere refines every chart of that sphere. `refinement` gives the
// two maps, `embed` reads a field of a chart on the fine chart and `project` reads it back. `stepColumns`
// gives the one-step map on the readings (seam readings, then face fluxes) as exact columns.
import {rational} from './electric-field.js';
import {nativeRegion,settle} from './native-settlement.js';

export const fieldLevels={min:1,max:8};
const THIRD=rational(1,3),ONE=rational(1);
const gcd=(a,b)=>{if(a<0n)a=-a;if(b<0n)b=-b;while(b){const t=a%b;a=b;b=t;}return a;};
const fraction=(n,d)=>{const g=Number(gcd(BigInt(n),BigInt(d)));return d===g?String(n/g):n/g+'/'+d/g;};

// ---------- The chart ----------
// The chart of the observer on any wiring with three reciprocal gateway slots per owner. `enrolled` holds one
// byte per dart. merge = true joins native faces across every gateway that is no seam. Two controls:
// merge = 'abstained' joins across abstained gateways alone and leaves a face of its own inside every ring of
// enrolled gateways outside the component; merge = false keeps every native face.
export function chartFromWiring({owners:n,peers,back,enrolled,observer=0,merge=true}){
  const darts=3*n;
  if(merge!==true&&merge!==false&&merge!=='abstained')throw Error('The merge rule is true, false or abstained.');
  if(!Number.isInteger(n)||n<1||peers.length!==darts||back.length!==darts||enrolled.length!==darts)throw Error('A wiring names three gateways per owner.');
  if(!Number.isInteger(observer)||observer<0||observer>=n)throw Error('The observer lies outside the wiring.');
  for(let d=0;d<darts;d++){
    const a=(d-d%3)/3,b=peers[d],t=back[d];
    if(!(b>=0&&b<n&&t<3)||b===a||peers[3*b+t]!==a||back[3*b+t]!==d%3||!enrolled[d]!==!enrolled[3*b+t])throw Error('A gateway of the wiring is not reciprocal.');
    if(d%3===2&&(peers[d]===peers[d-1]||peers[d]===peers[d-2]||peers[d-1]===peers[d-2]))throw Error('Two gateways join one pair of owners.');
  }
  // The enrolled component of the observer.
  const inside=new Uint8Array(n),queue=new Int32Array(n);
  let V=0;
  inside[observer]=1;queue[V++]=observer;
  for(let head=0;head<V;head++)for(let d=3*queue[head],end=d+3;d<end;d++)if(enrolled[d]&&!inside[peers[d]]){inside[peers[d]]=1;queue[V++]=peers[d];}
  const owners=new Int32Array(V);
  for(let a=0,i=0;a<n;a++)if(inside[a])owners[i++]=a;
  // Seams: the enrolled gateways a < b of the component, by owner and slot.
  const seamOfDart=new Int32Array(darts).fill(-1);
  let E=0,foreign=0;
  for(let d=0;d<darts;d++){
    if(!enrolled[d])continue;
    const a=(d-d%3)/3,b=peers[d];
    if(a>b)continue;
    if(inside[a])seamOfDart[d]=seamOfDart[3*b+back[d]]=E++;else foreign++;
  }
  const seamA=new Int32Array(E),seamB=new Int32Array(E),seamSlot=new Uint8Array(E);
  for(let d=0;d<darts;d++){const i=seamOfDart[d],a=(d-d%3)/3;if(i>=0&&a<peers[d]){seamA[i]=a;seamB[i]=peers[d];seamSlot[i]=d%3;}}
  // Native faces: the orbits of the dart map.
  const nativeOfDart=new Int32Array(darts).fill(-1),sizes=[];
  for(let start=0;start<darts;start++){
    if(nativeOfDart[start]>=0)continue;
    let d=start,size=0;
    while(nativeOfDart[d]<0){nativeOfDart[d]=sizes.length;size++;d=3*peers[d]+(back[d]+1)%3;}
    if(d!==start)throw Error('The dart map is no permutation.');
    sizes.push(size);
  }
  const natives=sizes.length,nativeSize=Int32Array.from(sizes);
  let pentagons=0,hexagons=0,split=0;
  for(const size of sizes){if(size===5)pentagons++;else if(size===6)hexagons++;}
  for(let d=0;d<darts;d++)if(nativeOfDart[d]===nativeOfDart[3*peers[d]+back[d]])split++;
  // Chart faces: join native faces across every gateway that is no seam of the chart. The count after the
  // abstained gateways alone is kept for comparison.
  const parent=Int32Array.from({length:natives},(_,i)=>i);
  const find=u=>{while(parent[u]!==u){parent[u]=parent[parent[u]];u=parent[u];}return u;};
  let groups=natives,abstainedGroups=natives;
  if(merge)for(const pass of merge===true?[0,1]:[0]){
    for(let d=0;d<darts;d++){
      if(seamOfDart[d]>=0||(pass?!enrolled[d]:enrolled[d]))continue;
      const u=find(nativeOfDart[d]),v=find(nativeOfDart[3*peers[d]+back[d]]);
      if(u!==v){parent[u]=v;groups--;}
    }
    if(!pass)abstainedGroups=groups;
  }
  // Faces are numbered by their lowest dart.
  const faceOfNative=new Int32Array(natives).fill(-1),rootFace=new Int32Array(natives).fill(-1),lowest=[];
  for(let d=0;d<darts;d++){
    const u=nativeOfDart[d];
    if(faceOfNative[u]>=0)continue;
    const root=find(u);
    if(rootFace[root]<0){rootFace[root]=lowest.length;lowest.push(d);}
    faceOfNative[u]=rootFace[root];
  }
  const F=lowest.length,firstDart=Int32Array.from(lowest),corners=new Int32Array(F),nativesIn=new Int32Array(F);
  for(let u=0;u<natives;u++){corners[faceOfNative[u]]+=nativeSize[u];nativesIn[faceOfNative[u]]++;}
  const left=new Int32Array(E),right=new Int32Array(E);
  let bridges=0;
  for(let i=0;i<E;i++){
    const d=3*seamA[i]+seamSlot[i];
    left[i]=faceOfNative[nativeOfDart[d]];right[i]=faceOfNative[nativeOfDart[3*peers[d]+back[d]]];
    if(left[i]===right[i])bridges++;
  }
  return {level:null,seed:null,enrollment:'supplied',sphereOwners:n,observer,owners,inside,peers,back,enrolled,
    seamA,seamB,seamSlot,seamOfDart,left,right,bridges,faces:F,corners,nativesIn,firstDart,
    natives,nativeOfDart,nativeSize,faceOfNative,pentagons,hexagons,dartsWithOneNativeFace:split,
    foreignGateways:foreign,abstainedGroups,merged:merge};
}

// The chart of observer 0 on the complete sphere of a level. The registered seed is the default. With
// full = true every gateway is enrolled and the seed plays no part. `merge` selects a control rule.
export function sphereChart({level,seed,full=false,merge=true}={}){
  if(!Number.isInteger(level)||level<fieldLevels.min||level>fieldLevels.max)throw Error('The sphere field covers the complete spheres of level '+fieldLevels.min+' to '+fieldLevels.max+'.');
  const region=nativeRegion({level,seed}),darts=3*region.owners,enrolled=new Uint8Array(darts);
  if(full)enrolled.fill(1);
  else{
    const {words}=settle(region);
    for(let d=0;d<darts;d++){
      const status=words[d]>>4;
      if(status!==0&&status!==1&&status!==3)throw Error('A gateway of the sphere carries no service word.');
      enrolled[d]=status===3?0:1;
    }
  }
  const chart=chartFromWiring({owners:region.owners,peers:region.peers,back:region.back,enrolled,merge});
  return Object.assign(chart,{level,seed:full?null:String(region.seed),enrollment:full?'full':'seeded'});
}

// The owners around an elementary face, in the order of its dart walk. An elementary face is one native
// face, and every gateway around it is a seam.
export function faceCycle(chart,f){
  if(!(f>=0&&f<chart.faces)||chart.restricted||chart.nativesIn[f]!==1)throw RangeError('The face is no elementary face of the chart.');
  const {peers,back,firstDart}=chart,cycle=[];
  for(let d=firstDart[f];;){
    cycle.push((d-d%3)/3);
    d=3*peers[d]+(back[d]+1)%3;
    if(d===firstDart[f])return cycle;
  }
}

// The same seams with a chosen set of faces. A seam keeps its index. A side whose face is left out reads -1
// and takes no part in a step.
export function restrictFaces(chart,faces){
  const keep=new Int32Array(chart.faces).fill(-1),list=Int32Array.from(new Set(faces)).sort();
  list.forEach((f,i)=>{if(!(f>=0&&f<chart.faces))throw RangeError('Missing face');keep[f]=i;});
  const pick=side=>side.map(f=>f<0?-1:keep[f]);
  return {...chart,enrollment:chart.enrollment+', '+list.length+' faces',faces:list.length,left:pick(chart.left),right:pick(chart.right),
    corners:list.map(f=>chart.corners[f]),nativesIn:list.map(f=>chart.nativesIn[f]),firstDart:list.map(f=>chart.firstDart[f]),parentFaces:list,restricted:true};
}

// Face-to-seam lists, the exact reciprocal areas and the stability bound of a chart, built once per chart.
const topologies=new WeakMap();
function topology(chart){
  let t=topologies.get(chart);
  if(t)return t;
  const {left,right,corners}=chart,F=chart.faces,S=left.length,start=new Int32Array(F+1);
  for(let i=0;i<S;i++)if(left[i]!==right[i]){if(left[i]>=0)start[left[i]+1]++;if(right[i]>=0)start[right[i]+1]++;}
  for(let f=0;f<F;f++)start[f+1]+=start[f];
  const seam=new Int32Array(start[F]),sign=new Int8Array(start[F]),fill=start.slice(0,F);
  for(let i=0;i<S;i++)if(left[i]!==right[i]){
    if(left[i]>=0){seam[fill[left[i]]]=i;sign[fill[left[i]]++]=1;}
    if(right[i]>=0){seam[fill[right[i]]]=i;sign[fill[right[i]]++]=-1;}
  }
  // 1 / A_f = 6 / corners_f = up_f / down_f in lowest terms, on the common denominator `lcm` of the chart.
  const up=new Array(F),down=new Array(F);
  let lcm=1n;
  for(let f=0;f<F;f++){
    if(!(corners[f]>0))throw RangeError('A face needs a positive area.');
    const k=BigInt(corners[f]),g=gcd(6n,k);
    up[f]=6n/g;down[f]=k/g;lcm=lcm/gcd(lcm,down[f])*down[f];
  }
  t={start,seam,sign,lcm,weight:up.map((u,f)=>u*(lcm/down[f])),bound:stabilityBound(chart)};
  topologies.set(chart,t);
  return t;
}

// Ring distance on the chart: two faces are one ring apart when they share a seam. Returns the distance of
// every face from the nearest source face, -1 where no path of shared seams leads.
export function faceRings(chart,sources){
  const {start,seam}=topology(chart),{left,right}=chart,ring=new Int32Array(chart.faces).fill(-1),queue=[];
  for(const f of sources){if(!(f>=0&&f<chart.faces))throw RangeError('Missing face');if(ring[f]<0){ring[f]=0;queue.push(f);}}
  for(let head=0;head<queue.length;head++){
    const f=queue[head];
    for(let k=start[f];k<start[f+1];k++){
      const i=seam[k],g=left[i]===f?right[i]:left[i];
      if(g>=0&&ring[g]<0){ring[g]=ring[f]+1;queue.push(g);}
    }
  }
  return ring;
}

// The fully enrolled chart `fine` of a sphere refines every chart of that sphere: each seam of the chart is
// one seam of `fine` and each face of `fine` lies in one face of the chart. Returns the seam of `fine` for
// every seam of the chart, the face of the chart for every face of `fine`, and the seams of `fine` that are no
// seam of the chart.
export function refinement(chart,fine){
  const n=chart.sphereOwners;
  if(chart.restricted||fine.restricted||fine.sphereOwners!==n||2*fine.seamA.length!==3*n||fine.faces!==fine.natives)throw Error('The fine chart enrols every gateway of the sphere.');
  for(let d=0;d<3*n;d++)if(fine.peers[d]!==chart.peers[d]||fine.back[d]!==chart.back[d])throw Error('The two charts read different spheres.');
  const seam=Int32Array.from(chart.seamA,(a,i)=>fine.seamOfDart[3*a+chart.seamSlot[i]]);
  const face=Int32Array.from(fine.firstDart,d=>chart.faceOfNative[chart.nativeOfDart[d]]);
  const held=new Uint8Array(fine.seamA.length),off=[];
  for(const g of seam)held[g]=1;
  for(let g=0;g<held.length;g++)if(!held[g])off.push(g);
  return {seam,face,off:Int32Array.from(off)};
}

// The stability guard of a chart, exact. A face with k native corners has area k/6 and at most k boundary
// seams, so C^T C <= 12 A. `gershgorin` is the exact row bound max_f 2 seams_f / A_f on the eigenvalues of
// A^-1 C^T C, and a step h is admitted when h^2 gershgorin < 4. The guard is sufficient and not necessary: the
// corner identity 18 A - 2 C^T C = T^T T gives C^T C <= 9 A on every chart, so every h < 2/3 is stable.
export function stabilityBound(chart){
  const {left,right,corners}=chart,F=chart.faces,seams=new Int32Array(F),sides=new Int32Array(F);
  for(let i=0;i<left.length;i++){
    const l=left[i],r=right[i];
    if(l>=0)sides[l]++;
    if(r>=0)sides[r]++;
    if(l!==r){if(l>=0)seams[l]++;if(r>=0)seams[r]++;}
  }
  const worst=count=>{
    let f=0,ties=0;
    for(let g=0;g<F;g++){
      const order=count[g]*corners[f]-count[f]*corners[g];
      if(order>0){f=g;ties=1;}else if(order===0)ties++;
    }
    return {face:f,count:count[f],corners:corners[f],ratio:rational(count[f],corners[f]),faces:ties};
  };
  const bySeams=worst(seams),bySides=worst(sides),gershgorin=rational(12*bySeams.count,bySeams.corners);
  return {seamsPerCorner:bySeams,sidesPerCorner:bySides,gershgorin,theorem:12,
    admits:h=>gershgorin.n*h.n*h.n<4n*gershgorin.d*h.d*h.d};
}

// ---------- The canonical export and the digest ----------
function* listed(count,item){
  for(let i=0;i<count;i+=4096){
    const part=[];
    for(let j=i,end=Math.min(count,i+4096);j<end;j++)part.push(item(j));
    yield (i?',':'')+part.join(',');
  }
}
// The chart as JSON text, in pieces. The text is ASCII and the same on every platform.
export function* chartExportChunks(chart){
  const {owners,seamA,seamB,left,right,corners}=chart,S=seamA.length;
  yield '{\n"schema":"ldc.sphere-chart.v1",\n"level":'+JSON.stringify(chart.level)+',\n"seed":'+JSON.stringify(chart.seed)+',\n"enrollment":'+JSON.stringify(chart.enrollment)+
    ',\n"observer":'+chart.observer+',\n"sphere_owners":'+chart.sphereOwners+
    ',\n"convention":"Seam i joins owners a < b and stores the reading from a toward b. seam_faces[i] = [left, right]: the face that holds the dart from a to b and the face that holds the dart from b to a. C[i][left] = seam_sign[i] and C[i][right] = -seam_sign[i]. seam_sign 0 marks a bridge, whose row of C is zero. areas[f] = corners[f]/6."'+
    ',\n"owners":[';
  yield* listed(owners.length,i=>owners[i]);
  yield '],\n"seams":[';
  yield* listed(S,i=>'['+seamA[i]+','+seamB[i]+']');
  yield '],\n"seam_faces":[';
  yield* listed(S,i=>'['+left[i]+','+right[i]+']');
  yield '],\n"seam_sign":[';
  yield* listed(S,i=>left[i]===right[i]?0:1);
  yield '],\n"areas":[';
  yield* listed(chart.faces,f=>'"'+fraction(corners[f],6)+'"');
  yield '],\n"corners":[';
  yield* listed(chart.faces,f=>corners[f]);
  yield ']\n}\n';
}
export const chartExport=chart=>JSON.parse([...chartExportChunks(chart)].join(''));

const ROUND=Uint32Array.from([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
// SHA-256 of ASCII text given in pieces, as hexadecimal.
export function sha256(chunks){
  const H=Uint32Array.from([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]),W=new Uint32Array(64),block=new Uint8Array(64);
  let fill=0,length=0;
  const compress=()=>{
    for(let i=0;i<16;i++)W[i]=block[4*i]<<24|block[4*i+1]<<16|block[4*i+2]<<8|block[4*i+3];
    for(let i=16;i<64;i++){
      const x=W[i-15],y=W[i-2];
      W[i]=W[i-16]+((x>>>7|x<<25)^(x>>>18|x<<14)^x>>>3)+W[i-7]+((y>>>17|y<<15)^(y>>>19|y<<13)^y>>>10);
    }
    let [a,b,c,d,e,f,g,h]=H;
    for(let i=0;i<64;i++){
      const t=h+((e>>>6|e<<26)^(e>>>11|e<<21)^(e>>>25|e<<7))+(e&f^~e&g)+ROUND[i]+W[i]|0;
      const u=((a>>>2|a<<30)^(a>>>13|a<<19)^(a>>>22|a<<10))+(a&b^a&c^b&c)|0;
      h=g;g=f;f=e;e=d+t|0;d=c;c=b;b=a;a=t+u|0;
    }
    H[0]+=a;H[1]+=b;H[2]+=c;H[3]+=d;H[4]+=e;H[5]+=f;H[6]+=g;H[7]+=h;
  };
  const push=byte=>{block[fill++]=byte;if(fill===64){compress();fill=0;}};
  for(const chunk of chunks)for(let i=0;i<chunk.length;i++){
    const code=chunk.charCodeAt(i);
    if(code>127)throw RangeError('The digest reads ASCII text.');
    push(code);length++;
  }
  push(128);
  while(fill!==56)push(0);
  const high=Math.floor(length/2**29),low=length*8>>>0;
  for(const word of [high,low])for(const shift of [24,16,8,0])push(word>>>shift&255);
  return Array.from(H,word=>word.toString(16).padStart(8,'0')).join('');
}

// Counts of a chart and the SHA-256 of its canonical export.
export function chartDigest(chart){
  const {corners,sphereOwners:n}=chart,V=chart.owners.length,E=chart.seamA.length,F=chart.faces,tally=new Map();
  let sum=0,largest=0;
  for(let f=0;f<F;f++){tally.set(corners[f],(tally.get(corners[f])??0)+1);sum+=corners[f];if(corners[f]>corners[largest])largest=f;}
  // The rank of C is the number of faces less the number of classes of faces joined by shared seams.
  const {start,seam}=topology(chart),{left,right}=chart,seen=new Uint8Array(F),stack=[];
  let classes=0;
  for(let first=0;first<F;first++){
    if(seen[first])continue;
    classes++;seen[first]=1;stack.push(first);
    while(stack.length){
      const f=stack.pop();
      for(let k=start[f];k<start[f+1];k++){
        const i=seam[k],g=left[i]===f?right[i]:left[i];
        if(g>=0&&!seen[g]){seen[g]=1;stack.push(g);}
      }
    }
  }
  return {level:chart.level,seed:chart.seed,enrollment:chart.enrollment,observer:chart.observer,sphere_owners:n,owners_outside:n-V,
    V,E,F,euler:V-E+F,bridges:chart.bridges,rank_C:F-classes,face_classes_joined_by_seams:classes,
    native_faces:chart.natives,native_pentagons:chart.pentagons,native_hexagons:chart.hexagons,darts_with_one_native_face:chart.dartsWithOneNativeFace,
    enrolled_gateways_outside:chart.foreignGateways,groups_after_abstained_gateways:chart.abstainedGroups,
    area_sum:fraction(sum,6),half_the_owners:fraction(n,2),
    faces_by_area:[...tally].sort((x,y)=>x[0]-y[0]).map(([k,count])=>[fraction(k,6),count]),
    largest_face:{corners:corners[largest]??0,area:F?fraction(corners[largest],6):'0'},
    sha256:sha256(chartExportChunks(chart))};
}

// ---------- The field ----------
// All readings share one denominator: E_i = E[i]/den and b_f = b[f]/den with whole numerators, and den is the
// least common denominator of the field.
export class SphereField{
  constructor(chart){
    this.chart=chart;this.den=1n;
    this.E=new Array(chart.left.length).fill(0n);
    this.b=new Array(chart.faces).fill(0n);
  }
  clone(){const copy=new SphereField(this.chart);copy.den=this.den;copy.E=this.E.slice();copy.b=this.b.slice();return copy;}
  equals(other){return other.chart===this.chart&&other.den===this.den&&this.E.every((x,i)=>x===other.E[i])&&this.b.every((x,f)=>x===other.b[f]);}
  #reduce(){
    let g=this.den;
    for(const list of [this.E,this.b])for(let i=0;i<list.length&&g!==1n;i++)if(list[i])g=gcd(g,list[i]);
    if(g===1n)return this;
    for(const list of [this.E,this.b])for(let i=0;i<list.length;i++)if(list[i])list[i]/=g;
    this.den/=g;
    return this;
  }
  #scale(m){
    if(m===1n)return;
    for(const list of [this.E,this.b])for(let i=0;i<list.length;i++)if(list[i])list[i]*=m;
    this.den*=m;
  }
  // Set the whole field from rationals. A missing entry is zero.
  load(E=[],b=[]){
    let den=1n;
    for(const list of [E,b])for(const x of list)if(x)den=den/gcd(den,x.d)*x.d;
    this.den=den;
    this.E=Array.from(this.E,(_,i)=>E[i]?E[i].n*(den/E[i].d):0n);
    this.b=Array.from(this.b,(_,f)=>b[f]?b[f].n*(den/b[f].d):0n);
    return this.#reduce();
  }
  #add(list,index,value){
    if(!Number.isInteger(index)||index<0||index>=list.length)throw RangeError(list===this.E?'Missing registered seam':'Missing face');
    this.#scale(value.d/gcd(this.den,value.d));
    list[index]+=value.n*(this.den/value.d);
    return this.#reduce();
  }
  // A commissioned kick: add `value` to the magnetic reading per unit area of face f, or to the reading of
  // seam i from its smaller owner toward its larger.
  kickFace(f,value=ONE){return this.#add(this.b,f,value);}
  kickSeam(i,value=ONE){return this.#add(this.E,i,value);}
  seam(i){return rational(this.E[i],this.den);}
  face(f){return rational(this.b[f],this.den);}
  flux(f){return rational(this.b[f]*BigInt(this.chart.corners[f]),6n*this.den);}
  // The outward reading of owner a toward owner b. The far end reads the opposite.
  read(a,b){
    const {peers,seamOfDart}=this.chart;
    for(let d=3*a;d<3*a+3;d++)if(peers[d]===b&&seamOfDart[d]>=0)return rational(a<b?this.E[seamOfDart[d]]:-this.E[seamOfDart[d]],this.den);
    throw RangeError('Missing registered seam');
  }
  #circulation(t,f){
    let sum=0n;
    for(let k=t.start[f];k<t.start[f+1];k++)sum+=t.sign[k]>0?this.E[t.seam[k]]:-this.E[t.seam[k]];
    return sum;
  }
  circulation(f){return rational(this.#circulation(topology(this.chart),f),this.den);}
  // b_f -= (h / A_f) (C^T E)_f for h = p/q.
  #kick(p,q,t){
    const scale=q*t.lcm,{E,b}=this;
    for(let f=0;f<b.length;f++){
      const turn=this.#circulation(t,f);
      b[f]=b[f]*scale-(turn?p*t.weight[f]*turn:0n);
    }
    for(let i=0;i<E.length;i++)if(E[i])E[i]*=scale;
    this.den*=scale;
  }
  // E_i += h (b_left - b_right) for h = p/q.
  #drift(p,q){
    const {E,b}=this,{left,right}=this.chart;
    for(let i=0;i<E.length;i++){
      const l=left[i],r=right[i];
      E[i]=E[i]*q+(l===r?0n:p*((l<0?0n:b[l])-(r<0?0n:b[r])));
    }
    for(let f=0;f<b.length;f++)if(b[f])b[f]*=q;
    this.den*=q;
  }
  #admit(h){
    if(!(h&&typeof h.n==='bigint'&&typeof h.d==='bigint'&&h.d>0n))throw TypeError('The step is an exact rational.');
    const t=topology(this.chart);
    if(!t.bound.admits(h))throw Error('The face step lacks a strict stability bound on this chart.');
    return t;
  }
  // The two halves of a step. The magnetic kick changes b alone and the electric drift changes E alone.
  magneticKick(h=THIRD){this.#kick(h.n,h.d,this.#admit(h));return this.#reduce();}
  electricDrift(h=THIRD){this.#admit(h);this.#drift(h.n,h.d);return this.#reduce();}
  // One step, or its exact inverse: the drift undone, then the kick undone.
  step(h=THIRD,inverse=false){
    const t=this.#admit(h);
    if(inverse){this.#drift(-h.n,h.d);this.#kick(-h.n,h.d,t);}
    else{this.#kick(h.n,h.d,t);this.#drift(h.n,h.d);}
    return this.#reduce();
  }
  // The embedding of this field into the fully enrolled chart of the same sphere: a seam keeps its reading,
  // every other gateway reads zero and each fine face takes the b of the face that holds it.
  embed(fine,map=refinement(this.chart,fine)){
    const out=new SphereField(fine);
    out.den=this.den;
    map.seam.forEach((g,i)=>{out.E[g]=this.E[i];});
    out.b=Array.from(map.face,f=>this.b[f]);
    return out;
  }
  // The projection of this field of the fully enrolled chart onto a chart of the same sphere: a seam keeps
  // its reading and a face takes the flux sum of its fine faces over its area, b_F = sum_f A_f b_f / A_F.
  // `stray` counts the gateways off the chart whose nonzero reading the projection drops.
  project(chart,map=refinement(chart,this.chart)){
    const out=new SphereField(chart),fine=this.chart,flux=new Array(chart.faces).fill(0n);
    let common=1n,stray=0;
    for(const k of chart.corners){const c=BigInt(k);common=common/gcd(common,c)*c;}
    for(let f=0;f<fine.faces;f++)if(this.b[f])flux[map.face[f]]+=BigInt(fine.corners[f])*this.b[f];
    out.den=this.den*common;
    out.E=Array.from(map.seam,g=>this.E[g]*common);
    out.b=flux.map((sum,f)=>sum*(common/BigInt(chart.corners[f])));
    for(const g of map.off)if(this.E[g])stray++;
    return {field:out.#reduce(),stray};
  }
  // (D E)_a for every owner of the chart, in the order of chart.owners: the sum of its outward readings.
  gauss(){
    const {seamA,seamB,owners}=this.chart,sum=new Map();
    for(let i=0;i<this.E.length;i++){
      if(!this.E[i])continue;
      sum.set(seamA[i],(sum.get(seamA[i])??0n)+this.E[i]);
      sum.set(seamB[i],(sum.get(seamB[i])??0n)-this.E[i]);
    }
    return Array.from(owners,a=>rational(sum.get(a)??0n,this.den));
  }
  // Q = E^T E + b^T A b - h b^T C^T E, conserved by every step with the same h.
  form(h=THIRD){
    const t=topology(this.chart),{corners}=this.chart;
    let electric=0n,magnetic=0n,cross=0n;
    for(const x of this.E)if(x)electric+=x*x;
    for(let f=0;f<this.b.length;f++)if(this.b[f]){magnetic+=BigInt(corners[f])*this.b[f]*this.b[f];cross+=this.b[f]*this.#circulation(t,f);}
    return rational(6n*h.d*electric+h.d*magnetic-6n*h.n*cross,6n*h.d*this.den*this.den);
  }
  // The sum of the fluxes of all faces, conserved by every step.
  totalFlux(){
    let sum=0n;
    for(let f=0;f<this.b.length;f++)if(this.b[f])sum+=BigInt(this.chart.corners[f])*this.b[f];
    return rational(sum,6n*this.den);
  }
  // The exact field as text: the denominator, the seam numerators and the face numerators.
  serialize(){return this.den+'|'+this.E.join(',')+'|'+this.b.join(',');}
  digest(){return sha256([this.serialize()]);}
}

// The one-step map on the readings of a chart: the S seam readings, then the F face fluxes. Column j lists
// the readings after one step from the unit reading j as [reading, rational] pairs in ascending order.
export function stepColumns(chart,h=THIRD,inverse=false){
  const S=chart.left.length,F=chart.faces,columns=[];
  for(let j=0;j<S+F;j++){
    const field=new SphereField(chart),column=[];
    if(j<S)field.kickSeam(j);else field.kickFace(j-S,rational(6,chart.corners[j-S]));
    field.step(h,inverse);
    for(let i=0;i<S;i++)if(field.E[i])column.push([i,field.seam(i)]);
    for(let f=0;f<F;f++)if(field.b[f])column.push([S+f,field.flux(f)]);
    columns.push(column);
  }
  return columns;
}
