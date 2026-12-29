// 逛街時哪裡踩得到：把玩家身邊幾格的真實模型（路面、護欄、橋墩、攤位、涼亭、欄杆、樹幹、路燈）點成 25 公分一格的小方格，
// 記下每一點的地面多高、頭上有沒有東西。模擬一個字都不碰；離開逛街就全部丟掉。
import { own, N, CELL, HALF, T, FLAG, ix, inMap } from './data.js';
import { WATER_Y } from './map.js';
import { META } from './models-kit.js';
import { SPECIES } from './models-tree.js';
import { fieldAt } from './world-farm.js';
import { clamp } from './world-util.js';
const S = 64, DU = CELL / S, NC = N / 16, GAP = .2; // S：一格切幾份；GAP：模型表面每隔幾公尺點一下
const TOP = 2.2, STEP = .36, HEAD = 2.05, NONE = -99, YARD = 4.4; // 高過 TOP 的面不算地面、一步跨得上多高、頭頂要空多高；YARD：一般房子只走得到門口這幾公尺（騎樓、店門前、前院）
export const DRY = WATER_Y + .4; // 沙灘可以走到水線前面一點
// 沒有標「露天」但本來就是走進去逛的地方
const ENTER = new Set(['market', 'bus', 'temple', 'tudi']);
export const walkIn = b => b.progress >= 1 && !!(b._c?.open || ENTER.has(b.type)) && !(b.flags & (FLAG.ABANDON | FLAG.FIRE));
const shut = b => b.progress < 1 || !!(b.flags & FLAG.FIRE); // 施工中、失火的整塊不能進
const cellAt = v => Math.floor((v + HALF) / CELL);

// 沿著三角形的表面一點一點走過去：put(x, y, z, f)，f 1＝朝上的面、2＝水面、0＝其他。每隔一段停一下，讓畫面先跑
function* dots(geo, list, tx, ty, tz, cs, sn, put, top = 8, gap = GAP) {
  const P = geo.attributes.position.array, I = geo.index.array, M = geo.attributes.aMat?.array, wet = META.water?.i ?? -1, n = list ? list.length : I.length / 3; let left = 6000;
  for (let q = 0; q < n; q++) {
    const t = (list ? list[q] : q) * 3; let a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3; const lay = M ? M[a / 3 * 4] : -9; if (Math.min(P[a + 1], P[b + 1], P[c + 1]) + ty > top) continue;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], ny = uz * vx - ux * vz, nl = Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx); if (nl < 1e-6) continue; const f = ny > .6 * nl ? lay === wet ? 2 : 1 : lay === wet ? -1 : 0; if (f < 0) continue;
    const ab = ux * ux + uy * uy + uz * uz, ac = vx * vx + vy * vy + vz * vz, bc = (vx - ux) ** 2 + (vy - uy) ** 2 + (vz - uz) ** 2; if (bc < ab && bc < ac) { const o = a; a = b; b = c; c = o } else if (ac < ab) { const o = b; b = c; c = o } // 短的那一邊當第一個方向，細長的三角形才不會點太密
    const ax = P[a], ay = P[a + 1], az = P[a + 2], ex = P[b] - ax, ey = P[b + 1] - ay, ez = P[b + 2] - az, gx = P[c] - ax, gy = P[c + 1] - ay, gz = P[c + 2] - az, nu = Math.max(1, Math.ceil(Math.hypot(ex, ey, ez) / gap)), nv = Math.max(1, Math.ceil(Math.hypot(gx, gy, gz) / gap));
    for (let i = 0; i <= nu; i++) { const u = i / nu, m = 1 - u, k = Math.ceil(nv * m - 1e-6); for (let j = 0; j <= k; j++) { const v = j < k ? j / nv : m, x = ax + ex * u + gx * v, z = az + ez * u + gz * v; put(x * cs + z * sn + tx, ay + ey * u + gy * v + ty, z * cs - x * sn + tz, f) } left -= k + 1 }
    if (left < 0) { left = 6000; yield } } }

export function createFoot(W) {
  const C = new Map, lots = new Map; let clouds = new WeakMap, index = new WeakMap, cur = null, wait = 0, scan = 0; const sim = () => W.sim;
  const grid = (x, z) => ({ x0: x * CELL - HALF, z0: z * CELL - HALF, fl: new Float32Array(S * S).fill(NONE), wa: new Float32Array(S * S).fill(NONE), up: new Uint32Array(S * S), cm: new Uint32Array(S * S), no: null, base: null, step: STEP });
  const dot = (g, x, y, z, f, thin) => { const a = (x - g.x0) / DU, b = (z - g.z0) / DU; if (a < 0 || b < 0 || a >= S || b >= S) return; const k = (b | 0) * S + (a | 0); if (g.base) y -= g.base(x, z); if (f == 2) { if (y > g.wa[k]) g.wa[k] = y; return } if (y >= 0 && y < 8) { const m = 1 << (y * 4 | 0); g.up[k] |= m; if (!thin) g.cm[k] |= m } if (f && !thin && y <= TOP && y > g.fl[k]) g.fl[k] = y }; // thin：路邊的小東西，只會擋路，不會踩上去
  // 一大塊合在一起的幾何（道路、步道、田埂）：先分好每一格有哪幾個三角形
  function* sorted(geo, ox, oz) { let m = index.get(geo); if (m) return m; m = new Map; const P = geo.attributes.position.array, I = geo.index.array; for (let t = 0, n = I.length / 3; t < n; t++) { const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, x0 = cellAt(Math.min(P[a], P[b], P[c]) + ox + .01), x1 = cellAt(Math.max(P[a], P[b], P[c]) + ox - .01), z0 = cellAt(Math.min(P[a + 2], P[b + 2], P[c + 2]) + oz + .01), z1 = cellAt(Math.max(P[a + 2], P[b + 2], P[c + 2]) + oz - .01); for (let z = z0; z <= Math.max(z0, z1); z++) for (let x = x0; x <= Math.max(x0, x1); x++) { const i = z * N + x; let l = m.get(i); if (!l) m.set(i, l = []); l.push(t) } if (t % 20000 == 19999) yield } index.set(geo, m); return m }
  function* part(geo, i, g, ox = 0, oz = 0, oy = 0, gap = GAP) { if (!geo?.index) return; const l = (yield* sorted(geo, ox, oz)).get(i); if (l) yield* dots(geo, l, ox, oy, oz, 1, 0, (x, y, z, f) => dot(g, x, y, z, f), 1e3, gap) }
  // 路燈、長椅、停著的機車：每一種先點好，擺幾個就抄幾次
  const cloud = geo => { let c = clouds.get(geo); if (c) return c; const o = []; if (geo.index) for (const _ of dots(geo, null, 0, 0, 0, 1, 0, (x, y, z, f) => { if (y < 4.6) o.push(x, y, z, f) }, 4.6)); clouds.set(geo, c = Float32Array.from(o)); return c };
  function* things(g, x, z) {
    const cx = g.x0 + 8, cz = g.z0 + 8; for (const e of W.scatter.sets.values()) { if (Math.abs(e.cx - cx) > e.r + 16 || Math.abs(e.cz - cz) > e.r + 16) continue; for (const p of e.p) { const k = p.k; if (k.none) continue; const tree = k.tree && SPECIES[k.tree.name], m = p.mt; if (k.tree && !tree?.tr) continue; /* 矮樹叢和草可以直接走過去 */
      for (let i = 0; i < p.n; i++) { const b = i * 16, X = m[b + 12], Z = m[b + 14], s = Math.hypot(m[b], m[b + 2]), Y = m[b + 13], far = 8 + (tree ? 1.5 : Math.min(60, (k.near.geo.boundingSphere?.radius ?? 4) * s)); if (Math.abs(X - cx) > far || Math.abs(Z - cz) > far || s < .05) continue;
        if (tree) { const r = Math.max(.2, tree.tr * s * 1.05), y0 = g.base ? g.base(X, Z) : 0; for (let a = -r; a <= r + .1; a += .2) for (let c = -r; c <= r + .1; c += .2) if (a * a + c * c <= r * r + .01) for (let y = .55; y < 2.3; y += .25) dot(g, X + a, y0 + y + Math.max(0, Y - y0), Z + c, 0, 1); continue }
        const q = cloud(k.near.geo), wide = q.length > 40000; for (let j = 0; j < q.length; j += 4) dot(g, X + q[j] * m[b] + q[j + 2] * m[b + 8], Y + q[j + 1] * s, Z + q[j] * m[b + 2] + q[j + 2] * m[b + 10], q[j + 3], 1); if (wide) yield } } } }
  // 房子和設施：整棟一次點好，每一格各自去抄。不是露天的只做外圈，再從外面往裡面淹一遍，牆裡面的房間就永遠進不去
  function* lot(b) {
    const o = W.build.of(b.id); if (!o) return null; const key = `${o.m.geo.id}|${b.x},${b.z},${b.rot}`; let e = lots.get(b.id); if (e?.key == key) return e.g; const G = new Map, a = b.rot * Math.PI / 2, cs = Math.round(Math.cos(a)), sn = Math.round(Math.sin(a)), all = walkIn(b); for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) if (own(b, x, z)) if (all || b.cut || x == b.x || z == b.z || x == b.x + b.w - 1 || z == b.z + b.d - 1) G.set(ix(x, z), grid(x, z));
    const near = (v, lo, n) => clamp(Math.floor((v + HALF) / CELL), lo, lo + n - 1); yield* dots(o.m.geo, null, o.c[0], 0, o.c[1], cs, sn, (x, y, z, f) => { const g = G.get(near(z, b.z, b.d) * N + near(x, b.x, b.w)); if (g) dot(g, clamp(x, g.x0, g.x0 + 15.99), y, clamp(z, g.z0, g.z0 + 15.99), f) }); yield; flood(b, G, all); lots.delete(b.id); lots.set(b.id, { key, g: G }); if (lots.size > 18) lots.delete(lots.keys().next().value); return G }
  const tall = (g, k) => { const r = g.fl[k] > NONE ? g.fl[k] : 0, lo = Math.ceil((r + .5) * 4), hi = Math.min(30, Math.floor((r + HEAD) * 4)); return !(g.up[k] & ((1 << hi + 1) - 1 & ~((1 << lo) - 1))) }; // 頭上空不空
  function flood(b, G, all) {
    const q = [], w = b.w * S, d = b.d * S, s = sim(), seen = new Uint8Array(w * d), open = (x, z) => { if (!inMap(x, z)) return false; const o = s.buildings.get(s.cellB[ix(x, z)]); return !o || walkIn(o) }, at = (x, z) => G.get(ix(b.x + (x / S | 0), b.z + (z / S | 0))), gap = (x, z, far) => { /* 缺角的基地：離外框裡「不是我的」那一格多近 */ const X = b.x + (x / S | 0), Z = b.z + (z / S | 0), p = x % S, q = z % S; for (const [a, c, e] of [[-1, 0, p], [1, 0, S - 1 - p], [0, -1, q], [0, 1, S - 1 - q]]) { const A = X + a, C = Z + c; if (e * DU < far && A >= b.x && C >= b.z && A < b.x + b.w && C < b.z + b.d && !own(b, A, C) && open(A, C)) return true } return false }, kk = (x, z) => (z % S) * S + x % S;
    const add = (x, z, f) => { const i = z * w + x; if (seen[i]) return; const g = at(x, z); if (!g) return; const k = kk(x, z), h = g.fl[k] > NONE ? g.fl[k] : 0; if (Math.abs(h - f) > .5 || !tall(g, k) || g.wa[k] > h) return; if (!all) { const X = b.x + (x / S | 0), Z = b.z + (z / S | 0); if (!(x * DU < YARD && open(b.x - 1, Z) || (w - 1 - x) * DU < YARD && open(b.x + b.w, Z) || z * DU < YARD && open(X, b.z - 1) || (d - 1 - z) * DU < YARD && open(X, b.z + b.d) || b.cut && gap(x, z, YARD))) return } seen[i] = 1; q.push(x, z, h) };
    for (let x = 0; x < w; x++) { add(x, 0, .1); add(x, d - 1, .1) } for (let z = 0; z < d; z++) { add(0, z, .1); add(w - 1, z, .1) } if (b.cut) for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) if ((x % S == 0 || x % S == S - 1 || z % S == 0 || z % S == S - 1) && own(b, b.x + (x / S | 0), b.z + (z / S | 0)) && gap(x, z, DU / 2)) add(x, z, .1); for (let n = 0; n < q.length; n += 3) { const x = q[n], z = q[n + 1], h = q[n + 2]; if (x) add(x - 1, z, h); if (x < w - 1) add(x + 1, z, h); if (z) add(x, z - 1, h); if (z < d - 1) add(x, z + 1, h) }
    for (const [i, g] of G) { g.no = new Uint8Array(S * S); const X = (i % N - b.x) * S, Z = ((i / N | 0) - b.z) * S; for (let c = 0, k = 0; c < S; c++) for (let a = 0; a < S; a++, k++) if (!seen[(Z + c) * w + X + a]) g.no[k] = 1 } }
  const chunk = (x, z) => (z >> 4) * NC + (x >> 4), geoId = m => m?.geometry?.id || 0;
  // 這一格長什麼樣子；變了就重點一次
  function sig(x, z, i) { const s = sim(), b = s.buildings.get(s.cellB[i]), k = chunk(x, z), f = s.farm?.[i] || 0, e = f && W.farm?.C.get(k); return b ? shut(b) ? 'x' + b.id : `${b.id}|${W.build.of(b.id)?.m.geo.id}|${b.rot}|${+walkIn(b)}` : `${s.road[i] || s.elev?.[i] || s.rl?.[i] ? geoId(W.roads.chunks.get(k)?.mesh) : 0},${geoId(W.mega?.bank.C.get(k)?.a)},${geoId(W.mega?.bank.C.get(k)?.b)},${f},${geoId(e?.bank)},${geoId(e?.tea)},${s.trees[i]},${s.pyl?.[i] || 0}` + (W.hills?.near(x, z) ? '|' + W.hills.rev : '') }
  function* make(x, z, i) {
    const s = sim(), b = s.buildings.get(s.cellB[i]), key = sig(x, z, i); if (b && shut(b)) return { key, solid: true }; const g = grid(x, z), k = chunk(x, z), hill = s.terrain[i] == T.HILL, wet = s.terrain[i] == T.WATER, br = W.bridgeAt(x, z), f = s.farm?.[i] || 0; g.key = key; if (br) g.base = W.roadY; else if (hill || b?._c?.mt) g.base = W.groundY; const way1 = W.hills?.geos(g.x0 + 8, g.z0 + 8) || []; if (way1.length && !s.road[i]) g.base ||= W.groundY;
    let in0 = null; if (b) { const L = (yield* lot(b))?.get(i); if (!L) return { key, solid: true }; g.fl.set(L.fl); g.wa.set(L.wa); g.up.set(L.up); g.cm.set(L.cm); in0 = L.no }
    if (s.road[i] || s.elev?.[i] || s.rl?.[i]) yield* part(W.roads.chunks.get(k)?.mesh?.geometry, i, g); const bk = !b && W.mega?.bank.C.get(k); if (bk) { yield* part(bk.a?.geometry, i, g, bk.ox, bk.oz); yield* part(bk.b?.geometry, i, g, bk.ox, bk.oz) }
    if (f) { const e = W.farm?.C.get(k); if (e) { yield* part(e.bank?.geometry, i, g, e.ox, e.oz); yield* part(e.tea?.geometry, i, g) } } if (f == 5) g.step = .75; /* 魚塭的水泥堤岸高一點，還是跨得上去 */
    for (const [q, ox, oy, oz] of way1) yield* part(q, i, g, ox, oz, oy, .12); /* 步道斜斜的，點密一點才不會漏掉一塊踏板 */
    yield* things(g, x, z); g.no = in0 ? Uint8Array.from(in0) : new Uint8Array(S * S); const way = !b && s.road[i] > 0; g.shut = !!b && !walkIn(b);
    for (let q = 0, c = 0; c < S; c++) for (let a = 0; a < S; a++, q++) { const X = g.x0 + (a + .5) * DU, Z = g.z0 + (c + .5) * DU; if (g.wa[q] > NONE && g.fl[q] < g.wa[q] + .02) { g.no[q] = 1; continue } if (g.fl[q] > NONE) { if (way && g.fl[q] > .3) g.no[q] = 1; /* 花圃、護欄上面不站人；矮的分隔島可以跨過去 */ continue } if (b) continue; if (wet && W.groundY(X, Z) < DRY) g.no[q] = 1; else if (f == 1 || f == 2) g.no[q] = ridge(f, X, Z) ? 0 : 1; else if (f == 5) g.no[q] = 1 } g.wa = null; return g }
  // 水田和菜園：只走田埂和菜畦的邊
  function ridge(f, X, Z) { const i = ix(cellAt(X), cellAt(Z)), s = sim(), x = X - cellAt(X) * CELL + HALF, z = Z - cellAt(Z) * CELL + HALF, W0 = 1.05; for (const [d, j] of [[x, i - 1], [CELL - x, i + 1], [z, i - N], [CELL - z, i + N]]) if (d < W0 && s.farm[j] != f) return true; if (f == 2) { const r = x % 8; return Math.min(r, 8 - r) < .8 || Math.min(z, CELL - z) < W0 } const q = fieldAt(X, Z), a = X - q.x0, c = Z - q.z0; return Math.min(a, q.fx - a, c, q.fz - c) < W0 }

  const run = (x, z, ms) => { // ms 沒給就一口氣做完
    const i = ix(x, z); if (cur?.i != i) cur = { i, it: make(x, z, i) }; const t = performance.now(); try { for (; ;) { const r = cur.it.next(); if (r.done) { C.set(i, r.value); cur = null; return true } if (ms != null && performance.now() - t > ms) return false } } catch (e) { console.error('腳下的地', x, z, e); C.set(i, { key: sig(x, z, i), solid: true }); cur = null; return true } };
  const api = {
    get size() { return C.size }, cell: (x, z) => C.get(ix(x, z)), reset() { C.clear(); lots.clear(); index = new WeakMap; clouds = new WeakMap; cur = null },
    // 站在這一點，腳踩在多高；不能站就是 NaN
    at(x, z) {
      const a = cellAt(x), b = cellAt(z); if (!inMap(a, b) || Math.abs(x) > HALF - 3 || Math.abs(z) > HALF - 3) return NaN; const g = C.get(ix(a, b)); if (!g || g.solid) return NaN; const k = Math.min(S - 1, (z - g.z0) / DU | 0) * S + Math.min(S - 1, (x - g.x0) / DU | 0); if (g.no[k]) return NaN;
      const f = g.fl[k], y0 = g.base ? g.base(x, z) : 0; this.step = g.step; if (!tall(g, k)) return NaN; return f > NONE ? y0 + f : g.base ? y0 : W.groundY(x, z) }, step: STEP,
    // 半徑 r 的人從高 y 的地方走過來，有幾個點卡住（0＝過得去，99＝正中間就不行）
    bad(x, z, y, r) { const c = this.at(x, z); if (!(c - y <= this.step && y - c <= 1.3)) return 99; let n = 0; for (let k = 0; k < 18; k++) { const o = k > 11, a = o ? (k - 12) * 1.0472 + .3 : k * .5236, d = o ? r * .55 : r, h = this.at(x + Math.sin(a) * d, z + Math.cos(a) * d); if (!(h - y <= this.step + .06 && y - h <= 1.5)) n++ } return n },
    // 鏡頭會不會卡進東西裡；細的東西（路燈、樹幹）不管
    solid(x, y, z) {
      const a = cellAt(x), b = cellAt(z); if (y < W.groundY(x, z) + .25) return true; if (!inMap(a, b)) return false; const i = ix(a, b), g = C.get(i); if (sim().cellB[i] && (!g || g.solid || g.shut && y >= 7.9)) return W.heightOfCell(a, b) + .3 > y; if (!g || g.solid) return y < W.roadY(x, z) + .25; const k = Math.min(S - 1, (z - g.z0) / DU | 0) * S + Math.min(S - 1, (x - g.x0) / DU | 0), h = y - (g.base ? g.base(x, z) : 0); if (h < (g.fl[k] > NONE ? g.fl[k] : 0) + .25) return true; const q = h * 4 | 0; return q < 32 && !!(g.cm[k] >> q & 1) },
    // 附近的格子一點一點備好：先做最近的，每一格畫面最多花 ms 毫秒
    tick(dt, x, z, fx, fz, ms = 3) {
      const X = cellAt(x + fx), Z = cellAt(z + fz), t = performance.now(); if ((scan -= dt) <= 0) { scan = .5; for (const [i, g] of C) { const a = i % N, b = i / N | 0, d = Math.max(Math.abs(a - X), Math.abs(b - Z)); if (d > 6 && C.size > 90) C.delete(i); else if (d < 3 && g.key != sig(a, b, i)) { const s = sim().buildings.get(sim().cellB[i]); if (s && shut(s)) C.set(i, { key: 'x' + s.id, solid: true }); else g.old = 1 } } }
      while (performance.now() - t < ms) { let bx = 0, bz = 0, bd = 1e9; for (let b = Z - 2; b <= Z + 2; b++) for (let a = X - 2; a <= X + 2; a++) { if (!inMap(a, b)) continue; const g = C.get(ix(a, b)); if (g && !g.old) continue; const d = Math.hypot((a + .5) * CELL - HALF - x - fx * .5, (b + .5) * CELL - HALF - z - fz * .5) + (cur?.i == ix(a, b) ? -6 : 0) + (g ? 12 : 0); if (d < bd) { bd = d; bx = a; bz = b } } if (bd > 1e8) return true; if (!run(bx, bz, Math.max(.5, ms - (performance.now() - t)))) return false } return false },
    // 出發前先把腳邊的做完
    ready(x, z, r = 1) { const X = cellAt(x), Z = cellAt(z); for (let b = Z - r; b <= Z + r; b++) for (let a = X - r; a <= X + r; a++) if (inMap(a, b) && !C.has(ix(a, b))) run(a, b) } };
  return api }
