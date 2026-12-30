// 車子看路：每台車沿著自己接下來要走的路往前掃，用真正的車身長寬判斷會不會碰到別的車。
// 跟車、路口交會、併線、公車靠站、機車從旁邊過，全部用同一套規則，車子才不會疊在一起。
import { getVehicle } from './models.js';
import { N, HALF, CELL } from './data.js';
import { clamp } from './world-util.js';
const ST = 1.1, MAX = 22, NN = N * N, SEE = 520; // 每 1.1 公尺看一次、最多看 22 次；離鏡頭 520 公尺以外不細看
const cellAt = v => clamp(Math.floor((v + HALF) / CELL), 0, N - 1);

export function createGap({ V, face, walk, eye }) {
  const D = {}, gh = new Int32Array(NN).fill(-1), used = []; let gn = new Int32Array(2048), turn = 0;
  // 車身：半寬（不含後照鏡）、半長、中心偏多少
  const dim = v => { if (v.dm && v.dk === v.k && v.dl === v.look) return v.dm; const f = face(v); let d = D[f]; v.dk = v.k; v.dl = v.look; if (!d) { const m = getVehicle(f); m.geo.boundingBox || m.geo.computeBoundingBox(); const b = m.geo.boundingBox; d = D[f] = { w: m.w || (b.max.x - b.min.x) / 2 - .1, l: (b.max.z - b.min.z) / 2, c: (b.max.z + b.min.z) / 2 }; d.r = Math.hypot(d.w, d.l); d.h = Math.max(1, Math.round(d.l * .58 / ST)) } /* h：前後輪離中間幾步 */ return v.dm = d };
  // 兩個轉過的長方形有沒有碰到
  function touch(ax, az, as, ak, at, A, bx, bz, bs, bk, bt, B, more = 0) {
    const dx = bx - ax, dz = bz - az, r = A.r + B.r + more; if (dx * dx + dz * dz > r * r) return false; const c = Math.abs(as * bs + ak * bk), s = Math.abs(as * bk - ak * bs), aw = A.w - at + more, al = A.l + more, bw = B.w - bt, bl = B.l;
    return Math.abs(dx * as + dz * ak) < al + bl * c + bw * s && Math.abs(dx * ak - dz * as) < aw + bl * s + bw * c && Math.abs(dx * bs + dz * bk) < bl + al * c + aw * s && Math.abs(dx * bk - dz * bs) < bw + al * s + aw * c }
  const now = (v, w, more) => touch(v.cx, v.cz, v.cs, v.ck, v.ct, dim(v), w.cx, w.cz, w.cs, w.ck, w.ct, dim(w), more);
  function put(v, i) { const q = walk.at(v, dim(v).c); v.cx = q[0]; v.cz = q[1]; v.cs = q[2]; v.ck = q[3]; v.ct = q[4]; const c = cellAt(v.cz) * N + cellAt(v.cx); if (gh[c] < 0) used.push(c); gn[i] = gh[c]; gh[c] = i }
  function grid() { for (const c of used) gh[c] = -1; used.length = 0; if (gn.length < V.length + 64) gn = new Int32Array(V.length * 2); for (let i = 0; i < V.length; i++) put(V[i], i) }
  // 附近的車：以 (x, z) 為中心、半徑 r
  const AR = []; function around(cx, cz, r) { const x0 = cellAt(cx - r), x1 = cellAt(cx + r), z1 = cellAt(cz + r); AR.length = 0; for (let z = cellAt(cz - r); z <= z1; z++) for (let x = x0; x <= x1; x++) for (let q = gh[z * N + x]; q >= 0; q = gn[q]) AR.push(V[q]); return AR }
  const flat = (v, w) => Math.abs((v.y || 0) - (w.y || 0)) < 2.4;
  // 照 v 的路線走，走到第幾公尺會碰到停在那裡的 w；碰不到就回 1e3
  function reach(v, n, w, thin = 0) {
    const A = dim(v), B = dim(w), P = v.pp; for (let i = 0; i < n; i++) { const o = i * 5; if (!touch(P[o], P[o + 1], P[o + 2], P[o + 3], P[o + 4] + thin, A, w.cx, w.cz, w.cs, w.ck, w.ct + thin, B)) continue;
      // 上一個位置和這個位置之間再切細一點，停得比較準
      const u = i ? o - 5 : -1, x = i ? P[u] : v.cx, z = i ? P[u + 1] : v.cz; let a = 0, b = 1; for (let k = 0; k < 3; k++) { const m = (a + b) / 2; if (touch(x + (P[o] - x) * m, z + (P[o + 1] - z) * m, P[o + 2], P[o + 3], P[o + 4] + thin, A, w.cx, w.cz, w.cs, w.ck, w.ct + thin, B)) b = m; else a = m } return (i + a) * ST } return 1e3 }
  // 並排的兩台一起往前走會不會碰到
  function apart(v, w) { const A = dim(v), B = dim(w), P = v.pp, Q = w.pp, n = Math.min(v.pn, w.pn || 0); if (!n) return false; for (let i = 0; i < n; i++) { const o = i * 5; if (touch(P[o], P[o + 1], P[o + 2], P[o + 3], .12, A, Q[o], Q[o + 1], Q[o + 2], Q[o + 3], .12, B)) return false } return true }
  // 我的路線會不會碰到 w 接下來兩秒要經過的地方
  function cross(v, w, m) { const A = dim(v), B = dim(w), P = v.pp, Q = w.pp; for (let i = 0; i < v.pn; i++) { const o = i * 5; for (let k = 0; k < m; k += 2) { const e = k * 5; if (touch(P[o], P[o + 1], P[o + 2], P[o + 3], P[o + 4], A, Q[e], Q[e + 1], Q[e + 2], Q[e + 3], Q[e + 4], B)) return i * ST } } return 1e3 }
  // 誰先走：警車、消防車＞（同方向）前面那台＞等很久的＞已經在路口裡的＞直行＞右轉＞左轉＞迴轉
  const RATE = [0, 2, 3, 1];
  const turnOf = v => v.d != 2 ? v.d : v.j < v.p.length - 1 && v.len - v.s < 6 ? v.nx.d : 2;
  function first(a, b) {
    if (a.siren != b.siren) return a.siren; const c = a.cs * b.cs + a.ck * b.ck;
    if (c > .75) { const s = a.cs + b.cs, k = a.ck + b.ck, dx = a.cx - b.cx, dz = a.cz - b.cz, f = dx * s + dz * k, t = turnOf(a); if (t & 1 && t == turnOf(b) && Math.abs(f) < 2 * (dim(a).l + dim(b).l)) return (dz * s - dx * k > 0) == (t == 1); /* 並排一起轉彎：內側先走 */ if (Math.abs(f) > .05) return f > 0 }
    if (!a.ask != !b.ask) return !!a.ask; if (a.in != b.in) return a.in > b.in; const p = RATE[a.d], q = RATE[b.d]; return p == q ? a.id > b.id : p > q }
  const reachN = v => Math.min(MAX, Math.ceil(clamp(5 + v.v * .8 + v.v * v.v / 8, 6, MAX * ST) / ST));
  const NB = []; function look(v) {
    v.fg = 1e3; v.fl = 0; v.fx = false; v.fw = null; v.fo = v.go; v.hl = v.hr = 0; v.sl = v.sr = false; if (!v.pp) v.pp = new Float32Array(MAX * 5); const A = dim(v), n = reachN(v), H = n * ST; NB.length = 0;
    // 旁邊同方向有車、而且該我先走：還沒開過它之前不往它那邊靠，併線才不會兩台卡在一起
    for (const w of around(v.cx + v.cs * H * .4, v.cz + v.ck * H * .4, H * .6 + 9)) { if (w === v || w.out > .4 || !flat(v, w)) continue; NB.push(w); if (v.cs * w.cs + v.ck * w.ck < .8) continue; const B = dim(w), dx = w.cx - v.cx, dz = w.cz - v.cz, f = dx * v.cs + dz * v.ck, l = dz * v.cs - dx * v.ck, k = f + A.l + B.l + .5; if (k <= 0 || f > A.l + B.l) continue; if (Math.abs(l) < A.w + B.w + .15) { if (l > 0) v.sr = true; else v.sl = true } if (Math.abs(l) < A.w + B.w + .9 && first(v, w)) { if (l > 0) v.hr = Math.max(v.hr, k); else v.hl = Math.max(v.hl, k) } }
    v.pn = walk.scan(v, n, ST, A.c, v.pp, A.h); const see = (g, l, w) => { if (g < v.fg) { v.fg = g; v.fl = l; v.fw = w } };
    for (const w of NB) {
      if (v.ign && v.ign.includes(w)) continue; const B = dim(w), dx = w.cx - v.cx, dz = w.cz - v.cz, R = H + A.r + B.r; if (dx * dx + dz * dz > R * R || dx * v.cs + dz * v.ck < -A.l - B.l) continue; const c = v.cs * w.cs + v.ck * w.ck;
      if (now(v, w)) { if (!first(v, w)) see(.02, 0, w); continue } // 已經碰在一起：前面那台先開走，另一台等
      if (c > .8 && !w.park && !(w.dwell > 0) && Math.abs(dx * v.cs + dz * v.ck) < A.l + B.l && first(v, w) && (apart(v, w) || reach(v, v.pn, w, A.l > 3 || B.l > 3 ? .45 : .25) > 900)) continue; // 並排而且該我先走：起步時車尾稍微擺一下沒關係
      const g = reach(v, v.pn, w); if (g < 1e3) { see(g, Math.max(0, w.v * c), w); continue }
      if ((w.v > .5 || w.ask) && w.pn && !(w.dwell > 0) && !w.park && first(w, v)) { if (reach(w, w.pn, v) < 1e3) continue; /* 我已經在它前面，換它等我 */ const x = cross(v, w, Math.min(w.pn, Math.ceil((w.ask ? Math.max(w.v * 2.2, 8) : w.v * 2.2) / ST))); if (x < 1e3) { if (c > .8) see(x, w.v * c, w); else { if (x < v.fg) v.fx = true; see(x, 0, w) } } } } }
  return { dim, grid, wb: v => dim(v).h * ST,
    // 剛放上路的車有沒有位子；有的話就佔住
    room(v, more = .7) { grid(); if (v.junc && v.s + dim(v).l > v.len - 3 || v.in && !v.siren) return false; for (const w of around(v.cx, v.cz, 26)) {
        if (w === v || !flat(v, w) || w.out > .4) continue; if (now(v, w, more)) return false; if (more < .5 || w.v < 2) continue;
        // 後面有車正開過來：要留得下煞車的距離
        const dx = v.cx - w.cx, dz = v.cz - w.cz, f = dx * w.cs + dz * w.ck - dim(v).l - dim(w).l; if (f < w.v * w.v / 9 + 1.5 && f > -dim(v).l && Math.abs(dz * w.cs - dx * w.ck) < dim(v).w + dim(w).w) return false } return true },
    // 每一步算三分之一的車；離鏡頭 260 公尺以外的六步才輪一次
    sense() { grid(); turn = (turn + 1) % 6; const e = eye(); for (let i = 0; i < V.length; i++) { const v = V[i]; if (v.park || v.dwell > 0) { v.fg = 1e3; continue } const dx = v.cx - e.x, dz = v.cz - e.z, q = dx * dx + dz * dz; if (v.fg !== undefined && (q > 67600 ? i % 6 != turn : i % 3 != turn % 3)) continue; if (q > SEE * SEE) { v.fg = 1e3; v.fx = false; v.fw = null; v.pn = 0 } else look(v) } },
    // 前面還有幾公尺
    left: v => v.fg > 900 ? 1e3 : Math.max(.01, v.fg - (v.go - v.fo)),
    // 幾台車互相等成一圈：每一圈挑一台先走（挑被橫著擋住的那台，不挑乖乖排隊的）
    knot(v, dt) {
      if (v.ask && v.go > v.ask) v.ask = 0; if (v.ign && v.go > v.igo) v.ign = null; if (v.v > .3 || !v.lead) { v.jam = 0; v.kn = 2.5; return } if ((v.jam = (v.jam || 0) + dt) > 2 && v.lead === v.fw && !v.ask) v.ask = v.go + 5; if (v.jam < v.kn) return; v.kn = v.jam + 1;
      const rank = w => !w.lead || w.lead !== w.fw ? 0 : 1 + (w.cs * w.lead.cs + w.ck * w.lead.ck < .8 ? 1 : 0) + w.id; let w = v, top = rank(v), me = true; for (let k = 0; k < 40; k++) { w = w.lead; if (!w || w.v > .3 || w.dwell > 0 || w.park) return; if (w === v) { if (me && top >= 1) { (v.ign ||= []).push(v.lead); v.igo = v.go + 9; v.fg = undefined; api.knots++ } return } if (rank(w) > top) me = false } }, get knots() { return api.knots } } }
const api = { knots: 0 };
