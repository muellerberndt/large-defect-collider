// The field description that the receivers read from delivered packets: five zonal
// profiles of the rate readings and of the closing pin, each fitted with one frequency
// on the first writes and checked on the writes held back. Values come from result.json,
// which the release computed from the sealed inboxes of two homes.
const fmt=(x,d=4)=>Number(x).toLocaleString('en-US',{maximumSignificantDigits:d});
const pct=x=>(100*x).toLocaleString('en-US',{maximumSignificantDigits:2})+'%';

function plot(series,fit,delta,train,channel,ell){
  const w=260,h=128,l=6,r=6,top=18,bottom=8, P=series.length;
  let lo=Infinity,hi=-Infinity;
  for(const v of series){if(v<lo)lo=v;if(v>hi)hi=v;}
  const span=(hi-lo)||1; lo-=span*.08; hi+=span*.08;
  const x=t=>l+(w-l-r)*(t-1)/Math.max(1,P-1), y=v=>top+(h-top-bottom)*(hi-v)/(hi-lo);
  const pts=series.map((v,i)=>`${x(i+1).toFixed(1)},${y(v).toFixed(1)}`);
  let model='';
  if(fit){
    const theta=fit.energy*delta, a=fit.amplitude;
    const f=t=>channel==='rate'?a*Math.cos(theta*(t-.5)):a*Math.sin(theta*t);
    const seg=(from,to)=>{const p=[];for(let t=from;t<=to;t+=Math.max(.25,(to-from)/240))p.push(`${x(t).toFixed(1)},${y(f(t)).toFixed(1)}`);return p.join(' ');};
    model=`<polyline points="${seg(1,Math.min(train,P))}" fill="none" stroke="#80e7ee" stroke-width="1.6"/>`+
      (P>train?`<polyline points="${seg(train,P)}" fill="none" stroke="#ffc57c" stroke-width="1.6" stroke-dasharray="4 3"/>`:'');
  }
  const shade=P>train?`<rect x="${l}" y="${top}" width="${(x(train)-l).toFixed(1)}" height="${h-top-bottom}" fill="#80e7ee" opacity=".06"/>`:'';
  return `<svg class="plot" viewBox="0 0 ${w} ${h}" role="img" aria-label="Zonal profile ${ell} of the ${channel==='rate'?'rate readings':'closing pin'}">
    ${shade}<line x1="${l}" x2="${w-r}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}" stroke="#234146"/>
    <polyline points="${pts.join(' ')}" fill="none" stroke="#9ab4b5" stroke-width="1" opacity=".7"/>
    ${model}
    <text x="${l+2}" y="12">ℓ = ${ell}${fit?` · held ${pct(fit.late)}`:''}</text></svg>`;
}

export function fieldSection(run){
  const r=run.result;
  if(!r||!r.reports){
    return `<h2>Field description</h2><p class="note">This replay carries no receiver result. The release runs include the zonal profiles that two sealed inboxes produced; the command line computes them for a new run.</p>`;
  }
  const delta=r.delta, train=r.train??64, P=r.passes;
  const short=!(r.fits?.rate?.length&&r.fits?.close?.length)||P<=train;
  const rows=['rate','close'].map(ch=>{
    const label=ch==='rate'?'Rate readings · value channel':'Closing pin · normal channel';
    const fits=r.fits?.[ch]||[];
    return `<h3>${label}</h3><div class="plots">${r.reports[ch].map((s,ell)=>plot(s,short?null:fits[ell],delta,train,ch,ell)).join('')}</div>`;
  }).join('');
  const table=short?'':`<div class="scroll"><table><thead><tr><th>Profile</th><th class="num">Frequency per write</th><th class="num">Amplitude</th><th class="num">Training error</th><th class="num">Held error</th></tr></thead><tbody>
    ${['rate','close'].flatMap(ch=>r.fits[ch].map((f,ell)=>`<tr><td>${ch==='rate'?'Rate':'Closing pin'} · ℓ = ${ell}</td><td class="num">${fmt(f.energy*delta,5)}</td><td class="num">${fmt(f.amplitude,5)}</td><td class="num">${pct(f.early)}</td><td class="num">${pct(f.late)}</td></tr>`)).join('')}
    </tbody></table></div>`;
  const same=r.receipts?.first?.active_sha256&&r.receipts.first.active_sha256===r.receipts.last?.active_sha256;
  return `<p class="kicker">2a · What observers measure</p>
    <h2>Field description from the receivers’ packets</h2>
    <p class="lede">Home ${r.receipts?.first?.receiver??0} and home ${r.receipts?.last?.receiver??'last'} collect the packets of every home, check every commitment and seal${same?', and reconstruct the same active history':''}. From the rate and closing-pin readings in those packets each receiver forms five zonal profiles about the corner where the recorded impulse entered, divided by that impulse. One frequency per profile, fitted on the first ${train} writes (shaded), predicts the writes held back (dashed). A quantum field in two space dimensions and one time on the round screen describes these readings. A classical Gaussian description fits the same readings, and the profile shapes come from the round chart, a supplied piece.</p>
    ${short?`<p class="warning">This history has ${P} active writes${r.reason?`: ${String(r.reason).replaceAll('<','&lt;')}`:''}. Only the received profiles are shown.</p>`:''}
    <div class="legend-line"><span><i style="background:#9ab4b5"></i>received profile</span>${short?'':'<span><i style="background:#80e7ee"></i>fit on the training writes</span><span><i style="background:#ffc57c"></i>prediction for the held writes</span>'}</div>
    ${rows}${table}`;
}
