#!/bin/sh
# Drift runs for the piece-specific leeway test (src/drift-leeway.js) and the reporting-effort test (src/drift-reporting.js):
# one src/drift.js run per windage class (no leeway angle), plus three flaperon cases with a drift angle to the left of
# downwind, each also recording arrivals at every Indian Ocean coast cell (DRIFT_COAST). 4 runs at a time.
#   sh src/drift-leeway-run.sh [ccmp]   -> sources/drift-lw-<wind>-<windage>[-<angle>L].json, logs in data/
cd "$(dirname "$0")/.."
WIND=${1:-}; TAG=${WIND:-merra}
run() { w=$1; a=$2; id=$TAG-$w; [ "$a" != 0 ] && id=$id-${a}L
  WIND=$WIND DRIFT_COAST=sources/coast-cells.json DRIFT_OUT=drift-lw-$id.json DRIFT_CFG="{\"windage\":[$w],\"per_start\":240,\"leeway_angle_deg\":$a}" \
    node --max-old-space-size=6000 src/drift.js > data/drift-lw-$id.log 2>&1; echo "$id: $(grep best data/drift-lw-$id.log | tail -1)"; }
set -- "0.005 0" "0.01 0" "0.015 0" "0.02 0" "0.025 0" "0.03 0" "0.0329 0" "0.0329 18" "0.0276 32" "0.015 20"
n=0; for c in "$@"; do run $c & n=$((n+1)); [ $((n % 4)) -eq 0 ] && wait; done; wait
