# Hive: A Nest That Evolves Its Swarm Into New Jobs

**An open perspective.** A swarm with a home: bees fly out toward a focus (a flower, a victim, a remote operator, a destination), and the hive scores what comes back and evolves the bees' rules between sorties. When the hive is full but no longer improving, a mutagen kicks it into trying something new. In five applications from the original whiteboard list, the evolved colony beat a grid-tuned hand design on 50 unseen worlds.

- **Project page:** https://corellialab.github.io/swarm_intelligence/
- **Paper:** [`paper/hive-perspective.pdf`](paper/hive-perspective.pdf)
- **Video:** [`media/hive.mp4`](media/hive.mp4) (65 s)
- **Live demos:** https://corellialab.github.io/swarm_intelligence/demos.html

| Task | Evolved | Best hand design | Runs beating hand |
| --- | --- | --- | --- |
| Ansible relay chain | 0.88 | 0.65 (tip-led; textbook spring 0.31) | 9/9 |
| Protect the president | 0.77 | 0.13 | 9/9 |
| Search & rescue | 0.91 | 0.86 | 9/9 |
| Caretaker (relay + ferry) | 0.76 | 0.71 | 9/9 |
| Explore & forage | 0.745 | 0.725 | 8/9 |

Every number comes from a script ([`RESULTS.md`](RESULTS.md)). These are toy 2-D worlds with idealized sensing. The paper says where they break.

## Repo map

| Path | What |
| --- | --- |
| `paper/` | `hive.tex`, `refs.bib`, `tools/check_refs.py`, `figures/`, `hive-perspective.pdf` |
| `site/` | Project page (`index.html`), demos (`demos.html`, `app.html?app=relay`), shared sim code (`js/core.js`, `js/hive.js`, `js/apps/*.js`), results (`data/`) |
| `experiments/` | Training, tuning, verification (`verify.sh`), report, figure data, plots, panels, video; `runs/` holds all 45 verified runs |
| `hardware/` | `DESIGN.md` and `bom.csv`: an unbuilt nano-drone relay kit (about $360 per drone) |
| `media/` | Video, poster, section GIFs, and `inspiration/` (the original whiteboards and two-bee prototype) |
| `AGENTS.md` | How to build on this, for agents and humans |
| `HOW_TO_REVIEW.md` | Optional guide for reviewers |
| `FROM_SKETCH_TO_SIMULATION.md` | How the whiteboards and prototype became the working system: what came from the sketches, what was filled in, what didn't pan out |

## Reproduce

```bash
npm run serve                              # http://localhost:8000 (demos only; the page assets are assembled by CI)
node experiments/quick.mjs relay 10        # one short evolution (~1–2 min)
experiments/verify.sh 4                    # all 45 runs + report (≈1 h on 4 cores)
node experiments/export_figdata.mjs && python3 experiments/plot.py
node experiments/pick_worlds.mjs && node experiments/render_panels.mjs && node experiments/make_video.mjs
cd paper && pdflatex hive && bibtex hive && pdflatex hive && pdflatex hive
python3 paper/tools/check_refs.py --online
```

No runtime dependencies: plain ES modules that run in the browser and in Node ≥ 18. Figures need Python with matplotlib; the panels and video need Playwright and ffmpeg.

## Credits

- **Idea, whiteboards, two-bee prototype, direction and review:** Von Simmons
- **Implementation, experiments, figures, video and writing:** Claude Opus 5.5 (Anthropic), working as an agent in Claude Code

The format follows the [Slugbot](https://github.com/CorelliaLab/slugbot) open perspective.

## Cite

See [`CITATION.cff`](CITATION.cff).

## License

Code: MIT ([`LICENSE`](LICENSE)). Text, figures and media: CC BY 4.0 ([`LICENSE-DOCS.md`](LICENSE-DOCS.md)).
