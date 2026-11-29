// Grid-search the hand-designed baseline's key knobs on tuning worlds (disjoint
// from the test worlds), so evolution is compared against a tuned hand design.
// node experiments/tune.mjs <app>
import { encode } from '../site/js/core.js';
import { evaluate } from '../site/js/hive.js';
const GRIDS = {
  relay: { c_parent: [1, 2, 3, 5], spacing: [0.4, 0.6, 0.8], c_tgt: [0.5, 1, 2], d_home: [0.5, 1.5, 3] },
  caretaker: { c_parent: [2, 3, 5], spacing: [0.5, 0.7], thrMean: [0.2, 0.5, 0.8], thrSpread: [0.5, 1, 1.5] },
  rescue: { s_beacon: [0.5, 1.5, 3], s_sep: [0.2, 0.6, 1.5], s_fwd: [0.4, 0.8, 1.6], patience: [100, 300, 600] },
  forage: { s_flower: [1, 2, 4], s_sep: [0.2, 0.6, 1.5], s_fwd: [0.4, 0.8, 1.6], salt: [0.3, 0.6, 1.2] },
  escort: { rho: [4, 6, 9], a_threat: [1, 2, 4], a_ring: [0, 0.75, 1.5, 3], avoid: [0, 1, 2, 3] },
};
const name = process.argv[2];
const app = (await import(`../site/js/apps/${name}.js`)).default;
const seeds = Array.from({ length: 10 }, (_, i) => 7_000_000 + i * 13);
const hand = app.handValues;
const keys = Object.keys(GRIDS[name]);
let best = null, bestF = -Infinity, n = 0;
const rec = (i, cur) => {
  if (i === keys.length) {
    const v = { ...hand, ...cur }, f = evaluate(app, encode(app.spec, v), seeds); n++;
    if (f > bestF) { bestF = f; best = v; }
    return;
  }
  for (const x of GRIDS[name][keys[i]]) rec(i + 1, { ...cur, [keys[i]]: x });
};
console.log(name, 'original', evaluate(app, encode(app.spec, hand), seeds).toFixed(4));
rec(0, {});
console.log(name, 'tuned', bestF.toFixed(4), 'over', n, 'combos', JSON.stringify(Object.fromEntries(keys.map((k) => [k, best[k]]))));
