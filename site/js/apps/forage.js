// Explore & map (forage). The base case of the whole idea: bees leave the
// hive, find hidden flower patches, carry nectar home. Positive feedback =
// pheromone trails laid by laden bees; negative feedback = evaporation and
// flower depletion. The hive store drives the prototype's perturbation.
import { rng, decode, weights, encode, policySpec, saltSpec, makeOsc, stepOsc, steer, move, separation, unit, Pheromone } from '../core.js';

const FEATS = ['hive', 'flower', 'mem', 'pher', 'sep', 'fwd'];
const MODES = ['s', 'c']; // searching, carrying
const spec = [
  ...policySpec(MODES, FEATS),
  ...saltSpec,
  { name: 'deposit', kind: 'p', lo: 0, hi: 1 },
  { name: 'evap', kind: 'p', lo: 0.002, hi: 0.08 },
  { name: 'pert', kind: 'w' }, // + = explore harder when the hive is full (prototype), - = when hungry
];
const W = 100, H = 100, N = 24, T = 1500, SENSE = 5;

function create(raw, seed) {
  const g = decode(spec, raw), r = rng(seed);
  const hive = { x: W / 2, y: H / 2, r: 4 };
  const flowers = [];
  for (let i = 0; i < 5; i++) {
    const a = r.range(0, Math.PI * 2), d = r.range(28, 46);
    flowers.push({ x: hive.x + Math.cos(a) * d, y: hive.y + Math.sin(a) * d, r: 3, nectar: 30, max: 30 });
  }
  const total = flowers.reduce((s, f) => s + f.nectar, 0);
  const bees = [];
  for (let i = 0; i < N; i++) {
    const a = r.range(0, Math.PI * 2);
    bees.push({ x: hive.x + Math.cos(a), y: hive.y + Math.sin(a), vx: 0, vy: 0, mode: 's', mem: null, osc: makeOsc(r) });
  }
  const pher = new Pheromone(W, H, 2);
  const world = { w: W, h: H };
  const S = { t: 0, T, g, Wt: weights(g, MODES, FEATS), hive, flowers, bees, pher, world, delivered: 0, total, store: 0, area: 0, done: false, seen: new Uint8Array(50 * 50) };
  S.step = () => step(S);
  return S;
}

function step(S) {
  const { g, hive, flowers, bees, pher } = S;
  for (const b of bees) {
    stepOsc(b.osc, g);
    let fl = null, fd = 1e9;
    for (const f of flowers) {
      if (f.nectar <= 0) continue;
      const d = Math.hypot(f.x - b.x, f.y - b.y) - f.r;
      if (d < SENSE && d < fd) { fd = d; fl = f; }
    }
    if (b.mem && b.mode === 's') {
      const d = Math.hypot(b.mem.x - b.x, b.mem.y - b.y);
      if (d < 2 && !fl) b.mem = null; // remembered patch turned out to be empty
    }
    const feats = [
      unit(hive.x - b.x, hive.y - b.y),
      fl ? unit(fl.x - b.x, fl.y - b.y) : [0, 0],
      b.mem ? unit(b.mem.x - b.x, b.mem.y - b.y) : [0, 0],
      pher.grad(b.x, b.y),
      separation(b, bees, 4),
      unit(b.vx, b.vy),
    ];
    const amp = g.salt * Math.max(0, 1 + g.pert * (S.store - 0.5));
    const [ax, ay] = steer(S.Wt[b.mode], feats, b.osc, amp);
    move(b, ax, ay, 1.0, S.world);
    S.seen[((b.y / 2) | 0) * 50 + ((b.x / 2) | 0)] = 1;
    if (b.mode === 's' && fl && Math.hypot(fl.x - b.x, fl.y - b.y) < fl.r) {
      fl.nectar -= 1; b.mode = 'c'; b.mem = { x: fl.x, y: fl.y };
    } else if (b.mode === 'c') {
      pher.deposit(b.x, b.y, g.deposit);
      if (Math.hypot(hive.x - b.x, hive.y - b.y) < hive.r) {
        b.mode = 's'; S.delivered++; S.store = Math.min(1, S.store + 0.04);
      }
    }
  }
  pher.evaporate(g.evap);
  S.store = Math.max(0, S.store - 0.003);
  S.area += S.delivered / S.total;
  S.t++;
  if (S.t >= S.T) S.done = true;
}

function run(raw, seed) {
  const S = create(raw, seed);
  while (!S.done) S.step();
  let cov = 0; for (const v of S.seen) cov += v;
  return { fitness: S.area / S.T, harvested: S.delivered / S.total, coverage: cov / S.seen.length };
}

const base = { w1: 1, w2: 1.41, kappa: 0.18, eps: 0.4, salt: 0.6, deposit: 0, evap: 0.02, pert: 0 };
const handValues = { ...{ ...base, s_flower: 2, s_mem: 1.5, s_sep: 0.4, s_fwd: 0.8, c_hive: 2, c_sep: 0.2 }, ...{ s_flower: 4, s_sep: 0.6, s_fwd: 0.8, salt: 0.3 } }; // knobs grid-tuned with experiments/tune.mjs
const baselines = {
  // what a person would hand-write: correlated random walk, beeline to any
  // flower in sight, return to remembered patches, fly straight home when laden
  'hand-designed': encode(spec, handValues),
  // the prototype, generalised: bees only feel the hive basin and the salt
  'untrained': encode(spec, { ...base, salt: 1, s_hive: 0.1, c_hive: 0.1 }),
};

function draw(ctx, S, px) {
  const { pher } = S;
  for (let y = 0; y < pher.ch; y++)
    for (let x = 0; x < pher.cw; x++) {
      const v = pher.v[y * pher.cw + x];
      if (v > 0.03) { ctx.fillStyle = `rgba(192,144,255,${Math.min(0.55, v * 0.25)})`; ctx.fillRect(x * pher.cell * px, y * pher.cell * px, pher.cell * px + 0.5, pher.cell * px + 0.5); }
    }
  for (const f of S.flowers) {
    ctx.beginPath(); ctx.arc(f.x * px, f.y * px, f.r * px, 0, 7);
    ctx.fillStyle = `rgba(168,224,144,${0.12 + 0.6 * f.nectar / f.max})`; ctx.fill();
    ctx.strokeStyle = 'rgba(168,224,144,.8)'; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(S.hive.x * px, S.hive.y * px, S.hive.r * px, 0, 7);
  ctx.fillStyle = `rgba(255,208,128,${0.15 + 0.6 * S.store})`; ctx.fill(); ctx.strokeStyle = '#ffd080'; ctx.stroke();
  for (const b of S.bees) {
    ctx.beginPath(); ctx.arc(b.x * px, b.y * px, 1.1 * px, 0, 7);
    ctx.fillStyle = b.mode === 'c' ? '#ffd080' : '#7dcfff'; ctx.fill();
  }
}

export default {
  id: 'forage', title: 'Explore & map (forage)', spec, FEATS, MODES, create, run, baselines, handValues, draw,
  W, H,
  score: (S) => [['nectar home', `${S.delivered}/${S.total}`], ['hive store', S.store.toFixed(2)]],
  metricNames: { fitness: 'fitness (time-avg harvested)', harvested: 'harvested', coverage: 'area covered' },
};
