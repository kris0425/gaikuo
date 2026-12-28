// 山上的路和纜車線：找一條坡度剛好的步道、把它磨圓、算每一段的木棧道多高；算纜車的支柱要立在哪裡、鋼索怎麼垂。
// 純計算，不碰畫面也不碰存檔。規則（sim-hills.js）算一次，畫面照著畫，所以看到的和算的是同一條。
import { N, CELL, HALF } from './data.js';
import { M } from './relief.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, W8 = i => i * 8 - HALF, MM = M * M;
// 步道的路網：地形網格的點，一點 8 公尺，往 16 個方向走
const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1], [2, 1], [1, 2], [-1, 2], [-2, 1], [-2, -1], [-1, -2], [1, -2], [2, -1]].map(([a, b]) => ({ a, b, o: b * M + a, l: Math.hypot(a, b) * 8, x: a / Math.hypot(a, b), z: b / Math.hypot(a, b) }));
export const WAY = { grade: .17, turn: 20, max: 460, far: 2600, wide: 26, w: 1.25, ds: 1.25 }; // grade 比這個陡就很累（大約走八成的坡度）；turn 之字形轉一次彎等於多走幾公尺（彎才不會太密）；max 找山頂時最遠看到哪裡；far 之字形最多花多少力氣；wide 之字形左右擺多開；w 半寬；ds 每隔幾公尺一點
export const nodeOf = (x, z) => clamp(Math.round((z + HALF) / 8), 2, M - 3) * M + clamp(Math.round((x + HALF) / 8), 2, M - 3), nodeX = k => W8(k % M), nodeZ = k => W8(k / M | 0);

const D = new Int32Array(MM * 2), F = new Int32Array(MM * 2), B = [];
// 從 S（[[點, 已經走了多少]…]）往外找。ok(點) 能不能走；回傳 {at(點) 走多遠, trace(點), seen 依序到過的點}
// 每個點分兩種狀態：山在左手邊、山在右手邊。換邊就是轉一個大彎，要多花力氣，所以會走成一長段一長段的之字形
// line 給了起點和終點，就不要離那條直線太遠：山坡夠陡時會在中間來回折，不會繞一大圈
export function roam(G, ok, S, max, line, grade = WAY.grade, bend = WAY.turn) {
  let lx = 0, lz = 0, ux = 0, uz = 0; if (line) { lx = line[0] % M; lz = line[0] / M | 0; ux = line[1] % M - lx; uz = (line[1] / M | 0) - lz; const l = Math.hypot(ux, uz) || 1; ux = ux / l * 8 / WAY.wide; uz = uz / l * 8 / WAY.wide }
  D.fill(1e9); F.fill(-1); for (const b of B) if (b) b.length = 0; const top = max * 2, seen = [], done = new Uint8Array(MM); for (const [k, c] of S) for (const s of [0, 1]) { const q = k * 2 + s, v = Math.round(c * 2); if (v < D[q]) { D[q] = v; (B[v] ||= []).push(q) } }
  for (let c = 0; c < B.length && c <= top; c++) { const L = B[c]; if (!L) continue; for (let h = 0; h < L.length; h++) { const q = L[h]; if (D[q] !== c) continue; if (line && q >> 1 === line[1]) { c = 1e9; break } /* 到了 */ const k = q >> 1, sd = q & 1, h0 = G[k]; if (!done[k]) { done[k] = 1; seen.push(k) } const gx = (G[k + 1] - G[k - 1]) / 16, gz = (G[k + M] - G[k - M]) / 16, gr = Math.hypot(gx, gz);
    for (const d of DIR) { const n = k + d.o, i = n % M, j = n / M | 0; if (i < 3 || j < 3 || i > M - 4 || j > M - 4 || !ok(n)) continue; const g = (G[n] - h0) / d.l, cr = d.x * gz - d.z * gx, ca = Math.abs(cr); const e4 = (g / grade) ** 2; let v = d.l * (1 + e4 * e4 + 2 * ca * ca), s = sd; if (Math.abs(g) > .36) v *= 1 + (Math.abs(g) - .36) * 14; if (line) { const e = Math.max(0, Math.abs((i - lx) * uz - (j - lz) * ux) - .7); v *= 1 + 1.5 * e * e } if (gr > .1 && ca > gr * .3) { s = cr > 0 ? 1 : 0; if (s !== sd) v += bend } const e = n * 2 + s, w = c + Math.max(1, Math.round(v * 2)); if (w < D[e] && w <= top) { D[e] = w; F[e] = q; (B[w] ||= []).push(e) } } } }
  const best = k => D[k * 2] <= D[k * 2 + 1] ? k * 2 : k * 2 + 1;
  return { seen, at: k => D[best(k)] / 2, trace(k) { const o = []; for (let q = best(k); q >= 0; q = F[q]) { const n = q >> 1; if (o[o.length - 1] !== n) o.push(n) } return o.reverse() } } }
// 走得到的地方裡，哪裡最像山頂：高、離得不要太遠、四周都比它低
export function summit(G, r, lo = 0) { let b = -1, bs = -1e9; for (const k of r.seen) { const h = G[k]; if (h < lo + 9) continue; let pk = 1; for (let j = -2; j < 3 && pk; j++) for (let i = -2; i < 3; i++) if (G[k + j * M + i] > h + .01) { pk = 0; break } const s = h - .085 * r.at(k) + (pk ? 9 : 0); if (s > bs) { bs = s; b = k } } return b }

// 折線 → 走起來順的曲線：大彎先撐開，再磨圓，最後每 1.25 公尺一點
export function round(P) {
  const Q = [P[0]]; for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1], c = P[i], b = P[i + 1], l1 = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, l2 = Math.hypot(b[0] - c[0], b[1] - c[1]) || 1, ux = (c[0] - a[0]) / l1, uz = (c[1] - a[1]) / l1, vx = (b[0] - c[0]) / l2, vz = (b[1] - c[1]) / l2; if (ux * vx + uz * vz < -.25) { let nx = ux + vx, nz = uz + vz, l = Math.hypot(nx, nz); if (l < .1) { nx = -uz; nz = ux; l = 1 } nx /= l; nz /= l; const r = Math.min(3.6, l1 * .5, l2 * .5); Q.push([c[0] - nx * r + ux * 1.2, c[1] - nz * r + uz * 1.2], [c[0] + nx * r - vx * 1.2, c[1] + nz * r - vz * 1.2]) } else Q.push(c) } Q.push(P[P.length - 1]);
  let R = Q; for (let n = 0; n < 3; n++) { const o = [R[0]]; for (let i = 0; i < R.length - 1; i++) { const [a, b] = [R[i], R[i + 1]]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]) } o.push(R[R.length - 1]); R = o }
  const even = (R, ds) => { let L = 0; for (let i = 1; i < R.length; i++) L += Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]); const n = Math.max(2, Math.round(L / ds)), o = [R[0]]; let i = 1, d = 0; for (let k = 1; k < n; k++) { const t = L * k / n; while (i < R.length - 1) { const e = Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]); if (d + e >= t) break; d += e; i++ } const e = Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]) || 1, f = (t - d) / e; o.push([R[i - 1][0] + (R[i][0] - R[i - 1][0]) * f, R[i - 1][1] + (R[i][1] - R[i - 1][1]) * f]) } o.push(R[R.length - 1]); return o };
  R = even(R, WAY.ds); for (let n = 0; n < 14; n++) R = R.map((p, i) => i && i < R.length - 1 ? [p[0] * .5 + (R[i - 1][0] + R[i + 1][0]) * .25, p[1] * .5 + (R[i - 1][1] + R[i + 1][1]) * .25] : p); return even(R, WAY.ds) }
// 木棧道要多高：整個寬度都在地面上，前後再慢慢接起來。y0、y1 是兩頭要對齊的高度（接到平台），沒有就照地面。
// 每一點 {x, y, z, nx, nz 往左手邊的方向, s 走了多遠, g 坡度, lo 左右兩邊最低的地面}
export function deck(tri, R, y0, y1) {
  const n = R.length, o = R.map(([x, z], i) => { const a = R[Math.max(0, i - 1)], b = R[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l; let hi = -1e9, lo = 1e9; for (const q of [-WAY.w - .15, -.6, 0, .6, WAY.w + .15]) { const h = tri(x + nx * q, z + nz * q); if (h > hi) hi = h; if (h < lo) lo = h } return { x, z, nx, nz, hi: hi + .1, lo, y: 0, s: 0, g: 0 } });
  let y = o.map(p => p.hi); const pin = () => { if (y0 != null) y[0] = y0; if (y1 != null) y[n - 1] = y1 }, soft = w => { const t = y.slice(); y = t.map((_, i) => { let s = 0, m = 0; const r = Math.min(w, i, n - 1 - i); for (let k = -r; k <= r; k++) { const q = r + 1 - Math.abs(k); s += t[i + k] * q; m += q } return s / m }) };
  pin(); for (let k = 0; k < 4; k++) { soft(5); y = y.map((v, i) => Math.max(v, o[i].hi)); pin() } soft(2); y = y.map((v, i) => Math.max(v, o[i].hi - .04)); pin();
  // 接到平台的那一頭：最多一公尺升四十公分，慢慢接過去
  const lim = .5 * WAY.ds; if (y1 != null) for (let i = n - 2; i > 0; i--) { if (y[i] < y[i + 1] - lim) y[i] = y[i + 1] - lim; else break } if (y0 != null) for (let i = 1; i < n - 1; i++) { if (y[i] < y[i - 1] - lim) y[i] = y[i - 1] - lim; else break }
  let s = 0; o.forEach((p, i) => { p.y = y[i]; if (i) s += Math.hypot(p.x - o[i - 1].x, p.z - o[i - 1].z); p.s = s }); o.forEach((p, i) => { const a = o[Math.max(0, i - 2)], b = o[Math.min(n - 1, i + 2)]; p.g = (b.y - a.y) / Math.max(.1, b.s - a.s) }); return o }

// ── 纜車 ──
// top 支柱最高幾公尺；bend 鋼索多鬆（越大越直）；span 兩根支柱最多離多遠；slope 出站最陡；gauge 上下兩條鋼索隔多開；hub 站中心到大轉輪；mouth 站中心到出口；y 站裡的鋼索離平台多高；drop 鋼索到車廂底；air 車廂底下至少空幾公尺
export const ROPE = { low: 9.5, top: 54, bend: 950, span: 330, slope: 1.05, gauge: 5.2, hub: 5, mouth: 12.5, y: 8.6, drop: 4.15, air: 2.6, step: 4 };
// g(s) 地面、o(s) 路上的東西多高（沒有就是 -1e9）、can(s) 能不能立支柱（0 不行、1 可以、2 比較好）；a、b 兩站的鋼索高度，L 兩站中心的距離
// 回傳 {ok, T: [{s, y 鋼索高, h 支柱高}…], y(s)}；不行就 {ok: false, why, s 卡在哪裡}
export function ropeway(g, o, can, a, b, L) {
  const R = ROPE, s0 = R.mouth, s1 = L - R.mouth, n = Math.ceil((s1 - s0) / R.step), at = i => s0 + (s1 - s0) * i / n, need = new Float32Array(n + 1), gr = new Float32Array(n + 1), from = R.drop + R.air; for (let i = 0; i <= n; i++) { const s = at(i), e = Math.min(s - s0, s1 - s); gr[i] = g(s); need[i] = Math.max(gr[i] + (e < 26 ? R.drop + .8 : from), o(s) + from) }
  const C = []; for (let i = 0; i <= n; i++) { const s = at(i), e = Math.min(s - s0, s1 - s), c = e < 9 ? 0 : can(s); if (c) C.push({ i, s, c }) } if (!C.length) return { ok: false, why: 'pole', s: L / 2 };
  // 先平均排開，每一根挑旁邊最適合的地方
  const m = Math.max(1, Math.round((s1 - s0) / 78)), T = []; for (let k = 0; k <= m; k++) { const w = k === 0 ? s0 + 17 : k === m ? s1 - 17 : s0 + (s1 - s0) * k / m; let q = null, qs = 1e9; for (const c of C) { const v = Math.abs(c.s - w) - (c.c > 1 ? 9 : 0) - gr[c.i] * .12; if (v < qs) { qs = v; q = c } } if (q && !T.some(t => Math.abs(t.s - q.s) < 14)) T.push({ s: q.s, i: q.i, y: Math.max(gr[q.i] + R.low + 1.5, need[q.i]) }) } T.sort((p, q) => p.s - q.s);
  const sag = (p, q, s) => (s - p.s) * (q.s - s) / (2 * R.bend), on = (p, q, s) => p.y + (q.y - p.y) * (s - p.s) / (q.s - p.s) - sag(p, q, s), E = [{ s: s0, y: a, end: 1 }, { s: s1, y: b, end: 1 }];
  const solve = T => { const P = [E[0], ...T, E[1]]; for (let it = 0; it < 90; it++) { let bad = 0; for (let k = 1; k < P.length; k++) { const p = P[k - 1], q = P[k]; if (q.s - p.s > R.span) return { why: 'pole', s: (p.s + q.s) / 2 }; let worst = 0, ws = 0; for (let i = Math.ceil((p.s - s0) / (s1 - s0) * n - .01); i <= n && at(i) < q.s; i++) { const s = at(i); if (s <= p.s + .5) continue; const d = need[i] - on(p, q, s); if (d > worst) { worst = d; ws = s } } if (worst > .06) { bad = 1; const t = (ws - p.s) / (q.s - p.s), wa = p.end ? 0 : 1 - t, wb = q.end ? 0 : t, k2 = wa * wa + wb * wb; if (k2 < 1e-4) return { why: 'near', s: ws }; p.y += worst * wa / k2 * 1.02; q.y += worst * wb / k2 * 1.02 } } if (!bad) break; if (it > 86) return { why: 'tall', s: T[0]?.s ?? L / 2 } }
    for (const t of T) if (t.y - gr[t.i] > R.top) return { why: 'tall', s: t.s }; if (T.length && ((T[0].y - a) / (T[0].s - s0) > R.slope || (T[T.length - 1].y - b) / (s1 - T[T.length - 1].s) > R.slope)) { const f = (T[0].y - a) / (T[0].s - s0) > R.slope; return { why: 'near', s: f ? T[0].s : T[T.length - 1].s } } return null };
  const copy = T => T.map(t => ({ ...t })); let S = copy(T), e = solve(S); // 出口太陡：把最靠近站的那一根往外挪一點再試
  for (let k = 0; e?.why === 'near' && k < 4; k++) { const f = e.s < L / 2, i = f ? 0 : T.length - 1, w = f ? T[i].s + 13 : T[i].s - 13, c = C.filter(c => f ? c.s >= w - 1 && (!T[1] || c.s < T[1].s - 14 || T.length < 2) : c.s <= w + 1 && (T.length < 2 || c.s > T[i - 1].s + 14)).sort((p, q) => Math.abs(p.s - w) - Math.abs(q.s - w))[0]; if (!c) break; T[i] = { s: c.s, i: c.i, y: Math.max(gr[c.i] + R.low + 1.5, need[c.i]) }; S = copy(T); e = solve(S) } if (e) return { ok: false, ...e };
  // 拿得掉的支柱就拿掉：越少越像真的
  for (let go = 1; go;) { go = 0; let bi = -1, bs = 1e9; for (let k = 0; k < S.length; k++) { const p = S[k - 1] || E[0], q = S[k + 1] || E[1]; if (q.s - p.s > (p.end || q.end ? 118 : 172) || S.length < 2) continue; const U = copy(S.filter((_, i) => i !== k).map(t => ({ ...t, y: Math.max(gr[t.i] + R.low + 1.5, need[t.i]) }))); if (solve(U)) continue; const c = U.reduce((s, t) => s + t.y - gr[t.i], 0) - S.reduce((s, t) => s + t.y - gr[t.i], 0); if (c < 7 && c < bs) { bs = c; bi = k } } if (bi >= 0) { S = copy(S.filter((_, i) => i !== bi).map(t => ({ ...t, y: Math.max(gr[t.i] + R.low + 1.5, need[t.i]) }))); solve(S); go = 1 } }
  const P = [E[0], ...S, E[1]]; for (const t of S) t.h = t.y - gr[t.i];
  // 鋼索的高度：支柱上面用滾輪帶過去，轉折磨圓
  const slope = (p, q, s) => (q.y - p.y) / (q.s - p.s) - (p.s + q.s - 2 * s) / (2 * R.bend), RW = 3.2; for (let k = 1; k < P.length - 1; k++) { const p = P[k]; p.d = (slope(P[k - 1], p, p.s) - slope(p, P[k + 1], p.s)) } E[0].d = -slope(P[0], P[1], s0); E[1].d = slope(P[P.length - 2], P[P.length - 1], s1);
  const y = s => { if (s <= s0 - RW) return a; if (s >= s1 + RW) return b; let v; if (s < s0) v = a; else if (s > s1) v = b; else { let k = 1; while (k < P.length - 1 && s > P[k].s) k++; v = on(P[k - 1], P[k], s) } for (const p of P) { const e = Math.abs(s - p.s); if (e < RW) v -= p.d * (RW - e) ** 2 / (4 * RW) } return v };
  return { ok: true, T: S.map(t => ({ s: t.s, y: y(t.s), h: y(t.s) - gr[t.i], g: gr[t.i], a: Math.atan((slope(P[P.indexOf(t) - 1], t, t.s) + slope(t, P[P.indexOf(t) + 1], t.s)) / 2) })), y, s0, s1 } }
