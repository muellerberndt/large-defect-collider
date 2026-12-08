// Independent numerical reconstruction of the declared common port service.
// Exact arithmetic and its receipt are separate downloadable Python artifacts.
const TOL = 1e-9;
const c = (re = 0, im = 0) => [re, im];
const plus = (a, b) => c(a[0] + b[0], a[1] + b[1]);
const times = (a, b) => c(a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]);
const conjugate = a => c(a[0], -a[1]);
const magnitude = a => Math.hypot(...a);
const divide = (a, b) => {
  const norm = b[0] ** 2 + b[1] ** 2;
  return c((a[0] * b[0] + a[1] * b[1]) / norm, (a[1] * b[0] - a[0] * b[1]) / norm);
};
const matrix = (n, f) => Array.from({length:n}, (_, i) => Array.from({length:n}, (_, j) => f(i, j)));
const identity = n => matrix(n, (i, j) => c(Number(i === j)));
const add = (a, b) => matrix(a.length, (i, j) => plus(a[i][j], b[i][j]));
const scale = (a, z) => matrix(a.length, (i, j) => times(a[i][j], z));
const subtract = (a, b) => add(a, scale(b, c(-1)));
const multiply = (a, b) => matrix(a.length, (i, j) => a[i].reduce((v, _, k) => plus(v, times(a[i][k], b[k][j])), c()));
const adjoint = a => matrix(a.length, (i, j) => conjugate(a[j][i]));
const error = (a, b) => Math.max(...subtract(a, b).flat().map(magnitude));
const block = (p, q) => matrix(5, (i, j) => i < 3 && j < 3 ? p[i][j] : i >= 3 && j >= 3 ? q[i-3][j-3] : c());
const coordinates = a => {
  const result = a.map((row, i) => row[i][0]);
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) result.push(...a[i][j]);
  return result;
};

export function realRank(rows, tolerance = TOL) {
  if (!rows.length) return 0;
  const a = rows.map(row => row.slice());
  const threshold = tolerance * Math.max(1, ...a.flat().map(Math.abs));
  let rank = 0;
  for (let column = 0; column < a[0].length && rank < a.length; column++) {
    let pivot = rank;
    for (let i = rank + 1; i < a.length; i++) if (Math.abs(a[i][column]) > Math.abs(a[pivot][column])) pivot = i;
    if (Math.abs(a[pivot][column]) <= threshold) continue;
    [a[rank], a[pivot]] = [a[pivot], a[rank]];
    const divisor = a[rank][column];
    for (let j = column; j < a[0].length; j++) a[rank][j] /= divisor;
    for (let i = rank + 1; i < a.length; i++) {
      const factor = a[i][column];
      for (let j = column; j < a[0].length; j++) a[i][j] -= factor * a[rank][j];
    }
    rank++;
  }
  return rank;
}
const rank = matrices => realRank(matrices.map(coordinates));
const brackets = currents => currents.flatMap((a, i) => currents.slice(i+1).map(b => scale(subtract(multiply(a, b), multiply(b, a)), c(0, 1))));
const determinant = a => {
  const rows = a.map(row => row.map(z => z.slice()));
  let d = c(1);
  for (let j = 0; j < a.length; j++) {
    let pivot = j;
    for (let i = j + 1; i < a.length; i++) if (magnitude(rows[i][j]) > magnitude(rows[pivot][j])) pivot = i;
    if (magnitude(rows[pivot][j]) < 1e-14) return c();
    if (pivot !== j) { [rows[pivot], rows[j]] = [rows[j], rows[pivot]]; d = times(d, c(-1)); }
    d = times(d, rows[j][j]);
    for (let i = j + 1; i < a.length; i++) {
      const factor = divide(rows[i][j], rows[j][j]);
      for (let k = j + 1; k < a.length; k++) rows[i][k] = plus(rows[i][k], times(c(-1), times(factor, rows[j][k])));
    }
  }
  return d;
};

function frames() {
  const phi = (1 + Math.sqrt(5)) / 2, other = (1 - Math.sqrt(5)) / 2;
  const raw = [], conjugateRaw = [];
  for (const a of [1, -1]) for (const sign of [1, -1]) {
    const b = sign * phi, d = sign * other;
    raw.push([0, a, b], [a, b, 0], [b, 0, a]);
    conjugateRaw.push([0, a, d], [a, d, 0], [d, 0, a]);
  }
  const unit = v => v.map(x => x / Math.hypot(...v));
  return [raw.map(unit), conjugateRaw.map(unit)];
}
function colourProjector([x, y, z]) {
  const v = [x, y, z], cross = [[0, -z, y], [z, 0, -x], [-y, x, 0]];
  return matrix(3, (i, j) => c((Number(i === j) - v[i] * v[j]) / 2, -cross[i][j] / 2));
}
function weakProjector([x, y, z]) {
  return [[c((1 + z) / 2), c(x / 2, -y / 2)], [c(x / 2, y / 2), c((1 - z) / 2)]];
}
function pulse([p, q], angle) {
  const e = c(Math.cos(angle) - 1, Math.sin(angle));
  return block(add(identity(3), scale(p, e)), add(identity(2), scale(q, conjugate(e))));
}
function requireCondition(condition, message) { if (!condition) throw Error(message); }

function discreteCheck() {
  const kernel = [];
  for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) for (let z = 0; z < 6; z++)
    if ((a - z) % 3 === 0 && (b + z) % 2 === 0) kernel.push([a, b, z]);
  const binomial = [[1], [1, 1], [1, 2, 1], [1, 3, 3, 1]], components = [];
  for (let a = 0; a <= 3; a++) for (let b = 0; b <= 2; b++) {
    if ((a === 0 && b === 0) || (a === 3 && b === 2)) continue;
    components.push({a, b, dimension:binomial[3][a] * binomial[2][b], charge6Y:-2*a + 3*b});
  }
  const survivors = [];
  for (let mask = 1; mask < 1024; mask++) {
    const chosen = components.filter((_, j) => mask & (1 << j));
    if (chosen.some(x => chosen.some(y => y.a === 3-x.a && y.b === 2-x.b))) continue;
    const anomalies = [0, 0, 0, 0, 0];
    let doublets = 0;
    for (const x of chosen) {
      anomalies[0] += x.dimension * x.charge6Y;
      anomalies[1] += x.dimension * x.charge6Y ** 3;
      if (x.a === 1 || x.a === 2) {
        anomalies[2] += binomial[2][x.b] * x.charge6Y;
        anomalies[4] += binomial[2][x.b] * (x.a === 1 ? 1 : -1);
      }
      if (x.b === 1) { anomalies[3] += binomial[3][x.a] * x.charge6Y; doublets += binomial[3][x.a]; }
    }
    if (anomalies.every(x => x === 0) && doublets % 2 === 0) survivors.push({components:chosen, dimension:chosen.reduce((s, x) => s + x.dimension, 0), doublets});
  }
  requireCondition(kernel.length === 6 && survivors.length === 2 && survivors.every(x => x.dimension === 15 && x.doublets === 4), 'Integer kernel or anomaly control failed.');
  return {cover_convention:'diag(z^-2 A, z^3 B)', kernel_order:kernel.length, kernel, exterior_dimension:32, masks_checked:1024, chiral_anomaly_free_packets:survivors};
}

export function runGaugeChecks({sameFrame = false, tolerance = TOL} = {}) {
  requireCondition(tolerance >= 1e-12 && tolerance <= 1e-6, 'Use a tolerance between 1e-12 and 1e-6.');
  const [frame, other] = frames();
  const projectors = frame.map((v, p) => [colourProjector(v), weakProjector(sameFrame ? v : other[p])]);
  const currents = projectors.map(([p, q]) => block(p, scale(q, c(-1))));
  const commutators = brackets(currents);
  const total = currents.reduce(add, matrix(5, () => c()));
  const sumTarget = matrix(5, (i, j) => c(i === j ? (i < 3 ? 4 : -6) : 0));
  const projectorResidual = Math.max(...projectors.flatMap(pair => pair.map(p => error(multiply(p, p), p))));
  const traceResidual = Math.max(...currents.map(h => magnitude(h.reduce((s, row, i) => plus(s, row[i]), c()))));
  const sumResidual = error(total, sumTarget);
  const responseRank = realRank(currents.map(coordinates), tolerance);
  const bracketRank = realRank(commutators.map(coordinates), tolerance);
  const closedRank = realRank([...currents, ...commutators].map(coordinates), tolerance);
  requireCondition(Math.max(projectorResidual, traceResidual, sumResidual) < tolerance, 'Projector or trace identities failed.');
  if (sameFrame) {
    requireCondition(responseRank === 9 && closedRank === 12, 'Same-frame rank control failed.');
    return {schema:'ldc.finite-gauge-check.v1', status:'CONTROL REJECTED AS EXPECTED', arithmetic:'JavaScript double precision', tolerance, construction:'Same triplet frame in both blocks', current:{ports:12, linear_rank:responseRank, rank_after_first_brackets:closedRank}, conclusion:'The twelve original derivatives are not independent. Closure after adding brackets does not supply the missing derivative rank.', residuals:{projector:projectorResidual, trace:traceResidual, sum:sumResidual}};
  }
  requireCondition(responseRank === 12 && bracketRank === 11 && closedRank === 12, 'Common-service span or bracket closure failed.');
  const opposite = frame.map(v => frame.findIndex(w => v.every((x, i) => Math.abs(x + w[i]) < tolerance)));
  requireCondition(opposite.every(x => x >= 0), 'Missing antipodal port.');
  const generators = [0, 1].map(p => multiply(pulse(projectors[opposite[p]], -2*Math.PI/5), pulse(projectors[p], 2*Math.PI/5)));
  const permutations = generators.map(u => currents.map(h => {
    const transported = multiply(multiply(u, h), adjoint(u));
    const distances = currents.map(target => error(transported, target));
    const best = Math.min(...distances);
    requireCondition(best < tolerance, 'Primitive pulse failed current transport.');
    return distances.indexOf(best);
  }));
  requireCondition(permutations.every(p => new Set(p).size === 12), 'Primitive port map is not a permutation.');
  const first = Array.from({length:12}, (_, i) => i), queue = [{permutation:first, unitary:identity(5), word:[]}];
  const seen = new Set([first.join(',')]);
  for (let k = 0; k < queue.length; k++) {
    for (let j = 0; j < generators.length; j++) {
      const permutation = queue[k].permutation.map(p => permutations[j][p]), key = permutation.join(',');
      if (seen.has(key)) continue;
      seen.add(key); queue.push({permutation, unitary:multiply(generators[j], queue[k].unitary), word:[...queue[k].word, j]});
      requireCondition(queue.length <= 60, 'More than sixty proper port maps.');
    }
  }
  requireCondition(queue.length === 60, 'Proper port action is incomplete.');
  let covarianceResidual = 0, unitaryResidual = 0, determinantResidual = 0, checks = 0;
  for (const chart of queue) {
    const inverse = adjoint(chart.unitary);
    unitaryResidual = Math.max(unitaryResidual, error(multiply(chart.unitary, inverse), identity(5)));
    determinantResidual = Math.max(determinantResidual, magnitude(plus(determinant(chart.unitary), c(-1))));
    for (let p = 0; p < 12; p++) {
      covarianceResidual = Math.max(covarianceResidual, error(multiply(multiply(chart.unitary, currents[p]), inverse), currents[chart.permutation[p]]));
      checks++;
    }
  }
  requireCondition(Math.max(covarianceResidual, unitaryResidual, determinantResidual) < tolerance && checks === 720, 'Complete current covariance failed.');
  const wrong = frame.map((v, p) => block(projectors[p][0], scale(weakProjector(v), c(-1))));
  const control = {linear_rank:rank(wrong), rank_after_first_brackets:rank([...wrong, ...brackets(wrong)])};
  requireCondition(control.linear_rank === 9 && control.rank_after_first_brackets === 12, 'Same-frame negative control failed.');
  return {schema:'ldc.finite-gauge-check.v1', status:'PASS', arithmetic:'JavaScript double precision; use the Python download for exact Q(zeta_60)', tolerance, construction:'Two separately normalized Galois-conjugate icosahedral frames; H_p=P_p direct-sum -Q_p', current:{ports:12, linear_rank:responseRank, unordered_brackets:commutators.length, commutator_rank:bracketRank, rank_after_brackets:closedRank, sum_diagonal:total.map((r, i) => r[i][0])}, inner_action:{proper_maps:queue.length, covariance_identities:checks, maximum_word_length:Math.max(...queue.map(x => x.word.length)), implementers:'Words of the same port pulses at +/- 2pi/5'}, negative_control:control, discrete:discreteCheck(), residuals:{projector:projectorResidual, trace:traceResidual, sum:sumResidual, covariance:covarianceResidual, unitary:unitaryResidual, determinant:determinantResidual}, scope:'Finite specified common-port service and declared exterior menu. No native acquisition, physical particle identification, spacetime chirality or continuum gauge dynamics is inferred.'};
}

if (typeof document !== 'undefined') {
  const run = document.getElementById('gauge-run'), control = document.getElementById('gauge-control');
  const status = document.getElementById('gauge-status'), table = document.getElementById('gauge-readings'), raw = document.getElementById('gauge-json');
  const download = document.getElementById('gauge-export');
  let latest;
  function display(sameFrame) {
    try {
      latest = runGaugeChecks({sameFrame});
      status.textContent = latest.status + ' · tolerance ' + latest.tolerance;
      status.dataset.result = sameFrame ? 'control' : 'pass';
      const rows = sameFrame ? [['Original current rank', latest.current.linear_rank], ['Rank after adding brackets', latest.current.rank_after_first_brackets]] : [['Original current rank',latest.current.linear_rank],['Closed brackets',latest.current.unordered_brackets],['Derived rank',latest.current.commutator_rank],['Proper port maps',latest.inner_action.proper_maps],['Covariance checks',latest.inner_action.covariance_identities],['Cover kernel order',latest.discrete.kernel_order],['Anomaly-free chiral packets',latest.discrete.chiral_anomaly_free_packets.length],['Same-frame control rank',latest.negative_control.linear_rank],['Largest identity residual',Math.max(...Object.values(latest.residuals)).toExponential(3)]];
      table.replaceChildren();
      for (const [label, value] of rows) { const tr=document.createElement('tr'), th=document.createElement('th'), td=document.createElement('td'); th.scope='row';th.textContent=label;td.textContent=String(value);tr.append(th,td);table.append(tr); }
      raw.textContent = JSON.stringify(latest, null, 2); download.disabled = false;
    } catch (err) { latest=null;status.textContent='Check failed: '+err.message;status.dataset.result='fail';download.disabled=true; }
  }
  run?.addEventListener('click', () => display(false));
  control?.addEventListener('click', () => display(true));
  download?.addEventListener('click', () => { if (!latest) return; const url=URL.createObjectURL(new Blob([JSON.stringify(latest,null,2)+'\n'],{type:'application/json'})); const a=document.createElement('a');a.href=url;a.download='finite-gauge-check.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000); });
}
