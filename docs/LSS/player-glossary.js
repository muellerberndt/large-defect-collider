// Terms in the published journal keep their original wording. Their help
// explains the observer comparison and the units used in this catalogue.
const terms=[
  ['footprint|footprints','A catalogue entry grouping connected faces where observers recorded strict repairs in one history. Each ID counts one occurrence.'],
  ['strict repair|strict repairs|strict contact','Two neighbors recorded a double load facing an empty site. The repair leaves a single load at each observer.'],
  ['quiet comparison|quiet comparisons|quiet contact','The neighbors compare incoming loads and restore them. A quiet comparison can still provide a record about a tagged excitation.'],
  ['weak component|weak components|weak branch|weak-component','The receiver tests an internal degree of freedom of the tagged stock. Upper and lower name the two outcomes along the chosen weak axis.'],
  ['spin','Physical spin describes how the whole excitation responds to spatial rotations. It requires a calibrated rotation comparison or a theorem connecting a measured premise to that response.'],
  ['colour singlet|color singlet','An excitation unchanged by a common colour transformation. A singlet test in the prepared finite code applies to that code.'],
  ['triplet|triplets','A group of three components mixed by the specified colour operations. A property of the finite code becomes a physical colour identification only with its gauge response established.'],
  ['singlet','A preparation invariant under the common group operations used by the meter. Which group was tested matters.'],
  ['colour|color','Here this is an internal property tested with specified transformations and comparison records. The player’s ink colors are visual labels.'],
  ['weak singlet','A two-stock preparation preserved by common weak rotations. Observers can test it by comparing their results in independently aligned bases.'],
  ['rest energy|rest mass|recoil mass','Rest energy belongs to the tagged excitation in its rest frame. A calibrated energy or recoil measurement, or a finite implication from a measured premise, is needed to identify the mass.'],
  ['recoil','A receiving observer compares the response to a known impulse. Inferring mass requires independently calibrated momentum and motion or energy readings.'],
  ['half-gaps|half-gap|gap|gaps','A gap is an energy or frequency spacing defined by this apparatus. Look at the named instrument for its calibration and units.'],
  ['entropy','The uncertainty computed from the distribution of the specified observer readings. Its value depends on which readings are counted and on their frequencies.'],
  ['parity','Whether the measured count is even or odd. In a boundary survey, observers count marked bonds that cross the cut.'],
  ['circulation|winding','The signed result of tracing the specified closed contour. To identify a moving defect, compare a surrounding contour again at its new location.'],
  ['custody|handoff','The source booking and the receiving observer’s own record link a later reading to the tagged preparation.'],
  ['herald|heralded|heralds','A separately recorded outcome flags which preparations are included in the reported comparison.'],
  ['quadrupole','An additional directional measurement sensitive to how the signal is distributed across pairs of directions. It can distinguish patterns with identical simpler readings.'],
  ['aperture','The set of stations and detectors enrolled to make this spatial measurement. Their calibration determines which bearings and ranges can be resolved.'],
  ['guide units','Distances measured against the experiment’s calibrated guide. An independent physical length calibration is needed to express them in meters.'],
  ['bearing','An inferred direction from the central observer. A bearing cone shows the angular uncertainty of that inference.'],
  ['service rank|dependency rank','The order of booked gateway comparisons. Independent services can share one rank.'],
  ['journal version|journal versions','The observer’s record advances when it adds a new entry. A journal version counts that observer’s records.'],
  ['relay round|relay rounds','One scheduled step in forwarding a report along its enrolled gateways.'],
  ['gateway|gateways','A registered connection at which two neighboring native observers compare or transfer a specified reading.'],
  ['thermostat|inverse temperature','A bath setting controlling the relative frequency of energy-changing hops. The thermometer estimates inverse temperature independently from recorded energies.'],
  ['heat','Energy transferred to or from the bath. The experiment records the two directions separately and can check the balance against the change in field energy.'],
  ['phase','A relative offset between coherent alternatives. A comparison such as interference can reveal it in the outcome frequencies.'],
  ['detector clicks|click probability|click fraction','A click is a recorded positive detector outcome. A probability is predicted by the preparation, while a fraction counts positives in sampled trials.'],
];
const definitions=new Map(terms.flatMap(([names,help])=>names.split('|').map(name=>[name,help])));
const pattern=new RegExp('\\b('+[...definitions.keys()].sort((a,b)=>b.length-a.length).join('|')+')\\b','gi');
export function journalText(text,seen){
  const result=document.createDocumentFragment();
  let start=0;
  for(const match of text.matchAll(pattern)){
    const help=definitions.get(match[0].toLowerCase());
    if(seen.has(help))continue;
    seen.add(help);
    result.append(text.slice(start,match.index));
    const term=document.createElement('span');
    term.className='journal-term';term.tabIndex=0;term.dataset.help=help;term.textContent=match[0];
    result.append(term);start=match.index+match[0].length;
  }
  result.append(text.slice(start));return result;
}
