/** A coherent local probe controls registered material port turns on one tagged stock. */
const realProduct=([a,b],[c,d])=>[a*c-b*d,a*d+b*c];
const add=([a,b],[c,d])=>[a+c,b+d];
function apply(matrix,state) {
  return matrix.map(row=>add(realProduct(row[0],state[0]),realProduct(row[1],state[1])));
}
function amplitude(power){return power[0]**2+power[1]**2;}
export function nativePulseMenu(patch,put) {
  for(const tag of ['lower','upper','vacant'])for(const port of [0,1,2,3,4,5,6,7,8,9,10,11])
    for(const sign of [1,-1])for(const word of ['single','antipodal','inverse','crossed'])
      for(const analyzer of ['X','Y'])for(const marked of [false,true]){
        const label=[tag,'p'+port,sign,word,analyzer,marked?'marked':'open'].join('_');
        put('port',label,{tag,port,sign,word,analyzer,marked,shots:1024});
      }
}
export function nativePulseTrial(cfg,patch,words,uniform,seed) {
  const label=cfg.tag==='lower'?1:0;
  const blank=cfg.tag==='vacant';
  const initial=[[0,0],[0,0]];initial[label]=[1,0];
  const op=(port,sign)=>words.turns[2*port+(sign<0?1:0)];
  let hit=blank?initial:apply(op(cfg.port,cfg.sign),initial);
  if(!blank&&cfg.word!=='single'){
    const second=cfg.word==='inverse'?cfg.port:cfg.word==='antipodal'?words.antipodes[cfg.port]:(cfg.port+1)%12;
    hit=apply(op(second,cfg.word==='inverse'?-cfg.sign:cfg.sign),hit);
  }
  // Interference occurs at the probe exit. Stock and exit readers are commuting effects.
  const probabilities=[];
  for(const pointer of [1,-1])for(const spin of [0,1]){
    const ref=initial[spin],acted=hit[spin],phase=cfg.analyzer==='X'?[pointer,0]:[0,-pointer];
    const weight=cfg.marked?(amplitude(ref)+amplitude(acted))/4:amplitude(add(ref,realProduct(phase,acted)))/4;
    probabilities.push(weight);
  }
  const norm=probabilities.reduce((a,b)=>a+b,0);
  if(Math.abs(norm-1)>1e-10)throw Error('Loss of probability in native port interferometer.');
  const counts=[0,0,0,0],thresholds=probabilities.map((_,i)=>probabilities.slice(0,i+1).reduce((a,b)=>a+b,0));
  for(let j=0;j<cfg.shots;j++){
    const u=uniform(seed,j);let k=0;while(k<3&&u>=thresholds[k])k++;
    counts[k]++;
  }
  return {reading:{source:patch.formation.source_offset,herald:patch.formation.partner_offset,
    tag:cfg.tag,shots:cfg.shots,joint_exit_stock:counts,exit_plus:counts[0]+counts[1],
    exit_plus_weight:Number((probabilities[0]+probabilities[1]).toFixed(9)),
    stock_flip_clicks:blank?null:counts[1-label]+counts[3-label],
    stock_flip_weight:blank?null:Number((probabilities[1-label]+probabilities[3-label]).toFixed(9)),
    energy_above_empty:null},probabilities};
}
