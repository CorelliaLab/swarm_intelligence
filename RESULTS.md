# Verified results

Every number is the mean ± 95% CI over 50 held-out test worlds. Regenerate with `npm run verify`.

## Protect the president

| colony | fitness | breaches | arrived | time |
|---|---|---|---|---|
| evolved | 0.771 ± 0.147 | 4.000 ± 0.973 | 1.000 ± 0.000 | 319.460 ± 2.833 |
| hand-designed | 0.134 ± 0.238 | 7.500 ± 1.530 | 1.000 ± 0.000 | 630.660 ± 34.213 |
| ring escort | -3.505 ± 0.231 | 32.320 ± 1.539 | 1.000 ± 0.000 | 396.260 ± 0.638 |
| untrained | -5.974 ± 0.289 | 48.780 ± 1.928 | 1.000 ± 0.000 | 396.260 ± 0.638 |

Gain over hand design: 473.7%. The champion was picked on separate validation worlds. It beat the best hand design (hand-designed) on 76% of test worlds. 9 of 9 independent evolution runs beat the hand design.

Mutagen ablation (test fitness of each run's champion, 3 runs each):

- **none**: 0.768 ± 0.034 sd (runs: 0.771, 0.8009, 0.7329; kicks: 0, 0, 0)
- **satiation**: 0.747 ± 0.021 sd (runs: 0.771, 0.7375, 0.7329; kicks: 0, 1, 0)
- **starvation**: 0.672 ± 0.066 sd (runs: 0.743, 0.6585, 0.6138; kicks: 9, 9, 8)

## Search & rescue

| colony | fitness | saved | lost |
|---|---|---|---|
| evolved | 0.908 ± 0.005 | 1.000 ± 0.000 | 0.000 ± 0.000 |
| hand-designed | 0.864 ± 0.013 | 0.983 ± 0.012 | 0.000 ± 0.000 |
| untrained | 0.117 ± 0.028 | 0.145 ± 0.035 | 0.000 ± 0.000 |

Gain over hand design: 5.1%. The champion was picked on separate validation worlds. It beat the best hand design (hand-designed) on 88% of test worlds. 9 of 9 independent evolution runs beat the hand design.

Mutagen ablation (test fitness of each run's champion, 3 runs each):

- **none**: 0.877 ± 0.007 sd (runs: 0.881, 0.8819, 0.8686; kicks: 0, 0, 0)
- **satiation**: 0.893 ± 0.022 sd (runs: 0.908, 0.8677, 0.9024; kicks: 7, 7, 6)
- **starvation**: 0.890 ± 0.005 sd (runs: 0.8846, 0.8902, 0.8944; kicks: 1, 1, 1)

## Explore & map (forage)

| colony | fitness | harvested | coverage |
|---|---|---|---|
| evolved | 0.745 ± 0.006 | 1.000 ± 0.000 | 0.993 ± 0.001 |
| hand-designed | 0.725 ± 0.007 | 1.000 ± 0.000 | 0.991 ± 0.001 |
| untrained | 0.000 ± 0.000 | 0.000 ± 0.000 | 0.110 ± 0.002 |

Gain over hand design: 2.8%. The champion was picked on separate validation worlds. It beat the best hand design (hand-designed) on 90% of test worlds. 8 of 9 independent evolution runs beat the hand design.

Mutagen ablation (test fitness of each run's champion, 3 runs each):

- **none**: 0.741 ± 0.000 sd (runs: 0.7407, 0.7414, 0.7411; kicks: 0, 0, 0)
- **satiation**: 0.732 ± 0.012 sd (runs: 0.7322, 0.7433, 0.7196; kicks: 4, 6, 7)
- **starvation**: 0.743 ± 0.004 sd (runs: 0.7378, 0.7454, 0.7452; kicks: 1, 1, 1)

## Ansible relay chain

| colony | fitness | uptime |
|---|---|---|
| evolved | 0.882 ± 0.024 | 0.882 ± 0.024 |
| hand-designed | 0.308 ± 0.035 | 0.308 ± 0.035 |
| tip-led (hand) | 0.648 ± 0.042 | 0.648 ± 0.042 |
| naive pursuit | 0.052 ± 0.001 | 0.052 ± 0.001 |
| untrained | 0.063 ± 0.003 | 0.063 ± 0.003 |

Gain over hand design: 36.1%. The champion was picked on separate validation worlds. It beat the best hand design (tip-led (hand)) on 100% of test worlds. 9 of 9 independent evolution runs beat the hand design.

Mutagen ablation (test fitness of each run's champion, 3 runs each):

- **none**: 0.860 ± 0.023 sd (runs: 0.8618, 0.8353, 0.8821; kicks: 0, 0, 0)
- **satiation**: 0.823 ± 0.085 sd (runs: 0.8618, 0.725, 0.8821; kicks: 0, 1, 0)
- **starvation**: 0.808 ± 0.103 sd (runs: 0.8752, 0.8589, 0.6891; kicks: 1, 1, 2)

## Caretaker

| colony | fitness | uptime | supply |
|---|---|---|---|
| evolved | 0.764 ± 0.021 | 0.629 ± 0.040 | 0.900 ± 0.004 |
| hand-designed | 0.625 ± 0.017 | 0.332 ± 0.032 | 0.919 ± 0.004 |
| tip-led (hand) | 0.707 ± 0.020 | 0.497 ± 0.037 | 0.917 ± 0.003 |
| untrained | 0.090 ± 0.005 | 0.055 ± 0.003 | 0.126 ± 0.007 |

Gain over hand design: 8.2%. The champion was picked on separate validation worlds. It beat the best hand design (tip-led (hand)) on 98% of test worlds. 9 of 9 independent evolution runs beat the hand design.

Mutagen ablation (test fitness of each run's champion, 3 runs each):

- **none**: 0.759 ± 0.012 sd (runs: 0.7444, 0.7636, 0.7675; kicks: 0, 0, 0)
- **satiation**: 0.759 ± 0.012 sd (runs: 0.7444, 0.7636, 0.7675; kicks: 0, 0, 0)
- **starvation**: 0.751 ± 0.012 sd (runs: 0.7462, 0.7417, 0.7644; kicks: 1, 1, 1)
