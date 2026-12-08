// Called by signed_pulses_check.py with a directory of the pinned modules of commit a8956f09.
// One native chart: observer 0 adds one unit to its first nonbridge seam, kick on and kick off,
// on the zero background and with the receiving seam loaded by one unit.
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
const [source, level, seed] = process.argv.slice(2);
const {sphereChart, chartExport, SphereField} = await import(
  pathToFileURL(join(source, 'sphere-field.js'))
);
const chart = sphereChart({level: Number(level), seed});
const exported = chartExport(chart);
const {seams, seam_faces: faces, seam_sign: signs} = exported;
const sourceSeam = seams.findIndex((pair, i) => pair.includes(0) && signs[i]);
let probe = null;
if (sourceSeam >= 0) {
  const receiver = seams.findIndex((pair, i) => signs[i] &&
    pair.every(owner => !seams[sourceSeam].includes(owner)) &&
    faces[i].some(face => faces[sourceSeam].includes(face)));
  if (receiver >= 0) {
    const [a, b] = seams[receiver];
    const trace = (kick, background) => {
      const field = new SphereField(chart);
      if (background) field.kickSeam(receiver);
      if (kick) field.kickSeam(sourceSeam);
      field.step();
      const read = (u, v) => {
        const {n, d} = field.read(u, v);
        return n.toString() + '/' + d.toString();
      };
      return [read(a, b), read(b, a)];
    };
    probe = {sourceSeam, receiver, sourceOwners: seams[sourceSeam], receiverOwners: [a, b],
      quiet: trace(false, false), kicked: trace(true, false),
      loaded: trace(false, true), loadedKicked: trace(true, true)};
  }
}
process.stdout.write(JSON.stringify({chart: exported, probe}));
