// Protect the president: the hive is a high-value person walking to a
// destination; threats close in from every side; bees body-block them.
// The hive moves too, and its movement genes evolve with the bees': its
// walking speed and how strongly it swerves away from threats the bees report.
import { rng, decode, encode, weights, saltSpec, policySpec, makeOsc, stepOsc, steer, move, separation, unit, clamp } from '../core.js';

const FEATS = ['ring', 'orbit', 'threat', 'intercept', 'sep', 'vipdir', 'fwd'];
const MODES = ['q', 'a']; // quiet, alert (a threat in sensor range)
const spec = [
  ...policySpec(MODES, FEATS), ...saltSpec,
  { name: 'rho', kind: 'p', lo: 3, hi: 25 }, // guard radius
  { name: 'phi', kind: 'p', lo: 0, hi: 1 }, // where on the threat→VIP line to meet it
  { name: 'vipSpeed', kind: 'p', lo: 0.15, hi: 0.4 }, // hive gene
  { name: 'avoid', kind: 'p', lo: 0, hi: 3 }, // hive gene
];
const W = 140, H = 90, N = 10, T = 1400, SENSE = 14, TSPEED = 0.85;

function create(raw, seed) {
  const g = decode(spec, raw), r = rng(seed);
  const vip = { x: 10, y: H / 2, vx: 0, vy: 0 };
  const dest = { x: W - 10, y: H / 2 + r.range(-25, 25) };
  const bees = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    bees.push({ x: vip.x + Math.cos(a) * 4, y: vip.y + Math.sin(a) * 4, vx: 0, vy: 0, mode: 'q', stun: 0, osc: makeOsc(r) });
  }
  const S = {
    t: 0, T, g, Wt: weights(g, MODES, FEATS), r, vip, dest, bees, threats: [], world: { w: W, h: H },
    d0: Math.hypot(dest.x - vip.x, dest.y - vip.y), breaches: 0, blocked: 0, arrived: false, done: false, nextSpawn: 40,
  };
  S.step = () => step(S);
  return S;
}

function spawn(S) {
  const { r, vip } = S;
  const a = r.range(0, Math.PI * 2), d = r.range(40, 55);
  const pack = r() < 0.4 ? 3 : 1; // sometimes a coordinated pack from one bearing
  for (let k = 0; k < pack; k++) {
    const ak = a + (k - 1) * 0.12;
    S.threats.push({ x: vip.x + Math.cos(ak) * d, y: vip.y + Math.sin(ak) * d, seen: false });
  }
  S.nextSpawn = S.t + 4 + r.int(14);
}

function step(S) {
  const { g, vip, dest, bees, threats } = S;
  if (S.t >= S.nextSpawn) spawn(S);
  // threats pursue the VIP
  for (const th of threats) {
    const [ux, uy] = unit(vip.x - th.x, vip.y - th.y);
    th.x += ux * TSPEED; th.y += uy * TSPEED; th.seen = false;
  }
  for (const b of bees) for (const th of threats) if (Math.hypot(th.x - b.x, th.y - b.y) < SENSE) th.seen = true;
  // the hive walks toward its destination, swerving from reported threats
  let [mx, my] = unit(dest.x - vip.x, dest.y - vip.y);
  for (const th of threats) {
    if (!th.seen) continue;
    const d = Math.hypot(th.x - vip.x, th.y - vip.y);
    const [ux, uy] = unit(vip.x - th.x, vip.y - th.y);
    const w = g.avoid * Math.exp(-d / 15);
    mx += ux * w; my += uy * w;
  }
  [mx, my] = unit(mx, my);
  vip.vx = mx * g.vipSpeed; vip.vy = my * g.vipSpeed;
  vip.x = clamp(vip.x + vip.vx, 1, W - 1); vip.y = clamp(vip.y + vip.vy, 1, H - 1);
  const vdir = unit(vip.vx, vip.vy);
  for (const b of bees) {
    stepOsc(b.osc, g);
    if (b.stun > 0) { b.stun--; b.vx *= 0.8; b.vy *= 0.8; continue; }
    let nt = null, nd = 1e9;
    for (const th of threats) { const d = Math.hypot(th.x - b.x, th.y - b.y); if (d < SENSE && d < nd) { nd = d; nt = th; } }
    b.mode = nt ? 'a' : 'q';
    const dv = Math.hypot(vip.x - b.x, vip.y - b.y);
    const uv = unit(vip.x - b.x, vip.y - b.y);
    const sp = clamp((dv - g.rho) / g.rho, -1, 1);
    let ic = [0, 0];
    if (nt) ic = unit(nt.x + (vip.x - nt.x) * g.phi - b.x, nt.y + (vip.y - nt.y) * g.phi - b.y);
    const feats = [
      [uv[0] * sp, uv[1] * sp], [-uv[1], uv[0]],
      nt ? unit(nt.x - b.x, nt.y - b.y) : [0, 0], ic,
      separation(b, bees, 6), vdir, unit(b.vx, b.vy),
    ];
    const [ax, ay] = steer(S.Wt[b.mode], feats, b.osc, g.salt);
    move(b, ax, ay, 0.9, S.world);
  }
  // contacts
  for (let i = threats.length - 1; i >= 0; i--) {
    const th = threats[i];
    if (Math.hypot(th.x - vip.x, th.y - vip.y) < 2.5) { threats.splice(i, 1); S.breaches++; continue; }
    for (const b of bees) {
      if (b.stun > 0) continue;
      if (Math.hypot(th.x - b.x, th.y - b.y) < 1.6) { threats.splice(i, 1); b.stun = 25; S.blocked++; break; }
    }
  }
  S.t++;
  if (Math.hypot(dest.x - vip.x, dest.y - vip.y) < 2) { S.arrived = true; S.done = true; }
  if (S.t >= S.T) S.done = true;
}

function score(S) {
  const prog = 1 - Math.hypot(S.dest.x - S.vip.x, S.dest.y - S.vip.y) / S.d0;
  return clamp(prog, 0, 1) + (S.arrived ? 0.5 * (1 - S.t / S.T) : 0) - 0.15 * S.breaches;
}
function run(raw, seed) {
  const S = create(raw, seed);
  while (!S.done) S.step();
  return { fitness: score(S), breaches: S.breaches, arrived: S.arrived ? 1 : 0, time: S.t };
}

const base = { w1: 1, w2: 1.41, kappa: 0.18, eps: 0.4, salt: 0.2, rho: 8, phi: 0.5, vipSpeed: 0.3, avoid: 0 };
const ringQ = { q_ring: 2, q_orbit: 0.3, q_sep: 1, q_vipdir: 0.5 };
const handValues = { ...{ ...base, ...ringQ, avoid: 1, a_threat: 2, a_ring: 0.5, a_sep: 0.5 }, ...{ rho: 4, a_threat: 2, a_ring: 1.5, avoid: 2 } }; // knobs grid-tuned with experiments/tune.mjs
const baselines = {
  // a person's design: hold a ring, chase the nearest threat in range,
  // and have the principal swerve from reported threats
  'hand-designed': encode(spec, handValues),
  // pure formation escort: a rigid ring that never breaks formation
  'ring escort': encode(spec, { ...base, ...ringQ, a_ring: 2, a_orbit: 0.3, a_sep: 1, a_vipdir: 0.5 }),
  'untrained': encode(spec, { ...base, salt: 1 }),
};

function draw(ctx, S, px) {
  ctx.setLineDash([3, 5]);
  ctx.beginPath(); ctx.moveTo(S.vip.x * px, S.vip.y * px); ctx.lineTo(S.dest.x * px, S.dest.y * px);
  ctx.strokeStyle = 'rgba(255,208,128,.25)'; ctx.stroke(); ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(S.dest.x * px, S.dest.y * px, 2 * px, 0, 7); ctx.strokeStyle = '#a8e090'; ctx.stroke();
  ctx.beginPath(); ctx.arc(S.vip.x * px, S.vip.y * px, S.g.rho * px, 0, 7); ctx.strokeStyle = 'rgba(255,208,128,.12)'; ctx.stroke();
  ctx.beginPath(); ctx.arc(S.vip.x * px, S.vip.y * px, 2 * px, 0, 7); ctx.fillStyle = '#ffd080'; ctx.fill();
  for (const th of S.threats) {
    ctx.beginPath(); ctx.arc(th.x * px, th.y * px, 1.1 * px, 0, 7);
    ctx.fillStyle = th.seen ? '#ff7a5a' : 'rgba(255,122,90,.35)'; ctx.fill();
  }
  for (const b of S.bees) {
    ctx.beginPath(); ctx.arc(b.x * px, b.y * px, 1 * px, 0, 7);
    ctx.fillStyle = b.stun > 0 ? '#555' : b.mode === 'a' ? '#c090ff' : '#7dcfff'; ctx.fill();
  }
}

export default {
  id: 'escort', title: 'Protect the president', spec, FEATS, MODES, create, run, baselines, handValues, draw, W, H,
  score: (S) => [['breaches', S.breaches], ['blocked', S.blocked], ['progress', `${Math.round(100 * clamp(1 - Math.hypot(S.dest.x - S.vip.x, S.dest.y - S.vip.y) / S.d0, 0, 1))}%`]],
  metricNames: { fitness: 'fitness (progress + speed − breaches)', breaches: 'breaches', arrived: 'arrived' },
};
