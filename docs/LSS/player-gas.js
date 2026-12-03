export function drawStocks(ctx,nodes,stock) {
  // Links show aggregate measured traffic during this sweep. An amber stop
  // mark is drawn only when the separately recorded last proposal was blocked.
  ctx.save();
  const positions=gate=>[gate.a,gate.b].map((offset,i)=>{
    const node=nodes.get(offset);
    return node?.ports?.[gate.ports[i]]??node?.position;
  });
  for(const gate of stock.gateMovements){
    const [a,b]=positions(gate);
    if(!a||!b)continue;
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
    ctx.lineWidth=1.4+Math.min(2,gate.forward+gate.backward)*.45;
    ctx.strokeStyle='#baf9b2';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
    if(len<4)continue;
    for(const [count,dir] of [[gate.forward,1],[gate.backward,-1]]){
      if(!count)continue;
      const t=.5+.22*dir,x=a.x+dx*t,y=a.y+dy*t,ux=dir*dx/len,uy=dir*dy/len,h=Math.min(5,len*.24);
      ctx.fillStyle='#e9ffe2';ctx.beginPath();ctx.moveTo(x,y);
      ctx.lineTo(x-h*ux+h*.55*uy,y-h*uy-h*.55*ux);
      ctx.lineTo(x-h*ux-h*.55*uy,y-h*uy+h*.55*ux);ctx.closePath();ctx.fill();
    }
  }
  if(stock.lastBlock){
    const [a,b]=positions(stock.lastBlock);
    if(a&&b){
      const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,x=(a.x+b.x)/2,y=(a.y+b.y)/2,h=Math.min(5,Math.max(2,len*.28));
      ctx.strokeStyle='#edc172';ctx.lineWidth=2.2;ctx.beginPath();
      ctx.moveTo(x-h*dy/len,y+h*dx/len);ctx.lineTo(x+h*dy/len,y-h*dx/len);ctx.stroke();
    }
  }
  for(const [offset,sign] of stock.occupied){
    const node=nodes.get(offset);
    if(!node)continue;
    const {x,y}=node.position,r=Math.max(1.4,Math.min(7,node.projectedRadius*.39));
    ctx.fillStyle=sign<0?'#86e1e0':'#b5f29e';ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill();
    if(stock.signed && r>=3){
      const d=r*.52;
      ctx.strokeStyle='#083127';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x-d,y);ctx.lineTo(x+d,y);
      if(sign>0){ctx.moveTo(x,y-d);ctx.lineTo(x,y+d);}ctx.stroke();
    }
  }
  ctx.restore();
}
