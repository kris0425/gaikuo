// 配樂檔案與選曲檢查：node test/music.mjs
import { readFileSync, readdirSync } from 'node:fs'; import { SONGS, part, fit, frames } from '../js/ui-music.js';
let bad = 0; const ok = (c, m, x = '') => { if (!c) { bad++; console.log('✗', m, x) } }, D = new URL('../sfx/', import.meta.url), have = readdirSync(D).filter(f => f.startsWith('song-')); let sum = 0;
for (const s of SONGS) { const u = new Uint8Array(readFileSync(new URL(s.f + '.mp3', D))), at = frames(u), sec = (at.length - 1) * 1152 / 44100, d = at.slice(1).map((v, i) => v - at[i]); sum += u.length; ok(sec > 100 && sec < 190, s.name + ' 長度', sec.toFixed(1)); ok(at[0] == 0 && at.at(-1) == u.length, s.name + ' 頭尾有雜物', at[0] + ' ' + (u.length - at.at(-1))); ok(Math.max(...d) - Math.min(...d) <= 1, s.name + ' 有壞掉的格子', Math.min(...d) + '～' + Math.max(...d)); ok(u.length < 2.7e6, s.name + ' 太大', u.length);
  ok(!at.slice(0, -1).some(i => ((u[i + 4] << 1 | u[i + 5] >> 7) & 511) > 0 && (u[i + 1] & 1)), s.name + ' 用到前一格的資料（分段解會缺音）'); console.log(s.f, s.name, sec.toFixed(0) + ' 秒', (u.length / 1e6).toFixed(2) + ' MB') }
ok(have.length == SONGS.length, 'sfx 裡的曲子和清單不一樣多', have.join()); console.log('合計', (sum / 1e6).toFixed(1), 'MB');
// 每個時段、天氣、城市大小都至少有兩首可換；下雨和節慶放對的歌
for (const [h, n] of [[2, '深夜'], [6, '清晨'], [12, '中午'], [17.5, '傍晚'], [21, '晚上'], [-1, '未定']]) for (const pop of [100, 9000]) { const L = SONGS.filter(s => fit(s, { hour: h, pop, rain: 0 }) > 0); ok(L.length >= 2, n + ' 可選的歌太少', L.length); ok(!L.some(s => s.rain) && !L.some(s => s.name == '圍爐'), n + ' 混進雨天或過年的歌'); pop > 200 && console.log(n, part(h), L.map(s => s.name + fit(s, { hour: h, pop, rain: 0 })).join(' ')) }
ok(Math.max(...SONGS.map(s => fit(s, { hour: 12, pop: 9, rain: .6 }))) == fit(SONGS[6], { hour: 12, pop: 9, rain: .6 }), '下雨時雨天的歌要排最前面'); for (const k of ['year', 'temple', 'lamp']) ok(SONGS.filter(s => fit(s, {}, k)).length == 1, '節慶 ' + k);
console.log(bad ? bad + ' 項要改' : '配樂檢查通過'); process.exit(bad ? 1 : 0);
