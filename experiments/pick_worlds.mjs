// Pick, for each demo, the test world where the evolved colony's lead over the
// comparison colony is closest to its typical (median) lead, so the video and
// figures show a representative world rather than the best one.
// node experiments/pick_worlds.mjs  -> experiments/results/worlds.json
import { readFileSync, writeFileSync } from 'node:fs';
import { TEST_SEEDS } from './config.mjs';
const PAIRS = { relay: 'tip-led (hand)', escort: 'hand-designed', rescue: 'hand-designed', caretaker: 'tip-led (hand)', forage: 'hand-designed' };
const out = {};
for (const [name, other] of Object.entries(PAIRS)) {
  const app = (await import(`../site/js/apps/${name}.js`)).default;
  const champ = Float64Array.from(JSON.parse(readFileSync(`site/data/${name}.json`)).champion);
  const d = TEST_SEEDS.map((s) => ({ s, gap: app.run(champ, s).fitness - app.run(app.baselines[other], s).fitness }));
  const med = [...d].sort((a, b) => a.gap - b.gap)[Math.floor(d.length / 2)].gap;
  const pick = d.reduce((a, b) => (Math.abs(b.gap - med) < Math.abs(a.gap - med) ? b : a));
  out[name] = { seed: pick.s, gap: +pick.gap.toFixed(3), medianGap: +med.toFixed(3), against: other };
  console.log(name, out[name]);
}
writeFileSync('experiments/results/worlds.json', JSON.stringify(out, null, 1));
