// 繞境走哪條路：從廟前出發，沿真正的馬路繞一圈回到廟前；找不到圈就走到底再走回來。
// 只算座標，不碰畫面、不碰模擬的亂數（test/parade.mjs 直接測）。單位是公尺。
import { N, CELL, HALF, T, FLAG, ix, inMap } from './data.js';
const D = [[0, 1], [1, 0], [0, -1], [-1, 0]], NN = N * N, PI = Math.PI, DS = .5, mid = v => (v + .5) * CELL - HALF, clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = x => x * x * (3 - 2 * x), side = (a, b) => { const d = b - a; return d == N ? 0 : d == 1 ? 1 : d == -N ? 2 : 3 };
// 隊伍靠右走，對面的車還過得去：[離路中心多遠, 左右各佔多寬]。巷道半寬 5 公尺；大道半寬 6.5、中間有 .75 的分隔島
export const SIDE = [null, [2.55, 1.95], [3.75, 2.4]];
const WANT = 22, MOST = 34, LEAST = 7; // 一圈想走幾格、最多、最少

// 廟：先找廟宇，再找土地公廟；近的先
export const temples = (sim, at) => [...sim.buildings.values()].filter(b => (b.type == 'temple' || b.type == 'tudi') && b.progress >= 1 && !(b.flags & (FLAG.FIRE | FLAG.ABANDON))).sort((a, b) => (a.type != 'temple') - (b.type != 'temple') || (at ? Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z) : 0));

export function createWay(sim) {
  // 走得過去的路：巷道和大道；不上橋、不走快速道路、不碰匝道
  const ok = i => { const t = sim.road[i]; return (t == 1 || t == 2) && sim.terrain[i] != T.WATER && !(sim.elev?.[i] && sim.elv[i] < 4) }, nbs = i => { const x = i % N, z = i / N | 0, o = []; for (let k = 0; k < 4; k++) { const a = x + D[k][0], b = z + D[k][1]; o.push(inMap(a, b) && ok(ix(a, b)) ? ix(a, b) : -1) } return o };
  const ramp = i => { if (!sim.nElev) return false; for (let k = 0; k < 4; k++) { const j = i + D[k][1] * N + D[k][0]; if (j >= 0 && j < NN && sim.elev[j] && sim.footOf?.(j) === i) return true } return false };
  const busy = i => { const x = i % N, z = i / N | 0; let s = 0; for (const [a, b] of D) if (inMap(x + a, z + b) && sim.cellB[ix(x + a, z + b)]) s++; return s }, arms = i => { const x = i % N, z = i / N | 0; let n = 0; for (const [a, b] of D) if (inMap(x + a, z + b) && sim.road[ix(x + a, z + b)]) n++; return n };
  const cost = i => 1 + (busy(i) ? 0 : .7) + (sim.elev?.[i] || sim.rl?.[i] ? 1.6 : 0) + (ramp(i) ? 6 : 0) + (sim.stAt?.[i] ? 2 : 0); // 有店家、有人住的街比較好看；橋下和車站底下少走
  // 從 s 出去的最短路；pen：走過的格子再走一次要多花多少
  function reach(s, pen, stop = -1, far = 26) {
    const d = new Float64Array(NN).fill(1e9), from = new Int32Array(NN).fill(-1), hop = new Uint8Array(NN), H = [[0, s]]; d[s] = 0;
    const push = q => { let i = H.push(q) - 1; while (i) { const p = i - 1 >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p } }, pop = () => { const t = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (; ;) { let k = i * 2 + 1; if (k >= H.length) break; if (k + 1 < H.length && H[k + 1][0] < H[k][0]) k++; if (H[i][0] <= H[k][0]) break; [H[k], H[i]] = [H[i], H[k]]; i = k } } return t };
    while (H.length) { const [e, i] = pop(); if (e > d[i]) continue; if (i === stop) break; if (hop[i] >= far) continue; const L = nbs(i); for (const j of L) { if (j < 0) continue; const c = e + cost(j) + (pen?.get(j) || 0); if (c < d[j]) { d[j] = c; from[j] = i; hop[j] = hop[i] + 1; push([c, j]) } } }
    return { d, from, hop } }
  const trace = (r, t) => { const o = []; for (let i = t; i >= 0; i = r.from[i]) o.push(i); return o.reverse() };
  // 一圈好不好：長度剛好、少走重複的路、少迴轉、兩旁熱鬧、廟在右手邊
  function rate(L, door) { const n = L.length, seen = new Set(L), again = n - seen.size; let u = 0, b = 0; for (let k = 0; k < n; k++) { const p = L[(k + n - 1) % n], q = L[(k + 1) % n]; if (p === q) { u++; const c = L[k]; if (sim.road[c] == 2 && arms(c) == 2) u += 3 /* 大道中間有分隔島，不在半路迴轉 */ } b += busy(L[k]) } const h = side(L[0], L[1]); return -Math.abs(n - WANT) * (n < WANT ? .75 : .4) - again * .9 - u * 2.4 + b / n * 2.2 + ((h + 3 & 3) === door ? 2.5 : 0) }
  function rings(s, door) {
    const R = reach(s, null, -1, 17), C = []; for (let i = 0; i < NN; i++) if (R.d[i] < 1e8 && R.hop[i] >= 3) C.push(i); if (!C.length) return null; let best = null, bs = -1e9; const x0 = s % N, z0 = s / N | 0, pick = new Set;
    for (const want of [6, 9, 12]) for (let q = 0; q < 8; q++) { let g = -1, gs = -1e9; for (const i of C) { const dx = i % N - x0, dz = (i / N | 0) - z0, v = -Math.abs(R.hop[i] - want) - Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - q * PI / 4), Math.cos(Math.atan2(dx, dz) - q * PI / 4))) * 5 - (arms(i) == 1 ? 2 : 0); if (v > gs) { gs = v; g = i } } if (g >= 0) pick.add(g) }
    let deep = C[0]; for (const i of C) if (R.hop[i] > R.hop[deep]) deep = i; pick.add(deep);
    for (const t of pick) { const A = trace(R, t), pen = new Map; A.forEach((i, k) => { if (k && k < A.length - 1) pen.set(i, 9) }); const B = trace(reach(t, pen, s, 30), s); if (B[0] !== t || B.at(-1) !== s) continue; const L = [...A, ...B.slice(1, -1)]; if (L.length < LEAST || L.length > MOST + 8) continue; for (const M of [L, [L[0], ...L.slice(1).reverse()]]) { const v = rate(M, door); if (v > bs) { bs = v; best = M } } }
    return best && { cells: best, score: bs } }

  // 一格一格的路 → 每半公尺一點的平順曲線
  function curve(L) {
    const n = L.length, P = [], B = L.map((c, i) => { const q = L[(i + 1) % n], a = SIDE[sim.road[c]], b = SIDE[sim.road[q]]; return a[0] < b[0] ? a : b }); // 兩格交界：照窄的那一邊
    for (let i = 0; i < n; i++) {
      const c = L[i], a = side(c, L[(i + n - 1) % n]), b = side(c, L[(i + 1) % n]), d = b - a + 4 & 3, S = SIDE[sim.road[c]], E = B[(i + n - 1) % n], F = B[i], X = mid(c % N), Z = mid(c / N | 0), at = t => { const k = t < .5 ? ease(t * 2) : ease(2 - t * 2), Q = t < .5 ? E : F; return [Q[0] + (S[0] - Q[0]) * k, Q[1] + (S[1] - Q[1]) * k] }, rot = (x, z) => a == 0 ? [x, z] : a == 1 ? [z, -x] : a == 2 ? [-x, -z] : [-z, x];
      const len = d == 2 ? 16 : d == 1 ? PI / 2 * (8 - S[0]) : d == 3 ? PI / 2 * (8 + S[0]) : 14 + PI * S[0], m = Math.max(6, Math.round(len / DS));
      for (let k = 0; k < m; k++) { const t = k / m, [o, w] = at(t); let x, z; if (d == 2) { x = o; z = 8 - 16 * t } else if (d == 1) { const f = t * PI / 2, r = 8 - o; x = 8 - r * Math.cos(f); z = 8 - r * Math.sin(f) } else if (d == 3) { const f = t * PI / 2, r = 8 + o; x = -8 + r * Math.cos(f); z = 8 - r * Math.sin(f) } else { /* 迴轉：直走、往左繞半圈、再走回來 */ const s = t * len, f = clamp((s - 7) / (len - 14), 0, 1) * PI; x = o * Math.cos(f); z = s < 7 ? 8 - s : s > len - 7 ? 8 - (len - s) : 1 - o * Math.sin(f) } const [u, v] = rot(x, z); P.push([X + u, Z + v, w, c]) } }
    for (let r = 0; r < 5; r++) { const Q = P.map(p => [p[0], p[1]]), m = P.length; for (let k = 0; k < m; k++) { const a = Q[(k + m - 1) % m], b = Q[(k + 1) % m]; P[k][0] = (a[0] + Q[k][0] * 2 + b[0]) / 4; P[k][1] = (a[1] + Q[k][1] * 2 + b[1]) / 4 } }
    let len = 0; const m = P.length, S = P.map((p, k) => { const s = len, q = P[(k + 1) % m]; len += Math.hypot(q[0] - p[0], q[1] - p[1]); return s }), K = Math.round(len / DS), ds = len / K, x = new Float32Array(K), z = new Float32Array(K), w = new Float32Array(K), sn = new Float32Array(K), cs = new Float32Array(K), cell = new Int32Array(K); let j = 0;
    for (let k = 0; k < K; k++) { const s = k * ds; while (j < m - 1 && S[j + 1] <= s) j++; const p = P[j], q = P[(j + 1) % m], e = (j + 1 < m ? S[j + 1] : len) - S[j], f = e > 1e-6 ? (s - S[j]) / e : 0; x[k] = p[0] + (q[0] - p[0]) * f; z[k] = p[1] + (q[1] - p[1]) * f; w[k] = p[2] + (q[2] - p[2]) * f; cell[k] = p[3] }
    for (let k = 0; k < K; k++) { const a = (k + K - 2) % K, b = (k + 2) % K, dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz) || 1; sn[k] = dx / l; cs[k] = dz / l }
    return { L: len, ds, K, x, z, w, sn, cs, cell, cells: L } }

  // at：找離這裡近的廟。回傳 null（沒有廟）、{ why }（路不行）、或整條路線
  function plan(at) {
    const G = temples(sim, at); if (!G.length) return null;
    for (const b of G) { let best = null; for (let q = 0; q < 4 && !best; q++) { const f = b.rot + [0, 1, 3, 2][q] & 3 /* 先看正面，再看兩旁 */, A = []; for (let k = 0; k < (f & 1 ? b.d : b.w); k++) { const x = f == 1 ? b.x + b.w : f == 3 ? b.x - 1 : b.x + k, z = f == 0 ? b.z + b.d : f == 2 ? b.z - 1 : b.z + k; if (inMap(x, z) && ok(ix(x, z))) A.push([Math.abs(k - ((f & 1 ? b.d : b.w) - 1) / 2), ix(x, z)]) } A.sort((a, b) => a[0] - b[0]); for (const [, c] of A.slice(0, 2)) { const r = rings(c, f + 2 & 3); if (r && (!best || r.score > best.score)) best = r } } if (!best) continue;
      const R = curve(best.cells); // s＝0 要在廟門口
      const fx = [0, 1, 0, -1][b.rot], fz = [1, 0, -1, 0][b.rot], gx = (b.x + b.w / 2) * CELL - HALF + fx * b.w * 8, gz = (b.z + b.d / 2) * CELL - HALF + fz * b.d * 8; let k0 = 0, bd = 1e9; for (let k = 0; k < R.K; k++) { const d = Math.hypot(R.x[k] - gx, R.z[k] - gz); if (d < bd) { bd = d; k0 = k } } for (const k of ['x', 'z', 'w', 'sn', 'cs', 'cell']) { const o = R[k], n = o.slice(k0); const t = new o.constructor(R.K); t.set(n); t.set(o.subarray(0, k0), n.length); R[k] = t }
      return Object.assign(R, { temple: b, gate: [gx, gz], score: best.score, ...look(R) }) }
    return { why: 'road' } }
  // 曲線上的一點。lat 往右（人行道那一邊）為正
  const look = R => ({
    at(s, lat = 0, o = {}) { const u = ((s / R.ds) % R.K + R.K) % R.K, i = Math.min(R.K - 1, u | 0), j = (i + 1) % R.K, f = u - i; let a = R.sn[i] + (R.sn[j] - R.sn[i]) * f, b = R.cs[i] + (R.cs[j] - R.cs[i]) * f; const l = Math.hypot(a, b) || 1; a /= l; b /= l; o.sn = a; o.cs = b; o.w = R.w[i]; o.cell = R.cell[i]; o.x = R.x[i] + (R.x[j] - R.x[i]) * f - b * lat; o.z = R.z[i] + (R.z[j] - R.z[i]) * f + a * lat; o.yaw = Math.atan2(a, b); return o },
    // 這附近有多彎（每公尺轉幾弧度）
    bend(s) { const i = ((Math.round(s / R.ds) % R.K) + R.K) % R.K, j = (i + 6) % R.K, h = (i + R.K - 6) % R.K; return Math.asin(clamp(R.sn[h] * R.cs[j] - R.cs[h] * R.sn[j], -1, 1)) / (12 * R.ds) },
    // 停下來表演的地方：a 到 b 之間最直、離路口最遠、最熱鬧的一段
    stage(a, b) { let best = (a + b) / 2, bs = -1e9; for (let s = a; s <= b; s += 2) { let v = -Math.abs(s - (a + b) / 2) * .02; for (let q = -14; q <= 14; q += 2) { const p = this.at(s + q); v -= Math.abs(this.bend(s + q)) * 14 + (arms(p.cell) > 2 ? .5 : 0); v += busy(p.cell) * .22 } if (v > bs) { bs = v; best = s } } return best } });
  return { plan, ok, curve, rings } }
