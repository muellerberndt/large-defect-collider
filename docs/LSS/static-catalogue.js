const script=document.currentScript;
const requested=new URLSearchParams(location.search).get('dataBase');
window.catalogueDataBase=new URL(requested||'data/',requested?location.href:script.src).href;
window.catalogueRequest=async()=>{throw Error('Building the catalogue from the new Level 202 radius-7,904 run.');};
