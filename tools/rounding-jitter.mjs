// Preload for the rounding check, `node --import ./tools/rounding-jitter.mjs <script>`.
//
// The language leaves the last bit of a sine, a tangent, a logarithm and the other functions listed below to
// the platform, and it differs between processors and between versions of the runtime. This preload stands in
// for another platform: it moves a result by one unit in the last place, down, up or not at all. The choice
// is a fixed function of the stream, the function and its arguments, so each function still returns one value
// for one input, as on a real platform. A reading that changes under it depends on rounding and would differ
// from one machine to the next. A whole result stays whole, as it does on every platform for the cosine of
// zero or a whole power.
const names=['acos','acosh','asin','asinh','atan','atan2','atanh','cbrt','cos','cosh','exp','expm1','hypot','log','log1p','log10','log2','pow','sin','sinh','tan','tanh'];
const stream=(Number(process.env.LDC_ROUNDING_SEED??1)>>>0)||1;
const words=new Float64Array(1),halves=new Uint32Array(words.buffer),bits=new BigUint64Array(words.buffer);
const mix=(h,x)=>{h=Math.imul(h^x,2246822519);return (h^h>>>13)>>>0;};
// The neighbouring double of x, one unit in the last place away from zero for step 1 and towards it for -1.
function neighbour(x,step){
  words[0]=x;bits[0]+=BigInt(step);
  const y=words[0];
  return Number.isFinite(y)?y:x;
}
let moved=0,calls=0;
names.forEach((name,index)=>{
  const exact=Math[name];
  Math[name]=function(...args){
    const value=exact.apply(Math,args);
    calls++;
    if(!Number.isFinite(value)||Number.isInteger(value))return value;
    let h=mix(stream,index+1);
    for(const x of args){words[0]=Number(x);h=mix(mix(h,halves[0]),halves[1]);}
    const draw=mix(h,0x9e3779b9)%3;
    if(draw===0)return value;
    moved++;
    return neighbour(value,draw===1?-1:1);
  };
});
if(process.env.LDC_ROUNDING_REPORT)process.on('exit',()=>console.error('Results moved by one unit in the last place: '+moved+' of '+calls+'.'));
