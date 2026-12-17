// v5 first-delivery chart and closed comparison order. No private labels or generator.
export const labels=['C · Observer 0','A₀','A₁','A₂','B','B⁻','B⁺'];
export const pin='e19aabc637ba02465c032deec76563468ba489a48b94d65d6d530af503b7459a';
export const job='20261216-v5-r13952-02';
export const chartNames=['Original','Changed quotient','Wide','Wide + changed quotient'];
export function lift(x,chart){
  return [x[0],x[1],chart>=2?x[4]:x[2],x[3]];
}
export function position(point,anchor,chart) {
  const base=lift(anchor,chart),y=lift(point,chart).map((x,i)=>x-base[i]);
  return [y[1]-y[0],y[2]-(chart%2?2:1)*y[0],y[3]-y[0]];
}
export function recover(v,version,observer,chart) {
  const a=[1,1,chart%2?2:1,1];
  const b=[0,...v], near=observer<4;
  const bounds=b.map((x,i)=>((near?version:-version)-x)/a[i]);
  const start=near?Math.min(...bounds):Math.max(...bounds);
  return b.map((x,i)=>x+start*a[i]);
}
export function causal(times,i,m,j,n){
  return m+times[i][j]<=n?'before':n+times[i][j]<=m?'after':'incomparable';
}
export function validate(sky) {
  if (sky.campaign!==job||sky.law!=='reciprocal_seam_v5'||sky.manifest!==pin||
      sky.panel.length!==7||sky.total!==152773440) throw Error('Different v5 registration');
  for (const [id,load,counts,slots,x] of sky.rows) {
    if (!Number.isInteger(id)||load<0||load>2||counts.length!==7||slots.length!==7) throw Error('Invalid public record');
    for (let j=0;j<7;j++) {
      if (counts[j]<0||counts[j]>sky.stops[j]||slots[j]>3||((slots[j]===3)!==(counts[j]===0))) throw Error('Invalid first receipt');
      for(const chart of [0,2]) {
        const a=lift(sky.anchors[j],chart),b=lift(x,chart);
        if (Math.max(...a.map((n,i)=>Math.abs(b[i]-n)))!==counts[j]) throw Error('Chart contradicts an arrival');
      }
    }
  }
  return sky;
}
