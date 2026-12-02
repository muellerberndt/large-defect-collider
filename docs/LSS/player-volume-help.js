import {guideLength} from './campaign-volume-engine.js';

// Hit areas use the same projected points and CSS pixels as the painted meter.
export function volumeTargets() {
  const areas=[];
  const readings=[];
  function add(contains,text) {
    areas.push({contains,text});
    if(!readings.includes(text))readings.push(text);
  }
  return {
    readings,
    box(x,y,w,h,text) { add((px,py)=>px>=x&&px<=x+w&&py>=y&&py<=y+h,text); },
    disc(x,y,r,text) { add((px,py)=>Math.hypot(px-x,py-y)<=r,text); },
    ring(x,y,lo,hi,text) { add((px,py)=>{const d=Math.hypot(px-x,py-y);return d>=lo&&d<=hi;},text); },
    segment(x,y,endX,endY,text) {
      const dx=endX-x,dy=endY-y,length=dx*dx+dy*dy;
      if(!length)return;
      add((px,py)=>{
        const t=((px-x)*dx+(py-y)*dy)/length;
        return t>=0&&t<=1&&Math.hypot(px-x-t*dx,py-y-t*dy)<=5;
      },text);
    },
    cap(cam,mark,threshold,text) {
      const axis=cam.project(mark.direction),r=cam.radius*mark.radius;
      if(r<=0)return;
      const nx=(axis[0]-cam.cx)/cam.radius,ny=(axis[1]-cam.cy)/cam.radius,nz=Math.abs(axis[2]);
      add((px,py)=>{
        const x=(px-cam.cx)/r,y=(py-cam.cy)/r,d=1-x*x-y*y;
        return d>=0 && x*nx+y*ny+Math.sqrt(d)*nz>=threshold;
      },text);
    },
    cone(ctx,cx,cy,loop,text) {
      // The browser already supplies the projected circular mouth. Keep each
      // triangle's winding consistent when the mouth projects across the apex.
      const path=new Path2D();
      for(let i=1;i<loop.length;i++){
        let a=loop[i-1],b=loop[i];
        if((a[0]-cx)*(b[1]-cy)<(b[0]-cx)*(a[1]-cy))[a,b]=[b,a];
        path.moveTo(cx,cy);path.lineTo(a[0],a[1]);path.lineTo(b[0],b[1]);path.closePath();
      }
      add((px,py)=>{
        ctx.save();ctx.setTransform(1,0,0,1,0,0);
        const inside=ctx.isPointInPath(path,px,py);ctx.restore();return inside;
      },text);
    },
    at(x,y) {
      for(let i=areas.length-1;i>=0;i--)if(areas[i].contains(x,y))return areas[i].text;
      return null;
    }
  };
}

const fmt=new Intl.NumberFormat('en-US',{maximumFractionDigits:4});
const guideGrid='The faint globe and its dotted grid orient the view around Observer 0. Inspect the bright overlays to see what each instrument registered or inferred.';
export function volumeSummary(scene,frame) {
  let meaning;
  if(frame.shells)meaning='Each bright layer collects reports that first reached Observer 0 at the same journal entry. A larger radius means a later receipt.';
  else if(frame.slotRegister)meaning='Each numbered box is one gateway of Observer 0. A flash means that this observer compared its own word with its neighbor’s word.';
  else if(frame.local)meaning=localExplanation(scene,frame.local);
  else if(frame.marks?.some(m=>m.window))meaning='N and F are installed detectors. An illuminated window means Observer 0 has received a click from its native reader.';
  else if(frame.marks?.length)meaning=scene.label==='Compatible charts'?'The markers show two spatial assignments that fit the same recorded event order.':
      frame.marks[0].type==='candidate'?'The markers show alternative preparations tested against the same detector readings.':
      scene.label==='Boundary survey'?'The shells compare circumferences measured around prepared loops.':
      'The interval gives the compatible distances. A cone gives the compatible directions. These bounds come from the returned detector readings.';
  else if(scene.label==='No volume reading')meaning='This replay supplies screen records. Observer 0 has no calibrated measurement of their spatial location.';
  else if(frame.totalReceipts)meaning='The bars count reports that have arrived at Observer 0. The experiment uses those reports for its central comparison.';
  else meaning='The center identifies the receiving observer. Its pulse marks a newly acquired local reading.';
  return meaning+' Focus the sphere and use the left or right arrow to inspect its marks.';
}

export function shellExplanation(shell) {
  return 'Journal '+shell.version+' grouped '+fmt.format(shell.count)+' newly received '+(shell.count===1?'origin report':'origin reports')+
    '. Shell radius encodes the order of receipt. The bright texture shows the batch without assigning a direction to any origin.';
}

export function localExplanation(scene,local) {
  const name=scene.label;
  if(!Number.isFinite(local.value))return 'The selected preparation has no reading from this central detector at the current step.';
  if(local.source==='prediction'||local.sampled===false)
    return name+' · '+fmt.format(local.value)+'. The dial shows the model’s predicted local response. Repeated detector trials could measure it.';
  if(local.source==='detector')
    return 'Observer 0’s detector gave a positive reading in '+fmt.format(local.value*100)+'% of the repeated preparations.';
  if(local.kind==='signed')return 'The simulated central station recorded signed load '+fmt.format(local.value)+'. The sign identifies its enrolled charge register.';
  return name+' · '+fmt.format(local.value)+'. This dial reads occupation at the central native station.';
}

export function centerExplanation(scene,frame) {
  if(frame.local)return localExplanation(scene,frame.local);
  if(frame.centralPulse)return 'A new reading reached Observer 0 at this step. '+frame.reading+'.';
  if(frame.central || frame.count>0)return 'The central dot identifies Observer 0 and its retained journal. '+frame.reading+'.';
  return 'Observer 0 is at the center of this display. '+(scene.label==='No volume reading'?'This preparation has no measured spatial position.':guideGrid);
}

export function coordinateExplanation(scene,mark,retainedEpoch) {
  if(mark.window){
    const window=mark.tag?(mark.tag.label==='N'?'Near window N':'Far window F')+' is registered to native detector '+mark.tag.offset:'This is an installed detector window';
    const outcome=mark.click==null?'Its report is still in transit.':mark.click===1?'Observer 0 has received a click.':'Observer 0 has received a zero.';
    return window+'. '+outcome+' Either source can contribute to a click in this window.';
  }
  if(mark.type==='candidate'){
    if(scene.label==='Compatible charts')return 'This event placement belongs to the '+(mark.arm?'lifted':'flat')+' chart. Both charts reproduce the same recorded event order.';
    return 'This mark shows a prepared alternative in the comparison. '+(mark.distinguishing
      ?'The returned detector records distinguish the two preparations.':'The records received so far leave the alternatives unresolved.');
  }
  if(scene.label==='Boundary survey')return 'This shell shows a circumference reading from a calibrated ruler loop in a prepared chart. Its thickness shows the measurement interval.';
  const depth=mark.bounds.map(n=>(n*guideLength).toFixed(2)).join('–');
  const identity=mark.tag?'Emitter '+mark.tag.label+' at native station '+mark.tag.offset:'Source fit';
  const previous=retainedEpoch==null?'':' Retained from acquisition '+retainedEpoch+'.';
  if(mark.type==='range')return identity+' · '+depth+' guide units from Observer 0. The calibrated counts constrain distance while bearing remains unresolved.'+previous;
  return identity+' · '+depth+' guide units. The cone contains directions within '+mark.halfAngle.toFixed(1)+'° of the fitted bearing. '+(mark.tag
    ?'The gold dots sample this uncertainty region.':'The central ray marks the fitted direction.')+previous;
}

export {guideGrid};
