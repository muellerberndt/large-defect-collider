// Rational seam flux in thirds of e. Integral operations and repeated face steps
// share this representation, including when a face step produces a fine fraction.
export function rational(value, denominator = 1n) {
  let numerator = BigInt(value), divisor = BigInt(denominator);
  if (divisor === 0n) throw new RangeError('Zero denominator');
  if (divisor < 0n) { numerator = -numerator; divisor = -divisor; }
  let a = numerator < 0n ? -numerator : numerator, b = divisor;
  while (b) [a,b] = [b,a%b];
  return Object.freeze({n:numerator/a,d:divisor/a});
}
const zero=rational(0);
const add=(a,b)=>rational(a.n*b.d+b.n*a.d,a.d*b.d);
const negate=a=>rational(-a.n,a.d);
const multiply=(a,b)=>rational(a.n*b.n,a.d*b.d);
export const showFraction = a => a.d===1n ? String(a.n) : a.n+'/'+a.d;
const ops={repair:0,exchange:1,withhold:2};
export function materialTerms(kernel,operation,left,right) {
  if(!Object.hasOwn(ops,operation) || ![left,right].every(n=>Number.isInteger(n)&&n>=0&&n<7))
    throw new RangeError('Unknown native comparison or material stock');
  const code=ops[operation], n=kernel.electric_term_count(code,left,right);
  if(n!==1 && n!==4)throw new Error('Native material operation refused');
  return Array.from({length:n},(_,branch)=>{
    const read=field=>kernel.electric_term_value(code,left,right,branch,field);
    const coin=read(3);
    return {left:read(0),right:read(1),amplitudeHalves:read(2),
      coin:coin<0?null:coin,collar:coin<0?null:read(4),changeThirds:read(5)};
  });
}
function address(value) {
  if(typeof value==='number'&&!Number.isSafeInteger(value))throw new RangeError('Lossy native address');
  if(!/^\d+$/.test(String(value)))throw new RangeError('Invalid native address');
  return BigInt(value);
}
function direction(a,b){
  a=address(a);b=address(b);
  if(a===b)throw new RangeError('A seam needs two distinct endpoints');
  return a<b?[a+'_'+b,1n]:[b+'_'+a,-1n];
}
export class ElectricField {
  constructor(edges,faces=[],initial=[]) {
    this.seams=new Map();
    for(const [a,b] of edges){
      const [key]=direction(a,b);
      if(this.seams.has(key))throw new Error('Duplicate native seam');
      this.seams.set(key,zero);
    }
    this.faces=new Map();
    for(const face of faces){
      const nodes=face.map(address);
      if(nodes.length<3 || new Set(nodes).size!==nodes.length)throw new Error('A face must be a simple cycle');
      const edges=nodes.map((a,i)=>direction(a,nodes[(i+1)%nodes.length]));
      if(edges.some(([key])=>!this.seams.has(key)))throw new Error('Unwired face');
      this.faces.set(nodes.join(','),{edges,magnetic:zero});
    }
    for(const [a,b,flux] of initial)this.write(a,b,flux);
  }
  read(a,b){
    const [key,s]=direction(a,b), flux=this.seams.get(key);
    if(flux===undefined)throw new RangeError('Missing registered seam');
    return s===1n?flux:negate(flux);
  }
  write(a,b,value){
    const [key,s]=direction(a,b);
    if(!this.seams.has(key))throw new RangeError('Missing registered seam');
    this.seams.set(key,rational(s*value.n,value.d));
  }
  compare(kernel,operation,stocks,a,b,branch){
    a=address(a);b=address(b);
    if(!stocks.has(a)||!stocks.has(b))throw new RangeError('Missing local stock');
    const before=[stocks.get(a),stocks.get(b)], fluxBefore=this.read(a,b);
    const terms=materialTerms(kernel,operation,...before);
    if(!Number.isInteger(branch)||branch<0||branch>=terms.length)throw new RangeError('Missing native branch');
    const term=terms[branch];
    const leftFlux=add(fluxBefore,rational(term.changeThirds));
    this.write(a,b,leftFlux);
    stocks.set(a,term.left); stocks.set(b,term.right);
    return {before,term,prior:fluxBefore,outward:leftFlux,peer:this.read(b,a)};
  }
  boundary(region){
    const inside=new Set(Array.from(region,address)),records=[];
    for(const [key,flux] of this.seams){
      const [a,b]=key.split('_').map(BigInt);
      if(inside.has(a)===inside.has(b))continue;
      records.push(inside.has(a)?[a,b,flux]:[b,a,negate(flux)]);
    }
    return records;
  }
  enclosed(region){return this.boundary(region).reduce((sum,[,,flux])=>add(sum,flux),zero);}
  step(h=rational(1,3),inverse=false){
    const sign=inverse?negate(h):h;
    const kickFaces=()=>{
      for(const face of this.faces.values()){
        const circulation=face.edges.reduce((sum,[key,s])=>add(sum,multiply(rational(s),this.seams.get(key))),zero);
        face.magnetic=add(face.magnetic,negate(multiply(sign,circulation)));
      }
    };
    const kickSeams=()=>{
      for(const face of this.faces.values()){
        const shift=multiply(sign,face.magnetic);
        for(const [key,s] of face.edges)this.seams.set(key,add(this.seams.get(key),multiply(rational(s),shift)));
      }
    };
    if(inverse){kickSeams();kickFaces();}else{kickFaces();kickSeams();}
  }
}
