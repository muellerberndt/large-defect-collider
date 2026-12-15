#!/bin/bash
# run_settled.sh REGION.npz OUT PROCESSES [PYTHON] ["RECEIVERS"]   every run of SETTLED.md for one region, with the field at rest; OUT holds aim.json
# The limits are those of evaluate_settled.py. The first program, settled.py, starts the field with a kick (NOTE.md).
set -e
here=$(cd "$(dirname "$0")" && pwd); region=$1; out=$2; jobs=$3; py=${4:-python3}; receivers=${5:-0 1 2 3}; set -- $receivers; near="$1 $2"
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 NUMBA_NUM_THREADS=1
for r in $receivers; do for a in released held; do for l in full static none; do echo "--receiver $r --arm $a --link $l --N 2"; done; done; done > "$out/jobs_two.txt"
for r in $receivers; do for l in full static; do echo "--receiver $r --arm released --link $l --K4 0"; done; done > "$out/jobs_three.txt"
for r in $near; do for l in full static; do echo "--receiver $r --arm released --link $l --K4 80"; done; done > "$out/jobs_four.txt"
xargs -P "$jobs" -L 1 $py -B "$here/settled_rest.py" "$region" "$out" < "$out/jobs_two.txt"
xargs -P "$jobs" -L 1 $py -B "$here/more_quanta.py" "$region" "$out" < "$out/jobs_three.txt"
$py -B "$here/evaluate_settled.py" "$out" "$out/settled.json"
$py -B "$here/first_count.py" "$region" "$out"
xargs -P "$jobs" -L 1 $py -B "$here/more_quanta.py" "$region" "$out" < "$out/jobs_four.txt"
