// Collect everything the figures need into experiments/results/figdata.json:
// decoded genes of every run's champion, ablation scores, learning curves and
// the 50-world test table. Run after report.mjs.  node experiments/export_figdata.mjs
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { decode } from '../site/js/core.js';
const APPS = ['relay', 'rescue', 'escort', 'forage', 'caretaker'];
const out = {};
for (const name of APPS) {
  const app = (await import(`../site/js/apps/${name}.js`)).default;
  const data = JSON.parse(readFileSync(`site/data/${name}.json`));
  const runs = readdirSync('experiments/runs').filter((f) => f.startsWith(name + '-')).map((f) => JSON.parse(readFileSync('experiments/runs/' + f)));
  out[name] = {
    title: app.title, FEATS: app.FEATS, MODES: app.MODES, metric: app.metricNames.fitness,
    test: Object.fromEntries(Object.entries(data.test).map(([k, t]) => [k, { mean: t.fitness.mean, ci: t.fitness.ci }])),
    champion: decode(app.spec, data.champion), from: data.from, winRate: data.winRate,
    runs: runs.map((r) => ({ mutagen: r.mutagen, seed: r.seed, test: r.test.fitness, kicks: r.kicks, genes: decode(app.spec, r.champion),
      bestEver: r.history.map((h) => h.bestEver), M: r.history.map((h) => h.M) })),
    hand: decode(app.spec, app.baselines['hand-designed']),
  };
}
mkdirSync('experiments/results', { recursive: true });
writeFileSync('experiments/results/figdata.json', JSON.stringify(out));
console.log('wrote experiments/results/figdata.json');
