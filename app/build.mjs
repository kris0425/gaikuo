// 打包主畫面版：node app/build.mjs [輸出資料夾]
// 遊戲本體（index.html、js、css、sfx、img、quest、demo.json）原封不動，只把上網抓的 3D 程式和字型換成包在裡面的，再加上外殼。
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { listFiles, writeList } from './files.mjs';
const R = fileURLToPath(new URL('..', import.meta.url)), A = R + 'app/', OUT = path.resolve(process.argv[2] || R + 'dist') + '/', THREE = process.env.THREE || fileURLToPath(new URL('../.work/web/node_modules/three/', import.meta.url));
const die = m => { console.error('✗ ' + m); process.exit(1) }, cp = (a, b = a, from = R) => { fs.mkdirSync(path.dirname(OUT + b), { recursive: true }); fs.copyFileSync(from + a, OUT + b) }, ls = d => fs.readdirSync(d).filter(f => fs.statSync(path.join(d, f)).isFile());
if (!fs.existsSync(THREE + 'build/three.module.min.js')) die('找不到 three.js，先執行 bash setup.sh'); // 先確認東西齊了，才清空輸出資料夾
const old = fs.existsSync(OUT) ? fs.readdirSync(OUT).filter(f => f != '.git') : []; if (old.length && !old.includes('app.webmanifest')) die(OUT + ' 裡面不是打包好的遊戲，不敢清掉。換一個空的資料夾');
for (const f of old) if (f != '.git') fs.rmSync(OUT + f, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
for (const d of ['js', 'css', 'sfx', 'img', 'quest']) for (const f of ls(R + d)) if (f != 'mock.js') cp(d + '/' + f); cp('demo.json');
cp('build/three.module.min.js', 'lib/three.module.min.js', THREE); cp('LICENSE', 'lib/three-LICENSE.txt', THREE);
for (const d of ['font', 'icon']) for (const f of ls(A + d)) cp(d + '/' + f, d + '/' + f, A); for (const f of ['app.css', 'get.js', 'sw.js', 'README.md']) cp(f, f, A);

let h = fs.readFileSync(R + 'index.html', 'utf8'); const sub = (a, b, n = 1) => { const c = h.split(a).length - 1; if (c != n) die(`index.html 裡「${a.slice(0, 60)}」有 ${c} 處，要 ${n} 處`); h = h.split(a).join(b) };
const about = '在手機上從一個台灣小聚落蓋到國際都會的 3D 城市建造遊戲。加到主畫面之後，沒有網路也能玩。';
h = h.replace(/<meta name="claude:search"[^>]*>/, `<meta name="description" content="${about}">`); if (/claude:search/.test(h)) die('claude:search 還在');
sub('content="width=device-width,initial-scale=1"', 'content="width=device-width,initial-scale=1,viewport-fit=cover"');
h = h.replace(/<script type="importmap">.*?<\/script>/, '<script type="importmap">{"imports":{"three":"./lib/three.module.min.js"}}</script>'); h = h.split('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js').join('./lib/three.module.min.js');
h = h.replace(/'https:\/\/fonts\.googleapis\.com[^']*'/, "'./font/font.css'");
const splash = ls(A + 'icon').map(f => /^splash-(\d+)x(\d+)@(\d)(-dark)?\.jpg$/.exec(f)).filter(Boolean).sort((a, b) => !!a[4] - !!b[4]).map(([f, w, t, s, dark]) => `<link rel="apple-touch-startup-image" media="screen and (device-width:${w}px) and (device-height:${t}px) and (-webkit-device-pixel-ratio:${s}) and (orientation:portrait)${dark ? ' and (prefers-color-scheme:dark)' : ''}" href="./icon/${f}">`).join('\n');
sub('<link rel="stylesheet" href="./css/ui.css">', `<link rel="stylesheet" href="./css/ui.css">
<link rel="stylesheet" href="./app.css">
<link rel="manifest" href="./app.webmanifest">
<link rel="icon" type="image/png" sizes="192x192" href="./icon/icon-192.png">
<link rel="apple-touch-icon" sizes="180x180" href="./icon/icon-180.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="街廓">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="format-detection" content="telephone=no">
<meta property="og:title" content="街廓"><meta property="og:description" content="${about}"><meta property="og:image" content="./icon/icon-512.png">
${splash}
<script src="./app.js"></script>`);
const left = [...h.matchAll(/https?:\/\/[^"' )]+/g)].map(m => m[0]).filter(u => !/w3\.org/.test(u)); if (left.length) die('還有要上網的東西：' + left.join(' ')); fs.writeFileSync(OUT + 'index.html', h);
for (const f of ls(OUT + 'js')) { const t = fs.readFileSync(OUT + 'js/' + f, 'utf8'), m = t.match(/https?:\/\/(?!www\.w3\.org)[^"'` )]+/); if (m) die(f + ' 會連到 ' + m[0]) }

fs.writeFileSync(OUT + 'app.webmanifest', JSON.stringify({ id: './', name: '街廓', short_name: '街廓', description: about, lang: 'zh-Hant-TW', start_url: './', scope: './', display: 'standalone', orientation: 'any', background_color: '#bcd9ea', theme_color: '#0b4a9c', categories: ['games'],
  icons: [{ src: './icon/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: './icon/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: './icon/icon-mask.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }, null, 1));
fs.writeFileSync(OUT + '.nojekyll', '');

// 離線清單；app.js 要寫上總大小，所以最後才放
cp('files.mjs', 'tools/files.mjs', A); const app = fs.readFileSync(A + 'app.js', 'utf8'), size = listFiles(OUT).reduce((a, p) => a + fs.statSync(OUT + p).size, 0) + app.length; if (!app.includes('window.cityApp.size || 26')) die('app.js 找不到大小的位置'); fs.writeFileSync(OUT + 'app.js', app.replace('window.cityApp.size || 26', String(Math.round(size / 1048576))));
const r = writeList(OUT); console.log(`✓ ${OUT}　離線要下載 ${r.n} 個檔、${Math.round(r.size / 1048576)} MB，版本 ${r.ver}`);
