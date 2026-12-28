#!/bin/bash
# 替挑戰的卡片拍實景照：bash tools/quest-pic.sh [關卡…]，成品是 img/quest-關卡.jpg（1040×456）
cd "$(dirname "$0")/.."; mkdir -p .work/ln
P() { case $1 in # x z 距離 方向 俯角 時刻 天氣
  first) echo 66 62 330 0.5 0.42 7.2 clear;; farm) echo 71 58 210 0.95 0.38 8 clear;; debt) echo 65 55 300 -0.6 0.5 16.6 clear;; water) echo 48 53 215 2.5 0.42 10 cloud;; storm) echo 84 58 260 0.9 0.34 14 typhoon;;
  jam) echo 80 64 185 0.55 0.62 8.6 clear;; isle) echo 80 56 330 -0.9 0.4 9 clear;; tech) echo 62 49 230 0.8 0.42 15.5 clear;; race) echo 64 63 300 -0.7 0.46 17.4 clear;; esac; }
for k in ${@:-first farm debt water storm jam isle tech race}; do read x z d y p h s <<< $(P $k); L=$([ -f quest/$k.json ] && echo "\"load\":\"quest/$k.json\"," || echo '"map":"river","no":3,')
  timeout 170 node tools/pic.js "{$L\"bare\":1,\"tag\":\"$k\",\"w\":1040,\"h\":456,\"q\":\"${Q:-mid}\",\"lux\":1,\"js\":\"city.world.W.clean=true;city.world.setSky('$s');for(const b of city.sim.buildings.values())b.progress=1;for(let i=0;i<${RUN:-6};i++){city.sim.step()}city.world.setTime($h);city.api.speed=1\",\"v\":[{\"n\":\"card\",\"x\":$x,\"z\":$z,\"d\":$d,\"y\":$y,\"p\":$p,\"f\":${F:-40}}]}" 2>&1 | command grep -E '^(errs|STOP|log|ERR)' | cut -c1-200
  python3 -c "from PIL import Image; Image.open('.work/ln/$k-card.png').convert('RGB').save('img/quest-$k.jpg',quality=80,optimize=True,progressive=True)"; done
