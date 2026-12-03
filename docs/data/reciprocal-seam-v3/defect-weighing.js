// The electric catalogue measures persistent formation and sharp electric transfers on named replicas.
window.defectWeighing = {
  mount(container, detail) {
    const row=detail.footprint;
    const measures=document.createElement('dl');
    measures.className='weighing-readings';
    for (const [name,value] of [
      ['Strict formations',row.edges],
      ['Formations with a nonzero primary flux transfer',row.moving_primary_seams],
      ['Formations with zero primary flux transfer',row.zero_primary_transfer_strict_seams ?? row.quiet_primary_transfers],
      ['Constituent excess energy and guide inertia','Unmeasured on this acquisition'],
      ['Binding energy of the footprint','Unmeasured'],
      ['Intrinsic rest mass','Unmeasured']
    ]) {
      const term=document.createElement('dt'), reading=document.createElement('dd');
      term.textContent=name;
      reading.textContent=typeof value==='number' ? value.toLocaleString() : value;
      measures.append(term,reading);
    }
    container.replaceChildren(measures);
  }
};
