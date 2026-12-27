// 公車：路邊候車亭（三款）與客運轉運站。正面 +z 朝馬路；公車由 +x 往 −x 開，前門停在 x＝−4.9
import { ground, patch, tree, bush, planter, signH, scooters, FX, SPR, shade } from './models-parts.js';
import { people } from './models-svc.js';
const G = '#ffffff', INK = '#37434a', ALU = '#dfe5e7', TEAL = '#1f8f74', WARM = '#fff0cc', YEL = '#f0bf2e';

/* ── 共用零件 ── */
// 斜板：四個角的上緣高度不同的一片屋頂；底面可換材質
const slab = (k, x0, x1, zb, yb, zf, yf, th, c, under = 'plain', uc = '#c9b189', edge = ALU) => k.part(() => {
  k.q([x0, yf, zf], [x1, yf, zf], [x1, yb, zb], [x0, yb, zb], 'plain', c); k.q([x0, yb - th, zb], [x1, yb - th, zb], [x1, yf - th, zf], [x0, yf - th, zf], under, uc);
  k.q([x0, yf - th, zf], [x1, yf - th, zf], [x1, yf, zf], [x0, yf, zf], 'plain', edge); k.q([x1, yb - th, zb], [x0, yb - th, zb], [x0, yb, zb], [x1, yb, zb], 'plain', edge);
  k.q([x1, yf - th, zf], [x1, yb - th, zb], [x1, yb, zb], [x1, yf, zf], 'plain', edge); k.q([x0, yb - th, zb], [x0, yf - th, zf], [x0, yf, zf], [x0, yb, zb], 'plain', edge) });
// 長椅：木座面、鋼腳，中間有扶手
const seat = (k, x, z, w, c = '#f3e3cd') => { k.box(x, .5, z, w, .1, .56, 'wood', c, { skip: '' }); k.d(() => { const n = Math.max(2, Math.round(w / 1.7)); for (let i = 0; i <= n; i++) { const X = x - w / 2 + .15 + (w - .3) * i / n; k.box(X, .1, z, .08, .4, .44, 'plain', INK, { skip: 'td' }); if (i && i < n) k.box(X, .6, z, .06, .24, .44, 'plain', INK) } }) };
// 雙面都看得到的牌子；燈箱用 LIT
const board = (k, x, y, z, w, h, s, ry = 0, t = .12, fr = INK) => k.at(x, y, z, ry, () => k.as(FX.LIT, () => k.box(0, 0, 0, w, h, t, 'plain', fr, { front: [s, G], back: [s, G], skip: '', ...(typeof s == 'string' ? { nu: 1, nv: 1 } : {}) })));
// 站牌：圓管、公車標誌、路線表
function pole(k, x, z) {
  k.cyl(x, .1, z, .26, .2, .12, 8, 'plain', '#9aa3a6'); k.tube([x, .1, z], [x, 3.95, z], .07, 6, 'plain', ALU); board(k, x, 2.86, z, 1.02, 1.02, SPR.busi, 0, .22, '#14614a'); board(k, x, 1.18, z, .84, 1.6, SPR.busr, 0, .2, ALU);
  k.d(() => k.blob(x, 4, z, .13, .13, .13, ALU, G, 0, 'plain', -1)) }
// 到站看板：吊在屋簷下
const led = (k, x, y, z, w = 2.5, s = SPR.led0) => { board(k, x, y, z, w, w * .25, s, 0, .16, '#1c2225'); k.d(() => { for (const q of [-.35, .35]) k.tube([x + w * q, y + w * .25, z], [x + w * q, y + w * .25 + .4, z], .03, 3, 'plain', INK) }) };
// 導盲磚：沿路邊一條，前門的位置放大一塊
const tactile = k => k.d(() => { k.flat(-7.7, 7.28, 7.7, 7.72, .125, 'plain', YEL); k.flat(-5.6, 6.5, -4.2, 7.72, .13, 'plain', '#e6b21f'); for (let i = 0; i < 26; i++) k.flat(-7.5 + i * .59, 7.34, -7.5 + i * .59 + .3, 7.66, .135, 'plain', '#f7cf55') });
// 公共單車：每台一模一樣，用印章蓋
const TAU = 6.28319, ring = (k, y, z, r0, r1, c) => k.part(() => { const n = 12; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, p = (r, t) => [0, y + Math.cos(t) * r, z + Math.sin(t) * r]; k.q2(p(r1, a), p(r1, b), p(r0, b), p(r0, a), 'plain', c) } });
const bike = (k, x, z, ry, c = '#f08a24') => k.at(x, .1, z, ry, () => k.stamp('ubike' + c, k => k.as(FX.OFF, () => { const T = (a, b, r, q) => k.tube([0, ...a], [0, ...b], r, 4, 'plain', q);
  for (const q of [-.56, .56]) { ring(k, .36, q, .29, .37, '#23282b'); ring(k, .36, q, .03, .08, '#aeb6ba') } T([.36, -.56], [.36, -.1], .05, '#3a4246'); T([.36, -.1], [.92, -.28], .045, G); T([.36, -.1], [.74, .4], .055, c); T([.36, .56], [1.02, .36], .045, G); T([.62, -.18], [.36, -.56], .035, G); k.box(0, .92, -.3, .17, .08, .3, 'plain', '#2b3033', { skip: '' }); k.box(0, .46, -.62, .1, .34, .36, 'plain', c, { skip: '' }); k.tube([-.27, 1.06, .32], [.27, 1.06, .32], .03, 4, 'plain', '#2b3033'); k.box(0, .74, .56, .34, .24, .26, 'plain', '#4d565b', { skip: '' }) })));
// 單車租借站：n 個車柱、停 list 裡的幾台，旁邊一座機台
function dock(k, x, z, n, list, ry = 0) { k.at(x, 0, z, ry, () => { k.box(0, .08, -.62, n * .92, .06, .5, 'plain', '#8f989c'); k.d(() => { for (let i = 0; i < n; i++) { const X = (i - (n - 1) / 2) * .92; k.box(X, .12, -.66, .22, .78, .26, 'plain', ALU); k.box(X, .9, -.66, .24, .07, .28, 'plain', '#3c464b'); k.as(FX.HEAD, () => k.box(X, .74, -.52, .08, .06, .03, 'plain', '#48d07a', { skip: '' })); if (list.includes(i)) bike(k, X, .1, Math.PI) } const X = n * .46 + .5; k.box(X, .08, -.6, .52, 1.75, .32, 'plain', '#f08a24', { front: [SPR.ubk, G] }) }) }) }
// 後方：草皮、樹與矮籬
const back = (k, z0, trees) => { patch(k, 0, (z0 - 8) / 2, 16, z0 + 8, 'grass', G, .1); k.d(() => { k.box(0, .06, z0 + .1, 15.8, .16, .22, 'plain', '#cfc9bc'); k.box(0, .1, -7.55, 15.6, .8, .5, 'leaf', '#7fae4e') }); for (const [x, z, h, t] of trees) tree(k, x, .1, z, h, t) };
const lampPost = (k, x, z) => k.d(() => { k.tube([x, .1, z], [x, 4.2, z], .09, 4, 'plain', INK); k.as(FX.NIGHT, () => k.blob(x, 4.4, z, .36, .36, .36, '#fff0c8', '#fff6de', 0, 'emit', -1)); (k.glow ||= []).push([x, z, '#ffd89a', 7]) });
const queue = (k, sit) => { people(k, [[-4.2, 6.75, 0], [-2.7, 6.9, .15], [-.9, 6.8, -.2], [1.1, 6.95, .1]], { wait: 1 }); if (sit) people(k, sit, { sit: 1, wait: 1 }) };

/* ── 候車亭三款 ── */
const SHELTER = [
  // 都會款：鋼柱、往路邊微微上翹的薄屋頂、木條天花、玻璃背牆、廣告燈箱
  k => {
    ground(k, 16, 16, 'pave', G); patch(k, 0, 5.8, 16, 4.4, 'stone', '#eceae4', .11); tactile(k); const x0 = -5.6, x1 = 4.7, zb = 4.2;
    for (const x of [-4.9, -.5, 4]) { k.box(x, .1, zb, .2, 3.3, .2, 'plain', INK, { skip: 'd' }); k.d(() => slab(k, x - .07, x + .07, 4.2, 3.44, 7.1, 3.68, .2, INK, 'plain', INK, INK)) }
    slab(k, x0, x1, 3.7, 3.56, 7.35, 3.86, .16, '#f4f6f5', 'wood', '#e2bd8c'); k.box(-.45, 3.72, 7.37, x1 - x0, .14, .05, 'plain', TEAL, { skip: '' });
    k.as(FX.NIGHT, () => { k.ceil(-4.8, 6.35, 4, 6.55, 3.6, 'emit', WARM); k.d(() => k.ceil(-4.8, 4.7, 4, 4.82, 3.46, 'emit', WARM)) });
    k.as(FX.OFF, () => { for (const [a, b] of [[-4.75, -.65], [-.35, 3.85]]) { k.box((a + b) / 2, .45, zb, b - a, 1.25, .05, 'plain', '#b9d6da', { skip: '' }); k.d(() => { k.box((a + b) / 2, 1.7, zb, b - a, .08, .1, 'plain', INK, { skip: '' }); for (const s of [1, -1]) k.wall(s > 0 ? a : b, zb + s * .035, s > 0 ? b : a, zb + s * .035, 1.34, 1.44, 'plain', '#f1f7f7') }) } }, .5);
    seat(k, -1.7, 4.95, 5.6); board(k, 2.9, .95, 4.3, 1.05, 2, SPR.busm, 0, .1); board(k, 4.42, .32, 5.75, 1.42, 2.5, SPR.ad0, Math.PI / 2, .3); led(k, -3.9, 2.72, 6.75);
    pole(k, -6.6, 7.1); k.d(() => { for (const [x, c] of [[5.7, '#3f8f5f'], [6.5, '#3b7fb0']]) { k.box(x, .1, 5.9, .62, .95, .6, 'plain', c); k.box(x, 1.05, 5.9, .68, .08, .66, 'plain', INK) } });
    dock(k, -3.7, 1, 7, [0, 1, 3, 4, 6]); back(k, -2.2, [[-5.6, -5.2, 6.4, 0], [-.6, -5.4, 5.8, 0], [4.8, -5, 6.6, 0]]); planter(k, 4.6, .1, .7, 4.6, 1.5, .5); lampPost(k, 7, .9);
    (k.glow ||= []).push([-.4, 6.2, '#ffe9bd', 8]); queue(k, [[-3.2, 5, 0], [.2, 5, 0]]) },
  // 小鎮款：紅磚矮牆、白柱、紅瓦斜頂的老式候車亭，旁邊一棵大榕樹
  k => {
    ground(k, 16, 16, 'paveR', '#f3e6dc'); patch(k, 0, 6.35, 16, 3.3, 'pave', G, .11); tactile(k); const X = -1, w = 7.4, zb = 3.4, zf = 6.4;
    k.box(X, .08, 4.9, w + .7, .18, 3.9, 'plain', '#cfc8ba'); for (const x of [X - w / 2, X, X + w / 2]) for (const z of [zb, zf]) { if (z == zf && x == X) continue; k.box(x, .2, z, .34, 2.75, .34, 'plain', '#f3efe4', { skip: 'td' }) }
    k.box(X, .2, zb, w, 1.05, .24, 'brick', G); k.box(X - w / 2, .2, 4.5, .24, 1.05, 2, 'brick', G); k.box(X + w / 2, .2, 4.5, .24, 1.05, 2, 'brick', G);
    k.d(() => { for (const [x, z, a, d] of [[X, zb, w + .1, .34], [X - w / 2, 4.5, .34, 2.1], [X + w / 2, 4.5, .34, 2.1]]) k.box(x, 1.25, z, a, .1, d, 'plain', '#e9e3d4', { skip: '' }); for (let i = 0; i < 12; i++) if (i != 5 && i != 6) k.box(X - w / 2 + .5 + i * .59, 1.35, zb, .08, 1.3, .08, 'plain', '#8a5a3a', { skip: 'td' }); k.box(X, 2.62, zb, w, .12, .12, 'plain', '#8a5a3a', { skip: '' }) });
    k.box(X, 2.92, zb, w + .5, .2, .26, 'plain', '#7a4c30', { skip: '' }); k.box(X, 2.92, zf, w + .5, .2, .26, 'plain', '#7a4c30', { skip: '' }); k.gable(X, 3.1, 4.9, w + .3, 3.4, 1.15, 'rtile', '#d86a48', { ov: .5, gc: ['plain', '#f3efe4'], under: 1 }); k.d(() => { k.box(X, 4.2, 4.9, w + 1.2, .2, .3, 'plain', '#b9502f', { skip: '' }); for (const s of [-1, 1]) k.box(X + s * (w / 2 + .6), 4.24, 4.9, .3, .36, .36, 'plain', '#b9502f', { skip: '' }) });
    k.as(FX.NIGHT, () => k.d(() => k.blob(X, 2.75, 5, .2, .2, .2, WARM, WARM, 0, 'emit', -1))); signH(k, X, 3.0, zf + .12, 2.6, .66, SPR.buss, .1); seat(k, X, 4.05, 5.8, '#e6cbb0'); board(k, X + 2.5, 1.5, zb + .16, 1, 1.3, SPR.busm, 0, .06, '#8a5a3a'); pole(k, -6.4, 7.1);
    tree(k, -4.6, .1, -2.6, 9.2, 1); k.cyl(-4.6, .08, -2.6, 2.7, 2.7, .55, 14, 'plain', '#c9bfae', { cap: 't', capL: 'grass', capC: G }); k.d(() => { k.cyl(1.2, .1, -3, .8, .8, .72, 10, 'plain', '#d8d2c4'); k.cyl(1.2, .1, -3, .3, .5, .7, 8, 'plain', '#bdb6a6', { cap: '' }); for (const [x, z] of [[-.1, -3], [2.5, -3], [1.2, -4.3], [1.2, -1.7]]) k.cyl(x, .1, z, .34, .3, .48, 8, 'plain', '#cbc4b4') });
    patch(k, 5.9, -3.4, 4, 8.6, 'grass', G, .1); k.d(() => { k.box(3.86, .06, -3.4, .2, .18, 8.6, 'plain', '#cfc9bc'); for (let i = 0; i < 9; i++) bush(k, 4.8 + (i % 2) * 1.6, .1, -7 + i * .95, k.rnd(.55, .8)) }); board(k, 6.2, 1.1, 3.4, 2.4, 1.5, 'mural', 0, .14, '#8a5a3a'); k.d(() => { for (const s of [-1, 1]) k.box(6.2 + s * 1.05, .1, 3.4, .14, 1.1, .14, 'plain', '#8a5a3a', { skip: 'td' }); k.gable(6.2, 2.7, 3.4, 2.7, .5, .3, 'plain', '#b9502f', { ov: .1 }) }); lampPost(k, 6.9, .6);
    (k.glow ||= []).push([X, 5.6, '#ffdca0', 7]); queue(k, [[-2.6, 4.1, 0], [.4, 4.1, 0]]); people(k, [[-.1, -3, 1.57], [2.5, -3, -1.57]], { sit: 1, arm: 5, who: ['elder', 'elder2'] }) },
  // 弧頂款：白色鋼肋撐起一片湖水綠弧板，屋頂後段鋪太陽能板
  k => {
    ground(k, 16, 16, 'pave', '#eef0ee'); patch(k, 0, 5.9, 16, 4.2, 'paveR', '#e6d2c4', .11); tactile(k); const X0 = -5.2, X1 = 4.4, P = k.lod ? [[4, 0], [3.95, 2.5], [5.2, 3.72], [7.4, 3.95]] : [[4.1, 0], [3.9, 1.3], [3.95, 2.4], [4.3, 3.15], [5.05, 3.66], [6.1, 3.92], [7.45, 3.98]];
    k.as(FX.OFF, () => { for (let i = 1; i < P.length - 1; i++) { const [z0, y0] = P[i], [z1, y1] = P[i + 1], c = shade('#7cc7ba', .94 + (i % 2) * .06); k.part(() => { k.q([X0, y1, z1], [X1, y1, z1], [X1, y0, z0], [X0, y0, z0], 'plain', c); k.q([X0, y0 - .05, z0], [X1, y0 - .05, z0], [X1, y1 - .05, z1], [X0, y1 - .05, z1], 'plain', '#d9efe9') }) } }, .5);
    for (const x of k.lod ? [X0, X1] : [X0, -2, 1.2, X1]) k.pipe(P.map(([z, y]) => [x, y + .1, z]), .11, 5, '#f7f9f8', 'plain'); k.tube([X0 - .3, 4.06, 7.45], [X1 + .3, 4.06, 7.45], .1, 5, 'plain', '#f7f9f8'); k.d(() => { k.tube([X0 - .3, 2.5, 3.92], [X1 + .3, 2.5, 3.92], .08, 4, 'plain', '#f7f9f8'); k.as(FX.OFF, () => { for (let i = 0; i < 3; i++) k.q([X0 + .3 + i * 3.2, 3.99, 6.1], [X0 + 2.9 + i * 3.2, 3.99, 6.1], [X0 + 2.9 + i * 3.2, 3.74, 5.05], [X0 + .3 + i * 3.2, 3.74, 5.05], 'solar', G, { nu: 1.3, nv: .5 }) }) });
    k.as(FX.NIGHT, () => k.ceil(X0 + .4, 6.9, X1 - .4, 7.06, 3.86, 'emit', WARM)); seat(k, -1.6, 4.85, 5.2); led(k, -3.6, 3, 6.9); board(k, 3.2, 1.05, 4.5, 1.1, 1.9, SPR.busm, 0, .1); board(k, 5.6, .15, 6, 1.42, 2.6, SPR.ad1, Math.PI / 2, .34); pole(k, -6.6, 7.1);
    k.d(() => { for (const x of [-5.4, -1.9, 1.6]) planter(k, x, .1, 1.9, 2.6, 1, .55, '#e4e2da') }); k.as(FX.LIT, () => k.box(6.4, .1, 2.2, 1.3, 2.05, .9, 'plain', '#d8443a', { front: [SPR.vend, G] })); k.d(() => { k.flat(2.4, -2, 7.6, 1.2, .115, 'plain', '#8d9294'); for (let i = 0; i < 5; i++) k.flat(2.5 + i * 1.2, -1.9, 2.58 + i * 1.2, 1.1, .125, 'plain', G) }); scooters(k, 2.6, 7.4, -.4, 4, Math.PI);
    back(k, -2.6, [[-6, -5.4, 6, 0], [-2, -5.6, 6.8, 0], [2.2, -5.4, 6, 0], [6.2, -5.6, 6.6, 0]]); k.d(() => { for (let i = 0; i < 7; i++) bush(k, -7 + i * 2.2, .1, -3.6, k.rnd(.6, .85)) }); lampPost(k, -7, 0);
    (k.glow ||= []).push([-.4, 6.2, '#e6f6ea', 8]); queue(k, [[-3.1, 4.9, 0], [-.4, 4.9, 0]]) }];
export const BUSN = SHELTER.length;

export const transit = {
  bus(k, v = 0) { SHELTER[v % SHELTER.length](k) } };
