import data from './data/source-shell-clocks.json' with {type:'json'};

function rate(panel,marks,error) {
  const gaps=[(5-Math.sqrt(5))/2,(5+Math.sqrt(5))/2];
  const bands=gaps.map((gap,i)=>{
    const z=panel.map(row=>row[i].map(p=>p/data.shots-1/6));
    const radius=z.reduce((s,p)=>s+Math.asin(Math.SQRT2*error/Math.hypot(...p)),0);
    const [[x,y],[u,v]]=z;
    const step=Math.atan2(v*x-u*y,u*x+v*y);
    const nominal=(marks[1][0]-marks[0][0])*Math.PI/6*gap;
    const advance=step+2*Math.PI*Math.round((nominal-step)/(2*Math.PI));
    if(Math.abs(advance-nominal)+radius>=0.3) throw Error('The clock phase is ambiguous.');
    return [(advance-radius)/gap,(advance+radius)/gap];
  });
  return [Math.max(...bands.map(b=>b[0])),Math.min(...bands.map(b=>b[1]))];
}

export function sourceShellClocks() {
  const {k,sites,radius,center,clock_counts:panels}=data;
  const [s,n,h]=sites.map(([, ...xyz])=>xyz.reduce((u,x,i)=>u+(x/1000-center[i])**2,0)/radius**2);
  const weight=(h-s)*(1+k*n)/((n-s)*(1+k*h));
  const models=[1,1.5].map(beta=>1e9*2*beta*k*(h-s)/
    ((1+k*h)*(1+k*s)*(1+2*beta*k*s/(1+k*s))));
  const conditions=Object.keys(panels).length;
  const error=Math.sqrt(Math.log(2*2*conditions*3*2*4/0.01)/(2*data.shots));
  let matches=0, rejected=0;
  for(const [arm,panel] of Object.entries(panels)) {
    const [a,b,c]=panel.map((v,i)=>rate(v,data.marks[i],error));
    const relative=x=>[Math.floor(x[0]/a[1]*1e10)/1e10,Math.ceil(x[1]/a[0]*1e10)/1e10];
    const near=relative(b),held=relative(c);
    const prediction=near.map(x=>1+weight*(x-1)).reverse();
    const fits=Math.max(held[0],prediction[0])<=Math.min(held[1],prediction[1]);
    if(arm==='reference') matches+=Number(fits);
    else rejected+=Number(!fits);
  }
  const signed=(x,d)=>x.toFixed(d).replace('-','−');
  return {title:'Predict the held source clock from two others',offCut:true,activeOffsets:[],
    description:'On a separate Level 202 source shell, two static Einstein fluid models fit the same area and causal records. Place equal-rate hands at the three surveyed radii and send the same two marks. The first receiver predicts the held receiver’s lag. The clock counts come from a commissioned detector on the named owners. The original archive does not place these hands at fixed radii during the signals.',
    rows:[
      ['Level 202 sender / first receiver / held receiver',sites.map(row=>row[0]).join(' / ')],
      ['Held clock offset per unit first-receiver offset',signed(weight,8)],
      ['Predicted held offsets for the two fluids',models.map(x=>signed(x,3)).join(' / ')+' parts per billion'],
      ['Separation of the predictions',Math.abs(models[1]-models[0]).toFixed(3)+' parts per billion'],
      ['Reference compatibility / four altered gain settings rejected',matches+' of 1 / '+rejected+' of 4'],
    ]};
}
