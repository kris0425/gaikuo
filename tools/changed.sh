#!/bin/bash
# 和上次發布的網頁版比，列出改過、新增、少掉的檔案。發布完執行 bash tools/changed.sh done 記下來
cd "$(dirname "$0")/.."; L=tools/published.sha; now() { find index.html demo.json css js sfx img quest -type f ! -name mock.js | sort | xargs sha256sum; }
if [ "$1" = done ]; then now > $L; echo "記好了：$(wc -l < $L) 個檔"; exit; fi
diff <(sort -k2 $L) <(now | sort -k2) | awk '/^[<>]/{f[$3]=f[$3] $1} END{for(k in f) print (length(f[k])==2 ? "改 " : f[k]==">" ? "新 " : "少 ") k}' | sort
