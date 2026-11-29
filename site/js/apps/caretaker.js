// Caretaker = forage + ansible with an agent as the focus (slide 3).
// A miner works deep in the tunnels and burns through supplies. The colony
// must keep a radio link to the miner AND ferry supplies from the hive.
// Nobody assigns jobs: each bee switches between relay and ferry through a
// response-threshold rule (Bonabeau, Theraulaz & Deneubourg 1996), with the
// threshold distribution itself evolved.
import { rng, decode, encode, weights, saltSpec, policySpec, makeOsc, stepOsc, steer, move, separation, unit, clamp, makeMine } from '../core.js';
import { network, stepFocus, drawMine, R, tipValues } from './relay.js';

const FEATS = ['tgt', 'tipTgt', 'home', 'parent', 'sep', 'fwd', 'los'];
const MODES = ['c', 'd', 'fe', 'fc']; // relay-linked, relay-unlinked, ferry-empty, ferry-carrying
const spec = [
  ...policySpec(MODES, FEATS), ...saltSpec,
  { name: 'spacing', kind: 'p', lo: 0.2, hi: 0.95 },
  { name: 'thrMean', kind: 'p', lo: 0, hi: 1 }, // response threshold to supply need
  { name: 'thrSpread', kind: 'p', lo: 0, hi: 1.5 }, // heterogeneity of thresholds across bees
];
const N = 16, T = 2600, BURN = 0.002;

function create(raw, seed) {
  const g = decode(spec, raw), r = rng(seed);
  const mine = makeMine(r);
  const grid = mine.grid, [hx, hy] = mine.hive;
  const route = [...mine.deep].sort(() => r() - 0.5).slice(0, 3);
  if (!route.includes(mine.deep[0])) route[route.length - 1] = mine.deep[0];
  const bees = [];
  for (let i = 0; i < N; i++) {
    const thr = clamp(g.thrMean + g.thrSpread * (i / (N - 1) - 0.5), 0.01, 1.5);
    bees.push({ x: hx + r.range(-2, 2), y: hy + r.range(-2, 2), vx: 0, vy: 0, mode: 'd', role: 'r', carry: false, thr, osc: makeOsc(r) });
  }
  const S = {
    t: 0, T, g, r, Wt: weights(g, MODES, FEATS), grid, world: grid, hive: { x: hx, y: hy }, focus: { x: hx + 1, y: hy, leg: 0, pause: 0 },
    bees, route, keepModes: true, homeField: grid.field(hx, hy), legField: grid.field(route[0][0], route[0][1]),
    tgtField: null, tgtCell: -1, connected: false, up: 0, supply: 1, supplySum: 0, delivered: 0, done: false,
  };
  S.step = () => step(S);
  network(S);
  return S;
}

function step(S) {
  const { g, bees, focus, grid, hive, r } = S;
  stepFocus(S);
  const cell = grid.idx(focus.x, focus.y);
  if (cell !== S.tgtCell) { S.tgtCell = cell; S.tgtField = grid.field(focus.x, focus.y); }
  if (S.t > 60) S.supply = Math.max(0, S.supply - BURN);
  // response thresholds: stimulus = supply need; re-decided every 20 steps
  if (S.t % 20 === 0) {
    const s = 1 - S.supply;
    for (const b of bees) {
      if (b.carry) continue;
      const p = (s * s) / (s * s + b.thr * b.thr + 1e-9);
      b.role = r() < p ? 'f' : 'r';
    }
  }
  for (const b of bees) {
    stepOsc(b.osc, g);
    b.mode = b.role === 'f' ? (b.carry ? 'fc' : 'fe') : b.linked ? 'c' : 'd';
    const tg = grid.descend(S.tgtField, b.x, b.y);
    let par = [0, 0];
    if (b.parent && b.role === 'r') {
      const d = Math.hypot(b.parent.x - b.x, b.parent.y - b.y);
      const strain = clamp((d / R - g.spacing) / (1 - g.spacing), 0, 1);
      const u = unit(b.parent.x - b.x, b.parent.y - b.y);
      par = [u[0] * strain, u[1] * strain];
    }
    const df = Math.hypot(focus.x - b.x, focus.y - b.y);
    const feats = [
      tg, [tg[0] * b.tip, tg[1] * b.tip], grid.descend(S.homeField, b.x, b.y), par,
      separation(b, bees, R * 0.5), unit(b.vx, b.vy),
      df < R && grid.los(b.x, b.y, focus.x, focus.y) ? unit(focus.x - b.x, focus.y - b.y) : [0, 0],
    ];
    const [ax, ay] = steer(S.Wt[b.mode], feats, b.osc, g.salt);
    move(b, ax, ay, 0.6, S.world);
    if (b.role === 'f') {
      if (!b.carry && Math.hypot(hive.x - b.x, hive.y - b.y) < 3) b.carry = true;
      else if (b.carry && df < 2) { b.carry = false; S.supply = Math.min(1, S.supply + 0.2); S.delivered++; }
    }
  }
  network(S);
  if (S.connected) S.up++;
  S.supplySum += S.supply;
  S.t++;
  if (S.t >= S.T) S.done = true;
}

function run(raw, seed) {
  const S = create(raw, seed);
  while (!S.done) S.step();
  const up = S.up / S.T, sup = S.supplySum / S.T;
  return { fitness: 0.5 * up + 0.5 * sup, uptime: up, supply: sup };
}

const base = { w1: 1, w2: 1.41, kappa: 0.18, eps: 0.4, salt: 0.3, spacing: 0.6, thrMean: 0.5, thrSpread: 1 };
const relayHand = { c_tgt: 1, c_parent: 3, c_sep: 1, c_fwd: 0.3, d_home: 1.5, d_sep: 0.5 };
const ferry = { fe_home: 1.5, fe_sep: 0.3, fc_tgt: 1.5, fc_los: 1, fc_sep: 0.3 };
const handValues = { ...base, ...relayHand, ...ferry, c_parent: 2, spacing: 0.7, thrMean: 0.2, thrSpread: 0.5 }; // knobs grid-tuned with experiments/tune.mjs
const relayTip = Object.fromEntries(Object.entries(tipValues).filter(([k]) => /^[cd]_|spacing/.test(k)));
const tipHand = { ...base, ...relayTip, ...ferry, thrMean: 0.2, thrSpread: 0.5 };
const baselines = {
  // the relay hand design + ferries that shuttle hive→miner→hive, with the
  // textbook response-threshold rule spreading thresholds evenly over [0,1]
  'hand-designed': encode(spec, handValues),
  'tip-led (hand)': encode(spec, tipHand),
  'untrained': encode(spec, { ...base, salt: 1 }),
};

function draw(ctx, S, px) {
  drawMine(ctx, S, px);
  // supply gauge on the miner
  ctx.beginPath(); ctx.arc(S.focus.x * px, S.focus.y * px, 3 * px, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * S.supply);
  ctx.strokeStyle = '#ffd080'; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
  for (const b of S.bees) {
    ctx.beginPath(); ctx.arc(b.x * px, b.y * px, 0.9 * px, 0, 7);
    ctx.fillStyle = b.role === 'f' ? (b.carry ? '#ffd080' : '#c090ff') : b.linked ? '#7dcfff' : '#777'; ctx.fill();
  }
}

export default {
  id: 'caretaker', title: 'Caretaker', spec, FEATS, MODES, create, run, baselines, handValues, draw, W: 90, H: 56,
  score: (S) => [['link', S.connected ? 'UP' : 'down'], ['uptime', `${((100 * S.up) / Math.max(1, S.t)).toFixed(0)}%`], ['supply', `${Math.round(S.supply * 100)}%`], ['ferrying', S.bees.filter((b) => b.role === 'f').length]],
  metricNames: { fitness: 'fitness (½ uptime + ½ supply)', uptime: 'uptime', supply: 'avg supply' },
};
