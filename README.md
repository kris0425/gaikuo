# 街廓

在手機上從一個台灣小聚落，蓋到國際都會的 3D 城市建造遊戲。

## 放到 iPhone 主畫面

1. 用 Safari 打開這個專案的網址。
2. 按「分享」，往下找「加入主畫面」，再按「加入」。
3. 從主畫面的「街廓」打開。第一次要有網路，等開始畫面顯示「已下載到這台裝置」，之後沒有網路也能玩。

Android 和電腦用 Chrome 打開後，按開始畫面上的「安裝成 App」。

## 城市存在哪裡

城市只存在自己的裝置裡，不會上傳。要換手機或換版本，在「存檔與讀檔」按匯出，再到另一邊按「從檔案讀入」。

## 改檔案

改了任何檔案之後執行 `node tools/files.mjs`，更新離線清單，手機才會知道有新版。玩的人下次打開就會換上。

## 原始檔

這個分支是打包好、直接能玩的版本。原始檔、打包工具、測試和設計筆記在 [`source`](../../tree/source) 分支。

## 用到的東西

- 3D：three.js（MIT，`lib/three-LICENSE.txt`）
- 字型：粉圓 Huninn、Noto Sans TC（SIL Open Font License 1.1，授權在 `font/`）
- 車輛模型：OpenX Assets、3dcity-assets、Asia 3D Assets、Gazebo Models、Sketchfab 上 Ddiaz Design／ItsDiyor／Alex Murias 的車（CC BY 等，作者與授權在 `img/VEHICLES.txt`；Ddiaz Design 的兩台是 CC BY-NC-SA，不能商用）
- 聲音與音樂：清單和授權在 `sfx/README.txt`

地名、店名和建築都是虛構的。
