#!/bin/bash
# 壓成 MP3：不用位元儲備（每一格都能單獨解開，遊戲才能分段解），也不寫開頭的資訊格
S=$(cd "$(dirname "$0")/../../" && pwd)/.work; mkdir -p $S/mus/mp3
for i in "$@"; do ffmpeg -v error -y -i $S/mus/out/n$i.wav -map_metadata -1 -ac 2 -ar 44100 -c:a libmp3lame -b:a ${KB:-128}k -compression_level 0 -reservoir 0 -write_xing 0 -id3v2_version 0 $S/mus/mp3/song-$i.mp3; done; ls -la $S/mus/mp3
