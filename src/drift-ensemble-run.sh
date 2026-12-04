#!/bin/sh
# Run one drift-ensemble member: the buoy check (src/drift-test.js) and the arc drift test (src/drift.js), in parallel.
#   sh src/drift-ensemble-run.sh <currents> [stokes] [era5wind|ccmpwind]
#   e.g. sh src/drift-ensemble-run.sh hycom;  sh src/drift-ensemble-run.sh oscar stokes;  sh src/drift-ensemble-run.sh bran era5wind
# Writes sources/drift-test-<id>.json and sources/drift-ens-<id>.json (id = currents[+stokes][+era5wind]); logs in data/.
# The plain OSCAR member is the existing 19-find run (sources/drift-results-item31.json + drift-test.json); not rerun here.
set -e
cd "$(dirname "$0")/.."
C=$1; shift; ID=$C; S=; W=
for a in "$@"; do case $a in stokes) S=1; ID=$ID+stokes ;; era5wind) W=era5; ID=$ID+era5wind ;; ccmpwind) W=ccmp; ID=$ID+ccmpwind ;; esac; done
[ "$ID" = oscar ] && { echo "plain oscar is the existing run"; exit 1; }
export CURRENTS=$C STOKES=$S WIND=$W
DRIFT_OUT=drift-test-$ID.json node src/drift-test.js > "data/drift-test-$ID.log" 2>&1 &
DRIFT_OUT=drift-ens-$ID.json node src/drift.js > "data/drift-ens-$ID.log" 2>&1 &
wait
echo "$ID done: $(grep -E 'best' "data/drift-ens-$ID.log" | tail -1)"
