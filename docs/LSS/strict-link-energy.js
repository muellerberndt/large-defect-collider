// At primary formation these signed increments are measured against zero incoming link flux.
export function strictLinkEnergy(seams, expectedCount) {
  if (!Array.isArray(seams) || !Number.isInteger(expectedCount) || expectedCount < 1 || seams.length !== expectedCount) return null;
  let squared = 0;
  for (const seam of seams) {
    const a = seam.first_primary_flux_thirds;
    const b = seam.second_primary_flux_thirds;
    if (![a,b].every(n => Number.isInteger(n) && Math.abs(n) < 128)) return null;
    if (a !== -b) throw Error('The two owners disagree on their signed contact.');
    squared += a*a;
  }
  return squared/18;
}
