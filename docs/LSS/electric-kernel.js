let law;
export function loadKernel(){
  law??=fetch(new URL('./engine/lss.wasm',import.meta.url)).then(async r=>{
    if(!r.ok)throw new Error('Collider engine unavailable.');
    const {instance}=await WebAssembly.instantiate(await r.arrayBuffer());
    if(instance.exports.electric_abi_version()!==1)throw new Error('Collider engine version mismatch.');
    return instance.exports;
  }).catch(e=>{law=undefined;throw e;});
  return law;
}
