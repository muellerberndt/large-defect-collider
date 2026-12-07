// Compact complete-sphere journal consistency audit; versions are not clocks.
import {nativeRegion,settle} from '../../docs/LSS/native-settlement.js';
import {enrolledSphere} from '../../docs/LSS/native-preparation.js';
import {canonicalSet,causalSet,firstReceipts} from '../../docs/LSS/causal-set.js';
const check=(x,m)=>{if(!x)throw Error(m)};
export function consensusAtlas({level=4,seed}={}){
  check(Number.isInteger(level)&&level>=1&&level<=4,'Use complete levels 1–4');
  const region=nativeRegion({level,seed}),r=settle(region),n=region.owners,{peers,back}=region,{wiring}=enrolledSphere({level,seed});
  const adj=new Int32Array(3*n).fill(-1);
  let strict=0,quiet=0,abstained=0,reciprocal=0,loadIn=0,loadOut=0,drop=0;
  for(let u=0;u<n;u++){
    loadIn+=r.home[u];loadOut+=r.load[u];drop+=r.home[u]**2-r.load[u]**2;
    for(let s=0;s<3;s++){
      const i=3*u+s,v=peers[i],t=back[i],j=3*v+t;
      check(v>=0&&v<n&&peers[j]===u&&back[j]===s,'Nonreciprocal carrier');
      const enrolled=Boolean((r.offered[u]>>s&1)&&(r.offered[v]>>t&1));
      if(enrolled)adj[i]=v;
      check(adj[i]===wiring.peers[i],'Wiring mismatch');
      if(u>=v)continue;
      const a=r.words[i],b=r.words[j],status=a>>4;
      check((a&3)===(b>>2&3)&&(b&3)===(a>>2&3)&&status===(b>>4)&&r.ranks[i]===r.ranks[j],'Receipt mismatch');
      check(enrolled===(status!==3),'Enrollment mismatch');reciprocal++;
      if(status===1){strict++;check(Math.abs((a&3)-(a>>2&3))===2,'Strict guard');
        check(r.load[u]===1&&r.load[v]===1&&r.formed[u]===2&&r.formed[v]===2&&r.partner[u]===s&&r.partner[v]===t,'Lost birth pair');}
      else if(status===0){quiet++;check(Math.abs((a&3)-(a>>2&3))<=1,'Quiet guard');}
      else if(status===3)abstained++;else throw Error('Unknown status');
    }
  }
  check(loadIn===loadOut&&drop===2*strict,'Load conservation/descent');
  check(strict===r.strict&&quiet===r.quiet&&abstained===r.abstained,'Settlement mismatch');
  const q=new Int32Array(n),seen=new Int32Array(n),depth=new Int32Array(n),supplier=new Uint8Array(n),
    top=new Int32Array(n),slots=new Array(n),comp=new Int32Array(n).fill(-1),components=[],samples=[];
  const selected=new Set([0,3,Math.floor(n/4),Math.floor(n/2),n-1]);let origins=0,events=0;
  // Traverse each owner's local receipt rule, keeping only the supplier mask per version.
  for(let u=0;u<n;u++){
    const stamp=u+1;let h=0,t=1,last=0;q[0]=u;seen[u]=stamp;depth[u]=0;supplier[u]=3;const mask=[0];
    while(h<t){const a=q[h++],d=depth[a];for(let s=0;s<3;s++){
      const v=adj[3*a+s];if(v<0||seen[v]===stamp)continue;
      seen[v]=stamp;depth[v]=d+1;supplier[v]=d?supplier[a]:s;q[t++]=v;
      last=d+1;mask[last]=(mask[last]??0)|(1<<supplier[v]);
    }}
    if(comp[u]<0){const id=components.length;components.push({root:u,owners:t,events:0});for(let j=0;j<t;j++){check(comp[q[j]]<0,'Component overlap');comp[q[j]]=id;}}
    check(components[comp[u]].owners===t,'Component closure');
    components[comp[u]].events+=last+1;top[u]=last;slots[u]=Uint8Array.from(mask);origins+=t;events+=last+1;
    if(level===1||selected.has(u)){
      const a=firstReceipts(wiring,u,last);check(a.complete&&a.last===last&&a.receipts.length===t,'First receipt count');
      for(const x of a.receipts)check(seen[x.offset]===stamp&&depth[x.offset]===x.version&&supplier[x.offset]===x.slot,'First receipt mismatch');
      samples.push({owner:u,origins:t,last_productive_version:last,seal_version:last+1});
    }
  }
  function compare(set,rule){
    let links=0;
    for(let x=0;x<set.size;x++){
      const u=set.offsetOf(x),k=set.version[x],p=[];check(k>=0&&k<=top[u],'Invalid event');
      if(k){check(slots[u][k]>0,'Empty productive version');p.push([u,k-1]);
        for(let s=0;s<3;s++){const v=adj[3*u+s];if(v>=0&&(rule==='consultations'||(slots[u][k]>>s&1)))p.push([v,Math.min(k-1,top[v])]);}}
      const expected=p.map(([v,j])=>{check(j>=0&&j<k&&j<=top[v]&&comp[v]===comp[u],'Invalid predecessor');return v+'/'+j;}).sort(),actual=[];
      for(let i=set.parentStart[x];i<set.parentStart[x+1];i++){const y=set.parents[i];actual.push(set.offsetOf(y)+'/'+set.version[y]);}
      actual.sort();check(expected.length===actual.length&&expected.every((v,i)=>v===actual[i]),'Direct predecessor mismatch');links+=actual.length;
    }return links;
  }
  const counts={},histories=[];
  for(const rule of ['credited','consultations']){
    const all=canonicalSet(wiring,{rule});check(all.size===events,'Canonical event count');
    counts[rule]=compare(all,rule);
    for(const {owner:u} of samples){const tip=level===1?top[u]:Math.min(top[u],16),local=causalSet(wiring,u,{tip,rule});
      histories.push({owner:u,tip,rule,events:local.size,links:compare(local,rule)});}
  }
  return {schema:'ldc.compact-consensus-atlas.v1',release:'20261203-electric-seams-v1',level,seed:region.seed.toString(),owners:n,events,
    settlement:{reciprocal_gateway_receipts:reciprocal,strict,quiet,abstained,sharp_birth_pairs_retained:strict,load_in:loadIn,load_out:loadOut,squared_load_drop:drop},
    components:components.sort((a,b)=>b.owners-a.owners||a.root-b.root),all_owner_origin_occurrences:origins,direct_dependencies:counts,
    first_receipt_crosschecks:samples,local_history_crosschecks:histories,
    certificate:{all_owner_first_arrival_replay:true,all_canonical_parent_matches:true,strict_predecessor_version_descent:true,full_large_local_exports:false,all_pair_closure_materialized:false,archive_bytes_compared:false},
    reading:'Deterministic replay, not independent archive acquisition. Local downsets inherit the least witnessed order; no relations between disconnected components are inferred. No physical clock, geometry, quantum field or gravity is established.'};
}
