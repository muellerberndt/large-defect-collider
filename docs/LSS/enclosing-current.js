// Read the enclosed home loads and the boundary gateway journals separately.
// Ranks group disjoint appointments before either instrument reports.
const key=(a,b)=>a+'/'+b;
const current=(own,strict)=>strict?own-1:0;

export function measureEnclosure(wiring,events,rank) {
  const nodes=new Map(wiring.nodes.map(n=>[n.offset,n])),homes=new Map(),altered=new Map();
  for(const e of events) {
    if(e.rank>rank)continue;
    for(const [i,a] of [e.a,e.b].entries()) {
      const b=i===0?e.b:e.a,raw=e.native_receipts[i];
      const original=(raw>>4)===1,held=e.control_service==='strict';
      const delta=e.control_outgoing[i]-(original?1:raw&3);
      if(delta)homes.set(a,delta);else homes.delete(a);
      altered.set(key(a,b),current(e.control_incoming[i],held));
    }
  }
  const endpoints=[...homes].map(([station,sign])=>({station,sign})).sort((a,b)=>b.sign-a.sign);
  const readRim=(center,radius)=>{
    let inner=new Set([center]),front=new Set([center]),complete=true;
    const rims=[];
    for(let step=0;step<radius;step++){
      const next=new Set();
      for(const a of front)for(const g of nodes.get(a)?.neighbors??[]){
        if(!g.verified||!nodes.has(g.offset)){complete=false;continue;}
        if(!inner.has(g.offset))next.add(g.offset);
      }
      next.forEach(a=>inner.add(a));front=next;
    }
    let baseline=0,controlled=0,local=0;
    for(const a of inner) {
      local+=homes.get(a)??0;
      const n=nodes.get(a);
      if(!n){complete=false;continue;}
      for(const g of n.neighbors) {
        if(!g.verified||!nodes.has(g.offset)){complete=false;continue;}
        if(inner.has(g.offset))continue;
        const peer=nodes.get(g.offset),back=g.reverse_slot;
        if(g.enrolled&&g.peer_enrolled&&(g.service_rank==null||g.service_receipt==null||peer.service_receipts[back]==null))complete=false;
        let f=0,h=0;
        if(g.service_rank!=null&&g.service_rank<=rank&&g.service_receipt!=null) {
          const raw=g.service_receipt;
          f=current(raw&3,raw>>4===1);
          h=altered.get(key(a,g.offset))??f;
          const other=peer.service_receipts[back];
          if(other==null||current(other&3,other>>4===1)!==-f||peer.service_ranks[back]!==g.service_rank)
            throw Error('The outside rim observer reported a different current.');
        }
        rims.push({a,b:g.offset,baseline:-f,controlled:-h,slot_a:g.slot,slot_b:back});
        baseline-=f;controlled-=h;
      }
    }
    if(complete&&controlled-baseline!==local)throw Error('The precise enclosing currents differ from the home-load readout.');
    return {radius,center,baseline,controlled,local,complete,gateways:rims,inner};
  };
  return {rank,endpoints,readRim,nodes};
}

export function drawEnclosure(canvas,measurement,selected,rim,trajectory) {
  const rect=canvas.getBoundingClientRect();if(rect.width<2||rect.height<2)return;
  const scale=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(rect.width*scale);canvas.height=Math.round(rect.height*scale);
  const g=canvas.getContext('2d');g.setTransform(scale,0,0,scale,0,0);
  g.fillStyle='#020703';g.fillRect(0,0,rect.width,rect.height);
  const nodes=measurement.nodes;
  const lattice=p=>[p.x+.5*p.y,.8660254*p.y];
  const seen=new Set([...(rim?.inner??[]),...measurement.endpoints.map(p=>p.station),
                      ...(rim?.gateways??[]).map(e=>e.b),...trajectory]);
  if(!seen.size)return;
  const focus=[...seen].flatMap(p=>nodes.has(p)?[lattice(nodes.get(p))]:[]);
  const width=rect.width,height=rect.height;
  const xs=focus.map(p=>p[0]),ys=focus.map(p=>p[1]);
  const x0=Math.min(...xs)-1.9,x1=Math.max(...xs)+1.9,y0=Math.min(...ys)-1.9,y1=Math.max(...ys)+1.9;
  const z=Math.min((width-12)/(x1-x0),(height-12)/(y1-y0));
  const xy=k=>{const p=nodes.get(k);if(!p)return null;const [x,y]=lattice(p);return [(x-(x0+x1)/2)*z+width/2,height/2-(y-(y0+y1)/2)*z];};
  function line(a,b,color,weight) {
    const p=xy(a),q=xy(b);if(!p||!q)return;
    g.beginPath();g.moveTo(...p);g.lineTo(...q);g.strokeStyle=color;g.lineWidth=weight;g.stroke();
  }
  for(const n of nodes.values())for(const d of n.neighbors)if(d.verified&&d.offset>n.offset)line(n.offset,d.offset,'#233e2c',1);
  if(rim)for(const e of rim.gateways)line(e.a,e.b,e.controlled!==e.baseline?'#f6cd76':'#43a563',e.controlled!==e.baseline?3.5:2.3);
  g.setLineDash([3,3]);for(let i=1;i<trajectory.length;i++)line(trajectory[i-1],trajectory[i],'#b5e8cd',1.7);g.setLineDash([]);
  for(const n of nodes.values()){
    const p=xy(n.offset),inner=rim?.inner.has(n.offset);
    if(!p||p[0]<0||p[1]<0||p[0]>width||p[1]>height)continue;
    g.beginPath();g.arc(...p,inner?3.2:1.7,0,2*Math.PI);g.fillStyle=inner?'#77b989':'#35553c';g.fill();
  }
  for(const p of measurement.endpoints){
    const at=xy(p.station);if(!at)continue;
    const fill=p.sign>0?'#9cfd99':'#ffd08c';
    g.beginPath();g.arc(...at,p.station===selected?10:8,0,2*Math.PI);g.fillStyle='#0a1a0d';g.fill();g.strokeStyle=fill;g.lineWidth=2;g.stroke();
    g.fillStyle=fill;g.font='bold 13px monospace';g.textAlign='center';g.textBaseline='middle';g.fillText(p.sign>0?'+':'−',...at);
  }
}

export function fixedShellJournals(wiring,trial) {
  const measured=measureEnclosure(wiring,trial.events,Infinity),nodes=measured.nodes;
  const revised=new Map(),final=new Map(trial.settled_observers.map(p=>[p.station,p.withheld]));
  for(const e of trial.events)for(const [i,a] of [e.a,e.b].entries()){
    const slot=i===0?e.slot_a:e.slot_b;
    revised.set(key(a,slot),[e.rank,['withheld','quiet','strict'].indexOf(e.control_service),e.control_incoming[i],e.control_incoming[1-i]]);
  }
  function word(node,s,arm) {
    const rank=node.service_ranks[s],raw=node.service_receipts[s];
    if(rank==null||raw==null)return null;
    return arm===1&&revised.has(key(node.offset,s))?revised.get(key(node.offset,s)):[rank,1+(raw>>4),raw&3,(raw>>2)&3];
  }
  let previous=new Set([trial.source]);const result=[];
  for(let radius=1;radius<=3;radius++) {
    const rim=measured.readRim(trial.source,radius);
    const shell=[...rim.inner].filter(p=>!previous.has(p)).sort((a,b)=>a-b);previous=rim.inner;
    const crossing=[[],[]],journal=[[],[]];let complete=rim.complete,shellComplete=complete;
    for(const e of [...rim.gateways].sort((x,y)=>x.a-y.a||x.slot_a-y.slot_a)){
      const a=nodes.get(e.a),b=nodes.get(e.b);
      for(const arm of [0,1])crossing[arm].push([e.a,e.slot_a,e.b,e.slot_b,Number(a.neighbors[e.slot_a].enrolled),
        Number(b.neighbors[e.slot_b].enrolled),word(a,e.slot_a,arm),word(b,e.slot_b,arm)]);
    }
    for(const station of shell){
      const n=nodes.get(station);
      if(!n||n.neighbors.some(g=>!g.verified||!nodes.has(g.offset)||(g.enrolled&&g.peer_enrolled&&(g.service_rank==null||g.service_receipt==null))))shellComplete=false;
      if(!n)continue;
      for(const arm of [0,1])journal[arm].push([n.offset,n.native_flags,n.initial_load,arm===0?n.settled_load:final.get(n.offset)??n.settled_load,
        n.neighbors.map(g=>g.offset),[0,1,2].map(s=>word(n,s,arm))]);
    }
    const differs=(p,q)=>JSON.stringify(p)!==JSON.stringify(q);
    const changedShell=journal[0].filter((p,i)=>differs(p,journal[1][i])).length;
    const changedCrossings=crossing[0].filter((p,i)=>differs(p,crossing[1][i])).length;
    result.push({radius,complete,shellComplete,crossing,journal,changedShell,changedCrossings,
                 inside:trial.settled_observers.filter(p=>rim.inner.has(p.station)),local:rim.local});
  }
  return result;
}
