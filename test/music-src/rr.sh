#!/bin/bash
# 平行算幾首：rr.sh s2 s4 …
S=$(cd "$(dirname "$0")/../../" && pwd)/.work; cd $S/mus/src; export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1; P=$S/film/hf/v/bin/python
printf '%s\n' "$@" | xargs -P 4 -I{} sh -c "timeout 280 $P {}.py > $S/tl/{}.txt 2>&1; echo exit \$? >> $S/tl/{}.txt"
for i in "$@"; do echo "--- $i"; tail -c 700 $S/tl/$i.txt; done
W=""; for i in "$@"; do W="$W ../out/n${i#s}.wav"; done; OMP_NUM_THREADS=4 $P ear.py $W 2>/dev/null
