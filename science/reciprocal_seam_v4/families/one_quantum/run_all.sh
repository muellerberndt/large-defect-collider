#!/bin/sh
# Every run of the study. Usage: sh run_all.sh OBSERVATIONS OUT
# Runs the parts one after the other and collects them in OUT/one_quantum.json. Set PY to the Python to use.
set -e
A="$1"; O="$2"; PY="${PY:-python3}"; H="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$O"
one() { "$PY" -B "$H/one_quantum.py" "$A" "$O" "$@"; }
one census --level 1; one cone --level 1
for N in 1 2 3; do for p in u l; do one run --level 1 --N $N --variant emit --prep $p --horizon 200; done; done
for N in 2 3; do one run --level 1 --N $N --variant emit --prep t --horizon 200; done
for N in 1 2 3; do for p in u l; do one run --level 1 --N $N --variant main --prep $p --horizon 200; done; done
for v in near det swap pair; do for N in 2 3; do for p in u l; do one run --level 1 --N $N --variant $v --prep $p --horizon 200; done; done; done
for p in u l; do one run --level 1 --N 2 --variant planted --prep $p --horizon 200; done
# The count at which the two receivers are compared is fixed by the run with one receiver.
NS=$("$PY" -B "$H/nstar.py" "$O/parts" 1 3)
for N in 2 3; do for p in u l; do one run --level 1 --N $N --variant trio --prep $p --horizon 200 --joint-every 2 --joint-at $NS; done; done
one classical --level 1 --N 4 --horizon 200
one census --level 3; one cone --level 3
for N in 1 2; do for p in u l; do one run --level 3 --N $N --variant emit --prep $p --horizon 400 --every 2; done; done
for p in u l; do one run --level 3 --N 2 --variant pair --prep $p --horizon 300 --every 2; done
for N in 1 2; do for p in u l; do one run --level 3 --N $N --variant main --prep $p --horizon 300 --every 2; done; done
NS=$("$PY" -B "$H/nstar.py" "$O/parts" 3 2)
one run --level 3 --N 2 --variant trio --prep u --horizon $((NS + 10)) --every 2 --joint-every 10 --joint-at $NS
for v in far det swap; do for p in u l; do one run --level 3 --N 2 --variant $v --prep $p --horizon 300 --every 2; done; done
one collect
