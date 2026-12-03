import {localLink} from './player-shell.js';
import {wholeSpherePorts} from './whole-sphere.js';

const fmt=n=>n==null?'Unread':n>0?'+'+n:String(n);
const text=(tag,value,className)=>{
  const e=document.createElement(tag);if(value!=null)e.textContent=value;if(className)e.className=className;return e;
};
const field=(dl,name,value)=>{const row=text('div');row.append(text('dt',name),text('dd',value));dl.append(row);};
function address(data,suffix){return (BigInt(data.address_base)+BigInt(suffix)).toString();}
function verify(data,r){
  const end=(p,name)=>address(data,r[p+'_'+name]);
  for(const [p,q] of [['first','second'],['second','first']]){
    const ports=wholeSpherePorts('l202',end(p,'offset'));
    const contact=ports[r[p+'_slot']],formation=ports[r[p+'_formation_slot']];
    if(contact.offset!==end(q,'offset')||contact.reverse_slot!==r[q+'_slot']||formation.offset!==end(p,'partner_offset')||
      r[p+'_contact_byte']!==5||r[p+'_contact_flux_thirds']!==0||r[p+'_formation_rank']>=r.contact_rank||
      r[p+'_birth_flux_thirds']!==-r[p+'_partner_flux_thirds']||r[p+'_settled_charge_thirds']-r[p+'_initial_charge_thirds']!==r[p+'_birth_flux_thirds'])
      throw Error('The encounter disagrees with a native formation or contact receipt.');
  }
  if(new Set([r.first_offset,r.second_offset,r.first_partner_offset,r.second_partner_offset]).size!==4)throw Error('Encounter participants are not distinct.');
}
function diagram(r,selected){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 540 176');svg.setAttribute('class','encounter-diagram');svg.setAttribute('role','img');
  svg.setAttribute('aria-label','Two independently formed pairs and the later quiet contact of their facing members.');
  function add(tag,attrs,value){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(value!=null)e.textContent=value;svg.append(e);}
  const xs=[77,203,337,463],ys=76,labels=['Partner A','Facing A','Facing B','Partner B'];
  const ids=[r.first_partner_offset,r.first_offset,r.second_offset,r.second_partner_offset],selectedNodes={first:[0,1],contact:[1,2],second:[2,3]}[selected];
  for(const [i,label] of ['Birth A','Quiet contact','Birth B'].entries()){
    const active=selectedNodes[0]===i;
    add('line',{x1:xs[i],y1:ys,x2:xs[i+1],y2:ys,stroke:active?'#ffc779':'#61c7c4','stroke-width':active?3.2:2});
    add('text',{x:(xs[i]+xs[i+1])/2,y:ys-25,'text-anchor':'middle'},label);
  }
  xs.forEach((x,i)=>{const active=selectedNodes.includes(i);add('circle',{cx:x,cy:ys,r:12,fill:active?'#f2c177':'#173b41',stroke:active?'#ffe5af':'#76dedb','stroke-width':2});
    add('text',{x,y:ys+35,'text-anchor':'middle'},labels[i]);add('text',{x,y:ys+54,'text-anchor':'middle'},ids[i]);});
  return svg;
}
export function renderEncounter(results,data,pair,quantity){
  const r=data.record;verify(data,r);
  const panels=text('div',null,'encounter-grid'),gate=text('article',null,'encounter-panel'),read=text('article',null,'encounter-panel');
  gate.append(text('h3','Recorded contact'),diagram(r,pair));
  const summary=text('dl');
  field(summary,'First birth rank',r.first_formation_rank);field(summary,'Second birth rank',r.second_formation_rank);field(summary,'Quiet contact rank',r.contact_rank);
  field(summary,'Source geometry',{across:'Different footprints',within:'Same footprint',incomplete:'Incomplete source geometry'}[r.kind]);
  gate.append(summary);
  const label={contact:'Facing halves',first:'First formation',second:'Second formation'}[pair];
  read.append(text('h3',label+' · '+{electric:'signed electric flux',charge:'material charge',route:'native receipts',terminal:'terminal records'}[quantity]));
  const dl=text('dl'),prefix=pair==='contact'?'first':pair;
  if(quantity==='electric'){
    if(pair==='contact'){field(dl,'Facing A outward (e/3)',fmt(r.first_contact_flux_thirds));field(dl,'Facing B outward (e/3)',fmt(r.second_contact_flux_thirds));}
    else{field(dl,'Facing endpoint outward (e/3)',fmt(r[prefix+'_birth_flux_thirds']));field(dl,'Original partner outward (e/3)',fmt(r[prefix+'_partner_flux_thirds']));}
  }else if(quantity==='charge'){
    for(const p of pair==='contact'?['first','second']:[prefix]){
      field(dl,p==='first'?'Facing A before → after primary (e/3)':'Facing B before → after primary (e/3)',fmt(r[p+'_initial_charge_thirds'])+' → '+fmt(r[p+'_settled_charge_thirds']));
    }
  }else if(quantity==='terminal'){
    for(const p of pair==='contact'?['first','second']:[prefix])field(dl,p==='first'?'Facing A disposition':'Facing B disposition',String(r[p+'_terminal_status']??'Unread').replaceAll('_',' '));
  }else if(pair==='contact'){
    field(dl,'Facing A / B material words',r.first_contact_byte+' / '+r.second_contact_byte);
    field(dl,'A / B incoming loads','1 / 1');field(dl,'A / B gateway slots',r.first_slot+' / '+r.second_slot);
    field(dl,'A / B material mouths',r.first_mouth+' / '+r.second_mouth);
  }else{
    field(dl,'Facing endpoint native offset',r[prefix+'_offset']);field(dl,'Original partner offset',r[prefix+'_partner_offset']);
    field(dl,'Formation slot',r[prefix+'_formation_slot']);field(dl,'Formation rank',r[prefix+'_formation_rank']);
  }
  const a=text('a','Inspect this native pair');a.href=localLink('./',{board:'l202',run:data.run,station:address(data,r[prefix+'_offset']),row:r[prefix+'_row'],
    partner:address(data,pair==='contact'?r.second_offset:r[prefix+'_partner_offset'])});
  const b=text('a','Download encounter records');b.href=data.url;
  const receipt=text('a','Measurement receipt');receipt.href=data.manifest;
  const links=text('div',null,'sources');links.append(a,document.createTextNode(' · '),b,document.createTextNode(' · '),receipt);
  read.append(dl,links);panels.append(gate,read);results.replaceChildren(panels);
}
