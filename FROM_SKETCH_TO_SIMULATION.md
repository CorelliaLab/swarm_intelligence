# From sketch to simulation: how the gap was bridged

*Written by Claude Opus 5.5 at the author's request. It explains how three whiteboards, a two-bee prototype and a list of applications became five working simulations, and it is candid about which parts came from the sketches, which parts were filled in, and which parts did not pan out.*

## The short answer

The idea was more complete than it looked. The whiteboards already held every part of a working learning system: something that acts (bees), something that judges (the hive store), something that varies (salt, the mutagen) and something that selects (the gene selector). What was missing was not more ideas. Three things were missing:

1. **A separation of time scales.** The boards mix what happens *during* one sortie with what happens *between* sorties. Once those are pulled apart, every element on the boards has a clear place.
2. **Names for the parts.** Almost every element on the boards matches an established method with decades of work behind it. Naming the match meant borrowing a tested implementation instead of inventing one.
3. **Concrete worlds and honest comparisons.** Each application on the list needed a small world, a score, and a hand-designed rival tuned as well as possible. Those were the bulk of the work, and they are what turn "it moves" into "it works".

The rest of this document goes through each of these, then the dead ends and the limits.

## 1. Two clocks

The first whiteboard ("Hive behavior") is a single flowchart: salts feed recruitment, the hive store fills and decays, foraging nourishes it, and when the hive is satiated a mutagen and a gene selector update the bees. It reads as one loop, and that is why it felt hard to make concrete. Read it as two loops running at different speeds and it falls into place:

- **The fast loop (one sortie, seconds).** Bees do not learn here. Each bee steers by a fixed rule: a weighted sum of unit vectors toward or away from what it senses (the hive, the focus, pheromone, neighbors, link strength), plus the output of its chaotic oscillator. All the positive feedback (pheromone, beacons, threat reports) and negative feedback (evaporation, depletion, link strain, batteries) lives here. This is the second whiteboard's attractor equation, `g = base + salt + impetus`, made into a policy.
- **The slow loop (between sorties).** The hive is the learner. It scores each colony by what came home and moves its gene pool toward the colonies that did best. The gene selector, the trait picker, the modulator and the mutagen all belong to this loop.

The board's two open questions answer themselves once the loops are separated. *Who checks?* The hive does: it is the fitness function. *Who does this?* The slow loop does: it is an evolution strategy.

## 2. Every element, and the method it turned out to be

| On the whiteboard | What it became in the code | The established method it matches |
| --- | --- | --- |
| Salt A, Salt B ("chaotic elements") | The prototype's coupled Van der Pol pair, added to each bee's steering with an evolvable gain | Chaotic and Lévy-like exploration |
| Attractor `g = base + salt + impetus` | The bee policy: one weight per cue per mode, `Σ w·cue + salt` | Potential-field / behavior-based control; linear neuroevolution |
| Hive store: nourish, decay, satiation | A decaying average of how each generation compares with the best ever | Fitness with memory |
| "Who checks?" | The hive scores each colony by what reaches it | Centralized fitness evaluation in evolutionary swarm robotics |
| Gene selector = trait picker × modulator | A learned per-gene mutation scale (trait picker) times Gaussian noise (modulator) | Separable CMA-ES (Ros & Hansen, 2008) |
| Mutagen: "single gene update / weight update, aka backprop" | The update of the gene pool's mean, which with mirrored sampling is a gradient estimate | Natural evolution strategies (Wierstra et al.; Salimans et al.) |
| "Maybe mutagens can be trait selectors?" | Yes: learning the mutation shape is what step-size and covariance adaptation do | Self-adaptive evolution strategies |
| Hive full → perturbation (the prototype's rule) | A step-size kick when the store is full but stalled, tested against "kick when starving" and "no kick" | Restart strategies such as IPOP-CMA-ES |
| Chaotic search shaped by positive reinforcement | Pheromone trails, rescue beacons, threat reports, with evaporation and depletion as brakes | Stigmergy and ant colony optimization (Dorigo) |
| Caretaker = forage + ansible | Each bee switches between relaying and ferrying by a response threshold; evolution sets their spread | Response-threshold division of labor (Bonabeau et al., 1996) |

Two of the author's guesses on the boards were right in a precise sense. The mutagen as "weight update, aka backprop" is very close to how an evolution strategy works: averaging mirrored mutations weighted by their score is a gradient estimate. And "maybe mutagens can be trait selectors?" describes step-size adaptation almost exactly.

Recognizing CMA-ES in the gene selector was the most useful single step. It meant the slow loop could be a well-understood optimizer (about 130 lines in `site/js/hive.js`) instead of a new algorithm that might or might not converge.

## 3. What was added that was not on the boards

The boards fixed the architecture. They did not fix any of the following, and these took most of the work:

- **What each bee senses.** Each application has its own list of cues. In the relay these are the direction toward the operator along the tunnels, the direction home, the parent link's strain, "am I the tip of the chain?", separation, heading, and line of sight. Choosing cues that a real drone could plausibly sense was a deliberate constraint (see `hardware/DESIGN.md`).
- **Modes.** A bee keeps one weight set per mode (searching or carrying; linked or unlinked; patrolling or alert). This adds the "who am I right now" switch without needing a neural network.
- **Worlds.** Each item on the application list became a small 2-D world with its own physics: a mine of tunnels for the relay and caretaker, victims that need three bees to lift, threats that pursue a walking VIP, flowers that run out.
- **Scores.** Each world needed a single number the hive could judge: link uptime, people rescued, safe arrival with few breaches, nectar delivered, the miner's uptime and supply.
- **A fair rival.** Every evolved colony is compared with a hand-written colony in the same worlds, and every hand design was grid-tuned (`experiments/tune.mjs`) on separate seeds before the comparison.
- **A protocol that resists fooling ourselves.** Evolution, champion selection and testing all use disjoint sets of worlds. Each setting was run with 3 seeds × 3 mutagen rules (45 runs), and the champion was scored on 50 worlds it had never seen. Figures and the video show the median-gap world, not the best one.

## 4. How each application came from one line on the list

- **Ansible (starred on the board).** "Drones carry a radio link into a mine without cables" became a chain that has to stay connected (12 m range, line of sight) to an operator walking through tunnels. The textbook hand design (virtual springs between neighbors) scored 0.31; evolution reached 0.88. Reading the evolved genome showed a simple rule: *only the tip of the chain advances toward the operator; everyone else holds station.* Written by hand as "tip-led", that rule scored 0.65, roughly double the spring design. Evolution then still beat it on every test world.
- **Protect the president.** The board said the hive itself moves. So the hive's own walking genes (speed, how much it swerves) evolve together with the guards. Evolution chose a VIP that walks fast and barely swerves, with guards forming a screen. It arrives in about half the time with about half the breaches.
- **Search and rescue.** Victims need three bees, so the first finder must recruit with a beacon. This tests positive feedback (beacons) against negative feedback (patience, batteries).
- **Explore and map.** The prototype's own world at colony scale: hidden flowers that deplete, pheromone trails that evaporate.
- **Caretaker.** The board's "forage + ansible". Bees must both hold a relay to a moving miner and ferry supplies to it. Instead of assigning roles, each bee has a response threshold, and evolution chose a wide spread (1.4, against 0.5 by hand). The result is a few specialist ferries and a stable relay.

The applications that were left out were left out on purpose. Search and destroy repeats the president's intercept mechanics. Search and build, terraforming and factories need worlds bees can modify, which is a much bigger simulation.

## 5. Dead ends and corrections

The path was not straight. These are the corrections that changed the results:

- **The first baselines were too weak.** Untuned hand designs made evolution look better than it was. Every baseline was then grid-tuned on separate seeds, and the relay got a second, stronger baseline (tip-led) written after reading what evolution found.
- **Two tasks were too easy.** In the first versions, the hand designs for rescue and the president were near the ceiling, so there was nothing for evolution to show. Rescue got a larger world, batteries and three-bee victims; the president got faster threats that sometimes come in packs. All reported numbers are from the final versions, but the tasks were not fixed in advance (`HOW_TO_REVIEW.md` lists this as a soft spot).
- **A claim about chaos was overstated and corrected.** An early summary said evolution turned the chaotic salt off everywhere. The runs actually show salt kept low (≤ 0.15) in the relay, forage and caretaker, but spread widely across runs in rescue and the president. The paper now says only that evolution never asked for more chaos.

## 6. What did not pan out

The two most distinctive elements of the original design mattered least in these worlds:

- **Salt.** Evolution was free to turn the chaotic oscillator up to a gain of 2. Where it mattered, it kept it small. Exploration in these worlds came mostly from recruitment signals and from the population of bees, not from chaos inside each bee.
- **The mutagen.** Kicking the step size when the hive is full helped only in rescue (0.893 vs 0.877). Elsewhere "no kick" was as good or better, and kicking when starving clearly hurt the president task. With three runs per rule this supports "no clear benefit" rather than "harmful". The likely reason is that CMA-ES already adapts its own step size, so an outside kick has little left to do. The mutagen's natural home is probably a world that changes mid-run, or as the trigger for keeping a library of different good behaviors (quality diversity). Both are open questions in the paper.

These are not failures of the idea so much as findings about it. The part that carried the results is the core loop the boards describe: the hive judges what comes home and rewrites the bees.

## 7. Why it worked

- **The architecture was the right shape.** Evolutionary swarm robotics has used "evolve a shared controller, score the colony" for over twenty years. The boards had independently arrived at that shape, plus some ideas (a moving hive, a store that triggers perturbation) that are less common.
- **The policy is small.** Each bee carries a few dozen numbers at most. An evolution strategy can search that space reliably in 60 generations of 16 colonies, with no gradients and no reward engineering beyond a single score.
- **Simulation is cheap.** Each world runs in milliseconds in plain JavaScript, so all 45 runs take about an hour on four cores. The browser and the experiments share one implementation, so the demos show exactly what was measured.
- **Doubt was built in.** Tuned baselines, held-out worlds, representative rather than best-case figures, and automatic reference checks keep the result from being an artifact of how it was presented.

## 8. What this does not show

These are toy 2-D worlds with idealized sensing: perfect tunnel maps, a radio that is a 12 m disk, threats that follow simple rules. Colonies are homogeneous, and the hive learns only between deployments, never during one. None of it has flown. The hardware notes describe what a first real test would take, and the paper lists seven open questions.

## If you want to do this with another shelved idea

1. Separate the time scales: what happens within one episode, and what changes between episodes.
2. For each element, ask what established method it already is. Borrow that implementation.
3. Build the smallest world that can tell success from failure, with one number as the score.
4. Write the best hand design you can, tune it, and only then let evolution (or learning) try to beat it, on worlds neither has seen.
5. Read what evolution found. The relay's "only the tip advances" rule came from reading a genome, and that loop of evolve, read and hand-write is itself worth keeping.
