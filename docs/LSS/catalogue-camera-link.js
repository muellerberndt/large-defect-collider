// A current catalogue record names the actual material row and native address.
// Footprint IDs identify groups; they are never substituted for either owner ID.
export function catalogueCameraParams(item,detail,delivery){
  const run=detail?.run??item.run??(item.row_index!=null&&item.board==='l202'?'level202-r7904':null);
  if(!run)return null;
  const seam=detail?.seams?.find(s=>s.first_offset===item.anchor_offset||s.second_offset===item.anchor_offset);
  const station=delivery?.source_address??delivery?.source_offset??item.anchor_address??item.station_address??item.anchor_offset??item.station_offset;
  const row=delivery?.source_row??item.row_index;
  if(station==null||!Number.isSafeInteger(row)||row<0)throw Error('The catalogue record lacks its native owner or storage index.');
  const params={run,board:'l202',station:String(station),row:String(row)};
  const partner=delivery?.partner_address??delivery?.partner_offset??(seam?seam.first_offset===item.anchor_offset?seam.second_address??seam.second_offset:seam.first_address??seam.first_offset:null);
  if(partner!=null)params.partner=String(partner);
  if(item.component_id!=null)params.id=String(item.component_id);
  return params;
}
