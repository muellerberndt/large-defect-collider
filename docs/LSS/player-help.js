// All three catalogue pages share one tooltip. Canvas renderers supply the
// measurement under the pointer, while keyboard focus uses a frame summary.
const canvasDetails=new WeakMap();
const toggles=[];
let bubble,owner,point,hovered,focusOwner,touch,inspect=false,dismissed,hideTimer;

const targetOf=node=>node instanceof Element?node.closest('[data-help]'):null;
const positionOf=e=>({x:e.clientX,y:e.clientY});
function describe(el,add){
  if(!el)return;
  if(el.matches('label')&&el.control)el=el.control;
  const ids=(el.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!=='ldc-tooltip');
  if(add)ids.push('ldc-tooltip');
  if(ids.length)el.setAttribute('aria-describedby',ids.join(' '));
  else el.removeAttribute('aria-describedby');
}
function hide(){
  clearTimeout(hideTimer);
  describe(owner,false);
  owner=null;point=null;
  if(bubble)bubble.hidden=true;
}
function position(){
  if(!owner||bubble.hidden)return;
  const r=owner.getBoundingClientRect(),w=bubble.offsetWidth,h=bubble.offsetHeight;
  const x=point?.x??r.left+r.width/2,y=point?.y??r.bottom;
  const top=y+14+h<=innerHeight-8?y+14:(point?.y??r.top)-h-12;
  bubble.style.left=Math.max(8,Math.min(x+10,innerWidth-w-8))+'px';
  bubble.style.top=Math.max(8,Math.min(top,innerHeight-h-8))+'px';
}
function show(el,anchor,detail){
  clearTimeout(hideTimer);
  if(!el||!el.isConnected||dismissed===el)return;
  const message=(detail?canvasDetails.get(el):null)||el.dataset.help;
  if(!message){hide();return;}
  const container=el.closest('dialog[open]')??document.body;
  if(bubble.parentElement!==container)container.append(bubble);
  if(owner!==el){describe(owner,false);describe(el,true);}
  owner=el;point=anchor;
  if(bubble.textContent!==message)bubble.textContent=message;
  bubble.hidden=false;position();
}
function changeInspect(active){
  inspect=active;document.body.classList.toggle('inspecting-help',active);
  for(const button of toggles)button.setAttribute('aria-pressed',String(active));
  document.dispatchEvent(new CustomEvent('ldc-help-mode',{detail:{active}}));
}
export function mountHelp(){
  if(bubble)return;
  bubble=document.createElement('div');
  bubble.id='ldc-tooltip';bubble.setAttribute('role','tooltip');bubble.hidden=true;
  document.body.append(bubble);
  for(const host of document.querySelectorAll('.mast .mast-tools, dialog .detail-head')){
    if(host.matches('.mast-tools')){
      const guide=document.createElement('a');
      guide.className='manual-link';guide.href='help.html';guide.textContent='Help';
      guide.setAttribute('aria-label','Help · Collider manual');
      if(location.pathname.endsWith('/help.html'))guide.setAttribute('aria-current','page');
      host.append(guide);
    }
    const b=document.createElement('button');
    b.type='button';b.className='help-toggle';b.textContent='?';
    b.dataset.help='Read the display. Hover or focus a label for its meaning. On a touchscreen, turn on ? and tap a mark or control. Tap ? again to resume normal controls.';
    b.setAttribute('aria-label','Explain the display');b.setAttribute('aria-pressed','false');
    b.addEventListener('click',()=>{
      changeInspect(!inspect);dismissed=null;
      if(inspect)show(b,null,false);
      else hide();
    });
    host.append(b);toggles.push(b);
  }
  document.addEventListener('pointerover',e=>{
    if(e.pointerType==='touch')return;
    if(e.target===bubble){clearTimeout(hideTimer);return;}
    const el=targetOf(e.target);
    if(el===hovered)return;
    hovered=el;dismissed=null;
    if(el&&!touch)show(el,positionOf(e),true);
  });
  document.addEventListener('pointerout',e=>{
    if(e.pointerType==='touch'||e.relatedTarget===bubble)return;
    if(e.target!==bubble && targetOf(e.target)===targetOf(e.relatedTarget))return;
    hovered=null;
    if(!targetOf(e.relatedTarget))hideTimer=setTimeout(()=>{if(focusOwner?.contains(document.activeElement))show(focusOwner,null,false);else hide();},240);
  });
  document.addEventListener('focusin',e=>{
    focusOwner=targetOf(e.target);
    if(!focusOwner||touch)return;
    if(owner===focusOwner && point && canvasDetails.get(owner))return;
    dismissed=null;show(focusOwner,null,false);
  });
  document.addEventListener('focusout',e=>{
    if(targetOf(e.target)===focusOwner){focusOwner=null;if(!hovered&&!touch)hide();}
  });
  document.addEventListener('pointerdown',e=>{
    if(e.target===bubble)return;
    dismissed=null;clearTimeout(hideTimer);
    touch={id:e.pointerId,start:positionOf(e),target:targetOf(e.target),drag:false};
    if(inspect && touch.target?.matches('input,select,textarea'))e.preventDefault();
    hide();
  },true);
  document.addEventListener('pointermove',e=>{
    if(touch?.id===e.pointerId && Math.hypot(e.clientX-touch.start.x,e.clientY-touch.start.y)>6){
      touch.drag=true;if(owner)hide();
    }else if(!touch && !owner && e.pointerType!=='touch'){
      const el=targetOf(e.target);
      if(el && dismissed!==el){hovered=el;show(el,positionOf(e),true);}
    }
  },true);
  document.addEventListener('pointerup',e=>{
    if(touch?.id!==e.pointerId)return;
    const {target:el,drag}=touch;touch=null;
    if(drag||!el||el.classList.contains('help-toggle'))return;
    if(e.pointerType!=='touch'||inspect||el.matches('canvas')||!el.closest('a,button,input,select,textarea,summary,[role=option]')){
      show(el,positionOf(e),true);
    }
  });
  document.addEventListener('pointercancel',()=>{touch=null;hide();});
  document.addEventListener('click',e=>{
    const el=targetOf(e.target);
    if(inspect && el && !el.classList.contains('help-toggle')){
      e.preventDefault();e.stopImmediatePropagation();dismissed=null;
      show(el,e.detail?positionOf(e):null,!!e.detail);
    }
  },true);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && (owner||inspect)){
      const wasInspecting=inspect;
      dismissed=owner;hide();changeInspect(false);
      if(wasInspecting){e.preventDefault();e.stopImmediatePropagation();}
    }
  },true);
  document.addEventListener('close',()=>{hovered=null;focusOwner=null;dismissed=null;hide();changeInspect(false);},true);
  document.addEventListener('scroll',e=>{if(e.target!==bubble)hide();},true);addEventListener('resize',hide);
}
export function canvasHelp(canvas){
  return {
    get inspecting(){return inspect;},
    setSummary(text){
      if(canvas.dataset.help===text)return;
      canvas.dataset.help=text;
      if(owner===canvas && !canvasDetails.get(canvas))show(canvas,point,false);
    },
    setText(text,anchor){
      canvasDetails.set(canvas,text??'');
      if(!touch && owner===canvas && (hovered===canvas||focusOwner===canvas||anchor))show(canvas,anchor??point,true);
    }
  };
}
