// An independent interval inversion. Receives pooled field counts, never native identities.
import {pin,job} from './v5-world-model.js';
export function readPanels(open,late,study){
  if(study.level!==202||study.campaign!==job||study.manifest!==pin||late.N!==open.N||
     open.N!==study.trials||open.rows.length!==72||late.rows.length!==72||
     open.stops.length!==17||late.stops.join()!==study.stops.join())throw Error('Wrong field panel');
  const r=Math.sqrt(Math.log(2*72*(17+4*8)*7*2/.001)/(2*open.N));
  function read(row,n){
    const {intensity:a,imbalance:b,xyz}=row;
    if(a.length!==n||b.length!==n||!xyz.length||xyz.length>7)throw Error('Unregistered bins');
    let low=-Infinity,high=Infinity,contrast=0,est=null,empty=true;
    const diffs=[];
    for(let i=0;i<n;i++){
      if(a[i].length!==xyz.length||b[i].length!==xyz.length)throw Error('Missing detector');
      for(let j=0;j<xyz.length;j++){
        if(!Number.isSafeInteger(a[i][j])||a[i][j]<0||!Number.isSafeInteger(b[i][j]))throw Error('Bad field count');
        if(a[i][j]||b[i][j])empty=false;
        if(!i)continue;
        const x=(a[i][j]-a[0][j])/open.N,y=(b[i][j]-b[0][j])/open.N;
        if(Math.abs(x)>contrast){contrast=Math.abs(x);est=y/x;}
        diffs.push({x,y,bin:xyz[j],index:i});
        if(Math.abs(x)>2*r){
          const bounds=[-2*r,2*r].flatMap(dx=>[-12*r,12*r].map(dy=>(y+dy)/(x+dx)));
          low=Math.max(low,Math.min(...bounds)); high=Math.min(high,Math.max(...bounds));
        }
      }
    }
    if(empty)return null;
    const q=Math.ceil(low)||0;
    if(q!==Math.floor(high)||Math.abs(q)>3||!Number.isFinite(est))throw Error('Unresolved electric response');
    const bound=2*(6+Math.abs(q))*r;
    const error=Math.max(...diffs.map(v=>Math.abs(v.y-q*v.x)));
    if(error>bound)throw Error('Electric prediction failed');
    return {q,est,low,high,error,bound,contrast,diffs};
  }
  return open.rows.map((a,i)=>{
    const early=read(a,17);
    if(late.rows[i].length!==4)throw Error('Missing chart');
    const held=late.rows[i].map(row=>read(row,8));
    if(held.some(b=>b?.q!==early?.q))throw Error('Inconsistent response');
    return {early,held};
  });
}
