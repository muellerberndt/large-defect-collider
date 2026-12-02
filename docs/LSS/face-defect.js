import {localLink, mountHeader} from './player-shell.js';
import {materialPortChart} from './material-ports.js';

mountHeader('Particles');

const by = id => document.getElementById(id);
const canvas = by('face-map');
const ctx = canvas.getContext('2d');
const arm = by('arm');
const launch = by('launch');
const phase = by('phase');
const slider = by('exposure');
const tau = 2 * Math.PI;
const modes = ['Uniform (tau tag)', 'Forward (electron tag)', 'Reverse (muon tag)'];
const headings = ['uniform', 'forward', 'reverse'];
const suppliedPhase = {forward: 2 / 9, zero: 0, reverse: -2 / 9};
const frame = {time: 0, playing: false, last: 0};
let data, chart, points, profile, active, cdf, counts, gatewayLabels;

const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const unit = v => v.map(x => x / Math.hypot(...v));
const cross = ([x, y, z], [a, b, c]) => [y*c - z*b, z*a - x*c, x*b - y*a];
const percent = x => (100 * x).toFixed(1) + '%';
const norm = ([x, y]) => x*x + y*y;
const edgeKey = edge => [...edge].sort((a, b) => a - b).join(',');

function projectChart() {
  const normal = unit(chart.xyz[chart.face[0]].map((_, k) => chart.face.reduce((sum, i) => sum + chart.xyz[i][k], 0)));
  const first = chart.xyz[chart.orbit[0]];
  const x = unit(first.map((v, i) => v - dot(first, normal) * normal[i]));
  const y = cross(normal, x);
  return chart.xyz.map(v => [300 + 195 * dot(v, y), 230 - 195 * dot(v, x)]);
}

function historicalProfile() {
  const theta = suppliedPhase[phase.value];
  const energies = headings.map((_, k) => (1 + Math.SQRT2 * Math.cos(theta + tau * k / 3)) ** 2 / 27);
  const components = headings.map((name, k) => Array.from({length: 12}, (_, port) => {
    const j = chart.orbit.indexOf(port);
    if (j < 0 || (launch.value !== 'site' && launch.value !== name)) return [0, 0];
    const scale = launch.value === 'site' ? 1 / 3 : 1 / Math.sqrt(3);
    const angle = -tau * k * j / 3;
    return [scale * Math.cos(angle), scale * Math.sin(angle)];
  }));
  return {energies, names: modes, components, clock: data.historical_clock, edges: chart.ring};
}

function nativeProfile() {
  const setup = data.reciprocal_seam[arm.value];
  return {
    energies: setup.energy_lines,
    names: setup.energy_lines.map((_, i) => 'Line ' + (i + 1)),
    components: setup.preparations[launch.value].spectral_components,
    clock: setup.clock,
    edges: setup.active_edges,
  };
}

function insideFace(markers) {
  ctx.beginPath();
  markers.forEach((port, i) => {
    const p = points[port];
    if (i === 0) ctx.moveTo(...p);
    else ctx.lineTo(...p);
  });
  ctx.closePath();
  ctx.fillStyle = '#11291a';
  ctx.fill();
}

function draw() {
  const probabilities = points.map((_, port) => {
    const wave = profile.components.reduce(([real, imag], band, k) => {
      const [a, b] = band[port];
      const angle = profile.energies[k] * frame.time;
      const c = Math.cos(angle), s = Math.sin(angle);
      return [real + a*c + b*s, imag + b*c - a*s];
    }, [0, 0]);
    return norm(wave);
  });
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  insideFace(chart.face);
  const marks = new Map(chart.eType.map(([a,b]) => [edgeKey([a,b]), b]));
  const historic = arm.value === 'historical';
  for (const seam of chart.seams) {
    const [a, b] = seam;
    const key = edgeKey(seam);
    const mark = marks.has(key);
    ctx.beginPath();
    ctx.moveTo(...points[a]);
    ctx.lineTo(...points[b]);
    const present = mark && historic ? probabilities[marks.get(key)] : 0;
    ctx.strokeStyle = mark ? '#82e7a1' : active.has(key) ? '#406a4a' : '#20362a';
    ctx.globalAlpha = mark ? .55 + .45 * present : 1;
    ctx.lineWidth = mark ? 2 + 16 * present : 1.4;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  points.forEach(([x,y], port) => {
    const here = historic ? 0 : probabilities[port];
    ctx.beginPath();
    ctx.arc(x, y, 11 + 22 * Math.sqrt(here), 0, tau);
    ctx.fillStyle = here > 0.0001 ? '#78f799' : chart.face.includes(port) ? '#33593c' : '#192e22';
    ctx.fill();
    ctx.fillStyle = here > 0.0001 ? '#081e11' : '#c8e0cd';
    ctx.font = '600 15px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(port, x, y);
  });
  const summary = chart.eType.map(([a, b]) => (historic ? a + '–' + b : 'Port ' + b) + ' ' + percent(probabilities[b]));
  if (!historic) {
    const outside = probabilities.reduce((sum, p, i) => sum + (chart.orbit.includes(i) ? 0 : p), 0);
    summary.push('Other ports ' + percent(outside));
  }
  by('port-summary').textContent = summary.join(' · ');
  slider.value = frame.time;
  by('elapsed').textContent = frame.time.toFixed(historic ? 1 : 2);
}

function phaseLikelihood(bin, energy) {
  const {levels, step} = profile.clock;
  const turn = bin / levels - step * energy / tau;
  const phase = Math.PI * (turn - Math.round(turn));
  return Math.abs(phase) < 1e-13 ? 1 : (Math.sin(levels * phase) / (levels * Math.sin(phase))) ** 2;
}

function buildClock() {
  const weights = profile.components.map(line => line.reduce((n, v) => n + norm(v), 0));
  let total = 0;
  cdf = Float64Array.from({length: profile.clock.levels}, (_, bin) => {
    total += profile.energies.reduce((sum, energy, k) => sum + weights[k] * phaseLikelihood(bin, energy), 0);
    return total;
  });
  counts = new Uint32Array(cdf.length);
  by('lines').replaceChildren(...profile.energies.flatMap((energy, i) =>
    weights[i] < 1e-10 ? [] : [tableRow([profile.names[i], energy.toFixed(9), percent(weights[i])])]
  ));
  by('clock-settings').textContent = profile.clock.levels + ' bins · ' + profile.clock.step +
    ' ' + (arm.value === 'historical' ? 'register tick' : 'exchange units') + ' between phase samples';
  by('clock-summary').textContent = 'No reads yet.';
  by('clock-bins').replaceChildren();
}

function tableRow(values) {
  const row = document.createElement('tr');
  for (const value of values) {
    const cell = document.createElement('td');
    cell.textContent = value;
    row.append(cell);
  }
  return row;
}

function sample(count) {
  const last = cdf.length - 1;
  for (let i = 0; i < count; i++) {
    const draw = Math.random() * cdf[last];
    let left = 0, right = last;
    while (left < right) {
      const middle = (left + right) >>> 1;
      if (draw <= cdf[middle]) right = middle;
      else left = middle + 1;
    }
    counts[left]++;
  }
  const bins = Array.from(counts.entries()).filter(([, n]) => n > 0).sort((a,b) => b[1] - a[1]);
  const read = bins.reduce((sum, [, n]) => sum + n, 0);
  by('clock-summary').textContent = read + ' simulated ' + (read === 1 ? 'read' : 'reads') +
    (bins.length > 8 ? ' · eight most frequent bins shown' : '');
  by('clock-bins').replaceChildren(...bins.slice(0, 8).map(([bin, n]) => {
    const frequency = bin / counts.length * tau / profile.clock.step;
    return tableRow([String(bin), frequency.toFixed(6), String(n)]);
  }));
}

function setPlaying(value) {
  frame.playing = value;
  by('play').textContent = value ? 'Pause' : 'Play';
  by('play').setAttribute('aria-pressed', String(value));
}

function prepare() {
  setPlaying(false);
  frame.time = 0;
  const historic = arm.value === 'historical';
  profile = historic ? historicalProfile() : nativeProfile();
  active = new Set(profile.edges.map(edgeKey));
  by('phase-control').hidden = !historic;
  slider.max = historic ? 600 : 10;
  slider.step = historic ? 0.1 : 0.01;
  by('geometry-note').textContent = historic
    ? 'The highlighted seams are the register positions. Repair across the other three hexagon seams transfers the current. The triangle marks face 4–5–11.'
    : 'One lower stock moves at station 1,431,127,797 on vacant ports. ' + profile.edges.length +
      ' internal links are open. All three external gateways are held. ' + gatewayLabels;
  by('comparison').textContent = historic
    ? 'At phase +2/9, the opposite windings have different clock lines. Reverse the phase to exchange those lines, or choose zero to make them coincide.'
    : 'The whole frequency distribution is identical for the opposite windings. The uniform preparation gives a distinct control reading on this meter.';
  buildClock();
  draw();
}

function animate(now) {
  if (frame.playing && frame.last && now - frame.last >= 28) {
    const speed = arm.value === 'historical' ? 24 : 0.85;
    frame.time = Math.min(Number(slider.max), frame.time + (now - frame.last) * speed / 1000);
    frame.last = now;
    draw();
    if (frame.time >= Number(slider.max)) setPlaying(false);
  } else if (!frame.playing || !frame.last) {
    frame.last = now;
  }
  requestAnimationFrame(animate);
}

try {
  const response = await fetch(new URL('./data/face-defect-replay.json', import.meta.url));
  if (!response.ok) throw new Error('Replay data unavailable');
  data = await response.json();
  chart = data.historical_geometry;
  points = projectChart();
  const native = data.reciprocal_seam;
  const ports = await materialPortChart(native.board, native.station);
  if (!ports || !ports.includes(native.known_inlet_material_port)) throw new Error('Native gateway chart unavailable');
  gatewayLabels = ports.map((port, slot) => 'Gate ' + slot + ' → port ' + port).join(' · ');
  const requestedArm = new URLSearchParams(location.search).get('arm');
  if (['ring', 'cell'].includes(requestedArm)) arm.value = requestedArm;
  for (const input of [arm, launch, phase]) input.addEventListener('change', prepare);
  by('play').addEventListener('click', () => {
    if (frame.time >= Number(slider.max)) frame.time = 0;
    frame.last = 0;
    setPlaying(!frame.playing);
  });
  by('reset').addEventListener('click', prepare);
  slider.addEventListener('input', () => {
    setPlaying(false);
    frame.time = Number(slider.value);
    draw();
  });
  by('read').addEventListener('click', () => sample(1));
  by('read-series').addEventListener('click', () => sample(100));
  by('source-link').href = localLink('catalogue.html', {board: native.board, id: native.footprint});
  prepare();
  by('load-status').hidden = true;
  by('face-replay').hidden = false;
  requestAnimationFrame(animate);
} catch (error) {
  by('load-status').textContent = 'Unable to load the face replay. ' + error.message;
}

try {
  const response = await fetch(new URL('./data/face-topology.json', import.meta.url));
  if (!response.ok) throw new Error('Loop receipt unavailable');
  const {phase_calibration: calibration} = await response.json();
  const flux = by('loop-flux');
  const probe = by('loop-probe');
  function displayLoop() {
    const record = calibration.panels.find(item => item.supplied_flux === Number(flux.value) &&
      item.probe_centre_character === Number(probe.value));
    const [x,y] = record.positive_xy_counts.map(hit => (2 * hit / calibration.trials_per_quadrature - 1).toFixed(4));
    const compatible = record.compatible_fluxes_mod_6;
    by('loop-reading').textContent = 'The receiving detector read X = ' + x + ' and Y = ' + y +
      '. Compatible flux ' + (compatible.length === 1 ? 'class ' : 'classes ') + compatible.join(', ') +
      ' at simultaneous 99% coverage.';
  }
  for (const control of [flux, probe]) {
    control.disabled = false;
    control.addEventListener('change', displayLoop);
  }
  displayLoop();
} catch (error) {
  by('loop-reading').textContent = 'Unable to load the loop readings. ' + error.message;
}
