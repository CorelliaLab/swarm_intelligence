# Hive, bees & focus

A swarm where the **hive evolves its bees**. Bees explore toward a **focus** (a flower, a victim, a remote operator, a destination). What they bring back nourishes the hive. The hive uses that signal to rewrite the bees' rules from one generation to the next, and when it is full it kicks itself with a mutagen to try something new.

This repo is the simulation stage: does the idea actually do something useful? Every demo runs an evolved colony beside a hand-written colony that was grid-tuned, in the same worlds, and scores both on 50 test worlds evolution never saw.

**Live demos:** https://corellialab.github.io/swarm_intelligence/

| # | demo | what it tests |
|---|------|---------------|
| 1 | [Ansible relay chain](site/js/apps/relay.js) | drones keep a multi-hop radio link to an operator moving through a mine (range + line of sight) |
| 2 | [Search & rescue](site/js/apps/rescue.js) | find heavy victims, recruit two more bees by beacon, carry home, on limited batteries |
| 3 | [Protect the president](site/js/apps/escort.js) | the hive is a moving VIP; bees body-block faster threats; hive movement genes co-evolve |
| 4 | [Explore & map](site/js/apps/forage.js) | the prototype's world at colony scale: hidden depleting flowers, pheromone trails |
| 5 | [Caretaker](site/js/apps/caretaker.js) | relay + supply ferry to a moving miner, roles via evolved response thresholds |

Results: [RESULTS.md](RESULTS.md).

## How the pieces fit

There are two loops running on different clocks.

- **Fast loop (one episode).** Each bee steers by `Σ w[mode][cue] · unit-vector(cue) + salt`. The cues are things like the hive, the target, the pheromone gradient, neighbours and link strain. Salt is the prototype's coupled Van der Pol oscillator. Positive feedback (pheromone, beacons, threat reports) and negative feedback (evaporation, depletion, link strain, battery) all live here. See [`core.js`](site/js/core.js).
- **Slow loop (generations).** The hive is a separable CMA-ES ([`hive.js`](site/js/hive.js)). Nectar is fitness. The "gene selector" is the per-gene mutation scale (the trait picker) times Gaussian noise (the modulator). The "mutagen" is a step-size kick triggered by the hive store, and three trigger rules are compared: kick when full (the prototype's rule), kick when starving, and never.

The site's front page maps every whiteboard element to the mechanism it became and to the established method it matches.

## Run it

```bash
npm run serve          # http://localhost:8000
npm run verify         # 3 seeds × 3 mutagen rules × 5 apps, then RESULTS.md (≈1 h on 4 cores)
node scripts/train.mjs relay satiation 1   # one evolution run
node scripts/tune.mjs relay                # grid-tune a hand-designed baseline
```

No dependencies: plain ES modules that run both in the browser and in Node ≥ 18.
