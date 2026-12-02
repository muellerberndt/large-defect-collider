import {sha256} from './digest.js';
import {SwapView} from './encounter-swap-view.js';
import {verifyWorkLaw} from './encounter-swap-core.js';

const element=id=>document.getElementById(id);
const hex=data=>Array.from(new Uint8Array(data),v=>v.toString(16).padStart(2,'0')).join('');
const sign=branch=>branch.first===1?'Antisymmetric':branch.first===0?'Symmetric':'Parked or unread';
const labels=['Original remote A′','Original facing A','Original facing B','Original remote B′','Spare A','Spare B'];
const addr=arr=>arr[0]+' · port '+arr[1];

export class EncounterWorkView {
  constructor({base,context,verified,details,fmt,fail,sync}) {
    Object.assign(this,{base,context,verified,details,fmt,fail,sync});
    this.version=0;this.chosen=-1;
    this.view=new SwapView(element('work-graph'),index=>{this.chosen=index;this.draw();});
    element('work-phase').oninput=()=>this.draw();
    this.receipts=new Map();
    this.panel=element('work-panel');
    for(const id of ['work-plan','work-mode','work-coupling','work-shot'])element(id).onchange=()=>this.read().catch(fail);
    this.panel.ontoggle=()=>{if(this.panel.open)this.read().catch(fail);else sync();};
    element('work-next').onclick=()=>{
      if(!this.current)return;
      const {receipt,law}=this.current,index=receipt.findIndex((v,i)=>i>=Number(element('work-shot').value)&&law[v>>4].first===1);
      if(index>=0){element('work-shot').value=index+1;this.read().catch(fail);}
    };
  }

  parameters(url) {
    for(const [key,id] of [['work','work-plan'],['load','work-coupling'],['first','work-mode'],['wshot','work-shot']]){
      if(this.panel.open)url.searchParams.set(key,element(id).value);else url.searchParams.delete(key);
    }
  }

  async archive(manifest) {
    if(!this.dossier)this.dossier=this.verified(new URL('encounter-swap-work.json',this.base),manifest.workSHA256).then(v=>{
      const d=JSON.parse(new TextDecoder().decode(v));
      if(d.schema!=='ldc.herald-work/v1'||d.sourceSHA256!==manifest.sourceSHA256||d.operatorSHA256!==manifest.operatorSHA256)throw Error('Work receiver provenance differs.');
      verifyWorkLaw(this.context().arms,d);return d;
    });
    return this.dossier;
  }

  async journal(d,rec) {
    if(!this.receipts.has(rec.id))this.receipts.set(rec.id,(async()=>{
      const name=new URL(d.journalFile,this.base),first=rec.journalOffset,last=rec.journalOffset+rec.shots-1;
      let result;
      if(this.fullJournal)result=this.fullJournal.subarray(first,last+1);
      else{
        const response=await fetch(name,{headers:{Range:'bytes='+first+'-'+last}});
        if(!response.ok)throw Error('Unable to read the independent energy and load survey.');
        const raw=new Uint8Array(await response.arrayBuffer());
        if(response.status===206)result=raw;
        else{
          if(hex(await sha256(raw))!==d.journalSHA256)throw Error('The complete work ledger differs.');
          this.fullJournal=raw;result=raw.subarray(first,last+1);
        }
      }
      if(result.length!==rec.shots||hex(await sha256(result))!==rec.journalSHA256)throw Error('Named energy and load records differ.');
      const counts=Array.from({length:rec.counts.length},()=>[[0,0],[0,0]]);
      for(const b of result){
        const first=b>>4,high=(b>>3)&1,paid=(b>>2)&1,remaining=(b>>1)&1,restored=b&1;
        if(!counts[first]||high!==paid+remaining||restored!==paid)throw Error('Independent stock-energy or weight balance differs.');
        counts[first][high][paid]++;
      }
      if(JSON.stringify(counts)!==JSON.stringify(rec.counts))throw Error('Energy and load survey counts differ.');
      return result;
    })());
    return this.receipts.get(rec.id);
  }

  material(row,side,action) {
    const face=row['face'+side],remote=row['remote'+side],path=row['route'+side],other=row['gate'+side][1][1];
    if(action==='park')return labels[side==='A'?1:2]+' · remains at '+addr([face,path.at(-1)]);
    const stock=action==='miss'?'Independently mixed spare at '+addr([face,path[0]]):'Original partner from '+addr([remote,other]);
    return stock+' → '+face+' · '+path.join(' → ');
  }

  draw() {
    if(!this.scene)return;
    const stage=Number(element('work-phase').value),stepNames=['Original partners retained','Return across each birth gateway','First internal exchange','Delivery to facing mouths','Fresh exchange energy','Weight, outgoing stock and inverse'];
    element('work-phase-name').textContent=stepNames[stage];
    this.view.read({kind:"return-work",chosen:this.chosen,stage,...this.scene});
  }

  async read() {
    const ctx=this.context();
    if(!this.panel.open||!ctx?.trial)return;
    const ticket=++this.version,{manifest,source,trial,joined}=ctx,d=await this.archive(manifest);
    const plan=element('work-plan').value,mode=element('work-mode').value,coupling=element('work-coupling').value;
    const board=trial.board,ordinal=source.boards[board].orientationExamples[[joined.gateA[0][3]&3,joined.gateB[0][3]&3].join(',')];
    const rec=d.records.find(r=>r.board===board&&r.ordinal===ordinal&&r.plan===plan&&r.firstMode===mode&&r.coupling===coupling);
    if(!rec)throw Error('Missing registered remote work preparation.');
    const bytes=await this.journal(d,rec);
    if(ticket!==this.version||!this.panel.open)return;
    const law=d.terminalLaws[plan][mode],shot=Math.min(rec.shots,Math.max(1,Math.floor(Number(element('work-shot').value)||1)));
    const byte=bytes[shot-1],branch=law[byte>>4],high=(byte>>3)&1,work=(byte>>2)&1,remaining=(byte>>1)&1,restored=byte&1;
    this.current={receipt:bytes,law};
    if(this.view.g!==ctx.geometry){this.view.load(ctx.geometry);this.chosen=-1;}
    this.scene={actions:d.plans[plan],high,work,remaining,restored,first:branch.first};this.draw();
    element('work-shot').value=shot;element('work-shot').max=rec.shots;
    element('work-next').disabled=!bytes.some((v,i)=>i>=shot&&law[v>>4].first===1);
    const selected=d.groups[board][plan][mode][coupling],cond=selected.anti||selected.all;
    const witness=ordinal===joined.ordinal?'Selected source ':'Orientation-matched reference ';
    const entries=[['At facing A',this.material(joined,'A',d.plans[plan][0])],['At facing B',this.material(joined,'B',d.plans[plan][1])],
      ['Recorded exposure',witness+ordinal+' · '+shot+' of '+rec.shots],['First facing receipt',sign(branch)+' · '+branch.marker],
      ['Fresh exchange-energy meter',high+' gap'],['Independent load gain / residual stock energy',work+' / '+remaining+' gaps'],
      ['Triggered inverse on paid output',restored?'Weight fell one gap and the stock regained one gap':'No paid output to return'],
      [selected.anti?'Mean work per first antisymmetric receipt':'Mean work over all preparations',this.fmt(cond.workGapsPerPreparation)+' · finite '+this.fmt(cond.predictedPaid)],
      ['Independent storage readings in this comparison',this.fmt(cond.loadsRaised)+' raised / '+this.fmt(cond.exposures)+' booked']];
    this.details(element('work-readings'),entries);
    element('work-status').textContent='Verified '+this.fmt(rec.shots)+' joint records from the second exchange meter, outgoing stock, independent weight and inverse. The return compares local stock identity on '+this.fmt(d.nativeAudits[board].sources)+' actual quiet meetings.';
    this.sync();
  }
}
