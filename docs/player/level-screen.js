// The two register lanes share a triangle. The geometry only places named
// contacts on the display. All movements come from the paid contact record.
const faces = [
  [0,1,2], [0,3,1], [0,2,4], [0,6,3], [0,4,6],
  [1,5,2], [1,3,7], [1,7,5], [2,8,4], [2,5,8],
  [3,6,9], [3,9,7], [4,10,6], [4,8,10], [5,7,11],
  [5,11,8], [6,10,9], [7,9,11], [8,11,10], [9,10,11],
];
const tau = 2 * Math.PI;
const dot = (a,b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const unit = v => { const n = Math.hypot(...v); return v.map(x => x/n); };
const mix = (a,b,t) => a.map((x,i) => x*(1-t) + b[i]*t);

function geometry({level, names}) {
  const flat = level === 202;
  const pole = 1 / Math.sqrt(5);
  const vertices = [[0,0,flat ? 0 : 1]];
  vertices[11] = [0,0,-1];
  // The five sectors meeting Ada's corner form a continuous fan in the
  // bounded patch. Render each sector with a 72 degree opening.
  const ring = [1,2,4,6,3], lower = [5,8,10,9,7];
  for (let k=0; k<10; k++) {
    const t = (k-1) * tau/10, r = flat ? 1 : 2*pole;
    const i = (k%2 ? lower : ring)[k>>1];
    vertices[i] = [r*Math.cos(t), r*Math.sin(t), flat ? 0 : (k%2 ? -pole : pole)];
  }
  const mid = flat ? (a,b) => mix(a,b,.5) : (a,b) => unit(mix(a,b,.5));
  const span = 1n << BigInt(2*level);
  const cells = names.map(name => {
    const n = BigInt(name), root = Number(n / span);
    let [a,b,c] = faces[root].map(i => vertices[i]);
    // At the pole each leading child 0 halves the fan with no rotation.
    // Remove those halvings exactly, in units of a final triangle side.
    const digits = level ? (n % span).toString(4).padStart(flat ? 1 : level,'0') : '';
    if (flat) {
      if (root > 4) throw Error('Outside the Level 202 polar patch');
      b = b.map(x => x * 2**digits.length);
      c = c.map(x => x * 2**digits.length);
    }
    for (const k of digits) {
      const x = mid(a,b), y = mid(b,c), z = mid(c,a);
      if (k === '0') [b,c] = [x,z];
      if (k === '1') [a,b,c] = [b,y,x];
      if (k === '2') [a,b,c] = [c,z,y];
      if (k === '3') [a,b,c] = [x,y,z];
    }
    const centre = mix(mix(a,b,.5),c,1/3);
    return {corners:[a,b,c], centre, root};
  });
  const radius = flat ? Math.max(...cells.map(c => Math.hypot(...c.centre))) + 1 : 1;
  return {flat, cells, radius};
}

export function createScreen(canvas, opening) {
  const {flat, cells, radius} = geometry(opening);
  const bea = opening.bea >> 1;
  const drains = new Set(opening.inactive.map(h => h >> 1));
  const ctx = canvas.getContext('2d');
  // Cache the thousands of mesh facets while stepping through the flight.
  const layer = document.createElement('canvas'), bg = layer.getContext('2d');
  let width, height, density, scale, axes, projected, drag, frame = {};
  let magnification, panX, panY, disposed = false;

  function reset() {
    panX = panY = 0;
    magnification = 1;
    if (!flat) {
      const z = unit(mix(cells[0].centre, cells[bea].centre, .32));
      const y = unit(cross(z, cells[bea].centre));
      axes = [cross(y,z), y, z];
    }
    paint();
  }
  function project(v) {
    const [x,y,z] = flat ? v : axes.map(a => dot(a,v));
    return [width/2 + panX + x*scale, height/2 + panY - y*scale, z];
  }
  function facet(c, poly, fill, stroke, line) {
    c.beginPath();
    c.moveTo(poly[0][0],poly[0][1]);
    for (let i=1; i<3; i++) c.lineTo(poly[i][0],poly[i][1]);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = line;
    c.strokeStyle = stroke;
    c.stroke();
  }
  function paint() {
    if (disposed) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    density = Math.min(3, window.devicePixelRatio || 1);
    for (const surface of [canvas,layer]) {
      const w = Math.round(width*density), h = Math.round(height*density);
      if (surface.width !== w || surface.height !== h) {
        surface.width = w;
        surface.height = h;
      }
    }
    scale = .435*Math.min(width,height)*magnification/radius;
    bg.setTransform(density,0,0,density,0,0);
    const halo = bg.createRadialGradient(width/2,height*.47,0,width/2,height*.48,Math.max(width,height)*.57);
    halo.addColorStop(0,'#14383d');
    halo.addColorStop(.64,'#0a1d20');
    halo.addColorStop(1,'#050d10');
    bg.fillStyle = halo;
    bg.fillRect(0,0,width,height);
    projected = cells.map(({corners,centre,root},i) => {
      const poly = corners.map(project), [a,b,c] = poly;
      if (!flat && (b[0]-a[0])*(c[1]-a[1]) >= (b[1]-a[1])*(c[0]-a[0])) return null;
      const point = project(centre);
      const light = flat ? .69 - .38*Math.hypot(...centre)/radius + .055*(root%3)
        : Math.max(0,dot(unit(centre),axes[2])*.8 - dot(centre,axes[0])*.35 + dot(centre,axes[1])*.44);
      const fill = drains.has(i) ? '#080e14' : `rgb(${10+16*light} ${27+58*light} ${34+64*light})`;
      const ink = `rgba(117,203,215,${.14+.28*light})`;
      facet(bg,poly,fill,ink,opening.level === 0 ? 1.35 : .58);
      return {poly,point};
    });
    draw(frame);
  }

  function segment(a,b,colour,line) {
    ctx.beginPath();
    ctx.moveTo(a[0],a[1]);
    ctx.lineTo(b[0],b[1]);
    ctx.strokeStyle = colour;
    ctx.lineWidth = line;
    ctx.stroke();
  }
  function spot([x,y],r,fill,border) {
    ctx.beginPath();
    ctx.arc(x,y,r,0,tau);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  function label([x,y],text,side) {
    const dx = side*36, dy = side*32;
    const tx = Math.max(22,Math.min(width-22,x+dx)), ty = Math.max(15,Math.min(height-15,y+dy));
    if (x<0 || x>width || y<0 || y>height) return;
    segment([x,y],[tx,ty],'#8fc4c8',1);
    ctx.font = '600 12px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#07151bed';
    ctx.beginPath();
    ctx.roundRect(tx-18,ty-10,36,20,4);
    ctx.fill();
    ctx.fillStyle = '#e5fcff';
    ctx.fillText(text,tx,ty+.5);
  }
  function draw(state = {}) {
    frame = state;
    if (disposed || !projected || !width || !height) return;
    const {from,to,focus,path=[]} = state;
    const get = h => h == null ? null : projected[h>>1];
    const start = get(from), end = get(to), observer = get(focus);
    ctx.setTransform(1,0,0,1,0,0);
    ctx.drawImage(layer,0,0);
    ctx.scale(density,density);
    ctx.lineCap = ctx.lineJoin = 'round';
    if (observer) facet(ctx,observer.poly,'#88f6ff29','#94edf6',1.5);
    if (start) facet(ctx,start.poly,'#ffba5945','#ffc67b',1.3);
    if (end) facet(ctx,end.poly,'#55f6e868','#89fff4',1.5);

    // Each path entry identifies a register at a real handoff. A hidden
    // hemisphere breaks the stroke, so no shortcut is drawn across it.
    for (let i=1; i<path.length; i++) {
      const a = get(path[i-1]), b = get(path[i]);
      if (!a || !b) continue;
      const recent = i >= path.length-12;
      segment(a.point,b.point,recent ? '#8dffff' : '#37dedc88', recent ? 2.3 : 1.4);
    }
    const adaCell = projected[0], beaCell = projected[bea];
    if (adaCell) label(adaCell.point,'Ada',-1);
    if (beaCell) label(beaCell.point,'Bea',1);
    for (const cell of [adaCell,beaCell]) {
      if (cell) spot(cell.point,3,'#a6dfed','#09212a');
    }
    if (observer) spot(observer.point,8,'#10213066','#cffbff');
    if (start && end) {
      const a = start.point, b = end.point;
      const distance = Math.hypot(a[0]-b[0],a[1]-b[1]);
      segment(a,b,'#08191e',5);
      segment(a,b,'#d6ffff',2);
      if (distance > 21) {
        const [x,y] = mix(a,b,.58);
        ctx.save();
        ctx.translate(x,y);
        ctx.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));
        segment([-4,-4],[1,0],'#e5ffff',2);
        segment([-4,4],[1,0],'#e5ffff',2);
        ctx.restore();
      }
    }
    if (start) spot(start.point,3.8,'#ffc57c','#301e0d');
    if (end) {
      ctx.save();
      ctx.shadowColor = '#32ffff';
      ctx.shadowBlur = 11*density;
      spot(end.point,4.2,'#65fff6','#114648');
      ctx.restore();
    }
  }
  function zoom(factor) {
    const next = Math.max(.58, Math.min(12, magnification*factor));
    panX *= next/magnification;
    panY *= next/magnification;
    magnification = next;
    paint();
  }
  function rotate(i,angle) {
    const a = axes[i], b = axes[2], c = Math.cos(angle), s = Math.sin(angle);
    axes[i] = a.map((v,k) => v*c + b[k]*s);
    axes[2] = b.map((v,k) => v*c - a[k]*s);
  }
  const events = new AbortController();
  const on = (type,fn) => canvas.addEventListener(type,fn,{signal:events.signal});
  on('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    drag = [e.clientX,e.clientY];
    canvas.setPointerCapture(e.pointerId);
  });
  on('pointermove', e => {
    if (!drag || !e.isPrimary) return;
    const dx = e.clientX-drag[0], dy = e.clientY-drag[1];
    drag = [e.clientX,e.clientY];
    if (flat) { panX += dx; panY += dy; }
    else { rotate(0,dx/scale); rotate(1,-dy/scale); }
    paint();
  });
  on('lostpointercapture', () => { drag = null; });
  const resize = new ResizeObserver(paint);
  resize.observe(canvas);
  reset();
  return {draw,zoom,reset,destroy() {
    disposed = true;
    resize.disconnect();
    events.abort();
    layer.width = layer.height = 0;
  }};
}
