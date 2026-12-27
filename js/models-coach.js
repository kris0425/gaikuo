// 公車車輛：低地板公車與雙層巴士。車頭朝 +z；底色吃 instanceColor，車門開在右手邊（−x）
import { FX, SPR } from './models-kit.js';
import { shell, wheels, tails, paint, TRIM } from './models-cars.js';
const G = '#ffffff', DK = '#23292c', GD = ['#55656d', 'glass', FX.OFF, .55], L = 6.4, W = 1.5, WHITE = ['#f6f8f6', 'plain', FX.OFF, .3];
const wins = (f, k) => k.as(FX.CABIN, f, .55);
// 車側貼一片：s＝1 左側（+x）、−1 右側（車門側）；z0＞z1 由前往後
const side = (k, s, z0, z1, y0, y1, L, c = G, o = 0) => { const x = s * (W + .008 + o); s > 0 ? k.wall(x, z0, x, z1, y0, y1, L, c) : k.wall(x, z1, x, z0, y0, y1, L, c) };
// 斜的色塊：前後緣往後傾
const swoosh = (k, s, a, b, c, d, y0, y1, col) => { const x = s * (W + .006); s > 0 ? k.q([x, y0, a], [x, y0, b], [x, y1, d], [x, y1, c], 'plain', col) : k.q([x, y0, b], [x, y0, a], [x, y1, c], [x, y1, d], 'plain', col) };
const lampset = (k, y) => { k.as(FX.HEAD, () => { for (const s of [-1, 1]) { k.box(s * 1.06, y, L + .03, .5, .2, .07, 'plain', '#fff8e4', { skip: '' }); k.d(() => k.box(s * 1.24, y - .2, L + .01, .16, .12, .06, 'plain', '#ffb648', { skip: '' })) } }); k.d(() => k.as(FX.OFF, () => { k.box(0, y - .02, L + .035, 1.4, .1, .04, 'plain', '#c3c9cc', { skip: '' }); k.box(0, .4, L + .02, 2.3, .24, .06, 'plain', DK, { skip: '' }); k.box(0, .44, L + .055, .6, .18, .02, 'plain', '#f4f4ee', { skip: '' }) })) };
const mirrors = (k, y) => k.d(() => k.as(FX.OFF, () => { for (const s of [-1, 1]) { k.tube([s * 1.3, y + .3, L - .2], [s * 1.62, y + .22, L + .22], .035, 4, 'plain', DK); k.box(s * 1.64, y - .52, L + .22, .14, .72, .2, 'plain', DK, { skip: '' }) } }));
const lamps = (k, y) => { tails(k, -L - .01, 1.22, y, .22, .5); k.d(() => k.as(FX.HEAD, () => { for (const s of [-1, 1]) k.box(s * 1.22, y + .54, -L - .01, .22, .16, .06, 'plain', '#ffb648', { skip: '' }) })) };

export function cityBus(k, c = G) {
  const P = paint(c), sg = k.pick(['bl0', 'bl1', 'bl2']);
  shell(k, { zf: L, zb: -L, w: W, r: .38, bow: 0, lv: [[.34, .05, .1, .05], [.66], [1.04], [1.2, 0, 0, 0, 1], [2.86, .02, .14, 0, 1], [3.2, .05, .22, .03], [3.42, .15, .34, .1], [3.5, .4, .62, .3]] }, (l, t) => l == 0 ? TRIM : l < 2 ? P : l == 3 ? t == 'b' || t == 'B' ? WHITE : GD : WHITE);
  // 後半段的色塊、裙邊
  for (const s of [-1, 1]) { swoosh(k, s, -1.9, -L + .4, -3.9, -L + .4, .66, 1.2, c); swoosh(k, s, -3.95, -L + .42, -4.6, -L + .42, 2.86, 3.18, c); k.d(() => swoosh(k, s, -1.35, -1.6, -3.35, -3.6, .66, 1.2, c)) }
  wins(() => {
    side(k, 1, 5.55, 3.05, 1.18, 2.84, SPR.bw1); side(k, 1, 2.95, .45, 1.18, 2.84, SPR.bw0); side(k, 1, .35, -2.15, 1.18, 2.84, SPR.bw1); side(k, 1, -2.25, -4.75, 1.18, 2.84, SPR.bw0); side(k, 1, -4.85, -5.95, 1.55, 2.84, SPR.bwd);
    side(k, -1, 5.42, 4.3, .5, 2.86, SPR.bwd); side(k, -1, 4.2, 2.45, 1.18, 2.84, SPR.bw0); side(k, -1, 2.35, .75, 1.18, 2.84, SPR.bw1); side(k, -1, .62, -.92, .5, 2.86, SPR.bwd); side(k, -1, -1.05, -3.55, 1.18, 2.84, SPR.bw0); side(k, -1, -3.65, -5.95, 1.18, 2.84, SPR.bw1);
    k.q([-1.16, 1, L + .05], [1.16, 1, L + .05], [1.12, 2.62, L - .05], [-1.12, 2.62, L - .05], SPR.bws, G); k.wall(1.05, -L - .012, -1.05, -L - .012, 1.55, 2.95, SPR.bwr, G) }, k);
  k.as(FX.HEAD, () => { k.q([-1.1, 2.66, L - .02], [1.1, 2.66, L - .02], [1.08, 3.02, L - .08], [-1.08, 3.02, L - .08], SPR[sg], G); k.d(() => { side(k, -1, 4.15, 2.6, 2.9, 3.14, SPR[sg]); k.wall(.7, -L + .02, -.7, -L + .02, 2.98, 3.18, SPR[sg], G) }) });
  // 車頂：空調、電池箱、編號
  k.as(FX.OFF, () => { k.box(0, 3.46, -3.1, 1.9, .3, 2.7, 'plain', '#dde2e1'); k.box(0, 3.46, 3.1, 1.7, .2, 1.7, 'plain', '#dde2e1'); k.d(() => { k.box(0, 3.46, -.3, 2, .16, 2, 'plain', '#c9d0cf'); for (const z of [-3.9, -2.4]) { k.box(0, 3.76, z, 1.2, .05, 1, 'plain', '#8e999c'); k.flat(-.5, z - .4, .5, z + .4, 3.82, 'louver', '#aeb7b9') } k.box(0, .7, -L - .01, 1.7, .62, .05, 'plain', '#39424a', { skip: '' }); k.wall(.8, -L - .04, -.8, -L - .04, .74, 1.28, 'louver', '#6f7a80') }) });
  k.d(() => k.as(FX.OFF, () => k.flat(-.8, 1.02, .8, 2.18, 3.52, SPR.bno, G)));
  lampset(k, .72); mirrors(k, 2.8); lamps(k, .92); wheels(k, [4, -3.6], .58, 1.53, .34, 1.16) }

export function twinBus(k, c = G) {
  const P = paint(c), sg = 'bl0', H = 4.62;
  shell(k, { zf: L, zb: -L, w: W, r: .36, bow: 0, lv: [[.34, .05, .08, .05], [.7], [1.12, 0, 0, 0, 1], [2.3, 0, .04, 0, 1], [2.72, 0, .06], [2.86, 0, .07, 0, 1], [3.98, .04, .16, .03, 1], [4.3, .07, .24, .06], [4.54, .2, .42, .16], [H, .5, .8, .4]] }, (l, t) => l == 0 ? TRIM : l == 2 || l == 5 ? t == 'b' || t == 'B' ? P : GD : P);
  wins(() => { for (const [y0, y1, z] of [[1.12, 2.32, 5.55], [2.86, 3.98, 5.9]]) { for (let i = 0; i < 4; i++) { const a = z - i * 2.85; side(k, 1, a, a - 2.75, y0, y1, SPR[i % 2 ? 'bw0' : 'bw1']); if (y0 > 2) side(k, -1, a, a - 2.75, y0, y1, SPR[i % 2 ? 'bw1' : 'bw0']) } } side(k, -1, 5.42, 4.3, .5, 2.5, SPR.bwd); side(k, -1, 4.2, 1.2, 1.12, 2.32, SPR.bw0); side(k, -1, .62, -.92, .5, 2.5, SPR.bwd); side(k, -1, -1.05, -3.45, 1.12, 2.32, SPR.bw1); side(k, -1, -3.55, -5.95, 1.12, 2.32, SPR.bw0);
    k.q([-1.18, 1, L + .06], [1.18, 1, L + .06], [1.18, 2.24, L + .01], [-1.18, 2.24, L + .01], SPR.bws, G); k.q([-1.2, 2.88, L], [1.2, 2.88, L], [1.14, 3.96, L - .1], [-1.14, 3.96, L - .1], SPR.bw0, G); k.wall(1.05, -L - .012, -1.05, -L - .012, 2.75, 3.95, SPR.bwr, G) }, k);
  k.as(FX.HEAD, () => k.q([-1.05, 2.34, L + .03], [1.05, 2.34, L + .03], [1.05, 2.68, L + .01], [-1.05, 2.68, L + .01], SPR[sg], G));
  k.d(() => k.as(FX.OFF, () => { for (const s of [-1, 1]) side(k, s, 5.9, -6, 2.44, 2.56, 'plain', '#f6d98a', .002); k.box(0, .8, -L - .01, 1.7, .7, .05, 'plain', '#39424a', { skip: '' }); k.box(0, H - .02, -3.4, 1.6, .12, 2.2, 'plain', '#dde2e1'); k.box(0, H - .02, 2.2, 1.4, .1, 1.4, 'plain', '#dde2e1') }));
  lampset(k, .72); mirrors(k, 2.5); lamps(k, 1.1); wheels(k, [4, -3.6], .58, 1.53, .34, 1.16) }
