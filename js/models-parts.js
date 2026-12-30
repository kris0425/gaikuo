// 台灣街景零件：水塔、頂樓加蓋、騎樓、招牌、鐵窗、冷氣、樹、機車……各模型共用
import { FX, SPR, shade, mixc, col, rect } from './models-kit.js';
export const TIN = ['#3f8f6b', '#3b7fb0', '#a8523f', '#c3cacc', '#5b7f8f', '#7fae98', '#b9705a'], CONC = '#cfccc4', STEEL = '#dfe5e8', GREENS = [['#38683a', '#86b556'], ['#3f7440', '#97bf60'], ['#376650', '#7db06c'], ['#51793a', '#adc566']];
export const SCOOT = ['#d8483b', '#f1f1ee', '#2f6fb0', '#30363b', '#f2c14e', '#4aa58a', '#e58fa3'];
// 基地地面：建物周圍畫一圈暗的接觸陰影。B＝[x0,z0,x1,z1] 建物外框
export function ground(k, w, d, L, c, B, y = .08) {
  const X = w / 2, Z = d / 2; if (k.lod || !B) return k.flat(-X, -Z, X, Z, y, L, c); const [a, b, e, f] = B, D = shade(c, .6), C = col(c), q = (p0, p1, p2, p3, cs) => { uvq(k, [p0, p1, p2, p3], y, L, cs) };
  q([-X, Z], [X, Z], [e, f], [a, f], [C, C, D, D]); q([X, Z], [X, -Z], [e, b], [e, f], [C, C, D, D]); q([X, -Z], [-X, -Z], [a, b], [e, b], [C, C, D, D]); q([-X, -Z], [-X, Z], [a, f], [a, b], [C, C, D, D]); q([a, f], [e, f], [e, b], [a, b], [D, D, D, D]); return k
}
// 地面四邊形，貼圖用世界座標
import { META } from './models-kit.js';
import { bikeOf, parkedCar, parkedMoto } from './models-veh.js';
export function uvq(k, P, y, L, C) { const m = META[L], n = k.n, cs = Array.isArray(C) && typeof C[0] != 'number' ? C.map(col) : [C, C, C, C].map(col); P.forEach((p, i) => k.v(p[0], y, p[1], 0, 1, 0, p[0] / m.w, -p[1] / m.h, cs[i], m.i)); k.i.push(n, n + 1, n + 2, n, n + 2, n + 3); return k }
export function patch(k, x, z, w, d, L, c, y = .12) { return k.flat(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y, L, c) }
// 不鏽鋼水塔：圓底圓頂，架在鐵架上
export function tank(k, x, y, z, s = 1, seg = 8) { if (k.lod) return k.box(x, y, z, 1.5 * s, 2.5 * s, 1.5 * s, 'plain', '#d5dadc'); k.box(x, y, z, 1.3 * s, .75 * s, 1.3 * s, 'fence', '#8c9498', { skip: 'td' }); k.as(k.fx, () => k.cyl(x, y + .95 * s, z, .86 * s, .86 * s, 1.55 * s, seg, 'pipe', STEEL, { cap: 't', dome: .42 * s, nv: 1.4 }), .55); return k }
// 頂樓加蓋鐵皮屋
export function shed(k, x, y, z, w, d, h, c, o = {}) {
  const r = o.r || 'g'; k.box(x, y, z, w, h, d, o.wl || 'tin', o.wc || mixc(c, '#ffffff', .55), { skip: 'td' }); k.d(() => { if (w > 2.4 && d > 2) k.wall(x - w * .36, z + d / 2 + .04, x + w * .36, z + d / 2 + .04, y + h * .38, y + h * .82, 'glass', '#ffffff', { nu: .8, nv: .4 }) });
  if (r == 'g') k.gable(x, y + h, z, w, d, Math.min(1.1, d * .16), 'tin', c, { ov: .35, gc: k.lod ? 0 : ['tin', mixc(c, '#ffffff', .4)] }); else k.slope(x - w / 2 - .3, x + w / 2 + .3, z - d / 2 - .3, y + h + .9, z + d / 2 + .5, y + h, 'tin', c), k.d(() => { k.t([x + w / 2, y + h, z + d / 2], [x + w / 2, y + h, z - d / 2], [x + w / 2, y + h + .8, z - d / 2], 'plain', shade(c, .7)); k.t([x - w / 2, y + h, z - d / 2], [x - w / 2, y + h, z + d / 2], [x - w / 2, y + h + .8, z - d / 2], 'plain', shade(c, .7)); k.wall(x + w / 2, z - d / 2, x - w / 2, z - d / 2, y + h, y + h + .8, 'tin', shade(c, .8)) }); return k
}
// 屋突：樓梯間
export function stair(k, x, y, z, w = 2.6, d = 3, h = 2.7, c = '#e4ddcf') { k.box(x, y, z, w, h, d, 'plain', c, { top: ['roofc', '#c9c6be'] }); k.d(() => { k.box(x, y + h, z, w + .5, .22, d + .5, 'plain', shade(c, .92)); k.wall(x - .5, z + d / 2 + .04, x + .5, z + d / 2 + .04, y, y + 2.1, 'plain', '#7d8f86') }); return k }
export function ac(k, x, y, z, ry = 0, s = 1) { return k.d(() => k.at(x, y, z, ry, () => k.box(0, 0, 0, 1.15 * s, .85 * s, .5 * s, 'plain', '#e5e7e4', { front: [SPR.dish, '#dfe2e0'], skip: 'd' }))) }
export function planter(k, x, y, z, w, d, h = .5, c = '#b9ac98') { return k.d(() => { k.box(x, y, z, w, h, d, 'plain', c, { top: ['grass', '#ffffff'] }); const n = w < 4.6 ? 1 : Math.min(3, Math.round(w / 2.4)); for (let i = 0; i < n; i++) bush(k, x + (i - (n - 1) / 2) * w / n, y + h - .3, z + k.rnd(-.1, .1) * d, Math.min(1.1, w / n * .4)) }) }
// 樹與灌木不畫進模型，只登記位置，由散佈那邊用真正的樹模型種上去。t: 0 行道樹、1 榕、2 椰子、3 木麻黃、'b' 灌木
const plant = (k, x, y, z, h, t) => { const q = k.r(); if (!k.lod) { const [ox, oy, oz, c, s, S, SY] = k.T; (k.trees ||= []).push([ox + (x * c + z * s) * S, oy + y * SY, oz + (z * c - x * s) * S, h * S, t, q]) } return k };
export const bush = (k, x, y, z, s = 1) => plant(k, x, y, z, s, 'b'), tree = (k, x, y, z, h = 6, t = 0) => plant(k, x, y, z, h, t);
// 停著的機車（長約 2.2 m，已放大）
export { bikeOf };
export const scooter = parkedMoto;
export function scooters(k, x0, x1, z, n, ry = 0) { for (let i = 0; i < n; i++) scooter(k, x0 + (x1 - x0) * (i + .5) / n, z, ry + k.rnd(-.12, .12), k.pick(SCOOT)); return k }
export const carP = parkedCar;
export const CARC = ['#f2f3f2', '#c9ced2', '#5c666e', '#2c5a8c', '#b3352c', '#e8e2d2', '#2e3338'];
// 直式招牌：伸出立面，左右兩面都有字
export function signV(k, x, y, z, h, w, i) { const s = SPR['v' + (i ?? (k.r() * 16 | 0))]; return k.as(FX.LIT, () => k.lod ? k.box(x, y, z + w / 2, .3, h, w, s, '#ffffff', { skip: 'fbtd' }) : k.box(x, y, z + w / 2 + .15, .32, h, w, 'plain', '#eceae2', { side: [s, '#ffffff'], front: ['emit', '#e9e2cc'], skip: 'bd' })) }
export function signH(k, x, y, z, w, h, s, t = .35) { return k.as(FX.LIT, () => k.lod ? k.part(() => { k.wall(x - w / 2, z + t, x + w / 2, z + t, y, y + h, s, '#ffffff'); if (w * h > 15) k.as(FX.WIN, () => k.wall(x + w / 2, z, x - w / 2, z, y, y + h, 'plain', '#8b9498')) }) : k.box(x, y, z + t / 2, w, h, t, 'plain', '#d9d6cc', { front: [s, '#ffffff'], back: ['louver', '#d9dedd'], skip: '' })) }
// 屋頂大看板＋鋼架
export function billboard(k, x, y, z, w, h, s, ry = 0, up = 1.2) { return k.at(x, y, z, ry, () => { k.as(FX.LIT, () => k.box(0, up, 0, w, h, .35, 'plain', '#8b9296', { front: [s, '#ffffff'], back: ['louver', '#9aa1a4'], skip: 'd' })); k.d(() => { for (const q of [-.4, 0, .4]) k.tube([w * q, 0, -1.6], [w * q, up + h * .8, -.2], .09, 3, 'plain', '#7e868a'), k.tube([w * q, 0, 0], [w * q, up, 0], .1, 3, 'plain', '#7e868a') }) }) }
// 遮雨棚
export function awning(k, x0, x1, y, z, dep, c, L = 'tin', drop = .55) { k.slope(x0, x1, z, y, z + dep, y - drop, L, c); return k.d(() => k.wall(x0, z + dep, x1, z + dep, y - drop - .22, y - drop, 'plain', shade(c, .85))) }
// 突出陽台板：每層一塊
export function balcony(k, x, y, z, w, dep, o = {}) { const h = o.h || 1.05, a = x - w / 2, b = x + w / 2, e = z + dep, c = o.c || '#eae5da', g = o.glass, L = g ? 'plain' : o.L || 'plain', rc = g ? '#bcd6dc' : o.rc || c; k.ceil(a, z, b, e, y - .18, 'plain', '#7f7a70'); if (g || o.L) k.wall(a, e, b, e, y - .18, y + .06, 'plain', c); const y0 = g || o.L ? y + .06 : y - .18; k.as(g ? FX.OFF : k.fx, () => { k.wall(a, e, b, e, y0, y + h, L, rc); k.wall(b, e, b, z, y0, y + h, L, rc); k.wall(a, z, a, e, y0, y + h, L, rc) }, g ? .5 : 0); if (!g && !k.lod) { const s = shade(rc, .8); k.wall(b - .05, z, b - .05, e, y, y + h, L, s); k.wall(a + .05, e, a + .05, z, y, y + h, L, s) } /* 側牆裡面那一面 */ if (h < 2) k.flat(a, z, b, e, y + .02, 'plain', '#8f897c'); if (o.top !== 0) k.flat(a, e - .14, b, e + .02, y + h, 'plain', '#f4f4f0'); return k }
// 騎樓：退縮店面、樓板底、柱列。shops: [[layer,u0,v0],…]
export const SHOP = [['shopA', 0, 1], ['shopA', 1, 1], ['shopA', 0, 0], ['shopA', 1, 0], ['shopB', 0, 1], ['shopB', 1, 1], ['shopB', 0, 0], ['shopB', 1, 0]], SHUT = [['shut', 0, 1], ['shut', 1, 1], ['shut', 0, 0], ['shut', 1, 0]];
export function arcade(k, x0, x1, zf, dep, h, shops, o = {}) {
  const n = shops.length, w = (x1 - x0) / n, zb = zf - dep, c = o.c || '#ddd6c6'; shops.forEach((s, i) => { const lit = s[0] != 'shut', t = k.lod ? '#cfcfcf' : ['#ffffff', '#ffffff', '#b9b9b9', '#b9b9b9']; k.as(lit ? FX.LIT : FX.WIN, () => k.wall(x0 + i * w, k.lod ? zf : zb, x0 + (i + 1) * w, k.lod ? zf : zb, .1, h, s[0], t, { u0: s[1], v0: s[2], nu: 1, nv: 1 })) }); if (k.lod) return k;
  /* 兩頭側牆朝裡的那一面（e：左、右要不要） */ const e = o.e || [1, 1], ws = ['#8f897c', '#c9c2b2', '#c9c2b2', '#8f897c']; if (e[0]) k.wall(x0 + .04, zf, x0 + .04, zb, .1, h, 'plain', ['#c9c2b2', '#8f897c', '#8f897c', '#c9c2b2']); if (e[1]) k.wall(x1 - .04, zb, x1 - .04, zf, .1, h, 'plain', ws); k.ceil(x0, zb, x1, zf, h, 'plain', '#a8a294'); k.q([x0, .14, zf + .1], [x1, .14, zf + .1], [x1, .14, zb], [x0, .14, zb], 'pave', ['#ffffff', '#ffffff', '#8d8d8d', '#8d8d8d']); const cw = o.cw || .6; for (let i = 0; i <= n; i++) { if (o.skipC?.includes(i)) continue; const x = i == 0 ? x0 + cw / 2 : i == n ? x1 - cw / 2 : x0 + i * w; k.box(x, .1, zf - cw / 2, cw, h - .1, cw, o.cl || 'tileW', o.cc || c, { skip: 'td' }) } return k
}
// 屋頂綠化
export function garden(k, x, y, z, w, d, n = 3) { patch(k, x, z, w, d, 'grass', '#ffffff', y + .06); return k.d(() => { for (let i = 0; i < n; i++) tree(k, x + k.rnd(-w, w) * .4, y, z + k.rnd(-d, d) * .4, k.rnd(2.6, 3.8), 0) }) }
export function pergola(k, x, y, z, w, d, h, c = '#f2eee4', n = 5) { return k.d(() => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.box(x + a * w / 2, y, z + b * d / 2, .3, h, .3, 'plain', c, { skip: n < 5 ? 'tdb' : 'td' }); for (const b of [-1, 1]) k.box(x, y + h - .26, z + b * d / 2, w + .5, .28, .2, 'plain', shade(c, .93), { skip: 't' }); for (let i = 0; i < n; i++) k.box(x - w / 2 + w * i / (n - 1), y + h, z, .28, .3, d + .8, 'plain', c, { skip: 'db' }) }) }
export function solar(k, x, y, z, w, d, n = 1) { for (let i = 0; i < n; i++) { const Z = z + (i - (n - 1) / 2) * d * 1.25; { const f = () => k.slope(x - w / 2, x + w / 2, Z - d / 2, y + .5 + d * .32, Z + d / 2, y + .45, 'solar', '#ffffff'); k.as(FX.OFF, () => k.lod ? k.two(f) : f()) } k.d(() => k.two(() => k.wall(x + w / 2, Z - d / 2, x - w / 2, Z - d / 2, y, y + .5 + d * .32, 'louver', '#c4cacc'))) } return k }
export function antenna(k, x, y, z, h) { return k.d(() => { k.tube([x, y, z], [x, y + h, z], .09, 3, 'plain', '#d5d9da', .04); k.as(FX.BLINK, () => k.box(x, y + h, z, .3, .3, .3, 'plain', '#ff4a3a')) }) }
export function flagpole(k, x, y, z, h, s = SPR.flag) { k.d(() => { k.as(k.fx, () => k.tube([x, y, z], [x, y + h, z], .1, 4, 'plain', '#dfe4e6', .06), .4); k.as(FX.FLAG, () => { for (let i = 0; i < 4; i++) { const a = i / 4, b = (i + 1) / 4, sp = { l: s.l, u0: s.u0 + (s.u1 - s.u0) * a, u1: s.u0 + (s.u1 - s.u0) * b, v0: s.v0, v1: s.v1 }, X = x + .1, w = h * .26, H = h * .17; k.q2([X + a * w, y + h - H - .2, z], [X + b * w, y + h - H - .2, z], [X + b * w, y + h - .2, z], [X + a * w, y + h - .2, z], sp, '#ffffff') } }) }); return k }
export function fence(k, x0, z0, x1, z1, h = 1.1, c = '#ffffff', L = 'fence') { return k.d(() => { k.wall(x0, z0, x1, z1, .08, h, L, c); k.wall(x1, z1, x0, z0, .08, h, L, c) }) }
export function wallB(k, x0, z0, x1, z1, h = 1.5, c = '#e9e2d3', t = .3) { const l = Math.hypot(x1 - x0, z1 - z0); return k.at((x0 + x1) / 2, 0, (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0), () => k.box(0, .05, 0, l, h, t, 'plain', c)) }
// 迴轉體：prof [[半徑, 高]…] 由下往上，平滑法線
export function lathe(k, ...a) { return k.part(() => lathe_(k, ...a)) }
function lathe_(k, x, y, z, prof, seg, L = 'plain', c = '#ffffff', o = {}) { if (k.lod) { seg = k.ls(seg); if (prof.length > 4) prof = prof.filter((_, i) => i % 2 == 0 || i == prof.length - 1) } const m = META[L], n = k.n, N = prof.length; let v = 0; const cs = Array.isArray(c) && typeof c[0] != 'number' ? c.map(col) : null, C = cs ? 0 : col(c); prof.forEach(([r, h], j) => { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(N - 1, j + 1)], dr = b[0] - a[0], dh = b[1] - a[1], l = Math.hypot(dr, dh) || 1; if (j) v += Math.hypot(r - prof[j - 1][0], h - prof[j - 1][1]) / (o.vh || m.h); for (let i = 0; i <= seg; i++) { const q = i / seg * 6.28318 + (o.a || 0), X = Math.sin(q), Z = Math.cos(q); k.v(x + X * r, y + h, z + Z * r, X * dh / l, -dr / l, Z * dh / l, i / seg * (o.nu || Math.max(1, Math.round(6.28 * prof[0][0] / m.w))), v, cs ? cs[Math.min(j, cs.length - 1)] : C, m.i) } }); for (let j = 0; j < N - 1; j++) for (let i = 0; i < seg; i++) { const a = n + j * (seg + 1) + i, b = a + seg + 1; k.i.push(a, a + 1, b + 1, a, b + 1, b) } return k }
// 斷面放樣：secs [[多邊形, y]…]，每面平直
export function loft(k, ...a) { return k.part(() => loft_(k, ...a)) }
function loft_(k, secs, L, c, o = {}) { for (let j = 0; j < secs.length - 1; j++) { const [A, y0] = secs[j], [B, y1] = secs[j + 1]; for (let i = 0; i < A.length; i++) { const e = (i + 1) % A.length; k.q([A[i][0], y0, A[i][1]], [A[e][0], y0, A[e][1]], [B[e][0], y1, B[e][1]], [B[i][0], y1, B[i][1]], L, c, { u0: i, ...o }) } } return k }
// 轉動的零件：繞 (a,b) 轉，貼圖座標改存轉軸
// 摩天輪：輪子繞 (0, cy) 慢慢轉（f 畫輪子，座標照沒轉的樣子畫），車廂掛在半徑 r、角度 a 的地方，一直正立。lit 晚上發光
export const bigWheel = (k, cy, f, lit) => { const n = k.n; k.part(() => k.as(lit ? FX.BIGN : FX.BIG, f)); for (let i = n; i < k.n; i++) { k.m[i * 3 + 2] = cy / 4; k.u[i * 2] = k.T[0]; k.u[i * 2 + 1] = 0 } return k };
// 跳出水面的海豚：照圓頂上的樣子畫（頭朝 −x），繞 (cx, cy) 轉圈，ph 是相位；只能用在 ry＝0 的座標
export const leap = (k, cx, cy, ph, f) => { const n = k.n; k.part(() => k.as(FX.LEAP, f)); for (let i = n; i < k.n; i++) { k.m[i * 3 + 2] = cy / 4; k.u[i * 2] = k.T[0] + cx; k.u[i * 2 + 1] = ph } return k };
export const gondola = (k, cy, r, a, f, lit) => { const n = k.n; k.part(() => k.as(lit ? FX.CARN : FX.CAR, f)); for (let i = n; i < k.n; i++) { k.u[i * 2] = r; k.u[i * 2 + 1] = a; k.m[i * 3 + 2] = cy / 4 } return k };
export function spin(k, fx, a, b, f) { const n = k.n; k.part(() => k.as(fx, f)); for (let i = n; i < k.n; i++) { k.u[i * 2] = a; k.u[i * 2 + 1] = b } return k }
// 小車、救護車等直接沿用車輛模型
export { FX, SPR, shade, mixc, col, rect };
