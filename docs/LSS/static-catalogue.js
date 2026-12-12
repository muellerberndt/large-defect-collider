/* Browser entry point shared by the static Atlas catalogue and the collider. */
(() => {
  const folder = new URL('.', document.currentScript.src);
  const override = new URL(location.href).searchParams.get('dataBase');
  const base = new URL(override || 'data/', override ? location.href : folder);
  if (!base.pathname.endsWith('/')) base.pathname += '/';
  window.catalogueDataBase = base.href;
  const pending = new Map();
  let worker, nextId = 0;
  function openWorker() {
    worker = new Worker(new URL('catalogue-worker.js?v=profiles1', folder));
    worker.onmessage = ({data}) => {
      const request = pending.get(data.id);
      if (!request) return;
      pending.delete(data.id);
      request.cleanup();
      if (data.error) request.reject(Object.assign(new Error(data.error), {status:data.status}));
      else request.resolve(data.result);
    };
    worker.onerror = () => {
      for (const p of pending.values()) { p.cleanup(); p.reject(new Error('The catalogue worker could not load. Reload the page to retry.')); }
      pending.clear();
      worker.terminate();
      worker = null;
    };
  }
  window.catalogueRequest = (path, options = {}) => new Promise((resolve,reject) => {
    if (options.signal?.aborted) { reject(new DOMException('Cancelled','AbortError')); return; }
    if (!worker) openWorker();
    const id = ++nextId;
    const cancel = () => { pending.delete(id); reject(new DOMException('Cancelled','AbortError')); };
    const cleanup = () => options.signal?.removeEventListener('abort',cancel);
    options.signal?.addEventListener('abort',cancel,{once:true});
    pending.set(id,{resolve,reject,cleanup});
    import('./discovery-source.js').then(({discoveryRun,discoveryRoot})=>{
      if(pending.has(id)) worker.postMessage({id,run:discoveryRun,base:override?base.href:discoveryRoot.href,local:Boolean(override),path,method:options.method || 'GET',body:options.body});
    }).catch(error=>{pending.delete(id);cleanup();reject(error);});
  });
})();
