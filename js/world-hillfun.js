// 山上可以自己坐上去的東西：高空鞦韆、飛行傘、熱氣球（會動），和幾個看風景的位子（泡湯、玻璃步道、天文台、塔頂、觀景台、露營、喝茶）。
// 跟拍鏡頭用 list / seat / shut，和其他設施一樣；只是畫面，不影響模擬。
import * as THREE from 'three';
import { N, CELL, HALF, inMap, ix } from './data.js';
import { getProp, materials } from './models.js';
import { SWING, POOLS, PAG } from './models-hills2.js';
import { clamp, lerp, ss } from './world-util.js';
const PI = Math.PI, TAU = PI * 2, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), cellAt = v => Math.floor((v + HALF) / CELL);
// 看風景的位子（平台自己的座標，+z 朝下坡）：[左右, 眼睛多高, 前後, 抬頭幾度, 左右慢慢看多寬]
const SPOT = { spring: [-5.4, 1.42, 2.6, 0, .5], skywalk: [0, 1.95, 13.7, -9, .55], starhut: [0, 1.75, 9.4, 0, .5], view: [0, 1.85, 6.1, -4, .6], camp: [0, 1.7, 9.6, 0, .5], tea: [0, 1.7, 9.4, -2, .5], pagoda: [0, PAG.y(PAG.n - 1) + 1.62, 2.97, -7, 0] };
export const SCENE = { spring: '泡湯', skywalk: '天空步道', starhut: '看星星', view: '觀景台', camp: '露營區', tea: '喝茶看山', pagoda: '雲峰塔頂樓' };
// 會動的：幾件東西、一輪幾秒、幾點開始和結束、雨多大就停
const KIND = { swing: { n: ['bigswing'], sec: 64, open: [8, 23], calm: .55 }, hotair: { n: ['balloon0'], sec: 112, open: [5, 23], calm: .3 }, glide: { n: ['para0', 'para1'], open: [6, 19.5], calm: .3 } };
const HOLD = 9, UP = 82, STEP = 3; // 飛行傘在平台上停幾秒、熱氣球升多高、飛行路線幾公尺一點

export function createHillFun(W) {
  const { sim, scene } = W, R = new Map, m4 = new THREE.Matrix4, X = new THREE.Vector3, Y = new THREE.Vector3, Z = new THREE.Vector3; let wait = 9, steam = 0;
  const pad = b => sim.padOf?.(b), done = b => b.progress >= 1, calm = (r, k) => !((W.wx?.rain || 0) > k.calm) && !(W.wx?.gust > .55), run = r => r.b.on && !(r.b.flags & 192), go = r => { const h = W.light.hour, k = r.k; return run(r) && h > k.open[0] && h < k.open[1] && calm(r, k) };
  /* ── 飛行傘的路線：從平台往外飛一大圈，高度先照地面、樹、房子算，再磨平 ── */
  const CTRL = [[0, 3], [0, 13], [2, 34], [-14, 78], [-62, 104], [-112, 78], [-108, 34], [-62, 40], [-20, 86], [36, 112], [88, 92], [96, 46], [66, 16], [32, 3], [10, 1.4], [0, 3]];
  function route(p) {
    const P = CTRL.map(([a, b]) => p.at(a, b)), pts = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], m = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1])); for (let j = 0; j < m; j++) { const t = j / m, f = q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); pts.push([f(0), f(1)]) } } pts.push(P.at(-1));
    const Q = [pts[0]]; let s = 0; for (let i = 1; i < pts.length; i++) { s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (s >= STEP) { Q.push(pts[i]); s = 0 } } const n = Q.length, y = new Float32Array(n), lo = new Float32Array(n);
    const high = (x, z) => { let h = Math.max(0, W.groundY(x, z)); const a = cellAt(x), b = cellAt(z); if (inMap(a, b)) { h = Math.max(h, W.heightOfCell(a, b)); if (sim.trees[ix(a, b)]) h += 11 } return h };
    for (let i = 0; i < n; i++) { const e = Math.min(i, n - 1 - i) * STEP, [x, z] = Q[i]; let h = -99; if (e > 13) for (const [a, b] of [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]]) h = Math.max(h, high(x + a, z + b)); lo[i] = Math.max(p.y, h + 15 * ss(10, 46, e)); y[i] = Math.max(lo[i], p.y + 26 * Math.sin(Math.min(1, e / 170) * PI / 2)) }
    for (let i = 1; i < n; i++) y[i] = Math.max(y[i], y[i - 1] - .3 * STEP); for (let i = n - 2; i >= 0; i--) y[i] = Math.max(y[i], y[i + 1] - .42 * STEP);
    // 起飛和降落不能太陡：離平台越近，越要貼著平台的高度（前面的樹本來就讓開了）
    for (let i = 0; i < n; i++) { const e = Math.min(i, n - 1 - i) * STEP, [x, z] = Q[i]; y[i] = Math.min(y[i], Math.max(p.y + .55 * Math.max(0, e - 9), W.groundY(x, z) + 1.5)) }
    for (let k = 0; k < 14; k++) { let q = y[0]; for (let i = 1; i < n - 1; i++) { const v = (q + y[i] * 2 + y[i + 1]) / 4; q = y[i]; y[i] = v } } y[0] = y[1] = y[n - 1] = y[n - 2] = p.y; return { Q, y, n, len: (n - 1) * STEP, spd: 9.5 } }
  // 走了 d 公尺時人在哪裡、朝哪邊、往內側傾多少
  function fly(r, d, o) { const { Q, y, n, len } = r.way, at = u => { const q = clamp(u / STEP, 0, n - 1.001), i = q | 0, f = q - i; return [lerp(Q[i][0], Q[i + 1][0], f), lerp(y[i], y[i + 1], f), lerp(Q[i][1], Q[i + 1][1], f)] }, dir = u => { const a = at(clamp(u - 4, 0, len - 8)), b = at(clamp(u - 4, 0, len - 8) + 8); return [Math.atan2(b[0] - a[0], b[2] - a[2]), b[1] - a[1]] }; const [px, py, pz] = at(clamp(d, 0, len)), [a, h] = dir(d), t = wrap(dir(d + 7)[0] - dir(d - 7)[0]), near = ss(0, 26, Math.min(d, len - d)); o.x = px; o.y = py + .75 + near * .4; o.z = pz; o.yaw = a; o.roll = clamp(t * .75, -.5, .5) * near; o.pitch = clamp(h / 8, -.4, .4) * .6; return o }
  /* ── 每一輪走到哪裡 ── */
  const swingA = t => 1.02 * ss(6, 26, t) * (1 - ss(46, 60, t)) * Math.sin((t - 6) * .92), riseY = t => UP * ss(10, 42, t) * (1 - ss(72, 106, t));
  const T0 = {}; function pose(r, i, back = 0, o = {}) { const p = r.p, a = r.a;
    if (r.b.type === 'glide') { const w = r.way, cyc = HOLD + w.len / w.spd, t = ((r.t + i * cyc / 2) % cyc + cyc) % cyc, d = (t - HOLD) * w.spd - back; fly(r, clamp(d, 0, w.len), T0); o.on = t < HOLD; if (d < 0) { const e = ss(1, HOLD - 2, t); const l = fly(r, w.len, {}).yaw; o.yaw = l + wrap(T0.yaw - l) * e; o.x = T0.x + Math.sin(o.yaw) * Math.min(0, d + (t < HOLD ? (HOLD - t) * w.spd : 0)); o.z = T0.z; o.y = T0.y; o.roll = 0; o.pitch = 0 } else Object.assign(o, T0); o.v = o.on ? 0 : w.spd; return o }
    if (r.b.type === 'hotair') { const y = riseY(r.t), f = y / UP, [x, z] = p.at(Math.sin(r.t * .06) * 7 * f, 1.6 + 9 * f); return Object.assign(o, { x, y: p.y + .16 + y, z, yaw: r.city + Math.sin(r.t * .05) * .3 * f, pitch: 0, roll: Math.sin(r.t * .7) * .012 * f, on: y < .3, v: 0 }) }
    const q = swingA(r.t), [x, z] = p.at(0, SWING.z); return Object.assign(o, { x, y: p.y + SWING.y, z, yaw: a, pitch: q, roll: 0, on: r.t < 6 || r.t > 60, v: 0 }) }
  function build(b, p) { const k = KIND[b.type], M = k.n.map(n => { const m = new THREE.InstancedMesh(getProp(n).geo, materials.prop, 1); m.setColorAt(0, new THREE.Color('#ffffff')); m.customDepthMaterial = materials.propDepth; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; scene.add(m); return m }), [fx, fz] = p.at(0, 1), r = { b, k, p, M, a: Math.atan2(fx - p.cx, fz - p.cz), t: b.id * 7.3 % 40, sig: sign(b, p) }; if (b.type === 'glide') r.way = route(p); const h = sim._hub?.() || { x: 64, z: 64 }; r.city = Math.atan2(h.x - b.x, h.z - b.z); /* 熱氣球的門朝著市區 */ return r }
  const sign = (b, p) => [b.x, b.z, b.rot, p.y.toFixed(2)].join(), free = r => { for (const m of r.M) { scene.remove(m); m.dispose() } };
  function sync() { const keep = new Set; for (const b of sim.buildings.values()) { if (!KIND[b.type] || !done(b)) continue; const p = pad(b); if (!p) continue; keep.add(b.id); const r = R.get(b.id); if (r && r.sig === sign(b, p)) continue; if (r) free(r); R.set(b.id, build(b, p)) } for (const [id, r] of R) if (!keep.has(id)) { free(r); R.delete(id) } }
  const of = id => { let r = R.get(id); if (!r) { const b = sim.buildings.get(id); if (b && KIND[b.type] && done(b)) { sync(); r = R.get(id) } } return r };
  const fest = id => W.grand?.R.get(id)?.b.type === 'balfest';
  const Q = {}; function mat(o, m) { const cp = Math.cos(o.pitch), sp = Math.sin(o.pitch), s = Math.sin(o.yaw), c = Math.cos(o.yaw), cr = Math.cos(o.roll), sr = Math.sin(o.roll); Z.set(s * cp, sp, c * cp); Y.set(-s * sp, cp, -c * sp); X.crossVectors(Y, Z); const ux = Y.x * cr + X.x * sr, uy = Y.y * cr + X.y * sr, uz = Y.z * cr + X.z * sr; Y.set(ux, uy, uz); X.crossVectors(Y, Z); return m.makeBasis(X, Y, Z).setPosition(o.x, o.y, o.z) }
  // 盪鞦韆時頭不會跟著整個翻：只抬一半，才看得到前面的山谷
  const level = w => { const p = w.pitch * .45, c = Math.cos(p), s = Math.sin(p), a = Math.sin(w.yaw), b = Math.cos(w.yaw); return { fx: a * c, fy: s, fz: b * c, ux: -a * s, uy: c, uz: -b * s } };
  const mid = (b, p) => ({ id: b.id, x: p.cx, y: p.y, z: p.cz, b, i: 0 });
  return { R, get count() { return R.size }, sync, pose,
    /* 嘉年華的氣球也算熱氣球，由 world-grand.js 管 */ kindOf: t => t === 'balfest' ? 'hotair' : KIND[t] ? t : SPOT[t] ? 'scenic' : null, of,
    list(k) { const o = []; for (const b of sim.buildings.values()) if (done(b) && (k === 'scenic' ? SPOT[b.type] : b.type === k)) { const p = pad(b); if (p) o.push(mid(b, p)) } return k === 'hotair' && W.grand ? o.concat(W.grand.list('balfest').map(q => ({ ...q, y: 0 }))) : o },
    shut(id) { if (fest(id)) return W.grand.shut(id); const r = of(id); if (r) return !go(r) && pose(r, 0, 0, Q).on; const b = sim.buildings.get(id); return !b || !b.on || W.wx?.gust > .9 },
    why(id) { const r = of(id), b = sim.buildings.get(id); if (!b) return ''; if (!b.on) return '停用中'; if (b.type === 'balfest') { const h = W.light.hour; return !fest(id) || !W.grand.shut(id) ? '' : h <= 5 || h >= 18.6 ? '晚上氣球留在地上發亮，早上 5 點再飛' : '風雨太大，氣球先不飛' } if (W.wx?.gust > .55) return '颱風天，山上封閉'; if (!r) return ''; if (b.flags & 192) return '現在不能玩'; if (!calm(r, r.k)) return '雨太大，先停一下'; const h = W.light.hour; return h <= r.k.open[0] || h >= r.k.open[1] ? `晚上休息，早上 ${r.k.open[0]} 點再來` : '' },
    // 有人要坐：還沒出發的就快點出發，飛到一半的回到起點
    hail(id) { if (fest(id)) return W.grand.hail(id); const r = of(id); if (!r) return; r.t = r.b.type === 'glide' ? HOLD - 2.5 : r.b.type === 'swing' ? 4 : 7.5; r.b.type === 'glide' && (r.way = route(r.p)) },
    seat(id, i = 0, o = {}) { if (fest(id)) return W.grand.seat(id, i, o); const r = of(id);
      if (!r) { const b = sim.buildings.get(id), s = b && SPOT[b.type], p = s && done(b) && pad(b); if (!p) return null; const t = W.u.uTime.value, night = W.light.hour < 5.5 || W.light.hour > 19; let lx = s[0], lz = s[2], a = Math.sin(t * .11) * s[4], up = s[3] * PI / 180; if (b.type === 'pagoda') { a = t * .045 % TAU; lx = Math.sin(a) * s[2]; lz = Math.cos(a) * s[2] } if (b.type === 'starhut' && night) up = .62 + Math.sin(t * .07) * .12; const [x, z] = p.at(lx, lz), [fx, fz] = p.at(lx + Math.sin(a), lz + Math.cos(a)), c = Math.cos(up), q = Math.sin(up); return Object.assign(o, { x, y: p.y + s[1], z, fx: (fx - x) * c, fy: q, fz: (fz - z) * c, ux: -(fx - x) * q, uy: c, uz: -(fz - z) * q, v: 0 }) }
      const g = r.b.type === 'glide', w = pose(r, 0, g ? i * 3 : 0, Q); mat(w, m4); const e = m4.elements, L = r.b.type === 'swing' ? SWING.l - .16 : 0; return Object.assign(o, { x: w.x - e[4] * L, y: w.y - e[5] * L, z: w.z - e[6] * L, ...(L ? level(w) : { fx: e[8], fy: e[9], fz: e[10], ux: e[4], uy: e[5], uz: e[6] }), v: w.v }) },
    update(dt, speed) { if ((wait += dt) > 1.3) { wait = 0; sync() } const c = W.cam.c, k = speed ? speed > 2 ? 1.7 : speed == 2 ? 1.3 : 1 : 0, me = W.shot?.sub, D = Math.min(.1, dt) * k;
      for (const r of R.values()) { const ok = go(r), end = r.way ? 2 * (HOLD + r.way.len / r.way.spd) : r.k.sec; if (r.way) { const half = end / 2, u = r.t % half; /* 天氣不好：落地就不再起飛 */ if (ok || u > .6 && u < half - .02 || (r.t % half) + D < .6) r.t += D } else if (ok || !pose(r, 0, 0, Q).on) r.t += D; if (r.t >= end) { r.t -= end; if (r.way) r.way = route(r.p) }
        const vis = !W.layer && Math.hypot(c.x - r.p.cx, c.z - r.p.cz) < 620 + c.d && c.d < 900 && !W.build.of(r.b.id)?.hid; r.M.forEach((m, i) => { const w = pose(r, i, 0, Q), hide = !ok && r.way && i && w.on; m.visible = vis && !hide; if (!m.visible) return; const far = c.d > 330 && !(me && me.id === r.b.id), g = getProp(r.k.n[i]), G = far && g.lod ? g.lod : g.geo; if (m.geometry !== G) m.geometry = G; m.setMatrixAt(0, mat(w, m4)); m.instanceMatrix.needsUpdate = true }) }
      // 溫泉的白煙：天冷、晚上比較濃
      if (D && c.d < 260 && !W.layer && (steam += D) > .16) { steam = 0; for (const b of sim.buildings.values()) if (b.type === 'spring' && done(b) && b.on) { const p = pad(b); if (!p || Math.hypot(c.x - p.cx, c.z - p.cz) > 190) continue; const [x, z, q] = POOLS[Math.random() * 3 | 0], a = Math.random() * TAU, u = Math.sqrt(Math.random()) * q * .8, [X0, Z0] = p.at(x + Math.sin(a) * u, z + Math.cos(a) * u); W.fx.puff?.(X0, p.y + .6, Z0, .1, .75, 0, 3.6, .5, 2, .97, .98, 1, .2, .3) } } },
    dispose() { for (const r of R.values()) free(r); R.clear() } } }
