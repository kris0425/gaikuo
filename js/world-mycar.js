// 逛街時自己開車：你的那台車。停在路邊、上車、駕駛、碰撞、車燈；人和鏡頭在 world-walk.js，按鈕在 ui-walk.js。
// 只能開在柏油路上：路面、路緣、分隔島、橋墩問 world-foot.js 的格子，還沒備好的格子先當成平的路。純畫面，不改模擬、不進存檔。
import * as THREE from 'three';
import { N, CELL, HALF, ix, inMap } from './data.js';
import { getVehicle, materials } from './models.js';
import { VEH, PROP } from './models-props.js';
import { car } from './models-cars.js';
import { HW } from './world-roads.js';
import { clamp, ss, lin } from './world-util.js';
const PI = Math.PI, wrap = a => a - 2 * PI * Math.round(a / (2 * PI)), mid = v => (v + .5) * CELL - HALF, cellAt = v => Math.floor((v + HALF) / CELL);
VEH.sport ||= [5.4, k => car(k, '#ffffff', 'sport')]; for (const [n, t] of [['sport', 'sport'], ['car2', 'hatch'], ['car', 'sedan'], ['car3', 'suv']]) PROP['my_' + n] ||= k => car(k, '#c4281f', t); // 選車用的小圖
// 可以開的車：[模型, 名字, 最快幾倍, 加速幾倍, 車頭視角在中心前面多遠, 多高]
export const RIDES = [['sport', '跑車', 1.15, 1.3, 1.02, 1.5], ['car2', '掀背車', 1, 1.05, 1.36, 1.62], ['car', '轎車', 1.04, 1, 1.4, 1.58], ['car3', '休旅車', .96, .92, 1.38, 1.76]];
const PAINT = ['#c4281f', '#f2f2ee', '#2f5d9f', '#e6b22e', '#2d3338', '#3f8a72', '#d9752f', '#9db4c4'];
const TOP = [0, 12.5, 18, 26, 0, 0, 18, 26], BASE = 3.4, LOCK = .68, GRIP = 9.5; // 巷道、大道、快速道路各能開多快（每秒公尺）；軸距、方向盤打到底、過彎抓地力

export function createMyCar(W, foot, P, I) {
  const C = { on: false, x: 0, y: 0, z: 0, yaw: 0, tip: 0, tip0: 0, lean: 0, st: 0, roll: 0, k: 0, c: 0, hl: 2.6, hw: 1.2 }, mesh = {}, M = new THREE.Matrix4, E = new THREE.Euler(0, 0, 0, 'YXZ'); let cell = -1, scrape = 0, free = 0; const J = { x: 0, z: 0, f: 0, b: 0 }; // J：在同一個地方，往前、往後各頂了多久
  const G = () => W.traffic.G, sim = () => W.sim, bridge = (x, z) => { const a = cellAt(x), b = cellAt(z); return inMap(a, b) && W.bridgeAt(a, b) }, ground = (x, z) => .04 + (bridge(x, z) ? W.roadY(x, z) : 0);
  function pick(k, c) { C.k = (k + RIDES.length) % RIDES.length; if (c != null) C.c = c % PAINT.length; const b = getVehicle(RIDES[C.k][0]).geo.boundingBox; if (b) { C.hl = (b.max.z - b.min.z) / 2; C.mz = (b.max.z + b.min.z) / 2 } if (C.on) draw() }

  /* ---- 哪裡開得過去 ---- */
  function road(x, z) { const a = cellAt(x), b = cellAt(z); if (!inMap(a, b) || !sim().road[ix(a, b)]) return false; const g = foot.cell(a, b); if (!g) return true; const y = foot.at(x, z); return y - W.roadY(x, z) < .1 }
  const inside = (v, x, z, r) => { const s = Math.sin(v.yaw), k = Math.cos(v.yaw), g = G()[v.k], dx = x - v.x, dz = z - v.z, f = dx * s + dz * k; return f < g.z1 + r && f > g.z0 - r && Math.abs(dx * k - dz * s) < g.w + r };
  // 車身一圈十個點：[前後, 左右]
  const RIM = [[1, .8], [1, -.8], [1, 0], [.55, 1], [.55, -1], [0, 1], [0, -1], [-.55, 1], [-.55, -1], [-1, .8], [-1, -.8], [-1, 0]];
  function touch(x, z, yaw, near, skip) { const s = Math.sin(yaw), k = Math.cos(yaw), o = { n: 0, side: 0, fore: 0, car: null }; for (const [a, b] of RIM) { const f = a * (C.hl - .1), l = b * 1.08, X = x + s * f + k * l, Z = z + k * f - s * l; let hit = !road(X, Z); if (!hit) for (const v of near) if (v !== skip && inside(v, X, Z, .05)) { hit = true; o.car = v; break } if (hit) { o.n++; o.side += Math.sign(b); o.fore += Math.sign(a) } } return o }

  /* ---- 停在路邊：離 (x, z) 最近、整台車放得下的地方 ---- */
  function spot(x, z, near = []) {
    const X = cellAt(x), Z = cellAt(z), s = sim(), L = []; for (let b = Z - 4; b <= Z + 4; b++) for (let a = X - 4; a <= X + 4; a++) { if (!inMap(a, b)) continue; const i = ix(a, b), t = s.road[i]; if (!t || s.elev?.[i] || W.roads.junction(a, b)) continue; const m = W.roads.arms(a, b), h = m[0] && m[2] && !m[1] && !m[3] ? 0 : m[1] && m[3] && !m[0] && !m[2] ? 1 : -1; if (h < 0) continue; for (const q of [0, 2]) for (const al of [0, 4, -4]) { const w = (h + q) * PI / 2, n = Math.sin(w), c = Math.cos(w), o = HW[t] - 1.28, px = mid(a) - c * o + n * al, pz = mid(b) + n * o + c * al; L.push([Math.hypot(px - x, pz - z), px, pz, wrap(w)]) } }
    L.sort((a, b) => a[0] - b[0]); for (const [d, px, pz, w] of L.slice(0, 40)) { foot.ready(px, pz, 0); foot.ready(px + Math.sin(w) * 3, pz + Math.cos(w) * 3, 0); foot.ready(px - Math.sin(w) * 3, pz - Math.cos(w) * 3, 0); if (!touch(px, pz, w, near).n) return { x: px, z: pz, yaw: w, d } } return null }
  function put(q) { Object.assign(C, { on: true, x: q.x, z: q.z, yaw: q.yaw, tip: 0, lean: 0, st: 0 }); rest(0); draw() }
  function rest(dt) { const s = Math.sin(C.yaw), k = Math.cos(C.yaw), a = ground(C.x + s * 1.7, C.z + k * 1.7), b = ground(C.x - s * 1.7, C.z - k * 1.7); C.tip0 = Math.atan2(a - b, 3.4); const y = (a + b) / 2; C.y += (y - C.y) * (dt ? 1 - Math.exp(-dt * 18) : 1) }

  /* ---- 畫：和路上的車同一種材質，多了車身傾斜 ---- */
  function body() { const id = RIDES[C.k][0]; if (mesh[id]) return mesh[id]; const geo = getVehicle(id).geo, q = new THREE.BufferGeometry; for (const a in geo.attributes) q.setAttribute(a, geo.attributes[a]); q.setIndex(geo.index); const r = new THREE.InstancedBufferAttribute(new Float32Array(3), 3); r.setUsage(THREE.DynamicDrawUsage); q.setAttribute('aRoll', r); const m = new THREE.InstancedMesh(q, materials.vehicle, 1); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array([1, 1, 1]), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial = materials.propDepth; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; W.scene.add(m); return mesh[id] = m }
  function hide() { for (const k in mesh) mesh[k].visible = false }
  function draw(v = 0) { hide(); if (!C.on) return; const m = body(); E.set(-C.tip0 + C.tip, C.yaw, C.lean); M.makeRotationFromEuler(E).setPosition(C.x, C.y, C.z); m.instanceMatrix.array.set(M.elements); m.instanceMatrix.needsUpdate = true; m.instanceColor.array.set(lin(PAINT[C.c])); m.instanceColor.needsUpdate = true; const r = m.geometry.attributes.aRoll; r.array[0] = C.roll; r.array[1] = C.st * .72; r.array[2] = ss(9, 19, Math.abs(v)) * .7; r.needsUpdate = true; m.visible = true }

  /* ---- 開車：前推油門，後拉先煞車、停住了才倒車 ---- */
  function drive(dt, near) {
    if (free > 0) { free -= dt; near = [] }
    const s = sim(), a = clamp(cellAt(P.x), 0, N - 1), b = clamp(cellAt(P.z), 0, N - 1), t = s.road[ix(a, b)] || 1, R = RIDES[C.k], top = (TOP[t] || 12.5) * R[2] * (I.run ? 1.12 : 1), gas = I.brake ? 0 : Math.max(0, I.y), back = !I.brake && I.y < -.15 ? -I.y : 0, v0 = P.v;
    if (I.brake) P.v -= Math.sign(P.v) * Math.min(Math.abs(P.v), 17 * dt); else if (back) P.v = P.v > .3 ? Math.max(0, P.v - (5 + 10 * back) * dt) : Math.max(-4.5 * back, P.v - 4 * dt); else if (gas > .06) { const w = top * clamp(gas * 1.1, .25, 1); P.v += P.v < 0 ? 12 * dt : P.v < w ? 7.2 * R[3] * (1 - P.v / (top * 1.25)) * dt : -Math.min(P.v - w, 5 * dt) } else P.v -= Math.sign(P.v) * Math.min(Math.abs(P.v), 2.2 * dt); if (P.v > top) P.v -= Math.min(P.v - top, 7 * dt);
    const w8 = people(P.v); if (w8 < 1e3 && P.v > 0) P.v = Math.min(P.v, Math.max(0, Math.sqrt(24 * Math.max(0, w8 - 1)))); // 前面有人過馬路：自動煞車
    const av = Math.abs(P.v), lim = Math.min(LOCK, Math.atan(GRIP * BASE / Math.max(av * av, 1))), want = -Math.sign(I.x) * Math.abs(I.x) ** 1.25 * lim; C.st += (want - C.st) * (1 - Math.exp(-dt * (Math.abs(want) > Math.abs(C.st) ? 6 : 10))); const w = P.v * Math.tan(C.st) / BASE; P.w = w;
    // 一小步一小步往前；擦到路緣就順著推回來，正面撞上就停
    const L = P.v * dt, n = Math.max(1, Math.ceil(Math.abs(L) / .3)), x0 = P.x, z0 = P.z; let hit = null; for (let i = 0; i < n; i++) {
      const now = touch(P.x, P.z, P.yaw, near), yaw = wrap(P.yaw + w * dt / n), l = L / n, q = Math.sin(yaw), k = Math.cos(yaw), to = (x, z, y) => { const o = touch(x, z, y, near); if (o.n && o.n >= Math.max(1, now.n + (now.n ? 1 : 0))) return o; P.x = x; P.z = z; P.yaw = y; return null }; const o = to(P.x + q * l, P.z + k * l, yaw); if (!o) continue; hit = o; let ok = false;
      const side = Math.sign(o.side) || (o.n < 3 ? 1 : 0); if (side) for (const [m, r] of [[.05, .012], [.1, .03], [.2, .05], [.12, 0], [.3, .02]]) { const y = wrap(yaw - side * r * (o.fore < 0 ? -1 : 1)), u = Math.sin(y), c = Math.cos(y); if (!to(P.x + u * l * .9 - c * m * side, P.z + c * l * .9 + u * m * side, y)) { ok = true; break } }
      if (!ok && Math.abs(P.v) < 3 && Math.abs(I.x) > .2) { const y = wrap(P.yaw - Math.sign(I.x) * Math.sign(l || 1) * .7 * dt / n); if (!to(P.x, P.z, y)) { P.v *= .5; continue } } // 頂住了還在打方向盤：慢慢把車頭轉過來
      if (!ok) { if (o.car) { o.car.v *= .3 } if (Math.abs(P.v) > 3 && scrape <= 0) { api.bump = Math.min(1, Math.abs(P.v) / 14); scrape = .6 } P.v *= Math.abs(P.v) > 3 ? -.12 : 0; break } P.v *= 1 - Math.min(.5, dt * 1.4 / n) }
    scrape -= dt; const d = Math.hypot(P.x - x0, P.z - z0); P.kmh = d / Math.max(dt, 1e-3) * 3.6; C.x = P.x; C.z = P.z; C.yaw = P.yaw; rest(dt); P.y = P.ty = C.y;
    const acc = clamp((P.v - v0) / Math.max(dt, .004), -16, 9), e = 1 - Math.exp(-dt * 6); C.tip += (clamp(-acc * .0042, -.035, .06) - C.tip) * e; C.lean += (clamp(av * w * .0075, -.065, .065) - C.lean) * e; C.roll = (C.roll + P.v * dt / (getVehicle(R[0]).wr || .5)) % 6.28319; if (C.roll < 0) C.roll += 6.28319;
    signal();
    // 前進後退都試過還是出不來（車頭頂著別人、車尾卡著路緣）：讓他從車縫擠過去。只踩油門排隊不算
    if (Math.hypot(P.x - J.x, P.z - J.z) > 1.5) Object.assign(J, { x: P.x, z: P.z, f: 0, b: 0 }); if (hit) { if (gas > .1) J.f += dt; if (back) J.b += dt } if (J.f > .5 && J.b > .5) { free = 2.5; J.f = J.b = 0 }
    return hit }
  // 剛剛開進路口時是不是紅燈
  function signal() { const a = cellAt(P.x), b = cellAt(P.z), c = b * N + a; if (c == cell) return; const had = cell; cell = c; if (had < 0 || P.v < 2 || !W.signalAt(a, b) || W.signalAt(had % N, had / N | 0)) return; /* 大路口佔好幾格：只看開進去的那一下 */ if (W.sigState(a, b, Math.abs(Math.sin(P.yaw)) > .7 ? 1 : 0) == 2) api.red++ }
  // 正前方的馬路上有沒有人：回傳離車頭幾公尺（人行道上的不算）
  function people(v) { const s = Math.sin(P.yaw), k = Math.cos(P.yaw); let g = 1e3; for (const p of W.people?.Q || []) { const dx = p.px - P.x, dz = p.pz - P.z; if (!(dx * dx + dz * dz < 900)) continue; const f = dx * s + dz * k - C.hl, l = Math.abs(dx * k - dz * s); if (f > -.6 && f < 26 && l < 1.5 && v > -.5 && road(p.px, p.pz)) g = Math.min(g, f) } return g }

  /* ---- 停著的時候，後面的車從旁邊繞過去 ---- */
  function dodge(v, o) { if (!C.on || api.live || v.yaw === undefined || v.d != 2 || v.el >= 0) return 0; const dx = C.x - v.x, dz = C.z - v.z; if (dx * dx + dz * dz > 900) return 0; const s = Math.sin(v.yaw), k = Math.cos(v.yaw), f = dx * s + dz * k, g = G()[v.k]; if (f < -g.len / 2 - 3.5 || f > 20 + g.len / 2) return 0; const e = Math.cos(C.yaw - v.yaw), w = Math.abs(e) * 1.2 + Math.sqrt(Math.max(0, 1 - e * e)) * C.hl + g.w + .2, at = v.o - (dx * k - dz * s); if (at < -w || Math.abs(at - o) >= w) return 0; return clamp(o - (at - w), 0, o + 1.4) }
  // 我的車在別台車的眼裡：前後、左右各佔多少
  function size(yaw) { const c = Math.abs(Math.cos(P.yaw - yaw)), s = Math.sqrt(Math.max(0, 1 - c * c)); return [c * C.hl + s * 1.2, s * C.hl + c * 1.2] }
  function lamp(Q, A, n, lit, eye) { if (!lit) return n; const s = Math.sin(C.yaw), k = Math.cos(C.yaw), f = C.hl - .02, br = I.brake || I.y < -.15 && P.v > -.2 || Math.abs(P.v) < .4 ? 1.7 : .8, y = C.y + .82; for (const w of [-.86, .86]) { if (!eye) Q.add(C.x + s * f + k * w, y, C.z + k * f - s * w, .75, 1.1, 0, 0, 1.5, 1.4, 1.15); Q.add(C.x - s * f + k * w, y + .1, C.z - k * f - s * w, .6, .9, 0, 0, br, .07, .04) } if (n < 1000) A.set([C.x + s * f, C.y, C.z + k * f, C.yaw], n++ * 4); return n }
  const api = { C, live: false, bump: 0, red: 0, pick, spot, put, drive, draw, hide, dodge, size, lamp, touch, get spec() { return RIDES[C.k] },
    near: () => C.on && Math.hypot(C.x - P.x, C.z - P.z) < 6.5, hit(x, z, r) { if (!C.on || api.live) return false; const s = Math.sin(C.yaw), k = Math.cos(C.yaw), dx = x - C.x, dz = z - C.z; return Math.abs(P.y - C.y) < 2 && Math.abs(dx * s + dz * k) < C.hl + r && Math.abs(dx * k - dz * s) < 1.18 + r },
    enter() { api.live = true; cell = -1; free = J.f = J.b = 0; api.red = 0; P.x = C.x; P.z = C.z; P.yaw = C.yaw; P.y = P.ty = C.y; P.v = P.w = 0; C.st = 0 }, leave() { api.live = false; C.tip = C.lean = 0; draw() }, off() { api.live = false; C.on = false; hide() } };
  return api }
