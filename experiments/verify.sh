#!/usr/bin/env bash
# Full verification: 3 evolution seeds × 3 mutagen rules per app, then report.
# usage: experiments/verify.sh [jobs] [apps...]
set -euo pipefail
cd "$(dirname "$0")/.."
JOBS=${1:-4}; shift || true
APPS=${*:-relay rescue escort forage caretaker}
for a in $APPS; do for m in satiation none starvation; do for s in 1 2 3; do echo "$a $m $s"; done; done; done \
  | xargs -P "$JOBS" -L 1 sh -c 'node experiments/train.mjs $0 $1 $2'
node experiments/report.mjs $APPS
