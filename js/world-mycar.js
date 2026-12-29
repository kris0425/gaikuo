// 逛街時附身：隨機坐進路上一台正在跑的車，自己開；放開以後原本的駕駛接著開走。人和鏡頭在 world-walk.js，按鈕在 ui-walk.js，借車和還車在 world-traffic.js 的 take／give。
// 只能開在柏油路上：路面、路緣、分隔島、橋墩問 world-foot.js 的格子，還沒備好的格子先當成平的路。純畫面，不改模擬、不進存檔。
import * as THREE from 'three';
import { N, CELL, HALF, ix, inMap } from './data.js';
import { getVehicle, glowLamps, materials } from './models.js';
import { clamp, ss } from './world-util.js';
const PI = Math.PI, wrap = a => a - 2 * PI * Math.round(a / (2 * PI)), cellAt = v => Math.floor((v + HALF) / CELL);
// 每種車：[名字, 最快幾倍, 加速幾倍, 軸距, 車頭視角在中心前面多遠, 多高, 半寬, 鏡頭多遠, 鏡頭看多高, 彎道傾斜]
const CAR = [1.04, 1, 3.4, 1.4, 1.58, 1.2, 7.6, 1.7];
const RIDES = { sport: ['跑車', 1.15, 1.3, 3.4, 1.02, 1.5, 1.2, 7.6, 1.7], car2: ['掀背車', 1, 1.05, 3, 1.36, 1.62, 1.18, 7.4, 1.7], car: ['轎車', ...CAR], car3: ['休旅車', .96, .92, 3.3, 1.38, 1.76, 1.22, 7.9, 1.8], car4: ['廂型車', .92, .85, 2.7, 1.9, 1.85, 1.1, 8, 1.9], taxi: ['計程車', ...CAR], police: ['警車', 1.15, 1.2, ...CAR.slice(2)],
  car5: ['五門掀背車', 1.02, 1.08, 3.3, 1.45, 1.66, 1.18, 7.6, 1.75], car6: ['七人座', .94, .88, 3.2, 1.5, 1.84, 1.22, 7.9, 1.85], car7: ['八〇年代掀背車', 1.06, 1.12, 3, 1.2, 1.5, 1.08, 7.4, 1.65], car8: ['雙人小車', .9, 1, 2.4, .75, 1.76, 1.12, 6.6, 1.75], car9: ['老金龜車', .86, .8, 2.6, .9, 1.55, .9, 7, 1.6], car10: ['越野車', .9, .85, 3, 1.4, 2, 1, 8, 1.95], car11: ['皮卡', .94, .92, 3, 1.4, 2.05, 1.12, 8.2, 1.95], car12: ['經典跑車', 1.16, 1.3, 2.8, 1, 1.46, 1.12, 7.4, 1.6], car13: ['美式肌肉車', 1.14, 1.32, 3.1, .8, 1.34, 1.12, 7.7, 1.55], car14: ['超級跑車', 1.3, 1.6, 2.9, .9, 1.16, 1.18, 7.4, 1.45], car15: ['日系跑車', 1.16, 1.3, 2.9, .9, 1.3, 1.08, 7.5, 1.55], car16: ['日系跑車', 1.16, 1.3, 2.9, .9, 1.3, 1.05, 7.4, 1.55], car17: ['山道掀背車', 1.08, 1.18, 2.9, 1, 1.4, 1.02, 7.4, 1.6], car18: ['日系跑車', 1.18, 1.34, 3, .9, 1.4, 1.12, 7.6, 1.6], car19: ['日系跑車', 1.15, 1.28, 2.9, .95, 1.38, 1.16, 7.6, 1.6], car20: ['賽車', 1.26, 1.5, 2.8, .7, 1.4, 1.14, 7.6, 1.65], car21: ['超級跑車', 1.26, 1.5, 3, 1.1, 1.24, 1.12, 7.5, 1.5], car22: ['老派轎跑', 1.05, 1.1, 3, 1, 1.48, 1.2, 7.4, 1.65],
  car23: ['豪華跑車', 1.2, 1.35, 3.28, .95, 1.42, 1.13, 7.7, 1.6], car24: ['都會休旅車', 1, 1, 3.18, 1.3, 1.74, 1.1, 7.8, 1.8], car25: ['運動房車', 1.06, 1.1, 3.23, 1.2, 1.5, 1.07, 7.6, 1.65], car26: ['電動小車', .98, 1.25, 2.96, 1, 1.62, 1.03, 7, 1.7], car27: ['電動旅行車', 1.22, 1.55, 3.29, 1.05, 1.46, 1.11, 7.7, 1.65],
  scooter: ['機車', .95, 1.1, 1.9, .95, 1.75, .5, 6.2, 1.6], truck: ['貨車', .85, .7, 5, 4.5, 2.4, 1.36, 11, 2.7], bus: ['公車', .85, .62, 6.4, 6.6, 2.5, 1.42, 14.5, 3.1], garbage: ['垃圾車', .8, .65, 5, 4.5, 2.4, 1.36, 11, 2.7], fire: ['消防車', 1, .8, 5.8, 5.1, 2.5, 1.44, 12.5, 2.8], ambulance: ['救護車', 1.1, .95, 4.2, 2.2, 2, 1.28, 9.5, 2.3] };
const TOP = [0, 12.5, 18, 26, 0, 0, 18, 26], LOCK = .68, GRIP = 9.5; // 巷道、大道、快速道路各能開多快（每秒公尺）；方向盤打到底、過彎抓地力

export function createMyCar(W, foot, P, I) {
  const C = { on: false, x: 0, y: 0, z: 0, yaw: 0, tip: 0, tip0: 0, lean: 0, st: 0, roll: 0, v: null, tr: null, id: '', look: 'car', R: RIDES.car, hl: 2.6, mz: 0, hw: 1.2 }, mesh = {}, M = new THREE.Matrix4, E = new THREE.Euler(0, 0, 0, 'YXZ'); let cell = -1, scrape = 0, free = 0; const J = { x: 0, z: 0, f: 0, b: 0 }; // J：在同一個地方，往前、往後各頂了多久
  const G = () => W.traffic.G, sim = () => W.sim, bridge = (x, z) => { const a = cellAt(x), b = cellAt(z); return inMap(a, b) && W.bridgeAt(a, b) }, ground = (x, z) => .04 + (bridge(x, z) ? W.roadY(x, z) : 0);
  // 附身：從車流借一台；手上那台先還回去
  function grab() { const T = W.traffic, q = T.take(P.x, P.z, C.on ? C.look : ''); if (!q) return false; drop(); const id = q.look.replace(/\d+$/, d => /^car/.test(q.look) ? d : ''), b = getVehicle(q.id).geo.boundingBox; Object.assign(C, { on: true, v: q.v, tr: T, id: q.id, look: q.look, R: RIDES[id] || RIDES.car, hl: (b.max.z - b.min.z) / 2, mz: (b.max.z + b.min.z) / 2, x: q.x, z: q.z, y: q.v.y || .04, yaw: q.yaw, tip: 0, lean: 0, st: 0, roll: q.v.roll }); C.hw = C.R[6]; RIM = rim(C.hl); api.live = true; cell = -1; free = J.f = J.b = 0; api.red = 0; P.x = C.x; P.z = C.z; P.yaw = C.yaw; P.v = Math.min(q.v.v, 14); P.w = 0; rest(0); P.y = P.ty = C.y; draw(P.v); return true }
  // 放開：原本的駕駛接著開走。換了一座城市就不還了
  function drop() { const v = C.v; if (v && C.tr === W.traffic) C.tr.give(v, C.x, C.z, C.yaw, P.v, C.roll); C.v = null; C.on = api.live = false; hide() }

  /* ---- 哪裡開得過去 ---- */
  function road(x, z) { const a = cellAt(x), b = cellAt(z); if (!inMap(a, b) || !sim().road[ix(a, b)]) return false; const g = foot.cell(a, b); if (!g) return true; const y = foot.at(x, z); return y - W.roadY(x, z) < .1 }
  const inside = (v, x, z, r) => { const s = Math.sin(v.yaw), k = Math.cos(v.yaw), g = G()[v.k], dx = x - v.x, dz = z - v.z, f = dx * s + dz * k; return f < g.z1 + r && f > g.z0 - r && Math.abs(dx * k - dz * s) < g.w + r };
  // 車身一圈的點：[前後, 左右]，長的車多放幾排
  const rim = h => { const o = [[1, .8], [1, -.8], [1, 0], [-1, .8], [-1, -.8], [-1, 0]], n = Math.max(3, Math.ceil(h * 1.1)); for (let i = 1; i <= n; i++) { const a = 1 - 2 * i / (n + 1); o.push([a, 1], [a, -1]) } return o }; let RIM = rim(2.6);
  function touch(x, z, yaw, near, skip) { const s = Math.sin(yaw), k = Math.cos(yaw), o = { n: 0, side: 0, fore: 0, car: null }; for (const [a, b] of RIM) { const f = C.mz + a * (C.hl - .1), l = b * (C.hw - .12), X = x + s * f + k * l, Z = z + k * f - s * l; let hit = !road(X, Z); if (!hit) for (const v of near) if (v !== skip && inside(v, X, Z, .05)) { hit = true; o.car = v; break } if (hit) { o.n++; o.side += Math.sign(b); o.fore += Math.sign(a) } } return o }

  function rest(dt) { const s = Math.sin(C.yaw), k = Math.cos(C.yaw), h = C.R[3] / 2, a = ground(C.x + s * h, C.z + k * h), b = ground(C.x - s * h, C.z - k * h); C.tip0 = Math.atan2(a - b, h * 2); const y = (a + b) / 2; C.y += (y - C.y) * (dt ? 1 - Math.exp(-dt * 18) : 1) }

  /* ---- 畫：和路上的車同一種材質，多了車身傾斜 ---- */
  function body() { const id = C.id; if (mesh[id]) return mesh[id]; const geo = getVehicle(id).geo, q = new THREE.BufferGeometry; for (const a in geo.attributes) q.setAttribute(a, geo.attributes[a]); q.setIndex(geo.index); const r = new THREE.InstancedBufferAttribute(new Float32Array(3), 3); r.setUsage(THREE.DynamicDrawUsage); q.setAttribute('aRoll', r); const m = new THREE.InstancedMesh(q, materials.vehicle, 1); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array([1, 1, 1]), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial = materials.propDepth; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; W.scene.add(m); return mesh[id] = m }
  function hide() { for (const k in mesh) mesh[k].visible = false }
  function draw(v = 0) { hide(); if (!C.on) return; const m = body(), sn = Math.sin(C.yaw), cs = Math.cos(C.yaw); W.u.uCarP.value.set(C.x + sn * C.mz, C.z + cs * C.mz, sn, cs); E.set(-C.tip0 + C.tip, C.yaw, C.lean); M.makeRotationFromEuler(E).setPosition(C.x, C.y, C.z); m.instanceMatrix.array.set(M.elements); m.instanceMatrix.needsUpdate = true; m.instanceColor.array.set(C.v?.col || [1, 1, 1]); m.instanceColor.needsUpdate = true; const r = m.geometry.attributes.aRoll; r.array[0] = C.roll; r.array[1] = C.R === RIDES.scooter ? 0 : C.st * .72; r.array[2] = ss(9, 19, Math.abs(v)) * .7; r.needsUpdate = true; m.visible = true }

  /* ---- 開車：前推油門，後拉先煞車、停住了才倒車 ---- */
  function drive(dt, near) {
    if (free > 0) { free -= dt; near = [] }
    const s = sim(), a = clamp(cellAt(P.x), 0, N - 1), b = clamp(cellAt(P.z), 0, N - 1), t = s.road[ix(a, b)] || 1, R = C.R, BASE = R[3], top = (TOP[t] || 12.5) * R[1] * (I.run ? 1.12 : 1), gas = I.brake ? 0 : Math.max(0, I.y), back = !I.brake && I.y < -.15 ? -I.y : 0, v0 = P.v;
    if (I.brake) P.v -= Math.sign(P.v) * Math.min(Math.abs(P.v), 17 * dt); else if (back) P.v = P.v > .3 ? Math.max(0, P.v - (5 + 10 * back) * dt) : Math.max(-4.5 * back, P.v - 4 * dt); else if (gas > .06) { const w = top * clamp(gas * 1.1, .25, 1); P.v += P.v < 0 ? 12 * dt : P.v < w ? 7.2 * R[2] * (1 - P.v / (top * 1.25)) * dt : -Math.min(P.v - w, 5 * dt) } else P.v -= Math.sign(P.v) * Math.min(Math.abs(P.v), 2.2 * dt); if (P.v > top) P.v -= Math.min(P.v - top, 7 * dt);
    const w8 = people(P.v); if (w8 < 1e3 && P.v > 0) P.v = Math.min(P.v, Math.max(0, Math.sqrt(24 * Math.max(0, w8 - 1)))); // 前面有人過馬路：自動煞車
    const av = Math.abs(P.v), lim = Math.min(LOCK, Math.atan(GRIP * BASE / Math.max(av * av, 1))), want = -Math.sign(I.x) * Math.abs(I.x) ** 1.25 * lim; C.st += (want - C.st) * (1 - Math.exp(-dt * (Math.abs(want) > Math.abs(C.st) ? 6 : 10))); const w = P.v * Math.tan(C.st) / BASE; P.w = w;
    // 一小步一小步往前；擦到路緣就順著推回來，正面撞上就停
    const L = P.v * dt, n = Math.max(1, Math.ceil(Math.abs(L) / .3)), x0 = P.x, z0 = P.z; let hit = null; for (let i = 0; i < n; i++) {
      const now = touch(P.x, P.z, P.yaw, near), yaw = wrap(P.yaw + w * dt / n), l = L / n, q = Math.sin(yaw), k = Math.cos(yaw), to = (x, z, y) => { const o = touch(x, z, y, near); if (o.n && o.n >= Math.max(1, now.n + (now.n ? 1 : 0))) return o; P.x = x; P.z = z; P.yaw = y; return null }; const o = to(P.x + q * l, P.z + k * l, yaw); if (!o) continue; hit = o; let ok = false;
      const side = Math.sign(o.side) || (o.n < 3 ? 1 : 0); if (side) for (const [m, r] of [[.05, .012], [.1, .03], [.2, .05], [.12, 0], [.3, .02]]) { const y = wrap(yaw - side * r * (o.fore < 0 ? -1 : 1)), u = Math.sin(y), c = Math.cos(y); if (!to(P.x + u * l * .9 - c * m * side, P.z + c * l * .9 + u * m * side, y)) { ok = true; break } }
      if (!ok && Math.abs(P.v) < 3 && Math.abs(I.x) > .2) { const y = wrap(P.yaw - Math.sign(I.x) * Math.sign(l || 1) * .7 * dt / n); if (!to(P.x, P.z, y)) { P.v *= .5; continue } } // 頂住了還在打方向盤：慢慢把車頭轉過來
      if (!ok) { if (o.car) { o.car.v *= .3 } if (Math.abs(P.v) > 3 && scrape <= 0) { api.bump = Math.min(1, Math.abs(P.v) / 14); scrape = .6 } P.v *= Math.abs(P.v) > 3 ? -.12 : 0; break } P.v *= 1 - Math.min(.5, dt * 1.4 / n) }
    scrape -= dt; const d = Math.hypot(P.x - x0, P.z - z0); P.kmh = d / Math.max(dt, 1e-3) * 3.6; C.x = P.x; C.z = P.z; C.yaw = P.yaw; rest(dt); P.y = P.ty = C.y;
    const acc = clamp((P.v - v0) / Math.max(dt, .004), -16, 9), e = 1 - Math.exp(-dt * 6); C.tip += (clamp(-acc * .0042, -.035, .06) - C.tip) * e; C.lean += ((R === RIDES.scooter ? clamp(-Math.atan(av * w * .1), -.6, .6) : clamp(av * w * .0075, -.065, .065)) - C.lean) * e; C.roll = (C.roll + P.v * dt / (getVehicle(C.id).wr || .5)) % 6.28319; if (C.roll < 0) C.roll += 6.28319;
    signal();
    // 前進後退都試過還是出不來（車頭頂著別人、車尾卡著路緣）：讓他從車縫擠過去。只踩油門排隊不算
    if (Math.hypot(P.x - J.x, P.z - J.z) > 1.5) Object.assign(J, { x: P.x, z: P.z, f: 0, b: 0 }); if (hit) { if (gas > .1) J.f += dt; if (back) J.b += dt } if (J.f > .5 && J.b > .5) { free = 2.5; J.f = J.b = 0 }
    return hit }
  // 附身的程度慢慢變（上車、下車都不會突然換一種畫面）；車子的位置給路面畫影子和煞車燈
  let lv = 0, red = 0; function mood(dt) { const c = W.u.uCar.value; lv = clamp(lv + (C.on ? 1 : -1) * dt * 2.6, 0, 1); c.x = lv * lv * (3 - 2 * lv); if (!lv) return; if (C.on) { red += ((I.brake || I.y < -.15 && P.v > -.2 || Math.abs(P.v) < .4 ? 1 : .38) - red) * (1 - Math.exp(-dt * 14)); c.y = red; c.z = C.hl; c.w = C.hw } else { c.y = 0; c.z = c.w = -1e3 } }
  // 剛剛開進路口時是不是紅燈
  function signal() { const a = cellAt(P.x), b = cellAt(P.z), c = b * N + a; if (c == cell) return; const had = cell; cell = c; if (had < 0 || P.v < 2 || !W.signalAt(a, b) || W.signalAt(had % N, had / N | 0)) return; /* 大路口佔好幾格：只看開進去的那一下 */ if (W.sigState(a, b, Math.abs(Math.sin(P.yaw)) > .7 ? 1 : 0) == 2) api.red++ }
  // 正前方的馬路上有沒有人：回傳離車頭幾公尺（人行道上的不算）
  function people(v) { const s = Math.sin(P.yaw), k = Math.cos(P.yaw); let g = 1e3; for (const p of W.people?.Q || []) { const dx = p.px - P.x, dz = p.pz - P.z; if (!(dx * dx + dz * dz < 900)) continue; const f = dx * s + dz * k - C.hl - C.mz, l = Math.abs(dx * k - dz * s); if (f > -.6 && f < 26 && l < C.hw + .3 && v > -.5 && road(p.px, p.pz)) g = Math.min(g, f) } return g }

  // 我的車在別台車的眼裡：前後、左右各佔多少
  function size(yaw) { const c = Math.abs(Math.cos(P.yaw - yaw)), s = Math.sqrt(Math.max(0, 1 - c * c)); return [c * C.hl + s * C.hw, s * C.hl + c * C.hw] }
  function lamp(Q, A, n, lit, eye) { if (!lit) return n; const L = getVehicle(C.id).lamps, f = L.f[0]?.[2] ?? C.mz + C.hl, s = Math.sin(C.yaw), k = Math.cos(C.yaw), br = I.brake || I.y < -.15 && P.v > -.2 || Math.abs(P.v) < .4 ? 1.35 : .6; glowLamps(Q, M.elements, 0, L, br, !eye); if (n < 1000) A.set([C.x + s * f, C.y, C.z + k * f, C.yaw], n++ * 4); return n }
  const api = { C, M, mood, get pv() { return P.v }, get box() { const b = getVehicle(C.id).geo.boundingBox; return [C.hw + .35, b.max.y + .12, Math.max(b.max.z, -b.min.z) + .12] }, live: false, bump: 0, red: 0, grab, drop, drive, draw, hide, size, lamp, touch, get spec() { return C.R }, get name() { return C.R[0] } };
  return api }
