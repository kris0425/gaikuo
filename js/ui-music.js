// 配樂：原創曲，用真樂器的錄音演奏好存成 MP3（sfx/song-*.mp3，樂器來源見 sfx/README.txt）。
// 整個檔案先抓下來（約 2 MB），再照 MP3 的格子切成每段約十秒解碼，邊播邊解，段與段之間疊一小截淡接。
// 不用 <audio>：手機切到靜音鍵時一樣安靜，也不會打斷玩家自己正在聽的歌。

// on 是各時段的比重；big 大城市比較常放；rain 下雨時的比重；fest 節慶專用
export const SONGS = [
  { f: 'song-1', name: '騎樓早晨', on: { dawn: 3, day: 3 } },
  { f: 'song-2', name: '海線慢車', on: { dawn: 2, day: 2, eve: 3 } },
  { f: 'song-3', name: '菜市場', on: { dawn: 2, day: 3, eve: 1 } },
  { f: 'song-4', name: '直達高樓', on: { day: 2, eve: 2, night: 2 }, big: 1 },
  { f: 'song-5', name: '夜市收攤', on: { eve: 3, night: 3 } },
  { f: 'song-6', name: '港邊路燈', on: { eve: 1, night: 3 } },
  { f: 'song-7', name: '雨落騎樓', on: {}, rain: 6 },
  { f: 'song-8', name: '圍爐', on: {}, fest: ['year', 'temple'] },
  { f: 'song-9', name: '天燈', on: { night: 1 }, fest: ['lamp'] }];
export const part = h => h < 0 ? 'day' : h < 5 ? 'night' : h < 8.2 ? 'dawn' : h < 16.4 ? 'day' : h < 19 ? 'eve' : 'night';
// 這首歌現在有多適合（0 是不放）
export const fit = (s, m, fest = '') => { if (fest) return s.fest?.includes(fest) ? 9 : 0; const wet = m.rain > .25; if (wet && s.rain) return s.rain; return (s.on[part(m.hour ?? -1)] || 0) * (s.big ? m.pop > 4500 ? 1.5 : .4 : 1) * (wet && s.f == 'song-3' ? .3 : 1) };

/* ---- MP3 的格子：一格 1152 個取樣 ---- */
const RATE = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], FT = 1152 / 44100, STEP = 400, PRE = 4, POST = 5, LAP = .04, AHEAD = 7;
export function frames(u) {
  const at = []; let i = 0; if (u[0] == 73 && u[1] == 68 && u[2] == 51) i = 10 + ((u[6] & 127) << 21 | (u[7] & 127) << 14 | (u[8] & 127) << 7 | u[9] & 127);
  while (i + 4 <= u.length) { const r = RATE[u[i + 2] >> 4]; if (u[i] == 255 && (u[i + 1] & 254) == 250 && r && !(u[i + 2] >> 2 & 3)) { at.push(i); i += (144000 * r / 44100 | 0) + (u[i + 2] >> 1 & 1) } else i++ } at.push(Math.min(i, u.length)); return at }

const loud = v => v ** 1.5 * 1.87; // 60% 時大約和環境音、音效平衡
export function createMusic(ac, out, mem = {}) {
  const bus = ac.createGain(), duckG = ac.createGain(); let heard = (mem.heard || []).filter(n => SONGS.some(s => s.name == n)), cur = null, want = null, busy = 0, next = 0, fails = 0, first = true, fest = null, last = heard.at(-1) || ''; bus.gain.value = 0; bus.connect(duckG).connect(out);
  const decode = b => new Promise((y, x) => ac.decodeAudioData(b, y, x)?.catch?.(x));
  function choose(m) {
    if (fest && ac.currentTime > fest.to) fest = null; let L = SONGS.map(s => [s, fit(s, m, fest?.k)]).filter(q => q[1] > 0); if (first && !heard.length && !fest && L.some(q => q[0] == SONGS[0])) return SONGS[0]; // 第一次玩，白天先聽主題曲
    if (L.length > 1) L = L.filter(q => q[0].name != last); if (!L.length) return SONGS[0]; const age = s => heard.indexOf(s.name), old = Math.min(...L.map(q => age(q[0]))), pick = L.filter(q => age(q[0]) <= old + (L.length > 3 ? 1 : 0)); let r = Math.random() * pick.reduce((a, q) => a + q[1], 0); for (const q of pick) if ((r -= q[1]) <= 0) return q[0]; return pick[0][0] } // 先放沒聽過的，再放最久沒聽的
  async function start(s) { // 抓檔案、解第一段、開始播
    const id = ++busy; want = s; try {
      const r = await fetch(`./sfx/${s.f}.mp3`); if (!r.ok) throw Error(r.status); const u = new Uint8Array(await r.arrayBuffer()), at = frames(u); if (at.length < 20) throw Error('不是 MP3'); if (id != busy) return; const g = ac.createGain(), c = { s, u, at, n: Math.ceil((at.length - 1) / STEP), k: 0, g, src: new Set, t0: 0, len: (at.length - 1) * FT }; g.connect(bus);
      await feed(c); if (id != busy) { drop(c, 0); return } cur = c; last = s.name; first = false; fails = 0; heard = heard.filter(n => n != s.name).concat(s.name); mem.save?.(heard) }
    catch (e) { if (id == busy) { fails++; next = ac.currentTime + Math.min(300, 8 * 2 ** fails); console.debug('配樂沒載到', s.f, e) } } finally { if (id == busy) { busy = 0; want = null } } }
  // 解下一段並排進時間表。前後多解幾格，讓解碼器先暖身，也留一小截和鄰段淡接
  async function feed(c) {
    const k = c.k, a = Math.max(0, k * STEP - PRE), b = Math.min(c.at.length - 1, (k + 1) * STEP + POST); c.dec = 1; const buf = await decode(c.u.slice(c.at[a], c.at[b]).buffer); c.dec = 0; if (c.dead) return; if (!c.t0) c.t0 = ac.currentTime + .12;
    const tail = k == c.n - 1, h = LAP / 2, at0 = k * STEP * FT - (k ? h : 0), at1 = tail ? c.len : (k + 1) * STEP * FT + h, late = Math.max(0, ac.currentTime + .02 - c.t0 - at0), when = c.t0 + at0 + late, off = at0 - a * FT + late, dur = at1 - at0 - late; c.k++; if (dur < .1) return;
    const q = ac.createBufferSource(), g = ac.createGain(), v = g.gain, end = when + dur; q.buffer = buf; if (k || late) { v.value = 0; /* 沒先歸零的話，開頭那一個取樣點會漏出「喀」一聲 */ v.setValueAtTime(0, when); v.linearRampToValueAtTime(1, when + LAP) } if (!tail) { v.setValueAtTime(1, end - LAP); v.linearRampToValueAtTime(0, end) } q.connect(g).connect(c.g); q.start(when, off, dur + .01); c.src.add(q); q.onended = () => { q.disconnect(); g.disconnect(); c.src.delete(q) } }
  function drop(c, fade) { c.dead = 1; const t = ac.currentTime; c.g.gain.setTargetAtTime(0, t, Math.max(.01, fade / 3)); for (const q of c.src) try { q.stop(t + fade * 1.6 + .05) } catch { } setTimeout(() => c.g.disconnect(), fade * 1600 + 900) }
  function stop(fade = .5) { busy = 0; want = null; if (!cur) return; drop(cur, fade); cur = null; next = ac.currentTime + fade }
  return {
    // 每 0.2 秒叫一次：挑歌、補下一段、播完休息一下
    tick(mood) { const now = ac.currentTime; if (!cur) { if (busy || now < next) return; start(choose(mood)); return } if (now > cur.t0 + cur.len + .3) { drop(cur, 0); cur = null; next = now + 12 + Math.random() * 16; return } if (cur.k < cur.n && !cur.dec && cur.t0 + cur.k * STEP * FT < now + AHEAD) { const c = cur; feed(c).catch(e => { c.dec = 0; c.k++; console.debug('配樂跳過一段', e) }) } },
    level(v) { bus.gain.setTargetAtTime(loud(v), ac.currentTime, .15) }, duck(sec, to = .15) { const g = duckG.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, .12); g.setTargetAtTime(1, t + sec, .9) },
    cue(k, sec = 110) { fest = { k, to: ac.currentTime + sec }; if (cur?.s.fest?.includes(k)) return; stop(2.4); next = ac.currentTime + 1.6; first = false }, // 節慶開始：淡出現在的，換節慶的
    skip() { stop(); next = ac.currentTime + .3; first = false; fails = 0 }, stop, get name() { return cur?.s.name || '' }, get playing() { return !!cur }, get waiting() { return !cur && !!want }, get now() { return cur } } }
