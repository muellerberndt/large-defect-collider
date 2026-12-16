// Reciprocal Seam v5. One pass through the supplied, ordered, enrolled pairs.
// The sharp electric read is a separate cohort. Stock labels on that cohort
// are not extra public guard records on a coherent preparation.
export const law='reciprocal_seam_v5';
export const loads=Object.freeze([0,1,1,1,1,1,2]);
export const charges=Object.freeze([0,1,1,1,0,-3,-3]);
const wordMax=(1n<<64n)-1n;
function word(value){
  if((typeof value==='number'&&!Number.isSafeInteger(value)) ||
    !['number','string','bigint'].includes(typeof value)||!/^\d+$/.test(String(value))||BigInt(value)>wordMax)
    throw RangeError('Expected an unsigned 64-bit integer. Use a string for large keys.');
  return BigInt(value);
}

let hash;
if(typeof process==='object'&&process.versions?.node){
  const {createHash}=await import('node:crypto');
  hash=bytes=>createHash('sha256').update(bytes).digest();
}else{
  await import('./vendor/js-sha256.js');
  hash=bytes=>globalThis.sha256.array(bytes);
}
const domains=new Map();
function draw(domain,seed,shot,a,b){
  if(!domains.has(domain))domains.set(domain,new TextEncoder().encode(domain+'\0'));
  const prefix=domains.get(domain),bytes=new Uint8Array(prefix.length+32),view=new DataView(bytes.buffer);
  bytes.set(prefix);
  for(const [j,v] of [seed,shot,a,b].entries())view.setBigUint64(prefix.length+8*j,v,true);
  return hash(bytes);
}

export function initialLabel(load,key,seed=2026120202,shot=0){
  seed=word(seed);shot=word(shot);key=word(key);
  if(load===0)return 0;
  if(load===2)return 6;
  if(load!==1)throw RangeError('A home reports load 0, 1 or 2.');
  for(let attempt=0n;;attempt++){
    const byte=draw('reciprocal-seam-electric-stock',seed,shot,key,attempt)[0];
    if(byte<255)return byte%5+1;
  }
}

function checked(x){
  if(!Number.isInteger(x)||x<0||x>6)throw RangeError('Stock labels run from 0 to 6.');
  return x;
}

// Each term carries the signed amplitude. A sharp joint read samples its square.
export function repair(left,right,field=0){
  const d=loads[checked(left)]-loads[checked(right)];
  if(!Number.isSafeInteger(field)||Math.abs(field)>Number.MAX_SAFE_INTEGER-4)
    throw RangeError('Expected an integer link reading in thirds.');
  const term=(a,b,bit,amplitude)=>({left:a,right:b,flux:field+charges[a]-charges[left],
    collar:bit===null?null:[bit,d],amplitude});
  if(!d)return [term(left,right,null,1)];
  if(Math.abs(d)===2)return [0,1].flatMap(c=>[term(4,5,c,.5),term(5,4,c,-.5)]);
  return [0,1].map(c=>Boolean(c)===(d>0)?term(left,right,c,Math.SQRT1_2):term(right,left,c,Math.SQRT1_2));
}

export function simulate(input,pairs,{seed=2026120202,shot=0,keys,links}={}){
  seed=word(seed);shot=word(shot);
  const initial=Array.from(input,checked),labels=initial.slice(),n=initial.length;
  const ids=keys==null?initial.map((_,i)=>BigInt(i)):Array.from(keys,word);
  if(!n||ids.length!==n||new Set(ids).size!==n)throw Error('Need one distinct native key per owner.');
  const reference=initial.map(x=>Number(loads[x]===1)),mate=Array(n).fill(-1);
  const visits=[],electric=[],div=Array(n).fill(0),degree=Array(n).fill(0),used=new Set();
  const opening=links==null?null:Array.from(links);
  const moved=x=>x===1?3:x===2?4:x;
  let strict=0,odd=0,exchanges=0,equal=0,residualStrict=0,residualOdd=0,fluxSquared=0;
  for(const pair of pairs){
    if(pair?.length!==2)throw Error('Use pairs of owner indices.');
    const [i,j]=pair;
    if(!Number.isInteger(i)||!Number.isInteger(j)||i<0||j<0||i>=n||j>=n||i===j)
      throw RangeError('Each offer needs two distinct owner indices.');
    const tag=Math.min(i,j)+'/'+Math.max(i,j);
    if(used.has(tag))throw Error('An undirected pair can be visited only once per primary pass.');
    used.add(tag);
    if(++degree[i]>3||++degree[j]>3)throw Error('At most three enrolled gateways per owner.');
    const before=opening==null?0:opening[visits.length];
    const left=labels[i],right=labels[j],d=loads[left]-loads[right],terms=repair(left,right,before);
    const reverse=Number(ids[i]>ids[j]),a=reverse?ids[j]:ids[i],b=reverse?ids[i]:ids[j];
    let selected=terms[0],status=0,exchanged=false;
    if(Math.abs(d)===2){
      const bytes=draw('reciprocal-seam-electric',seed,shot,a,b);
      const upper=(bytes[0]&1)^reverse;
      selected=terms[2*(bytes[1]&1)+1-upper];
      mate[i]=j;mate[j]=i;reference[i]=reference[j]=2;
      strict++;status=1;
    }else if(d){
      const coin=(draw('reciprocal-seam-v5-odd',seed,shot,a,b)[0]&1)^reverse;
      selected=terms[coin];
      if(selected.left!==left){
        exchanged=true;exchanges++;
        [reference[i],reference[j]]=[moved(reference[j]),moved(reference[i])];
        mate[i]=mate[j]=-1;
      }
      odd++;status=2;
    }else equal++;
    const {left:outLeft,right:outRight,flux:field,collar}=selected,flux=field-before;
    if(loads[outLeft]+loads[outRight]!==loads[left]+loads[right]||flux!==charges[right]-charges[outRight])
      throw Error('Broken contact conservation.');
    labels[i]=outLeft;labels[j]=outRight;
    div[i]+=flux;div[j]-=flux;fluxSquared+=flux*flux;
    electric.push(field);
    visits.push({i,j,left,right,outLeft,outRight,flux,field,coin:collar?.[0]??null,status,exchanged});
  }
  if(opening!=null&&opening.length!==visits.length)throw Error('Supply one initial link per visit.');
  const referenceCounts=Array(6).fill(0);
  for(let i=0;i<n;i++){
    if(div[i]!==charges[labels[i]]-charges[initial[i]])throw Error('Nonzero change of the Gauss residual.');
    if(reference[i]===2&&mate[mate[i]]!==i)reference[i]=5;
    referenceCounts[reference[i]]++;
  }
  for(const {i,j} of visits){
    const d=Math.abs(loads[labels[i]]-loads[labels[j]]);
    if(d===2)residualStrict++;
    if(d===1)residualOdd++;
  }
  return {law,seed:String(seed),shot:String(shot),initial,labels,visits,electric,reference,
    summary:{offers:visits.length,strict,odd,exchanges,equal,residualStrict,residualOdd,referenceCounts,fluxSquared}};
}
