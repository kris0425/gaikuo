// 環境音：城市底噪、浪、蟬、蟲、蛙、鳥、風、雨、雷、煙火，還有各個地點的聲音（算法在 ui-spots.js），全部是真的錄音（sfx/，來源見 sfx/README.txt）。
// 用到才下載，一陣子沒用就從記憶體放掉。
// 每一段同時放兩份：一左一右、起點錯開半圈、快慢差一點點，聽起來寬，也不會聽出在繞圈。
const M = .12, LEN = { rain: 14, pour: 9.1, wind: 17, howl: 15.5, city: 9.1, sea: 21, cicada: 8.1, night: 20.5, frog: 22.6, bird: 25.7, fair: 13.5, zoo: 17.6, crowd: 16.1, gull: 20, kids: 20.8, market: 23.9, works: 15.3, site: 19.6, fount: 11.8 }; // 循環長度（秒）；檔案頭尾各多留 M 秒，避開壓縮造成的空白
import { LOOPS } from './ui-spots.js';
const SPOT = new Set(LOOPS), KEEP = 40; // 地點的循環；沒用到的聲音在記憶體裡多留幾秒
const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x) };

export function createAmb(ac, out) {
  const beds = {}, clips = {}, used = {}, now = () => ac.currentTime, O = window.OfflineAudioContext || window.webkitOfflineAudioContext, pan = v => { if (!ac.createStereoPanner) return ac.createGain(); const p = ac.createStereoPanner(); p.pan.value = v; return p };
  // 解成 24 kHz 單聲道：一段約 1 MB 記憶體，手機也放得下
  const clip = n => { used[n] = now(); return clips[n] ||= !O || !window.fetch ? Promise.resolve(null) : fetch(`./sfx/${n}.mp3`).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer() }).then(raw => new Promise((y, x) => new O(1, 1, 24000).decodeAudioData(raw, y, x)?.catch?.(x))).catch(e => { console.debug('環境音沒載到', n, e); return null }) };
  const side = v => Math.max(-1, Math.min(1, v));
  function start(k, b) {
    b.on = true; clip('env-' + k).then(buf => { if (!buf || !b.on) return; const at = Math.random() * LEN[k];
      b.pans = []; b.src = (b.f ? [-.3, .3] : [-.55, .55]).map((p, i) => { const s = ac.createBufferSource(), e = pan(side(b.p + p)); b.pans.push([e, p]); s.buffer = buf; s.loop = true; s.loopStart = M; s.loopEnd = Math.min(buf.duration, M + LEN[k]); s.playbackRate.value = i ? .983 : 1; s.connect(e).connect(b.g); s.start(0, M + (at + i * LEN[k] * .47) % LEN[k]); return s }) }) }
  function stop(b) { b.on = false; for (const s of b.src) { try { s.stop() } catch { } s.disconnect() } b.src = []; b.pans = [] }
  // 地點的聲音多一個濾波器：遠了就悶
  function make(k) { const g = ac.createGain(), b = { g, v: 0, p: 0, on: false, src: [], pans: [], idle: 0 }; g.gain.value = 0; if (SPOT.has(k)) { const f = b.f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 6000; f.Q.value = .4; g.connect(f).connect(out) } else g.connect(out); return b }
  function set(k, v, tau = .9) {
    const b = beds[k] ||= make(k); if (v < .003) v = 0; if (v) used['env-' + k] = now();
    if (v && !b.on) start(k, b); if (v !== b.v) { b.v = v; b.g.gain.setTargetAtTime(v, now(), tau) } if (v || !b.on) b.idle = 0; else if (!b.idle) b.idle = now(); else if (now() - b.idle > 8) stop(b) }
  // 單次的聲音：雷、煙火。lp 是遠近造成的悶
  function shot(n, g, delay = 0, p = 0, lp = 0, rate = 1) { return clip(n).then(buf => { if (!buf || ac.state != 'running') return; const s = ac.createBufferSource(), a = ac.createGain(), e = pan(p); s.buffer = buf; s.playbackRate.value = rate; a.gain.value = g; let o = s; if (lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o = s.connect(f) } o.connect(a).connect(e).connect(out); s.start(now() + delay) }) }
  // 很久沒用的聲音放掉（之後要用，瀏覽器自己有存檔，不必重新下載）
  function tidy() { const t = now(); for (const n in clips) if (t - used[n] > KEEP && !beds[n.slice(4)]?.on) { delete clips[n]; delete used[n] } }
  let lastT = 0, lastP = -9, busy = 0; // busy：旁邊的地方多熱鬧，車聲就讓一讓
  return {
    get beds() { return beds }, clip,
    // e：near 鏡頭多近、tree/water/car/bld 附近的比例（paddy 水田和魚塭、grove 果園茶園菜園）、night、hour、month、speed、river、wx 天氣
    mix(e) {
      const w = e.wx || {}, r = w.rain || 0, gust = Math.max(0, (w.gust || .1) - .1), dry = 1 - Math.min(1, r * 1.6), near = e.near, warm = e.month >= 3 && e.month <= 9, paddy = e.paddy || 0, grove = e.grove || 0;
      set('city', Math.min(.55, e.car * 3.6 + e.bld * .34) * (.35 + near * .65) * (e.speed ? 1 : .4) * (e.hour < 5 || e.hour > 22.5 ? .6 : 1) * (1 - r * .35) * (1 - .4 * busy));
      set('sea', Math.min(e.river ? .16 : .55, e.water * (e.river ? .4 : 1.3)) * (.25 + near * .75) * (1 + gust));
      set('cicada', !e.night && e.month >= 4 && e.month <= 8 && e.hour > 7 && e.hour < 17.8 ? Math.min(.085, (e.tree + grove * .8) * .15) * near * dry : 0);
      set('bird', e.night ? 0 : Math.min(.26, (e.tree + grove * .7 + paddy * .35) * .5) * near * (e.hour < 9 ? 1.25 : .7) * dry * (1 - Math.min(1, gust)));
      set('night', e.night ? Math.min(.15, .03 + e.tree * .22) * near * (warm ? 1 : .4) * (1 - r * .85) : 0);
      set('frog', e.night && warm ? Math.min(.09 + paddy * .06, e.water * .22 + e.tree * .03 + paddy * .32) * near * (.55 + .45 * (w.wet || 0)) * (1 - r * .6) : 0);
      set('wind', .045 + (1 - near) * .15 + gust ** 1.3 * .42); set('howl', ss(.45, .9, gust) * .30);
      const o = .62 + .38 * near; set('rain', Math.min(1, r * 1.7) * .46 * (1 - .55 * ss(.6, 1, r)) * o, 1.4); set('pour', ss(.55, .95, r) * .60 * o, 1.4);
      if (w.kind == 'storm' || w.kind == 'typhoon') for (let i = 1; i < 5; i++) clip('thunder-' + i); tidy() },
    // r：ui-spots.js 算出來的 { beds, shots, soon }
    spots(r) { busy = 0; for (const k in r.beds) busy = Math.max(busy, Math.min(1, r.beds[k].v / .4)); for (const k of LOOPS) { const q = r.beds[k]; if (!q) { if (beds[k]) set(k, 0, .8); continue } const b = beds[k] ||= make(k), t = now(); b.p = q.p; b.f.frequency.setTargetAtTime(Math.min(q.f, ac.sampleRate * .45), t, .5); for (const [e, w] of b.pans) e.pan?.setTargetAtTime(side(q.p + w), t, .4); set(k, q.v, .7) }
      for (const n of r.soon) clip(n); for (const [n, g, p, f, rate] of r.shots) shot(n, g, 0, p, f, rate) },
    shot, clips,
    quiet() { for (const k in beds) set(k, 0, .3) },
    // 雷聲：近的又亮又急，遠的悶而長
    thunder(delay, power) { const n = power > .72 ? 1 + (Math.random() * 2 | 0) : 3 + (Math.random() * 2 | 0); if (now() - lastT < 1.5) return; lastT = now(); shot('thunder-' + n, .22 + .62 * power, delay, Math.random() * .9 - .45, power > .72 ? 0 : 900 + power * 3500, .94 + Math.random() * .1) },
    // 煙火：升空的哨音、爆開、劈啪。d 0 近～1 遠
    boom(d = .3, p = 0, kind = 0) { const g = .62 * (1 - d * .7); const n = 'burst-' + (1 + (Math.random() * 4 | 0)); if (kind == 1) return shot('whistle', g * .16, 0, p, 0, .85 + Math.random() * .5); if (kind > 2 && kind < 5) { if (now() - lastP < .06) return; lastP = now() } /* 3 小花、4 只有劈啪、5 發射筒的悶響 */ if (kind == 3) return shot(n, g * .38, d * .9, p, 3200 + (1 - d) * 9000, 1.25 + Math.random() * .4); if (kind == 4) return shot('crackle', g * .28, d * .9, p, 0, .85 + Math.random() * .35); if (kind == 5) return shot(n, g * .30, 0, p, 620, .55 + Math.random() * .1); shot(n, g, d * .9, p, 2600 + (1 - d) * 9000, .82 + Math.random() * .35); if (kind == 2) shot('crackle', g * .30, d * .9 + .25, p, 0, .9 + Math.random() * .3) } } }
