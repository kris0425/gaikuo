// 速克達：復古圓潤的台灣街車。車頭朝 +z、原點在地面；lv 0 近看、1 路邊停的、2 遠景
import { FX, META, col, shade, ICO } from './models-kit.js';
import { skin, paint } from './models-cars.js';
import { bake, outfit } from './models-people.js';
import { rng } from './data.js';
const TAU = 6.28319, G = '#ffffff', off = (c, gl = .06) => [c, 'plain', FX.OFF, gl], DARK = off('#23272b'), MAT = off('#33383c', 0), CH = off('#cdd3d6', .55), LAMP = ['#fffaf0', 'plain', FX.HEAD, .3], TAIL = ['#e02418', 'plain', FX.HEAD, .2], AMB = ['#ff9a1f', 'plain', FX.HEAD, .2];
const FZ = .98, RZ = -.76, WR = .3; // 前後輪位置、半徑
const sg = Math.sign, sup = (a, p) => { const s = Math.sin(a), c = Math.cos(a); return [sg(s) * Math.abs(s) ** p, sg(c) * Math.abs(c) ** p] };
// 橫斷面：z、半寬、底、頂、中心 x；沿車身前後放樣
const cross = (n, p = .8) => ([z, w, b, t, x = 0]) => Array.from({ length: n }, (_, i) => { const [s, c] = sup(i / n * TAU, p); return [x + s * w, (b + t) / 2 + c * (t - b) / 2, z] });
// 水平斷面：高度、中心 z、半寬、前凸、後凸；沿高度放樣
const plan = (n, p = .85) => ([y, z, w, f, r]) => Array.from({ length: n }, (_, i) => { const [s, c] = sup(i / n * TAU, p); return [s * w, y, z + c * (c > 0 ? f : r)] });
// 圓盤：朝 dir（±1）的 z 面，rx、ry 半徑，tilt 上緣往後倒
const disc = (k, x, y, z, rx, ry, dir, m, n = 12, tilt = 0) => k.as(m[2], () => k.part(() => { const C = col(m[0]), q = k.n; k.v(x, y, z + dir * .008, 0, tilt, dir, 0, 0, C, META.plain.i); for (let i = 0; i <= n; i++) { const a = i / n * TAU; k.v(x + Math.sin(a) * rx, y + Math.cos(a) * ry, z - Math.cos(a) * ry * tilt, 0, tilt, dir, 0, 0, C, META.plain.i) } for (let i = 1; i <= n; i++) dir > 0 ? k.i.push(q, q + i + 1, q + i) : k.i.push(q, q + i, q + i + 1) }), m[3]);
const ball = (k, x, y, z, r, ry, rz, c) => k.part(() => { const { v, f } = ICO[0], n = k.n, C = col(c); for (const p of v) k.v(x + p[0] * r, y + p[1] * ry, z + p[2] * rz, p[0], p[1], p[2], 0, 0, C, 0); for (const t of f) k.i.push(n + t[0], n + t[1], n + t[2]) });
// 輪胎：圓弧胎面＋兩側鋁圈；行駛中的標上輪心給著色器轉
function tire(k, z, lv) {
  const seg = [15, 8, 6][lv], T = col('#1b1e21'), A = col('#d3d8da'), B = col(lv == 1 ? '#aeb5b9' : '#4a5156'), U = k.roll ? z : 0, Q = k.roll ? WR : 0, fx = q => k.roll ? FX.WHEEL + q : FX.OFF; if (k.roll) k.wr = WR;
  const P = lv ? [[-.062, .215, -1, 0], [0, WR, 0, 1], [.062, .215, 1, 0]] : [[-.066, .2, -1, 0], [-.07, .255, -.85, .5], [0, WR, 0, 1], [.07, .255, .85, .5], [.066, .2, 1, 0]], at = (x, a, R, nx, m, c) => k.v(x, WR + Math.cos(a) * R, z + Math.sin(a) * R, nx, Math.cos(a) * m, Math.sin(a) * m, U, Q, c, 0);
  k.part(() => { k.as(fx(0), () => { const n = k.n, w = P.length; for (let i = 0; i <= seg; i++) for (const [x, R, nx, m] of P) at(x, i / seg * TAU, R, nx, m, T); for (let i = 0; i < seg; i++) for (let j = 0; j < w - 1; j++) { const a = n + i * w + j, b = a + 1, c = b + w, d = a + w; k.i.push(a, d, c, a, c, b) } }, .06);
    k.as(fx(2), () => { for (const s of [-1, 1]) for (let i = 0; i < seg; i++) { const C = (lv == 2 ? i % 2 : i % 3 == 2) ? B : A, x = s * (P.at(-1)[0] - .004), R = P[0][1] + .012, a = i / seg * TAU, b = (i + 1) / seg * TAU, m = k.v(x - s * (lv ? 0 : .018), WR, z, s, 0, 0, U, Q, C, 0), p = at(x, a, R, s, 0, C), q = at(x, b, R, s, 0, C); s > 0 ? k.i.push(m, p, q) : k.i.push(m, q, p) } }, .3) }) }
// 土除：繞輪心的一段弧，斷面圓拱
const guard = (k, z, a0, a1, R, w, m, seg, taper = .6) => skin(k, Array.from({ length: seg + 1 }, (_, i) => { const t = i / seg, a = a0 + (a1 - a0) * t, W = w * (taper + (1 - taper) * Math.sin(t * Math.PI) ** .6); return [[-1, -.06], [-.8, -.012], [0, .012], [.8, -.012], [1, -.06]].map(([x, d]) => [x * W, WR + Math.cos(a) * (R + d), z + Math.sin(a) * (R + d)]) }), m);

const pickR = (R, lv, ...f) => lv ? f[lv - 1].map(i => R[i]) : R;
export function moto(k, c, o = {}) {
  const lv = k.lod ? 2 : o.simple ? 1 : 0, n = [12, 6, 6][lv], P = paint(c, .34), SEAT = off(o.seat || '#4a3428', .1), X = cross(n), H = plan(n), dn = (i, m) => { const a = (i + .5) / m * TAU; return Math.cos(a) }; tire(k, FZ, lv); tire(k, RZ, lv);
  // 後車身：座墊下的一整件，前面是直的面板、車尾鈍圓
  skin(k, pickR([[.172, .002, .6, .62], [.17, .1, .4, .88], [.15, .185, .35, .935], [.02, .235, .345, .95], [-.3, .28, .375, .97], [-.62, .295, .47, .985], [-.9, .28, .58, 1.0], [-1.1, .235, .675, 1.005], [-1.19, .185, .725, .99], [-1.225, .1, .78, .95], [-1.227, .002, .86, .87]], lv, [0, 2, 5, 7, 10], [0, 2, 5, 7, 10]).map(cross(n, .68)), (i, j) => i > (lv ? 0 : 1) && dn(j, n) < (lv ? -.75 : -.82) ? DARK : P, { closed: 1 });
  // 座墊：前低後高的兩人座
  skin(k, pickR([[.17, .05, .93, .965], [.13, .125, .915, 1.02], [-.02, .185, .92, 1.055], [-.32, .225, .93, 1.05], [-.5, .23, .94, 1.075], [-.62, .228, .95, 1.115], [-.9, .2, .965, 1.13], [-1.06, .13, .975, 1.105], [-1.1, .04, 1.0, 1.06]], lv, [0, 2, 5, 8], [0, 2, 5, 8]).map(cross(n, .72)), SEAT, { closed: 1 });
  // 踏板：車色側裙，上面鋪腳踏墊
  skin(k, pickR([[.72, .1, .35, .4], [.62, .2, .33, .425], [.4, .235, .315, .42], [.1, .235, .32, .42], [-.12, .2, .33, .41]], lv, [1, 4], [0, 1, 4]).map(cross(n, .5)), (i, j) => dn(j, n) > .55 ? MAT : dn(j, n) < -.6 ? DARK : P, { closed: 1 });
  // 前擋板：正面圓鼓、背面深色置物箱
  skin(k, pickR([[.3, .6, .06, .05, .04], [.36, .6, .17, .1, .06], [.5, .625, .25, .125, .05], [.68, .65, .295, .145, .05], [.86, .64, .3, .145, .05], [1.0, .605, .255, .12, .05], [1.1, .575, .17, .1, .05], [1.17, .56, .1, .07, .05]], lv, [1, 3, 5, 7], [0, 2, 4, 7]).map(H), (i, j) => dn(j, n) < -.35 ? DARK : P, { closed: 1 });
  // 前土除
  guard(k, FZ, .95, -1.25, WR + .055, .115, P, [8, 3, 3][lv]);
  // 龍頭：把大燈包進去的圓殼
  skin(k, pickR([[.835, .1, 1.135, 1.335], [.82, .135, 1.1, 1.37], [.74, .165, 1.085, 1.385], [.6, .175, 1.1, 1.37], [.48, .14, 1.13, 1.335], [.41, .07, 1.17, 1.29], [.4, .02, 1.21, 1.25]], lv, [0, 3, 6], [0, 2, 4, 6]).map(cross(n, .95)), P, { closed: 1 }); if (!lv) disc(k, 0, 1.235, .84, .128, .128, 1, CH, 16); disc(k, 0, 1.235, lv ? .84 : .846, .106, .106, 1, LAMP, [16, 6, 6][lv]);
  // 把手、尾燈、排氣管、傳動箱
  k.as(FX.OFF, () => { for (const s of [-1, 1]) { if (lv) k.tube([s * .02, 1.275, .5], [s * .4, 1.295, .3], .032, 3, 'plain', '#1d2023'); else { k.tube([s * .1, 1.27, .56], [s * .28, 1.3, .39], .024, 5, 'plain', '#3a4046'); k.tube([s * .26, 1.3, .41], [s * .42, 1.295, .27], .034, 6, 'plain', '#1d2023') } } }, .1);
  skin(k, pickR([[-1.17, .165, .84, .965], [-1.235, .15, .845, .955], [-1.262, .11, .86, .94], [-1.266, .001, .9, .901]], lv, [1, 3], [1, 3]).map(cross(lv ? 6 : 12, .55)), TAIL, { closed: 1 });
  if (lv < 2) skin(k, pickR([[-.28, .03, .33, .37, -.17], [-.32, .062, .28, .4, -.185], [-.55, .072, .28, .425, -.205], [-1.0, .078, .35, .505, -.215], [-1.06, .06, .375, .495, -.215], [-1.07, .02, .42, .45, -.215]], lv, [1, 5], [0, 3, 5]).map(cross([12, 6, 6][lv], .95)), (i) => lv || i > 1 ? off('#8f979b', .45) : DARK, { closed: 1 });
  if (!lv) skin(k, pickR([[-.2, .03, .27, .37, .14], [-.24, .06, .21, .42, .155], [-.5, .07, .2, .4, .165], [-.84, .062, .22, .39, .165], [-.9, .03, .27, .35, .15]], 0).map(cross([10, 6][lv], .7)), off('#4c5257', .2), { closed: 1 });
  k.d(() => { if (lv) return k.as(FX.OFF, () => { for (const s of [-1, 1]) { k.tube([s * .2, 1.33, .52], [s * .33, 1.6, .47], .014, 3, 'plain', '#cdd3d6'); disc(k, s * .355, 1.645, .455, .085, .062, -1, off('#8ea6b4', .5), 6); disc(k, s * .355, 1.645, .47, .085, .062, 1, DARK, 6) } });
    for (const s of [-1, 1]) k.as(FX.OFF, () => k.pipe([[.12, .197], [-.05, .249], [-.4, .287], [-.8, .291], [-1.08, .245]].map(([z, w], i) => [s * w, .7 + i * .035, z]), .011, 4, '#e4e8ea', 'plain'), .5);
    // 近看的小零件：後照鏡、方向燈、煞車拉桿、前叉、避震器、儀表、扶手、車牌
    for (const s of [-1, 1]) { k.as(FX.OFF, () => { k.pipe([[s * .19, 1.34, .52], [s * .25, 1.5, .51], [s * .34, 1.6, .48]], .011, 5, '#cdd3d6', 'plain'); k.tube([s * .2, 1.285, .56], [s * .38, 1.275, .38], .009, 4, 'plain', '#cdd3d6'); k.tube([s * .1, WR, FZ], [s * .09, .68, .72], .026, 6, 'plain', '#aab1b5'); k.tube([s * .14, .37, RZ - .02], [s * .17, .7, -.66], .034, 6, 'plain', '#c3c9cc') }, .4);
      const mx = s * .355; skin(k, [[.488, .001, 1.645, 1.646, mx], [.48, .064, 1.595, 1.695, mx], [.45, .09, 1.576, 1.714, mx]].map(cross(10, 1)), CH, { closed: 1 }); disc(k, mx, 1.645, .451, .08, .06, -1, off('#8ea6b4', .6), 10);
      skin(k, [[.84, .001, .875, .876, s * .2], [.825, .04, .838, .912, s * .2], [.77, .048, .83, .92, s * .205]].map(cross(6, .95)), AMB, { closed: 1 }); skin(k, [[-1.235, .001, .74, .741, s * .2], [-1.215, .036, .705, .775, s * .2], [-1.1, .04, .7, .78, s * .185]].map(cross(6, .95)), AMB, { closed: 1 }) }
    skin(k, [[.6, .04, 1.36, 1.38], [.57, .085, 1.345, 1.4], [.47, .09, 1.31, 1.37], [.44, .04, 1.3, 1.33]].map(cross(10, .8)), DARK, { closed: 1 }); // 儀表
    k.as(FX.OFF, () => k.pipe([[-.17, 1.03, -.82], [-.19, 1.12, -1.0], [-.15, 1.15, -1.2], [.15, 1.15, -1.2], [.19, 1.12, -1.0], [.17, 1.03, -.82]], .019, 6, '#cdd3d6', 'plain'), .45); // 後扶手
    guard(k, RZ, -.75, -2.0, WR + .06, .09, DARK, 6, .9); k.as(FX.OFF, () => { k.box(0, .52, -1.225, .33, .19, .016, 'plain', '#f6f6f1', { skip: '' }); for (const [x, w] of [[-.085, .1], [.065, .15]]) k.wall(x + w / 2, -1.236, x - w / 2, -1.236, .58, .65, 'plain', '#2b2f33') }, .1);
    k.as(FX.OFF, () => { k.wall(-.045, .806, .045, .806, .73, .765, 'plain', '#e6eaec') }, .5) }) }
/* ---- 騎士 ---- */
const POSE = { hip: 1.3, knee: 1.22, sho: .78, elb: .46, lean: .19, spread: .1, head: -.1 }, DR = (r, t, b, h, n) => ({ ...outfit('rider', r), top: t, bot: b, acc: h, coat: t, knit: n }), SITZ = -.37;
// 遠景騎士：同一個坐姿的簡化版
function far(k, D, z, back, sea) { const su = sea == 'su', arm = su ? D.skin : D.top, T = [D.top, 'plain', FX.OFF, 0], y = back ? .06 : 0, L = plan(6, .9); skin(k, [[1.05 + y, z, .2, .15, .15], [1.3 + y, z + .03, .19, .13, .13], [1.62 + y, z + .09, .235, .12, .12], [1.77 + y, z + .1, .07, .06, .06], [1.92 + y, z + .13, .06, .06, .06]].map(L), i => i > 2 ? [D.skin, 'plain', FX.OFF, 0] : T, { closed: 1 });
  k.as(FX.OFF, () => { ball(k, 0, 1.98 + y, z + .13, .165, .19, .185, D.acc); ball(k, 0, 1.955 + y, z + .2, .135, .105, .135, '#39454f'); for (const s of [-1, 1]) { k.tube([s * .13, 1.1 + y, z + .02], [s * .19, 1.06 + y, z + .56], .1, 3, 'plain', D.bot, .08); k.tube([s * .19, 1.08 + y, z + .54], [s * (back ? .24 : .17), .48, z + .5], .085, 3, 'plain', su ? D.skin : D.bot, .06); k.tube([s * (back ? .24 : .17), .46, z + .44], [s * (back ? .24 : .17), .46, z + .72], .065, 3, 'plain', D.shoe); const e = back ? [s * .3, 1.4 + y, z + .2] : [s * .33, 1.42, z + .33], h = back ? [s * .16, 1.3 + y, z + .5] : [s * .37, 1.32, .3]; k.tube([s * .24, 1.64 + y, z + .09], e, .065, 3, 'plain', D.top, .055); k.tube(e, h, .055, 3, 'plain', arm, .04) } if (sea == 'wi') k.tube([0, 1.72 + y, z + .1], [0, 1.85 + y, z + .13], .125, 6, 'plain', D.knit, .115); }, 0) }
const LOOKS = [{ seat: '#4a3428' }, { seat: '#7a4a32' }, { seat: '#26292d' }];
// 春秋、夏、冬三套：[上衣或外套, 褲子, 安全帽, 圍巾]，最後一個是第二款後座的人
const RIDE = { '': [['#4a6f9c', '#30343c', '#f4f4f1'], ['#c9695a', '#3b5270', '#e9c24a'], ['#4d5560', '#2a2d33', '#d14a3c'], ['#e7dfcf', '#54606e', '#7fb8c8']],
  su: [['#f6f2e6', '#c9b48a', '#f4f4f1'], ['#ffd05c', '#6f93bd', '#e9c24a'], ['#3fa3c8', '#3b4250', '#d14a3c'], ['#f7a3b6', '#f3efe4', '#7fb8c8']], wi: [['#2c4470', '#30343c', '#f4f4f1', '#d8a13a'], ['#c4382c', '#33405c', '#e9c24a', '#efe6d2'], ['#3f5140', '#2a2d33', '#d14a3c', '#c9503f'], ['#dda33a', '#3a3f4c', '#7fb8c8', '#7d2f37']] };
export function rider(k, i, sea = '') {
  moto(k, G, LOOKS[i]); const r = rng(.13 + i * .29), A = RIDE[sea], D = A.slice(0, 3).map(d => DR(r, ...d))[i], E = DR(r, ...A[3]), who = sea ? 'rider.' + sea : 'rider';
  if (k.lod) { far(k, D, SITZ, 0, sea); if (i == 1) far(k, E, SITZ - .43, 1, sea) } else k.as(FX.OFF, () => { bake(k, who, POSE, D, [0, 0, SITZ], 0, .97, 1); if (i == 1) bake(k, who, { ...POSE, sho: .8, elb: .95, lean: .1, spread: .3, head: 0, knee: 1.35 }, E, [0, .1, SITZ - .44], 0, .9, 1) }, 0);
  if (i == 2) { const O = '#ef7f1f'; k.as(FX.OFF, () => { k.box(0, 1.13, -.98, .64, .62, .6, 'plain', O); k.d(() => { k.box(0, 1.75, -.98, .68, .06, .64, 'plain', shade(O, .85), { skip: '' }); k.box(0, 1.5, -1.285, .56, .05, .012, 'plain', '#f6f2e6', { skip: '' }); for (const s of [-1, 1]) k.box(s * .325, 1.42, -.98, .01, .1, .46, 'plain', '#f6f2e6', { skip: '' }) }) }, .1) } }
// 路邊停的（寫進建築模型），以及停車場裡沒有人的車
export function parkedMoto(k, x, z, ry, c, y = .12) { return k.d(() => k.at(x, y, z, ry, () => k.as(FX.OFF, () => k.stamp('moto' + c, k => moto(k, c, { simple: 1, seat: ['#4a3428', '#26292d', '#7a4a32'][c.charCodeAt(1) % 3] }))))) }
