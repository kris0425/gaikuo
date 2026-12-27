#!/bin/bash
# 準備測試和小工具要用的東西，都放在 .work/（不進版本控制）。用法：bash setup.sh，要重做字型時 bash setup.sh fonts
set -e; cd "$(dirname "$0")"; W=$PWD/.work
mkdir -p $W/{web,tl,app,live,mg,zoo,ui-fonts,uishots,uiflow,light,ws,shots/t2,shots/ln}; ln -sfn ../test/cities $W/cities
[ -f $W/web/node_modules/three/build/three.module.js ] || npm install --silent --no-audit --no-fund --prefix $W/web three@0.170.0
(cd test && node -e "require('playwright')") 2>/dev/null || echo '還缺 Playwright：npm install -g playwright，再 npx playwright install chromium'
if [ "$1" = fonts ]; then mkdir -p $W/app/fontsrc; G=https://raw.githubusercontent.com/google/fonts/main/ofl; [ -f $W/app/fontsrc/huninn.ttf ] || curl -sfL -o $W/app/fontsrc/huninn.ttf $G/huninn/Huninn-Regular.ttf; [ -f $W/app/fontsrc/noto.ttf ] || curl -sfL -o $W/app/fontsrc/noto.ttf "$G/notosanstc/NotoSansTC%5Bwght%5D.ttf"; [ -d $W/app/py ] || pip install -q --target $W/app/py fonttools brotli; echo '可以執行 python3 app/fonts.py 了'; fi
echo '準備好了'
