// 纜車的樣子：鋼索、支柱、站裡的機械、車廂。車廂進站減速、跟著大轉輪繞半圈、出站再加速；坐在裡面的人、月台上排隊的人。
// 線怎麼拉、支柱立在哪裡由 sim-hills.js 算好。每一台車的位置只跟時間有關（先把繞一圈的時刻表算好），所以不會追撞。只是畫面，不影響模擬。
import * as THREE from 'three';
import { getProp, Kit, materials } from './models.js';
import { ROPE } from './hills-way.js';
import { pylon, CAB, DK } from './models-hills.js';
import { clamp, lerp, lin, hash } from './world-util.js';
import { husk } from './world-warm.js';
const PI = Math.PI, V = 5.2, V0 = .55, ACC = 1.35, R = ROPE.gauge / 2, DT = .25, GAP = 13, CAP = { low: 26, mid: 46, high: 72, ultra: 90 }; // V 線上每秒幾公尺、V0 站裡繞圈的速度、GAP 每隔幾秒一台、CAP 全部最多幾台

export function createGondola(W, { mesh, free }) {
  const { sim, scene, u } = W; let L = [], heads = null, qual = '', run = 1, clock = 0, seen = false;
  // 一條線繞一圈：先走去、繞 B 站、走回來、繞 A 站。每隔 .25 秒記一次 [x, y, z, 朝哪裡, 線上走了多遠]
  function table(l) {
    const h0 = ROPE.hub, h1 = l.L - ROPE.hub, y = s => s < l.s0 ? l.A.y + ROPE.y : s > l.s1 ? l.B.y + ROPE.y : l.y(s), P = [], add = (s, e, yaw, k) => { const [x, z] = l.P(s, e); P.push([x, y(s), z, yaw, k]) }, yaw = Math.atan2(l.ux, l.uz), n = Math.ceil((h1 - h0) / 1); // e：往右手邊偏幾公尺；去程、回程都靠右走
    for (let i = 0; i <= n; i++) add(lerp(h0, h1, i / n), R, yaw, 0); for (let i = 1; i < 12; i++) { const a = i / 12 * PI; add(h1 + Math.sin(a) * R, Math.cos(a) * R, yaw + a, 1) } for (let i = 0; i <= n; i++) add(lerp(h1, h0, i / n), -R, yaw + PI, 0); for (let i = 1; i < 12; i++) { const a = i / 12 * PI; add(h0 - Math.sin(a) * R, -Math.cos(a) * R, yaw + PI + a, 1) } P.push([...P[0].slice(0, 3), yaw + 2 * PI, 0]);
    // 每一段的速度：離出口越近越快，進站反過來
    const D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2])); const len = D[D.length - 1], a1 = D[n], b0 = D[n + 12], b1 = D[n * 2 + 12], v = d => { const free = d < a1 ? Math.min(d, a1 - d) : d > b0 && d < b1 ? Math.min(d - b0, b1 - d) : 0; return Math.min(V, Math.sqrt(V0 * V0 + 2 * ACC * Math.max(0, free - 1.2))) }, T = []; let d = 0, i = 0; while (d < len) { while (i < D.length - 2 && D[i + 1] < d) i++; const f = clamp((d - D[i]) / Math.max(1e-6, D[i + 1] - D[i]), 0, 1), p = P[i], q = P[i + 1]; T.push([0, 1, 2, 3].map(j => lerp(p[j], q[j], f)).concat(v(d), d)); d += v(d + v(d) * DT / 2) * DT }
    const o = new Float32Array(T.length * 6); T.forEach((t, k) => o.set(t, k * 6)); return { T: o, n: T.length, len, stopB: a1, stopA: b1 } }
  const cabs = l => Math.max(2, Math.min(l.want, 40));
  function sync(net) {
    for (const l of L) free(l.m); const old = L; L = net.lines.map((l, i) => { const k = new Kit(false, .5), [ox, oz] = l.P(l.L / 2), yaw = Math.atan2(l.ux, l.uz); for (const t of l.T) { const [x, z] = l.P(t.s); k.at(x - ox, t.g, z - oz, yaw, () => pylon(k, t.h, t.a, l.col)) } const e = { ...l, i, id: l.a.id + '_' + l.b.id, yaw, col3: lin(l.col), tb: table(l), m: mesh(k, ox, 0, oz), ox, oz, C: [] }; const was = old.find(o => o.id === e.id); e.ph = was ? was.ph * was.tb.n / e.tb.n : 0; return e });
    ropes(); hoods(net); share() }
  // 鋼索：上下兩條，站裡接到轉輪
  function ropes() { W.lines?.rope(L.map(l => [R, -R].map(e => { const o = [], n = Math.ceil((l.L - 2 * ROPE.hub) / 4); for (let i = 0; i <= n; i++) { const s = lerp(ROPE.hub, l.L - ROPE.hub, i / n), [x, z] = l.P(s, e); o.push([x, s < l.s0 ? l.A.y + ROPE.y : s > l.s1 ? l.B.y + ROPE.y : l.y(s), z]) } return o })).flat()) }
  const inst = (geo, n) => { const m = new THREE.InstancedMesh(geo, materials.prop, n); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.customDepthMaterial = materials.propDepth; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.frustumCulled = false; m.count = 0; m.visible = false; scene.add(m); return m }, drop = m => { if (m) { scene.remove(m); m.dispose() } };
  const m4 = new THREE.Matrix4, q4 = new THREE.Quaternion, eu = new THREE.Euler(0, 0, 0, 'YXZ'), v3 = new THREE.Vector3, one = new THREE.Vector3(1, 1, 1);
  // 站裡的機械：每條線的兩頭各一組，朝著對面
  let H = []; function hoods(net) { H = []; for (const l of L) H.push({ p: l.A, yaw: l.yaw, l }, { p: l.B, yaw: l.yaw + PI, l }); for (const s of net.stations) if (!s.lines.length) H.push({ p: s.p, yaw: s.p.a, l: null }); if (!H.length) { drop(heads?.[0]); drop(heads?.[1]); heads = null; return } if (!heads || heads[0].instanceMatrix.count < H.length) { drop(heads?.[0]); drop(heads?.[1]); const P = getProp('gdhead'); heads = [inst(P.geo, H.length + 6), inst(P.lod, H.length + 6)] } seen = false }
  function drawHoods() { if (!heads) return; const e = W.cam.cam.position, far = W.q.prop * 1.6, n = [0, 0]; for (const h of H) { const k = Math.hypot(h.p.cx - e.x, e.y - h.p.y, h.p.cz - e.z) > far ? 1 : 0, m = heads[k]; q4.setFromEuler(eu.set(0, h.yaw, 0)); m.setMatrixAt(n[k], m4.compose(v3.set(h.p.cx, h.p.y, h.p.cz), q4, one)); m.instanceColor.setXYZ(n[k]++, ...(h.l?.col3 || [.62, .66, .68])) } heads.forEach((m, k) => { m.count = n[k]; m.visible = n[k] > 0 && !W.layer; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true }) }
  // 每條線幾台車：照長度，全部加起來不超過上限
  function share() { qual = W.quality; const cap = CAP[qual] || 40; for (const l of L) l.want = Math.max(2, Math.round(l.tb.n * DT / GAP)); let sum = L.reduce((s, l) => s + l.want, 0); while (sum > cap) { const l = L.reduce((a, b) => b.want > a.want ? b : a); if (l.want < 3) break; l.want--; sum-- } for (const l of L) { const n = l.want; l.C = Array.from({ length: n }, (_, i) => l.C?.[i] || { on: true, pax: null, sw: 0, id: i }) } }
  const at = (l, t, o) => { const n = l.tb.n, f = ((t / DT) % n + n) % n, a = Math.floor(f), b = (a + 1) % n, k = f - a, T = l.tb.T; o.x = lerp(T[a * 6], T[b * 6], k); o.y = lerp(T[a * 6 + 1], T[b * 6 + 1], k); o.z = lerp(T[a * 6 + 2], T[b * 6 + 2], k); let da = T[b * 6 + 3] - T[a * 6 + 3]; if (b < a) da += 2 * PI; o.yaw = T[a * 6 + 3] + da * k; o.v = T[a * 6 + 4]; o.d = T[a * 6 + 5]; return o };

  /* ── 車廂 ── */
  let near = null, far = null; const mk = () => { const P = getProp('gdcab'); near = inst(P.geo, CAP.ultra); far = inst(P.lod, CAP.ultra) }, seat = () => { const h = W.light.hour, f = h < 6 || h > 23.4 ? 0 : h < 8 ? .3 : h < 17 ? .62 : h < 21 ? .72 : .35; return CAB.seats.map(() => Math.random() < f ? W.people?.dress(['man', 'girl', 'dress', 'lady', 'dad', 'kid', 'elder2', 'man2', 'kid2'][Math.random() * 9 | 0]) : null) };
  const O = {}; function draw(dt) {
    const c = W.cam.c, e = W.cam.cam.position, on = L.length && !W.layer && c.d < 2600, rn = W.q.prop * .62; if (!on) { if (near) near.visible = far.visible = false; return } if (!near) mk(); let a = 0, b = 0; const gust = W.wx?.gust || 0, w = u.uTime.value;
    for (const l of L) { const T = l.tb.n * DT, n = l.C.length, dead = l.tb.stopA; for (const k of l.C) { at(l, l.ph + k.id * T / n, O); /* 停駛的時候：車廂一台一台進站收起來，天氣好了再從站裡放出來 */ const inn = O.v < V0 + .1; if (inn && k.on !== run > 0) k.on = run > 0; if (inn && !k.was) k.pax = null; if (!inn && k.was) k.pax = null; k.was = inn; if (!k.on) { k.x = null; continue } const sway = (Math.sin(w * .9 + k.id * 2.1 + l.i) * .012 + Math.sin(w * 1.7 + k.id) * .006) * (O.v > 3 ? 1 + gust * 3.5 : .3); k.x = O.x; k.y = O.y; k.z = O.z; k.yaw = O.yaw; k.v = O.v; k.sway = sway; const d = Math.hypot(O.x - e.x, O.y - e.y, O.z - e.z), m = d < rn || W.shot?.sub?.cab === k ? near : far; q4.setFromEuler(eu.set(0, O.yaw, sway)); m.setMatrixAt(m === near ? a : b, m4.compose(v3.set(O.x, O.y, O.z), q4, one)); const s = k.id % 7 === 3 ? 1 : 0, q = l.col3; m.instanceColor.setXYZ(m === near ? a++ : b++, s ? 1 : q[0], s ? .98 : q[1], s ? .93 : q[2]) } }
    for (const [m, n] of [[near, a], [far, b]]) { m.count = n; m.visible = n > 0; if (!n) continue; for (const [t, z] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { t.clearUpdateRanges(); t.addUpdateRange(0, n * z); t.needsUpdate = true } } near.castShadow = c.d < 700; far.castShadow = c.d < 700 }

  /* ── 人：坐在車廂裡、在月台上排隊 ── */
  function people(dt, put) {
    const c = W.cam.c; if (!L.length || c.d > 430 || W.layer) return; const e = W.cam.cam.position, r = clamp(c.d, 90, 210); for (const l of L) for (const k of l.C) { if (!k.on || k.x == null || Math.hypot(k.x - e.x, k.y - e.y, k.z - e.z) > r) continue; k.pax ||= W.hills.net?.reach.has(l.a.id) ? seat() : CAB.seats.map(() => null); const cs = Math.cos(k.yaw), sn = Math.sin(k.yaw), mine = W.shot?.on && W.shot.eye && W.shot.sub?.cab === k; CAB.seats.forEach(([sx, sz, ry], i) => { const w = k.pax[i]; if (!w || mine && i < 2) return; const sy = -ROPE.drop + .1, X = sx + k.sway * sy * -1; put(w, k.x + X * cs + sz * sn, k.y + sy, k.z - X * sn + sz * cs, k.yaw + ry, 0, 0, 1, 0) }) }
    const h = W.light.hour, f = run <= 0 ? 0 : h < 6 || h > 23 ? 0 : h < 8 ? .4 : h < 21 ? 1 : .5; for (const q of H) { if (!q.l || Math.hypot(q.p.cx - c.x, q.p.cz - c.z) > 170 || !W.hills.net?.reach.has(q.l.a.id)) continue; q.P ||= Array.from({ length: 9 }, (_, i) => ({ w: W.people.dress(['man', 'girl', 'lady', 'dad', 'kid', 'elder2', 'dress', 'man2', 'kid2'][(i * 4 + q.p.x) % 9]), h: hash(q.p.x + i, q.p.z, 7) })); const cs = Math.cos(q.yaw), sn = Math.sin(q.yaw); q.P.forEach((p, i) => { if (p.h > f * .9) return; const x = -(R + 1.75 + (i % 3) * .25), z = ROPE.hub - .6 + i * .72; put(p.w, q.p.cx + x * cs + z * sn, q.p.y + DK + .02, q.p.cz - x * sn + z * cs, q.yaw + (i ? PI : 1.2) + (p.h - .5) * .6, i * 1.7, 0) }) } }

  // 跟拍：車廂不多，每一台都可以跟
  const list = () => L.flatMap(l => l.C.filter(k => k.on && k.x != null).map(k => ({ id: l.id + ':' + k.id, x: k.x, z: k.z, i: 0, cab: k, name: l.name }))), find = id => { const [a, b] = ('' + id).split(':'), l = L.find(l => l.id === a); return l && l.C[+b] ? [l, l.C[+b]] : null };
  return {
    sync, people, list, get lines() { return L }, get count() { return L.reduce((s, l) => s + l.C.length, 0) }, get run() { return run }, warm: () => [husk(materials.prop, { inst: 1, color: 1, depth: materials.propDepth })],
    shut: id => { const q = find(id); return !q || !q[1].on },
    // 座位：第 0 段在車廂裡（眼睛的高度由 world-shot.js 加上去）；i 往後數幾段，一段四公尺，用來從後面看
    seat(id, i = 0, o = {}) { const q = find(id); if (!q || !q[1].on) return null; const [l, k] = q, T = l.tb.n * DT, t = l.ph + k.id * T / l.C.length; at(l, t, O); const v = Math.max(1, O.v); if (i) at(l, t - i * 4 / v, O); const fx = Math.sin(O.yaw), fz = Math.cos(O.yaw); return Object.assign(o, { x: O.x, y: O.y - ROPE.drop + .1, z: O.z, fx, fy: 0, fz, ux: 0, uy: 1, uz: 0, v: O.v }) },
    update(dt, speed) {
      if (!L.length) { if (heads && (W.frames % 20 === 0 || !seen)) { seen = true; drawHoods() } if (near) near.visible = far.visible = false; return } if (qual !== W.quality) share(); const k = speed ? speed > 2 ? 1.7 : speed == 2 ? 1.3 : 1 : 0, d = Math.min(.1, dt) * k, h = W.light.hour; run = (W.wx?.gust || 0) > .72 || sim.hillOff?.() ? 0 : h > .6 && h < 5.4 ? 0 : 1; if (d) for (const l of L) l.ph = (l.ph + d) % (l.tb.n * DT); clock += d; draw(d); if (W.frames % 12 === 0 || !seen) { seen = true; drawHoods() } for (const l of L) l.m.visible = !W.layer },
    dispose() { for (const l of L) free(l.m); drop(near); drop(far); drop(heads?.[0]); drop(heads?.[1]); L = [] } } }
