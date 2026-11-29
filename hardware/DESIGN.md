# A first relay kit: evolved ansible on nano-drones

This is a starting point, not a finished design. It aims to fly the **evolved relay policy** from the simulation on real hardware, in a corridor or a basement, with as little custom work as possible. Everything here is unbuilt and unmeasured.

## Why the relay first

Of the five demos, the ansible relay is the closest to hardware. Its policy only needs things a small drone can sense or compute onboard:

| Sim cue (`site/js/apps/relay.js`) | On the drone |
| --- | --- |
| `tgt`, `home`: geodesic direction along the tunnels | a pre-loaded corridor graph and position from the Flow deck (dead reckoning); later, a map from the Multi-ranger |
| `parent`, link strain | radio link quality (RSSI / packet loss) to the neighbor one hop closer to base |
| `tipTgt`: "am I the tip of the chain?" | no neighbor reports a larger hop count |
| `sep`: separation | Multi-ranger distances plus neighbors' reported positions |
| `fwd`: own heading | state estimate |
| `los`: direct line of sight to the operator | the operator's radio is directly heard |
| mode linked / unlinked | hop count is finite or not |

The champion's policy is 2 modes × 7 weights plus a spacing threshold and oscillator settings (`site/data/relay.json`), so it fits in a few lines of firmware: Eq. 1 of the paper, evaluated at 50–100 Hz and turned into a velocity setpoint.

## Architecture

```
operator radio  ⇄  drone n (tip)  ⇄  …  ⇄  drone 1  ⇄  hive: laptop + Crazyradio
                                         each drone: Crazyflie 2.1+ · Flow deck v2 · Multi-ranger deck
```

- **Hive (base station).** A laptop with a Crazyradio. It logs uptime, the hive score, and (later) evolves the genome between sorties, exactly as `site/js/hive.js` does in simulation.
- **Bee.** A Crazyflie 2.1+ running the stock flight stack, plus an app-layer task that computes the steering of Eq. 1 and sends velocity setpoints to the commander.
- **Mesh.** The drones need drone-to-drone links and hop counts, which the stock radio setup does not provide out of the box. The two candidate routes are peer-to-peer packets between Crazyflies, or a separate small radio (e.g. a long-range sub-GHz module) on a prototyping deck. This is the biggest open engineering question.

## Bill of materials

See [`bom.csv`](bom.csv). For a 6-drone starter kit, approximate list prices give about **$360 per drone** (including the shared base-station radio) and **about $2,200 in total**. Prices are unverified: approximate list prices as of 2025, typed in by hand, and not checked against the store. Treat the total as a rough budget and check current prices before ordering. They were not scripted (see `HOW_TO_REVIEW.md`, soft spots).

## Key risks

1. **Real radio is not a disk.** The sim's link is "within 12 m and line of sight". Real indoor links fade, multipath and drop out. Measure a link map of the test corridor first, then re-evolve the relay in a sim fed by that map (open question 5 in the paper).
2. **Mesh routing.** Hop counts and parent selection need a small routing protocol on the drones.
3. **Flight time.** Nano-drones fly for minutes. A deep chain needs landing-in-place (a relay node does not need to hover), so a "land and relay" mode is a natural first firmware feature.
4. **Position drift.** Flow-deck dead reckoning drifts in long corridors; the Multi-ranger can re-anchor on walls and junctions.

## Suggested first steps

1. Hover two drones in a corridor and log RSSI and packet loss against distance and around a corner.
2. Fit a link model to the log and swap it into `relay.js` in place of the range-plus-LOS rule. Re-run `experiments/verify.sh 4 relay`.
3. Fly a 3-drone chain with the evolved weights and measure uptime against the hand-designed tip-led rule.
