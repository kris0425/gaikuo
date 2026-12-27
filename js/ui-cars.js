// 特種車的聲音：波形先算好，再掛到畫面上那台車。音量看遠近、左右看方位、音高隨車速變（都卜勒）
// 警笛依台灣公告的警報訊號：消防車 700↔1500 Hz（升 1.5 秒、降 3.5 秒）；救護車 700／950 Hz（0.4、0.6 秒交替）；警車 700↔1500 Hz（升 0.23、降 0.1 秒）
export const SR = 24000; const TAU = Math.PI * 2;
// 二階濾波；loop 時先跑一段尾巴，接頭才不會有喀聲
function filt(x, type, f, q, db = 0, loop = true) {
  const w = TAU * f / SR, c = Math.cos(w), al = Math.sin(w) / 2 / q, A = 10 ** (db / 40); let b0, b1, b2, a0, a1, a2;
  if (type == 'hp') { b0 = b2 = (1 + c) / 2; b1 = -1 - c; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al } else if (type == 'lp') { b0 = b2 = (1 - c) / 2; b1 = 1 - c; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al } else { b0 = 1 + al * A; b1 = a1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0; const n = x.length; let p = 0, r = 0, s = 0, t = 0; for (let i = loop ? -Math.min(n, 3000) : 0; i < n; i++) { const v = x[i < 0 ? n + i : i], y = b0 * v + b1 * p + b2 * r - a1 * s - a2 * t; r = p; p = v; t = s; s = y; if (i >= 0) x[i] = y } return x }
const horn = (x, lo, pk, db, hi, loop) => { filt(x, 'hp', lo, .7, 0, loop); filt(x, 'pk', pk, .9, db, loop); return filt(x, 'lp', hi, .7, 0, loop) }; // 號角喇叭：低音出不來、中高音最亮
function* street(x, taps) { const n = x.length, y = x.slice(); for (const [t, g] of taps) { let s = 0, j = (n * 9 - (t * SR | 0)) % n; for (let i = 0; i < n; i++) { s += (x[j] - s) * .42; y[i] += s * g; if (++j == n) j = 0; if (!(i & 65535)) yield } } return y } // 街道回音
function level(x, rms) { let e = 0; for (const v of x) e += v * v; const g = rms / Math.sqrt(e / x.length || 1); for (let i = 0; i < x.length; i++) x[i] = Math.max(-.98, Math.min(.98, x[i] * g)); return x }

function* siren(sec, freq, rep = 1) {
  const n = Math.round(sec * SR), ph = new Float64Array(n + 1), H = [1, .3, .42, .14, .24, .08, .13]; for (let i = 0; i < n; i++) ph[i + 1] = ph[i] + freq(i / SR) / SR; const k = Math.round(ph[n]) / ph[n]; let x = new Float32Array(n * rep);
  for (let i = 0; i < n; i++) { const f = freq(i / SR), a = TAU * ((ph[i] * k) % 1); let s = 0; for (let h = 0; h < 7; h++) { const w = (6800 - f * (h + 1)) / 1500; if (w <= 0) break; s += Math.sin(a * (h + 1)) * H[h] * Math.min(1, w) } for (let r = 0; r < rep; r++) x[i + r * n] = Math.tanh(s * 1.5); if (!(i % 5000)) yield }
  return level(yield* street(horn(x, 520, 1650, 5, 4300), [[.043, .26], [.101, .17], [.173, .1]]), .22) }
const LO = 700, sweep = u => LO * (1500 / LO) ** u, step = (a, b, t) => { t = Math.max(0, Math.min(1, t)); return a + (b - a) * t * t * (3 - 2 * t) };
// 柴油引擎：怠速的點火脈衝，加一點金屬敲擊聲（手機喇叭放不出低音，靠它聽得到）
function diesel() { const n = SR * 2, x = new Float32Array(n), P = 68; let q = 7; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647; for (let p = 0; p < P; p++) { const o = Math.round((p + (rnd() - .5) * .06) / P * n), a = (p % 3 ? .8 : 1.1) * (.85 + rnd() * .3), c = .35 + rnd() * .4; for (let i = 0; i < 2600; i++) { const t = i / SR; x[(o + i + n) % n] += a * Math.exp(-t * 42) * (Math.sin(TAU * 74 * t) + .6 * Math.sin(TAU * 148 * t + 1)) + c * Math.exp(-t * 150) * (.5 * Math.sin(TAU * 430 * t) + .4 * Math.sin(TAU * 910 * t) + (rnd() - .5) * .9) } } filt(x, 'hp', 55, .7); return level(filt(x, 'lp', 2200, .6), .2) }

/* 垃圾車：貝多芬《給愛麗絲》WoO 59 的 A–B–A（公有領域）。一格＝十六分音符，- ＝延長或休止；左手高八度，喇叭才放得出來 */
const A1 = 'E5 Ds5 E5 B4 D5 C5|A4 - - C4 E4 A4|B4 - - E4 Gs4 B4|C5 - - E4 E5 Ds5|E5 Ds5 E5 B4 D5 C5|A4 - - C4 E4 A4|B4 - - E4 C5 B4|', L1 = '- - - - - -|A3 E4 A4 - - -|E3 E4 Gs4 - - -|A3 E4 A4 - - -|- - - - - -|A3 E4 A4 - - -|E3 E4 Gs4 - - -|';
const RH = 'E5 Ds5|' + A1 + 'A4 - - B4 C5 D5|E5 - - G4 F5 E5|D5 - - F4 E5 D5|C5 - - E4 D5 C5|B4 - - E4 E5 -|- E5 E6 - - Ds5|E5 - - Ds5 E5 Ds5|' + A1 + 'A4 - - - - -', LH = '- -|' + L1 + 'A3 E4 A4 - - -|C4 G4 C5 - - -|G3 G4 B4 - - -|A3 E4 A4 - - -|E3 E4 E5 - - E5|E5 - - Ds5 E5 -|- Ds5 E5 - - -|' + L1 + 'A3 E4 A4 - - -';
export const STEP = .172, NOTES = [[RH, 1], [LH, .5]].flatMap(([s, g]) => s.split(/[ |]+/).map((k, i) => [i, k, g]).filter(a => a[1] != '-'));
export const hz = k => { const m = /^([A-G]s?)(\d)$/.exec(k); return 440 * 2 ** ((['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B'].indexOf(m[1]) - 9 + (m[2] - 4) * 12) / 12) };
function* song() {
  const len = Math.max(...NOTES.map(a => a[0])) + 1, n = Math.round((len * STEP + 1.6) * SR), x = new Float32Array(n), L = SR * .95 | 0, bank = {}, P = [[1, 1, 2.6], [2, .55, 3.6], [3, .34, 5], [4, .16, 7], [6.01, .13, 11]];
  for (const [, k] of NOTES) if (!bank[k]) { const f = hz(k), b = bank[k] = new Float32Array(L); for (const [m, a, d] of P) { const w = TAU * f * m / SR, c = 2 * Math.cos(w); let s0 = 0, s1 = Math.sin(w), e = a; const r = Math.exp(-d / SR); if (f * m > 9000) continue; for (let i = 0; i < L; i++) { b[i] += s0 * e; const t = c * s1 - s0; s0 = s1; s1 = t; e *= r } } for (let i = 0; i < 90; i++) b[i] *= i / 90; for (let i = 0; i < 2400; i++) b[L - 1 - i] *= i / 2400; yield }
  for (const [q, [i, k, g]] of NOTES.entries()) { const o = Math.round(i * STEP * SR), b = bank[k], w = NOTES[q + 1], c = w && w[2] == g ? (w[0] - i) * STEP * SR : 1e9; let e = g; for (let j = 0; j < L && o + j < n; j++) { if (j > c) e *= .9988; x[o + j] += b[j] * e } if (!(q % 14)) yield } yield; // 同一隻手換音時，舊音先收掉
  for (let i = 0; i < n; i++) x[i] = Math.tanh(x[i] * 1.1); yield; for (const a of [['hp', 420, .7, 0], ['pk', 1900, .9, 6], ['lp', 4600, .7, 0]]) { filt(x, ...a, false); yield } return level(yield* street(x, [[.061, .2], [.127, .12]]), .17) }
export const WAVE = { fire: () => siren(5, t => sweep(t < 1.5 ? 1 - (1 - t / 1.5) ** 1.5 : (1 - (t - 1.5) / 3.5) ** 1.2)), ambulance: () => siren(1, t => t < .4 ? step(950, LO, t / .018) : step(LO, 950, (t - .4) / .018), 2), police: () => siren(.33, t => sweep(t < .23 ? t / .23 : 1 - (t - .23) / .1), 3), diesel: function* () { return diesel() }, song };

// 響度：[多近算最大聲, 衰減快慢, 聽不到的距離, 音量]
const HEAR = { fire: [62, 1.05, 900, .3], ambulance: [58, 1.1, 800, .26], police: [50, 1.2, 620, .17], song: [52, 1.15, 460, .34], diesel: [28, 1.4, 170, .34] }, RANK = { fire: 1.4, ambulance: 1.1, police: .6 };
export function createCars(ac, out) {
  const bus = ac.createGain(); bus.connect(out); const buf = {}, sir = new Map(), now = () => ac.currentTime; let job = null, box = null, eng = null, rest = 6, tired = 0;
  // 波形分段算，每次最多佔 6 毫秒，畫面不會頓
  function wave(k) { if (buf[k]) return buf[k]; if (!job) { job = k; const g = WAVE[k](), go = () => { const t = performance.now(); let r; do r = g.next(); while (!r.done && performance.now() - t < 6); if (!r.done) return setTimeout(go, 16); const b = ac.createBuffer(1, r.value.length, SR); b.copyToChannel(r.value, 0); buf[k] = b; job = null }; setTimeout(go, 0) } return null }
  function start(k, loop) { const b = wave(k); if (!b) return null; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner?.(); s.buffer = b; s.loop = loop; f.type = 'lowpass'; f.frequency.value = 6000; g.gain.value = 0; s.connect(f).connect(g); if (p) g.connect(p).connect(bus); else g.connect(bus); const v = { k, s, f, g, p, t: now(), end: false }; s.onended = () => { v.end = true; try { (p || g).disconnect() } catch { } }; s.start(); return v }
  function free(v, tc = .12) { if (!v || v.off) return; v.off = true; v.g.gain.cancelScheduledValues(now()); v.g.gain.setTargetAtTime(0, now(), tc); try { v.s.stop(now() + tc * 6) } catch { } }
  function aim(v, e, g, sp, rate = 1) { const t = now(); v.g.gain.setTargetAtTime(sp ? g : 0, t, sp ? .1 : .05); v.s.playbackRate.setTargetAtTime(sp ? e.dop * rate : 0, t, sp ? .12 : .2); v.f.frequency.setTargetAtTime(Math.max(900, 6500 - e.d * 8), t, .2); v.p?.pan.setTargetAtTime(e.pan, t, .12) }
  // 某台車在耳朵聽起來：距離、左右、音高、各種聲音的大小
  function ear(c, h, dt) { const X = c.x - h.x, Y = c.y - h.y, Z = c.z - h.z, d = Math.hypot(X, Y, Z) || 1, m = c.ear ||= { x: c.x, z: c.z, dop: 1 }, vr = ((c.x - m.x) * X + (c.z - m.z) * Z) / d / dt; m.x = c.x; m.z = c.z; m.dop += ((Math.abs(vr) < 60 ? 1 - Math.max(-.05, Math.min(.05, vr / 340)) : 1) - m.dop) * .5; m.d = d; m.pan = Math.max(-.75, Math.min(.75, (X * h.rx + Z * h.rz) / (d * .8 + 25))); return m }
  const amp = (k, d) => { const [r, p, far] = HEAR[k]; return Math.min(1, (r / d) ** p) * Math.max(0, Math.min(1, (far - d) / far * 2)) };
  function stop() { for (const v of sir.values()) free(v); sir.clear(); if (box) { free(box.v); box = null; rest = Math.max(rest, 5) } if (eng) { free(eng.v); eng = null } }
  // h：{ cars, x, y, z（耳朵）, rx, rz（右手方向）}；回傳配樂該讓多少 0–1
  function update(h, dt, sp, quiet) {
    if (!h) { stop(); return 0 } const S = [], T = []; let E = null; for (const c of h.cars) { const heavy = c.k == 'fire' || c.k == 'garbage'; if (!heavy && !c.siren || c.out > .4) continue; const e = ear(c, h, dt); if (c.siren && !c.park && !c.out && RANK[c.k]) { const g = amp(c.k, e.d); if (g > (sir.has(c) ? .07 : .1)) S.push([c, g]) } if (c.k == 'garbage') { const g = amp('song', e.d); if (g > .015) T.push([c, g]) } if (heavy) { const g = amp('diesel', e.d); if (g > .02 && (!E || g > E[1])) E = [c, g] } }
    // 警笛：最多兩台，火警優先；聽久了自動收小
    S.sort((a, b) => b[1] * RANK[b[0].k] * (sir.has(b[0]) ? 1.3 : 1) - a[1] * RANK[a[0].k] * (sir.has(a[0]) ? 1.3 : 1)); S.length = Math.min(2, S.length); for (const [c, v] of sir) if (!S.some(s => s[0] == c)) { free(v); sir.delete(c) }
    let loud = 0; S.forEach(([c, g], i) => { let v = sir.get(c); if (!v) { if (!sp || !(v = start(c.k, true))) return; sir.set(c, v) } const a = g * (1 - tired * .55) * (i ? .45 : 1); loud = Math.max(loud, a); aim(v, c.ear, a * HEAR[c.k][3], sp) }); if (sp) tired = Math.max(0, Math.min(1, tired + (loud > .08 ? dt / 26 * Math.min(1, loud * 3) : -dt / 22)));
    // 垃圾車：最近那台放完一整首，休息一陣子再放；警笛經過時歌先小聲
    let song = 0; const give = HEAR.song[3] * (1 - .55 * Math.min(1, loud * 2)); if (box) { const t = T.find(a => a[0] == box.c); if (box.v.end) { box = null; rest = quiet ? 22 + Math.random() * 14 : 45 + Math.random() * 40 } else if (!t) { if ((box.lost += dt) > 1.5) { free(box.v, .3); box = null; rest = 9 } else aim(box.v, box.c.ear, 0, sp) } else { box.lost = 0; song = t[1]; aim(box.v, box.c.ear, song * give, sp) } }
    else if (sp && (rest -= dt) <= 0) { const t = T.sort((a, b) => b[1] - a[1])[0]; if (t && t[1] > .13) { const v = start('song', false); if (v) { box = { c: t[0], v, lost: 0 }; song = t[1]; aim(v, t[0].ear, song * give, sp) } } }
    // 引擎：只有最近那台大車
    if (eng && (!E || E[0] != eng.c && E[1] > amp('diesel', eng.c.ear.d) * 1.25)) { free(eng.v, .25); eng = null } if (E && !eng && sp) { const v = start('diesel', true); if (v) eng = { c: E[0], v } } if (eng) aim(eng.v, eng.c.ear, amp('diesel', eng.c.ear.d) * HEAR.diesel[3], sp, 1 + Math.min(.7, (eng.c.v || 0) / 24));
    return sp ? Math.max(song * .92, loud * .55) : 0 }
  return { update, stop, wave, get state() { return { sirens: [...sir].map(([c, v]) => [c.k, +v.g.gain.value.toFixed(3), +(v.p?.pan.value || 0).toFixed(2), +v.s.playbackRate.value.toFixed(3)]), song: box && +box.v.g.gain.value.toFixed(3), engine: eng && +eng.v.g.gain.value.toFixed(3), rest: +rest.toFixed(1), tired: +tired.toFixed(2) } } } }
