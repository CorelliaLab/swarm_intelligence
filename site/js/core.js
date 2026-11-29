// Shared simulation core: RNG, vectors, grid worlds, pheromone fields,
// the bee oscillator ("salt"), and the linear mode-gated bee policy.
// Runs unchanged in the browser and in Node (ES modules, no deps).

export function rng(seed) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.normal = () => {
    let u = 0, v = 0;
    while (u === 0) u = r();
    while (v === 0) v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.int = (n) => Math.floor(r() * n);
  return r;
}

export const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
export const sigmoid = (x) => 1 / (1 + Math.exp(-x));
export function unit(dx, dy) {
  const d = Math.hypot(dx, dy);
  return d > 1e-9 ? [dx / d, dy / d] : [0, 0];
}

// ---------------------------------------------------------------- genome
// A genome spec is a list of genes: {name, kind:'w'} (raw weight, clamped)
// or {name, kind:'p', lo, hi} (squashed into [lo,hi] through a sigmoid).
// The hive's evolution engine only sees a flat Float64Array of raw values.
export function decode(spec, raw) {
  const g = {};
  spec.forEach((s, i) => {
    const x = raw[i];
    g[s.name] = s.kind === 'p' ? s.lo + (s.hi - s.lo) * sigmoid(x) : clamp(x, -4, 4);
  });
  return g;
}
// inverse of decode, used to hand-write baseline genomes in readable units
export function encode(spec, values) {
  return Float64Array.from(spec, (s) => {
    const v = values[s.name] ?? (s.kind === 'p' ? (s.lo + s.hi) / 2 : 0);
    if (s.kind === 'p') {
      const u = clamp((v - s.lo) / (s.hi - s.lo), 1e-4, 1 - 1e-4);
      return Math.log(u / (1 - u));
    }
    return v;
  });
}

// policy weights: modes × features, named `${mode}_${feature}`
export function policySpec(modes, feats) {
  const out = [];
  for (const m of modes) for (const f of feats) out.push({ name: `${m}_${f}`, kind: 'w' });
  return out;
}

// the coupled Van der Pol pair from the original prototype, now the bee's
// internal chaotic driver ("salt"): its (x1,x2) state is added to steering.
export const saltSpec = [
  { name: 'w1', kind: 'p', lo: 0.5, hi: 3 },
  { name: 'w2', kind: 'p', lo: 0.5, hi: 3 },
  { name: 'kappa', kind: 'p', lo: 0, hi: 0.8 },
  { name: 'eps', kind: 'p', lo: 0, hi: 1.5 },
  { name: 'salt', kind: 'p', lo: 0, hi: 2 },
];
export function makeOsc(r) {
  return { x1: r.range(-1, 1), v1: r.range(-1, 1), x2: r.range(-1, 1), v2: r.range(-1, 1) };
}
export function stepOsc(o, g, dt = 0.08) {
  const a1 = -g.w1 * g.w1 * o.x1 + g.eps * (1 - o.x1 * o.x1) * o.v1 + g.kappa * (o.x2 - o.x1);
  const a2 = -g.w2 * g.w2 * o.x2 + g.eps * (1 - o.x2 * o.x2) * o.v2 + g.kappa * (o.x1 - o.x2);
  o.x1 += o.v1 * dt; o.v1 += a1 * dt;
  o.x2 += o.v2 * dt; o.v2 += a2 * dt;
  // keep it bounded even for extreme genes
  if (Math.abs(o.x1) > 4) o.x1 = Math.sign(o.x1) * 4, o.v1 *= 0.5;
  if (Math.abs(o.x2) > 4) o.x2 = Math.sign(o.x2) * 4, o.v2 *= 0.5;
}

// pull the policy weights out of a decoded genome once: {mode: [w_k]}
export function weights(g, modes, feats) {
  const W = {};
  for (const m of modes) W[m] = feats.map((f) => g[`${m}_${f}`]);
  return W;
}
// steer = Σ_k w_k · feature_k  (+ salt · oscillator)
export function steer(w, feats, osc, saltAmp) {
  let ax = 0, ay = 0;
  for (let k = 0; k < w.length; k++) {
    const f = feats[k];
    ax += w[k] * f[0]; ay += w[k] * f[1];
  }
  ax += saltAmp * osc.x1 * 0.5;
  ay += saltAmp * osc.x2 * 0.5;
  return [ax, ay];
}

// integrate a point-mass bee with drag, speed cap and optional grid walls
export function move(b, ax, ay, vmax, world, accel = 0.25) {
  const am = Math.hypot(ax, ay);
  if (am > 1) { ax /= am; ay /= am; }
  b.vx = b.vx * 0.85 + ax * accel;
  b.vy = b.vy * 0.85 + ay * accel;
  const s = Math.hypot(b.vx, b.vy);
  if (s > vmax) { b.vx *= vmax / s; b.vy *= vmax / s; }
  let nx = b.x + b.vx, ny = b.y + b.vy;
  if (world.grid) {
    if (world.blocked(nx, ny)) {
      if (!world.blocked(nx, b.y)) { ny = b.y; b.vy *= -0.3; }
      else if (!world.blocked(b.x, ny)) { nx = b.x; b.vx *= -0.3; }
      else { nx = b.x; ny = b.y; b.vx *= -0.3; b.vy *= -0.3; }
    }
  }
  if (nx < 0.5) { nx = 0.5; b.vx = Math.abs(b.vx); }
  if (ny < 0.5) { ny = 0.5; b.vy = Math.abs(b.vy); }
  if (nx > world.w - 0.5) { nx = world.w - 0.5; b.vx = -Math.abs(b.vx); }
  if (ny > world.h - 0.5) { ny = world.h - 0.5; b.vy = -Math.abs(b.vy); }
  b.x = nx; b.y = ny;
}

// separation: sum of unit vectors away from neighbours inside radius,
// weighted by closeness, squashed to length ≤ 1
export function separation(b, bees, rad) {
  let sx = 0, sy = 0;
  for (const o of bees) {
    if (o === b) continue;
    const dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy);
    if (d < rad && d > 1e-6) { const w = 1 - d / rad; sx += (dx / d) * w; sy += (dy / d) * w; }
  }
  const m = Math.hypot(sx, sy);
  return m > 1 ? [sx / m, sy / m] : [sx, sy];
}

// ---------------------------------------------------------------- grid worlds
export class Grid {
  constructor(w, h) {
    this.w = w; this.h = h; this.cw = w; this.ch = h;
    this.grid = new Uint8Array(w * h).fill(1); // 1 = rock
  }
  idx(x, y) { return (y | 0) * this.cw + (x | 0); }
  blocked(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return true;
    return this.grid[(y | 0) * this.cw + (x | 0)] === 1;
  }
  carve(cx, cy, r) {
    for (let y = Math.floor(cy - r); y <= cy + r; y++)
      for (let x = Math.floor(cx - r); x <= cx + r; x++)
        if (x > 0 && y > 0 && x < this.w - 1 && y < this.h - 1 && Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r)
          this.grid[y * this.cw + x] = 0;
  }
  los(ax, ay, bx, by) {
    const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 0.5);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (this.blocked(ax + (bx - ax) * t, ay + (by - ay) * t)) return false;
    }
    return true;
  }
  // geodesic distance field (BFS, 8-connected) from a goal point
  field(gx, gy) {
    const { cw, ch, grid } = this, dist = new Float32Array(cw * ch).fill(1e9);
    const q = new Int32Array(cw * ch);
    let head = 0, tail = 0;
    const s = this.idx(gx, gy);
    dist[s] = 0; q[tail++] = s;
    const nb = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    // Dijkstra-lite: BFS with relaxation (grid is small; re-queue on improvement)
    while (head < tail) {
      const c = q[head++], cx = c % cw, cy = (c / cw) | 0;
      for (const [dx, dy, w] of nb) {
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= cw || y >= ch) continue;
        const n = y * cw + x;
        if (grid[n]) continue;
        if (dx && dy && (grid[cy * cw + x] || grid[y * cw + cx])) continue; // no corner cutting
        const nd = dist[c] + w;
        if (nd < dist[n] - 1e-6) {
          dist[n] = nd;
          if (tail >= q.length) { q.copyWithin(0, head, tail); tail -= head; head = 0; }
          q[tail++] = n;
        }
      }
    }
    return dist;
  }
  // unit direction down a distance field at a continuous point
  descend(dist, x, y) {
    const cx = x | 0, cy = y | 0, { cw, ch } = this;
    let best = dist[cy * cw + cx], bx = 0, by = 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
        const d = dist[ny * cw + nx];
        if (d < best) { best = d; bx = dx; by = dy; }
      }
    if (!bx && !by) return [0, 0];
    // aim at the centre of the better cell so bees stay off the walls
    return unit(cx + bx + 0.5 - x, cy + by + 0.5 - y);
  }
  distAt(dist, x, y) { return dist[this.idx(x, y)]; }
}

// procedural mine: a main shaft from the entrance plus side drifts
export function makeMine(r, w = 90, h = 56) {
  const g = new Grid(w, h);
  const pts = [];
  let x = 4, y = h / 2 + r.range(-6, 6), ang = 0;
  const main = [];
  while (x < w - 6) {
    g.carve(x, y, 1.7);
    main.push([x, y]);
    ang += r.range(-0.35, 0.35);
    ang = clamp(ang, -0.9, 0.9);
    x += Math.cos(ang) * 1.0; y += Math.sin(ang) * 1.0;
    if (y < 6 || y > h - 6) { ang = -ang * 0.8; y = clamp(y, 6, h - 6); }
  }
  pts.push(main[main.length - 1]);
  // side drifts
  const nd = 3 + r.int(3);
  for (let k = 0; k < nd; k++) {
    const p = main[Math.floor(r.range(0.25, 0.85) * main.length)];
    let dx = p[0], dy = p[1], a = (r() < 0.5 ? -1 : 1) * r.range(0.9, 1.9);
    const len = r.range(14, 30);
    for (let i = 0; i < len; i++) {
      g.carve(dx, dy, 1.4);
      a += r.range(-0.3, 0.3);
      dx += Math.cos(a); dy += Math.sin(a);
      if (dx < 4 || dx > w - 4 || dy < 4 || dy > h - 4) break;
    }
    if (!g.blocked(dx, dy)) pts.push([dx, dy]); else pts.push([dx - Math.cos(a), dy - Math.sin(a)]);
  }
  g.carve(main[0][0], main[0][1], 3.5); // the hive's chamber at the entrance
  return { grid: g, hive: [main[0][0], main[0][1]], deep: pts, main };
}

// pheromone field on a coarse grid with evaporation (negative feedback)
export class Pheromone {
  constructor(w, h, cell = 2) {
    this.cell = cell; this.cw = Math.ceil(w / cell); this.ch = Math.ceil(h / cell);
    this.v = new Float32Array(this.cw * this.ch);
  }
  at(x, y) {
    const cx = clamp((x / this.cell) | 0, 0, this.cw - 1), cy = clamp((y / this.cell) | 0, 0, this.ch - 1);
    return this.v[cy * this.cw + cx];
  }
  deposit(x, y, q) {
    const cx = clamp((x / this.cell) | 0, 0, this.cw - 1), cy = clamp((y / this.cell) | 0, 0, this.ch - 1);
    const i = cy * this.cw + cx;
    this.v[i] = Math.min(5, this.v[i] + q);
  }
  evaporate(rate) {
    const k = 1 - rate;
    for (let i = 0; i < this.v.length; i++) this.v[i] *= k;
  }
  // gradient sensed over a ring of radius `r` (antennae), normalized
  grad(x, y, r = 3) {
    let gx = 0, gy = 0, tot = 0;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const p = this.at(x + c * r, y + s * r);
      gx += c * p; gy += s * p; tot += p;
    }
    if (tot < 0.02) return [0, 0];
    return unit(gx, gy);
  }
}
