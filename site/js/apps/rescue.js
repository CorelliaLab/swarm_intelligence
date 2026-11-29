// Search & rescue. Victims are too heavy for one bee: a bee that finds one
// holds on and broadcasts a beacon; two more bees must answer before the pair
// can carry the victim home. The trade-off evolution has to settle is the
// classic recruitment one: how many bees should drop the search to answer a
// beacon (positive feedback), and how long a lone holder should wait before
// giving up and searching again (negative feedback).
import { rng, decode, encode, weights, saltSpec, makeOsc, stepOsc, steer, move, separation, unit } from '../core.js';

const FEATS = ['hive', 'victim', 'beacon', 'beaconNear', 'sep', 'fwd'];
const MODES = ['s'];
const spec = [
  ...FEATS.map((f) => ({ name: `s_${f}`, kind: 'w' })),
  ...saltSpec,
  { name: 'patience', kind: 'p', lo: 20, hi: 800 },
  { name: 'margin', kind: 'p', lo: 1, hi: 3 }, // battery safety factor for the trip home
];
const W = 150, H = 150, N = 15, T = 2500, SENSE = 4, BEACON = 60, NV = 8, NEED = 3, EMAX = 650;

function create(raw, seed) {
  const g = decode(spec, raw), r = rng(seed);
  const hive = { x: W / 2, y: H / 2, r: 4 };
  const victims = [];
  for (let i = 0; i < NV; i++) {
    const a = r.range(0, Math.PI * 2), d = r.range(15, 70);
    victims.push({ x: hive.x + Math.cos(a) * d, y: hive.y + Math.sin(a) * d, holders: [], saved: -1 });
  }
  const bees = [];
  for (let i = 0; i < N; i++) bees.push({ x: hive.x + r.range(-1, 1), y: hive.y + r.range(-1, 1), vx: 0, vy: 0, mode: 's', v: null, wait: 0, e: EMAX, osc: makeOsc(r) });
  const S = { t: 0, T, g, Wt: weights(g, MODES, FEATS), hive, victims, bees, world: { w: W, h: H }, saved: 0, lost: 0, score: 0, done: false };
  S.step = () => step(S);
  return S;
}

function step(S) {
  const { g, hive, victims, bees } = S;
  // victims with two or more holders are carried home
  for (const v of victims) {
    if (v.saved >= 0 || v.holders.length < NEED) continue;
    const [ux, uy] = unit(hive.x - v.x, hive.y - v.y);
    v.x += ux * 0.35; v.y += uy * 0.35;
    for (const b of v.holders) { b.x = v.x + (b.x - v.x) * 0.9; b.y = v.y + (b.y - v.y) * 0.9; }
    if (Math.hypot(hive.x - v.x, hive.y - v.y) < hive.r) {
      v.saved = S.t; S.saved++; S.score += 0.5 + 0.5 * (1 - S.t / S.T);
      for (const b of v.holders) { b.mode = 's'; b.v = null; b.vx = b.vy = 0; b.e = EMAX; }
      v.holders = [];
    }
  }
  for (const b of bees) {
    stepOsc(b.osc, g);
    if (b.mode === 'h') {
      if (b.v.holders.length < NEED && ++b.wait > g.patience) {
        b.v.holders = b.v.holders.filter((o) => o !== b); b.mode = 's'; b.v = null;
        b.vx = r1(b) ; b.vy = r1(b);
      }
      continue;
    }
    if (b.mode === 'x') continue; // battery ran out in the field
    const dh = Math.hypot(hive.x - b.x, hive.y - b.y);
    if (b.mode === 'r') {
      if (dh < hive.r) { b.mode = 's'; b.e = EMAX; } // recharge
      else { const [ux, uy] = unit(hive.x - b.x, hive.y - b.y); move(b, ux, uy, 1.0, S.world); if (--b.e <= 0) { b.mode = 'x'; S.lost++; } continue; }
    }
    if (b.e < dh * g.margin + 5) { b.mode = 'r'; continue; }
    let vs = null, vd = 1e9, bc = null, bd = 1e9;
    for (const v of victims) {
      if (v.saved >= 0 || v.holders.length >= NEED) continue;
      const d = Math.hypot(v.x - b.x, v.y - b.y);
      if (d < SENSE && d < vd) { vd = d; vs = v; }
      if (v.holders.length >= 1 && d < BEACON && d < bd) { bd = d; bc = v; }
    }
    const bdir = bc ? unit(bc.x - b.x, bc.y - b.y) : [0, 0];
    const near = bc ? Math.exp(-bd / 12) : 0;
    const feats = [
      unit(hive.x - b.x, hive.y - b.y),
      vs ? unit(vs.x - b.x, vs.y - b.y) : [0, 0],
      bdir,
      [bdir[0] * near, bdir[1] * near],
      separation(b, bees, 5),
      unit(b.vx, b.vy),
    ];
    const [ax, ay] = steer(S.Wt.s, feats, b.osc, g.salt);
    move(b, ax, ay, 1.0, S.world);
    if (--b.e <= 0) { b.mode = 'x'; S.lost++; continue; }
    if (vs && Math.hypot(vs.x - b.x, vs.y - b.y) < 1.5) {
      vs.holders.push(b); b.mode = 'h'; b.v = vs; b.wait = 0; b.vx = b.vy = 0;
    }
  }
  S.t++;
  if (S.t >= S.T || S.saved === NV) S.done = true;
}
// a small deterministic kick when a holder gives up (keeps runs reproducible)
function r1(b) { return Math.sin(b.x * 12.9898 + b.y * 78.233) * 0.8; }

function run(raw, seed) {
  const S = create(raw, seed);
  while (!S.done) S.step();
  return { fitness: S.score / NV, saved: S.saved / NV, lost: S.lost / N };
}

const base = { w1: 1, w2: 1.41, kappa: 0.18, eps: 0.4, salt: 0.6, patience: 300, margin: 1.5 };
const handValues = { ...{ ...base, s_victim: 2, s_beacon: 1.5, s_sep: 0.4, s_fwd: 0.8 }, ...{ s_beacon: 1.5, s_sep: 0.6, s_fwd: 1.6, patience: 100 } }; // knobs grid-tuned with experiments/tune.mjs
const baselines = {
  // correlated random walk, go to any victim in sight, answer every beacon
  'hand-designed': encode(spec, handValues),
  'untrained': encode(spec, { ...base, salt: 1 }),
};

function draw(ctx, S, px) {
  ctx.beginPath(); ctx.arc(S.hive.x * px, S.hive.y * px, S.hive.r * px, 0, 7);
  ctx.fillStyle = 'rgba(255,208,128,.25)'; ctx.fill(); ctx.strokeStyle = '#ffd080'; ctx.stroke();
  for (const v of S.victims) {
    if (v.saved >= 0) continue;
    if (v.holders.length >= 1 && v.holders.length < NEED) {
      const pulse = (S.t % 40) / 40;
      ctx.beginPath(); ctx.arc(v.x * px, v.y * px, (2 + pulse * 10) * px, 0, 7);
      ctx.strokeStyle = `rgba(255,120,90,${0.6 * (1 - pulse)})`; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(v.x * px, v.y * px, 1.6 * px, 0, 7);
    ctx.fillStyle = v.holders.length >= NEED ? '#a8e090' : '#ff7a5a'; ctx.fill();
  }
  for (const b of S.bees) {
    ctx.beginPath(); ctx.arc(b.x * px, b.y * px, 1.0 * px, 0, 7);
    ctx.fillStyle = b.mode === 'h' ? '#ffd080' : b.mode === 'x' ? '#555' : b.mode === 'r' ? '#ff9060' : '#7dcfff'; ctx.fill();
  }
}

export default {
  id: 'rescue', title: 'Search & rescue', spec, FEATS, MODES, create, run, baselines, handValues, draw, W, H,
  score: (S) => [['rescued', `${S.saved}/${NV}`], ['bees lost', S.lost], ['step', S.t]],
  metricNames: { fitness: 'fitness (rescued, time-weighted)', saved: 'rescued', lost: 'bees lost' },
};
