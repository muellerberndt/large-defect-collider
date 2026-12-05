import {moduleBytes} from './engine/verified.js';
let law;
export function loadKernel(){
  law??=moduleBytes().then(async bytes=>{
    const {instance}=await WebAssembly.instantiate(bytes);
    if(instance.exports.electric_abi_version()!==1)throw new Error('Collider engine version mismatch.');
    return instance.exports;
  }).catch(e=>{law=undefined;throw e;});
  return law;
}
