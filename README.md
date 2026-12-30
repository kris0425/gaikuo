# 街廓：原始檔與工具

`main` 分支是打包好、直接能玩的版本（<https://kris0425.github.io/gaikuo/>），從這個分支打包出來。網頁版在 <https://claude.ai/artifact/C4iuWQoD6Ry6wweGUTRbyP>（擁有者自己看得到；要給別人玩，由擁有者按分享）。

## 開始

```
bash setup.sh          # 準備 .work/：three.js 和測試用的資料夾
node test/start.js     # 試跑一支測試，看到「全部正確」就對了
```

需要 Node 20 以上、Playwright（含 Chromium）、curl；拼圖和重做字型另外要 Python 3 和 Pillow。

## 資料夾

| 位置 | 內容 |
| --- | --- |
| `index.html` `js/` `css/` `sfx/` `img/` `quest/` `demo.json` | 遊戲本身。沒有編譯步驟，改了就生效 |
| `DESIGN.md` | 設計筆記：每個系統怎麼做、為什麼這樣做。改之前先看 |
| `app/` | 主畫面版的外殼、字型、圖示和打包程式 |
| `test/` | 測試，每支檔案開頭有用法；`test/cities/` 是測試用的城市 |
| `tools/` | 拍照、拼圖、找字、比對改了哪些檔案 |

## 測試

- `bash tools/test-all.sh`：一次跑九十幾支，隨時三支同時跑，每支都要 `exit 0`。
- `node test/farm.mjs`、`node test/ferry.mjs`、`node test/hills.mjs`：農漁村、渡輪、山上的規則。`node test/walk-ui.js 390 844 touch light 存檔`：逛街。`node test/drive-ui.js 390 844 touch light 存檔`：附身路上的車。
- `node test/cars-gap.js 存檔 mid 17.5 160`：尖峰車流跑一分多鐘，車子不能疊在一起，也不能塞死。改了 `js/world-gap.js`、`js/world-traffic.js` 或車道位置就跑。
- `node test/replay.mjs`：時光回放，演完要和真的城市一模一樣。
- `node test/quest.mjs [關卡…]`：挑戰的每一關真的玩到過關，亂蓋、放著不動都不會過（約一分鐘）。改了模擬的係數就跑，過不了再重做城市：`node tools/quest-make.mjs`。`node test/quest-ui.js 390 844 touch light`：挑戰的介面。
- `node test/slice.mjs`：一天分段算和一口氣算完全一樣。`node test/hand.js`：背景幫手做的模型和自己做的一樣。
- `node test/start.js`、`node test/play.js river`：開始畫面、實際蓋一座城市。
- `node test/warm.js 390 844 touch low 1`（再跑 `2`）：第一次畫的時候不能卡。
- `node test/pics.mjs`：大建設、世紀工程的封面圖都在；`node test/fit.mjs`：輪胎、車燈、騎士的手腳、螺旋槳有沒有裝對地方。
- `node test/models-check.mjs`、`models-holes.mjs`、`models-back.mjs`、`models-float.mjs`、`models-tex.mjs`：模型有沒有破洞、浮空、貼圖錯。
- `node test/sim-hash.mjs river good 600 .37`：模擬結果要和下面一樣。只改畫面卻變了，就是改壞了。

```
540:6042:30328:10f534ed28:661527486a:888de31246
570:6675:24629:3303220e8f:ebdd59b156:64f9ff9ec6
600:7165:11317:39531ecdec:eb66493dd1:c05456a3f1
```

- 主畫面版：先 `node app/build.mjs`，再 `node test/app-offline.js a`（離線）、`b`（換新版、斷線）、`c`（iPhone）。上線後用 `node test/app-live.js home` 和 `python3 test/app-check.py` 檢查網址。

## 更新主畫面版

```
git worktree add ../gaikuo-main main     # 第一次才要
node app/build.mjs ../gaikuo-main
cd ../gaikuo-main && git add -A && git commit -m "更新" && git push
```

推上去之後網址會自動更新，玩的人下次打開就換上新版，城市不受影響。遊戲裡多了新的中文字時，先 `bash setup.sh fonts && python3 app/fonts.py`。

## 更新 claude.ai 上的網頁版

- `bash tools/changed.sh` 列出和上次發布不同的檔案，只傳這些；發布完執行 `bash tools/changed.sh done`。
- 增加或刪掉 `js/` 的檔案，先執行 `node test/preload.mjs write`。
- `app/`、`test/`、`tools/`、`js/mock.js` 不放上去。

## 規矩

- 介面的字不小於 13 px，不用表情符號，手機按鈕至少 44 px，尺寸用 `rem`，深色和淺色都要看過。
- 同一個種子加同樣的操作，結果要一樣：模擬只用 `rnd()`，畫面用 `_vr()`。舊存檔一定要讀得回來。
- 新的材質要在模組的 `warm()` 先準備好。著色器不能算出無效的數字，也不能對負數用 `pow()`，不然 iPhone 會黑一片。
- 聲音只用錄音和授權清楚的素材。地名、店名和建築都是虛構的。
