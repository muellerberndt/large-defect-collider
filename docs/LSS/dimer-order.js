import counts from './data/dimer-order-counts.json' with {type:'json'};
import {materialTerms} from './electric-field.js';
import {dimerClockEcho} from './dimer-ranging.js';

const fixed = n=>n.toFixed(5).replace('-','−');

function taggedLocation(bank) {
  const [evenL,evenR,oddL,oddR]=bank.parity_then_location;
  const total=evenL+evenR+oddL+oddR;
  if (total!==counts.parity_trials) throw Error('Missing source records');
  return (evenL-evenR-oddL+oddR)/total;
}

function elapsed(bank) {
  const result=[];
  const gaps=[(5-Math.sqrt(5))/2,(5+Math.sqrt(5))/2,1];
  const gains=[1/Math.sqrt(48),1/Math.sqrt(48),0.5];
  const errors=Math.sqrt(Math.log(2*512/0.01)/(2*counts.clock_trials));
  for(let i=0;i<2;i++) {
    let left=0,right=Infinity;
    for(let j=0;j<3;j++) {
      const offset = j===2 ? 0.5 : 1/6;
      function phase(pair) {
        return Math.atan2(pair[1]/counts.clock_trials-offset,pair[0]/counts.clock_trials-offset);
      }
      const delta=phase(bank.clock_counts[i+1][j])-phase(bank.clock_counts[i][j]);
      const pad=2*Math.asin(Math.sqrt(2)*errors/gains[j]);
      left=Math.max(left,(delta-pad)/gaps[j]);
      right=Math.min(right,(delta+pad)/gaps[j]);
    }
    if (!(left<Math.PI/8 && Math.PI/8<right)) throw Error('Local clocks disagree');
    result.push([left,right]);
  }
  return result;
}

function rotate([x,y,z],d,j,t) {
  const gap=Math.hypot(d,j);
  const a=-j/gap, b=d/gap;
  const c=Math.cos(gap*t), s=Math.sin(gap*t), dot=a*x+b*z;
  return [c*x-s*b*y+(1-c)*dot*a, c*y+s*(b*x-a*z), c*z+s*a*y+(1-c)*dot*b];
}

export function dimerOrder(kernel,camera) {
  const stations=counts.owners;
  const cells=new Map(camera.cells.map(c=>[c.offset,c]));
  const spectators=[83,89];
  for(const [i,u] of stations.entries()) {
    if (![stations[1-i],spectators[i]].every(v=>cells.get(u)?.neighbors.some(p=>p.offset===v&&p.verified&&p.enrolled))) {
      throw Error('Missing source or holding contact');
    }
  }
  const swap=materialTerms(kernel,'exchange',0,4);
  if (swap.length!==1 || swap[0].changeThirds!==0 || swap[0].left!==4 || swap[0].right!==0) throw Error('Different vacancy transport');
  const j=swap[0].amplitudeHalves/2;
  const degrees=stations.map(u=>cells.get(u).neighbors.filter(p=>p.enrolled&&p.verified).length);
  if (degrees[0]!==degrees[1] || j!==1) throw Error('Different source calibration');
  // The vacant end loses the registered load cost of eight for its withheld neighbouring upper single.
  const detuning=(which)=>8*(degrees[0]-Number(which===0)-degrees[1]+Number(which===1));
  const measured=[], forecast=[], radar=[];
  for(const [name,order] of [['left_right',[0,1]],['right_left',[1,0]]]) {
    const bank=counts.settings[name];
    const dwells=elapsed(bank);
    radar.push([0,1].map(i=>(dwells[0][i]+dwells[1][i])/2));
    const z=order.reduce((v,side)=>rotate(v,detuning(side),j,Math.PI/8),[1,0,0])[2];
    const observed=taggedLocation(bank);
    if (Math.abs(observed-z)>0.02) throw Error('Tagged locations miss the source forecast');
    forecast.push(z);
    measured.push(observed);
  }
  const half=[0,1].reduce((v,s)=>rotate(v,detuning(s),j,Math.PI/Math.sqrt(65)),[1,0,0])[2];
  const lights=dimerClockEcho(kernel,camera);
  if (lights.some(r=>r?.corrected!==1) || Math.abs(half-2016/4225)>1e-10) throw Error('Clock or pulse control failed');
  return {title:'Reverse two source contacts at equal clock readings',activeOffsets:[82,94,83,89],
    description:'Keep the dimer’s initial even or odd exchange reading. Withdraw the left and right spectator loads in one order, then reverse that order on matched preparations. Two port clock frequencies and a separate held exchange clock time each dwell. At the finish each owner reads the vacancy location. The order changes its correlation with the original parity while the electric echo range stays fixed.',
    rows:[
      ['Predicted parity × location, left first / right first',forecast.map(fixed).join(' / ')],
      ['Recorded parity × location, left first / right first',measured.map(fixed).join(' / ')],
      ['Terminal left-vacancy probability without the parity tag','1/2 in both orders'],
      ['Material-clock radar ratio, left first / right first',
        (Math.floor(1e4*radar[0][0]/radar[1][1])/1e4).toFixed(4)+' to '+
        (Math.ceil(1e4*radar[0][1]/radar[1][0])/1e4).toFixed(4)],
      ['Corrected electric range, both sending directions',lights.map(r=>r.corrected).join(' / ')+' landmark units'],
    ]};
}
