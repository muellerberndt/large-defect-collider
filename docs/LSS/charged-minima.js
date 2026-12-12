// The commissioned five-site comparison in openwave/row_11/columns.json.
// Positions run from 0 to 4 on the Level 202 path through 1569393544. A word specifies
// the two neutral positions. Swapping along this path restores intermediate stocks
// and carries the signed link writes, so exchanging endpoints permutes these ten words.
import {rational,showFraction} from './electric-field.js';

const words = ['01','02','03','04','12','13','14','23','24','34'];
const contacts = ['01','03','04','13','14','23','24'];
// Twice the real amplitudes of the three launches on the recorded path.
const left =   [0,0,0,0,0,1,-1,-1,1,0];
const middle = [0,0,1,-1,0,-1,1,0,0,0];
const right =  [0,1,-1,0,-1,1,0,0,0,0];
// Conditioning on the two outer exchange flags. Keep the integer vectors and
// divide by each squared norm when taking the mean.
const even = v => v.map((x,i) => 2*x + middle[i]);
const tags = [even(left),middle,even(right)];

function swap(v,[a,b]){
  return words.map(word => {
    const moved = [...word].map(x => x===a ? b : x===b ? a : x).sort().join('');
    return v[words.indexOf(moved)];
  });
}

// Work above the common exterior in quarter units. The four balanced links
// contribute 3 for the two outer pairs and 1 otherwise. Each comparison adds
// four times its odd probability, i.e. the squared difference from the swap.
const square = x => x*x;
const norm4 = v => 4*v.reduce((s,x) => s+square(x),0);
function odd4(v,pair){
  const moved = swap(v,pair);
  return v.reduce((s,x,i) => s + square(x-moved[i]),0);
}
function work4(v){
  let total = v.reduce((s,x,i) => s + square(x)*(i===0 || i===9 ? 3 : 1),0);
  for(const pair of contacts) total += odd4(v,pair);
  return total;
}

const show = (n,d) => showFraction(rational(n,d)).replace('-', '−');
export function fiveSiteWork(pair,percent){
  if(!['01','12','23','34'].includes(pair) || !Number.isInteger(percent) || percent<0 || percent>100)
    throw RangeError('Select a neighbouring pair and an exchange weight from 0 to 100 percent.');
  // The phase on the odd flag leaves the idle and swapped terms in quadrature.
  // Their cross term vanishes for these real tags and work operator.
  function readings(v,meter){
    const denominator = norm4(v);
    const before = meter(v);
    const change = percent*(meter(swap(v,pair))-before);
    return [show(before,denominator), (change>0?'+':'')+show(change,100*denominator),
            show(100*before+change,100*denominator)];
  }
  // Each initial tag selects one direction in the weak doublet. Compare both
  // outer signs after the pulse. Include every outcome outside the initial tag.
  function differentTag(v){
    const moved = swap(v,pair);
    const normSquared = square(norm4(v)/4);
    const overlapSquared = square(v.reduce((s,x,i) => s+x*moved[i],0));
    return show(percent*(normSquared-overlapSquared),100*normSquared);
  }
  return {
    work: tags.map(v => [...readings(v,work4),differentTag(v)]),
    middle: readings(tags[1],v => odd4(v,'01')),
    top: readings(tags[2],v => odd4(v,'24')),
  };
}

const panel = globalThis.document?.querySelector('#charged-work-reader');
if(panel){
  const pair = panel.querySelector('[data-pair]');
  const weight = panel.querySelector('[data-weight]');
  const rows = panel.querySelectorAll('tbody tr');
  const update = () => {
    const {work,middle,top} = fiveSiteWork(pair.value,Number(weight.value));
    panel.querySelector('output').textContent =
      `For the middle preparation, the chance at positions 0 and 1 goes from ${middle[0]} to ${middle[2]}. ` +
      `For the highest preparation, the chance at positions 2 and 4 goes from ${top[0]} to ${top[2]}.`;
    work.forEach((values,i) => {
      values.forEach((value,j) => { rows[i].cells[j].textContent = value; });
    });
  };
  panel.addEventListener('change',update);
  update();
  panel.hidden = false;
}
