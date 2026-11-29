import { decode } from './core.js';
import blurbs from './blurbs.js';

const APPS = [['relay', 'Ansible relay'], ['rescue', 'Search & rescue'], ['escort', 'Protect the president'], ['forage', 'Explore & map'], ['caretaker', 'Caretaker']];
const id = new URLSearchParams(location.search).get('app') || 'relay';
const $ = (s) => document.getElementById(s);
$('navapps').innerHTML = APPS.map(([k, n]) => (k === id ? `<b>${n}</b>` : `<a href="app.html?app=${k}">${n}</a>`)).join(' · ');

const app = (await import(`./apps/${id}.js`)).default;
const blurb = blurbs[id];
let data = null;
try { data = await (await fetch(`data/${id}.json`)).json(); } catch { /* no verified run yet */ }
document.title = `${app.title} · swarm`;
$('title').textContent = app.title;
$('lede').textContent = blurb.lede;
$('roles').innerHTML = blurb.roles.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
$('scoretext').textContent = `Score: ${blurb.score}`;

let champion = data ? Float64Array.from(data.champion) : app.baselines['hand-designed'];
let leftLabel = data ? 'verified champion' : 'no trained champion yet';
for (const k of Object.keys(app.baselines)) $('baseline').insertAdjacentHTML('beforeend', `<option>${k}</option>`);
// start the comparison against the strongest hand design on the test worlds
if (data) { const hk = Object.keys(app.baselines).filter((k) => k !== 'untrained').sort((a, b) => data.test[b].fitness.mean - data.test[a].fitness.mean)[0]; $('baseline').value = hk; }

// ------------------------------------------------------------------ sims
const views = [{ cv: $('cl'), st: $('sl') }, { cv: $('cr'), st: $('sr') }];
let seed = 1 + Math.floor(Math.random() * 1e6), sims = [], playing = true;
function reset() {
  sims = [app.create(champion, seed), app.create(app.baselines[$('baseline').value], seed)];
  $('rightname').textContent = $('baseline').value[0].toUpperCase() + $('baseline').value.slice(1);
  $('leftnote').textContent = leftLabel;
  size();
}
function size() {
  for (const v of views) {
    const w = v.cv.clientWidth || 400, dpr = devicePixelRatio || 1;
    v.cv.width = Math.round(w * dpr); v.cv.height = Math.round((w * app.H / app.W) * dpr);
    v.cv.style.height = `${(w * app.H) / app.W}px`;
  }
}
addEventListener('resize', size);
function frame() {
  if (playing) {
    const k = +$('speed').value;
    for (let i = 0; i < k; i++) for (const S of sims) if (!S.done) S.step();
  }
  sims.forEach((S, i) => {
    const { cv, st } = views[i], ctx = cv.getContext('2d'), px = cv.width / app.W;
    ctx.clearRect(0, 0, cv.width, cv.height);
    app.draw(ctx, S, px);
    if (S.done) { ctx.fillStyle = 'rgba(6,6,14,.55)'; ctx.fillRect(0, 0, cv.width, 28 * devicePixelRatio); ctx.fillStyle = '#e8e8f0'; ctx.font = `${13 * devicePixelRatio}px Helvetica`; ctx.fillText('episode over · next world in a moment', 10 * devicePixelRatio, 19 * devicePixelRatio); }
    st.innerHTML = app.score(S).map(([k, v]) => `<span>${k} <b>${v}</b></span>`).join('');
  });
  // when both episodes are over, roll a new world after a short pause
  if (sims.every((S) => S.done)) {
    doneAt ??= performance.now();
    if (playing && performance.now() - doneAt > 2500) { seed = 1 + Math.floor(Math.random() * 1e6); reset(); }
  } else doneAt = null;
  requestAnimationFrame(frame);
}
let doneAt = null;
$('play').onclick = () => { playing = !playing; $('play').textContent = playing ? 'Pause' : 'Play'; };
$('reset').onclick = () => { seed = 1 + Math.floor(Math.random() * 1e6); reset(); };
$('baseline').onchange = reset;
reset(); frame();

// ------------------------------------------------------------------ results
const fmt = (x, d = 3) => (Number.isFinite(x) ? x.toFixed(d) : '–');
if (data) {
  const rows = Object.entries(data.test);
  const best = Math.max(...rows.map(([, r]) => r.fitness.mean));
  const extra = Object.keys(rows[0][1]).filter((k) => k !== 'fitness' && rows.some(([, r]) => Math.abs(r[k].mean - r.fitness.mean) > 1e-9));
  $('results').innerHTML = `<tr><th>colony</th><th>${app.metricNames.fitness}</th>${extra.map((k) => `<th>${app.metricNames[k] ?? k}</th>`).join('')}</tr>` +
    rows.map(([k, r]) => `<tr class="${r.fitness.mean === best ? 'win' : ''}"><td>${k}</td><td class="num">${fmt(r.fitness.mean)} ± ${fmt(r.fitness.ci)}</td>${extra.map((m) => `<td class="num">${fmt(r[m].mean, 2)}</td>`).join('')}</tr>`).join('');
  $('resnote').innerHTML = `± is the 95% confidence interval over the 50 test worlds. ${data.note ?? ''}`;
  $('curve').innerHTML = curveSVG(Object.entries(data.curves).map(([m, c], i) => ({ name: m, pts: c, color: ['#a8e090', '#7dcfff', '#ff9060'][i] })), data.baselineLine);
  $('curvelegend').innerHTML = Object.keys(data.curves).map((m, i) => `<span><i style="background:${['#a8e090', '#7dcfff', '#ff9060'][i]}"></i>mutagen: ${m}</span>`).join('') + (data.baselineLine != null ? '<span><i style="background:#888"></i>best hand design</span>' : '');
} else {
  $('results').innerHTML = '<tr><td class="muted">No verified run published yet.</td></tr>';
}
renderGenes(champion);

function renderGenes(raw) {
  const g = decode(app.spec, raw);
  const modeNames = { s: 'searching', c: id === 'relay' || id === 'caretaker' ? 'linked' : 'carrying', d: 'unlinked', q: 'quiet', a: 'alert', r: 'relay', f: 'ferry' };
  const cols = app.FEATS.length + 1;
  let h = `<div class="heat" style="grid-template-columns:repeat(${cols}, minmax(52px,1fr))"><div></div>${app.FEATS.map((f) => `<div class="muted">${f}</div>`).join('')}`;
  for (const m of app.MODES) {
    h += `<div class="muted" style="text-align:right">${modeNames[m] ?? m}</div>`;
    for (const f of app.FEATS) {
      const w = g[`${m}_${f}`] ?? 0, a = Math.min(1, Math.abs(w) / 4);
      const col = w >= 0 ? `rgba(125,207,255,${a})` : `rgba(255,122,90,${a})`;
      h += `<div style="background:${col};color:${a > 0.55 ? '#06060e' : 'var(--text)'}">${w.toFixed(1)}</div>`;
    }
  }
  h += '</div>';
  const others = app.spec.filter((s) => !/^[a-z]_/.test(s.name));
  h += `<p class="small" style="margin-top:10px">${others.map((s) => `<code>${s.name}</code> ${g[s.name].toFixed(2)}`).join(' · ')}</p>`;
  $('genes').innerHTML = h;
}

function curveSVG(series, base, w = 520, h = 220) {
  const all = series.flatMap((s) => s.pts.map((p) => p.best)).concat(base != null ? [base] : []);
  let lo = Math.min(...all), hi = Math.max(...all);
  const pad = (hi - lo) * 0.08 || 0.1; lo -= pad; hi += pad;
  const n = Math.max(...series.map((s) => s.pts.length));
  const X = (i) => 40 + (i / Math.max(1, n - 1)) * (w - 50), Y = (v) => h - 24 - ((v - lo) / (hi - lo)) * (h - 36);
  let svg = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="learning curve">`;
  for (let k = 0; k <= 4; k++) {
    const v = lo + ((hi - lo) * k) / 4;
    svg += `<line x1="40" x2="${w - 10}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(255,255,255,.06)"/><text x="34" y="${Y(v) + 4}" fill="#8d8da0" font-size="10" text-anchor="end">${v.toFixed(2)}</text>`;
  }
  svg += `<text x="${w - 10}" y="${h - 6}" fill="#8d8da0" font-size="10" text-anchor="end">generation ${n - 1}</text><text x="40" y="${h - 6}" fill="#8d8da0" font-size="10">0</text>`;
  if (base != null) svg += `<line x1="40" x2="${w - 10}" y1="${Y(base)}" y2="${Y(base)}" stroke="#888" stroke-dasharray="4 4"/>`;
  for (const s of series) svg += `<polyline fill="none" stroke="${s.color}" stroke-width="2" points="${s.pts.map((p, i) => `${X(i).toFixed(1)},${Y(p.best).toFixed(1)}`).join(' ')}"/>`;
  return svg + '</svg>';
}

// ------------------------------------------------------------------ live evolution
let worker = null;
$('evolve').onclick = () => {
  if (worker) { worker.terminate(); worker = null; $('evolve').textContent = 'Start evolving'; $('estatus').textContent = 'stopped'; return; }
  const gens = +$('egens').value, rows = [];
  worker = new Worker('js/worker.js', { type: 'module' });
  $('evolve').textContent = 'Stop';
  const t0 = performance.now();
  worker.onmessage = (e) => {
    if (e.data.type === 'gen') {
      rows.push(e.data.row);
      const r = e.data.row, el = (performance.now() - t0) / 1000;
      $('estatus').textContent = `generation ${r.gen + 1}/${gens} · best ${fmt(r.best)} · σ ${fmt(r.sigma, 2)} · mutagen ×${fmt(r.M, 2)} · ~${Math.round((el / (r.gen + 1)) * (gens - r.gen - 1))}s left`;
      $('ecurve').innerHTML = curveSVG([{ pts: rows, color: '#a8e090' }, { pts: rows.map((x) => ({ best: x.mean })), color: '#7dcfff' }], data?.baselineLine, 520, 180) +
        '<div class="legend"><span><i style="background:#a8e090"></i>best in generation</span><span><i style="background:#7dcfff"></i>population mean</span></div>';
    } else {
      champion = Float64Array.from(e.data.champion); leftLabel = 'your champion';
      worker.terminate(); worker = null; $('evolve').textContent = 'Start evolving';
      $('estatus').textContent += ' · done, loaded on the left';
      renderGenes(champion); reset();
    }
  };
  worker.postMessage({ appId: id, gens, mutagen: $('emode').value, seed: Math.floor(Math.random() * 1e6), lambda: 12, episodes: 2 });
};
