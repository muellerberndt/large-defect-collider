import {ElectricField, materialTerms, rational, showFraction} from './electric-field.js';
import {icosahedron} from './sphere-geometry.js';

export const workMeterSource = Object.freeze({
  release:'20261203-electric-seams-v1',
  run:'level202-r3000',
  manifestSha256:'4c394867bb29e6f11a783817708eb7e04e65405d9b2185c72eda04bb01a3bb47',
  cameraSha256:'b2d6d94ff0977a06fd3d8d98edcb7b556595cbf7df7ab94b8fb0419928173de4',
  donor:1597149965, bank:1597149962, herald:1597149967,
});
export const workMeterDefaults = Object.freeze({
  donorExcess:2, bankExcess:1, controllerWork:0, initialRung:2, circulation:-1.5, connected:true, coin:0,
});
const workMeterCapacity = 8;

const {donor, bank, herald} = workMeterSource;
const face = [donor,bank,1597150009,1597150014,1597150002,1597149957];
const path = [donor,1597149957,1597149959,1597149956];
const faceEdges = face.map((a,i) => [a,face[(i+1)%face.length]]);
const referenceEdges = path.slice(1).map((b,i) => [path[i],b]);
const edges = [...faceEdges,[donor,herald],...referenceEdges.slice(1)];
const owners = [...new Set(edges.flat())];
const localRoute = [10,0,1];

function checkCamera(camera) {
  if (camera.run !== workMeterSource.run || camera.release !== workMeterSource.release ||
      camera.cameraSha256 !== workMeterSource.cameraSha256)
    throw new Error('The work meter requires the registered radius-3,000 camera.');
  const cells = new Map(camera.cells.map(owner => [owner.offset,owner]));
  const gate = (a,b) => cells.get(a)?.neighbors.find(n => n.offset === b && n.verified && n.enrolled);
  if (edges.some(([a,b]) => !gate(a,b) || !gate(b,a)))
    throw new Error('A work-meter gateway lacks both enrolled records.');
  const birth = gate(donor,herald), delivery = gate(donor,bank);
  if (birth.service_rank !== 1 || birth.service_receipt !== 18 ||
      cells.get(donor).mouths[birth.slot] !== 10 || cells.get(donor).mouths[delivery.slot] !== 1 ||
      cells.get(bank).mouths[gate(bank,donor).slot] !== 2 ||
      cells.get(donor).electric[6] !== -3 || cells.get(bank).electric[6] !== 0 ||
      cells.get(bank).neighbors.some(n => (n.service_receipt & 3) !== 0) ||
      !localRoute.slice(1).every((port,i) => icosahedron.faces.some(f => f.includes(port) && f.includes(localRoute[i]))))
    throw new Error('The archived birth, vacant bank or port route differs from the work-meter preparation.');
  return [delivery.slot,gate(bank,donor).slot];
}

function options(settings) {
  const o = {...workMeterDefaults,...settings};
  for (const key of ['donorExcess','bankExcess','controllerWork']) {
    if (typeof o[key] !== 'number' || !Number.isSafeInteger(o[key]*2) ||
        Math.abs(o[key]) > 100 || (key !== 'controllerWork' && o[key] < 0))
      throw new RangeError('Use half-unit energy inputs within the displayed ranges.');
  }
  if (!Number.isInteger(o.initialRung) || o.initialRung < 0 || o.initialRung > workMeterCapacity)
    throw new RangeError('Starting rung must be an integer from 0 to 8.');
  if (![-3,-1.5,0].includes(o.circulation) || ![0,1].includes(o.coin) || typeof o.connected !== 'boolean')
    throw new RangeError('Choose a registered circulation, birth branch and coupling setting.');
  return o;
}

// With no magnetic excitation, the declared field budget is sum(E^2)/18 in
// bench units, with E in thirds of e. Half-third fluxes make 72*energy integral.
function squareTwice(flux) {
  const twice = 2n*flux.n/flux.d;
  if (twice*flux.d !== 2n*flux.n) throw new Error('Flux is outside the work-meter grid.');
  return Number(twice*twice);
}

export function runWorkMeter(kernel,camera,settings = {}) {
  const [sourceGatewaySlot,bankGatewaySlot] = checkCamera(camera);
  const config = options(settings);
  const field = new ElectricField(edges,[],referenceEdges.map(([a,b],i) => [a,b,rational(i-3)]));
  const stocks = new Map(owners.map(owner => [BigInt(owner),0]));
  stocks.set(BigInt(donor),6);
  path.slice(1).forEach((owner,i) => stocks.set(BigInt(owner),i+1));
  const birth = materialTerms(kernel,'repair',6,0).findIndex(term => term.left === 5 && term.right === 4 && term.coin === config.coin);
  field.compare(kernel,'repair',stocks,donor,herald,birth);
  for (const [a,b] of faceEdges) {
    const prior = field.read(a,b);
    field.write(a,b,rational(2n*prior.n + BigInt(2*config.circulation)*prior.d,2n*prior.d));
  }
  const fieldBudget = () => edges.reduce((sum,[a,b]) => sum+squareTwice(field.read(a,b)),0);
  const holder = () => stocks.get(BigInt(donor)) === 5 ? donor : bank;
  const fieldWord = () => edges.map(([a,b]) => showFraction(field.read(a,b)));
  const initialField = fieldWord();
  let rung = config.initialRung, workReceiver = 0, controller = 0, referenceTotal;
  let port = localRoute[0];
  const readings = [];
  function localTransfer(route) {
    for (const [from,to] of route.slice(1).map((p,i) => [route[i],p])) {
      const [term] = materialTerms(kernel,'exchange',5,0);
      if (port !== from || term.left !== 0 || term.right !== 5)
        throw new Error('The tagged stock failed a local port exchange.');
      port = to;
    }
  }
  function record(stage,status,currentThirds = 0) {
    for (const [owner,stock] of stocks) {
      const flux = field.enclosed([owner]);
      if (flux.n !== BigInt(kernel.electric_charge_thirds(stock)) || flux.d !== 1n)
        throw new Error('An observer’s enclosed flux disagrees with its stock.');
    }
    const donorStock = stocks.get(BigInt(donor)), bankStock = stocks.get(BigInt(bank));
    const field72 = fieldBudget();
    const donorEnergy = donorStock === 5 ? config.donorExcess : 0;
    const bankEnergy = bankStock === 5 ? config.bankExcess : 0;
    const total = field72 + 72*(donorEnergy + bankEnergy + rung/2 + workReceiver - controller);
    referenceTotal ??= total;
    const balanceResidual = (total-referenceTotal)/72;
    if (balanceResidual !== 0) throw new Error('The work-meter balance did not close.');
    readings.push({
      stage,status,holder:holder(),port,donorStock,bankStock,
      heraldStock:stocks.get(BigInt(herald)),currentThirds,
      donorOutwardThirds:showFraction(field.read(donor,bank)),
      bankOutwardThirds:showFraction(field.read(bank,donor)),
      seamFluxThirds:fieldWord(),
      modeledDonorEnergy:donorEnergy,modeledBankEnergy:bankEnergy,fieldEnergy:showFraction(rational(field72,72)),
      weightRung:rung,weightEnergy:rung/2,workReceiverEnergy:workReceiver,controllerWorkIn:controller,
      balanceResidual,
    });
  }

  record('Ready','Tagged lower stock at the birth aperture.');
  const prior = field.read(donor,bank);
  const [forward] = materialTerms(kernel,'exchange',5,0);
  const next = rational(prior.n+BigInt(forward.changeThirds)*prior.d,prior.d);
  const fieldDelta72 = squareTwice(next)-squareTwice(prior);
  const rungChange = 2*(config.donorExcess-config.bankExcess+config.controllerWork)-fieldDelta72/36;
  const nextRung = rung+rungChange;
  const refusal = !config.connected ? 'Coupling disconnected.' :
    !Number.isInteger(rungChange) ? 'Transfer does not match an available weight spacing.' :
    nextRung < 0 || nextRung > workMeterCapacity ? 'Transfer would leave the finite weight range.' : null;
  if (refusal) record('Withheld',refusal);
  else {
    localTransfer(localRoute);
    const outward = field.compare(kernel,'exchange',stocks,donor,bank,0);
    if (outward.term.left !== 0 || outward.term.right !== 5) throw new Error('The tagged charge failed to arrive.');
    port = 2;
    rung = nextRung;
    controller = config.controllerWork;
    record('Forward transfer','Bank received the tagged lower stock.',outward.term.changeThirds);

    if (rung >= config.initialRung+2) {
      rung -= 2;
      workReceiver = 1;
      record('Store one unit','The separate work receiver takes one unit without spending the starting reserve.');
      workReceiver = 0;
      rung += 2;
      record('Return the stored unit','The work receiver restores the weight’s transfer reading.');
    }

    const inward = field.compare(kernel,'exchange',stocks,donor,bank,0);
    if (inward.term.left !== 5 || inward.term.right !== 0 ||
        fieldWord().some((flux,i) => flux !== initialField[i]))
      throw new Error('The inverse did not restore the tagged charge and field.');
    port = localRoute.at(-1);
    localTransfer([...localRoute].reverse());
    rung -= rungChange;
    controller = 0;
    record('Inverse transfer','Tag, field, weight and controller readings return to their opening values.',inward.term.changeThirds);
  }
  return {
    schema:'ldc.work-meter.v1',source:workMeterSource,config,
    sourcePortRoute:[...localRoute,2],sourceGatewaySlot,bankGatewaySlot,
    orientedSeams:edges,
    weightGap:0.5,maxRung:workMeterCapacity,
    provenance:{
      archived:'Observer addresses, native ports, and reciprocal birth and bank gateway receipts.',
      nativeReplay:'Heralded lower stock, booked exchange and inverse, and the paired seam readings on the fresh preparation.',
      commissioned:'Balanced or biased initial circulation, supplied addition energies and controller work, finite weight and work receiver.',
      calculated:'Field budget and work-register changes under the commissioned balance.',
    },
    nativeDonorRemovalEnergy:null,
    readings,
  };
}
