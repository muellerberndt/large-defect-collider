import {sha256} from './digest.js';
// Electric stock and strict-pair draw domains include a terminating NUL.
// The calibrated stock outcomes and booking are fixed across matched sharp shots.
async function draw(domain,shot,a,b){
  const label=new TextEncoder().encode(domain+'\0'), data=new Uint8Array(label.length+32);
  data.set(label);
  const view=new DataView(data.buffer,label.length);
  [2026120202,shot,a,b].forEach((x,i)=>view.setBigUint64(i*8,BigInt(x),true));
  return new Uint8Array(await sha256(data))[0];
}
function support(r){
  if(r.partner!==null)return [-3,0];
  return [[0],[1,1,1,0,-3],[-3]][r.load[0]];
}
async function settled(r,shot){
  const values=support(r);
  if(r.partner!==null){
    const a=r.offset,b=r.gateway[r.partner].offset;
    const byte=await draw('reciprocal-seam-electric',shot,Math.min(a,b),Math.max(a,b));
    return values[(byte&1)^(a>b?1:0)];
  }
  if(values.length===1)return values[0];
  for(let trial=0;;trial++){
    const byte=await draw('reciprocal-seam-electric-stock',shot,r.offset,trial);
    if(byte<255)return values[byte%5];
  }
}
export async function repeat(a,b,count){
  if(![3,32,256].includes(count) || !a.booking || !b.booking ||
     a.gateway[a.booking.slot].offset!==b.offset || b.gateway[b.booking.slot].offset!==a.offset)
    throw Error('A reciprocal booked route is required.');
  const own=a.partner===a.booking.slot;
  if(own!==(b.partner===b.booking.slot))throw Error('Strict partner mismatch.');
  const pairs=own?[[-3,0],[0,-3]]:support(a).flatMap(x=>support(b).map(y=>[x,y]));
  const changes=[...new Set(pairs.map(([x,y])=>y-x))].sort((x,y)=>x-y);
  const readings=await Promise.all(Array.from({length:count},async(_,shot)=>{
    const [x,y]=await Promise.all([settled(a,shot),settled(b,shot)]);
    if(shot===0 && (x!==a.charge[1]||y!==b.charge[1]||y-x!==a.booking.transfer||x-y!==b.booking.transfer))
      throw Error('Shot zero differs from the archive.');
    if(!pairs.some(([p,q])=>p===x&&q===y))throw Error('Outside the sharp calibration.');
    return y-x;
  }));
  return {observer:a.offset,peer:b.offset,preparation:'Replayed sharp idle exchange, fixed bookings',unit:'e/3',
    archivedShot:0,readings,counts:changes.map(delta=>({delta,hits:readings.filter(k=>k===delta).length,
      weight:pairs.filter(([x,y])=>y-x===delta).length,denominator:pairs.length}))};
}
