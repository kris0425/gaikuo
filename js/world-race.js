// 賽車場上跑的方程式賽車：六座賽車場（國際賽車場和五座照名賽道做的）共用。只有這裡會用到這四台車，一般馬路、停車場、附身都不會出現。
// 位置在 world-grand.js 照時刻算好，這裡把同一款車收在一起畫，依離鏡頭多遠換三種精細度，輪子跟著滾。
import * as THREE from 'three';
import { getVehicle, materials } from './models.js';
import { loadVehicles } from './models-veh.js';
import { clamp, lerp } from './world-util.js';

const mod = (a, b) => (a % b + b) % b, PI = Math.PI, KIND = ['f1a', 'f1d', 'f1c', 'f1b'], CAP = 16, NC = 8;
// 每一小段最快能開多快：先看彎度，再往回推煞車、往前推加速
const lap = (c, top) => { const { L, D } = c, n = L.length, v = [], ds = i => D[i % n + 1] - D[i % n]; for (let i = 0; i < n; i++) { const a = L[(i + n - 2) % n], b = L[i], c = L[(i + 2) % n], h = Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1]), r = Math.abs(Math.atan2(Math.sin(h), Math.cos(h))) / Math.hypot(c[0] - a[0], c[1] - a[1]) * 2; v.push(clamp(Math.sqrt(15 / (r + 1e-4)), 11, top)) }
  for (let k = 0; k < 2 * n; k++) { const i = (3 * n - 1 - k) % n; v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % n] ** 2 + 26 * ds(i))) } for (let k = 0; k < 2 * n; k++) { const i = k % n; v[(i + 1) % n] = Math.min(v[(i + 1) % n], Math.sqrt(v[i] ** 2 + 16 * ds(i))) }
  const t = [0]; for (let i = 0; i < n; i++) t.push(t[i] + ds(i) * 2 / (v[i] + v[(i + 1) % n])); return { t, v, T: t[n] } };
// 一條賽道：八輛車照著跑，各車快慢差一點點，所以會互相超車。c：{ L: [[x, z, y]…], D: 累計長度, len }
export const circuit = (c, stop, top = 52) => {
  const LAP = lap(c, top), { L, D, len } = c, n = L.length; const T = { track: c, caps: {}, make(r) { r.t = 0 },
    // 跑了 t 秒的位置（離起點幾公尺）；第 s 公尺在哪裡、多高、朝哪邊、上下坡多斜
    s(t) { const k = Math.floor(t / LAP.T); t -= k * LAP.T; let a = 0, b = LAP.t.length - 1; while (b - a > 1) { const m = a + b >> 1; if (LAP.t[m] <= t) a = m; else b = m } const u = (t - LAP.t[a]) / (LAP.t[b] - LAP.t[a]), v0 = LAP.v[a], v1 = LAP.v[b % n]; return k * len + lerp(D[a], D[b], u * (v0 + (v1 - v0) * u / 2) * 2 / (v0 + v1)) },
    at(s, o) { const P = s => { s = mod(s, len); let a = 0, b = n; while (b - a > 1) { const m = a + b >> 1; if (D[m] <= s) a = m; else b = m } const k = (s - D[a]) / (D[b] - D[a]), p = L[a], q = L[b % n]; return [lerp(p[0], q[0], k), lerp(p[1], q[1], k), lerp(p[2] || 0, q[2] || 0, k)] }, a = P(s - 2.6), b = P(s + 2.6), c = P(s), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, fx = (b[0] - a[0]) / l, fz = (b[1] - a[1]) / l; return [(a[0] + b[0] + c[0] * 2) / 4 + fz * o, (a[1] + b[1] + c[1] * 2) / 4 - fx * o, Math.atan2(fx, fz), (a[2] + b[2] + c[2] * 2) / 4, Math.atan2(b[2] - a[2], l)] },
    far(r, i) { return T.s(r.t + 600 - i * 1.15 + Math.sin(r.t * .043 + i * 2.1) * 1.5) },
    car(r, i, back = 0) { return T.at(T.far(r, i) - back, Math.sin(r.t * .19 + i * 1.7) * 1.9) },
    frame(r, dt, W, put, race) { if (stop(r) || W.wx?.gust > .7) r.t -= dt; for (let i = 0; i < NC; i++) { const [x, z, a, y, p] = T.car(r, i); race.add(r, KIND[i % 4], x, y + .18, z, a, p, T.far(r, i)) } },
    // 坐在第一輛車裡；i 是往後退幾公尺（跟在後面拍用）
    seat(r, W, o, i) { const [x, z, a, y, p] = T.car(r, 0, i), g = a + r.a, [X, Z] = r.out(x, z), c = Math.cos(p), s = Math.sin(p); return Object.assign(o, { x: X, y: y + .2, z: Z, fx: Math.sin(g) * c, fy: s, fz: Math.cos(g) * c, ux: -Math.sin(g) * s, uy: c, uz: -Math.cos(g) * s }) } }; return T };

export function createRace(W) {
  const M = {}, m4 = new THREE.Matrix4, eu = new THREE.Euler(0, 0, 0, 'YXZ'); let ready = 0, any = false;
  const mesh = g => { const o = new THREE.BufferGeometry; for (const a in g.attributes) o.setAttribute(a, g.attributes[a]); o.setIndex(g.index); const r = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3); r.setUsage(THREE.DynamicDrawUsage); o.setAttribute('aRoll', r); const m = new THREE.InstancedMesh(o, materials.vehicle, CAP); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3).fill(1), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial = materials.propDepth; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.count = 0; W.scene.add(m); return m };
  const load = () => { ready = 1; loadVehicles.race().then(() => { if (ready < 0) return; for (const k of KIND) { const v = getVehicle(k); M[k] = { wr: v.wr, m: [v.geo, v.mid, v.lod].map(mesh) } } ready = 2 }, () => { ready = 0 }) };
  return {
    begin() { any = false; if (ready == 2) for (const k of KIND) for (const m of M[k].m) m.count = 0 },
    add(r, k, x, y, z, yaw, pitch, far) { any = true; if (!ready) load(); if (ready != 2 || W.layer) return; const [X, Z] = r.out(x, z), e = W.cam.cam.position, d = Math.hypot(X - e.x, y - e.y, Z - e.z), vn = W.q.vnear, q = M[k], l = d < Math.max(34, vn * .24) ? 0 : d < vn ? 1 : 2, m = q.m[l], i = m.count; if (i >= CAP) return; m.count++; m4.makeRotationFromEuler(eu.set(-pitch, yaw + r.a, 0)).setPosition(X, y, Z).toArray(m.instanceMatrix.array, i * 16); const a = m.geometry.attributes.aRoll; a.array[i * 3] = far / q.wr % 6.28319; a.array[i * 3 + 1] = 0; a.array[i * 3 + 2] = 1 },
    end() { if (ready == 2) for (const k of KIND) for (const m of M[k].m) { m.visible = any && m.count > 0; if (m.visible) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aRoll.needsUpdate = true } } },
    get on() { return ready == 2 }, dispose() { ready = -1; for (const k in M) for (const m of M[k].m) { W.scene.remove(m); m.geometry.dispose(); m.dispose() } } } }
