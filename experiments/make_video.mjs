// Render the project video straight from the demos (each frame is the demo's
// own drawing code; nothing is screen-recorded), then cut one GIF per segment.
//   node experiments/make_video.mjs   ->  media/hive.mp4, media/poster.jpg, media/gifs/*.gif
// Needs ffmpeg and the preinstalled Playwright Chromium.
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
// representative (median-gap) test worlds, from experiments/pick_worlds.mjs
const WORLD = JSON.parse(readFileSync('experiments/results/worlds.json'));
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const FPS = 30;
mkdirSync('media/gifs', { recursive: true });

const SEGMENTS = [
  { slug: '1-ansible-relay-chain', num: '1 · Ansible', title: 'A relay chain into a mine', sub: 'Radio needs range and line of sight. Evolved: only the chain tip chases the operator; the rest hold station.', secs: 15, spf: 5,
    colonies: [['relay', 'evolved', 'Evolved colony', '#a8e090'], ['relay', 'tip-led (hand)', 'Best hand design (tip-led)', '#ffd080']], seed: WORLD.relay.seed },
  { slug: '2-protect-the-president', num: '2 · Protect the president', title: 'The hive moves too', sub: 'Its walking speed and swerving co-evolve with the guards. Evolved: walk fast, guards lead and intercept.', secs: 12, spf: 2,
    colonies: [['escort', 'evolved', 'Evolved colony + hive', '#a8e090'], ['escort', 'hand-designed', 'Hand design (swerve from threats)', '#ffd080']], seed: WORLD.escort.seed },
  { slug: '3-search-and-rescue', num: '3 · Search & rescue', title: 'Beacons recruit carriers', sub: 'Each victim needs three bees. A finder holds on and broadcasts; batteries force trips home.', secs: 12, spf: 5,
    colonies: [['rescue', 'evolved', 'Evolved colony', '#a8e090'], ['rescue', 'hand-designed', 'Hand design', '#ffd080']], seed: WORLD.rescue.seed },
  { slug: '4-caretaker', num: '4 · Caretaker', title: 'Relay and ferry, no one assigned', sub: 'Bees switch jobs by response thresholds. Evolved: a few specialist ferries, the rest hold the link.', secs: 13, spf: 5,
    colonies: [['caretaker', 'evolved', 'Evolved colony', '#a8e090'], ['caretaker', 'tip-led (hand)', 'Best hand design', '#ffd080']], seed: WORLD.caretaker.seed },
];

const srv = await serve(8791);
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`${srv.url}/experiments/stage.html`);
await page.waitForFunction(() => window.ready);
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
  '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', 'media/hive.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] });
let frame = 0;
const shot = async (n = 1) => { const png = await page.screenshot({ type: 'png' }); for (let i = 0; i < n; i++) { ff.stdin.write(png); frame++; } };
const times = [];

await page.evaluate(() => window.card({ title: 'Hive', sub: 'A nest that evolves its swarm into new jobs', small: 'Simulations of an evolving bee-hive swarm · every frame is rendered from the demos' }));
await shot(FPS * 3);
for (const s of SEGMENTS) {
  await page.evaluate((s) => window.card({ num: s.num, title: s.title }), s);
  await shot(Math.round(FPS * 1.5));
  await page.evaluate(async (s) => window.scene({ num: s.num, title: s.title, sub: s.sub, colonies: s.colonies.map(([app, who, label, color]) => ({ app, who, label, color, seed: s.seed })) }), s);
  const start = frame / FPS;
  for (let i = 0; i < s.secs * FPS; i++) {
    await page.evaluate((k) => { window.step(k); window.render(); }, s.spf); await shot();
    if (s === SEGMENTS[0] && i === Math.round(s.secs * FPS * 0.6)) await page.screenshot({ path: 'media/poster.jpg', type: 'jpeg', quality: 88 });
  }
  times.push({ slug: s.slug, start: +start.toFixed(2), end: +(frame / FPS).toFixed(2) });
}
await page.evaluate(() => window.card({ title: 'Evolved beat tuned hand designs in all five demos', sub: 'Scored on 50 worlds that neither evolution nor tuning saw', small: 'Idea and direction: Von Simmons · Implementation: Claude Opus 5.5 (Anthropic), AI collaborator<br>corellialab.github.io/swarm_intelligence' }));
await shot(FPS * 4);
ff.stdin.end();
await new Promise((ok) => ff.on('close', ok));
await b.close(); srv.close();
writeFileSync('media/video_segments.json', JSON.stringify(times, null, 1));
console.log('video', (frame / FPS).toFixed(1), 's', times);

// one looping GIF per segment, cut from the finished video by time (no cards)
for (const t of times) {
  const f = 'fps=15,scale=640:-1:flags=lanczos';
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(t.start), '-to', String(t.end), '-i', 'media/hive.mp4', '-vf', `${f},palettegen=max_colors=96:stats_mode=diff`, '/tmp/hive_pal.png']);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(t.start), '-to', String(t.end), '-i', 'media/hive.mp4', '-i', '/tmp/hive_pal.png',
    '-lavfi', `${f} [x]; [x][1:v] paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, '-loop', '0', `media/gifs/${t.slug}.gif`]);
}
console.log('gifs done');
