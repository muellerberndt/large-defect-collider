// Calibrated one-excitation, two-mode bench. The entries are
// [rho_CC, Re(rho_CS), rho_SS]. This bench has no imaginary phase arm.
export const pointerId = 'observer-state-pointer';
export const preparationNames = {
  plus:'Equal paths, phase +', minus:'Equal paths, phase −', mixed:'Equal incoherent mixture',
  central:'Localized in the central mode', peer:'Localized in the supplier mode',
};
export const preparationDensity = {
  central:Object.freeze([1,0,0]), peer:Object.freeze([0,0,1]), plus:Object.freeze([.5,.5,.5]),
  minus:Object.freeze([.5,-.5,.5]), mixed:Object.freeze([.5,0,.5]),
};
Object.freeze(preparationDensity);

export function recombine([a,b,d]) {
  return [(a+d)/2+b,(a-d)/2,(a+d)/2-b];
}
export function positionUpdate(rho, bit) {
  if (bit == null) return [rho[0],0,rho[2]];
  if ((bit!==0 && bit!==1) || rho[bit?0:2]<=0) throw Error('Impossible two-mode pointer outcome.');
  return bit?preparationDensity.central:preparationDensity.peer;
}
export function observerFrame(preparation, reader, phase, viewer, record) {
  if (!Object.hasOwn(preparationDensity,preparation) || !['local','recombined'].includes(reader) ||
      !Number.isInteger(phase) || phase<0 || phase>3 || !['central','peer'].includes(viewer) ||
      record?.preparation!==preparation || record?.reader!==reader || record?.shutter!=='open')
    throw Error('Observer model and detector record do not match.');
  const rotate=reader==='recombined' && phase>=1;
  const pre=rotate?recombine(preparationDensity[preparation]):preparationDensity[preparation];
  if (phase>=2 && record.predicted_click!==pre[0]) throw Error('Pointer and Hilbert model disagree.');
  const seesOutcome=phase>=2 && (viewer==='central' || phase===3);
  const bit=seesOutcome?record.recorded_bit:null;
  const rho=phase>=2?positionUpdate(pre,bit):pre;
  return {
    populations:[rho[0],rho[2]], coherence:viewer==='central'?rho[1]:null,
    localClick:rho[viewer==='central'?0:2],
    recombinedClick:viewer==='central'?recombine(rho)[0]:null,
    bit, outputBasis:rotate, shared:phase===3, outcomeKnown:seesOutcome,
  };
}
