// 市區裡劃了分區還沒蓋的空地：雜草、泥地水窪、碎石停車場、菜園、舊水泥地；沿路的鐵皮圍籬、水泥管、土堆、停著的車。
import { N, CELL, HALF, T, ix, inMap } from './data.js';
import { hash, lin, Geo } from './world-util.js';
export const LOT = { WEED: 1, DIRT: 2, PARK: 3, GARDEN: 4, SLAB: 5 };
const CH = 16, NC = N / CH, WD = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const FENCE = ['#4f8a68', '#4f8a68', '#4a7aa3', '#b9bcb8', '#c9c6bb', '#a8705a'].map(lin), CAR = ['#f4f4f1', '#f4f4f1', '#d5d8da', '#b3b8bd', '#5b6169', '#3b4148', '#2f5d8f', '#a83a30', '#c9b88f'].map(lin), SCO = ['#f0f0ee', '#d94a3a', '#3f7fbf', '#e8b23a', '#4b4f55'].map(lin);
// 自製物件的外形（原點在地面，長邊沿 x）
export function lotGeo(n) {
  const g = new Geo; if (n == 'x_fence') { // 一格長的鐵皮圍籬，浪板用摺面表現
    const S = 16, w = 16 / S; for (let i = 0; i < S; i++) { const x0 = -8 + i * w, z0 = i & 1 ? .07 : -.07, z1 = -z0, k = i & 1 ? 1 : .84; g.color([k, k, k]); g.quad([x0, .1, z0], [x0 + w, .1, z1], [x0 + w, 2.3, z1], [x0, 2.3, z0], [(z0 - z1) * -.0 + (i & 1 ? .14 : -.14), 0, .99]); g.quad([x0 + w, .1, z1], [x0, .1, z0], [x0, 2.3, z0], [x0 + w, 2.3, z1], [i & 1 ? -.14 : .14, 0, -.99]) } g.color([.55, .55, .55]).box(0, 2.24, 0, 16, .12, .2) }
  else if (n == 'x_pile') { g.color([.52, .40, .27]).ball(0, .1, 0, 2.6, 1.7, 2.1, 1, .3, 4); g.color([.44, .33, .22]).ball(1.9, 0, .8, 1.5, .9, 1.4, 0, .25, 8) }
  else if (n == 'x_pipe') { const tube = (x, y) => { const R = .8, r = .62, L = 2.6, K = 9; for (let i = 0; i < K; i++) { const a = i / K * 6.283, b = (i + 1) / K * 6.283, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), m = (a + b) / 2, P = (c, s, q, z) => [x + c * q, y + s * q, z]; g.color([.66, .64, .60]); g.quad(P(ca, sa, R, L), P(ca, sa, R, -L), P(cb, sb, R, -L), P(cb, sb, R, L), [Math.cos(m), Math.sin(m), 0]); g.color([.24, .23, .22]); g.quad(P(cb, sb, r, L), P(cb, sb, r, -L), P(ca, sa, r, -L), P(ca, sa, r, L), [-Math.cos(m), -Math.sin(m), 0]); g.color([.74, .72, .68]); g.quad(P(cb, sb, R, L), P(cb, sb, r, L), P(ca, sa, r, L), P(ca, sa, R, L), [0, 0, 1]); g.quad(P(ca, sa, R, -L), P(ca, sa, r, -L), P(cb, sb, r, -L), P(cb, sb, R, -L), [0, 0, -1]) } }; tube(-.82, .8); tube(.82, .8); tube(0, 2.2) }
  else if (n == 'x_shed') g.color([.62, .64, .64]).box(0, 0, 0, 3.4, 2.3, 2.6).color([.30, .42, .55]).box(0, 2.3, 0, 3.9, .16, 3.2).color([.30, .27, .24]).box(.7, 0, 1.31, .9, 1.9, .04);
  return g.build() }
export function createLots(W) {
  const { sim } = W, L = new Uint8Array(N * N), sig = new Array(NC * NC).fill(''), I = new Int32Array((N + 1) * (N + 1)), J = new Int32Array((N + 1) * (N + 1));
  const at = (x, z) => inMap(x, z) ? L[ix(x, z)] : 0, road = (x, z) => inMap(x, z) ? sim.road[ix(x, z)] : 0;
  function chunk(id) {
    const X = id % NC * CH, Z = (id / NC | 0) * CH, p = {}, put = (n, ...a) => (p[n] ||= []).push(a);
    for (let z = Z; z < Z + CH; z++) for (let x = X; x < X + CH; x++) {
      const t = at(x, z); if (!t || sim.trees[ix(x, z)]) continue; const cx = (x + .5) * CELL - HALF, cz = (z + .5) * CELL - HALF, h = k => hash(x, z, 100 + k), lot = hash(x >> 1, z >> 1, 31), g = (a = 1) => { const q = .8 + h(40) * .4; return [q * a, q, q * .9] };
      if (t == LOT.WEED || t == LOT.SLAB && h(1) < .5) for (let k = 0; k < (t == LOT.WEED ? 14 : 4); k++) { const f = hash(x >> 1, z >> 1, 44); put(hash(x, z, k + 60) < (f < .45 ? .42 : .06) ? 'wild' : 'weed', cx + (hash(x, z, k) - .5) * 15, -.03, cz + (hash(x, z, k + 20) - .5) * 15, k * 1.7, .75 + hash(x, z, k + 40) * .8, hash(x, z, k + 60) < (f < .45 ? .42 : .06) ? f < .15 ? [1, 1, 1] : f < .3 ? [1, .72, .12] : [.86, .42, .82] : g()) }
      if (t == LOT.WEED || t == LOT.DIRT) { const n = h(2) < .35 ? 0 : h(2) < .8 ? 1 : 3; for (let k = 0; k < n; k++) put(hash(x, z, k + 65) < .2 ? 'bush1' : 'bush', cx + (hash(x, z, k + 5) - .5) * 12, 0, cz + (hash(x, z, k + 25) - .5) * 12, k * 2.1, .9 + hash(x, z, k + 45) * .9, g()) }
      if (t == LOT.DIRT) { if (h(3) < .34) put('x_pile', cx + (h(4) - .5) * 7, 0, cz + (h(5) - .5) * 7, h(6) * 6, .8 + h(7) * .6, null); else if (h(3) < .55) put('x_pipe', cx + (h(4) - .5) * 6, 0, cz + (h(5) - .5) * 6, h(6) * 6, 1, null) }
      if (t == LOT.GARDEN && h(8) < .22) put('x_shed', cx + (h(4) - .5) * 8, 0, cz + (h(5) - .5) * 8, (h(6) * 4 | 0) * Math.PI / 2, 1, null);
      if (t == LOT.PARK) for (let r = 0; r < 2; r++) for (let k = 0; k < 5; k++) { const q = hash(x * 5 + k, z * 2 + r, 77); if (q > .62) continue; const wx = cx - 8 + (k + .5) * 3.2, wz = cz + (r ? 4.1 : -4.1); if (q < .07) { for (let m = 0; m < 3; m++) put('v:scooter0', wx - .9 + m * .9, .02, wz + (r ? 1.4 : -1.4), (r ? 0 : Math.PI) + .15, .9, SCO[(q * 971 + m) * 7 % SCO.length | 0]) } else put('v:car', wx + (hash(x, k, r) - .5) * .3, .02, wz + (hash(z, k, r) - .5) * .5, (hash(k, x + z, r) < .5 ? 0 : Math.PI) + (hash(k, z, 3) - .5) * .06, .92, CAR[q * 997 % CAR.length | 0]) }
      // 圍籬：同一塊地用同一色，留一格當出入口
      if (t == LOT.DIRT || t == LOT.SLAB || t == LOT.WEED && lot > .72) { const c = FENCE[lot * 97 % FENCE.length | 0]; for (let d = 0; d < 4; d++) { const [a, b] = WD[d]; if (!road(x + a, z + b)) continue; if (hash(x, z, 60 + d) < .17) continue; put('x_fence', cx + a * 7.75, .0, cz + b * 7.75, d * Math.PI / 2, 1, c) } } }
    W.scatter.set('lot' + id, Object.keys(p).length ? p : null, (X + CH / 2) * CELL - HALF, (Z + CH / 2) * CELL - HALF) }
  // 市區：六格內至少有 12 格蓋了房子才算，新劃的郊外不會憑空出現圍籬
  return { type: L, sync() {
    const sum = (A, x, z, r) => { const x0 = Math.max(0, x - r), z0 = Math.max(0, z - r), x1 = Math.min(N, x + r + 1), z1 = Math.min(N, z + r + 1), M = N + 1; return A[z1 * M + x1] - A[z0 * M + x1] - A[z1 * M + x0] + A[z0 * M + x0] };
    for (let z = 0; z < N; z++) for (let x = 0, r = 0, q = 0; x < N; x++) { const i = ix(x, z), k = (z + 1) * (N + 1) + x + 1; r += sim.cellB[i] ? 1 : 0; q += sim.cellB[i] || sim.zone[i] || sim.road[i] ? 1 : 0; I[k] = I[k - N - 1] + r; J[k] = J[k - N - 1] + q }
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const i = ix(x, z); if (sim.cellB[i] || sim.road[i] || sim.terrain[i] != T.LAND) { L[i] = 0; continue } const n = sum(I, x, z, 6); if (sim.elev?.[i] || sim.rl?.[i]) { /* 高架底下 */ const h = hash(x >> 2, z >> 2, 33); L[i] = sim.elev[i] && sim.elv[i] < 4 || n < 6 ? 0 : sim.stAt?.[i] ? LOT.SLAB : h < .62 ? LOT.PARK : h < .8 ? LOT.SLAB : LOT.WEED; continue } if (!sim.zone[i]) { L[i] = n > 9 && sum(J, x, z, 3) > 25 ? LOT.WEED : 0; continue } if (n < 12) { L[i] = 0; continue } const h = hash(x >> 1, z >> 1, 30); L[i] = h < .36 ? LOT.WEED : h < .55 ? LOT.DIRT : h < .75 ? LOT.PARK : h < .89 ? LOT.GARDEN : LOT.SLAB }
    for (let c = 0; c < NC * NC; c++) { const X = c % NC * CH, Z = (c / NC | 0) * CH; let s = ''; for (let z = Z; z < Z + CH; z++) for (let x = X; x < X + CH; x++) { const t = L[ix(x, z)]; s += t ? t + (sim.trees[ix(x, z)] ? 'T' : '') + (road(x, z + 1) ? 1 : 0) + (road(x + 1, z) ? 1 : 0) + (road(x, z - 1) ? 1 : 0) + (road(x - 1, z) ? 1 : 0) : '.' } if (s != sig[c]) { sig[c] = s; chunk(c) } } } } }
