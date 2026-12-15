#!/bin/sh
# All Level 1 runs. Usage: sh run_level1.sh ARCHIVE OUT PROCESSES "CUTOFFS"
set -e
A="$1"; O="$2"; P="${3:-4}"; NS="${4:-2 3 4 5}"; PY="${PY:-python3}"; H="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$O"
PAIRS="0,2 0,3 0,4 0,5 1,2 1,3 1,4 1,5 2,4 2,5 3,4 3,5 4,5"
"$PY" -B "$H/light_record.py" "$A" "$O" groups --level 1
{
for N in $NS; do
  for g in 0 1 2 3 4 5; do echo "alone --level 1 --N $N --ref archive --group $g"; done
  for p in $PAIRS; do i=${p%,*}; j=${p#*,}
    echo "both --level 1 --N $N --ref archive --pair $i $j"; echo "both --level 1 --N $N --ref far --pair $i $j"
    echo "alone --level 1 --N $N --ref far --group $i --held $j"; echo "alone --level 1 --N $N --ref far --group $j --held $i"
  done
done
for N in 2 3; do for p in u l; do echo "trio --level 1 --N $N --prep $p"; done; done
for N in 3 4; do echo "wave --level 1 --N $N"; echo "wave --level 1 --N $N --off"; done
} | xargs -P "$P" -L 1 "$PY" -B "$H/light_record.py" "$A" "$O"
