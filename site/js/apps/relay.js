// Ansible: a self-organising relay chain. The hive sits at a mine entrance;
// the focus is a remote operator/drone moving deep into the tunnels. Radio
// links need range AND line of sight, so rock blocks them. The swarm scores
// only while the focus has a multi-hop path back to the hive.
//
// Bees know what a mesh radio gives for free: their hop count to the hive,
// their parent (the neighbour one hop closer) and that link's strength, plus
// a tunnel map (geodesic direction toward the focus's last known position and
// toward the hive).
import { rng, decode, encode, weights, saltSpec, policySpec, makeOsc, stepOsc, steer, move, separation, unit, clamp, makeMine } from '../core.js';

const FEATS = ['tgt', 'tipTgt', 'home', 'parent', 'sep', 'fwd', 'los'];
const MODES = ['c', 'd']; // connected to the hive / disconnected
const spec = [...policySpec(MODES, FEATS), ...saltSpec, { name: 'spacing', kind: 'p', lo: 0.2, hi: 0.95 }];
const N = 14, T = 2200, R = 12;

function create(raw, seed) {
  const g = decode(spec, raw), r = rng(seed);
  const mine = makeMine(r);
  const grid = mine.grid;
  const [hx, hy] = mine.hive;
  const hive = { x: hx, y: hy };
  // the focus visits a few deep points in random order, pausing at each
  const route = [...mine.deep].sort(() => r() - 0.5).slice(0, 3);
  if (!route.includes(mine.deep[0])) route[route.length - 1] = mine.deep[0]; // always ends at the far face
  const focus = { x: hx + 1, y: hy, leg: 0, pause: 0, field: null, cell: -1 };
  const bees = [];
  for (let i = 0; i < N; i++) bees.push({ x: hx + r.range(-2, 2), y: hy + r.range(-2, 2), vx: 0, vy: 0, mode: 'd', hop: 1e9, parent: null, tip: 0, osc: makeOsc(r) });
  const S = {
    t: 0, T, g, Wt: weights(g, MODES, FEATS), grid, world: grid, hive, focus, bees, route, mine,
    homeField: grid.field(hx, hy), legField: grid.field(route[0][0], route[0][1]),
    tgtField: null, tgtCell: -1, connected: false, up: 0, links: [], done: false,
  };
  S.step = () => step(S);
  network(S);
  return S;
}

// mesh routing: BFS over range+LOS links from the hive
export function network(S) {
  const { bees, hive, focus, grid } = S;
  const nodes = [hive, ...bees, focus], n = nodes.length;
  const adj = Array.from({ length: n }, () => []);
  S.links = [];
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const a = nodes[i], b = nodes[j], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < R && grid.los(a.x, a.y, b.x, b.y)) { adj[i].push(j); adj[j].push(i); S.links.push([i, j]); }
    }
  const hop = new Array(n).fill(1e9); hop[0] = 0;
  const q = [0];
  while (q.length) { const c = q.shift(); for (const k of adj[c]) if (hop[k] > hop[c] + 1) { hop[k] = hop[c] + 1; q.push(k); } }
  S.hop = hop; S.nodes = nodes;
  S.connected = hop[n - 1] < 1e9;
  // relay path actually carrying the focus's traffic (for drawing)
  S.path = [];
  if (S.connected) { let c = n - 1; while (c !== 0) { S.path.push(c); c = adj[c].find((k) => hop[k] === hop[c] - 1); } S.path.push(0); }
  bees.forEach((b, i) => {
    const me = i + 1;
    b.hop = hop[me];
    b.linked = hop[me] < 1e9;
    if (!S.keepModes) b.mode = b.linked ? 'c' : 'd';
    let p = null, best = hop[me];
    for (const k of adj[me]) if (hop[k] < best) { best = hop[k]; p = nodes[k]; }
    b.parent = p;
    b.tip = adj[me].some((k) => k !== n - 1 && hop[k] > hop[me]) ? 0 : 1;
  });
}

export function stepFocus(S) {
  const f = S.focus, { grid } = S;
  if (S.t < 60) return; // the operator waits for the swarm to launch
  if (f.pause > 0) { f.pause--; return; }
  const [wx, wy] = S.route[f.leg];
  if (Math.hypot(wx - f.x, wy - f.y) < 1.2) {
    f.pause = 150; f.leg = (f.leg + 1) % S.route.length;
    S.legField = grid.field(S.route[f.leg][0], S.route[f.leg][1]);
    return;
  }
  const [ux, uy] = grid.descend(S.legField, f.x, f.y);
  f.x += ux * 0.28; f.y += uy * 0.28;
}

function step(S) {
  const { g, bees, focus, grid } = S;
  stepFocus(S);
  const cell = grid.idx(focus.x, focus.y);
  if (cell !== S.tgtCell) { S.tgtCell = cell; S.tgtField = grid.field(focus.x, focus.y); }
  for (const b of bees) {
    stepOsc(b.osc, g);
    const tg = grid.descend(S.tgtField, b.x, b.y);
    let par = [0, 0];
    if (b.parent) {
      const d = Math.hypot(b.parent.x - b.x, b.parent.y - b.y);
      const strain = clamp((d / R - g.spacing) / (1 - g.spacing), 0, 1);
      const u = unit(b.parent.x - b.x, b.parent.y - b.y);
      par = [u[0] * strain, u[1] * strain];
    }
    const df = Math.hypot(focus.x - b.x, focus.y - b.y);
    const feats = [
      tg,
      [tg[0] * b.tip, tg[1] * b.tip],
      grid.descend(S.homeField, b.x, b.y),
      par,
      separation(b, bees, R * 0.5),
      unit(b.vx, b.vy),
      df < R && grid.los(b.x, b.y, focus.x, focus.y) ? unit(focus.x - b.x, focus.y - b.y) : [0, 0],
    ];
    const [ax, ay] = steer(S.Wt[b.mode], feats, b.osc, g.salt);
    move(b, ax, ay, 0.6, S.world);
  }
  network(S);
  if (S.connected) S.up++;
  S.t++;
  if (S.t >= S.T) S.done = true;
}

function run(raw, seed) {
  const S = create(raw, seed);
  while (!S.done) S.step();
  return { fitness: S.up / S.T, uptime: S.up / S.T };
}

const base = { w1: 1, w2: 1.41, kappa: 0.18, eps: 0.4, salt: 0.3, spacing: 0.6 };
const handValues = { ...base, c_tgt: 0.5, c_parent: 1, spacing: 0.8, c_sep: 1, c_fwd: 0.3, d_home: 3, d_sep: 0.5 }; // knobs grid-tuned with experiments/tune.mjs
// a second hand design written AFTER seeing what evolution found: only the
// chain's tip advances, everyone else holds station (also grid-tuned)
export const tipValues = { ...base, c_tipTgt: 4, c_parent: 0, spacing: 0.3, c_sep: 1, c_fwd: -1, d_home: 3, d_parent: 1, d_sep: 0.5 };
const baselines = {
  // a virtual-spring relay chain, the textbook hand design: advance toward
  // the focus, get pulled back by a stretched parent link, regroup toward the
  // hive when the link is lost
  'hand-designed': encode(spec, handValues),
  'tip-led (hand)': encode(spec, tipValues),
  // everyone simply chases the focus (what "go to the target" gives you)
  'naive pursuit': encode(spec, { ...base, c_tgt: 1.5, d_tgt: 1.5, c_sep: 1, d_sep: 1 }),
  'untrained': encode(spec, { ...base, salt: 1 }),
};

let wallCache = new WeakMap();
export function drawMine(ctx, S, px) {
  const { grid } = S;
  let img = wallCache.get(grid);
  if (!img || img.px !== px) {
    const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(grid.w * px, grid.h * px) : document.createElement('canvas');
    c.width = grid.w * px; c.height = grid.h * px;
    const x = c.getContext('2d');
    x.fillStyle = '#100e0b'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#1e2333';
    for (let j = 0; j < grid.h; j++) for (let i = 0; i < grid.w; i++) if (!grid.grid[j * grid.w + i]) x.fillRect(i * px, j * px, px + 0.5, px + 0.5);
    img = { c, px }; wallCache.set(grid, img);
  }
  ctx.drawImage(img.c, 0, 0);
  const { nodes } = S;
  ctx.lineWidth = 1;
  for (const [i, j] of S.links) {
    ctx.beginPath(); ctx.moveTo(nodes[i].x * px, nodes[i].y * px); ctx.lineTo(nodes[j].x * px, nodes[j].y * px);
    ctx.strokeStyle = 'rgba(125,207,255,.18)'; ctx.stroke();
  }
  if (S.path.length) {
    ctx.beginPath(); S.path.forEach((k, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, nodes[k].x * px, nodes[k].y * px));
    ctx.strokeStyle = 'rgba(168,224,144,.9)'; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
  }
  ctx.beginPath(); ctx.arc(S.hive.x * px, S.hive.y * px, 2.2 * px, 0, 7); ctx.fillStyle = '#ffd080'; ctx.fill();
  ctx.beginPath(); ctx.arc(S.focus.x * px, S.focus.y * px, 1.6 * px, 0, 7);
  ctx.fillStyle = S.connected ? '#a8e090' : '#ff7a5a'; ctx.fill();
}
function draw(ctx, S, px) {
  drawMine(ctx, S, px);
  for (const b of S.bees) {
    ctx.beginPath(); ctx.arc(b.x * px, b.y * px, 0.9 * px, 0, 7);
    ctx.fillStyle = b.mode === 'c' ? '#7dcfff' : '#777'; ctx.fill();
  }
}

export { R };
export default {
  id: 'relay', title: 'Ansible relay chain', spec, FEATS, MODES, create, run, baselines, handValues, draw, W: 90, H: 56,
  score: (S) => [['link', S.connected ? 'UP' : 'down'], ['uptime', `${((100 * S.up) / Math.max(1, S.t)).toFixed(0)}%`], ['hops', S.connected ? S.hop[S.hop.length - 1] : '–']],
  metricNames: { fitness: 'uptime (fraction of time linked)' },
};
