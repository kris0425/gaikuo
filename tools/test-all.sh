#!/bin/bash
# 一串回歸測試，最多三個重的同時跑
cd "$(dirname "$0")/.."; S=$PWD/.work
R() { n=$1; shift; ( st=$(date +%s); timeout 420 "$@" > $S/tl/$n.txt 2>&1; echo "exit $? $(( $(date +%s) - st ))s" >> $S/tl/$n.txt ) & }
R b1 node test/ui-audio.js; R b2 node test/live.js; R b3 node test/photo.js 390 844 touch $S/cities/deltaR.json 1; wait
R b4 node test/photo.js 1280 800 desk $S/cities/deltaD.json 2; R b5 node test/ui-pc-test.js cam; R b6 node test/ui-pc-test.js app; wait
R b7 node test/ui-lines.js desk; R b8 node test/nan-wide.js 8 low+phone; R b9 node test/play.js river; wait
R c1 node test/civic.mjs all; R c2 node test/over.mjs; R c3 node test/lines.mjs all; R c4 node test/models-check.mjs; wait
R c0 node test/pics.mjs; R ca node test/fit.mjs; wait
R c5 node test/map.mjs; R c6 node test/transit.mjs; R c7 node test/fires.mjs; R c8 node test/sky.mjs; wait; R c9 node test/season.mjs; R h1 node test/season-look.js 390 844 touch light $S/cities/bay.json low; R h2 node test/season-look.js 1280 800 desk dark $S/cities/delta.json mid; wait
R e1 node test/fire-ui.js 390 844 touch light $S/cities/bay.json; R e2 node test/fire-ui.js 1280 800 desk dark $S/cities/bay.json; R e3 env PART=fest node test/fire-ui.js 900 600 desk light $S/cities/bay.json; wait
R f1 node test/elev-ui.js 390 844 touch light $S/cities/bay.json; R f2 node test/elev-ui.js 1280 800 desk dark $S/cities/bay.json; R f3 node test/elev.mjs; R f4 node test/elev-flow.js; wait
R f5 node test/elev-exit.js 390 844 touch light; R f6 node test/elev-exit.js 844 390 touch dark; R f7 node test/elev-exit.js 1280 800 desk light; wait
R g1 node test/season-ui.js 390 844 touch light $S/cities/delta.json; R g2 node test/season-ui.js 1280 800 desk dark $S/cities/bay.json; wait
R i1 node test/rail-ui.js 390 844 touch light $S/cities/delta.json; R i2 node test/rail-ui.js 1280 800 desk dark $S/cities/delta.json; R i3 node test/rail.mjs; wait
R i4 node test/rail-ui.js 844 390 touch dark $S/cities/delta.json; R i5 node test/rail-run.js 20 high; R i6 node test/spots.mjs $S/cities/bay.json; wait
R j1 node test/farm-ui.js 390 844 touch light $S/cities/delta.json; R j2 node test/farm-ui.js 1280 800 desk dark $S/cities/delta.json; R j3 node test/farm.mjs; wait
R j4 node test/farm-ui.js 844 390 touch dark $S/cities/delta.json; wait
R w1 node test/walk-ui.js 390 844 touch light $S/cities/delta.json; R w2 node test/walk-ui.js 1280 800 desk dark $S/cities/bay.json; wait
R w3 node test/walk-ui.js 844 390 touch dark $S/cities/bayCM.json; wait
R k1 node test/ferry.mjs; R k5 node test/slice.mjs; R k6 node test/farm-life.mjs; wait
R k2 node test/ferry-ui.js 390 844 touch dark $S/cities/delta.json; R k3 node test/ferry-ui.js 1280 800 desk light $S/cities/isle.json; R k4 node test/ferry-run.js 20 high; wait
R m1 node test/hills.mjs; R m2 node test/hills-ui.js 390 844 touch light $S/cities/bay.json; R m3 node test/hills-ui.js 1280 800 desk dark $S/cities/bay.json; wait
R m4 node test/hillfun-ui.js 390 844 touch light; R m5 node test/hillfun-ui.js 1280 800 desk dark; wait
R k7 node test/hand.js; R r1 node test/replay.mjs; wait
R p1 node test/parade.mjs; wait
R p2 env PART=1 node test/parade-ui.js 390 844 touch light $S/cities/bay.json; R p3 env PART=2 node test/parade-ui.js 1280 800 desk dark $S/cities/delta.json; wait
R o1 node test/ride-ui.js 390 844 touch light $S/cities/deltaY.json; R o2 node test/ride-ui.js 1280 800 desk dark $S/cities/deltaR.json; wait
R dr1 node test/drive-ui.js 390 844 touch light $S/cities/bay.json; R dr2 node test/drive-ui.js 1280 800 desk dark $S/cities/deltaR.json; wait
R r2 env PART=1 node test/replay-ui.js 390 844 touch light $S/cities/bay.json; R r3 env PART=2 node test/replay-ui.js 1280 800 desk dark $S/cities/delta.json; wait
R q1 node test/quest.mjs; R q2 node test/quest-ui.js 390 844 touch light; wait
R q3 node test/quest-ui.js 844 390 touch dark; R q4 node test/quest-ui.js 1280 800 desk light; wait
R s1 node test/saves.mjs; R s2 node test/sync-ui.js; wait
R u1 node test/cars-gap.js $S/cities/deltaD.json low; R u2 node test/cars-gap.js $S/cities/deltaY.json mid 8 300; R u3 node test/cars-gap.js $S/cities/valley.json high 18 90; wait
R d1 node test/lux-test.js ui; R d2 node test/office.js; R d3 node test/cars-live.js fire 9 $S/tl/fire.wav 0 130; wait
for f in b1 b2 b3 b4 b5 b6 b7 b8 b9 c1 c2 c3 c4 c0 ca c5 c6 c7 c8 c9 h1 h2 d1 d2 d3 e1 e2 e3 f1 f2 f3 f4 f5 f6 f7 g1 g2 i1 i2 i3 i4 i5 i6 j1 j2 j3 j4 w1 w2 w3 k1 k2 k3 k4 k5 k6 k7 m1 m2 m3 m4 m5 r1 r2 r3 o1 o2 p1 p2 p3 q1 q2 q3 q4 u1 u2 u3; do echo "$f $(tail -1 $S/tl/$f.txt) ｜ $(tail -2 $S/tl/$f.txt | head -1 | cut -c1-140)"; done
