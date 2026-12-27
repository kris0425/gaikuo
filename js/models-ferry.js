// 渡輪：岸上的候船室、伸進水裡的棧橋和浮動碼頭、小型雙層交通船。
// 船頭朝 +z、水面是 y=0；線條的顏色（船公司）擺出去的時候才染，不想被染到的面用 FX.OFF、FX.CABIN。
import { ground, patch, planter, tree, bush, signH, scooters, flagpole, FX, SPR, shade } from './models-parts.js';
import { shore, shoreReach, quay, GAPS, rail, lampPost, WY } from './models-water.js';
const PL = 'plain', W = '#ffffff', NAVY = '#1c5f9a', SEA = '#2b87b8', DARK = '#2a3136', STEELC = '#dfe6e8', ORNG = '#ee6c23', WOOD = '#c79a62';
// 碼頭的尺寸：棧橋面多高、浮台面多高、浮台半長與寬、活動便橋多長；船靠岸時離浮台內側多遠
export const PIER = { y: .28, py: WY + .66, half: 9.5, deep: 6.2, ramp: 8, berth: 9.35 };
// 船：船長的一半、半寬、甲板高、上層甲板高、總高；座位 [x, z]
export const SHIP = { len: 9, beam: 2.8, y: .66, top: 3, h: 5.5, gate: 1.1, seats: [-5.9, -4.5, -3.1, -1.7, -.3].flatMap(z => [-1.95, -1.25, 1.25, 1.95].map(x => [x, z])) };

/* ── 船 ── */
const side = (k, X, z0, z1, y0, y1, L, c) => { for (const s of [-1, 1]) s > 0 ? k.q([X, y0, z1], [X, y0, z0], [X, y1, z0], [X, y1, z1], L, c) : k.q([-X, y0, z0], [-X, y0, z1], [-X, y1, z1], [-X, y1, z0], L, c) };
// 船身一節一節：[前後, 船底半寬, 船舷半寬, 船舷高]。每一節由下往上：吃水線以下、白、公司的顏色、白
const HULL = [[-8.9, 1.8, 2.3, .78], [-7.4, 2.3, 2.72, .7], [-3, 2.45, 2.8, .66], [3.2, 2.4, 2.8, .66], [4.6, 2.05, 2.66, .8], [6.6, 1.2, 2.05, 1.4], [8.2, .5, 1.05, 1.78], [9, .04, .16, 1.95]], BAND = [[0, .5, '#7d2b28', 1], [.5, .66, W, 1], [.66, .86, W, 0], [.86, 1, W, 1]];
const at = ([z, b, t, y], f, s) => [s * (b + (t - b) * f), -.55 + (y + .55) * f, z];
function hull(k) {
  k.keep(() => { for (let i = 1; i < HULL.length; i++) { const a = HULL[i - 1], b = HULL[i]; for (const [f0, f1, c, off] of BAND) k.as(off ? FX.OFF : 0, () => { for (const s of [-1, 1]) { const P = [at(a, f0, s), at(b, f0, s), at(b, f1, s), at(a, f1, s)]; s > 0 ? k.q(P[1], P[0], P[3], P[2], PL, c) : k.q(...P, PL, c) } }, .2) }
    k.as(FX.OFF, () => { const a = HULL[0], b = HULL[HULL.length - 1]; k.q(at(a, 0, 1), at(a, 0, -1), at(a, 1, -1), at(a, 1, 1), PL, '#eef1f2'); k.q(at(b, 0, -1), at(b, 0, 1), at(b, 1, 1), at(b, 1, -1), PL, W); k.tube([0, -.55, 8.86], [0, 2.1, 9.02], .13, 6, PL, W); k.box(0, 1.9, 8.7, .5, .12, .62, PL, '#e4e9ea', { skip: '' }) });
    // 甲板：前面有舷牆圍著，低一點
    k.as(FX.OFF, () => { for (let i = 1; i < HULL.length; i++) { const [z, , t, y] = HULL[i - 1], [z2, , t2, y2] = HULL[i], d = z >= 4.6 ? .42 : 0, e = z2 > 4.6 ? .42 : 0; k.q([-t2 * .97, y2 - e, z2], [t2 * .97, y2 - e, z2], [t * .97, y - d, z], [-t * .97, y - d, z], PL, z < 4 ? '#8fa7a5' : '#7f9a98', { n: [0, 1, 0] }); if (z2 > 4.6) for (const s of [-1, 1]) { const P = [[s * t * .93, y - d, z], [s * t2 * .93, y2 - e, z2], [s * t2 * .96, y2, z2], [s * t * .96, y, z]]; s > 0 ? k.q(...P, PL, '#dfe4e5') : k.q(P[1], P[0], P[3], P[2], PL, '#dfe4e5') } } }) }) }
function ship(k) {
  hull(k); const y0 = SHIP.y, y1 = 2.78, T = SHIP.top, X = 2.52, G = SHIP.gate;
  // 下層客艙：白牆、整排窗、中間是上下船的門
  k.keep(() => k.as(FX.OFF, () => { for (const [a, b] of [[-7, -G], [G, 4.3]]) { side(k, X, a, b, y0, y1, PL, W) } k.wall(-X, 4.3, X, 4.3, y0, y1, PL, W); k.wall(X, -7, -X, -7, y0, y1, PL, W); for (const s of [-1, 1]) for (const [z, f] of [[-G, 1], [G, -1]]) f > 0 ? k.wall(s > 0 ? 1.4 : -X, z, s > 0 ? X : -1.4, z, y0, y1, PL, '#dbe1e3') : k.wall(s > 0 ? X : -1.4, z, s > 0 ? 1.4 : -X, z, y0, y1, PL, '#dbe1e3'); side(k, 1.4, -G, G, y0, y1, PL, '#5b6e78') }));
  k.as(FX.CABIN, () => { const row = (a, b, n) => { const w = (b - a) / n; for (let i = 0; i < n; i++) side(k, X + .015, a + i * w + .12, a + (i + 1) * w - .12, 1.42, 2.4, 'glass', '#2f4450') }; row(-6.7, -1.35, k.lod ? 1 : 4); row(1.35, 4.1, k.lod ? 1 : 2); k.wall(-2.1, 4.32, 2.1, 4.32, 1.42, 2.4, 'glass', '#2f4450'); side(k, 1.42, -.9, .9, 1, 2.5, 'glass', '#3a5260') });
  side(k, X + .012, -7, -G, 1.0, 1.2, PL, W); side(k, X + .012, G, 4.3, 1.0, 1.2, PL, W);
  // 上層甲板：樓板邊緣是公司的顏色
  k.keep(() => { k.as(FX.OFF, () => { k.flat(-2.72, -7.3, 2.72, 4.9, T, PL, '#a9b9b4'); k.ceil(-2.72, -7.3, 2.72, 4.9, y1, PL, '#cfd6d8') }); k.wall(-2.72, 4.9, 2.72, 4.9, y1, T, PL, W); k.wall(2.72, -7.3, -2.72, -7.3, y1, T, PL, W); side(k, 2.72, -7.3, 4.9, y1, T, PL, W) });
  k.as(FX.OFF, () => { // 欄杆、椅子、樓梯、救生圈
    for (const s of [-1, 1]) rail(k, [s * 2.62, T, -7.1], [s * 2.62, T, 2.3], .98, '#f4f7f8', 1.6); rail(k, [-2.62, T, -7.1], [2.62, T, -7.1], .98, '#f4f7f8', 1.3);
    k.d(() => { for (const z of [-5.9, -4.5, -3.1, -1.7, -.3]) for (const s of [-1, 1]) { k.box(s * 1.6, T + .34, z, 1.5, .09, .5, PL, SEA, { skip: '' }); k.box(s * 1.6, T + .43, z - .27, 1.5, .52, .07, PL, SEA, { skip: '' }); for (const e of [-.6, .6]) k.box(s * 1.6 + e, T, z, .07, .34, .36, PL, '#8a979c') } });
    k.d(() => { for (const [x, z] of [[2.7, -3.8], [-2.7, -3.8], [2.7, 1.4], [-2.7, 1.4]]) ring(k, x, T + .55, z, Math.sign(x)) });
    k.box(0, T, 1.15, 1.5, .95, .1, PL, '#e9edee', { skip: 'd' }); k.d(() => { for (const z of [-6.4, -4.2, -2.1, 2.2, 3.7]) for (const s of [-1, 1]) k.tube([s * 2.84, .16, z], [s * 2.84, .62, z], .13, 6, PL, DARK) }) });
  // 遮陽棚：四邊也是公司的顏色
  k.keep(() => { k.as(FX.OFF, () => { k.flat(-2.6, -6.9, 2.6, 1.95, 5.2, PL, '#f6f8f8'); k.ceil(-2.6, -6.9, 2.6, 1.95, 5.06, PL, '#cdd6da') }); k.wall(-2.6, 1.95, 2.6, 1.95, 5.06, 5.2, PL, W); k.wall(2.6, -6.9, -2.6, -6.9, 5.06, 5.2, PL, W); side(k, 2.6, -6.9, 1.95, 5.06, 5.2, PL, W) });
  k.as(FX.OFF, () => { for (const z of [-6.7, -2.4, 1.75]) for (const s of [-1, 1]) k.tube([s * 2.5, T, z], [s * 2.5, 5.08, z], .05, 4, PL, '#eef2f3') });
  // 駕駛艙
  k.keep(() => k.as(FX.OFF, () => { side(k, 1.7, 2.35, 4.6, T, 4.98, PL, W); k.wall(-1.7, 4.6, 1.7, 4.6, T, 4.98, PL, W); k.wall(1.7, 2.35, -1.7, 2.35, T, 4.98, PL, W); k.box(0, 4.98, 3.5, 3.9, .12, 2.9, PL, '#f4f7f7', { skip: '' }) }));
  side(k, 1.715, 2.35, 4.6, 3.3, 3.5, PL, W); k.wall(-1.7, 4.615, 1.7, 4.615, 3.3, 3.5, PL, W);
  k.as(FX.CABIN, () => { k.wall(-1.5, 4.625, 1.5, 4.625, 3.85, 4.72, 'glass', '#25343d'); side(k, 1.72, 2.6, 4.4, 3.85, 4.72, 'glass', '#25343d') });
  k.d(() => { k.as(FX.OFF, () => { k.box(0, 5.1, 3.2, 1.5, .1, .2, PL, '#7c888d', { skip: '' }); k.box(0, 5.1, 3.2, .16, .32, .16, PL, '#eef2f3'); k.cyl(1.2, 5.1, 2.6, .16, .16, .38, 6, PL, ORNG); k.cyl(0, 1.5, 7.2, .14, .11, .42, 6, PL, DARK); k.box(0, 1.02, 6.1, 1, .5, .7, PL, '#eef1f2'); k.cyl(1.5, T, -6.55, .36, .36, .95, 8, PL, '#f4f7f8', { cap: 't' }) }); flagpole(k, 0, T, -7.15, 2) });
  // 燈：左紅右綠（船頭朝 +z，右手邊是 −x）、船尾白燈、棚下的燈
  k.as(FX.NIGHT, () => { k.blob(1.9, 4.75, 4.1, .16, .16, .16, '#ff5a4a', '#ff7a6a', 0, 'emit', -1); k.blob(-1.9, 4.75, 4.1, .16, .16, .16, '#3aff8a', '#8affb8', 0, 'emit', -1); k.blob(0, 5.38, 3.2, .16, .16, .16, '#fff6dc', '#ffffff', 0, 'emit', -1); k.blob(0, 1.2, -9, .13, .13, .13, '#fff6dc', '#ffffff', 0, 'emit', -1); for (const z of [-5.4, -2.4, .6]) k.ceil(-.9, z - .14, .9, z + .14, 5.04, 'emit', '#fff0cc') }) }
// 救生圈：掛在牆或欄杆外側。s：面朝 ±x
function ring(k, x, y, z, s, r = .36) { k.part(() => { const n = 8; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; k.tube([x, y + Math.cos(a) * r, z + Math.sin(a) * r], [x, y + Math.cos(b) * r, z + Math.sin(b) * r], .09, 5, PL, i & 1 ? W : ORNG) } }) }

/* ── 棧橋、活動便橋、浮台（伸進水裡的部分，由 world-shore.js 依岸有多遠來畫） ── */
GAPS.ferry = [[-3, 3]]; shoreReach.ferry = { off: 0, wide: 8, deep: 1, min: 11, max: 44, side: 3.4, end: [11.5, 8] };
shore.ferry = (k, o) => {
  const { Z, L, g } = o, P = PIER, z1 = -Z - (L - P.ramp), zp = -Z - L, ze = zp - P.deep, H = P.half, y = P.py; quay(k, 'ferry', o);
  // 棧橋：水泥樁、木棧板、兩側欄杆和燈
  k.box(0, P.y - .5, (-Z + z1) / 2, 4.6, .5, -Z - z1, 'conc', '#dcd8cd', { skip: '', top: ['wood', '#dcc9a6'] }); { const n = Math.max(1, Math.round((-Z - z1) / 6)); for (let i = 1; i <= n; i++) { const z = -Z - (-Z - z1) * i / n + .5; for (const x of [-1.8, 1.8]) k.tube([x, g(x, z) - 1.4, z], [x, P.y - .4, z], .32, 7, 'conc', '#cbc6ba') } }
  for (const s of [-1, 1]) { rail(k, [s * 2.2, P.y, -Z], [s * 2.2, P.y, z1], 1.05, '#f4f6f5', 2); lampPost(k, s * 2.05, P.y, z1 + .5, 3.6) }
  // 活動便橋：潮水漲退時跟著浮台上下
  k.q([-1.35, y, zp], [1.35, y, zp], [1.35, P.y, z1], [-1.35, P.y, z1], PL, '#9fb0b2', { n: [0, 1, 0] }); k.q([1.35, y - .28, zp], [-1.35, y - .28, zp], [-1.35, P.y - .28, z1], [1.35, P.y - .28, z1], PL, '#5f6c70'); for (const s of [-1, 1]) { const A = [s * 1.35, y - .28, zp], B = [s * 1.35, P.y - .28, z1], C = [s * 1.35, P.y, z1], D = [s * 1.35, y, zp]; s > 0 ? k.q(A, B, C, D, PL, '#eef2f2') : k.q(B, A, D, C, PL, '#eef2f2') } k.d(() => { for (const s of [-1, 1]) { const n = 5; for (let i = 0; i <= n; i++) { const t = i / n, yy = P.y + (y - P.y) * t, zz = z1 + (zp - z1) * t; k.tube([s * 1.35, yy, zz], [s * 1.35, yy + 1.05, zz], .06, 3, PL, '#f4f6f5'); if (i < n) { const u = (i + 1) / n, y2 = P.y + (y - P.y) * u, z2 = z1 + (zp - z1) * u; k.tube([s * 1.35, yy + 1.05, zz], [s * 1.35, y2 + 1.05, z2], .055, 3, PL, '#f4f6f5'); k.tube([s * 1.35, yy + .1, zz], [s * 1.35, y2 + 1, z2], .04, 3, PL, '#d3dadb') } } } });
  // 浮台：灰色船殼、防撞橡膠、止滑甲板，四角用鋼樁套住
  k.box(0, WY - .45, (zp + ze) / 2, H * 2, y - WY + .45, P.deep, PL, '#c9d1d4', { skip: '', top: [PL, '#a9b7b5'] }); k.box(0, y - .42, ze - .1, H * 2 + .3, .34, .22, PL, DARK, { skip: '' }); for (const s of [-1, 1]) { k.box(s * (H + .1), y - .42, (zp + ze) / 2, .22, .34, P.deep, PL, DARK, { skip: '' }); for (const z of [zp - .7, ze + .7]) { k.tube([s * (H + .42), WY - 5, z], [s * (H + .42), 1.9, z], .34, 8, PL, '#dfe4e5'); k.cyl(s * (H + .42), 1.9, z, .42, .1, .34, 8, PL, '#f2b632'); k.d(() => k.box(s * (H + .2), y - .1, z, .5, .3, .9, PL, '#6f7b80', { skip: '' })) } }
  k.d(() => { for (let i = 0; i < 12; i++) k.box(-H + .8 + i * 1.6, y + .012, ze + .34, .8, .02, .36, PL, '#f2c230', { skip: 'dfblr' }); for (const x of [-7.4, -4.6, -2.1, 2.1, 4.6, 7.4]) { k.tube([x, y - .75, ze - .26], [x, y - .1, ze - .26], .2, 7, PL, '#1f2427') } for (const x of [-8.4, 8.4]) { k.cyl(x, y, ze + .8, .2, .16, .5, 7, PL, DARK); k.box(x, y + .4, ze + .8, .75, .12, .16, PL, DARK, { skip: '' }) } });
  // 欄杆：靠船的那一側中間開口，靠岸那一側留便橋
  const R = .98, c = '#f7f9f9'; rail(k, [-H + .15, y, ze + .2], [-1.5, y, ze + .2], R, c, 1.9); rail(k, [1.5, y, ze + .2], [H - .15, y, ze + .2], R, c, 1.9); for (const s of [-1, 1]) { rail(k, [s * (H - .15), y, zp - .15], [s * (H - .15), y, ze + .2], R, c, 1.9); rail(k, [s * 1.55, y, zp - .15], [s * (H - .15), y, zp - .15], R, c, 1.9) }
  // 遮雨棚：微微拱起，前後都掛招牌
  const x0 = -7.6, n = k.lod ? 3 : 8, yr = y + 2.95, zf = ze + .9, zb = zp - .9, q = i => { const t = i / n; return [zb + (zf - zb) * t, yr + Math.sin(t * Math.PI) * .55] }; k.keep(() => { for (let i = 0; i < n; i++) { const [a, ya] = q(i), [b, yb] = q(i + 1); k.q([-x0, ya, a], [x0, ya, a], [x0, yb, b], [-x0, yb, b], PL, i % 2 ? '#eef3f4' : '#e2eaec'); k.q([x0, ya - .09, a], [-x0, ya - .09, a], [-x0, yb - .09, b], [x0, yb - .09, b], PL, '#b9c6ca') } for (const s of [-1, 1]) k.box(s * 7.6, yr - .18, (zf + zb) / 2, .16, .26, zb - zf, PL, NAVY, { skip: '' }); k.box(0, yr - .2, zf, 15.4, .26, .14, PL, NAVY, { skip: '' }); k.box(0, yr - .2, zb, 15.4, .26, .14, PL, NAVY, { skip: '' }) });
  for (const x of [-6.9, 6.9]) for (const z of [zf + .35, zb - .35]) k.tube([x, y, z], [x, yr, z], .11, 6, PL, '#e9eef0'); k.at(0, 0, zb + .02, 0, () => signH(k, 0, yr - .5, 0, 3.6, .9, SPR.ferry, .14)); k.at(0, 0, zf - .02, Math.PI, () => signH(k, 0, yr - .5, 0, 3.6, .9, SPR.ferry, .14));
  k.d(() => { for (const x of [-5.6, 5.6]) { k.box(x, y + .36, zb - .75, 2.9, .1, .52, 'wood', WOOD, { skip: '' }); for (const e of [-1.1, 1.1]) k.box(x + e, y, zb - .75, .1, .36, .42, PL, '#5c676b') } ring(k, -H + .02, y + .62, (zp + ze) / 2, -1); ring(k, H - .02, y + .62, (zp + ze) / 2, 1); for (const s of [-1, 1]) { k.box(s * 1.72, y, ze + .34, .3, 1.24, .3, PL, NAVY); k.box(s * 1.72, y + 1.24, ze + .34, .34, .16, .34, PL, '#f2c230') } });
  k.as(FX.NIGHT, () => { for (const x of [-4.6, 0, 4.6]) k.ceil(x - .8, (zf + zb) / 2 - .14, x + .8, (zf + zb) / 2 + .14, yr + .3, 'emit', '#fff0cc'); for (const s of [-1, 1]) k.blob(s * (H + .42), 2.42, ze + .7, .22, .22, .22, s > 0 ? '#ff6a4a' : '#5affa0', s > 0 ? '#ff8a6a' : '#9affc8', 0, 'emit', -1) }) };

/* ── 岸上：候船室、售票口、小燈塔、廣場 ── */
function ferry(k) {
  ground(k, 32, 32, 'pave', '#f3ede2', [-13.4, -8.6, 5.4, 2.2]); patch(k, 0, 9.4, 31, 1.1, PL, '#d6ccb8', .1); patch(k, 9.6, -3, 11, 24, 'wood', '#dcc9a6', .1);
  // 候船室：前後都是玻璃，屋頂像一道浪
  const x0 = -13.4, x1 = 5.4, z0 = -8.6, z1 = 2.2, h = 4.5; k.keep(() => { k.box((x0 + x1) / 2, .08, (z0 + z1) / 2, x1 - x0, .5, z1 - z0, 'conc', '#d9d3c6', { skip: 'd' }); k.wall(x0, z0, x0, z1, .5, h, 'tileW', '#f1ece1'); k.wall(x1, z1, x1, z0, .5, h, 'tileW', '#f1ece1') });
  const cols = (z, f) => { const n = 6, w = (x1 - x0) / n; for (let i = 0; i < n; i++) { const a = x0 + i * w + .12, b = a + w - .24, door = i === 2 || i === 3; f > 0 ? k.wall(a, z, b, z, door ? .12 : .95, 3.6, 'glass', W) : k.wall(b, z, a, z, door ? .12 : .95, 3.6, 'glass', W) } for (let i = 0; i <= n; i++) k.box(x0 + i * w, .1, z, .26, h - .1, .3, PL, '#f7f4ec', { skip: 'td' }); k.box((x0 + x1) / 2, 3.6, z, x1 - x0, h - 3.6, .22, PL, '#f7f4ec', { skip: '' }) };
  k.wall(x0, z1 - .06, x1, z1 - .06, .5, h, PL, '#dfe6e6'); k.wall(x1, z0 + .06, x0, z0 + .06, .5, h, PL, '#dfe6e6'); cols(z1, 1); cols(z0, -1);
  k.keep(() => { const n = k.lod ? 4 : 12, R = i => { const t = i / n; return [x0 - 1.3 + (x1 - x0 + 2.6) * t, h + .35 + Math.sin(t * Math.PI * 1.5 + .35) * .62 + t * 1.1] }; for (let i = 0; i < n; i++) { const [a, ya] = R(i), [b, yb] = R(i + 1), c = i % 2 ? '#e9f0f2' : '#dbe6ea'; k.q([a, ya, z1 + 1.7], [b, yb, z1 + 1.7], [b, yb, z0 - 1.7], [a, ya, z0 - 1.7], PL, c); k.q([b, yb - .3, z1 + 1.7], [a, ya - .3, z1 + 1.7], [a, ya - .3, z0 - 1.7], [b, yb - .3, z0 - 1.7], PL, '#b8c4c8'); k.q([a, ya - .3, z1 + 1.7], [b, yb - .3, z1 + 1.7], [b, yb, z1 + 1.7], [a, ya, z1 + 1.7], PL, SEA); k.q([b, yb - .3, z0 - 1.7], [a, ya - .3, z0 - 1.7], [a, ya, z0 - 1.7], [b, yb, z0 - 1.7], PL, SEA) } const [a, ya] = R(0), [b, yb] = R(n); k.q([a, ya - .3, z0 - 1.7], [a, ya - .3, z1 + 1.7], [a, ya, z1 + 1.7], [a, ya, z0 - 1.7], PL, SEA); k.q([b, yb - .3, z1 + 1.7], [b, yb - .3, z0 - 1.7], [b, yb, z0 - 1.7], [b, yb, z1 + 1.7], PL, SEA);
    /* 屋頂和牆之間補滿 */ for (let i = 0; i < n; i++) { const [a, ya] = R(i), [b, yb] = R(i + 1), A = Math.max(a, x0), B = Math.min(b, x1), y = x => ya + (yb - ya) * (x - a) / (b - a) - .3; if (B <= A) continue; k.q([A, h - .05, z1], [B, h - .05, z1], [B, y(B), z1], [A, y(A), z1], PL, '#f7f4ec'); k.q([B, h - .05, z0], [A, h - .05, z0], [A, y(A), z0], [B, y(B), z0], PL, '#f7f4ec') } const yL = R(0)[1], yR = R(n)[1]; k.wall(x0, z0, x0, z1, h - .05, yL - .1, PL, '#f7f4ec'); k.wall(x1, z1, x1, z0, h - .05, yR - .42, PL, '#f7f4ec') });
  k.as(FX.LIT, () => { for (let i = 0; i < 6; i++) if (!k.lod) k.ceil(x0 + 1 + i * 3.1, z1 + .4, x0 + 2.4 + i * 3.1, z1 + .75, h - .02, 'emit', '#fff0cc') }); signH(k, -4, 3.55, z1 + .16, 5.6, 1.4, SPR.ferry, .24); k.at(-4, 0, z0 - .16, Math.PI, () => signH(k, 0, 3.55, 0, 5.6, 1.4, SPR.ferry, .24));
  // 往棧橋的有頂走道
  k.keep(() => { k.box(0, 3.3, -12.3, 4.6, .16, 7.4, PL, '#eef3f4', { skip: '' }); k.box(0, 3.26, -16, 4.8, .3, .14, PL, NAVY, { skip: '' }) }); for (const s of [-1, 1]) for (const z of [-15.4, -11.6]) k.tube([s * 2.05, .1, z], [s * 2.05, 3.3, z], .11, 6, PL, '#e9eef0');
  // 小燈塔：白底紅頂，晚上亮
  k.cyl(11.2, .08, -10.6, 2, 2, .5, 12, 'conc', '#e6e1d5'); k.cyl(11.2, .58, -10.6, 1.3, .92, 7.2, 12, PL, '#fbfbf8', { cap: '' }); k.cyl(11.2, 3.3, -10.6, 1.17, 1.05, 1.6, 12, PL, '#d8432f', { cap: '' }); k.cyl(11.2, 7.78, -10.6, 1.4, 1.4, .22, 12, PL, '#d8432f', { cap: 'td' }); k.as(FX.NIGHT, () => k.cyl(11.2, 8, -10.6, .66, .66, 1.1, 8, 'emit', '#ffe9a8', { cap: '' })); k.cyl(11.2, 9.1, -10.6, 1.02, .08, .9, 12, PL, '#d8432f', { cap: '' }); k.d(() => { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; k.tube([11.2 + Math.sin(a) * 1.3, 8, -10.6 + Math.cos(a) * 1.3], [11.2 + Math.sin(a) * 1.3, 8.8, -10.6 + Math.cos(a) * 1.3], .045, 3, PL, '#ffffff') } k.wall(10.8, -9.32, 11.6, -9.32, .6, 2.4, PL, '#2f6f96') });
  // 廣場：長椅、花台、機車格、售票機、旗子
  k.d(() => { for (const [x, z] of [[9.4, -3.6], [9.4, .8]]) { k.box(x, .5, z, 3.2, .12, .8, 'wood', WOOD, { skip: '' }); for (const e of [-1.2, 1.2]) k.box(x + e, .1, z, .16, .4, .7, PL, '#5c676b') } k.box(4.4, .1, 3.6, .9, 2, .8, PL, NAVY, { front: [PL, '#e9eef0'] }); k.as(FX.LIT, () => k.wall(4.05, 4.02, 4.75, 4.02, 1.1, 1.8, 'emit', '#bfe6ff')); for (const x of [-15, -10, -5]) k.cyl(x, .1, 13.6, .22, .22, .9, 6, PL, '#8d989c'); ring(k, 5.62, 2, -4, 1, .5) });
  planter(k, -13.6, .1, 6.4, 3.4, 1.8, .55, '#cbbda4'); planter(k, 13.6, .1, 6.4, 2.8, 1.8, .55, '#cbbda4'); scooters(k, -2.4, 6.6, 13.2, 6); patch(k, 2.1, 13.2, 10, 3.2, 'asph', '#b9b9b4', .11); tree(k, -13.4, .1, 12, 6.4, 2); tree(k, 13.2, .1, 12.4, 6.8, 2); tree(k, 13.8, .1, -1.6, 5.8, 2); bush(k, -15, .1, -12, 1); bush(k, -12.6, .1, -13, .9); bush(k, -10, .1, -12.4, 1); flagpole(k, 8.2, .1, 9.4, 8); flagpole(k, 11, .1, 9.4, 8);
  (k.glow ||= []).push([-4, 5.4, '#ffe9bd', 10], [9.8, -3, '#ffdca0', 9], [0, -13, '#ffe6c0', 7], [0, -23, '#ffe6c0', 7], [-4, -31.5, '#fff0cc', 8], [4, -31.5, '#fff0cc', 8]) } // 夜裡地上的光；後三個在棧橋和浮台上

export const FERRYB = { ferry }, FERRYP = { fyboat: ship }, FERRYL = { fyboat: 300 };
