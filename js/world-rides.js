// 會跑的遊樂設施：遊樂園的雲霄飛車、動物園的小火車。只有一兩列，每格直接算位置。
import * as THREE from 'three';
import { CELL, HALF } from './data.js';
import { getProp, materials } from './models.js';
import { COAST, ZOOLAP, track } from './models-fun.js';
import { clamp } from './world-util.js';

// 一條封閉的軌道：每 step 公尺一格，記位置、前方、上方、側邊
function lap(P, step) {
  const n = P.length, L = [0]; for (let i = 0; i < n; i++) { const a = P[i].p, b = P[(i + 1) % n].p; L.push(L[i] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])) } const len = L[n], N = Math.round(len / step), F = new Float32Array(N * 12); let j = 0;
  for (let i = 0; i < N; i++) { const s = i / N * len; while (L[j + 1] < s) j++; const q = (s - L[j]) / (L[j + 1] - L[j]), a = P[j], b = P[(j + 1) % n]; ['p', 't', 'u', 's'].forEach((k, m) => { for (let c = 0; c < 3; c++) F[i * 12 + m * 3 + c] = a[k][c] + (b[k][c] - a[k][c]) * q }) } return { F, N, len } }
// 排時刻：從停車點出發，走到每一段要花幾秒
function table(T, stop, speed) { const M = 600, t = new Float32Array(M + 1), y = s => T.F[(Math.floor((stop + s) / T.len * T.N) % T.N + T.N) % T.N * 12 + 1]; let v = 0; for (let i = 0; i < M; i++) { const s = (i + .5) / M * T.len; v = Math.max(.35, speed(s, y(s), T.len - s)); t[i + 1] = t[i] + T.len / M / v } return { t, M } }
const G2 = 19.6;
let made = null; const plans = () => { if (made) return made;
  const A = lap(COAST, .4), top = (() => { let b = 0; for (let i = 0; i < A.N; i++) if (A.F[i * 12 + 1] > A.F[b * 12 + 1]) b = i; return [b / A.N * A.len, A.F[b * 12 + 1]] })(), sa = 11, crest = top[0] - sa;
  // 飛車：慢慢爬到頂，之後靠高度換速度，進站前煞車
  const Z = lap(track(ZOOLAP, 6), .4), coast = table(A, sa, (s, y, d) => Math.min(Math.sqrt(1.4 * s) + .4, Math.sqrt(11 * d) + .3, s < crest + 1 ? 3.4 : Math.sqrt(16 + G2 * .86 * Math.max(0, top[1] - y)))), zoo = table(Z, 0, (s, y, d) => Math.min(Math.sqrt(1.1 * s) + .35, Math.sqrt(1.1 * d) + .35, 2.6));
  return made = { amuse: { T: A, stop: sa, ...coast, hold: 8, drop: 8 + coast.t[Math.ceil((crest + 3) / A.len * coast.M)], gap: 2.72, up: .52, dir: 1, cars: [['coasthead', '#2f7fd6'], ['coastcar', '#2f7fd6'], ['coastcar', '#e2574c'], ['coastcar', '#2f7fd6'], ['coastcar', '#e2574c']], open: [9, 22], calm: .5 }, zoo: { T: Z, stop: 0, ...zoo, hold: 12, gap: 3.25, up: 0, cars: [['tourloco', '#e2574c'], ['tourcar', '#f2b134'], ['tourcar', '#4aa58a'], ['tourcar', '#3a86c8']], open: [8, 18.5], calm: .7 } } };

export function createRides(W) {
  const { sim, scene } = W, R = new Map, m4 = new THREE.Matrix4, base = new THREE.Matrix4, col = new THREE.Color; let wait = 9; const v = new Float32Array(12);
  const at = (p, s, o) => { const { F, N, len } = p.T, q = ((p.stop + s) % len + len) % len / len * N, i = Math.floor(q) % N, j = (i + 1) % N, f = q - Math.floor(q); for (let k = 0; k < 12; k++) o[k] = F[i * 12 + k] + (F[j * 12 + k] - F[i * 12 + k]) * f; return o };
  // 第 t 秒時車頭走了多遠
  const run = (p, t) => { if (t <= p.hold) return 0; t -= p.hold; let a = 0, b = p.M; if (t >= p.t[b]) return p.T.len; while (b - a > 1) { const m = a + b >> 1; if (p.t[m] <= t) a = m; else b = m } return (a + (t - p.t[a]) / (p.t[b] - p.t[a])) / p.M * p.T.len };
  function build(b) { const p = plans()[b.type], cx = (b.x + b.w / 2) * CELL - HALF, cz = (b.z + b.d / 2) * CELL - HALF, by = new Map; p.cars.forEach(([n, c], i) => { if (!by.has(n)) by.set(n, []); by.get(n).push([i, c]) }); const M = [...by].map(([n, L]) => { const m = new THREE.InstancedMesh(getProp(n).geo, materials.prop, L.length); L.forEach(([, c], i) => m.setColorAt(i, col.set(c))); m.customDepthMaterial = materials.propDepth; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, 10, cz), 52); m.visible = false; scene.add(m); return { m, n, L } }); return { b, p, M, cx, cz, a: b.rot * Math.PI / 2, t: (b.id * 7.3) % 40, sig: [b.x, b.z, b.rot].join(), on: true } }
  const free = r => { for (const { m } of r.M) { scene.remove(m); m.dispose() } };
  function sync() { const P = plans(), keep = new Set; for (const b of sim.buildings.values()) { if (!P[b.type] || b.progress < 1) continue; keep.add(b.id); const r = R.get(b.id); if (r && r.sig === [b.x, b.z, b.rot].join()) continue; if (r) free(r); R.set(b.id, build(b)) } for (const [id, r] of R) if (!keep.has(id)) { free(r); R.delete(id) } }
  function place(r) { base.makeRotationY(r.a).setPosition(r.cx, 0, r.cz); const s = run(r.p, r.t); for (const { m, L } of r.M) { L.forEach(([i], k) => { at(r.p, s - i * r.p.gap, v); const u = r.p.up; m4.set(-v[9], v[6], v[3], v[0] + v[6] * u, -v[10], v[7], v[4], v[1] + v[7] * u, -v[11], v[8], v[5], v[2] + v[8] * u, 0, 0, 0, 1); m.setMatrixAt(k, m4.premultiply(base)) }); m.instanceMatrix.needsUpdate = true } }
  // 摩天輪不是另外算的零件，是著色器在轉（models-mat.js 的 FX 10～13）：這裡用同一個角度找出車廂在哪
  const WH = { cy: 36.6, r: 22.6, z: -7, n: 16 }, turned = x => W.u.uTime.value * .12 + x * .03;
  const mid = b => ({ id: b.id, x: (b.x + b.w / 2) * CELL - HALF, z: (b.z + b.d / 2) * CELL - HALF, b });
  return { R, get count() { return R.size }, plans,
    // 可以坐的：'amuse' 雲霄飛車、'zoo' 小火車、'wheel' 大摩天輪
    list(k) { if (k == 'airport' || k == 'skylift' || k == 'racing') return W.grand.list(k); if (k != 'wheel') return [...R.values()].filter(r => r.b.type == k).map(r => mid(r.b)); const o = []; for (const b of sim.buildings.values()) if (b.type == 'wheel' && b.progress >= 1) o.push(mid(b)); return o },
    shut(id) { const r = R.get(id); if (!r) return W.grand.R.has(id) && W.grand.shut(id); const h = W.light.hour, x = W.wx; return !(r.b.on && !(r.b.flags & 449) && h > r.p.open[0] && h < r.p.open[1] && !((x?.rain || 0) > r.p.calm) && !(x?.gust > .7)) && r.t < .02 },
    hail(id) { if (W.grand.R.has(id)) return W.grand.hail(id); const r = R.get(id); if (r && r.t < r.p.hold - 2) r.t = r.p.hold - 2 }, // 有人來坐就早點開
    // 剛要往上升的那個車廂
    low(b) { return Math.round((2.75 + turned(mid(b).x)) / 6.2832 * WH.n) % WH.n },
    // 坐在第 i 節車上看出去：位置、前方、上方（世界座標）
    seat(id, i = 0, o = {}) { const r = R.get(id); if (!r && W.grand.R.has(id)) return W.grand.seat(id, i, o); if (!r) { const b = sim.buildings.get(id); if (b?.type != 'wheel') return null; const m = mid(b), a = b.rot * Math.PI / 2, t = i / WH.n * 6.2832 - turned(m.x), x = Math.sin(t) * WH.r, c = Math.cos(a), s = Math.sin(a); return Object.assign(o, { x: m.x + x * c + WH.z * s, y: WH.cy + Math.cos(t) * WH.r - 1.45, z: m.z + WH.z * c - x * s, fx: s, fy: 0, fz: c, ux: 0, uy: 1, uz: 0 }) } const c = Math.cos(r.a), s = Math.sin(r.a), w = (a, b) => [a * c + b * s, b * c - a * s]; at(r.p, run(r.p, r.t) - i * r.p.gap, v); const p = w(v[0], v[2]), f = w(v[3], v[5]), u = w(v[6], v[8]); return Object.assign(o, { x: r.cx + p[0], y: v[1], z: r.cz + p[1], fx: f[0], fy: v[4], fz: f[1], ux: u[0], uy: v[7], uz: u[1] }) },
    update(dt, speed) {
      if ((wait += dt) > 1.3) { wait = 0; sync() } if (!R.size) return; const h = W.light.hour, x = W.wx, c = W.cam.c, k = speed ? speed > 2 ? 1.7 : speed == 2 ? 1.3 : 1 : 0;
      for (const r of R.values()) { const p = r.p, go = r.b.on && !(r.b.flags & 449) && h > p.open[0] && h < p.open[1] && !((x?.rain || 0) > p.calm) && !(x?.gust > .7), end = p.hold + p.t[p.M]; if (go || r.t > .01) { const t0 = r.t; r.t += Math.min(.1, dt) * k; if (p.drop && t0 < p.drop && r.t >= p.drop) W.onDrop?.(r.cx, r.cz) } if (r.t >= end) r.t = 0;
        const vis = !W.layer && Math.hypot(c.x - r.cx, c.z - r.cz) < 330 + c.d * .5 && c.d < 720 && !W.build.of(r.b.id)?.hid; for (const q of r.M) { q.m.visible = vis; if (vis && r.p === plans().amuse) { const g = getProp(q.n + (go || r.t > .01 ? '' : '0')); if (q.m.geometry !== g.geo) q.m.geometry = g.geo } } if (vis) place(r) } },
    dispose() { for (const r of R.values()) free(r); R.clear() } } }
