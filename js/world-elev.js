// 高架道路的樣子：橋面、護欄、箱型梁、橋墩、匝道，還有車子開在上面時的高度。畫進道路的區塊裡（world-roads.js），材質與路面圖集共用。
import { N, CELL, HALF, T, ix } from './data.js';
import { nb } from './sim-elev.js';
import { shape, along, HW } from './world-roads.js';
import { clamp, lerp, ss, hash } from './world-util.js';
import { WATER_Y } from './map.js';
const NN = N * N, D = [[0, 1], [1, 0], [0, -1], [-1, 0]], H = Math.PI / 2;
export const TOP = 7.2, RAMP = 48; // 橋面高度、匝道總長（三格）
const E0 = 8, E1 = 10, K = TOP / (RAMP - (E0 + E1) / 2), DEEP = 1.05, WALL = 3.3; // 坡的頭尾慢慢轉平；梁深；低於 WALL 的那一段兩側是擋土牆
export const rampY = s => s <= 0 ? 0 : s >= RAMP ? TOP : s < E0 ? K * s * s / (2 * E0) : s > RAMP - E1 ? TOP - K * (RAMP - s) ** 2 / (2 * E1) : K * (s - E0 / 2);
export function createElev(W) {
  const { sim } = W, on = e => e >= 0 && e < NN && sim.elev?.[e] > 0, mid = c => (c + .5) * CELL - HALF;
  // 四個方向有沒有接（匝道口朝地面那一邊也算）
  const arms = e => { const o = [0, 0, 0, 0]; for (let k = 0; k < 4; k++) if (on(nb(e, k)) || sim.foot[e] === k) o[k] = 4; return o }, cnt = a => (a[0] ? 1 : 0) + (a[1] ? 1 : 0) + (a[2] ? 1 : 0) + (a[3] ? 1 : 0);
  const low = e => { const v = sim.elv[e]; if (v > 3) return -1; if (v === 1) return sim.foot[e]; for (let k = 0; k < 4; k++) { const j = nb(e, k); if (on(j) && sim.elv[j] === v - 1) return k } return -1 }; // 往哪一邊是下坡
  // 橋面高度：看位置落在匝道的第幾公尺
  function deckY(e, x, z) {
    const v = sim.elv[e]; if (v > 3) return TOP; const k = low(e); if (k < 0) return 0; const X = x - mid(e % N), Z = z - mid(e / N | 0), a = arms(e); let h = (k + 2) & 3; if (!a[h]) h = [0, 1, 2, 3].find(q => q != k && a[q]) ?? h; const [kx, kz] = D[k], [hx, hz] = D[h];
    let f; if (h == (k + 2 & 3)) f = (8 + X * hx + Z * hz) / 16; else { const cx = (kx + hx) * 8, cz = (kz + hz) * 8, px = X - cx, pz = Z - cz; f = Math.atan2(-(px * kx + pz * kz), -(px * hx + pz * hz)) / H } return rampY((v - 1 + clamp(f, -.3, 1.3)) * 16) }
  const slim = e => sim.elv[e] < 4 && sim.road[e] > 0; // 大道正上方的匝道：兩線，夾在中間
  // 橋下能不能立墩：0 不行、1 單柱、2 大道中間的單柱、3 跨在路兩旁的門架
  function pier(e) {
    const v = sim.elv[e], a = arms(e), t = sim.road[e]; if (!on(e) || v < 3) return 0; const n = cnt(a), ax = a[0] && a[2] && !a[1] && !a[3] ? 0 : a[1] && a[3] && !a[0] && !a[2] ? 1 : -1; if (!t) return 1; if (ax < 0) return 0; const g = W.arms0(e % N, e / N | 0); if (!g[ax] || !g[ax + 2] || g[ax + 1] || g[(ax + 3) & 3]) return 0; return v < 4 || t == 2 ? 2 : 3 }
  const stands = e => { const p = pier(e); if (!p) return 0; const x = e % N, z = e / N | 0; if (!((x + z) & 1)) return p; for (let k = 0; k < 4; k++) { const j = nb(e, k); if (on(j) && sim.elv[j] > 2 && !pier(j)) return p } return 0 };

  // —— 一個區塊裡的高架；g 是道路的幾何，全部接在後面 ——
  function deck(X0, Z0, S, { g, r, tileOf, prop, lamp }) {
    let any = false; const solid = (c, n = 1) => { g.ex = [0, 0, -1, n]; g.color(c) };
    for (let z = Z0; z < Z0 + S; z++) for (let x = X0; x < X0 + S; x++) {
      const e = ix(x, z); if (!on(e)) continue; any = true;
      const v = sim.elv[e], a = arms(e), n = cnt(a), wx = mid(x), wz = mid(z), thin = slim(e), ty = thin ? 5 : 4, [tl, rot] = tileOf(ty, a.map(q => q ? ty : 0), 0, false, 0), ca = [0, 1, 2, 3].map(k => a[(k + rot) & 3]), cL = [0, 1, 2, 3].filter(k => ca[k]), h1 = hash(x, z, 71);
      const CONC = ['#bdb9af', '#b8b5ac', '#c0bcb1'][h1 * 3 | 0], RAIL = '#d3d0c7', SOF = '#a19e95', lk = low(e), lo = lk < 0 ? -1 : (lk - rot + 4) & 3, W4 = HW[4];
      const run = n == 2 && Math.abs(cL[0] - cL[1]) == 2 ? (cL[0] + rot) & 1 ? x : z : -1, line = (cL[0] + rot) & 1 ? z : x;
      g.at(wx, wz, rot * H, 0, null); const tex = (p, y, m) => { g.ex = [p[0] / 16 + .5, p[1] / 16 + .5, tl, 0]; return g.v(p[0], y, p[1], m[0], m[1], m[2]) };
      if (n == 2) {
        const A = lo >= 0 ? lo : cL[0], B = cL[0] == A ? cL[1] : cL[0], str = Math.abs(A - B) == 2, M = v < 4 ? 8 : str ? 1 : 8, P = [], f0 = sim.footOf(e), w0 = v == 1 && f0 >= 0 && !thin ? Math.min(W4, HW[sim.road[f0]]) : W4;
        for (let i = 0; i <= M; i++) { const t = i / M, s = v < 4 ? (v - 1 + t) * 16 : RAMP, y = rampY(s), c = along(A, B, t, 0), q = along(A, B, t, 1), w = thin ? lerp(3, W4, ss(36, 48, s)) : lerp(w0, W4, ss(0, 9, s)); P.push({ t, s, y, w, c, rx: q[0] - c[0], rz: q[1] - c[1], sl: v < 4 ? (rampY(s + .5) - rampY(s - .5)) : 0, ph: v == 1 ? lerp(.22, .9, ss(0, 7, s)) : .9 }) }
        const pt = (p, o, y) => [p.c[0] + p.rx * o, y, p.c[1] + p.rz * o], nm = (p, nx, ny) => { const fx = p.rz, fz = -p.rx, l = Math.hypot(1, p.sl); return [nx * p.rx - ny * p.sl * fx / l, ny / l, nx * p.rz - ny * p.sl * fz / l] };
        for (let i = 0; i < M; i++) {
          const p = P[i], q = P[i + 1], shut = v < 4 && p.y < WALL, md = { rx: (p.rx + q.rx) / 2, rz: (p.rz + q.rz) / 2, sl: (p.sl + q.sl) / 2 };
          const sec = p => { const wi = p.w - .34, wb = p.w * .44, b = shut ? -.1 : p.y - .3; return [[-wi, p.y + .03], [wi, p.y + .03], [wi + .07, p.y + p.ph], [p.w, p.y + p.ph], [p.w, b], [wb, p.y - DEEP], [-wb, p.y - DEEP], [-p.w, b], [-p.w, p.y + p.ph], [-wi - .07, p.y + p.ph]] }, U = sec(p), V = sec(q);
          for (let j = 0; j < 10; j++) { if (shut && j > 3 && j < 7) continue; const k = (j + 1) % 10, dx = U[k][0] - U[j][0], dy = U[k][1] - U[j][1], l = Math.hypot(dx, dy) || 1, nn = nm(md, -dy / l, dx / l);
            if (!j) { g.color([1, 1, 1]); const c1 = tex([pt(p, U[0][0], 0)[0], pt(p, U[0][0], 0)[2]], U[0][1], nn), c2 = tex([pt(p, U[1][0], 0)[0], pt(p, U[1][0], 0)[2]], U[1][1], nn), c3 = tex([pt(q, V[1][0], 0)[0], pt(q, V[1][0], 0)[2]], V[1][1], nn), c4 = tex([pt(q, V[0][0], 0)[0], pt(q, V[0][0], 0)[2]], V[0][1], nn); g.i.push(c1, c2, c3, c1, c3, c4); continue }
            solid(j == 3 || j == 7 ? CONC : j > 3 && j < 7 ? SOF : RAIL, j == 2 || j == 8 ? 0 : 1); g.quad(pt(p, ...U[j]), pt(p, ...U[k]), pt(q, ...V[k]), pt(q, ...V[j]), nn) }
          if (shut && q.y >= WALL) { solid(CONC); g.quad(pt(q, q.w, -.1), pt(q, -q.w, -.1), pt(q, -q.w, q.y - .3), pt(q, q.w, q.y - .3), [q.rz, 0, -q.rx]) } // 擋土牆的盡頭
          if (p.s >= 5 || v > 3) { /* 中央分隔護欄 */ const R = [[-.17, .03], [-.07, .72], [.07, .72], [.17, .03]]; for (let j = 0; j < 3; j++) { const dx = R[j + 1][0] - R[j][0], dy = R[j + 1][1] - R[j][1], l = Math.hypot(dx, dy); solid(RAIL, 0); g.quad(pt(p, R[j][0], p.y + R[j][1]), pt(p, R[j + 1][0], p.y + R[j + 1][1]), pt(q, R[j + 1][0], q.y + R[j + 1][1]), pt(q, R[j][0], q.y + R[j][1]), nm(md, -dy / l, dx / l)) } } }
        if (v == 1) { const p = P[0], F = [-p.rz, 0, p.rx]; solid('#e6c13e', 0); for (const s of [-1, 1]) { const i = s * (p.w - .34), o = s * p.w, L = [pt(p, i, 0), pt(p, o, 0), pt(p, o, p.ph), pt(p, i, p.ph)]; s > 0 ? g.quad(L[1], L[0], L[3], L[2], F) : g.quad(L[0], L[1], L[2], L[3], F) } }
        // 隔音牆：一段一段的，兩側分開決定
        if (str && v > 3) for (const s of [-1, 1]) if (hash(line * 2 + (cL[0] + rot & 1), run >> 3, s + 5) < .4) { const p = P[0], q = P[1], y = TOP + .9, o = s * (p.w - .12), o2 = s * (p.w - .5); for (const [o0, y0, o1, y1, c] of [[o, y, o, y + 1.5, '#9fc3c6'], [o, y + 1.5, o2, y + 2.1, '#b5d3d3']]) { const L = [pt(p, o0, y0), pt(q, o0, y0), pt(q, o1, y1), pt(p, o1, y1)], nx = [s * p.rx, .2, s * p.rz], ni = [-s * p.rx, .2, -s * p.rz]; solid(c, 0); s > 0 ? g.quad(L[0], L[1], L[2], L[3], nx) : g.quad(L[1], L[0], L[3], L[2], nx); s > 0 ? g.quad(L[1], L[0], L[3], L[2], ni) : g.quad(L[0], L[1], L[2], L[3], ni) } solid('#6f8086', 0); for (let i = 0; i < 4; i++) { const c = along(A, B, (i + .5) / 4, s * (p.w - .14)); g.box(c[0], y, c[1], .16, 1.56, .16) } }
        // 夜景工程：兩側的光帶
        if (v > 3 && str && W.mega?.at('glow', x, z)) for (const s of [-1, 1]) { const o = s * (W4 + .04), L = [pt(P[0], o, TOP - .24), pt(P[1], o, TOP - .24), pt(P[1], o, TOP - .02), pt(P[0], o, TOP - .02)], nn = [s * P[0].rx, 0, s * P[0].rz]; g.ex = [0, 0, -2, 0]; g.color('#dfe6ea'); s > 0 ? g.quad(L[0], L[1], L[2], L[3], nn) : g.quad(L[1], L[0], L[3], L[2], nn) }
      } else { // 高架上的岔路口：平的
        const C = shape(4, ca), rim = C.flatMap(s => s.k), y = TOP + .03, up = [0, 1, 0]; g.color([1, 1, 1]); const c0 = tex([0, 0], y, up), top = rim.map(p => tex(p, y, up)); solid(SOF); const b0 = g.v(0, TOP - .95, 0, 0, -1, 0), bot = rim.map(p => g.v(p[0], TOP - .95, p[1], 0, -1, 0)); for (let i = 0; i < rim.length; i++) { const j = (i + 1) % rim.length; if (Math.hypot(rim[i][0] - rim[j][0], rim[i][1] - rim[j][1]) < 1e-3) continue; g.i.push(c0, top[i], top[j], b0, bot[j], bot[i]) }
        for (const s of C) { const k = s.k, N1 = k.map((p, i) => { const q = k[Math.max(0, i - 1)], w = k[Math.min(k.length - 1, i + 1)], dx = w[0] - q[0], dz = w[1] - q[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l] }), O = (i, d, h) => [k[i][0] - N1[i][0] * d, TOP + h, k[i][1] - N1[i][1] * d]; for (let i = 0; i < k.length - 1; i++) { const j = i + 1, m = [(N1[i][0] + N1[j][0]) / 2, 0, (N1[i][1] + N1[j][1]) / 2]; solid(RAIL, 0); g.quad(O(j, .34, .03), O(i, .34, .03), O(i, .27, .9), O(j, .27, .9), [-m[0], 0, -m[2]]); g.quad(O(i, 0, .9), O(j, 0, .9), O(j, .27, .9), O(i, .27, .9), up); solid(CONC); g.quad(O(i, 0, -.95), O(j, 0, -.95), O(j, 0, .9), O(i, 0, .9), m) } } }
      // —— 橋墩 ——
      const kind = stands(e); if (kind) {
        let px = 0, pz = 0, an = (a[1] && a[3] && !a[0] ? 1 : 0) * H, yt = TOP - DEEP, hw = 4.1; if (n == 2 && run < 0) { const L = [0, 1, 2, 3].filter(k => a[k]), c = along(L[0], L[1], .5, 0), q = along(L[0], L[1], .5, 1); px = c[0]; pz = c[1]; an = Math.atan2(-(q[1] - c[1]), q[0] - c[0]) } if (n > 2) yt = TOP - .95; if (v < 4) { yt = deckY(e, wx + px, wz + pz) - DEEP - .1; if (thin) hw = 2.1 }
        const wet = sim.terrain[e] == T.WATER, y0 = wet ? -11 : W.groundY ? Math.min(-.2, W.groundY(wx + px, wz + pz) - .6) : -.6; g.at(wx + px, wz + pz, an, 0, null); solid('#b3afa5');
        if (kind == 3) { const o = HW[sim.road[e]] + (sim.road[e] == 3 ? .3 : 1.25); for (const s of [-1, 1]) g.box(s * o, y0, 0, 1, yt - 1 - y0, 1.25); solid('#aaa69c'); g.box(0, yt - 1.05, 0, o * 2 + 1.5, 1.05, 1.5, { bottom: 1 }) }
        else { const cw = kind == 2 ? .6 : .95, cd = kind == 2 ? 1.15 : .9, b = .28, yc = yt - (yt > 4 ? 1.75 : 1.2), R = [[cw, cd - b], [cw, b - cd], [cw - b, -cd], [b - cw, -cd], [-cw, b - cd], [-cw, cd - b], [b - cw, cd], [cw - b, cd]]; for (let i = 0; i < 8; i++) { const [x1, z1] = R[i], [x2, z2] = R[(i + 1) & 7], l = Math.hypot(x2 - x1, z2 - z1); g.quad([x1, y0, z1], [x2, y0, z2], [x2, yc + .05, z2], [x1, yc + .05, z1], [-(z2 - z1) / l, 0, (x2 - x1) / l]) }
          const Q = [[cw, yc], [hw, yt - .62], [hw, yt], [-hw, yt], [-hw, yt - .62], [-cw, yc]], d = cd * .95; solid('#aaa69c'); for (const s of [-1, 1]) { const c = g.v(0, yt - .5, s * d, 0, 0, s), L = Q.map(q => g.v(q[0], q[1], s * d, 0, 0, s)); for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; s > 0 ? g.i.push(c, L[i], L[j]) : g.i.push(c, L[j], L[i]) } } for (const i of [0, 1, 3, 4]) { const [x1, y1] = Q[i], [x2, y2] = Q[i + 1], l = Math.hypot(x2 - x1, y2 - y1); g.quad([x1, y1, d], [x1, y1, -d], [x2, y2, -d], [x2, y2, d], [(y2 - y1) / l, -(x2 - x1) / l, 0]) }
          if (wet) { solid('#9a978f'); g.box(0, WATER_Y - 1.2, 0, 4.2, 1.7, 3.4) } } }
      g.at(wx, wz, 0, 0, null);
      // —— 燈 ——
      if (v > 3 && run >= 0 && run & 1) { prop('lamp2', wx, TOP + .6, wz, ((cL[0] + rot & 1) ? 0 : 1) * H, .78); lamp(wx, wz, 19, '#ffe0b4', .95) } else if (v > 3 && n > 2) lamp(wx, wz, 15, '#ffe0b4', .8); else if (v == 2 && !thin) { const p = along((lk + 2) & 3, lk, .5, W4 - .1), y = deckY(e, wx, wz) + .5; prop('lamp', wx + p[0], y, wz + p[1], Math.atan2(-p[0], -p[1]), .8); lamp(wx, wz, 15, '#ffe0b4', .9) }
      if (v > 3 && !(x + z & 1) && !sim.road[e]) { /* 橋下的燈 */ lamp(wx, wz, 13, '#ffd9a8', .7) }
      if (v == 1 && !thin && sim.footOf(e) >= 0) { const q = D[lk], o = W4 + 1; prop('signgreen', wx + q[1] * o + q[0] * 2, .1, wz - q[0] * o + q[1] * 2, lk * H, .8) } }
    return any }
  return { arms, cnt, deckY, slim, pier, stands, deck, junction: e => cnt(arms(e)) > 2, top: TOP } }
