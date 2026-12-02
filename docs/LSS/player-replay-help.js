// Start with the two things a viewer can compare in this particular replay.
export function whatToWatch(e){
  if(e.screenSpec?.trackTag||e.id==='tagged-charge-handoff')
    return 'Watch gold A at the forming seam. It moves to the named receiver when that observer records the delivery. The orchid P stays with its original partner.';
  if(e.id.endsWith('-wide-repairs')||e.id.endsWith('-repairs'))
    return 'Watch a gateway light when its two observers compare their loads. A double beside an empty site becomes two singles. A quiet comparison restores both loads.';
  if(e.id.endsWith('-opening'))
    return 'Watch an origin light on the screen when Observer 0 first learns its initial load. On the right, each new shell groups reports received together. A larger shell means a later receipt.';
  if(e.id.endsWith('-protected-endpoint'))
    return 'Follow the marked bond ends on the screen. Two enclosing boundaries count crossings. Watch whether those counts stay odd as the endpoint moves in the commanded arm.';
  const examples={
    'tagged-source-position':'Follow gold A from the emitter’s station to the region its detector readings allow. The size of that region shows how uncertain Observer 0’s position estimate is.',
    'pair-gated-emission':'Find the near detector N and the far detector F. Each records a click or a zero locally. Watch when Observer 0 receives each result.',
    'repair-to-observer-0':'First two neighbors repair their shared seam. Then follow the probe output and the two endpoint reports. The center can compare all three once the last arrives.',
    'resolved-source-motion':'Compare the two measured regions at each of five acquisitions. When their ranges overlap, the detectors lose the assignment of a separate direction to each source.',
    'crowded-gas':'Each bright dot is an occupied station. Arrows count successful hops in this sweep. An amber stop marks the last proposal if its destination was occupied.',
    'signed-plasma':'Follow occupied stations of both signs and the arrows across gateways. Compare the changing field energy with the energy the bath received or supplied.',
    'plasma-thermometer':'The screen shows a single preparation. Open the temperature fit to compare the energy frequencies from many preparations and infer the bath setting.'
  };
  return examples[e.id]||e.summary||'Follow the marked seam and compare the records made by its observers.';
}
export function stageHelp(frame,label){
  if(frame?.version!=null)return label+'. A journal version advances when the observer adds records. The report names its origin and its original load.';
  if(frame?.rank!=null)return label+'. A service rank orders the booked gateway comparisons. Independent gateways can be served at the same rank.';
  if(frame?.stockReadout)return label+'. A sweep groups several attempted hops. Arrows and blocked counts refer to this sweep.';
  if(frame?.protectedEndpoints)return label+'. Each step applies a commanded bond change and compares the resulting endpoint and boundary readings.';
  return label+'. This is one stage of the selected preparation. Move the timeline to compare it with another stage.';
}
