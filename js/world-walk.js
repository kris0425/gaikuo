// 逛街：玩家自己在街上走路、跑步、騎機車（小朋友騎單車）。這裡管人、車和鏡頭；哪裡踩得到在 world-foot.js，按鈕與搖桿在 ui-walk.js。
// 純畫面：不改模擬、不進存檔。平常完全不作用。
import * as THREE from 'three';
import { N, CELL, HALF, T, ix, inMap } from './data.js';
import { getVehicle, getProp, materials } from './models.js';
import { VEH } from './models-props.js';
import { moto } from './models-moto.js';
import { FIGS, BODY } from './models-people.js';
import { WEAR } from './models-wear.js';
import { HW } from './world-roads.js';
import { createFoot, walkIn } from './world-foot.js';
import { clamp, lerp, ss, lin } from './world-util.js';
const PI = Math.PI, DEG = PI / 180, wrap = a => a - 2 * PI * Math.round(a / (2 * PI)), mid = v => (v + .5) * CELL - HALF, cellAt = v => Math.floor((v + HALF) / CELL), NN = N * N;
// 可以扮成誰：名字是 models-people.js 的造型，衣服跟著季節換
export const WHO = [['man', '男生'], ['girl', '女生'], ['office', '上班族'], ['dress', '長髮女生'], ['elder2', '阿公'], ['elder', '阿嬤'], ['kid', '弟弟'], ['kid2', '妹妹']];
const CAP = ['#f4f4f1', '#d14a3c', '#e9c24a', '#7fb8c8', '#3f6ea5'].map(h => { const n = parseInt(h.slice(1), 16); return (n >> 16 & 255) + (n >> 8 & 255) * 256 + (n & 255) * 65536 }); // 安全帽的顏色
const PAINT = ['#d94a3a', '#3f7fbf', '#e8b23a', '#7fb8b0', '#f0f0ee', '#e98aa2'];
// 騎車時戴安全帽：同一個人換掉帽子，收起手上的東西
const KEEP = /^(pack|scarf|tie|vest|sash)$/, hat = o => ({ ...o, ...(o.hair == 'bun' ? { hair: 'short' } : 0), gear: ['helmet', ...(o.gear || []).filter(g => KEEP.test(g))] });
for (const [n] of WHO) { FIGS[n + 'H'] = hat(FIGS[n]); WEAR[n + 'H'] = Object.fromEntries(Object.entries(WEAR[n] || {}).map(([s, v]) => [s, v.gear ? hat(v) : v])) }
VEH.moto ||= [2.6, k => moto(k, '#ffffff'), 640]; // 沒有人騎的那一台
const R = .36, RB = .5, WALK = 2.5, RUN = 6.4, ROAD = 14, OFF = 4.8, SEAT = 1.135, SITZ = -.37; // 身體半徑、機車半徑；走、跑、騎在馬路上、離開馬路（每秒公尺）；坐墊

export function createWalk(W) {
  const cam = W.cam, { g, c } = cam, foot = createFoot(W), D = { ex: 0, ey: 0, ez: 0, ax: 0, ay: 0, az: 1, near: 0 }, I = { x: 0, y: 0, run: false, brake: false }; // I：玩家的手（x 右、y 前，-1..1）
  const P = { x: 0, y: 0, z: 0, yaw: 0, v: 0, g: 0, ph: 0, w: 0, roll: 0, still: 0 }, B = { x: 0, y: 0, z: 0, yaw: 0, st: 0, roll: 0, tip: 0, lean: 0, on: false, col: lin(PAINT[0]) }, V = { yaw: 0, p: .16, d: 5, zoom: 1, idle: 9, x: 0, y: 0, z: 0, f: 50, eye: false };
  let on = false, who = null, name = 'man', ride = false, intro = null, near = [], mesh = {}, args = null, stuck = 0, swap = 0, seenT = 9, seen = null, road = true; const kid = () => /^kid/.test(name), size = () => who.s * BODY;

  /* ---- 車：外形和路上的一樣，只是上面沒有人 ---- */
  function bike() { const k = kid() ? 'cyc' : 'moto'; if (mesh[k]) return mesh[k]; const geo = kid() ? getProp('cyc').geo : getVehicle('moto').geo, q = new THREE.BufferGeometry; for (const a in geo.attributes) q.setAttribute(a, geo.attributes[a]); q.setIndex(geo.index); const r = new THREE.InstancedBufferAttribute(new Float32Array(3), 3); r.setUsage(THREE.DynamicDrawUsage); q.setAttribute('aRoll', r);
    const m = new THREE.InstancedMesh(q, kid() ? materials.prop : materials.vehicle, 1); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array([1, 1, 1]), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial = materials.propDepth; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; W.scene.add(m); return mesh[k] = m }
  function park() { for (const k in mesh) mesh[k].visible = false; if (!B.on) return; const m = bike(), s = kid() ? size() : 1, a = m.instanceMatrix.array, cy = Math.cos(B.yaw), sy = Math.sin(B.yaw), cp = Math.cos(B.tip), sp = Math.sin(B.tip), cr = Math.cos(B.lean), sr = Math.sin(B.lean), X = [cy, 0, -sy], Y = [-sy * sp, cp, -cy * sp], Z = [sy * cp, sp, cy * cp];
    for (let i = 0; i < 3; i++) { a[i] = (X[i] * cr - Y[i] * sr) * s; a[4 + i] = (Y[i] * cr + X[i] * sr) * s; a[8 + i] = Z[i] * s } a[12] = B.x; a[13] = B.y; a[14] = B.z; a[15] = 1; m.instanceMatrix.needsUpdate = true; m.instanceColor.array.set(B.col); m.instanceColor.needsUpdate = true; const r = m.geometry.attributes.aRoll; r.array[0] = B.roll; r.array[1] = kid() ? 0 : B.st; r.array[2] = ss(9, 19, P.v) * .7 * +ride; r.needsUpdate = true; m.visible = true }

  /* ---- 換人 ---- */
  function dress(n) { name = n; who = W.people.dress(n); for (let k = 0; k < 30 && !who.um; k++) who = W.people.dress(n); hood() } // 每個人都帶傘
  function hood() { const n = name + (ride ? 'H' : ''); if (who.name == n) return; who.name = n; who.fig = who.fig.replace(/^[^.]+/, n); if (ride) { who.d0 = who.d[0]; who.d[0] = CAP[Math.random() * CAP.length | 0] } else if (who.d0 != null) who.d[0] = who.d0 } // 上車戴安全帽、下車拿掉

  /* ---- 走得過去嗎 ---- */
  const inCar = (v, x, z, r) => { const s = Math.sin(v.yaw), k = Math.cos(v.yaw), G = W.traffic.G[v.k], dx = x - v.x, dz = z - v.z, f = dx * s + dz * k, l = dx * k - dz * s; return f < G.z1 + r && f > G.z0 - r && Math.abs(l) < G.w + r };
  function cars() { near.length = 0; for (const v of W.traffic.V) if (v.yaw !== undefined && !(v.out > .3) && Math.abs(v.y - P.y) < 2.4 && Math.abs(v.x - P.x) + Math.abs(v.z - P.z) < 26) near.push(v) }
  function free(x, z, r) { const b = foot.bad(x, z, P.ty, r); if (b && !(stuck && b <= stuck)) return false; for (const v of near) if (inCar(v, x, z, r * .8) && !inCar(v, P.x, P.z, r * .8)) return false; if (B.on && !ride) { const d = Math.hypot(x - B.x, z - B.z); if (d < .75 && d < Math.hypot(P.x - B.x, P.z - B.z)) return false } return true }
  const FAN = [.3, .6, .9, 1.2, 1.42], PASS = [.45, .7, 1, 1.35];
  // 走一段路：切成小步，撞到牆就沿著牆滑，碰到桿子、樹就從旁邊繞過去。回傳真的走了多遠
  function go(dx, dz, r) {
    const L = Math.hypot(dx, dz); if (L < 1e-5) return 0; const n = Math.ceil(L / .18), sx = dx / n, sz = dz / n, x0 = P.x, z0 = P.z; stuck = foot.bad(P.x, P.z, P.ty, r); if (stuck == 99) return out(), 0;
    const to = (a, b) => { if (!free(P.x + a, P.z + b, r)) return false; P.x += a; P.z += b; const y = foot.at(P.x, P.z); if (y == y) P.ty = y; if (stuck) stuck = foot.bad(P.x, P.z, P.ty, r); return true };
    for (let i = 0; i < n; i++) { if (to(sx, sz)) continue; const X = Math.abs(sx) > Math.abs(sz); if (X ? Math.abs(sz) > 2e-3 && to(0, sz) || to(sx, 0) : Math.abs(sx) > 2e-3 && to(sx, 0) || to(0, sz)) continue; let ok = false; for (const a of FAN) { for (const s of side > 0 ? [1, -1] : [-1, 1]) { const q = Math.cos(a), p = Math.sin(a) * s; if (to((sx * q - sz * p) * q, (sz * q + sx * p) * q)) { side = s; ok = true; break } } if (ok) break }
      // 正對著樹幹、攤位的角：兩旁有路就往那邊挪；整面都是牆就停下來
      if (!ok) { const l = Math.hypot(sx, sz), ux = sx / l, uz = sz / l; for (const w of PASS) { for (const s of side > 0 ? [1, -1] : [-1, 1]) { const a = -uz * s, b = ux * s; if (!free(P.x + a * w + ux * .55, P.z + b * w + uz * .55, r) || !free(P.x + a * w * .5, P.z + b * w * .5, r) || !to(a * l * .75, b * l * .75)) continue; side = s; ok = true; break } if (ok) break } } if (!ok) break }
    return Math.hypot(P.x - x0, P.z - z0) } let side = 1;
  // 站的地方突然蓋了房子、或被擠進東西裡：移到最近的空地
  function out() { for (let d = .5; d < 60; d += d < 6 ? .5 : 2) for (let k = 0; k < 16; k++) { const a = k * PI / 8 + d, x = P.x + Math.sin(a) * d, z = P.z + Math.cos(a) * d; if (d > 14 && inMap(cellAt(x), cellAt(z)) && !foot.cell(cellAt(x), cellAt(z))) foot.ready(x, z, 0); const y = foot.at(x, z); if (y == y && !foot.bad(x, z, y, R)) { P.x = x; P.z = z; P.y = P.ty = y; P.v = 0; return true } } return false }

  /* ---- 從哪裡開始：鏡頭附近最近的人行道 ---- */
  const firm = L => { for (const [x, z, yaw] of L) { foot.ready(x, z); const y = foot.at(x, z); if (y == y && !foot.bad(x, z, y, R)) return { x, z, y, yaw } } return null }, uphill = (x, z) => { const q = W.sim.terrain[ix(clamp(cellAt(x), 0, N - 1), clamp(cellAt(z), 0, N - 1))] == T.HILL && W.hills?.trail(x, z); return q ? firm([[q.x, q.z, q.yaw]]) : null };
  function start(x0, z0) {
    const s = W.sim, X = clamp(cellAt(x0), 0, N - 1), Z = clamp(cellAt(z0), 0, N - 1), L = [], fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw); for (let z = Math.max(1, Z - 60); z < Math.min(N - 1, Z + 61); z++) for (let x = Math.max(1, X - 60); x < Math.min(N - 1, X + 61); x++) { const i = ix(x, z), t = s.road[i]; if (t != 1 && t != 2 || s.elev?.[i] || W.bridgeAt(x, z)) continue; const m = W.roads.arms(x, z), v = m[0] && m[2] && !m[1] && !m[3] ? 0 : m[1] && m[3] && !m[0] && !m[2] ? 1 : -1; if (v < 0) continue; let shop = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (s.cellB[ix(x + a, z + b)]) shop++; L.push([Math.hypot(x - X, z - Z) - shop * .8, x, z, t, v]) } L.sort((a, b) => a[0] - b[0]);
    let spare = null; for (const [, x, z, t, v] of L.slice(0, 24)) { for (const d of [-1, 0, 1]) foot.ready(mid(x + (v ? d : 0)), mid(z + (v ? 0 : d)), 0); /* 先只看這一段路，兩旁的房子等選定了再做 */ const o = (HW[t] + 8) / 2; for (const al of [0, 2.5, -2.5, 5, -5]) for (const k of [1, -1]) { const a = mid(x) + (v ? al : k * o), b = mid(z) + (v ? k * o : al), y = foot.at(a, b); if (y != y || y > .22 || foot.bad(a, b, y, R)) continue; const clear = d => { let q = 0; while (q < 14 && !foot.bad(a + (v ? d * q * .6 : 0), b + (v ? 0 : d * q * .6), y, R)) q++; return q }; if (Math.max(clear(1), clear(-1)) < 13) { /* 一開始就走得出去：前面八公尺沒有樹擋著的先挑 */ spare ||= [a, b, y, v, clear(1) >= clear(-1) ? 1 : -1]; continue } const run = d => { let n = clear(d) < 13 ? -9 : 0; while (n < 9 && inMap(x + (v ? d * n : 0), z + (v ? 0 : d * n)) && s.road[ix(x + (v ? d * n : 0), z + (v ? 0 : d * n))]) n++; return n + (v ? fx : fz) * d * 2.5 }, d = run(1) >= run(-1) ? 1 : -1; return { x: a, z: b, y, yaw: v ? d * PI / 2 : d > 0 ? 0 : PI } } }
    if (spare) { const [a, b, y, v, d] = spare; return { x: a, z: b, y, yaw: v ? d * PI / 2 : d > 0 ? 0 : PI } }
    for (let r = 0; r < 50; r++) for (let k = -r; k <= r; k++) for (const [a, b] of r ? [[k, -r], [k, r], [-r, k], [r, k]] : [[0, 0]]) { const x = X + a, z = Z + b; if (!inMap(x, z) || s.terrain[ix(x, z)] || s.cellB[ix(x, z)]) continue; foot.ready(mid(x), mid(z)); const y = foot.at(mid(x), mid(z)); if (y == y && !foot.bad(mid(x), mid(z), y, R)) return { x: mid(x), z: mid(z), y, yaw: c.yaw + PI } } return null }

  /* ---- 走路與跑步 ---- */
  const turn = (e, k, dt) => e * (1 - Math.exp(-dt * k));
  function step(dt) {
    const m = Math.min(1, Math.hypot(I.x, I.y)), go1 = m > .08, k = kid() ? .86 : /^elder/.test(name) ? .82 : 1, run = I.run && go1; let want = go1 ? (run ? RUN : WALK * clamp(m * 1.1, .4, 1)) * k : 0;
    if (go1) { const e = wrap(V.yaw + PI - Math.atan2(I.x, I.y) - P.yaw), t = turn(e, P.v < 1 ? 14 : 10, dt), lim = (run ? 8 : 12) * dt, a = clamp(t, -lim, lim); P.yaw = wrap(P.yaw + a); P.w += (a / Math.max(dt, .004) - P.w) * (1 - Math.exp(-dt * 9)); want *= Math.abs(e) > 2 ? .12 : Math.max(.3, Math.cos(e * .75)) } else P.w *= Math.exp(-dt * 9);
    P.v += clamp(want - P.v, -16 * dt, (run ? 11 : 9) * dt); if (P.v < .02 && !want) P.v = 0; const L = P.v * dt, d = go(Math.sin(P.yaw) * L, Math.cos(P.yaw) * L, R), v = d / Math.max(dt, 1e-3); if (L > 1e-4 && d < L * .5) P.v = Math.max(P.v * (1 - dt * 6), Math.min(P.v, .8)); // 頂著牆：腳步慢下來
    const gt = v < .18 ? 0 : v < 3.4 * k ? clamp(.55 + v / k * .19, .6, 1.08) : 1.6; P.g += (gt - P.g) * (1 - Math.exp(-dt * (gt ? 8 : 11))); P.ph += d / (who.s * lerp(2.3, 3.9, ss(1.1, 1.55, P.g))) * 6.283; P.roll += (clamp(P.w * P.v * .012, -.13, .13) - P.roll) * (1 - Math.exp(-dt * 7)); P.kmh = v * 3.6; settle(dt) }
  function settle(dt) { const y = foot.at(P.x, P.z); if (y == y) P.ty = y; P.y += (P.ty - P.y) * (1 - Math.exp(-dt * 16)) }

  /* ---- 騎車：前推加油、後拉煞車，左右是龍頭 ---- */
  function drive(dt) {
    const s = W.sim, i = ix(clamp(cellAt(P.x), 0, N - 1), clamp(cellAt(P.z), 0, N - 1)), y0 = foot.at(P.x, P.z), k = kid(); road = !!s.road[i] && y0 - W.roadY(P.x, P.z) < .1; const top = (road ? k ? 5.6 : ROAD : k ? 3.6 : OFF) * (I.run && !k ? 1.15 : 1), gas = I.brake ? 0 : Math.max(0, I.y), stop = I.brake || I.y < -.15;
    if (stop) P.v = P.v > .25 ? Math.max(0, P.v - (I.brake ? 13 : 4 + 9 * -I.y) * dt) : I.brake ? 0 : Math.max(-1.7, P.v - 3 * dt); else if (gas > .08) { const t = top * clamp(gas * 1.15, .3, 1); P.v += P.v < t ? (k ? 2.6 : 5.4) * (1 - Math.max(0, P.v) / (top * 1.35)) * dt : -Math.min(P.v - t, 6 * dt) } else P.v -= Math.sign(P.v) * Math.min(Math.abs(P.v), 2.4 * dt); if (P.v > top) P.v -= Math.min(P.v - top, 9 * dt);
    const st = Math.sign(I.x) * Math.abs(I.x) ** 1.3; P.st = (P.st || 0) + (st - (P.st || 0)) * (1 - Math.exp(-dt * (Math.abs(st) > .1 ? 5.5 : 9))); const av = Math.abs(P.v), w = -P.st * Math.min(1.9, 6.6 / Math.max(av, 2)) * Math.max(ss(0, 1.6, av), Math.abs(st) > .2 ? .42 : 0) /* 停著也能牽著車慢慢轉頭 */ * (P.v < -.3 ? -1 : 1); P.w = w; P.yaw = wrap(P.yaw + w * dt);
    const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), L = P.v * dt, x0 = P.x, z0 = P.z, d = go(fx * L, fz * L, RB); if (Math.abs(L) > 1e-4 && d < Math.abs(L) * .985) { const mv = Math.atan2(P.x - x0, P.z - z0); P.v *= Math.max(0, 1 - dt * (d < Math.abs(L) * .4 ? 9 : 2.4)); if (d > .004 && P.v > .4) P.yaw = wrap(P.yaw + clamp(wrap(mv - P.yaw), -.9, .9) * Math.min(1, dt * 5)); if (gas && d < L * .3) { stuck = foot.bad(P.x, P.z, P.ty, RB); let s = 0; for (const a of [.6, 1.1, 1.6, 2.2]) { for (const q of side > 0 ? [1, -1] : [-1, 1]) if (free(P.x + Math.sin(P.yaw + a * q) * .5, P.z + Math.cos(P.yaw + a * q) * .5, RB)) { s = side = q; break } if (s) break } P.yaw = wrap(P.yaw + s * 1.7 * dt) } } // 擦到牆：車頭順著牆轉過去；正對著牆加油，就往空的那一邊慢慢轉
    settle(dt); P.kmh = d / Math.max(dt, 1e-3) * 3.6; const yf = foot.at(P.x + fx * .7, P.z + fz * .7), yb = foot.at(P.x - fx * .7, P.z - fz * .7), tip = yf == yf && yb == yb ? clamp(Math.atan2(yf - yb, 1.4), -.4, .4) : 0; B.tip += (-0 + tip - B.tip) * (1 - Math.exp(-dt * 9)); B.lean += (clamp(Math.atan(av * w / 9.8) * .78, -.46, .46) - B.lean) * (1 - Math.exp(-dt * 6.5)); B.st = P.st * -.42 * (1 - ss(4, 13, av) * .8); B.x = P.x; B.y = P.y; B.z = P.z; B.yaw = P.yaw; const wr = k ? .34 * size() : .3; B.roll = (B.roll + P.v * dt / wr) % 6.28319; P.g = 0; P.ph = k ? (P.ph + Math.abs(P.v) * dt / wr * .5) % 6.28319 : 0; P.roll = B.lean }
  function mount() {
    if (!on || intro) return false; if (ride) { // 下車：站到車子左邊，站不下就換右邊、後面
      ride = false; const s = Math.sin(P.yaw), k = Math.cos(P.yaw), x = P.x, z = P.z; for (const [f, l] of [[0, .95], [0, -.95], [-1.7, 0], [0, 1.3], [1.7, 0]]) { const a = x + s * f + k * l, b = z + k * f - s * l, y = foot.at(a, b); if (y == y && !foot.bad(a, b, P.ty, R)) { P.x = a; P.z = b; break } } B.lean = 0; B.st = 0; P.v = P.w = P.st = P.roll = 0; P.g = 0; hood(); swap = .3; return true }
    if (!(foot.bad(P.x, P.z, P.ty, RB) < 6)) return false; if (B.on && Math.hypot(B.x - P.x, B.z - P.z) < 4.5 && foot.bad(B.x, B.z, P.ty, RB) < 6) { P.x = B.x; P.z = B.z; P.yaw = B.yaw } B.on = true; B.x = P.x; B.y = P.y; B.z = P.z; B.yaw = P.yaw; B.tip = B.lean = B.st = 0; ride = true; P.v = 0; P.st = P.w = P.roll = 0; hood(); swap = .3; return true }

  /* ---- 和路上的人車相處 ---- */
  function crowd(dt) {
    for (const v of near) if (!ride && inCar(v, P.x, P.z, R * .7)) { const s = Math.sin(v.yaw), k = Math.cos(v.yaw), l = (P.x - v.x) * k - (P.z - v.z) * s, q = (l < 0 ? -1 : 1) * 3.2 * dt; go(k * q, -s * q, R) } // 車子靠過來：往旁邊讓
    if (W.parade?.on && !ride) W.parade.nudge(P, (a, b) => go(a, b, R), dt);
    for (const p of W.people.Q) { const dx = p.px - P.x, dz = p.pz - P.z, d = Math.hypot(dx, dz); if (d > 1.5 || d < .01) continue; const n = [[0, 1], [1, 0], [0, -1], [-1, 0]][p.side], s = dx * n[0] + dz * n[1]; p.o += (s < 0 ? -1 : 1) * dt * 1.5 * (1.5 - d) * (Math.abs(p.o) < 8 ? 1 : 0); if (d < .62 && !ride) go(-dx / d * dt * 1.4, -dz / d * dt * 1.4, R) } }
  // 車流來問：玩家在這台車前面幾公尺（world-traffic.js）。沒擋到就回很大的數字
  function ahead(v) { if (!on || v.yaw === undefined) return 1e3; const dx = P.x - v.x, dz = P.z - v.z; if (dx * dx + dz * dz > 1500 || Math.abs(v.y - P.y) > 2.4) return 1e3; const s = Math.sin(v.yaw), k = Math.cos(v.yaw), f = dx * s + dz * k, G = W.traffic.G[v.k]; if (f < G.z1 * .5 || Math.abs(dx * k - dz * s) > G.w + (ride ? .75 : .6)) return 1e3; api.pace = Math.max(0, P.v * Math.cos(P.yaw - v.yaw)); return Math.max(.05, f - G.len / 2 - (ride ? 1.2 : .4)) }
  // 路人剛好擋在鏡頭和玩家中間：先不畫他
  function hides(x, z) { const dx = P.x - D.ex, dz = P.z - D.ez, l = dx * dx + dz * dz, X = x - D.ex, Z = z - D.ez; if (l < .5) return X * X + Z * Z < .7; const t = (X * dx + Z * dz) / l; return t > -.25 && t < .86 && Math.abs(X * dz - Z * dx) / Math.sqrt(l) < .62 }
  const swallows = v => !V.eye && v.yaw !== undefined && D.ey < v.y + W.traffic.G[v.k].h + .4 && D.ey > v.y - 1 && inCar(v, D.ex, D.ez, .45); // 鏡頭鑽進後面那台車裡：這台先不畫
  // 晚上的車燈（world-traffic.js 畫車燈的時候一起放進去）
  function lamp(Q, A, n, lit) { if (!on || !B.on || !ride || !lit || kid()) return n; const s = Math.sin(B.yaw), k = Math.cos(B.yaw), l = Math.sin(B.lean); if (!V.eye) Q.add(B.x + s * .86 + k * l * 1.2, B.y + 1.23, B.z + k * .86 - s * l * 1.2, .9, 1, 0, 0, 1.2, 1.1, .9); Q.add(B.x - s * 1.27 + k * l * .9, B.y + .9, B.z - k * 1.27 - s * l * .9, 1, 1, 0, 0, P.v < 1 || I.brake || I.y < -.15 ? 1.6 : .8, .06, .03); if (n < 1000) A.set([B.x + s * .9, B.y, B.z + k * .9, B.yaw], n++ * 4); return n }

  /* ---- 鏡頭：背後稍高，會自己慢慢轉回背後；碰到房子就拉近 ---- */
  function view(dt) {
    const s = size(), up = cam.cam.aspect < .8, eye = V.eye, k = kid(); V.idle += dt; const base = eye ? .04 : ride ? .15 : .16, e = wrap(P.yaw + PI - V.yaw), mv = P.v > .5 || ride && P.v < -.4;
    if (mv && V.idle > (ride ? .9 : 1.5)) { if (ride) V.yaw = wrap(V.yaw + turn(e, 2.6, dt)); else if (!eye && !(I.y < -.3)) V.yaw = wrap(V.yaw + Math.sin(e) * .62 * dt * Math.min(1, V.idle - 1.5)); V.p += turn(base - V.p, ride ? 1.2 : .7, dt) }
    V.p = clamp(V.p, eye ? -1 : -.32, eye ? .95 : 1.15); const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), h = (ride ? k ? s * 1.4 : SEAT + .45 : s * 1.32) * (up || api.low ? .84 : 1), q = dt ? 1 - Math.exp(-dt * (ride ? 13 : 16) * (swap > 0 ? .5 : 1)) : 1; swap = Math.max(0, swap - dt); V.x += (P.x - V.x) * q; V.z += (P.z - V.z) * q; V.y += (P.y + h - V.y) * (dt ? 1 - Math.exp(-dt * 11) : 1);
    const f0 = (eye ? up ? 72 : 60 : up ? 60 : 48) + (ride ? ss(3, 15, P.v) * 8 : ss(3, 6, P.v) * 3); V.f += (f0 - V.f) * (dt ? 1 - Math.exp(-dt * 5) : 1); const cp = Math.cos(V.p), sp = Math.sin(V.p), sy = Math.sin(V.yaw), cy = Math.cos(V.yaw);
    if (eye) { const b = ride ? 0 : Math.cos(P.ph * 2) * .028 * Math.min(1, P.g), H = ride ? k ? s * 1.62 : SEAT + (1.665 - .9) * s : s * 1.63, o = ride ? k ? .1 : SITZ + .3 : .1; D.ex = P.x + fx * o + Math.cos(P.yaw) * Math.sin(B.lean * +ride) * .5; D.ey = P.y + H + b; D.ez = P.z + fz * o - Math.sin(P.yaw) * Math.sin(B.lean * +ride) * .5; D.ax = D.ex - sy * cp * 20; D.ay = D.ey - sp * 20; D.az = D.ez - cy * cp * 20; D.near = .16; V.d = 0 }
    else { const far = (ride ? k ? 5.4 : 6.2 + ss(2, 15, P.v) * 1.6 : 5.5 + ss(3, 6, P.v) * .6) * (up ? 1.22 : 1) * V.zoom; let t = .35; const hit = r => foot.solid(V.x + sy * cp * r, V.y + sp * r, V.z + cy * cp * r) || r > .8 && (foot.solid(V.x + sy * cp * r + cy * .24, V.y + sp * r, V.z + cy * cp * r - sy * .24) || foot.solid(V.x + sy * cp * r - cy * .24, V.y + sp * r, V.z + cy * cp * r + sy * .24)); while (t < far && !hit(t + .3)) t += .16; const d = Math.min(t, far); V.d += (d - V.d) * (dt ? 1 - Math.exp(-dt * (d < V.d ? 26 : 3.2)) : 1);
      D.ex = V.x + sy * cp * V.d; D.ey = V.y + sp * V.d; D.ez = V.z + cy * cp * V.d; D.ax = V.x; D.ay = V.y; D.az = V.z; D.near = V.d < 2 ? .12 : 0 }
    if (intro) { const o = intro, t = Math.min(1, o.t += dt / o.sec), z = t * t * t * (t * (t * 6 - 15) + 10), h1 = ss(0, .78, t), a1 = ss(0, .7, t), X = D.ex, Y = D.ey, Z = D.ez; D.ex = lerp(o.E.x, X, h1); D.ez = lerp(o.E.z, Z, h1); D.ey = lerp(o.E.y, Y, z); D.ax = lerp(o.A.x, D.ax, a1); D.ay = lerp(o.A.y, D.ay, a1); D.az = lerp(o.A.z, D.az, a1); D.near = 0; const l = Math.hypot(D.ex - D.ax, D.ez - D.az); if (l < 2.2) { D.ex = D.ax + (D.ex - D.ax) / (l || 1) * 2.2 + (l ? 0 : sy * 2.2); D.ez = D.az + (D.ez - D.az) / (l || 1) * 2.2 + (l ? 0 : cy * 2.2) } if (t >= 1) intro = null }
    c.x = g.x = clamp(P.x, -HALF, HALF); c.z = g.z = clamp(P.z, -HALF, HALF); c.y = g.y = 0; c.yaw = g.yaw = V.yaw; c.p = g.p = 6 * DEG; c.d = g.d = 24; c.f = g.f = intro ? lerp(intro.f, V.f, ss(.1, 1, intro.t)) : V.f; cam.place(dt); // 其他模組看 c.d 決定要畫多細
    const veil = materials.uniforms.uVeil; if (veil) veil.value = eye || intro && intro.t < .5 ? 1.1 : Math.max(.8, V.d - .5) } // 擋在鏡頭和人中間的樹葉變透明

  /* ---- 現在走到哪裡旁邊 ---- */
  function look() {
    const s = W.sim, X = cellAt(P.x), Z = cellAt(P.z), a = V.eye ? V.yaw + PI : P.yaw, fx = Math.sin(a), fz = Math.cos(a), had = new Set; let best = null, bs = 6.6; if (!inMap(X, Z)) return null; const i = ix(X, Z);
    for (let z = Math.max(0, Z - 2); z <= Math.min(N - 1, Z + 2); z++) for (let x = Math.max(0, X - 2); x <= Math.min(N - 1, X + 2); x++) { const id = s.cellB[ix(x, z)]; if (!id || had.has(id)) continue; had.add(id); const b = s.buildings.get(id); if (!b) continue; const x0 = b.x * CELL - HALF, z0 = b.z * CELL - HALF, dx = clamp(P.x, x0, x0 + b.w * CELL) - P.x, dz = clamp(P.z, z0, z0 + b.d * CELL) - P.z, d = Math.hypot(dx, dz), q = d < .05 ? -9 : d + (1 - (dx * fx + dz * fz) / d) * 2.2 - (seen?.b === b ? .8 : 0); if (q < bs) { bs = q; best = { k: 'b' + id, b, x: b.x, z: b.z, inside: d < .05 } } }
    if (best) return best; if (s.stAt?.[i]) return { k: 's' + s.stAt[i], x: X, z: Z }; { const h = W.hills?.here(P.x, P.z); if (h) return h } if (W.mega?.R.bank && s.terrain[i] == T.WATER && !s.road[i] && P.y > .15 && P.y < .8) return { k: 'bank' }; for (const [p, q] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (inMap(X + p, Z + q) && s.farm?.[ix(X + p, Z + q)]) return { k: 'f' + s.farm[ix(X + p, Z + q)], farm: s.farm[ix(X + p, Z + q)] }; if (W.bridgeAt(X, Z)) return { k: 'br' }; if (s.trees[i] && s.terrain[i] == T.HILL) return { k: 'hill' }; return null }

  /* ---- 搭車：人先收起來，鏡頭交給跟拍（world-shot.js）；下車時站到最近的人行道 ---- */
  const LAND = { wheel: 1, amuse: 1, zoo: 1 }; let ab = null; // 遊樂設施：從哪裡上去就從哪裡下來
  function drop() { const L = W.people?.extra, i = L ? L.indexOf(args) : -1; if (i >= 0) L.splice(i, 1); args = null; ride = false; B.on = false; for (const k in mesh) mesh[k].visible = false; near.length = 0; const v = materials.uniforms.uVeil; if (v) v.value = 0 }
  function board(k) { if (!on || ab || intro) return false; const o = W.shot.nearest(k, P.x, P.z); if (!o) return false; ab = { k, x: P.x, z: P.z, t: 0, still: 0, bell: false }; drop(); W.shot.follow(k, o); W.shot.set('ride'); return true }
  // 按鈴：遊樂設施馬上下來；公車、捷運、渡輪等它停好。等太久就直接讓你下去
  function bell() { if (ab) { ab.bell = true; ab.wait = 0 } }
  function alight() { const a = ab, s = W.shot.at, x = LAND[a.k] ? a.x : s.x, z = LAND[a.k] ? a.z : s.z, q = a.k == 'gondola' && firm(W.hills.gate(x, z)) || start(x, z) || start(a.x, a.z); ab = null; W.shot.free(); if (!q) return api.end(true); foot.ready(q.x, q.z); cam.setFree({ own: true, orbit: false, drive: D, min: 3 }); Object.assign(P, { x: q.x, y: q.y, ty: q.y, z: q.z, yaw: q.yaw, v: 0, g: 0, w: 0, roll: 0, st: 0, ph: 0, kmh: 0 }); Object.assign(I, { x: 0, y: 0, run: false, brake: false }); Object.assign(V, { yaw: wrap(q.yaw + PI), p: .16, idle: 9, x: P.x, y: P.y + size() * 1.32, z: P.z, d: 4 }); seen = null; seenT = 9; swap = 0; view(0); args = [who, P.x, P.y, P.z, P.yaw, 0, 0]; W.people.extra.push(args); api.landed = a.k }
  function aboard(dt) { if (!W.shot.sub) return alight(); ab.t += dt; const v = W.shot.at.v; ab.still = v < (ab.k == 'gondola' ? .75 : .35) ? ab.still + dt : 0; if (ab.bell) { ab.wait += dt; if (LAND[ab.k] || ab.still > .5 && ab.wait > .4 || ab.wait > (ab.k == 'gondola' ? 400 : 40)) alight() } }

  const api = {
    board, bell, landed: '', pace: 0, low: false, I, P, B, V, foot, ahead, hides, swallows, lamp, walkIn, get on() { return on && !ab }, get live() { return on }, get aboard() { return ab }, get ride() { return ride }, get who() { return name }, get kid() { return kid() }, get busy() { return !!intro }, get road() { return road }, get place() { return seen },
    // 從現在看的地方降到街上；calm：不要動畫
    begin({ who: n, calm } = {}) {
      if (on || !W.people) return false; const E = cam.cam.position.clone(), A = E.clone().add(cam.cam.getWorldDirection(new THREE.Vector3).multiplyScalar(Math.max(60, c.d))), f = c.f; foot.reset(); const q = uphill(c.x, c.z) || start(c.x, c.z); if (!q) return false; foot.ready(q.x, q.z); W.shot.begin(); on = true; ride = false; B.on = false; B.col = lin(PAINT[Math.random() * PAINT.length | 0]); Object.assign(P, { x: q.x, y: q.y, ty: q.y, z: q.z, yaw: q.yaw, v: 0, g: 0, w: 0, roll: 0, st: 0, ph: 0, kmh: 0 }); Object.assign(I, { x: 0, y: 0, run: false, brake: false }); dress(n || name); Object.assign(V, { yaw: wrap(q.yaw + PI), p: .16, zoom: 1, idle: 9, x: P.x, y: P.y + size() * 1.32, z: P.z, f: 48, eye: false }); seen = null; seenT = 9; swap = 0;
      intro = calm ? null : { E, A, f, t: 0, sec: clamp(1.7 + E.y / 420, 1.9, 3.4) }; cam.setFree({ own: true, orbit: false, drive: D, min: 3 }); V.d = 4; view(0); args = [who, P.x, P.y, P.z, P.yaw, 0, 0]; W.people.extra.push(args); return true },
    end(calm) { if (!on) return; if (ab) { ab = null; W.shot.free(); calm = true } on = false; ride = false; for (const k in mesh) mesh[k].visible = false; const L = W.people?.extra, i = L ? L.indexOf(args) : -1; if (i >= 0) L.splice(i, 1); args = null; intro = null; near.length = 0; foot.reset(); const v = materials.uniforms.uVeil; if (v) v.value = 0; const was = W.shot.on, yaw = V.yaw, x = P.x, z = P.z; W.shot.end(); if (!was || calm) return; Object.assign(c, { x, z, y: 0, d: 20, yaw: g.yaw + wrap(yaw - g.yaw), p: 20 * DEG }); cam.put({}, false) /* 從街上升回原來看的地方 */ },
    dress(n) { if (on && n) { dress(n); if (ab) return; if (args) args[0] = who; if (ride && B.on) park() } }, mount, turn(dx, dy) { if (ab) return W.shot.turn(dx, dy); V.yaw = wrap(V.yaw - dx); V.p += dy; V.idle = 0 }, zoom(k) { V.zoom = clamp(V.zoom * k, .62, 1.9) }, eye(v = !V.eye) { V.eye = v; if (v) { V.yaw = wrap(P.yaw + PI); V.p = .04 } else { V.p = .16; V.d = 1.2 } V.idle = 9 },
    kinds: () => WHO, warp(x, z, yaw) { foot.ready(x, z); const y = foot.at(x, z); if (y != y) return false; Object.assign(P, { x, z, y, ty: y, v: 0 }); if (yaw != null) { P.yaw = yaw; V.yaw = wrap(yaw + PI) } V.x = x; V.z = z; if (ride) Object.assign(B, { x, y, z, yaw: P.yaw }); intro = null; return true }, // 測試與截圖用
    update(dt) {
      if (!on) return; if (!W.shot.on) return api.end(true); /* 換了一座城市 */ dt = Math.min(.1, dt); if (ab) return aboard(dt); const f = ride ? 1.4 : .8; foot.tick(dt, P.x, P.z, Math.sin(P.yaw) * P.v * f, Math.cos(P.yaw) * P.v * f, W.quality == 'low' ? 2.5 : 3.5); cars(); if (intro) { I.x = I.y = 0 } if (ride) drive(dt); else step(dt); crowd(dt); view(dt); park();
      const hide = V.eye || V.d < .95 && !intro; args[1] = P.x; args[2] = P.y; args[3] = P.z; args[4] = P.yaw; args[5] = P.ph; args[6] = P.g; args[7] = 0; args[8] = W.wx?.rain > .1 ? 0 : undefined; /* 下雨：手上空出來撐傘 */ args[9] = hide ? 0 : 1; args[10] = ride ? 0 : P.roll;
      if (ride) { const s = size(), sn = Math.sin(P.yaw), cs = Math.cos(P.yaw), k = kid(), h = k ? .08 * s : SEAT - .48 * s, a = B.lean, o = k ? -.22 * s : SITZ + B.tip * -h; args[1] = P.x + sn * o + cs * Math.sin(a) * h; args[2] = P.y + Math.cos(a) * h + Math.sin(B.tip) * o; args[3] = P.z + cs * o - sn * Math.sin(a) * h; args[7] = k ? 0 : 1; args[8] = k ? 6 : 9; args[10] = a }
      if (hide) args[2] = -99; /* 自己的眼睛看不到自己 */ if ((seenT += dt) > .22) { seenT = 0; const q = look(); if (q?.k !== seen?.k) { seen = q; api.onPlace?.(q) } } } };
  return api }
