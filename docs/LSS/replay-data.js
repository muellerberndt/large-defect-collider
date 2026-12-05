import {verifiedChartManifest,reach} from './discovery-source.js';
import {sha256} from './digest.js';
// Query native, content-addressed spatial tiles. No application server is required.
const DEFAULT = new URL('./data/screen-replay/', import.meta.url);
const depths = {l13: 10, l202: 16};
const defaultIds = {l13: 1719147, l202: 4293383343};
const manifestCache = new Map();
const tileCache = new Map();

function weights(board, offset, a, b, c) {
  let address = offset;
  for (let k = 0; k < depths[board]; k++) {
    const digit = address % 4;
    address = Math.floor(address / 4);
    const corner = 2 * a + b + c;
    if (digit === 0) a = corner;
    else if (digit === 1) [a, b, c] = [c, corner, b];
    else if (digit === 2) [a, b, c] = [b, c, corner];
    else [a, b, c] = [a + c, a + b, b + c];
  }
  return {x: a, y: b, z: c};
}

export function screenPoint(board, offset) {
  if (offset == null) return null;
  if (!Object.hasOwn(depths, board)) throw new Error('Unknown screen chart.');
  if (!Number.isSafeInteger(offset) || offset < 0 || offset >= 4 ** depths[board])
    return {offset, x: null, y: null, z: null};
  return {offset, ...weights(board, offset, 1, 1, 1)};
}

function facePoint(board, faceId, curl) {
  if (faceId == null) return null;
  const slot = faceId % 3, address = Math.floor(faceId / 3);
  return {face_id: faceId, curl, ...weights(board, address, slot === 0 ? 3 : 0,
                                            slot === 1 ? 3 : 0, slot === 2 ? 3 : 0)};
}

function folder(base) {
  if (!base) return DEFAULT;
  const url = new URL(base, globalThis.location?.href || import.meta.url);
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url;
}

function integer(key, value, lo, hi) {
  if (!/^[0-9]+$/.test(String(value))) throw new Error('Invalid ' + key + '.');
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < lo || n > hi) throw new Error('Invalid ' + key + '.');
  return n;
}

function stationNumber(val, board, data) {
  if (!/^[0-9]{1,160}$/.test(String(val))) throw new Error('Invalid station address.');
  let key = BigInt(val);
  const width = BigInt(4 ** depths[board]);
  if (key >= width) key -= BigInt(data.address_base);
  if (key < 0n || key >= width) throw new Error('Station lies outside this native chart.');
  return Number(key);
}

async function manifestFor(root, signal, load) {
  const address = new URL('manifest.json', root).href;
  if (manifestCache.has(address)) return manifestCache.get(address);
  const response = await reach(address, {signal}, load);
  if (!response.ok) throw new Error('Replay manifest could not be loaded (HTTP ' + response.status + ').');
  const meta = await verifiedChartManifest(address,response,'screen_replay',load);
  if (meta.version !== 1 && !(meta.version === 2 && meta.pack?.name === 'tiles.bin' && Number.isSafeInteger(meta.component_namespace))) throw new Error('Unsupported replay release.');
  manifestCache.set(address, meta);
  return meta;
}

export async function defaultFootprint(base, board='l202', {signal,load=fetch}={}) {
  const meta=await manifestFor(folder(base),signal,load);
  return meta.default_footprint ?? defaultIds[board];
}

async function digest(bytes) {
  const buf = await sha256(bytes);
  return Array.from(new Uint8Array(buf), v => v.toString(16).padStart(2, '0')).join('');
}

async function readTile(root, board, spec, signal, load) {
  const offset=spec[5],packed=offset!=null,last=offset+spec[2]-1;
  const address = new URL(packed?spec[0]:board+'/'+spec[0],root).href;
  const token=packed?address+'#'+offset:address;
  if (tileCache.has(token)) {
    const old = tileCache.get(token);
    tileCache.delete(token);
    tileCache.set(token, old);
    return old;
  }
  const response = await reach(address, {signal,...(packed?{headers:{Range:'bytes='+offset+'-'+last}}:{})}, load);
  if (!response.ok) throw new Error('Spatial tile could not be loaded (HTTP ' + response.status + ').');
  if(packed && (response.status!==206 || !response.headers.get('Content-Range')?.startsWith('bytes '+offset+'-'+last+'/')))throw new Error('Spatial tile pack returned the wrong byte range.');
  let bytes = new Uint8Array(await response.arrayBuffer());
  // Static hosts can supply the gzipped file as media or transparently decode
  // Content-Encoding. Both bytestrings have registered digests in the manifest.
  const gzipped = bytes[0] === 31 && bytes[1] === 139;
  if (await digest(bytes) !== spec[gzipped ? 3 : 4])
    throw new Error('Spatial tile digest differs from the release manifest.');
  if (gzipped) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  }
  const rows = JSON.parse(new TextDecoder().decode(bytes));
  if (!Array.isArray(rows) || rows.length !== spec[1]) throw new Error('Incomplete spatial tile.');
  signal?.throwIfAborted();
  tileCache.set(token, rows);
  if (tileCache.size > 24) tileCache.delete(tileCache.keys().next().value);
  return rows;
}

function seamObject(board, meta, values) {
  const s = Object.fromEntries(meta.seam_fields.map((key, i) => [key, values[i]]));
  s.source = screenPoint(board, s.source_offset);
  s.partner = screenPoint(board, s.partner_offset);
  s.receiver = screenPoint(board, s.receiver_offset);
  if(meta.version===1){
    s.disposition = meta.dispositions[s.disposition];
    s.active_axis = meta.axes[s.active_axis] || null;
    s.partner_axis = meta.axes[s.partner_axis] || null;
    s.star_comparison = meta.star_comparisons[s.star_comparison] || null;
  }
  s.left_face = facePoint(board, s.left_face_id, s.left_curl);
  s.right_face = facePoint(board, s.right_face_id, s.right_curl);
  s.pair_id = s.source_offset + '/' + s.partner_offset;
  return s;
}

function unpack(board, meta, row, denominator) {
  const [id, cls, x, y, role, seams] = row;
  const complete = cls !== 0;
  return {kind: complete ? 'footprint' : 'supplemental', component_id: complete ? id : null,
          station_offset: complete ? null : id, station_role: role,
          anchor: {offset: row[6] ?? (complete ? Math.floor(id / 3) : id), x, y, z: denominator - x - y},
          shape: complete ? meta.classes[cls] : null, class_id: complete ? cls : null,
          seams: seams.map(s => seamObject(board, meta, s))};
}

export async function replayWindow(query = {}, {signal, base, load=fetch} = {}) {
  const p = query instanceof URLSearchParams ? Object.fromEntries(query) : query;
  const board = p.board || 'l202', root = folder(base), meta = await manifestFor(root, signal, load);
  if (!Object.hasOwn(meta.boards, board)) throw new Error('Unknown sphere.');
  const data = meta.boards[board], den = data.denominator;
  const radius = integer('radius', p.radius ?? 30, 2, 240);
  const limit = integer('page size', p.limit ?? 150, 1, 400);
  const offset = integer('page offset', p.offset ?? 0, 0, 2147483647);
  let component = null, station = null, center;
  const hasChart = p.x != null || p.y != null;
  if (Number(p.component_id != null) + Number(p.station_offset != null) + Number(hasChart) > 1)
    throw new Error('Supply one footprint, station or chart center.');
  if (hasChart) {
    const x = integer('screen x', p.x, 0, den), y = integer('screen y', p.y, 0, den);
    if (x + y > den) throw new Error('Screen center lies outside the chart.');
    center = {x, y, z: den - x - y};
  } else if (p.station_offset != null) {
    station = stationNumber(p.station_offset, board, data);
    center = screenPoint(board, station);
  } else {
    const namespace=meta.component_namespace??0;
    component = integer('component ID', p.component_id ?? meta.default_footprint ?? defaultIds[board], namespace, namespace+3*(4**depths[board])-1);
    center = screenPoint(board,Math.floor((component-namespace)/3));
  }
  const tileWidth = meta.tile_width;
  const reach = Math.max(radius,(station!=null || component!=null&&meta.version===2)?data.max_anchor_station_distance:0);
  const slices = [];
  for (let tx = Math.floor((center.x - reach) / tileWidth); tx <= Math.floor((center.x + reach) / tileWidth); tx++) {
    for (let ty = Math.floor((center.y - reach) / tileWidth); ty <= Math.floor((center.y + reach) / tileWidth); ty++) {
      const spec = data.tiles[tx + ',' + ty];
      if (spec) slices.push(readTile(root, board, spec, signal, load));
    }
  }
  const selected = [], counts = {footprints: 0, supplemental: 0};
  const src = meta.seam_fields.indexOf('source_offset'), peer = meta.seam_fields.indexOf('partner_offset');
  const recv = meta.seam_fields.indexOf('receiver_offset');
  let exactComponent = false;
  for (const tile of await Promise.all(slices)) for (const row of tile) {
    const [id, cls, x, y] = row;
    const dx = x - center.x, dy = y - center.y;
    const distance = Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dx + dy));
    const exact = (cls !== 0 && id === component) || (cls === 0 && id === station);
    const onRoute = station != null && row[5].some(s => s[src] === station || s[peer] === station || s[recv] === station);
    if (cls !== 0 && id === component) exactComponent = true;
    if (distance > radius && !onRoute && !exact) continue;
    selected.push({row, distance, priority: exact ? 0 : onRoute ? 1 : 2});
    counts[cls === 0 ? 'supplemental' : 'footprints']++;
  }
  if (component != null && !exactComponent) throw new Error('No complete footprint with that ID on this sphere.');
  selected.sort((a,b) => a.priority - b.priority || a.distance - b.distance || a.row[0] - b.row[0] ||
                         a.row[1] - b.row[1]);
  const rows = selected.slice(offset, offset + limit).map(({row}) => unpack(board, meta, row, den));
  const maxRank = rows.reduce((n,row) => row.seams.reduce((m,s) => Math.max(m, s.formation_rank || 0), n), 0);
  return {board,center,radius,total:selected.length,offset,limit,rows,counts,
          selected:{component_id:component, station_offset:station},max_formation_rank:maxRank,
          tile_count:slices.length, board_coverage:{footprints:data.footprints,
          supplemental_stations:data.supplemental_stations,formation_seams:data.formation_seams}};
}
