import {observerStage, observerStations} from './native-observer.js';

const byId = id => document.getElementById(id);
const svgNamespace = 'http://www.w3.org/2000/svg';
let lastStation, lastPortMap;
const materials = new Map();

function vector(tag, attrs, text) {
  const node = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  if (text != null) node.textContent = text;
  return node;
}

function labelMaterialPorts(board, station, svg) {
  if (station.mouths?.length===3) {
    for (const label of svg.querySelectorAll('[data-material-slot]')) {
      label.textContent='Port '+station.mouths[Number(label.dataset.materialSlot)];
    }
    return;
  }
  const base = window.catalogueDataBase;
  const key = [base,board,station.offset].join(':');
  if (!materials.has(key)) {
    materials.set(key,import('./material-ports.js')
      .then(({materialPortChart})=>materialPortChart(board,station,{base}))
      .catch(()=>null));
    if (materials.size>128) materials.delete(materials.keys().next().value);
  }
  materials.get(key).then(ports=>{
    if (!ports || svg!==lastPortMap || station!==lastStation) return;
    for (const label of svg.querySelectorAll('[data-material-slot]')) {
      const port=ports[Number(label.dataset.materialSlot)];
      if (Number.isInteger(port)) label.textContent='Port '+port;
    }
  });
}

function drawPorts(wiring, offset, activePeer, onSelect) {
  const box = byId('observer-ports');
  const station = wiring?.byOffset?.get(offset);
  if (!station) {
    lastStation = null;
    box.replaceChildren();
    return;
  }
  if (station !== lastStation) {
    lastStation = station;
    const svg = vector('svg', {viewBox:'0 0 260 165', role:'group', 'aria-label':'This observer’s native gateway slots and material ports'});
    lastPortMap = svg;
    const cx = 130, cy = 82;
    const marks = [], bearings = [];
    for (const port of station.neighbors) {
      if (!Number.isFinite(port.x) || !Number.isFinite(port.y)) continue;
      const dy = port.y - station.y;
      const x = cx + 27 * (port.x - station.x + .5 * dy);
      const y = cy - 27 * Math.sqrt(3) / 2 * dy;
      svg.append(vector('line', {x1:cx, y1:cy, x2:x, y2:y, 'data-peer':port.offset}));
      bearings.push(Math.atan2(y-cy, x-cx));
      const group = vector('g', {'data-peer':port.offset});
      group.append(vector('circle', {cx:x, cy:y, r:4}));
      const labelY = y > cy ? y + 17 : y - 8;
      group.append(vector('text', {x, y:labelY, 'text-anchor':'middle'}, 'Gate '+port.slot));
      const materialY = labelY+(y>cy?13:-13);
      group.append(vector('text', {x,y:materialY,'text-anchor':'middle','data-material-slot':port.slot,class:'material-slot'}));
      if (wiring.byOffset.has(port.offset)) {
        group.setAttribute('role', 'button');
        group.setAttribute('tabindex', '0');
        group.setAttribute('aria-label', 'Read from neighboring station '+port.offset+' on gateway slot '+port.slot);
        group.append(vector('title', {}, 'Read from '+port.offset));
        group.prepend(vector('circle', {cx:x, cy:y, r:14, class:'port-hit'}));
        group.addEventListener('click', () => onSelect(port.offset));
        group.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') {event.preventDefault(); onSelect(port.offset);}
        });
      }
      marks.push(group);
    }
    // "Here" goes on the side of the centre farthest from every gateway line: above, below, left or right.
    const clearance = ([dx,dy]) => Math.min(Math.PI, ...bearings.map(b => {
      const d = Math.abs(Math.atan2(dy,dx)-b) % (2*Math.PI);
      return Math.min(d, 2*Math.PI-d);
    }));
    const [dx,dy] = [[0,-1],[0,1],[-1,0],[1,0]].reduce((best,side) => clearance(side) > clearance(best) ? side : best);
    const center = vector('g', {class:'local-port-center'});
    center.append(vector('circle', {cx,cy,r:5}), vector('text', {x:cx+11*dx, y:cy+11*dy+(dy>0?9:dy<0?0:4),
      'text-anchor':dx>0?'start':dx<0?'end':'middle'}, 'Here'));
    svg.append(...marks,center);
    box.replaceChildren(svg);
    labelMaterialPorts(wiring.board,station,svg);
    const exterior = station.neighbors.filter(p=>!Number.isFinite(p.x));
    if (exterior.length) {
      const note = document.createElement('small');
      note.textContent = 'Beyond archive coverage at '+exterior.map(p=>'gateway '+p.slot).join(', ')+'.';
      box.append(note);
    }
  }
  for (const mark of lastPortMap.querySelectorAll('[data-peer]')) {
    mark.classList.toggle('port-active', Number(mark.dataset.peer) === activePeer);
  }
}

// Intermediate positions in the booking animation have no acquisition of their own.
function journalKey(phase) {
  if (phase.type === 'terminal' && phase.fraction !== .5 && phase.fraction !== 1) return null;
  return phase.group;
}

export function renderObserverJournal({seam, follow, disposition, wiring, phases, index, scoped, offset, choose, label}) {
  const pane = byId('observer-lens');
  pane.hidden = !scoped || !Number.isSafeInteger(offset);
  if (pane.hidden) return;

  const options = observerStations(seam,follow);
  if (!options.some(item => item.offset === offset)) options.push({offset,roles:['Screen station']});
  const select = byId('observer-select');
  const signature = options.map(s=>s.offset+' '+s.roles.join(' / ')).join('|');
  if (signature !== select.dataset.signature) {
    select.dataset.signature = signature;
    select.replaceChildren(...options.map(s=>new Option(s.offset+' · '+s.roles.join(' / '), String(s.offset))));
  }
  select.value = String(offset);

  const history = byId('local-journal');
  const known = new Set();
  history.replaceChildren();
  let current;
  for (let i=0; i<=index && i<phases.length; i++) {
    const phase = phases[i], key = journalKey(phase);
    if (!key || known.has(key)) continue;
    known.add(key);
    const reading = observerStage(seam,follow,offset,key,disposition);
    if (i === index) current = reading;
    for (const entry of reading.local) {
      const li = document.createElement('li');
      if (i === index) li.className = 'journal-current';
      const stage = document.createElement('small');
      stage.textContent = label(phase);
      li.append(stage, document.createTextNode(entry.text));
      history.append(li);
    }
  }
  const phase = phases[index];
  const next = phases.findIndex((p,i)=>i>index && journalKey(p) && observerStage(seam,follow,offset,journalKey(p),disposition).local.length);
  byId('next-local').disabled = next < 0;
  byId('next-local').dataset.index = String(next);
  byId('journal-stage').textContent = history.children.length+' '+(history.children.length===1?'entry':'entries');
  const note = byId('journal-note');
  note.textContent = !phase ? 'Waiting for replay stages.' : !current ? 'Between booked endpoints. No new local reading is documented here.' :
    current.coverage === 'unavailable' ? 'The archive does not supply this observer’s local reading for this stage.' :
    !current.local.length ? 'No local entry for this excitation at this stage.' : '';
  note.hidden = !note.textContent;
  const comparison = byId('peer-readings');
  comparison.replaceChildren();
  for (const entry of current?.comparisons ?? []) {
    const item = document.createElement('li');
    item.textContent = entry.text;
    comparison.append(item);
  }
  if (!comparison.children.length) {
    const item = document.createElement('li');
    item.textContent = 'No peer comparison is documented for this observer at this stage.';
    comparison.append(item);
  }
  const portEntry = current?.local.find(entry=>Number.isInteger(entry.gateway_slot));
  drawPorts(wiring,offset,portEntry?.peer_offset,choose);
  return portEntry?.gateway_slot;
}
