# How to review this repo

Optional advice for reviewers, human or agent. Follow it or ignore it.

## Orient in ten minutes

1. Read the abstract and Sec. 3–5 of `paper/hive-perspective.pdf`.
2. Skim `AGENTS.md` (the model, in numbered rules).
3. Run one thing: `node experiments/quick.mjs relay 10` (~1–2 min). It prints baseline scores, a short evolution, and the evolved score.

## Review tracks

### A. Claims vs. evidence

| Claim (paper) | Number | Source |
| --- | --- | --- |
| Relay: evolved vs tip-led vs spring (Sec. 5, Fig. 3) | 0.88 / 0.65 / 0.31 | `site/data/relay.json` → `test`; `RESULTS.md` |
| President: evolved vs hand (Sec. 5) | 0.77 / 0.13; 320 vs 630 steps; 4.0 vs 7.5 breaches | `site/data/escort.json` → `test` (`time`, `breaches`) |
| Caretaker (Sec. 5) | 0.76 / 0.71; uptime 0.63 vs 0.50; supply 0.90 vs 0.92 | `site/data/caretaker.json` |
| Rescue, forage | 0.91 / 0.86; 0.745 / 0.725; win 88%, 90% | `site/data/{rescue,forage}.json` → `winRate` |
| Runs beating the best hand design | 9/9 in four tasks, 8/9 in forage | `site/data/summary.json` → `allBeat` |
| Relay genes: tipTgt 4.0, fwd −2.4, spacing 0.92 | Fig. 6 | `experiments/results/figdata.json` → `relay.champion` |
| Caretaker threshold spread 1.4 vs 0.5 | Sec. 5 | `figdata.json` → `caretaker.champion.thrSpread`, `hand.thrSpread` (tip-led hand uses 0.5 as well) |
| Salt ≤ 0.15 in relay/forage/caretaker | Fig. 7 right | `figdata.json` → `*.runs[].genes.salt` |
| Mutagen ablation | Fig. 7 left | `site/data/*.json` → `ablation` |
| Tuning gains (0.12→0.42, 0.18→0.24) | Sec. 6 | `experiments/tune.mjs` output (not saved to a file; see soft spots) |
| Relay snapshot: 11 hops | Fig. 5 | `experiments/render_panels.mjs` on the world from `pick_worlds.mjs` |

### B. Reproduction

```bash
experiments/verify.sh 4            # ≈1 h on 4 cores; rewrites experiments/runs, site/data, RESULTS.md
node experiments/export_figdata.mjs && python3 experiments/plot.py
node experiments/pick_worlds.mjs && node experiments/render_panels.mjs && node experiments/make_video.mjs
cd paper && pdflatex hive && bibtex hive && pdflatex hive && pdflatex hive
```
Runs are deterministic given the seed (seeded RNG everywhere; no `Math.random` in the sim path).

### C. Paper ↔ code

| Paper | Code |
| --- | --- |
| Eq. 1 (steering) | `steer()`, `weights()` in `site/js/core.js`; the cue vectors in each app's `step()` |
| Van der Pol salt | `stepOsc()` in `core.js` |
| Eq. 2 (trait picker) and mean / σ updates | `Hive.tell()` in `site/js/hive.js` |
| Mutagen rules | end of `Hive.tell()` |
| Champion selection | `evolve()` in `hive.js` (per run); `report.mjs` (across runs, validation worlds) |
| Response thresholds | `step()` in `site/js/apps/caretaker.js` |

### D. Simulation stress tests ("does it cheat?")

- The relay bees get a perfect tunnel map and exact hop counts. Check that no cue leaks the operator's position beyond the geodesic field (`tgtField`) and line-of-sight sensing.
- In the president task the threats pursue the VIP's true position; check that guards only sense threats within 14 m.
- Try the champion on bigger mines, more threats or fewer bees: where does it break?

### E. References

`python3 paper/tools/check_refs.py --online` checks that each DOI or URL exists. It does not check that a reference supports its sentence. That is worth a human or agent pass.

### F. Honesty and credit

The AI credit should match in the paper, README, CITATION.cff, the project page and the video's end card.

## Known soft spots

1. **Hardware prices** in `hardware/bom.csv` are approximate list prices typed in by hand, not scripted or checked against the store on the release date.
2. **Tuning gains quoted in Sec. 6** come from the console output of `experiments/tune.mjs`, which does not write a results file.
3. **Tasks were made harder** (rescue batteries and three-bee victims; faster threats in packs) after first runs showed hand designs near the ceiling. The final numbers are all from the final versions, but the task design was not fixed in advance.
4. **Three runs per mutagen rule** is too few to rank the rules confidently; the ablation supports "no clear benefit", not "harmful".
5. **Homogeneous colonies and offline evolution.** The hive never learns during a deployment.

## Reporting format

One finding per item: severity (blocker / major / minor), location (file:line or paper section), the claim, the evidence, a suggested fix.

## Please don't

Edit `TODO(author)` or credit fields, hand-edit anything under `site/data/`, `experiments/runs/` or `paper/figures/`, or fork the sim logic into a second implementation.
