// Render the image figures straight from the demos' own drawing code:
//   paper/figures/fig_teaser.png, fig_relay_compare.png, fig_diagram.png
// node experiments/render_panels.mjs
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import { readFileSync } from 'node:fs';
const OUT = 'paper/figures';
const W = JSON.parse(readFileSync('experiments/results/worlds.json'));
const srv = await serve();
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
await page.goto(`${srv.url}/experiments/stage.html`);
await page.waitForFunction(() => window.ready);

// teaser: four evolved colonies mid-task
await page.evaluate(async (W) => {
  await window.scene({ layout: 'grid', w: 1280, h: 860, colonies: [
    { app: 'relay', who: 'evolved', label: 'Ansible relay', note: 'chain to an operator deep in a mine', seed: W.relay.seed, color: '#a8e090' },
    { app: 'escort', who: 'evolved', label: 'Protect the president', note: 'guards around a moving hive', seed: W.escort.seed, color: '#a8e090' },
    { app: 'rescue', who: 'evolved', label: 'Search & rescue', note: 'beacons recruit carriers', seed: W.rescue.seed, color: '#a8e090' },
    { app: 'caretaker', who: 'evolved', label: 'Caretaker', note: 'relay + supply ferries', seed: W.caretaker.seed, color: '#a8e090' },
  ] });
  window.stepPane(1, 170); window.stepPane(2, 420);
  window.stepUntil(0, (S) => S.t > 1100 && S.connected); window.stepUntil(3, (S) => S.t > 1300 && S.connected); window.render();
}, W);
await page.setViewportSize({ width: 1280, height: 860 });
await page.locator('#root').screenshot({ path: `${OUT}/fig_teaser.png` });

// relay: evolved vs both hand designs in the same mine at the same moment
await page.setViewportSize({ width: 1280, height: 330 });
await page.evaluate(async (W) => {
  await window.scene({ w: 1280, h: 330, num: '', title: '', sub: '', colonies: [
    { app: 'relay', who: 'evolved', label: 'Evolved', seed: W.relay.seed, color: '#a8e090' },
    { app: 'relay', who: 'tip-led (hand)', label: 'Tip-led (hand)', seed: W.relay.seed, color: '#ffd080' },
    { app: 'relay', who: 'hand-designed', label: 'Virtual spring (hand)', seed: W.relay.seed, color: '#ffd080' },
  ] });
  // advance to a moment where the evolved chain is up and both hand designs are down
  window.stepUntil(-1, (S, all) => S.t > 1000 && all[0].connected && !all[1].connected && !all[2].connected); window.render();
}, W);
await page.locator('#root').screenshot({ path: `${OUT}/fig_relay_compare.png` });

// the two-loop diagram from the demos page
const p2 = await b.newPage({ viewport: { width: 1100, height: 1200 }, deviceScaleFactor: 2 });
await p2.goto(`${srv.url}/site/demos.html`);
await p2.locator('.diagram svg').screenshot({ path: `${OUT}/fig_diagram.png` });
await b.close(); srv.close();
console.log('panels written');
