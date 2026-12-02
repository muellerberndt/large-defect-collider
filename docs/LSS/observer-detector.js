export const preparations = ['central','peer','plus','minus','mixed'];
export const readers = ['local','recombined'];
export async function createDetector(module) {
  if (!module) {
    const response=await fetch(new URL('engine/lss.wasm',import.meta.url));
    if(!response.ok)throw Error('Failed to load the detector engine.');
    module=await WebAssembly.compile(await response.arrayBuffer());
  }
  const {exports:w}=await WebAssembly.instantiate(module);
  function settings({preparation,reader,open}) {
    const prep=preparations.indexOf(preparation),axis=readers.indexOf(reader);
    if(prep<0||axis<0||typeof open!=='boolean')throw Error('Unknown detector setting.');
    return [prep,axis,Number(open)];
  }
  return {
    probability(setting) {return w.detector_halves(...settings(setting))/2;},
    acquire(setting,board,observer,peer,seed,trial) {
      if(![seed,trial].every(x=>Number.isInteger(x)&&x>=0&&x<=0xffffffff))throw Error('Invalid seed or trial.');
      const values=settings(setting), result=w.detector_acquire(...values,seed,trial);
      if(result<0)throw Error('Invalid instrument settings.');
      return {experiment:'central-two-mode-pointer-v1',board,observer_address:String(observer),peer_address:String(peer),
        fresh_copy:trial,seed,preparation:setting.preparation,reader:setting.reader,shutter:setting.open?'open':'closed',
        predicted_click:w.detector_halves(...values)/2,recorded_bit:result};
    }
  };
}
