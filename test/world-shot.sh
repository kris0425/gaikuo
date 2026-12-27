#!/bin/sh
# 用法：test/world-shot.sh '<query>' '<v 的 JSON 陣列>' [寬 高]
node "$(dirname "$0")/shot.js" "{\"page\":\"test/world.html\",\"q\":\"hold=1&$1\",\"w\":${3:-1100},\"h\":${4:-680},\"out\":\"$PWD/.work/ws\",\"v\":$2}"
