// Runs the hive's evolution off the main thread for the "evolve it yourself" panel.
import { evolve } from './hive.js';

self.onmessage = async (e) => {
  const { appId, gens, mutagen, seed, lambda, episodes } = e.data;
  const app = (await import(`./apps/${appId}.js`)).default;
  const { champion } = evolve(app, { gens, mutagen, seed, lambda, episodes }, (h) => {
    self.postMessage({ type: 'gen', row: h.history[h.history.length - 1], mean: Array.from(h.mean) });
  });
  self.postMessage({ type: 'done', champion: Array.from(champion) });
};
