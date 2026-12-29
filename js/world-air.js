// 會飛的：國際機場、地方機場、貨運機場、空軍基地、水上機場、空中計程車站。
// 每架飛機一條時間表（r.tr），每 CY 秒走一遍，彼此差 GAP 秒；t.down＝落地、t.go＝開始加速、t.t＝飛走了。
import { AIR } from './models-grand.js';
import { FLD, CGO, BAS, SEA, VTL } from './models-air.js';
import { Track, stop, clamp } from './world-track.js';
const PI = Math.PI, TAU = PI * 2, mod = (a, b) => (a % b + b) % b, sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) }, O = {};

// 三架飛機輪流起降。names 三架的樣子；snd [落地, 起飛] 的聲音；spray 落地揚起的是水花
function fleet({ names, CY, GAP, make, snd = ['land', 'fly'], spray, lift = .12, extra, calm = .7 }) {
  const caps = {}; for (const n of names) caps[n] = (caps[n] || 0) + 1;
  return { air: 1, names, caps: { ...caps, ...extra?.caps }, make(r, W) { r.y0 = 0; r.tr = make(r, W); r.t = CY * 5 + 6; r.seen = names.map(() => -1); r.off = names.map(() => 0); extra?.make(r, W) },
    frame(r, dt, W, put) { const bad = stop(r) || W.wx?.gust > calm; r.on = []; r.last ||= names.map(() => 1e9);
      for (let i = 0; i < names.length; i++) { const q = r.t - i * GAP, t = mod(q, CY), k = Math.floor(q / CY), R = r.tr[i]; if (r.seen[i] !== k) { r.off[i] = r.seen[i] < 0 ? 0 : bad; r.seen[i] = k; r.last[i] = t } if (!r.off[i] && t < R.t) { const p = R.at(t, O), h = p.y - r.y0, air = h > .4; put(r, names[i], p.x, p.y + lift, p.z, p.yaw, p.pitch + (air && !R.flat ? .06 * clamp(h / 6, 0, 1) : 0), p.roll || 0); r.on[i] = t; if (r.last[i] < R.down && t >= R.down) { snd[0] && W.onGrand?.(snd[0], r, p); W.fx.puff && [-1, 1].forEach(s => { const [x, z] = r.out(p.x, p.z + s * 2); W.fx.puff(x, r.y0 + .5, z, 0, spray ? 2.4 : 1.2, 0, 1.8, .8, spray ? 5 : 3.4, .86 + (spray ? .1 : 0), .87 + (spray ? .11 : 0), .9 + (spray ? .1 : 0), spray ? .7 : .5, .3) }) } if (spray && dt > 0 && h < .3 && p.v > 9 && W.fx.puff && Math.random() < dt * 9) { const [x, z] = r.out(p.x - Math.sin(p.yaw) * 4, p.z - Math.cos(p.yaw) * 4); W.fx.puff(x, r.y0 + .2, z, 0, .8, 0, 1.6, .5, 2.6, .97, .99, 1, .55, .3) } if (r.last[i] < R.go && t >= R.go) snd[1] && W.onGrand?.(snd[1], r, p) } r.last[i] = t } extra?.frame(r, dt, W, put, bad) } } }

// 附近的樓：[沿跑道多遠, 半寬, 多高]，只算離 z＝line 夠近的
const block = (r, W, line, far = 900, pad = 13) => { const H = [], c = Math.cos(r.a), s = Math.sin(r.a); for (const o of W.build.map.values()) { if (o.b === r.b) continue; const wx = o.c[0] - r.cx, wz = o.c[1] - r.cz, x = wx * c - wz * s, z = wx * s + wz * c, w = Math.max(o.b.w, o.b.d) * 8 + pad; if (Math.abs(z - line) < w && Math.abs(x) < far) H.push([x, w, (o.m?.h || 10) + 8]) } return H };
// 挑一個方向和爬升角度，不要穿過高樓
const climb = (r, W, line, k) => { const H = block(r, W, line); let best = null; for (const f of [1, -1]) for (const g of [.15, .22, .3, .42]) { let n = 0; for (const [x, w, h] of H) { const u = Math.abs(x) - w; if (u < 60 * k || (f * x < 0 ? (u - 78 * k) * g : (u - 40 * k) * g) < h) n++ } const v = n * 10 + g * 8; if (!best || v < best[0]) best = [v, f, g] } return best };

// ==== 有跑道的機場。A：跑道 run、滑行道 taxi、停機位 gates、停到哪裡 stop；k 長度比例、v 快慢比例 ====
const strip = (A, len = 78) => (r, W) => { const { k = 1, v = 1 } = A, [, f, g] = climb(r, W, A.run, k), R = A.run, Z = A.taxi, X = x => f * x * k; r.f = f;
  return A.gates.map(q => { const t = new Track; t.run([[X(-900), 822 * g * k, R], [X(-420), 342 * g * k + 1, R], [X(-190), 112 * g * k + 1, R], [X(-118), 40 * g * k * .7, R], [X(-80), .25, R], [X(-62), 0, R]], 52 * v, 42 * v); t.down = t.t - .5; t.run([[X(-62), 0, R], [X(0), 0, R], [X(62), 0, R]], 42 * v, 12); t.run([[X(62), 0, R], [X(84), 0, R + .4], [X(95), 0, R + 6], [X(97), 0, (R + Z) / 2], [X(92), 0, Z - 3], [X(78), 0, Z], [q + f * 16, 0, Z], [q + f * 5, 0, Z + 3], [q, 0, Z + 13], [q, 0, A.stop]], 12, 2.5); const inn = t.t;
    const o = new Track; o.add(q, 0, A.stop, 0, 0); o.hold(1).run([[q, 0, A.stop], [q, 0, Z + 13], [q + f * 5, 0, Z + 3], [q + f * 15, 0, Z], [q + f * 22, 0, Z]], 2.4, 2.4, true).hold(2.4).run([[q + f * 22, 0, Z], [X(-76), 0, Z], [X(-91), 0, Z - 3], [X(-97), 0, (R + Z) / 2], [X(-94), 0, R + 5], [X(-84), 0, R + .2], [X(-78), 0, R]], 9, 4); const line = o.t; t.hold(Math.max(6, len - inn - line)); const t1 = t.t; for (const e of o.s) t.s.push([t1 + e[0], ...e.slice(1)]); t.t = t1 + o.t; t.hold(3); t.go = t.t; t.run([[X(-78), 0, R], [X(-20), 0, R], [X(24), 0, R]], 2, 42 * v); t.run([[X(24), 0, R], [X(52), 1.4, R], [X(92), 40 * g * k * .75 + 1.6, R], [X(150), 110 * g * k, R], [X(420), 380 * g * k, R], [X(1000), 960 * g * k, R]], 42 * v, 58 * v); return t }) };

// ==== 空軍基地的特技小組：白天每一分半鐘三架排成人字飛過跑道上空，中間滾一圈，拉紅白藍的煙 ====
const SM = [[.95, .34, .3], [.98, .98, .98], [.3, .55, .95]], AT = 95, TEAM = { caps: { acro: 3 },
  make(r, W) { let y = 62; for (const [, , h] of block(r, W, BAS.run, 1000, 34)) y = Math.max(y, h + 22); r.ay = y; r.em = 0 },
  at(r, i, t) { const f = r.f, u = t / 22, x = f * (-1000 + 2000 * u) - f * Math.abs(i - 1) * 13, z = BAS.run + (i - 1) * 13, m = sm(.42, .6, u) * TAU, d = (2 * u - 1) ** 2; return [x, r.ay + d * 70, z, f * PI / 2, .14 * (2 * u - 1), m] },
  frame(r, dt, W, put, bad) { const h = W.light.hour, t = mod(r.t - 40, AT); if (t < 1) r.show = !bad && h > 6.5 && h < 18 && !((W.wx?.rain || 0) > .4); if (!r.show || t > 22) return; for (let i = 0; i < 3; i++) put(r, 'acro', ...TEAM.at(r, i, t)); if (r.lt2 < 9 && t >= 9) W.onGrand?.('fly', r, { x: 0, z: BAS.run }); r.lt2 = t; r.em += dt * 14; if (r.em < 1) return; r.em %= 1; if (t > 4 && t < 18 && W.fx.puff) for (let i = 0; i < 3; i++) { const [x, y, z, a] = TEAM.at(r, i, t), [X, Z] = r.out(x - Math.sin(a) * 9, z); W.fx.puff(X, y + 1.6, Z, 0, 0, 0, 5, 1.6, 6.5, ...SM[i], .75, .25) } } };

// ==== 水上機場：在碼頭後面的水面降落、掉頭、靠橋、再起飛 ====
const lake = (r, W) => { const [, f, g] = climb(r, W, SEA.lane, .7), L = SEA.lane, Z = SEA.taxi, B = SEA.berth, y = r.y0 = (W.shore?.WY ?? -2.2) + .3, X = x => f * x; r.f = f;
  return SEA.x.map(q => { const t = new Track, k = .7; t.run([[X(-640), y + 560 * g * k, L], [X(-300), y + 230 * g * k + 1, L], [X(-150), y + 86 * g * k + 1, L], [X(-88), y + 24 * g * k, L], [X(-58), y + .2, L], [X(-46), y, L]], 34, 24); t.down = t.t - .4; t.run([[X(-46), y, L], [X(-6), y, L], [X(34), y, L]], 24, 7); t.run([[X(34), y, L], [X(56), y, L + .3], [X(62), y, (L + Z) / 2], [X(55), y, Z - .3], [q + f * 16, y, Z], [q + f * 9, y, (Z + B) / 2], [q + f * 3, y, B - .3], [q, y, B]], 7, 2.4); const inn = t.t, o = new Track; o.run([[q, y, B], [q - f * 3, y, B - .3], [q - f * 9, y, (Z + B) / 2], [q - f * 16, y, Z], [X(-55), y, Z - .3], [X(-62), y, (L + Z) / 2], [X(-56), y, L - .3], [X(-46), y, L]], 2.4, 7); t.hold(Math.max(6, 68 - inn - o.t)); const t1 = t.t; for (const e of o.s) t.s.push([t1 + e[0], ...e.slice(1)]); t.t = t1 + o.t; t.hold(1.5); t.go = t.t; t.run([[X(-46), y, L], [X(0), y, L], [X(34), y, L]], 5, 26); t.run([[X(34), y, L], [X(56), y + 1.6, L], [X(100), y + 48 * g * k, L], [X(300), y + 250 * g * k, L], [X(700), y + 650 * g * k, L]], 26, 38); return t }) };

// ==== 空中計程車：直直升起、繞城市一圈、直直落下。全程機身保持水平 ====
const VC = 126, pods = (r, W) => VTL.pads.map(([px, py, pz], i) => { const R = 120 + i * 45, T = 62 + i * 3, UP = 12, all = [...W.build.map.values()].filter(o => o.b !== r.b).map(o => { const wx = o.c[0] - r.cx, wz = o.c[1] - r.cz, c = Math.cos(r.a), s = Math.sin(r.a); return [wx * c - wz * s, wx * s + wz * c, Math.max(o.b.w, o.b.d) * 8 + 7, (o.m?.h || 10) + 9] });
  let best = null; for (let d = 0; d < 16; d++) { const a = d / 16 * TAU, cx = px + Math.sin(a) * R, cz = pz + Math.cos(a) * R; let top = py + 26 + i * 9, n = 0; for (const [x, z, w, h] of all) if (Math.abs(Math.hypot(x - cx, z - cz) - R) < w) { if (Math.hypot(x - px, z - pz) > R * .8) top = Math.max(top, h + i * 7); else if (h > py + 10) n++ } for (const q of VTL.pads) if (q[0] !== px) n += Math.max(0, 22 - Math.abs(Math.hypot(q[0] - cx, q[2] - cz) - R)); /* 不要飛過別人的平台 */ const v = top + n * 200; if (!best || v < best[0]) best = [v, a, cx, cz, top] } const [, a, cx, cz, top] = best, a0 = a + PI, yaw = a0 + PI / 2;
  const at = (t, o) => { o.roll = 0; o.pitch = 0; const go = 26, u = clamp((t - go - UP * .7) / T, 0, 1), s = u - Math.sin(u * TAU) / TAU, b = a0 + s * TAU, land = go + UP * .7 + T; const h = t < go ? 0 : t < land ? sm(0, UP, t - go) * 12 : 12 * (1 - sm(0, UP, t - land)); o.x = cx + Math.sin(b) * R; o.z = cz + Math.cos(b) * R; o.y = py + h + (top - py - 12) * sm(.02, .24, s) * (1 - sm(.76, .98, s)); o.yaw = yaw + s * TAU; const v = Math.sin(u * PI) ** 2; o.pitch = -.12 * v * sm(0, .1, u) * (1 - sm(.7, 1, u)); o.roll = -.16 * v; return o };
  return { t: VC + 1, flat: 1, go: 26, down: 26 + UP * 1.7 + T - .3, at, top, R } });

export const FLY = {
  airport: fleet({ names: ['jet0', 'jet1', 'jet2'], CY: 132, GAP: 44, make: strip(AIR) }),
  airfld: fleet({ names: ['tp0', 'tp1', 'tp2'], CY: 132, GAP: 44, make: strip(FLD), snd: ['prop', 'prop'] }),
  cargoap: fleet({ names: ['cj0', 'cj1', 'cj2'], CY: 144, GAP: 48, make: strip(CGO, 82) }),
  airbase: fleet({ names: ['fjet', 'fjet', 'fjet'], CY: 120, GAP: 40, make: strip(BAS, 74), extra: TEAM }),
  seapln: fleet({ names: ['sp0', 'sp1', 'sp2'], CY: 180, GAP: 60, make: lake, snd: ['prop', 'prop'], spray: 1, lift: 0, calm: .6, extra: { caps: { sdock: 1 }, make() { }, frame(r, dt, W, put) { put(r, 'sdock', 0, r.y0 - .2 + Math.sin(W.u.uTime.value * .8) * .05, 0) } } }),
  vertipt: fleet({ names: ['vt0', 'vt1', 'vt2'], CY: VC, GAP: 42, make: pods, snd: [], calm: .6 }) };
