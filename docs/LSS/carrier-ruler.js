import sample from './data/carrier-ruler.json' with {type:'json'};

function need(condition, message) {
  if (!condition) throw Error(message);
}

// An owner is a triangle. A closed turn through successive cyclic ports
// circles one primitive vertex. The two ways around an owner edge see its ends.
function primitiveRuler(owners) {
  const sites = [];
  const incidence = new Map();
  const arc = (u,v) => u+','+v;
  for (const [u, ports] of owners) {
    need(ports.length === 3 && new Set(ports).size === 3, 'Malformed owner ports.');
    for (const v of ports) {
      need(owners.has(v), 'Incomplete owner survey.');
      need(owners.get(v).includes(u), 'Nonreciprocal port.');
    }
  }
  for (const [u, ports] of owners) {
    for (const v of ports) {
      if (incidence.has(arc(u,v))) continue;
      const ring = [], id = sites.length;
      let a = u, b = v;
      while (!incidence.has(arc(a,b))) {
        incidence.set(arc(a,b),id);
        ring.push(a);
        const peers = owners.get(b);
        [a,b] = [b,peers[(peers.indexOf(a)+1)%3]];
      }
      need(a === u && b === v && (ring.length === 5 || ring.length === 6), 'Unexpected corner walk.');
      sites.push(ring);
    }
  }
  const graph = sites.map(()=>new Set());
  for (const [u, ports] of owners) for (const v of ports) {
    graph[incidence.get(arc(u,v))].add(incidence.get(arc(v,u)));
  }
  const corners = sites.map((r,i)=>r.length === 5 ? i : -1).filter(i=>i>=0);
  need(corners.length === 12 && graph.every((g,i)=>g.size === sites[i].length), 'Wrong primitive valences.');
  let shortest = Infinity, pairs = 0, witnesses = [];
  for (let i=0; i<corners.length; i++) {
    const start = corners[i], queue = [start];
    const distance = new Map([[start,0]]), previous = new Map();
    for (let j=0; j<queue.length; j++) for (const v of graph[queue[j]]) {
      if (distance.has(v)) continue;
      distance.set(v,distance.get(queue[j])+1);
      previous.set(v,queue[j]);
      queue.push(v);
    }
    need(queue.length === sites.length, 'Disconnected carrier.');
    for (const end of corners.slice(i+1)) {
      const hops = distance.get(end);
      if (hops < shortest) {
        shortest = hops;
        pairs = 0;
        const path = [end];
        while (path.at(-1) !== start) path.push(previous.get(path.at(-1)));
        witnesses = [...new Set(path.flatMap(p=>sites[p]))];
      }
      if (hops === shortest) pairs++;
    }
  }
  return {shortest,pairs,witnesses};
}

function scramble(owners) {
  // Reassign all IDs and rotate each owner's port zero independently of graph distance.
  const keys = [...owners.keys()].reverse(), ids = new Map(keys.map((u,i)=>[u,1001+11*i]));
  return new Map(keys.map((u,i)=>{
    const peers = owners.get(u);
    return [ids.get(u),peers.map((_,j)=>ids.get(peers[(j+i)%3]))];
  }));
}

function localView(rows, root) {
  const ports = new Map(rows.map(([u,...p])=>[u,p]));
  const queue = [[root,null,0]], labels = new Map([[root,0]]), view = [];
  for (let i=0; i<queue.length; i++) {
    const [u,previous,depth] = queue[i];
    const peers = ports.get(u);
    need(peers?.length === 3,'Local survey ended before the requested depth.');
    const first = previous === null ? 0 : peers.indexOf(previous);
    need(first >= 0,'Local return port missing.');
    view.push(peers.map((_,j)=>{
      const v = peers[(first+j)%3];
      if (!labels.has(v)) {
        labels.set(v,labels.size);
        if (depth < 6) queue.push([v,u,depth+1]);
      }
      return labels.get(v);
    }));
  }
  return view;
}

export function carrierRuler(camera, data=sample) {
  need(camera.run === 'level2' && camera.release === '20261203-electric-seams-v1','Different carrier camera.');
  const onCamera = new Map(camera.cells.map(c=>[c.offset,c.neighbors.map(p=>p.offset)]));
  const small = primitiveRuler(scramble(new Map(data.small.map((p,i)=>[i,p]))));
  const displayed = primitiveRuler(onCamera), hiddenLabels = primitiveRuler(scramble(onCamera));
  need(displayed.shortest === hiddenLabels.shortest && displayed.pairs === hiddenLabels.pairs,
    'Scrambled survey changed a geometric reading.');
  const left = localView(data.level3,4), right = localView(data.large,1597151118);
  const equalRows = left.filter((r,i)=>r.every((v,j)=>v===right[i]?.[j])).length;
  need(equalRows === left.length && left.length === right.length,'The two local port surveys differ.');
  return {
    title:'Count the edges between fivefold corners',activeOffsets:displayed.witnesses,
    description:'The highlighted owners surround a shortest path on the complete Level 2 sphere. Each owner has three ports. Turn around a corner to count how many triangles meet there, then walk along triangle edges between the closest fivefold corners. Each subdivision doubles that distance. The two small whole spheres can be identified even with scrambled addresses. A six-hop survey at observer 0 on Level 202 has a Level 3 look-alike and supplies no physical horizon area.',
    rows:[
      ['Minimum primitive distance on the two complete surveys',small.shortest+' / '+displayed.shortest+' edges'],
      ['Matched nearest corner pairs on each sphere',small.pairs+' / '+displayed.pairs],
      ['Level 2 distance with owner IDs and port zeros scrambled',hiddenLabels.shortest+' edges'],
      ['Rows indistinguishable in the two local surveys',equalRows+' of '+right.length],
    ],
  };
}
