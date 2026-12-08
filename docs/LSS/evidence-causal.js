// Independent finite graph calculation. No stored pair count decides a result.
// All margins below are integer ratios; no floating-point comparison is used.
const requireCondition=(value,message)=>{if(!value)throw Error(message);};
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
const fraction=(a,b)=>{const g=gcd(a,b);return b/g===1?String(a/g):(a/g)+'/'+(b/g);};

export function graphChecks(events,edges) {
  const n=events.length;
  requireCondition(n>=2&&n<=5000,'Use a connected finite graph with 2–5,000 events.');
  requireCondition(events.every(e=>Array.isArray(e)&&e.length===2&&e.every(Number.isSafeInteger)),'Invalid event identity or integer rank.');
  requireCondition(new Set(events.map(e=>e.join(','))).size===n,'Repeated event identity.');
  const rank=events.map(e=>e[1]),out=events.map(()=>[]),adjacent=events.map(()=>[]),seen=new Set();
  for(const edge of edges){
    requireCondition(Array.isArray(edge)&&edge.length===2&&edge.every(x=>Number.isSafeInteger(x)&&x>=0&&x<n),'Invalid direct edge.');
    const [a,b]=edge,key=a+','+b;
    requireCondition(!seen.has(key),'Repeated direct edge.');seen.add(key);
    requireCondition(rank[b]===rank[a]+1,'The integer rank must increase by one on every edge.');
    out[a].push(b);adjacent[a].push(b);adjacent[b].push(a);
  }
  const order=Array.from({length:n},(_,i)=>i).sort((a,b)=>rank[a]-rank[b]||events[a][0]-events[b][0]);
  const reach=Array(n).fill(0n),bits=Array.from({length:n},(_,i)=>1n<<BigInt(i));
  for(let k=n-1;k>=0;k--){const a=order[k];for(const b of out[a])reach[a]|=bits[b]|reach[b];}
  const D=Math.max(...rank)-Math.min(...rank);
  requireCondition(D>=1&&Number.isSafeInteger(4*D*n),'Nontrivial bounded rank span required.');
  let ancestor=Infinity,ultrastatic=Infinity,incomparable=Infinity,ordered=0,unordered=0;
  const distance=new Int32Array(n),queue=new Int32Array(n);
  for(let a=0;a<n;a++){
    distance.fill(-1);distance[a]=0;queue[0]=a;
    let front=0,back=1;
    while(front<back){const x=queue[front++];for(const y of adjacent[x])if(distance[y]===-1){distance[y]=distance[x]+1;queue[back++]=y;}}
    requireCondition(back===n,'The certificate covers one connected component.');
    for(let b=a+1;b<n;b++){
      const gap=Math.abs(rank[a]-rank[b]),d=distance[b];
      const before=!!((reach[a]&bits[b])||(reach[b]&bits[a]));
      if(before){
        requireCondition(d===gap,'Ancestor graph distance must equal rank gap.');
        const optical=2*(2*D+1)*gap-(4*D+1)*d;
        const full=(2*D+1)*gap-2*D*d;
        requireCondition(optical>0&&full>0,'No positive ancestor margin.');
        ancestor=Math.min(ancestor,optical);ultrastatic=Math.min(ultrastatic,full);ordered++;
      }else{
        requireCondition(d>=gap+2,'An incomparable pair needs a backward step.');
        const margin=4*D*d-D-2*(2*D+1)*gap;
        requireCondition(margin>0,'No positive incomparable margin.');
        incomparable=Math.min(incomparable,margin);unordered++;
      }
    }
  }
  return {events:n,direct_edges:edges.length,rank_span:D,unordered_pairs_checked:n*(n-1)/2,
    ordered_pairs:ordered,incomparable_pairs_of_witness_order:unordered,
    coordinate_rank_multiplier:fraction(2*D+1,2*D),schwarzschild_optical_index_upper_bound:fraction(4*D+1,4*D),
    ancestor_margin_lower_bound:Number.isFinite(ancestor)?fraction(ancestor,4*D):null,
    ultrastatic_ancestor_margin_lower_bound:Number.isFinite(ultrastatic)?fraction(ultrastatic,2*D):null,
    incomparable_margin_strict_lower_bound:Number.isFinite(incomparable)?fraction(incomparable,4*D):null,
    ordering_fraction_exact:fraction(2*ordered,n*(n-1))};
}

export function runCausalChecks(graph) {
  requireCondition(graph?.schema==='ldc.local-history-graph.v1','Unsupported graph schema.');
  requireCondition(graph.rule==='consultations','This check requires the stated consultation graph.');
  const level_1=graphChecks(graph.events_owner_offset_and_version,graph.covers_earlier_later_indices);
  const rejected=[];
  for(const [name,events,edges] of [
    ['rank_skip',[[0,0],[1,2]],[[0,1]]],
    ['cycle',[[0,0],[1,1]],[[0,1],[1,0]]],
    ['disconnected',[[0,0],[1,1],[2,0]],[[0,1]]],
  ]){
    let refusal=false;try{graphChecks(events,edges);}catch{refusal=true;}
    requireCondition(refusal,'Invalid graph accepted: '+name);rejected.push(name);
  }
  const diamond_control=graphChecks([[0,0],[1,1],[2,1],[3,2]],[[0,1],[0,2],[1,3],[2,3]]);
  return {schema:'ldc.finite-causal-check.v1',status:'PASS',arithmetic:'Exact safe-integer counts and rational margins',
    source_archive_sha256:graph.source_archive_sha256,source_export_commit:graph.source_export_commit,
    level_1,diamond_control,rejected_controls:rejected,
    graph_source:'Compact graph formed from the union of eighty local observer exports, then checked against a separately produced canonical ledger; repeat that construction with the Python checker and ZIP archive.',
    scope:'Finite graph hypotheses and strict margins. Smooth metric existence uses a separate analytic construction. No smooth geodesics, physical coordinates, count-volume calibration, physical spacelike exclusions or dimension selection is computed here.'};
}

if(typeof document!=='undefined'){
  const run=document.getElementById('causal-run'),download=document.getElementById('causal-export');
  const status=document.getElementById('causal-status'),table=document.getElementById('causal-readings'),raw=document.getElementById('causal-json');
  let latest;
  run?.addEventListener('click',async()=>{
    run.disabled=true;download.disabled=true;latest=null;status.textContent='Checking the published graph bytes, then every pair…';
    status.dataset.result='running';
    try{
      const [manifestResponse,graphResponse]=await Promise.all([fetch('data/evidence/catalogue-v1.json'),fetch('data/evidence/checks/observer_graph_l1.json')]);
      requireCondition(manifestResponse.ok&&graphResponse.ok,'The evidence files could not be loaded.');
      const manifest=await manifestResponse.json(),bytes=await graphResponse.arrayBuffer();
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
      const expected=manifest.local_downloads['docs/data/evidence/checks/observer_graph_l1.json'];
      requireCondition(expected&&hash===expected.sha256&&bytes.byteLength===expected.bytes,'The graph differs from the catalogue file hash.');
      latest={...runCausalChecks(JSON.parse(new TextDecoder().decode(bytes))),catalogue_version:manifest.version,graph_sha256:hash};
      status.textContent='PASS · all '+latest.level_1.unordered_pairs_checked.toLocaleString('en-US')+' pairs checked';status.dataset.result='pass';
      const r=latest.level_1,rows=[['Events',r.events],['Direct edges',r.direct_edges],['All unordered pairs',r.unordered_pairs_checked],['Comparable pairs',r.ordered_pairs],['Incomparable pairs',r.incomparable_pairs_of_witness_order],['Version-rank span',r.rank_span],['Ultrastatic ancestor margin ≥',r.ultrastatic_ancestor_margin_lower_bound],['Bounded optical ancestor margin ≥',r.ancestor_margin_lower_bound],['Incomparable margin >',r.incomparable_margin_strict_lower_bound],['Invalid graph controls rejected',latest.rejected_controls.length]];
      table.replaceChildren();for(const [label,value] of rows){const tr=document.createElement('tr'),th=document.createElement('th'),td=document.createElement('td');th.scope='row';th.textContent=label;td.textContent=String(value);tr.append(th,td);table.append(tr);}
      raw.textContent=JSON.stringify(latest,null,2);download.disabled=false;
    }catch(error){status.textContent='Check unavailable: '+error.message;status.dataset.result='fail';latest=null;download.disabled=true;}
    finally{run.disabled=false;}
  });
  download?.addEventListener('click',()=>{if(!latest)return;const url=URL.createObjectURL(new Blob([JSON.stringify(latest,null,2)+'\n'],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='finite-causal-check.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
}
