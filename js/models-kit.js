// 模型用的幾何工具：所有零件寫進同一組屬性（position / normal / aUv / aCol / aMat），一律有索引。
// aCol：rgb 為開根號後的線性顏色、a 為金屬光澤；aMat：[圖層, 效果, 貼圖高(0.1m), 模型高(m)]
import { rng } from './data.js';
export const FX = { WIN: 0, LIT: 1, BLINK: 2, ROTOR: 3, FLAG: 4, LEAF: 5, SPIN: 6, OFF: 7, NIGHT: 8, HEAD: 9, WHEEL: 10, BIG: 10, CAR: 11, BIGN: 12, CARN: 13, FLOW: 14, CABIN: 15, JET: 16, RISE: 17, SWAY: 18, BOB: 19, LEAP: 20, FLOOD: 21, NOD: 22, LOOK: 23, SIGN: 24, FAST: 25, HOVER: 26, SPA: 27 }; // 建築用的 10～13：慢轉大輪、一直正立的車廂，各有不發光與晚上發光兩種，輪心 (aUv.x, aMat.z×0.4)，車廂 aUv＝[半徑, 角度]。車輛用的 WHEEL：10 後輪、11 前輪，加 2 是鋁圈；aUv＝[輪心 z, ±(輪心 x 公分＋半徑)]。FLOW：貼圖沿 v 方向流動。JET：噴泉的水柱，aUv＝[相位, 出水口高度]，白天是白的、晚上是自己的顏色。CABIN：車窗，白天是玻璃、晚上車廂亮燈，不吃 instanceColor RISE：大怒神，慢慢升上去再掉下來，aUv.x＝幾公尺。SWAY：海盜船，繞著 aUv＝[x, y] 前後擺。LEAP：海豚，繞著 (aUv.x, aMat.z×0.4) 轉圈，aUv.y＝相位；圓心放在水面附近，就會一直跳出水面再潛下去。FLOOD：晚上被投射燈打亮的牆面（越高越暗）。
export const META = {}; // 圖層名 → {i, w, h, snap}，由 models-atlas.js 填入
export const SPR = {}; // 小圖名 → {l, u0, v0, u1, v1}
const HEX = {}, hexc = h => HEX[h] ||= (n => [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { v /= 255; return Math.sqrt(v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)) }))(parseInt(h.slice(1), 16));
export const col = c => typeof c == 'string' ? hexc(c) : c;
export const shade = (c, f) => { const a = col(c); return [Math.min(1, a[0] * f), Math.min(1, a[1] * f), Math.min(1, a[2] * f)] };
export const mixc = (a, b, t) => { a = col(a); b = col(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] };
const W = [1, 1, 1];
const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] };
// 球：共用正二十面體，細分 0 或 1
export const ICO = [0, 1].map(d => { const t = (1 + Math.sqrt(5)) / 2; let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(nrm), f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  if (d) { const m = {}, mid = (a, b) => m[a < b ? a + '_' + b : b + '_' + a] ??= v.push(nrm([v[a][0] + v[b][0], v[a][1] + v[b][1], v[a][2] + v[b][2]])) - 1; f = f.flatMap(([a, b, c]) => { const x = mid(a, b), y = mid(b, c), z = mid(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]] }) } return { v, f } });
const OCT = { v: [[0, 1, 0], [0, -1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]], f: [[0, 3, 2], [0, 2, 5], [0, 5, 4], [0, 4, 3], [1, 2, 3], [1, 5, 2], [1, 4, 5], [1, 3, 4]] };
// 工作桌：模型一個接一個做，頂點先寫在這幾條大陣列裡，做完把桌子讓給下一個
const DESK = [], KEYS = ['p', 'nn', 'u', 'c', 'm', 'pv'], desk = () => DESK.pop() || { size: 4096, p: new Float64Array(12288), nn: new Float64Array(12288), u: new Float64Array(8192), c: new Float64Array(16384), m: new Float64Array(12288), pv: new Int32Array(4096) }, wider = b => { const q = { size: b.size * 2 }; for (const k of KEYS) { q[k] = new b[k].constructor(b[k].length * 2); q[k].set(b[k]) } return q }, NO = {};
const STAMP = new Map;
export class Kit {
  constructor(lod = false, seed = .5) { this.lod = lod; this.r = rng(seed); this._sit(desk()); this.i = []; this.n = 0; this.T = [0, 0, 0, 1, 0, 1, 1]; this.fx = 0; this.gl = 0; this.H = 0; this.pid = 0; this.pd = 0; this.pk = {} }
  _sit(b) { this.B = b; this.p = b.p; this.nn = b.nn; this.u = b.u; this.c = b.c; this.m = b.m; this.pv = b.pv }
  _leave() { if (this.B) DESK.push(this.B); this.B = this.p = this.nn = this.u = this.c = this.m = this.pv = null }
  // 一個零件：遠景版精簡時整件留或整件丟，面才不會破
  part(f) { if (!this.pd) this.pid++; this.pd++; f(this); this.pd--; return this }
  keep(f) { if (!this.pd) this.pk[++this.pid] = 'keep'; this.pd++; f(this); this.pd--; return this } // 遠景版一定要留下來的零件
  // 遠景版的圓分段：全部同一套規則，環與蓋才對得上
  ls(seg) { return !this.lod ? seg : seg >= 16 ? 10 : seg >= 10 ? 8 : Math.min(seg, 6) }
  pick(a) { return a[this.r() * a.length | 0] }
  rnd(a, b) { return a + (b - a) * this.r() }
  // 隨機數分岔：遠近兩版細節多寡不同，但主序列要一致，層數與屋頂顏色才會一樣
  fork(f) { const r = this.r; this.r = rng(r()); f(this); this.r = r; return this }
  d(f) { return this.fork(() => { if (!this.lod) f(this) }) } // 只在近景版出現的細節
  as(fx, f, gl = this.gl) { const a = this.fx, b = this.gl; this.fx = fx; this.gl = gl; f(this); this.fx = a; this.gl = b; return this } // 暫時換效果／光澤
  // 子座標：平移、繞 y 旋轉（與 three rotation.y 同向）、縮放
  at(x, y, z, ry, f, s = 1, sy = s) { const o = this.T, [ox, oy, oz, c, sn, S, SY] = o, X = x * S, Z = z * S, c2 = Math.cos(ry), s2 = Math.sin(ry); this.T = [ox + X * c + Z * sn, oy + y * SY, oz - X * sn + Z * c, c * c2 - sn * s2, sn * c2 + c * s2, S * s, SY * sy]; f(this); this.T = o; return this }
  v(x, y, z, nx, ny, nz, u, v, c, L, th = 0) {
    const n = this.n; if (n === this.B.size) this._sit(wider(this.B)); const T = this.T, cs = T[3], sn = T[4], S = T[5], Y = T[1] + y * T[6], a = n * 3, b = n * 2, d = n * 4, p = this.p, q = this.nn, w = this.u, e = this.c, m = this.m;
    p[a] = T[0] + (x * cs + z * sn) * S; p[a + 1] = Y; p[a + 2] = T[2] + (-x * sn + z * cs) * S; q[a] = nx * cs + nz * sn; q[a + 1] = ny; q[a + 2] = -nx * sn + nz * cs; w[b] = u; w[b + 1] = v; e[d] = c[0]; e[d + 1] = c[1]; e[d + 2] = c[2]; e[d + 3] = this.gl; m[a] = L; m[a + 1] = this.fx; m[a + 2] = th; this.pv[n] = this.pid; if (Y > this.H) this.H = Y; this.n = n + 1; return n
  }
  // 薄薄一片的東西（棚子、矮牆、幕）：f 畫出來的每一面再補一份朝另一邊的，從背後看才不會消失。q 背面暗多少
  two(f, q = .8) {
    const n0 = this.n, i0 = this.i.length; f(this); const n = this.n - n0, i1 = this.i.length; while (this.B.size < this.n + n) this._sit(wider(this.B)); const { p, nn, u, c, m, pv } = this, z = n0 + n;
    p.copyWithin(z * 3, n0 * 3, z * 3); u.copyWithin(z * 2, n0 * 2, z * 2); c.copyWithin(z * 4, n0 * 4, z * 4); m.copyWithin(z * 3, n0 * 3, z * 3); pv.copyWithin(z, n0, z); for (let i = 0; i < n * 3; i++) nn[z * 3 + i] = -nn[n0 * 3 + i]; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) c[(z + i) * 4 + j] *= q;
    for (let i = i0; i < i1; i += 3) this.i.push(this.i[i] + n, this.i[i + 2] + n, this.i[i + 1] + n); this.n = z + n; return this }
  // 同一個東西要放很多份（路邊的機車、汽車）：第一次照做一份留底，之後照抄頂點、換位置。f 裡不能用隨機數
  stamp(key, f) {
    let s = STAMP.get(key); if (!s) { const k = new Kit(this.lod); k.fx = this.fx; k.gl = this.gl; f(k); const n = k.n; s = { n, H: k.H, pid: k.pid, pk: k.pk, i: k.i, p: k.p.slice(0, n * 3), nn: k.nn.slice(0, n * 3), u: k.u.slice(0, n * 2), c: k.c.slice(0, n * 4), m: k.m.slice(0, n * 3), pv: k.pv.slice(0, n) }; k._leave(); STAMP.set(key, s) }
    const n0 = this.n, n = s.n, base = this.pid; while (this.B.size < n0 + n) this._sit(wider(this.B)); const [ox, oy, oz, cs, sn, Q, Y] = this.T, { p, nn: q, pv } = this, P = s.p, N = s.nn;
    for (let i = 0, a = n0 * 3, b = 0; i < n; i++, a += 3, b += 3) { const x = P[b], z = P[b + 2], u = N[b], w = N[b + 2]; p[a] = ox + (x * cs + z * sn) * Q; p[a + 1] = oy + P[b + 1] * Y; p[a + 2] = oz + (-x * sn + z * cs) * Q; q[a] = u * cs + w * sn; q[a + 1] = N[b + 1]; q[a + 2] = -u * sn + w * cs; pv[n0 + i] = this.pd ? base : base + s.pv[i] }
    this.u.set(s.u, n0 * 2); this.c.set(s.c, n0 * 4); this.m.set(s.m, n0 * 3); for (let i = 0; i < s.i.length; i++) this.i.push(s.i[i] + n0); if (!this.pd) { for (const k in s.pk) this.pk[base + +k] = s.pk[k]; this.pid += s.pid } this.n = n0 + n; const h = oy + s.H * Y; if (h > this.H) this.H = h; return this
  }
  // 四邊形，由外側看：左下、右下、右上、左上。L＝圖層名或小圖；cl＝顏色或四個角的顏色
  q(a, b, c, d, L, cl, o = NO) {
    let X, Y, Z; if (o.n) { X = o.n[0]; Y = o.n[1]; Z = o.n[2] } else { const g0 = c[0] - a[0], g1 = c[1] - a[1], g2 = c[2] - a[2], h0 = d[0] - b[0], h1 = d[1] - b[1], h2 = d[2] - b[2]; X = g1 * h2 - g2 * h1; Y = g2 * h0 - g0 * h2; Z = g0 * h1 - g1 * h0; const l = Math.hypot(X, Y, Z) || 1; X /= l; Y /= l; Z /= l } let u0, v0, u1, v1, l, th = 0;
    if (typeof L == 'object') { u0 = L.u0; v0 = L.v0; u1 = L.u1; v1 = L.v1; l = META[L.l].i } else {
      const m = META[L]; if (!m) throw Error('no layer ' + L); l = m.i; const le = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * this.T[5], lf = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]) * this.T[6]; let nu = o.nu, nv = o.nv;
      if (m.snap) { nu = nu ?? Math.max(1, Math.round(le * 2 / m.w)); nv = nv ?? Math.max(1, Math.round(lf * 2 / m.h)); u0 = (o.u0 ?? 0) / 2; v0 = (o.v0 ?? 0) / 2; u1 = u0 + nu / 2; v1 = v0 + nv / 2; th = Math.min(25.5, lf / (v1 - v0)) } else { u0 = o.u0 ?? 0; v0 = o.v0 ?? 0; u1 = u0 + (nu ?? le / m.w); v1 = v0 + (nv ?? lf / m.h) }
    }
    const A = Array.isArray(cl) && typeof cl[0] != 'number', C = col((A ? cl[0] : cl) || W), n = this.n;
    this.v(a[0], a[1], a[2], X, Y, Z, u0, v0, C, l, th); this.v(b[0], b[1], b[2], X, Y, Z, u1, v0, A ? col(cl[1] || W) : C, l, th); this.v(c[0], c[1], c[2], X, Y, Z, u1, v1, A ? col(cl[2] || W) : C, l, th); this.v(d[0], d[1], d[2], X, Y, Z, u0, v1, A ? col(cl[3] || W) : C, l, th); this.i.push(n, n + 1, n + 2, n, n + 2, n + 3); return this
  }
  q2(a, b, c, d, L, cl, o) { this.q(a, b, c, d, L, cl, o); return this.q(b, a, d, c, L, cl, o) } // 雙面
  t(a, b, c, L, cl) { const n = this.n, m = META[L], C = col(cl || W), N = nrm([(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])]), ax = Math.abs(N[1]) > .7 ? p => [p[0], -p[2]] : Math.abs(N[0]) > Math.abs(N[2]) ? p => [p[2], p[1]] : p => [p[0], p[1]]; for (const p of [a, b, c]) { const w = ax(p); this.v(p[0], p[1], p[2], N[0], N[1], N[2], w[0] / m.w, w[1] / m.h, C, m.i) } this.i.push(n, n + 1, n + 2); return this }
  wall(x0, z0, x1, z1, y0, y1, L, c, o) { return this.q([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], L, c, o) } // 由外側看從左到右
  flat(x0, z0, x1, z1, y, L, c, o) { return this.q([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], L, c, o) } // 朝上
  ceil(x0, z0, x1, z1, y, L, c, o) { return this.q([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], L, c, o) } // 朝下
  // 方塊：x,z 中心，y 底。o: top/front/back/side 各可給 [圖層, 顏色]；skip 列出不要的面 f b l r t d（預設省略 d）
  box(x, y, z, w, h, d, L = 'plain', c = W, o = {}) {
    const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, Y = y + h, s = o.skip ?? 'd', D = [L, c], F = o.front || D, B = o.back || D, S = o.side || D, t = o.top || [typeof L == 'object' || META[L].snap ? 'plain' : L, c];
    if (!s.includes('f')) this.wall(a, f, b, f, y, Y, F[0], F[1], o); if (!s.includes('b')) this.wall(b, e, a, e, y, Y, B[0], B[1], o); if (!s.includes('r')) this.wall(b, f, b, e, y, Y, S[0], S[1], o); if (!s.includes('l')) this.wall(a, e, a, f, y, Y, S[0], S[1], o);
    if (!s.includes('t')) this.flat(a, e, b, f, Y, t[0], t[1]); if (!s.includes('d')) this.ceil(a, e, b, f, y, 'plain', shade(Array.isArray(c) && typeof c[0] != 'number' ? c[0] : c || W, .6)); return this
  }
  // 圓柱／圓台。cap: 't' 'd'；dome 頂蓋高、dish 底部弧深
  cyl(x, y, z, r0, r1, h, seg = 10, L = 'plain', c = W, o = {}) {
    seg = this.ls(seg); const a0 = o.a0 ?? (seg == 4 ? Math.PI / 4 : 0); /* 四角的（帳篷、尖塔）要和牆平行 */ const m = META[L], n = this.n, C = col(c), Ct = col(o.ct || c), k = (r0 - r1) / h, l = Math.hypot(1, k), nu = o.nu ?? Math.max(1, Math.round(6.283 * Math.max(r0, r1) / m.w)), nv = o.nv ?? h / m.h;
    for (let i = 0; i <= seg; i++) { const a = a0 + i / seg * Math.PI * 2, X = Math.sin(a), Z = Math.cos(a); this.v(x + X * r0, y, z + Z * r0, X / l, k / l, Z / l, i / seg * nu, 0, C, m.i); this.v(x + X * r1, y + h, z + Z * r1, X / l, k / l, Z / l, i / seg * nu, nv, Ct, m.i) } for (let i = 0; i < seg; i++) { const q = n + i * 2; this.i.push(q, q + 2, q + 3, q, q + 3, q + 1) }
    const cap = o.cap ?? 't'; if (cap.includes('t') && r1 > .01) this.fan(x, y + h, z, r1, o.dome || 0, seg, o.capL || 'plain', o.capC || c, 1, a0); if (cap.includes('d')) this.fan(x, y, z, r0, -(o.dish || 0), seg, 'plain', shade(c, .75), -1, a0); return this
  }
  fan(x, y, z, r, dome, seg, L, c, s = 1, a0 = 0) { seg = this.ls(seg); const n = this.n, m = META[L], C = col(c), e = dome ? .55 : 0; this.v(x, y + dome, z, 0, s, 0, 0, 0, C, m.i); for (let i = 0; i <= seg; i++) { const a = a0 + i / seg * Math.PI * 2, X = Math.sin(a), Z = Math.cos(a); this.v(x + X * r, y, z + Z * r, X * e, s * (1 - e * .5), Z * e, X * r / m.w, -Z * r / m.h, C, m.i) } for (let i = 1; i <= seg; i++) s > 0 ? this.i.push(n, n + i, n + i + 1) : this.i.push(n, n + i + 1, n + i); return this }
  // 兩點間的多邊柱
  tube(a, b, r, seg = 5, L = 'plain', c = W, r1 = r) { if (this.lod) seg = 3; const D = nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), up = Math.abs(D[1]) > .9 ? [1, 0, 0] : [0, 1, 0], s = nrm([up[1] * D[2] - up[2] * D[1], up[2] * D[0] - up[0] * D[2], up[0] * D[1] - up[1] * D[0]]), t = [D[1] * s[2] - D[2] * s[1], D[2] * s[0] - D[0] * s[2], D[0] * s[1] - D[1] * s[0]], n = this.n, C = col(c), m = META[L]; for (let i = 0; i <= seg; i++) { const g = i / seg * Math.PI * 2, X = Math.cos(g), Y = Math.sin(g), N = [s[0] * X + t[0] * Y, s[1] * X + t[1] * Y, s[2] * X + t[2] * Y]; this.v(a[0] + N[0] * r, a[1] + N[1] * r, a[2] + N[2] * r, N[0], N[1], N[2], i / seg, 0, C, m.i); this.v(b[0] + N[0] * r1, b[1] + N[1] * r1, b[2] + N[2] * r1, N[0], N[1], N[2], i / seg, 1, C, m.i) } for (let i = 0; i < seg; i++) { const q = n + i * 2; this.i.push(q, q + 2, q + 3, q, q + 3, q + 1) } return this }
  pipe(pts, r, seg, c, L) { for (let i = 1; i < pts.length; i++) this.tube(pts[i - 1], pts[i], r, seg, L, c); return this }
  // 圓團（樹冠、岩石）：上亮下暗
  blob(x, y, z, rx, ry, rz, c0, c1, det = 1, L = 'leaf', cut = -.75) { const { v, f } = this.lod ? Math.max(rx, rz) > .8 ? ICO[0] : OCT : ICO[det], n = this.n, m = META[L], a = col(c0), b = col(c1), o = this.r() * 6; for (const p of v) { const j = 1 + .13 * Math.sin(p[0] * 7 + o) * Math.cos(p[2] * 6 + o * 2 + p[1] * 5), t = Math.max(0, Math.min(1, p[1] * .55 + .5)), C = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], N = nrm([p[0], p[1] + .35, p[2]]); this.v(x + p[0] * rx * j, y + Math.max(cut, p[1]) * ry * j, z + p[2] * rz * j, N[0], N[1], N[2], (p[0] * .7 + p[2]) * rx / m.w, (p[1] * ry + p[0] * rx * .4) / m.h, C, m.i) } for (const t of f) if (!(v[t[0]][1] < cut - .1 && v[t[1]][1] < cut - .1 && v[t[2]][1] < cut - .1)) this.i.push(n + t[0], n + t[1], n + t[2]); return this }
  // 斜屋頂。ax 'x'＝屋脊沿 x；ov 出簷；gc 山牆 [圖層, 顏色]
  gable(x, y, z, w, d, h, L, c, o = {}) {
    if (o.ax == 'z') return this.at(x, y, z, Math.PI / 2, k => k.gable(0, 0, 0, d, w, h, L, c, { ...o, ax: 'x' })); const v = o.ov ?? .4, X = w / 2 + (o.ovx ?? v), Z = d / 2 + v, s = h / (d / 2), lo = y - v * s;
    this.q([x - X, lo, z + Z], [x + X, lo, z + Z], [x + X, y + h, z], [x - X, y + h, z], L, c); this.q([x + X, lo, z - Z], [x - X, lo, z - Z], [x - X, y + h, z], [x + X, y + h, z], L, shade(c, .97));
    if (o.gc) { const j = .06; this.t([x + w / 2, y - j, z + d / 2], [x + w / 2, y - j, z - d / 2], [x + w / 2, y + h - j, z], ...o.gc); this.t([x - w / 2, y - j, z - d / 2], [x - w / 2, y - j, z + d / 2], [x - w / 2, y + h - j, z], ...o.gc) } if (o.under) this.d(() => { this.q([x + X, lo, z + Z], [x - X, lo, z + Z], [x - X, y + h, z], [x + X, y + h, z], 'plain', shade(c, .55)); this.q([x - X, lo, z - Z], [x + X, lo, z - Z], [x + X, y + h, z], [x - X, y + h, z], 'plain', shade(c, .55)) }); return this
  }
  // 單斜板（遮雨棚、車棚）：後緣 z0 高 y1、前緣 z1 高 y0
  slope(x0, x1, z0, y1, z1, y0, L, c, o = {}) { this.q([x0, y0, z1], [x1, y0, z1], [x1, y1, z0], [x0, y1, z0], L, c, o); if (o.two) this.d(() => this.q([x1, y0 - .06, z1], [x0, y0 - .06, z1], [x0, y1 - .06, z0], [x1, y1 - .06, z0], 'plain', shade(c, .5))); return this }
  // 多邊形量體（前左→前右→後右→後左）。o.edge(i,長,nx,nz) 可換每面的 [圖層, 顏色, 選項]，0 不畫
  poly(P, y0, y1, L, c, o = {}) { for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], le = Math.hypot(dx, dz), e = o.edge && o.edge(i, le, -dz / le, dx / le); if (e === 0) continue; const [l, k, q] = e || [L, c, o]; this.wall(a[0], a[1], b[0], b[1], y0, y1, l, k, q || o) } return this }
  cap(P, y, L, c, down) { const m = META[L], C = col(c), n = this.n; for (const [x, z] of P) this.v(x, y, z, 0, down ? -1 : 1, 0, x / m.w, -z / m.h, C, m.i); for (const [a, b, d] of ear(P)) down ? this.i.push(n + a, n + d, n + b) : this.i.push(n + a, n + b, n + d); return this }
  // 屋頂平台＋女兒牆：y 樓板、ph 女兒牆高、cc 牆色
  deck(P, y, ph, L, c, cc = c, o = {}) {
    const t = o.t ?? .3; if (this.lod || !ph) return this.cap(P, y, L, ph ? shade(c, .95) : c);
    const Q = inset(P, t), s0 = shade(cc, .55), s1 = shade(cc, .82); this.poly(P, y, y + ph, o.pl || 'plain', cc); this.cap(Q, y, L, c); for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length, a = P[i], b = P[j], e = Q[j], f = Q[i]; this.q([a[0], y + ph, a[1]], [b[0], y + ph, b[1]], [e[0], y + ph, e[1]], [f[0], y + ph, f[1]], 'plain', shade(cc, 1.06)); this.wall(e[0], e[1], f[0], f[1], y, y + ph, 'plain', [s0, s0, s1, s1]) } return this
  }
  // 只有女兒牆：外面、壓頂、裡面（中間挖洞的屋頂用，屋頂板另外畫）
  para(P, y, ph, c, t = .3) { if (this.lod) return this.poly(P, y, y + ph, 'plain', c); const Q = inset(P, t), s0 = shade(c, .55), s1 = shade(c, .82); this.poly(P, y, y + ph, 'plain', c); for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length, a = P[i], b = P[j], e = Q[j], f = Q[i]; this.q([a[0], y + ph, a[1]], [b[0], y + ph, b[1]], [e[0], y + ph, e[1]], [f[0], y + ph, f[1]], 'plain', shade(c, 1.06)); this.wall(e[0], e[1], f[0], f[1], y, y + ph, 'plain', [s0, s0, s1, s1]) } return this }
  // 遠景版：從最小的零件開始整件拿掉，直到 n 個三角形；佔總面積 keep 以上的零件、屋頂板、主要牆面、45 平方公尺以上的任何一片一定留（少了就破洞）
  trim(n, keep = .012) {
    const P = this.p, I = this.i, T = I.length / 3, pv = this.pv, K = this.pid + 1, ar = new Float64Array(K), ct = new Int32Array(K), li = new Uint8Array(K); let sum = 0; for (let t = 0; t < T; t++) { const f = I[t * 3], p = f * 3, q = I[t * 3 + 1] * 3, r = I[t * 3 + 2] * 3, u0 = P[q] - P[p], u1 = P[q + 1] - P[p + 1], u2 = P[q + 2] - P[p + 2], v0 = P[r] - P[p], v1 = P[r + 1] - P[p + 1], v2 = P[r + 2] - P[p + 2], a = Math.hypot(u1 * v2 - u2 * v1, u2 * v0 - u0 * v2, u0 * v1 - u1 * v0) / 2, k = pv[f]; ar[k] += a; ct[k]++; if (this.m[p + 1] == FX.LIT) li[k] = 1; sum += a }
    const lim = sum * keep, FACE = { wall: 1, q: 1, t: 1, flat: 1, slope: 1, gable: 1, cap: 1, deck: 1 }, L = [], drop = new Uint8Array(K), rk = new Float64Array(K); for (let k = 0; k < K; k++) if (ct[k]) { L.push(k); rk[k] = ar[k] * (1 + li[k]) / Math.sqrt(ct[k]) } let c = T; if (c > n) for (const k of L.sort((x, y) => rk[x] - rk[y] || x - y)) { if (c <= n) break; const w = this.pk[k]; if (w == 'keep' || ar[k] > lim || FACE[w] && ar[k] > 45 || (w == 'cap' || w == 'deck') && ar[k] > 4 || w == 'wall' && ar[k] > 12) continue; drop[k] = 1; c -= ct[k] }
    // 屋頂上的小屋：牆都拿掉了，它的頂板也跟著拿掉，不要自己飄著（底下還有一整片屋頂時才拿，不然會破洞）
    if (c < T) { const b = new Float32Array(K * 6).fill(1e9); for (let t = 0; t < T * 3; t++) { const v = I[t], o = pv[v] * 6; for (let q = 0; q < 3; q++) { const w = P[v * 3 + q]; if (w < b[o + q]) b[o + q] = w; if (-w < b[o + 3 + q]) b[o + 3 + q] = -w } } for (const k of L) { const o = k * 6, w = this.pk[k]; if (drop[k] || w != 'cap' && w != 'deck' || b[o + 1] < 3 || -b[o + 4] - b[o + 1] > .6) continue; let on = 0, off = 0, un = 0; for (const j of L) { const p = j * 6, u = this.pk[j]; if (j == k) continue; if (u == 'cap' || u == 'deck') { const g = b[o + 1] - b[p + 1]; if (!drop[j] && g > .8 && g < 7 && b[p] < b[o] + .5 && b[p + 2] < b[o + 2] + .5 && b[p + 3] < b[o + 3] + .5 && b[p + 5] < b[o + 5] + .5) un = 1; continue } if ( Math.abs(b[p + 4] - b[o + 4]) > 1.3 || -b[p + 4] - b[p + 1] < .8) continue; const x = (b[p] - b[p + 3]) / 2, z = (b[p + 2] - b[p + 5]) / 2; if (x < b[o] - .4 || x > -b[o + 3] + .4 || z < b[o + 2] - .4 || z > -b[o + 5] + .4) continue; drop[j] ? off++ : on++ } if (off && !on && un) { drop[k] = 1; c -= ct[k] } } }
    const N = new Kit(true), M = new Int32Array(this.n).fill(-1), o = N.i; let s = 0; while (N.B.size < this.n) N._sit(wider(N.B)); for (let t = 0; t < T; t++) if (!drop[pv[I[t * 3]]]) for (let j = 0; j < 3; j++) { const i = I[t * 3 + j]; if (M[i] < 0) { M[i] = s; for (let q = 0; q < 3; q++) { N.p[s * 3 + q] = P[i * 3 + q]; N.nn[s * 3 + q] = this.nn[i * 3 + q]; N.m[s * 3 + q] = this.m[i * 3 + q] } N.u[s * 2] = this.u[i * 2]; N.u[s * 2 + 1] = this.u[i * 2 + 1]; for (let q = 0; q < 4; q++) N.c[s * 4 + q] = this.c[i * 4 + q]; N.pv[s++] = pv[i] } o.push(M[i]) } N.n = s; N.H = this.H; this._leave(); return N }
  // 疊在同一平面的面會互相閃爍：後畫的那片沿法線浮起 1.5 公分
  settle() {
    const P = this.p, N = this.nn, M = this.m, C = this.c, I = this.i, pv = this.pv, lf = META.leaf?.i, flat = META.plain?.i, emit = META.emit?.i, W = scratch(I.length / 3, this.n), { tq, tn, ti, HT, gn, gd, gp, gl, gc, gs, gh, gt, gf } = W, hm = HT.length - 1; HT.fill(-1); let ng = 0, nt = 0;
    // 同一個零件、同一個平面、同一張圖的三角形歸成一組
    for (let t = 0; t < I.length; t += 3) {
      const i0 = I[t], a = i0 * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, L = M[a]; if (L === lf) continue; const x = N[a], y = N[a + 1], z = N[a + 2]; if (N[b] !== x || N[b + 1] !== y || N[b + 2] !== z || N[c] !== x || N[c + 1] !== y || N[c + 2] !== z) continue;
      const D = x * P[a] + y * P[a + 1] + z * P[a + 2]; if (Math.abs(x * P[b] + y * P[b + 1] + z * P[b + 2] - D) > .01 || Math.abs(x * P[c] + y * P[c + 1] + z * P[c + 2] - D) > .01) continue;
      const ax = Math.abs(x) > Math.abs(y) ? Math.abs(x) > Math.abs(z) ? 0 : 2 : Math.abs(y) > Math.abs(z) ? 1 : 2, u = (ax + 1) % 3, w = (ax + 2) % 3, q0 = P[a + u], q1 = P[a + w], q2 = P[b + u], q3 = P[b + w], q4 = P[c + u], q5 = P[c + w], r = (q2 - q0) * (q5 - q1) - (q3 - q1) * (q4 - q0); if (Math.abs(r) < .03) continue;
      const nq = Math.round(x * 50) + 64 | Math.round(y * 50) + 64 << 8 | Math.round(z * 50) + 64 << 16, dq = Math.round(D * 100), ci = i0 * 4, pi = pv[i0] << 12 | (C[ci] * 15 & 15) << 8 | (C[ci + 1] * 15 & 15) << 4 | C[ci + 2] * 15 & 15 /* 同一個零件裡顏色不同的也要分開比，不然兩片會互相閃 */; let h = (Math.imul(nq, 73856093) ^ Math.imul(dq, 19349663) ^ Math.imul(pi, 83492791) ^ Math.imul(L, 0x9e3779b1)) >>> 7 & hm, g; while ((g = HT[h]) >= 0 && (gn[g] !== nq || gd[g] !== dq || gp[g] !== pi || gl[g] !== L)) h = h + 1 & hm;
      const o = nt * 6, k = r < 0; tq[o] = k ? q4 : q0; tq[o + 1] = k ? q5 : q1; tq[o + 2] = q2; tq[o + 3] = q3; tq[o + 4] = k ? q0 : q4; tq[o + 5] = k ? q1 : q5; ti[nt] = t; tn[nt] = -1; if (g < 0) { g = ng++; HT[h] = g; gn[g] = nq; gd[g] = dq; gp[g] = pi; gl[g] = L; gc[g] = i0 * 4; gs[g] = 0; gh[g] = nt; const f = g * 8; gf[f] = D; gf[f + 1] = x; gf[f + 2] = y; gf[f + 3] = z; gf[f + 4] = gf[f + 5] = 1e9; gf[f + 6] = gf[f + 7] = -1e9 } else tn[gt[g]] = nt; gt[g] = nt++;
      const f = g * 8; gf[f + 4] = Math.min(gf[f + 4], q0, q2, q4); gf[f + 5] = Math.min(gf[f + 5], q1, q3, q5); gf[f + 6] = Math.max(gf[f + 6], q0, q2, q4); gf[f + 7] = Math.max(gf[f + 7], q1, q3, q5)
    }
    const B = new Map; for (let g = 0; g < ng; g++) { const l = B.get(gn[g]); if (!l) { B.set(gn[g], [g]); continue } const f = g * 8, D = gf[f], x0 = gf[f + 4] + .02, y0 = gf[f + 5] + .02, x1 = gf[f + 6] - .02, y1 = gf[f + 7] - .02; let s = 0; for (let j = 0; j < l.length; j++) { const q = l[j], e = q * 8; if (Math.abs(gf[e] - D) > .008 || gs[q] < s || gf[e + 4] >= x1 || gf[e + 6] <= x0 || gf[e + 5] >= y1 || gf[e + 7] <= y0) continue; if (gl[q] === gl[g] && (gl[g] === flat || gl[g] === emit)) { const a = gc[q], b = gc[g]; if (Math.abs(C[a] - C[b]) < .015 && Math.abs(C[a + 1] - C[b + 1]) < .015 && Math.abs(C[a + 2] - C[b + 2]) < .015) continue } if (cross(tq, tn, gh[g], gh[q])) s = gs[q] + 1 } l.push(g); if (!s) continue; gs[g] = s; const id = ++W.id, mk = W.mk; for (let t = gh[g]; t >= 0; t = tn[t]) for (let j = 0; j < 3; j++) { const i = I[ti[t] + j]; if (mk[i] === id) continue; mk[i] = id; P[i * 3] += gf[f + 1] * s * .015; P[i * 3 + 1] += gf[f + 2] * s * .015; P[i * 3 + 2] += gf[f + 3] * s * .015 } }
    return this
  }
  geo(T, H) {
    this.settle();
    const g = new T.BufferGeometry(), n = this.n, h = Math.max(1, Math.min(255, Math.ceil(H ?? this.H))), P = new Float32Array(this.p.subarray(0, n * 3)), c = new Uint8Array(n * 4), m = new Uint8Array(n * 4), nn = new Int8Array(n * 4), C = this.c, M = this.m, N = this.nn; for (let i = 0; i < n; i++) { const a = i * 4, b = i * 3; for (let j = 0; j < 4; j++) { const v = Math.round(C[a + j] * 255); c[a + j] = v < 0 ? 0 : v > 255 ? 255 : v } m[a] = M[b]; m[a + 1] = M[b + 1]; m[a + 2] = Math.round(M[b + 2] * 10); m[a + 3] = h; nn[a] = Math.round(N[b] * 127); nn[a + 1] = Math.round(N[b + 1] * 127); nn[a + 2] = Math.round(N[b + 2] * 127) }
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(nn, 4, true)); g.setAttribute('aUv', new T.BufferAttribute(new Float32Array(this.u.subarray(0, n * 2)), 2)); g.setAttribute('aCol', new T.BufferAttribute(c, 4, true)); g.setAttribute('aMat', new T.BufferAttribute(m, 4, false)); g.setIndex(new T.BufferAttribute(n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); this._leave(); bounds(T, g, P); return g
  }
  get tris() { return this.i.length / 3 }
}
for (const f of ['q', 'q2', 't', 'wall', 'flat', 'ceil', 'box', 'cyl', 'fan', 'tube', 'pipe', 'blob', 'gable', 'slope', 'poly', 'cap', 'deck']) { const o = Kit.prototype[f]; Kit.prototype[f] = function () { if (!this.pd) this.pk[++this.pid] = f; this.pd++; const r = o.apply(this, arguments); this.pd--; return r } }
// settle 用的草稿紙：t＝三角形，g＝同一平面的一組，HT＝雜湊表，mk＝搬過的頂點
let SC = null; function scratch(t, n) { if (!SC || SC.t < t) { t = Math.max(8192, t * 2 | 0); const F = Float64Array, Z = Int32Array; SC = { t, id: 0, mk: new Z(Math.max(8192, n * 2)), tq: new F(t * 6), tn: new Z(t), ti: new Z(t), HT: null, gn: new Z(t), gd: new Z(t), gp: new Z(t), gl: new Z(t), gc: new Z(t), gs: new Z(t), gh: new Z(t), gt: new Z(t), gf: new F(t * 8) } } else if (SC.mk.length < n) { SC.mk = new Int32Array(n * 2); SC.id = 0 } let k = 1024; while (k < SC.t * 2) k *= 2; if (!SC.HT || SC.HT.length !== k) SC.HT = new Int32Array(k); return SC }
// 兩組三角形有沒有重疊（面積超過 150 平方公分才算）
const R0 = new Float64Array(24), R1 = new Float64Array(24); function cross(q, next, a, b) {
  for (let s = a; s >= 0; s = next[s]) { const o = s * 6, ax = Math.min(q[o], q[o + 2], q[o + 4]), bx = Math.max(q[o], q[o + 2], q[o + 4]), ay = Math.min(q[o + 1], q[o + 3], q[o + 5]), by = Math.max(q[o + 1], q[o + 3], q[o + 5]); for (let t = b; t >= 0; t = next[t]) {
    const e = t * 6; if (Math.min(q[e], q[e + 2], q[e + 4]) > bx || Math.max(q[e], q[e + 2], q[e + 4]) < ax || Math.min(q[e + 1], q[e + 3], q[e + 5]) > by || Math.max(q[e + 1], q[e + 3], q[e + 5]) < ay) continue; let R = R0, S = R1, n = 3; for (let i = 0; i < 6; i++) R[i] = q[o + i];
    for (let i = 0; i < 3 && n > 2; i++) { const f = e + i * 2, g = e + (i + 1) % 3 * 2, a0 = q[f], a1 = q[f + 1], d0 = q[g] - a0, d1 = q[g + 1] - a1; let k = 0; for (let j = 0; j < n; j++) { const p = j * 2, w = (j + 1) % n * 2, p0 = R[p], p1 = R[p + 1], w0 = R[w], w1 = R[w + 1], u = d0 * (p1 - a1) - d1 * (p0 - a0), v = d0 * (w1 - a1) - d1 * (w0 - a0); if (u >= 0) { S[k++] = p0; S[k++] = p1 } if (u >= 0 !== v >= 0) { const z = u / (u - v); S[k++] = p0 + (w0 - p0) * z; S[k++] = p1 + (w1 - p1) * z } } const x = R; R = S; S = x; n = k / 2 }
    if (n < 3) continue; let A = 0; for (let i = 0; i < n; i++) { const p = i * 2, w = (i + 1) % n * 2; A += R[p] * R[w + 1] - R[w] * R[p + 1] } if (Math.abs(A) > .03) return true } } return false }
// 外框與外接球，和 three 算的一樣，只是直接讀陣列
function bounds(T, g, P) { let a = Infinity, b = a, c = a, d = -a, e = d, f = d; for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; if (x < a) a = x; if (x > d) d = x; if (y < b) b = y; if (y > e) e = y; if (z < c) c = z; if (z > f) f = z } g.boundingBox = new T.Box3(new T.Vector3(a, b, c), new T.Vector3(d, e, f)); const x = (a + d) * .5, y = (b + e) * .5, z = (c + f) * .5; let r = 0; for (let i = 0; i < P.length; i += 3) { const u = x - P[i], v = y - P[i + 1], w = z - P[i + 2], s = u * u + v * v + w * w; if (s > r) r = s } g.boundingSphere = new T.Sphere(new T.Vector3(x, y, z), Math.sqrt(r)) }
// 內縮多邊形（斜接）
export function inset(P, t) { const n = P.length; return P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], u = nrm([p[0] - a[0], 0, p[1] - a[1]]), v = nrm([b[0] - p[0], 0, b[1] - p[1]]), n1 = [u[2], -u[0]], n2 = [v[2], -v[0]], k = 1 + n1[0] * n2[0] + n1[1] * n2[1]; return [p[0] + (n1[0] + n2[0]) * t / k, p[1] + (n1[1] + n2[1]) * t / k] }) }
// 耳切三角化（z 向下的平面，外側看逆時針）
export function ear(P) { const id = P.map((_, i) => i), o = []; let sg = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; sg += q[0] * p[1] - p[0] * q[1] } if (sg < 0) id.reverse(); const // 點序反了也照樣補滿
  A = (a, b, c) => (P[b][0] - P[a][0]) * -(P[c][1] - P[a][1]) + (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]); let g = 0; while (id.length > 3 && g++ < 200) { let hit = 0; for (let i = 0; i < id.length; i++) { const a = id[(i + id.length - 1) % id.length], b = id[i], c = id[(i + 1) % id.length]; if (A(a, b, c) <= 1e-9) { if (Math.abs(A(a, b, c)) < 1e-9) { id.splice(i, 1); hit = 1; break } continue } if (id.some(q => q != a && q != b && q != c && A(a, b, q) > 1e-9 && A(b, c, q) > 1e-9 && A(c, a, q) > -1e-9)) continue; o.push([a, b, c]); id.splice(i, 1); hit = 1; break } if (!hit) break } o.push([id[0], id[1], id[2]]); return o }
export const rect = (x0, z0, x1, z1) => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; // x0<x1, z0<z1
export const ngon = (x, z, r, n, a0 = 0, rz = r) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * Math.PI * 2; return [x + Math.sin(a) * r, z + Math.cos(a) * rz] });
