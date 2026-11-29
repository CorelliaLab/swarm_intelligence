// The hive as an evolution engine.
//
// Mapping to the whiteboard (slide 1, "Hive Behavior"):
//   hive satiation      -> hive store S: an EMA of how well the colony is doing
//                          relative to its best-ever (the "who checks?" answer:
//                          the hive does, by scoring delivered nectar)
//   gene selector       -> per-gene mutation scales d_i  (the TRAIT PICKER),
//                          learned from which genes the elite moved
//                          (diagonal / separable CMA-ES rank-mu update)
//   modulator (random?) -> isotropic gaussian noise z ~ N(0, I)
//   mutagen             -> a global multiplier M on the step size, kicked when
//                          the hive is satiated (full but no longer getting
//                          fuller = a plateau), decaying as new nectar arrives
//   nourish / decay     -> fitness flows into S, S decays every generation
//   salt A / salt B     -> the per-bee chaotic oscillator (lives in the genome)
//
// Mutagen modes: 'none' (plain sep-CMA-ES), 'satiation' (the prototype rule:
// kick when the hive is full), 'starvation' (kick when the hive is empty).

import { rng } from './core.js';

export class Hive {
  constructor(dim, opts = {}) {
    this.n = dim;
    this.lambda = opts.lambda ?? 16;
    this.mu = Math.floor(this.lambda / 2);
    this.r = rng(opts.seed ?? 1);
    this.mean = opts.init ? Float64Array.from(opts.init) : new Float64Array(dim);
    this.sigma = opts.sigma ?? 0.6;
    this.d = new Float64Array(dim).fill(1); // trait picker (per-gene scale)
    this.ps = new Float64Array(dim);
    this.mode = opts.mutagen ?? 'satiation';
    this.mutAmp = opts.mutAmp ?? 1.5;
    this.thresh = opts.thresh ?? 0.97;
    this.store = 0; this.M = 1; this.kicks = 0; this.lastKick = -99;
    this.gen = 0; this.best = null; this.bestFit = -Infinity; this.history = [];
    const w = []; for (let i = 0; i < this.mu; i++) w.push(Math.log(this.mu + 0.5) - Math.log(i + 1));
    const sw = w.reduce((a, b) => a + b, 0);
    this.w = w.map((x) => x / sw);
    this.mueff = 1 / this.w.reduce((a, b) => a + b * b, 0);
    this.cs = (this.mueff + 2) / (dim + this.mueff + 5);
    this.ds = 1 + 2 * Math.max(0, Math.sqrt((this.mueff - 1) / (dim + 1)) - 1) + this.cs;
    this.cmu = Math.min(1, ((dim + 2) / 3) * (0.3 * this.mueff) / ((dim + 2) ** 2 + this.mueff)) ;
    this.chiN = Math.sqrt(dim) * (1 - 1 / (4 * dim) + 1 / (21 * dim * dim));
  }

  ask() {
    const pop = [];
    const step = this.sigma * this.M;
    for (let k = 0; k < this.lambda; k++) {
      const z = new Float64Array(this.n), x = new Float64Array(this.n);
      for (let i = 0; i < this.n; i++) {
        // mirrored sampling halves the noise of the mean update
        z[i] = k % 2 ? -pop[k - 1].z[i] : this.r.normal();
        x[i] = this.mean[i] + step * this.d[i] * z[i];
      }
      pop.push({ z, x });
    }
    return pop;
  }

  tell(pop, fits) {
    const order = fits.map((f, i) => i).sort((a, b) => fits[b] - fits[a]);
    const genBest = fits[order[0]];
    const meanFit = fits.reduce((a, b) => a + b, 0) / fits.length;
    let improved = false;
    if (genBest > this.bestFit) { this.bestFit = genBest; this.best = Float64Array.from(pop[order[0]].x); improved = true; }
    const zw = new Float64Array(this.n);
    for (let j = 0; j < this.mu; j++) {
      const { z } = pop[order[j]];
      for (let i = 0; i < this.n; i++) zw[i] += this.w[j] * z[i];
    }
    const step = this.sigma * this.M;
    for (let i = 0; i < this.n; i++) this.mean[i] += step * this.d[i] * zw[i];
    // cumulative step-size adaptation
    const c = Math.sqrt(this.cs * (2 - this.cs) * this.mueff);
    let pn = 0;
    for (let i = 0; i < this.n; i++) { this.ps[i] = (1 - this.cs) * this.ps[i] + c * zw[i]; pn += this.ps[i] ** 2; }
    this.sigma *= Math.exp((this.cs / this.ds) * (Math.sqrt(pn) / this.chiN - 1));
    this.sigma = Math.min(Math.max(this.sigma, 0.02), 2.5);
    // trait picker: genes the elite moved a lot get larger mutation scale
    for (let i = 0; i < this.n; i++) {
      let s = 0;
      for (let j = 0; j < this.mu; j++) s += this.w[j] * pop[order[j]].z[i] ** 2;
      this.d[i] = Math.sqrt((1 - this.cmu) * this.d[i] ** 2 + this.cmu * this.d[i] ** 2 * s);
      this.d[i] = Math.min(Math.max(this.d[i], 0.2), 3);
    }
    // hive store: nourished by the generation's best relative to best-ever, decays
    const ref = Math.abs(this.bestFit) > 1e-9 ? this.bestFit : 1;
    this.store = 0.75 * this.store + 0.25 * Math.max(0, genBest / ref);
    // mutagen decays as new nectar (improvement) arrives, and slowly anyway
    this.M = 1 + (this.M - 1) * (improved ? 0.5 : 0.85);
    const since = this.gen - this.lastKick;
    const full = this.store >= this.thresh && !improved;
    const empty = this.store < 0.75;
    if (since > 6 && ((this.mode === 'satiation' && full) || (this.mode === 'starvation' && empty))) {
      this.M = 1 + this.mutAmp; this.kicks++; this.lastKick = this.gen;
    }
    this.history.push({ gen: this.gen, best: genBest, mean: meanFit, bestEver: this.bestFit, sigma: this.sigma, M: this.M, store: this.store });
    this.gen++;
    return order[0];
  }
}

// Evaluate a genome for an app over a set of seeds (homogeneous colony: every
// bee carries the same genome, as in standard evolutionary swarm robotics).
export function evaluate(app, raw, seeds) {
  let s = 0;
  for (const seed of seeds) s += app.run(raw, seed).fitness;
  return s / seeds.length;
}

// One full evolutionary run (used by Node scripts and the in-browser worker).
export function evolve(app, opts = {}, onGen) {
  const gens = opts.gens ?? 60, eps = opts.episodes ?? 3;
  const hive = new Hive(app.spec.length, { seed: opts.seed ?? 1, lambda: opts.lambda ?? 16, mutagen: opts.mutagen, init: opts.init, sigma: opts.sigma });
  const r = rng((opts.seed ?? 1) * 7919 + 17);
  for (let g = 0; g < gens; g++) {
    // common random numbers within a generation, fresh worlds every generation
    const seeds = Array.from({ length: eps }, () => 1000 + r.int(1e6));
    const pop = hive.ask();
    const fits = pop.map((p) => evaluate(app, p.x, seeds));
    hive.tell(pop, fits);
    onGen && onGen(hive);
  }
  // final champion: re-score the mean and best-ever on fresh worlds and keep the better
  const check = Array.from({ length: 8 }, () => 2e6 + r.int(1e6));
  const fm = evaluate(app, hive.mean, check), fb = evaluate(app, hive.best, check);
  return { champion: fm >= fb ? Float64Array.from(hive.mean) : hive.best, hive };
}
