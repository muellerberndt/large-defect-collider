#!/bin/bash
# run_region.sh REGION.npz OUT PROCESSES [PYTHON]   every run of METHOD.md for one region
set -e
here=$(cd "$(dirname "$0")" && pwd); region=$1; out=$2; jobs=$3; py=${4:-python3}
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
mkdir -p "$out"
$py -B "$here/aim.py" "$region" "$out"
list="$out/jobs.txt"; : > "$list"
for p in u l; do for r in 0 3; do echo "pair --receiver $r --prep $p --N 3 --T 200" >> "$list"; done; done
for p in u l; do echo "trio --receiver 0 --second 3 --prep $p --T 300" >> "$list"; echo "trio --receiver 0 --second 3 --prep $p --T 300 --cut" >> "$list"; done
for p in u l; do echo "alone --prep $p" >> "$list"; done
for r in $(seq 0 14); do for p in u l; do echo "pair --receiver $r --prep $p" >> "$list"; echo "pair --receiver $r --prep $p --cut" >> "$list"; done; done
for r in $(seq 0 14); do for h in 0 1 2; do echo "pair --receiver $r --hold $h" >> "$list"; done; done
xargs -P "$jobs" -L 1 $py -B "$here/flight.py" "$region" "$out" < "$list"
$py -B "$here/evaluate.py" "$out" "$out/result.json"
