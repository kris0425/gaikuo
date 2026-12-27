// 龍舟：船身（龍頭、龍鱗、龍尾，四種顏色）、終點的標旗，以及會划的隊員。船頭朝 +z，水面是 y=0。
import { FX, shade } from './models-kit.js';
import { figure, posed, outfit, BODY } from './models-people.js';
const PL = 'plain', GOLD = '#f2b72c', RED = '#d42a22', JADE = '#1f9d6b';
// 每隊：船身主色、鱗片亮色、鬃毛、隊服
export const TEAM = [['#d3271f', '#f0563a', '#f6c12e', '#e23a2c'], ['#1d6fc4', '#49a3ea', '#f0f4f6', '#2f8fe0'], ['#e9a511', '#ffd04a', '#d8301f', '#f7b81c'], ['#12875a', '#38bd83', '#f2b72c', '#1fae74']];
export const ROW = { n: 8, gap: 1.34, z0: 4.5, seat: .5 }; // 八排，每排兩個人
const W = z => { const q = Math.min(1, Math.abs(z) / 9.8); return .30 + 1.02 * (1 - q ** 2.6) }, UP = z => .72 + 1.15 * Math.max(0, (Math.abs(z) - 6) / 3.8) ** 2;

function hull(k, i) {
  const [A, B, M] = TEAM[i], n = k.lod ? 10 : 26, Z = j => -9.8 + 19.6 * j / n, dk = shade(A, .55);
  k.keep(() => { for (let j = 0; j < n; j++) { const a = Z(j), b = Z(j + 1), wa = W(a), wb = W(b), ya = UP(a), yb = UP(b); for (const s of [-1, 1]) { const f = (h0, h1, t0, t1, c) => { const P = [s * wa * t0, ya * h0 - .34 * (1 - h0), a], Q = [s * wb * t0, yb * h0 - .34 * (1 - h0), b], R = [s * wb * t1, yb * h1 - .34 * (1 - h1), b], S = [s * wa * t1, ya * h1 - .34 * (1 - h1), a]; s > 0 ? k.q(Q, P, S, R, PL, c) : k.q(P, Q, R, S, PL, c) };
    f(0, .42, .62, .9, dk); f(.42, .66, .9, .97, j % 2 ? A : B); f(.66, .88, .97, 1, j % 2 ? B : A); f(.88, 1, 1, 1.04, GOLD);
    /* 船舷裡側 */ const p = [s * wa * .93, ya, a], q = [s * wb * .93, yb, b], r = [s * wb * .8, .1, b], u = [s * wa * .8, .1, a]; s > 0 ? k.q(p, q, r, u, PL, '#8d4a2c') : k.q(q, p, u, r, PL, '#8d4a2c') } k.q([-wa * .8, .1, a], [-wb * .8, .1, b], [wb * .8, .1, b], [wa * .8, .1, a], PL, '#a9683f', { n: [0, 1, 0] }) } });
  k.d(() => { for (let r = 0; r < ROW.n; r++) k.box(0, ROW.seat - .1, ROW.z0 - r * ROW.gap - .1, W(ROW.z0 - r * ROW.gap) * 1.7, .09, .3, PL, '#e2b06a') });
  // 頸與頭：一節一節往上彎，前面是一片片的腹甲
  const N = [[0, .9, 9.0, .5], [0, 1.65, 10.1, .5], [0, 2.5, 10.55, .46], [0, 3.15, 10.6, .47]]; k.keep(() => { for (let j = 0; j < 3; j++) { const [x, y, z, r] = N[j], [X, Y, V, R] = N[j + 1]; k.tube([x, y, z], [X, Y, V], r, 9, PL, j % 2 ? B : A, R) } k.blob(0, 3.22, 10.7, .56, .5, .6, A, B, 1, PL, -1); k.tube([0, 3.2, 10.9], [0, 3.02, 12.05], .42, 8, PL, A, .3); k.blob(0, 3.1, 12.05, .36, .28, .3, A, B, 1, PL, -1) });
  k.tube([0, 2.78, 10.85], [0, 2.52, 11.75], .32, 7, PL, RED, .2); k.tube([0, 2.86, 11], [0, 2.76, 12.0], .13, 5, PL, '#ff7a8a', .05); // 下巴、舌頭
  k.d(() => { for (let j = 0; j < 7; j++) { const t = j / 6, y = 1.0 + t * 1.75, z = 9.75 + Math.sin(t * 1.4) * 1.1; k.box(0, y, z + .06, .5 - t * .1, .2, .16, PL, j % 2 ? '#fff0c2' : '#f7d774') }
    for (const s of [-1, 1]) { k.blob(s * .36, 3.56, 11.02, .2, .2, .18, '#ffffff', '#ffffff', 1, PL, -1); k.blob(s * .43, 3.58, 11.14, .1, .11, .1, '#141414', '#141414', 0, PL, -1); k.tube([s * .3, 3.84, 11.2], [s * .56, 3.98, 10.7], .1, 5, PL, M, .03); k.blob(s * .17, 3.3, 12.2, .1, .08, .1, '#2a1512', '#2a1512', 0, PL, -1);
      k.tube([s * .3, 3.06, 12.1], [s * .95, 3.25, 12.35], .05, 4, PL, M, .035); k.tube([s * .95, 3.25, 12.35], [s * 1.45, 3.85, 12.0], .035, 4, PL, M, .012); /* 鬚 */ for (let j = 0; j < 4; j++) { k.tube([s * .28, 2.9, 11.2 + j * .24], [s * .26, 2.74, 11.22 + j * .24], .06, 4, PL, '#ffffff', .01); if (j < 3) k.tube([s * .2, 2.66, 11.1 + j * .22], [s * .2, 2.8, 11.12 + j * .22], .05, 4, PL, '#ffffff', .01) }
      k.tube([s * .46, 3.2, 10.6], [s * .98, 3.4, 10.1], .16, 5, PL, B, .03) } for (let j = 0; j < 5; j++) k.tube([(j - 2) * .1, 2.5, 11.4 - Math.abs(j - 2) * .12], [(j - 2) * .16, 1.95, 11.5 - Math.abs(j - 2) * .1], .08, 4, PL, M, .01) });
  for (const s of [-1, 1]) { k.tube([s * .22, 3.55, 10.6], [s * .5, 4.2, 10.0], .13, 6, PL, GOLD, .1); k.tube([s * .5, 4.2, 10.0], [s * .5, 4.75, 9.55], .1, 6, PL, GOLD, .03); k.d(() => k.tube([s * .42, 4.0, 10.18], [s * .78, 4.42, 10.3], .07, 5, PL, GOLD, .02)) }
  for (let j = 0; j < (k.lod ? 4 : 8); j++) { const t = j / (k.lod ? 3 : 7), y = 3.5 - t * 2.2, z = 10.35 - t * .9 + Math.sin(t * 3) * .12; k.tube([0, y, z], [((j * 7) % 3 - 1) * .22, y + .42, z - .95 + t * .2], .2, 5, PL, j % 2 ? M : JADE, .02) } // 背上的鬃毛
  // 尾巴：翹起來分三岔
  k.keep(() => { k.tube([0, 1.0, -9.2], [0, 1.9, -10.3], .42, 8, PL, A, .32); k.tube([0, 1.9, -10.3], [0, 2.8, -10.7], .32, 8, PL, B, .2) }); for (const [x, y, z, c] of [[0, 4.1, -10.9, M], [-.62, 3.7, -11.3, JADE], [.62, 3.7, -11.3, JADE], [0, 3.3, -11.8, M]]) k.tube([0, 2.7, -10.66], [x, y, z], .2, 5, PL, c, .02);
  // 大鼓
  k.cyl(0, .5, 6.35, .44, .44, .74, 12, PL, RED, { cap: PL, capC: '#fff3d8' }); k.d(() => { k.cyl(0, .54, 6.35, .47, .47, .09, 12, PL, GOLD, { cap: '' }); k.cyl(0, 1.08, 6.35, .47, .47, .09, 12, PL, GOLD, { cap: '' }) });
}
// 終點的標：水上的浮台插一支紅旗，先摸到的贏
const flag = k => { k.cyl(0, -.3, 0, .95, .95, .55, 10, PL, '#f4f4f1', { capC: '#e23a2c' }); k.tube([0, .2, 0], [0, 3.5, 0], .07, 5, PL, '#d9b36a', .05); k.d(() => k.tube([.2, .3, .1], [.1, 3.0, .1], .05, 4, 'leaf', '#6fae4a', .03)); const n = k.n; k.keep(() => k.as(FX.FLAG, () => { k.wall(.06, 0, 2.3, 0, 1.9, 3.45, PL, '#e2231a'); k.wall(2.3, 0, .06, 0, 1.9, 3.45, PL, '#e2231a') })); for (let i = n; i < k.n; i++) k.u[i * 2] = Math.abs(k.p[i * 3] - k.T[0]) > 1 ? .2 : 0 };
// 終點兩側的旗桿，中間拉一排三角旗
const gate = k => { const X = 15.5; for (const s of [-1, 1]) { k.cyl(s * X, -.4, 0, 1.5, 1.5, .8, 10, PL, '#2f6fb0', { capC: '#f4f4f1' }); k.tube([s * X, .3, 0], [s * X, 10.5, 0], .16, 6, PL, '#f4f4f1', .1); k.blob(s * X, 10.7, 0, .32, .32, .32, GOLD, GOLD, 1, PL, -1); for (let j = 0; j < 3; j++) k.box(s * X, 1.2 + j * 2.6, 0, .36, .5, .36, PL, RED) } const C = [RED, GOLD, '#2f8fe0', JADE, '#f4f4f1'], n = k.lod ? 12 : 26, Y = t => 10.2 - 2.1 * (1 - (2 * t - 1) ** 2); for (let j = 0; j < n; j++) { const a = j / n, b = (j + 1) / n, xa = -X + 2 * X * a, xb = -X + 2 * X * b, m = (xa + xb) / 2, y = Y((a + b) / 2) - .05; for (const s of [1, -1]) k.t([s > 0 ? xa + .1 : xb - .1, y, 0], [m, y - 1.25, 0], [s > 0 ? xb - .1 : xa + .1, y, 0], PL, C[j % 5]) ; k.tube([xa, Y(a), 0], [xb, Y(b), 0], .035, 3, PL, '#8d9296') } };
export const BOATP = { dboat0: k => hull(k, 0), dboat1: k => hull(k, 1), dboat2: k => hull(k, 2), dboat3: k => hull(k, 3), dflag: flag, dgate: gate, dline: k => { for (const [z, c] of [[0, RED], [8, '#ffd23a']]) k.blob(0, .02, z, .42, .36, .42, shade(c, .8), c, 1, PL, -1); k.d(() => k.tube([0, .02, 0], [0, .02, 16], .045, 3, PL, '#f4f4f1')) } };

/* —— 會動的人：同一個人擺三個姿勢，畫的時候在三個姿勢之間變化 ——
   回傳 { pos, nor, col, b, c, team, who, idx }；b、c 是另外兩個姿勢減掉第一個；who 0 划槳、1 打鼓、2 奪標、3 加油 */
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => v / 255) };
class Troop {
  constructor() { this.P = [[], [], []]; this.N = []; this.C = []; this.T = []; this.H = []; this.I = [] }
  man(name, Q, o, [x, y, z], ry, who, lod, s = 1) { // Q：三個姿勢；o.top 為 null 就穿隊服。回傳每個姿勢的兩隻手在哪
    const f = figure(name, lod), F = Q.map(q => posed(f, q)), C = [o.skin, o.top || '#ffffff', o.bot, o.hair, o.acc, o.shoe].map(hex), n0 = this.N.length / 3, S = BODY * s, c = Math.cos(ry), sn = Math.sin(ry), at = p => [x + (p[0] * c + p[2] * sn) * S, y + p[1] * S, z + (-p[0] * sn + p[2] * c) * S];
    F.forEach((G, j) => { for (const p of G.p) this.P[j].push(...at(p)) }); F[0].n.forEach((n, i) => { this.N.push(n[0] * c + n[2] * sn, n[1], -n[0] * sn + n[2] * c); const a = f.c.slice(i * 4, i * 4 + 4), b = a[3] < 6 ? C[a[3]] : [1, 1, 1]; this.C.push(...[0, 1, 2].map(j => lin(Math.min(1, a[j] * b[j])))); this.T.push(!o.top && a[3] == 1 ? 1 : 0); this.H.push(who) }); for (const t of f.i) this.I.push(n0 + t);
    return F.map(G => [3, 4].map(l => { let q = [0, 0, 0], m = 0; f.p.forEach((_, i) => { if (i % 3 || f.b[i] != l || f.p[i + 1] > .93) return; const p = G.p[i / 3]; q = q.map((v, j) => v + p[j]); m++ }); return at(q.map(v => v / Math.max(1, m))) })) }
  stick(L, r, c, who, blade) { // L：三個姿勢各自的 [上端, 下端]；槳片在下端
    const n0 = this.N.length / 3, K = hex(c).map(lin), box = (a, b, w, d) => { const D = [0, 1, 2].map(i => b[i] - a[i]), l = Math.hypot(...D) || 1, e = D.map(v => v / l), u0 = [e[2], 0, -e[0]], ul = Math.hypot(...u0) || 1, u = u0.map(v => v / ul), v = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]]; return [a, b].flatMap(p => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => p.map((q, k) => q + u[k] * i * w + v[k] * j * d))) };
    const parts = [L.map(([a, b]) => box(a, b, r, r))]; if (blade) parts.push(L.map(([a, b]) => { const m = [0, 1, 2].map(i => b[i] + (a[i] - b[i]) * .30); return box(m, b, .03, .13) })); parts.forEach((B, q) => { const o = this.N.length / 3; B.forEach((V, j) => V.forEach(p => this.P[j].push(...p))); for (let i = 0; i < 8; i++) { const a = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i % 4]; this.N.push(a[0] * .6, .5, a[1] * .6); this.C.push(...(q ? hex('#f4d9a0').map(lin) : K)); this.T.push(0); this.H.push(who) } for (const [a, b, c, d] of [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]]) this.I.push(o + a, o + b, o + c, o + a, o + c, o + d, o + c, o + b, o + a, o + d, o + c, o + a) }) }
  done() { const f = a => new Float32Array(a), d = j => f(this.P[j].map((v, i) => v - this.P[0][i])); return { pos: f(this.P[0]), b: d(1), c: d(2), nor: f(this.N), col: f(this.C), team: f(this.T), who: f(this.H), idx: this.I } }
}
let sd = 7; const rnd = () => { sd = sd * 16807 % 2147483647; return sd / 2147483647 };
export function crew(lod = 1) { // 十六個划手、鼓手、舵手、奪標手
  sd = 7; const t = new Troop, who = ['runner', 'runner2', 'dad', 'runner', 'man', 'runner2'];
  for (let r = 0; r < ROW.n; r++) for (const s of [-1, 1]) { const z = ROW.z0 - r * ROW.gap, w = who[rnd() * who.length | 0], o = { ...outfit(w, rnd), top: null, s: 1 }, leg = { hip: 1.5, knee: 1.35 }, j = () => (rnd() - .5) * .08;
    const H = t.man(w, [{ ...leg, lean: .62 + j(), sho: 1.75, elb: .1, head: -.35 }, { ...leg, lean: .02 + j(), sho: .55, elb: .95, head: 0 }, { ...leg, lean: .22 + j(), sho: 1.35, elb: .55, head: -.1 }], o, [s * .56, ROW.seat - .9 * BODY + .06, z], 0, 0, lod, .92), out = W(z) + .30;
    const E = [[.62, -.42], [-.50, -.40], [.12, .34]]; t.stick(H.map((h, i) => { const a = h[s > 0 ? 1 : 0], b = h[s > 0 ? 0 : 1], lo = a[0] * s > b[0] * s ? a : b, hi = lo == a ? b : a, tip = [s * out, E[i][1], z + E[i][0] + (i ? .1 : .45)], top = [hi[0], Math.max(hi[1], lo[1]) + .16, (hi[2] + lo[2]) / 2]; return [top, tip] }), .032, '#c98a4a', 0, 1) }
  { const o = { ...outfit('runner', rnd), top: null }, H = t.man('runner', [{ hip: 1.5, knee: 1.35, lean: .1, sho: 2.3, elb: .5 }, { hip: 1.5, knee: 1.35, lean: .3, sho: .95, elb: .35 }, { hip: 1.5, knee: 1.35, lean: .1, sho: 2.3, elb: .5 }], o, [0, .62 - .9 * BODY, 7.25], Math.PI, 1, 0, .95); for (const e of [0, 1]) t.stick(H.map((h, i) => { const p = h[e], hit = [(e ? -1 : 1) * .2, 1.24, 6.45]; return [p, i == 1 ? hit : [p[0] * .8, p[1] + .5, p[2] - .1]] }), .03, '#f3e2b8', 1) } // 鼓手，面向隊員
  { const o = { ...outfit('dad', rnd), top: null }, q = { hip: .25, knee: .2, lean: .18, sho: .8, elb: .7 }, H = t.man('dad', [q, { ...q, lean: .24, sho: .9 }, q], o, [.05, .22, -7.9], 0, 0, 0, .95); t.stick(H.map((h, i) => [[h[0][0], h[0][1] + .2, h[0][2] + .3], [-1.9 + (i == 1 ? .25 : 0), -.5, -11.4]]), .045, '#c98a4a', 3, 1) } // 舵手
  { const o = { ...outfit('runner', rnd), top: null }; t.man('runner', [{ hip: 1.3, knee: 1.2, lean: .35, sho: .9, elb: .3, spread: .3 }, { hip: .5, knee: .3, lean: 1.25, sho: 2.9, elb: .02, head: -.8, spread: .2 }, { hip: 1.3, knee: 1.2, lean: .35, sho: .9, elb: .3, spread: .3 }], o, [0, 1.35 - .9 * BODY + .3, 8.6], 0, 2, 0, .92) } // 奪標手
  return t.done() }
// 岸上加油的人：手放下、舉起來
export function fan(name, lod = 1) { sd = 31 + name.length * 7; const t = new Troop, o = { ...outfit(name, rnd), top: null }; t.man(name, [{ sho: .9, elb: 1.2, lean: .05 }, { sho: 2.75, elb: .25, lean: -.06, head: -.15 }, { sho: 1.5, elb: 1.0, lean: .02 }], o, [0, 0, 0], 0, 3, lod, o.s || 1); return t.done() }
