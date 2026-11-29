// One evolutionary run: node experiments/train.mjs <app> <mutagen> <seed> [gens]
// Writes runs/<app>-<mutagen>-<seed>.json with the champion, the learning
// curve and its score on the held-out test worlds.
import { evolve, evaluate } from '../site/js/hive.js';
import { writeFileSync, mkdirSync } from 'node:fs';
import { TEST_SEEDS, GENS } from './config.mjs';
const [name, mutagen = 'satiation', seedArg = '1', gensArg] = process.argv.slice(2);
const app = (await import(`../site/js/apps/${name}.js`)).default;
const seed = +seedArg, gens = +(gensArg ?? GENS[name]);
const t0 = Date.now();
const { champion, hive } = evolve(app, { gens, mutagen, seed });
const per = TEST_SEEDS.map((s) => app.run(champion, s));
const test = Object.fromEntries(Object.keys(per[0]).map((k) => [k, per.reduce((a, p) => a + p[k], 0) / per.length]));
mkdirSync('experiments/runs', { recursive: true });
writeFileSync(`experiments/runs/${name}-${mutagen}-${seed}.json`, JSON.stringify({ app: name, mutagen, seed, gens, secs: (Date.now() - t0) / 1000, kicks: hive.kicks, test, testFit: per.map((p) => p.fitness), champion: Array.from(champion), history: hive.history }));
console.log(name, mutagen, seed, 'test fitness', test.fitness.toFixed(4), `${((Date.now() - t0) / 1000).toFixed(0)}s`);
