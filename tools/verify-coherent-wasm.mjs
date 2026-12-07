#!/usr/bin/env node
// Independent complex/dense acceptance oracle for the optional compiled work-code accelerator.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

const path=process.argv[2]??new URL('../docs/LSS/engine/lss.wasm',import.meta.url);
const bytes=await readFile(path),{instance}=await WebAssembly.instantiate(bytes),k=instance.exports;
assert.equal(k.coherent_abi_version(),1);
const view=(ptr,len)=>new Float64Array(k.memory.buffer,ptr,len);
let maximumError=0,comparisons=0;
function equal(actual,expected){
  assert.equal(actual.length,expected.length);
  let error=0;
  for(let i=0;i<actual.length;i++)error=Math.max(error,Math.abs(actual[i]-expected[i]));
  assert.ok(error<3e-12,`complex action differs by ${error}`);
  maximumError=Math.max(maximumError,error);comparisons++;
}
function apply(operator,rho,r){
  assert.equal(k.coherent_pair_reserve(r),0);
  assert.equal(k.coherent_pair_buffer_f64_len(),rho.length);
  view(k.coherent_pair_operator_ptr(),8).set(operator);
  view(k.coherent_pair_input_ptr(),rho.length).set(rho);
  assert.equal(k.coherent_pair_apply(),0);
  assert.deepEqual([...view(k.coherent_pair_input_ptr(),rho.length)],[...rho]);
  return Float64Array.from(view(k.coherent_pair_output_ptr(),rho.length));
}
function sequence(operators,rho,r){
  assert.equal(k.coherent_pair_reserve(r),0);
  assert.equal(k.coherent_pair_sequence_reserve(operators.length),0);
  // Reserving a sequence may grow memory: acquire views afterwards.
  view(k.coherent_pair_sequence_ptr(),operators.length*8).set(operators.flat());
  view(k.coherent_pair_input_ptr(),rho.length).set(rho);
  assert.equal(k.coherent_pair_sequence_apply(),0);
  return Float64Array.from(view(k.coherent_pair_output_ptr(),rho.length));
}
function multiply(a,b,n){
  const out=new Float64Array(2*n*n);
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)for(let q=0;q<n;q++){
    const x=2*(i*n+q),y=2*(q*n+j),z=2*(i*n+j);
    out[z]+=a[x]*b[y]-a[x+1]*b[y+1];
    out[z+1]+=a[x]*b[y+1]+a[x+1]*b[y];
  }
  return out;
}
function dense(operator,rho,r){
  const n=2*r,a=new Float64Array(2*n*n),adjoint=new Float64Array(2*n*n);
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(i%r===j%r){
    const op=2*(2*Math.floor(i/r)+Math.floor(j/r)),at=2*(i*n+j),transposed=2*(j*n+i);
    a[at]=adjoint[transposed]=operator[op];a[at+1]=operator[op+1];adjoint[transposed+1]=-operator[op+1];
  }
  return multiply(multiply(a,rho,n),adjoint,n);
}
function pure(r,scale=1){
  const n=2*r,v=Array.from({length:n},(_,i)=>[Math.sin(i+0.3),Math.cos(2*i-0.7)]);
  const norm=v.reduce((s,[re,im])=>s+re*re+im*im,0),out=new Float64Array(2*n*n);
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const at=2*(i*n+j),[ar,ai]=v[i],[br,bi]=v[j];
    out[at]=scale*(ar*br+ai*bi)/norm;out[at+1]=scale*(ai*br-ar*bi)/norm;
  }
  return out;
}
const identity=[1,0,0,0,0,0,1,0],swap=[0,0,1,0,1,0,0,0],p=[1,0,0,0,0,0,0,0];
const phase=[Math.cos(.3),-Math.sin(.3),0,0,0,0,1,0];
const generic=[.5,.2,-.1,.3,.6,-.4,.2,.1];
const e=[.5,0,-.5,0,-.5,0,.5,0],complement=[.5,0,.5,0,.5,0,.5,0];

// Every complex matrix unit on pair x qubit reference, including non-Hermitian
// units: this tests the whole linear channel, not just product preparations.
let matrixUnits=0;
for(const op of [identity,p,e,phase,generic])for(let index=0;index<16;index++)for(let part=0;part<2;part++){
  const unit=new Float64Array(32);unit[2*index+part]=1;
  equal(apply(op,unit,2),dense(op,unit,2));matrixUnits++;
}
let referenceCases=0;
for(const r of [1,2,3,8,16])for(const op of [identity,swap,p,e,complement,phase,generic]){
  const rho=pure(r,1/7);
  equal(apply(op,rho,r),dense(op,rho,r));referenceCases++;
}

const bell=new Float64Array(32);for(const i of [0,3,12,15])bell[2*i]=.5;
const hit=apply(p,bell,2);assert.equal(k.coherent_pair_trace(),.5);
const miss=apply([0,0,0,0,0,0,1,0],bell,2);assert.equal(k.coherent_pair_trace(),.5);
assert.equal(hit[0],.5);assert.equal(miss[30],.5);
assert.equal(hit.reduce((a,b)=>a+b,0),.5);assert.equal(miss.reduce((a,b)=>a+b,0),.5);

const rho=pure(2),segment=Array.from({length:512},()=>[phase,swap]).flat();
let expected=rho;
for(const op of segment)expected=dense(op,expected,2);
equal(sequence(segment,rho,2),expected);
equal(sequence([phase,swap],rho,2),dense(swap,dense(phase,rho,2),2));
const forward=sequence([phase,swap],rho,2),reverse=sequence([swap,phase],rho,2);
assert.ok(forward.some((x,i)=>Math.abs(x-reverse[i])>1e-3));

// Allocation/domain and nonfinite errors are explicit and do not publish a
// partial result. The previous output remains readable after a refused call.
apply(identity,rho,2);
const previous=Float64Array.from(view(k.coherent_pair_output_ptr(),rho.length));
assert.equal(k.coherent_pair_reserve(0),-2);
assert.equal(k.coherent_pair_reserve(k.coherent_pair_max_reference_dim()+1),-2);
equal(view(k.coherent_pair_output_ptr(),rho.length),previous);
view(k.coherent_pair_input_ptr(),rho.length)[0]=NaN;
assert.equal(k.coherent_pair_apply(),-4);
equal(view(k.coherent_pair_output_ptr(),rho.length),previous);
view(k.coherent_pair_input_ptr(),rho.length).set(rho);
view(k.coherent_pair_operator_ptr(),8)[0]=Number.MAX_VALUE;
assert.equal(k.coherent_pair_apply(),-4);
equal(view(k.coherent_pair_output_ptr(),rho.length),previous);
assert.equal(k.coherent_pair_sequence_reserve(0),-2);
assert.equal(k.coherent_pair_sequence_reserve(k.coherent_pair_max_sequence()+1),-2);
assert.equal(k.coherent_pair_sequence_reserve(1),0);
view(k.coherent_pair_sequence_ptr(),8).set(identity);
view(k.coherent_pair_sequence_ptr(),8)[0]=Infinity;
assert.equal(k.coherent_pair_sequence_apply(),-4);
equal(view(k.coherent_pair_output_ptr(),rho.length),previous);

console.log(JSON.stringify({passed:true,abi:1,moduleSha256:createHash('sha256').update(bytes).digest('hex'),
  verificationScriptSha256:createHash('sha256').update(await readFile(new URL(import.meta.url))).digest('hex'),
  complexMatrixUnits:matrixUnits,correlatedReferenceCases:referenceCases,batchedCoherentOperators:segment.length,
  completeBellReadBranches:2,invalidCallsPreservePublishedOutput:true,inputUnchanged:true,
  maximumAbsoluteDifference:maximumError,comparisons,
  scope:'Floating-point source-independent operator acceleration; exact compiler and physical interpretation are checked separately.'},null,2));
