// 鏡頭讓路：一般視角拉近時，眼睛和前面一小段不可以在房子、山或高架裡。擋住了就抬高或退後一點，過了再慢慢回來。
import { N, CELL, HALF, ix } from './data.js';
const DEG = Math.PI / 180, LOW = 2.5, OUT = [1, 1.12, 1.25, 1.4, 1.6, 1.8, 2.1, 2.5];
// 一種外觀的高度圖：每 2 公尺（大基地 4 公尺）一格，記最高的那一片
const maps = new WeakMap; export function heights(geo) {
  let g = maps.get(geo); if (g) return g; const P = geo.attributes.position.array, I = geo.index.array; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < P.length; i += 3) if (P[i + 1] > LOW) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]) }
  if (x1 < x0) { g = { R: 2, x0: 0, z0: 0, nx: 0, nz: 0, H: new Float32Array(0) }; maps.set(geo, g); return g } // 沒有高的東西
  const R = Math.max(x1 - x0, z1 - z0) > 70 ? 4 : 2; x0 = Math.floor(x0 / R) - 1; z0 = Math.floor(z0 / R) - 1; const nx = Math.floor(x1 / R) - x0 + 2, nz = Math.floor(z1 / R) - z0 + 2, H = new Float32Array(nx * nz), clip = (v, m) => v < 0 ? 0 : v > m ? m : v;
  const tri = (ax, ay, az, bx, by, bz, cx, cy, cz, n) => {
    const lx = Math.min(ax, bx, cx), hx = Math.max(ax, bx, cx), lz = Math.min(az, bz, cz), hz = Math.max(az, bz, cz);
    if (n > 13 || hx - lx <= R && hz - lz <= R) { const y = Math.max(ay, by, cy); if (y < LOW) return; const i1 = clip(Math.floor(hx / R) - x0, nx - 1), j1 = clip(Math.floor(hz / R) - z0, nz - 1); for (let j = clip(Math.floor(lz / R) - z0, nz - 1); j <= j1; j++) for (let i = clip(Math.floor(lx / R) - x0, nx - 1); i <= i1; i++) if (H[j * nx + i] < y) H[j * nx + i] = y; return }
    const p = (ax - bx) ** 2 + (az - bz) ** 2, q = (bx - cx) ** 2 + (bz - cz) ** 2, r = (cx - ax) ** 2 + (cz - az) ** 2; n++;
    if (p >= q && p >= r) { const x = (ax + bx) / 2, y = (ay + by) / 2, z = (az + bz) / 2; tri(ax, ay, az, x, y, z, cx, cy, cz, n); tri(x, y, z, bx, by, bz, cx, cy, cz, n) } else if (q >= r) { const x = (bx + cx) / 2, y = (by + cy) / 2, z = (bz + cz) / 2; tri(ax, ay, az, bx, by, bz, x, y, z, n); tri(ax, ay, az, x, y, z, cx, cy, cz, n) } else { const x = (ax + cx) / 2, y = (ay + cy) / 2, z = (az + cz) / 2; tri(ax, ay, az, bx, by, bz, x, y, z, n); tri(x, y, z, bx, by, bz, cx, cy, cz, n) } };
  for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3; if (P[a + 1] > LOW || P[b + 1] > LOW || P[c + 1] > LOW) tri(P[a], P[a + 1], P[a + 2], P[b], P[b + 1], P[b + 2], P[c], P[c + 1], P[c + 2], 0) }
  g = { R, x0, z0, nx, nz, H }; maps.set(geo, g); return g }
export function createClear(W) {
  const cell = v => Math.floor((v + HALF) / CELL), QX = [0, 1, -1, 1, -1], QZ = [0, 1, 1, -1, -1], ids = [0, 0, 0, 0, 0];
  // 這一點四周 r 公尺內，房子或地面最高到哪裡
  function top(x, z, r, skip = 0) {
    let h = W.groundY ? W.groundY(x, z) : 0, n = 0; if (!W.build) return h;
    for (let q = 0; q < 5; q++) { const a = cell(x + QX[q] * r), b = cell(z + QZ[q] * r); if (a < 0 || b < 0 || a >= N || b >= N) continue; const id = W.sim.cellB[ix(a, b)]; let had = !id || id === skip; for (let k = 0; k < n; k++) if (ids[k] === id) had = true; if (had) continue; ids[n++] = id; const o = W.build.of(id); if (!o || !o.m.geo?.index) continue;
      const f = Math.min(1, Math.max(.1, o.b.progress)); if (o.m.h * f + o.y0 <= h) continue; const g = heights(o.m.geo), an = o.rot * Math.PI / 2, k = Math.cos(an), s = Math.sin(an), dx = x - o.c[0], dz = z - o.c[1], lx = dx * k - dz * s, lz = dx * s + dz * k, i1 = Math.min(g.nx - 1, Math.floor((lx + r) / g.R) - g.x0), j1 = Math.min(g.nz - 1, Math.floor((lz + r) / g.R) - g.z0);
      for (let j = Math.max(0, Math.floor((lz - r) / g.R) - g.z0); j <= j1; j++) for (let i = Math.max(0, Math.floor((lx - r) / g.R) - g.x0); i <= i1; i++) { const y = g.H[j * g.nx + i]; if (y && y * f + o.y0 > h) h = y * f + o.y0 } }
    return h }
  // 高架路、鐵路：眼睛不要貼著或穿過去
  function deck(x, y, z) { const a = cell(x), b = cell(z); if (a < 0 || b < 0 || a >= N || b >= N) return false; const i = ix(a, b); if (W.elev && W.sim.elev?.[i] && y < W.elev.deckY(i, x, z) + 2.4) return true; const t = W.rail?.top(i); return !!t && y < t + 1.6 }
  // 從這個角度看：0 眼睛或前面三成的路上有東西擋著，1 中段被別棟擋住，2 看得到
  function see(s, lift, m) {
    const p = Math.min(82 * DEG, s.p + lift), d = s.d * m, h = Math.cos(p) * d, X = s.x + Math.sin(s.yaw) * h, Y = s.y + Math.sin(p) * d, Z = s.z + Math.cos(s.yaw) * h; if (Y > 420) return 2;
    if (top(X, Z, Math.max(1, d * .05) * .7 + 1.5) + 1 > Y || deck(X, Y, Z)) return 0; for (let t = .1; t < .35; t += .1) if (top(X + (s.x - X) * t, Z + (s.z - Z) * t, 1.5) > Y + (s.y - Y) * t) return 0;
    const a = cell(s.x), b = cell(s.z), own = a >= 0 && b >= 0 && a < N && b < N ? W.sim.cellB[ix(a, b)] : 0; if (d < 260) for (const t of [.42, .55, .68]) if (top(X + (s.x - X) * t, Z + (s.z - Z) * t, 1, own) > Y + (s.y - Y) * t) return 1; return 2 }
  const cost = (l, m) => l / (10 * DEG) + (m - 1) * 6;
  // 要改多少才看得到：抬高 l、退後 m 倍，挑改最少的；和現在的差太多也算一點代價，才不會左右跳
  function solve(s, now, out) {
    out.l = 0; out.m = 1; if (see(s, 0, 1) === 2) return 0; let best = 1e9; for (const m of OUT) for (let k = 0; k <= 55; k += 5) { const l = k * DEG; if (k && s.p + l > 82 * DEG) break; const c = cost(l, m), e = c + Math.min(1.5, (Math.abs(l - now.l) / (10 * DEG) + Math.abs(m - now.m) * 6) * .25); if (e >= best) continue; const v = see(s, l, m), f = v === 2 ? e : v ? e + 2.4 : 1e9; if (f < best) { best = f; out.l = l; out.m = m } }
    return best > 1e8 ? 0 : cost(out.l, out.m) }
  return { top, see, solve, cost } }
