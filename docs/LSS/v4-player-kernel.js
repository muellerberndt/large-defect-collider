// Registered Reciprocal Seam v4. Six possible local words on A,H,B.
// This browser kernel is scoped to the sharp preparations in slice202/long.py.
import {bindSources} from './v4-receipts.js';
import {sha256} from './digest.js';

export const historyURL = new URL('./data/reciprocal_seam_v4/long_13952.json', import.meta.url);
export const historyDigest = '3b9f6b78abb80d0eb0d364e60d69673ba41d49c9c839cb3e36a2fa37007496f1';
export const columns = ['lower_A','lower_H','lower_B','occupied_B','odd_AB',
  'marked_lower_B','marked_occupied_B','marked_odd_AB'];
const manifest = 'da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07';
const requireRecord = ok => { if (!ok) throw Error('The v4 release comparison failed verification.'); };

export async function decodeHistory(bytes) {
  const digest = Array.from(new Uint8Array(await sha256(bytes)), b=>b.toString(16).padStart(2,'0')).join('');
  requireRecord(digest === historyDigest);
  const data = JSON.parse(new TextDecoder().decode(bytes));
  requireRecord(data.manifest_sha256 === manifest && data.columns.join() === columns.join()
    && data.local_horizon === 13952 && data.examples.length === 39);
  return bindSources(data,historyDigest);
}

export function selectPanel(data, example, field) {
  requireRecord(field === 0 || field === -1);
  const id = example.panels[-field], panel = data.panels[id];
  requireRecord(panel && panel.gate_reference === field &&
    panel.birth_first === (example.priority[0] < example.priority[1]) &&
    panel.charge_A === -example.booked[0] &&
    panel.write_AH === panel.charge_A + ((example.loads?.[0] ?? example.arrival[0][2]) === 2 ? 3 : 0));
  return {id,panel};
}

// Each ordered pair gives the positions of the negative lower and the vacancy.
// The remaining position carries the neutral upper. The fields follow uniquely.
const words = [[0,2],[1,2],[0,1],[2,1],[1,0],[2,0]];
function partners(leaf) {
  const swap = x => x === 0 ? leaf : x === leaf ? 0 : x;
  return words.map(([l,v])=>words.findIndex(([a,b])=>a === swap(l) && b === swap(v)));
}
const ah = partners(1), ab = partners(2);
const g = Math.PI/4;
function gate(energy, partner) {
  // Exponentiate the two-word block diag(V)+g(I-S), keeping its common phase.
  return partner.map((j,i)=>{
    const d = (energy[j]-energy[i])/2, w = Math.hypot(g,d);
    const a = g+(energy[i]+energy[j])/2, c = Math.cos(a), s = Math.sin(a);
    const x = Math.cos(w), y = d*Math.sin(w)/w, z = g*Math.sin(w)/w;
    return {j,rr:c*x+s*y,ri:c*y-s*x,tr:s*z,ti:c*z,move:z*z};
  });
}

export function simulate(data, panel) {
  const initial = panel.charge_A === -3 ? 0 : 1;
  const energy = words.map(([lower])=>{
    const h = panel.write_AH + 3*(Number(lower === 1)-initial);
    const b = panel.gate_reference + 3*Number(lower === 2);
    return (h*h+b*b)/108;
  });
  const gates = [gate(energy,ah),gate(energy,ab)];
  if (!panel.birth_first) gates.reverse();
  let re = new Float64Array(6), im = new Float64Array(6), marked = new Float64Array(6);
  let nextR = re.slice(), nextI = im.slice(), nextM = marked.slice();
  re[initial] = marked[initial] = 1;
  const trace = new Float64Array((data.local_horizon+1)*columns.length);
  for (let n=0; n<=data.local_horizon; n++) {
    const offset = n*columns.length;
    let total = 0;
    for (let i=0;i<6;i++) {
      const [lower,vacancy] = words[i], p = re[i]**2+im[i]**2;
      trace[offset+lower] += p;
      if (vacancy !== 2) trace[offset+3] += p;
      trace[offset+4] += ((re[i]-re[ab[i]])**2+(im[i]-im[ab[i]])**2)/4;
      if (lower === 2) trace[offset+5] += marked[i];
      if (vacancy !== 2) trace[offset+6] += marked[i];
      trace[offset+7] += marked[i]/2;
      total += p;
    }
    requireRecord(Math.abs(total-1)<2e-11 && Math.abs(2*trace[offset+7]-1)<2e-11);
    if (n === data.local_horizon) break;
    const rows = gates[n%2];
    for (let i=0;i<6;i++) {
      const {j,rr,ri,tr,ti,move} = rows[i];
      nextR[i] = rr*re[i]-ri*im[i]+tr*re[j]-ti*im[j];
      nextI[i] = ri*re[i]+rr*im[i]+ti*re[j]+tr*im[j];
      // Mark the full word after every visit, summing over the unread marks.
      nextM[i] = (1-move)*marked[i]+move*marked[j];
    }
    [re,nextR] = [nextR,re];
    [im,nextI] = [nextI,im];
    [marked,nextM] = [nextM,marked];
  }
  const at = n => trace.subarray(n*columns.length,(n+1)*columns.length);
  for (const [k,n] of data.stops.entries())
    requireRecord(panel.stops[k].every((p,i)=>Math.abs(p-at(n)[i])<2e-11));
  return at;
}
