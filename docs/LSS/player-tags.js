// The same tag key denotes the same audited association in both player panes.
export const tagStyles=Object.freeze({A:'#ffc857',B:'#79caff',C:'#efa4ec'});

// Draw a label centered at (x,y) in the canvas's CSS-pixel coordinate system.
export function drawTag(ctx,x,y,{key,label}) {
  const color=tagStyles[key];
  if(!color || !label || !Number.isFinite(x) || !Number.isFinite(y))return;
  ctx.save();
  ctx.font='600 12px ui-monospace, monospace';
  const w=Math.ceil(ctx.measureText(label).width)+20,h=18;
  const scale=ctx.getTransform();
  const width=ctx.canvas.clientWidth||ctx.canvas.width/scale.a,height=ctx.canvas.clientHeight||ctx.canvas.height/scale.d;
  const left=Math.max(2,Math.min(width-w-2,Math.round(x-w/2)));
  const top=Math.max(2,Math.min(height-h-2,Math.round(y-h/2)));
  ctx.fillStyle='#090f0e';ctx.fillRect(left,top,w,h);
  ctx.strokeStyle=color;ctx.lineWidth=1;ctx.strokeRect(left+.5,top+.5,w-1,h-1);
  ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';
  const gx=left+7,gy=top+h/2;
  ctx.beginPath();
  if(key==='A')ctx.arc(gx,gy,2.8,0,Math.PI*2);
  else if(key==='B'){ctx.moveTo(gx,gy-3.4);ctx.lineTo(gx+3.1,gy+2.5);ctx.lineTo(gx-3.1,gy+2.5);ctx.closePath();}
  else {ctx.moveTo(gx,gy-3.3);ctx.lineTo(gx+3,gy);ctx.lineTo(gx,gy+3.3);ctx.lineTo(gx-3,gy);ctx.closePath();}
  ctx.fill();
  ctx.fillText(label,left+w/2+4.2,gy+.5);
  ctx.restore();
  return {left,top,width:w,height:h};
}
