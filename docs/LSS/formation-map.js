import {element,localLink} from './player-shell.js';
import {energy,summarize,matches,exportGroups} from './formation-profiles.js';
const by=id=>document.getElementById(id);
const count=n=>n.toLocaleString('en-US');
const fraction=(n,d)=>d ? (100*n/d).toFixed(2)+'%' : '—';
const mean=n=>n==null ? '—' : n.toFixed(5);
const palette=['#58758a','#73e6a3','#f6c269','#d59efa','#78d7ee','#ff927c','#f4f3d6'];
const sorted=values=>[...new Set(values)].sort((a,b)=>a-b);
const fields=['shape','seams','energy','receiver','class_id'];
const glyphs={
  single_seam_dipole:[[7,12,41,12],[7,12,41,12]],
  extended_balanced_path:[[4,12,24,12,44,12],[4,12,44,12]],
  path_with_internal_face_sum:[[4,12,24,12,44,12],[4,12,24,12,44,12]],
  branched_component:[[4,12,24,12,42,4,24,12,42,20],[4,12,24,12,42,4,42,20]]
};
// Schematic graph of the face connection, with filled marks on a sample collar.
function glyph(shape) {
  const [points,marks]=glyphs[shape];
  const make=name=>document.createElementNS('http://www.w3.org/2000/svg',name);
  const svg=make('svg'), line=make('polyline');
  svg.setAttribute('viewBox','0 0 48 24');
  svg.setAttribute('aria-hidden','true');
  line.setAttribute('points',points.join(' '));
  line.setAttribute('fill','none');
  svg.append(line);
  const seen=new Set();
  for(let i=0;i<points.length;i+=2) {
    const xy=points.slice(i,i+2).join(',');
    if(seen.has(xy)) continue;
    seen.add(xy);
    const dot=make('circle');
    dot.setAttribute('cx',points[i]);
    dot.setAttribute('cy',points[i+1]);
    dot.setAttribute('r','3');
    if(marks.some((x,j)=>j%2===0 && x===points[i] && marks[j+1]===points[i+1])) dot.setAttribute('class','mark');
    svg.append(dot);
  }
  return svg;
}
function download(p, groups) {
  const blob=new Blob([exportGroups(p,groups)],{type:'text/csv;charset=utf-8'});
  const a=element('a');
  a.href=URL.createObjectURL(blob);
  a.download=p.run+'-formation-groups.csv';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function button(text,value,selected,choose) {
  const node=element('button',text);
  node.setAttribute('aria-pressed',String(selected===value));
  node.onclick=()=>choose(selected===value ? '' : value);
  return node;
}
function shapeRow(shape,label,help,groups,bins,filters,change) {
  const row=element('div',null,'shape-row');
  const select=button(label,shape,filters.shape,shape=>change({shape}));
  select.className='shape-name';
  select.prepend(glyph(shape));
  select.dataset.help=help+' Select to filter the energy counts and footprint list.';
  const included=groups.filter(g=>g.shape===shape);
  const full=summarize(included);
  const s=filters.energy ? summarize(included.filter(g=>String(energy(g))===filters.energy)) : full;
  const bar=element('div',null,'shape-bar');
  const description=[];
  for(const u of bins) {
    const n=full.bins.get(u);
    if(!n) continue;
    const segment=element('i');
    segment.style.width=100*n/full.count+'%';
    segment.style.setProperty('--bin',palette[u*2]);
    if(filters.energy && filters.energy!==String(u)) segment.className='muted';
    bar.append(segment);
    description.push('U = '+u+' for '+count(n)+' ('+fraction(n,full.count)+')');
  }
  bar.setAttribute('role','img');
  bar.tabIndex=0;
  bar.dataset.help=label+' · '+(description.join(' · ')||'No matching records.');
  bar.setAttribute('aria-label',bar.dataset.help);
  const total=element('span',count(s.count),'shape-count');
  total.append(element('span',s.classes+(s.classes===1?' class':' classes'),'profile-small'));
  total.dataset.help=count(s.count)+' complete footprints across '+count(s.classes)+' signed classes.';
  row.append(select,total,bar);
  for(const [name,text,tip] of [
    ['Mean U',mean(s.mean),'Average zero-reference U per footprint.'],
    ['U / seam',mean(s.perSeam),'Total zero-reference U divided by '+count(s.seams)+' strict seams.'],
    ['Delivery',fraction(s.tagged,s.count),count(s.tagged)+' footprints with a tagged delivery to a third observer.'],
    ['Z read',fraction(s.z,s.count),count(s.z)+' footprints with a Z reading on at least one delivery.']
  ]) {
    const value=element('span',text,'shape-value');
    value.dataset.label=name;
    value.dataset.help=tip;
    row.append(value);
  }
  return row;
}
export function mountMap(p,params,shapes,help,refresh) {
  const box=by('formation-map'), checks=by('candidates');
  by('matched-examples').hidden=p.run!=='level202-r7904';
  const classes=new Map(p.groups.map(g=>[g.class_id,g.shape]));
  // Keep a cut-to-cut comparison at the requested value even if its count is zero.
  const requested=params.get('energy')?.trim(), u=Number(requested);
  const selectedEnergy=requested && palette[2*u] ? String(u) : '';
  const bins=sorted([...p.groups.map(energy),...(selectedEnergy ? [u] : [])]);
  by('map-scope').textContent='Level 202  /  Radius '+count(Number(p.run.split('-r')[1]))+'  /  '+
    count(p.footprints)+' footprints  /  '+count(classes.size)+' signed classes';
  const source=element('a','Download group data');
  source.href=new URL('data/profiles/'+p.run+'.json',import.meta.url);
  by('map-source').append(count(p.strict_links)+' strict seams. '+count(p.truncated_components)+
    ' boundary components excluded. Run SHA-256 '+p.native_manifest_sha256+'. ',source);
  const sizes=p.groups.map(g=>g.edges), seams=Number(params.get('seams'));
  if(Number.isSafeInteger(seams) && seams>0) sizes.push(seams);
  for(const n of sorted(sizes)) by('seams').add(new Option(String(n),String(n)));
  for(const id of sorted(classes.keys())) by('class_id').add(new Option(id+' · '+shapes[classes.get(id)],String(id)));
  const f={shape:Object.hasOwn(glyphs,params.get('shape')) ? params.get('shape') : '',
    energy:selectedEnergy};
  const common=['','tagged','z','lower_only','upper_only'];
  for(const key of ['seams','receiver','class_id']) {
    const input=by(key);
    input.value=key==='seams' ? String(seams) : params.get(key)||'';
    if(!input.value) input.value='';
    f[key]=input.value;
    input.onchange=()=>{
      if(key==='receiver' && !common.includes(input.value)) checks.checked=false;
      change({[key]:input.value,...(key==='class_id'?{shape:''}:{})});
    };
  }
  const clear=()=>{
    checks.checked=false;
    by('query').value='';
    change(Object.fromEntries(fields.map(k=>[k,''])));
  };
  by('reset-map').onclick=clear;
  for(const [key,seams] of [['compare-two','2'],['compare-three','3']]) by(key).onclick=()=>{
    checks.checked=false;
    by('query').value='';
    change({shape:'',seams,class_id:'',receiver:'',energy:''});
  };
  function change(values) {
    if(values.shape && f.class_id && classes.get(Number(f.class_id))!==values.shape) f.class_id='';
    Object.assign(f,values);
    for(const key of ['seams','receiver','class_id']) by(key).value=f[key];
    refresh();
  }
  let last='';
  function draw() {
    if(checks.checked && !common.includes(f.receiver)) by('receiver').value=f.receiver='';
    const filters={...f,candidate:checks.checked?'sm':''};
    const signature=JSON.stringify(filters);
    if(signature===last) return;
    last=signature;
    const focus=box.contains(document.activeElement) ? document.activeElement?.dataset.focus : null;
    const fixed={...filters,shape:'',energy:''};
    const base=p.groups.filter(g=>matches(g,fixed));
    const group=base.filter(g=>!f.shape || g.shape===f.shape);
    const selected=group.filter(g=>!f.energy || String(energy(g))===f.energy);
    const header=element('div',null,'shape-row shape-header');
    for(const name of ['Select a shape','Footprints','Energy mix · all U','Mean U','U / seam','Delivery','Z read'])
      header.append(element('span',name));
    const rows=Object.keys(glyphs).map(shape=>{
      const row=shapeRow(shape,shapes[shape],help[shape],base,bins,f,change);
      row.querySelector('button').dataset.focus=shape;
      return row;
    });
    by('shape-rows').replaceChildren(header,...rows);
    const all=summarize(group), s=summarize(selected);
    by('energy-bins').replaceChildren(...['',...bins.map(String)].map(value=>{
      const n=value==='' ? all.count : all.bins.get(Number(value))||0;
      const b=button(null,value,f.energy,energy=>change({energy}));
      b.dataset.focus='u'+value;
      const label=element('span',value===''?'All U':'U '+value);
      if(value!=='') {
        const dot=element('i',null,'energy-dot');
        dot.style.setProperty('--bin',palette[Number(value)*2]);
        label.prepend(dot);
      }
      b.append(label,element('b',count(n)));
      b.disabled=!n && value!==f.energy && value!=='';
      b.dataset.help=count(n)+' footprints'+(value ? ' at '+value+' field units ('+fraction(n,all.count)+')' : ' across all formation energies')+'.';
      return b;
    }));
    const result=by('map-result');
    result.replaceChildren(element('strong',(f.shape?shapes[f.shape]:'All shapes')+' · '+count(s.count)+
      (s.count===1?' footprint':' footprints')));
    if(s.count) {
      result.append(' across '+s.classes+(s.classes===1?' signed class. ':' signed classes. ')+
        count(s.tagged)+' with a delivery, '+count(s.z)+' with a Z reading.');
    } else result.append('. Clear a filter to widen the comparison.');
    for(const [key,n] of [['compare-two','2'],['compare-three','3']])
      by(key).setAttribute('aria-pressed',String(f.seams===n && !f.shape && !f.energy && !f.class_id && !f.receiver && !checks.checked));
    by('export-map').disabled=!s.count;
    by('export-map').onclick=()=>download(p,selected);
    if(focus) box.querySelector('[data-focus="'+focus+'"]')?.focus({preventScroll:true});
  }
  return {filters:f, draw};
}

// The comparison is always class-wide, even when the list has been narrowed.
export function peers(p,detail,u) {
  const item=detail.footprint;
  if(p.catalogue_sha256!==detail.catalogue_sha256 || p.run!==detail.run || u!==energy(item))
    throw Error('The formation comparison does not match this signed record.');
  const groups=p.groups.filter(g=>g.class_id===item.class_id);
  const s=summarize(groups);
  const panel=element('section',null,'related-energy');
  const readings=detail.seams.map(link=>'('+link.first_primary_flux_thirds+', '+link.second_primary_flux_thirds+')');
  panel.append(element('p','Endpoint pairs in thirds of e  ·  '+readings.join('  ·  ')),
    element('p',count(s.bins.get(u))+' of '+count(s.count)+' footprints in signed class '+item.class_id+
      ' share this energy. Select a value to see the matching records.'));
  const links=element('div',null,'profile-links');
  for(const value of sorted(s.bins.keys())) {
    const a=element('a','U '+value+'  ('+count(s.bins.get(value))+')');
    a.href=localLink('catalogue.html',{run:p.run,class_id:item.class_id,energy:value});
    links.append(a);
  }
  panel.append(links);
  return panel;
}
