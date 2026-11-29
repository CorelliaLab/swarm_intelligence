// Aggregate runs/*.json into site/data/<app>.json, site/data/summary.json and RESULTS.md
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { evaluate } from '../site/js/hive.js';
import { decode } from '../site/js/core.js';
import { TEST_SEEDS, APPS } from './config.mjs';
const VAL = Array.from({ length: 20 }, (_, i) => 8_000_000 + i * 11);
const stat = (xs) => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, xs.length - 1)); return { mean: m, sd, ci: (1.96 * sd) / Math.sqrt(xs.length) }; };
const apps = process.argv.slice(2).length ? process.argv.slice(2) : APPS;
mkdirSync('site/data', { recursive: true });
let summary = {}; try { summary = JSON.parse(readFileSync('site/data/summary.json')); } catch {}
const md = [];
for (const name of apps) {
  const app = (await import(`../site/js/apps/${name}.js`)).default;
  const runs = readdirSync('experiments/runs').filter((f) => f.startsWith(name + '-')).map((f) => JSON.parse(readFileSync('experiments/runs/' + f)));
  if (!runs.length) continue;
  // champion chosen on validation worlds, never on the test worlds
  let champ = null, cv = -Infinity;
  for (const r of runs) { const v = evaluate(app, r.champion, VAL); if (v > cv) { cv = v; champ = r; } }
  const colonies = { evolved: champ.champion, ...app.baselines };
  const test = {}, perWorld = {};
  for (const [k, raw] of Object.entries(colonies)) {
    const per = TEST_SEEDS.map((s) => app.run(raw, s));
    perWorld[k] = per.map((p) => p.fitness);
    test[k] = Object.fromEntries(Object.keys(per[0]).map((m) => [m, stat(per.map((p) => p[m]))]));
  }
  // compare against the strongest hand design on the test worlds
  const hk = Object.keys(app.baselines).filter((k) => k !== 'untrained').sort((a, b) => test[b].fitness.mean - test[a].fitness.mean)[0];
  const winRate = perWorld.evolved.filter((f, i) => f > perWorld[hk][i]).length / TEST_SEEDS.length;
  const ties = perWorld.evolved.filter((f, i) => f === perWorld[hk][i]).length / TEST_SEEDS.length;
  const modes = [...new Set(runs.map((r) => r.mutagen))];
  const curves = {}, ablation = {};
  for (const m of modes) {
    const rs = runs.filter((r) => r.mutagen === m);
    const n = Math.min(...rs.map((r) => r.history.length));
    curves[m] = Array.from({ length: n }, (_, g) => ({ best: rs.reduce((a, r) => a + r.history[g].bestEver, 0) / rs.length }));
    ablation[m] = { ...stat(rs.map((r) => r.test.fitness)), runs: rs.map((r) => +r.test.fitness.toFixed(4)), kicks: rs.map((r) => r.kicks), beatHand: rs.filter((r) => r.test.fitness > test[hk].fitness.mean).length };
  }
  const allBeat = runs.filter((r) => r.test.fitness > test[hk].fitness.mean).length;
  const g = decode(app.spec, champ.champion);
  const gain = (test.evolved.fitness.mean - test[hk].fitness.mean) / Math.abs(test[hk].fitness.mean);
  const note = `The champion was picked on separate validation worlds. It beat the best hand design (${hk}) on ${Math.round(winRate * 100)}% of test worlds${ties ? ` and tied on ${Math.round(ties * 100)}%` : ''}. ${allBeat} of ${runs.length} independent evolution runs beat the hand design.`;
  writeFileSync(`site/data/${name}.json`, JSON.stringify({ app: name, champion: champ.champion, from: { mutagen: champ.mutagen, seed: champ.seed }, test, curves, ablation, baselineLine: test[hk].fitness.mean, winRate, note, genes: g }));
  summary[name] = { handName: hk, evolved: test.evolved.fitness.mean, hand: test[hk].fitness.mean, gain, winRate, allBeat, runs: runs.length, ablation: Object.fromEntries(Object.entries(ablation).map(([k, v]) => [k, { mean: v.mean, sd: v.sd }])) };
  md.push(`## ${app.title}\n\n| colony | ${Object.keys(test.evolved).join(' | ')} |\n|---|${Object.keys(test.evolved).map(() => '---').join('|')}|\n` +
    Object.entries(test).map(([k, t]) => `| ${k} | ${Object.values(t).map((s) => `${s.mean.toFixed(3)} ± ${s.ci.toFixed(3)}`).join(' | ')} |`).join('\n') +
    `\n\nGain over hand design: ${(gain * 100).toFixed(1)}%. ${note}\n\nMutagen ablation (test fitness of each run's champion, 3 runs each):\n\n` +
    Object.entries(ablation).map(([k, v]) => `- **${k}**: ${v.mean.toFixed(3)} ± ${v.sd.toFixed(3)} sd (runs: ${v.runs.join(', ')}; kicks: ${v.kicks.join(', ')})`).join('\n') + '\n');
  console.log(name, 'evolved', test.evolved.fitness.mean.toFixed(3), 'hand', test[hk].fitness.mean.toFixed(3), 'win', winRate, JSON.stringify(summary[name].ablation));
}
writeFileSync('site/data/summary.json', JSON.stringify(summary, null, 1));
let old = ''; try { old = readFileSync('RESULTS.md', 'utf8'); } catch {}
const sections = Object.fromEntries((old.split(/\n(?=## )/).slice(1)).map((s) => [s.split('\n')[0], s]));
for (const s of md) sections[s.split('\n')[0]] = s;
writeFileSync('RESULTS.md', `# Verified results\n\nEvery number is the mean ± 95% CI over 50 held-out test worlds. Regenerate with \`npm run verify\`.\n\n` + Object.values(sections).join('\n'));
