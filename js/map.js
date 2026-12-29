// 地形：同一個 kind 與 seed 永遠得到同一張地圖。平地高度 0，水面 -2.2。
// 種子 .37 是最早的三張固定地圖（舊存檔都用它），一格都不能變；其他種子走 shape()，每張的河道、海岸、湖、小山都不一樣。
import { N, T, CELL, HALF, ix, rng } from './data.js';
export const MAPS = { river: { name: '河口平原', desc: '一條大河穿過平原，最好上手。' }, bay: { name: '半月灣', desc: '南邊是海，港灣適合發展商業。' }, basin: { name: '山間盆地', desc: '三面環山，土地珍貴。' },
  valley: { name: '縱谷', desc: '兩排高山夾著一條分分合合的溪。' }, delta: { name: '三角洲', desc: '大河分成好幾條出海，處處臨水，要多蓋橋。' }, isle: { name: '離島', desc: '四面環海，靠一座大橋連到本島。' } };
// 地圖編號（1～99999）換成種子；同一個編號在哪裡都是同一張地圖
export const OLD = .37, seedOf = n => n ? n * .6180339887498949 % 1 : OLD, SEA = new Set(['bay', 'isle']); // SEA：水不會往南流的地圖
export const WATER_Y = -2.2;
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v, lerp = (a, b, t) => a + (b - a) * t, smax = (a, b, k) => { const h = clamp01(.5 + (a - b) / (2 * k)); return lerp(b, a, h) + k * h * (1 - h) }, /* 圓滑地取大的 */ ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) };
export function noise2(seed) { // 平滑亂數，0..1
  const r = rng(seed), p = new Uint8Array(512); for (let i = 0; i < 256; i++) p[i] = i; for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]] } for (let i = 0; i < 256; i++) p[i + 256] = p[i];
  const v = new Float32Array(256).map(() => r());
  return (x, y, o = 3) => { let s = 0, m = 0, k = 1; for (let i = 0; i < o; i++) { const a = Math.floor(x), b = Math.floor(y), A = p[a & 255], B = p[a + 1 & 255], c = b & 255, d = b + 1 & 255; let u = x - a, w = y - b; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); const e = v[p[A + c]], f = v[p[A + d]], g = e + (v[p[B + c]] - e) * u, h = f + (v[p[B + d]] - f) * u; s += (g + (h - g) * w) * k; m += k; k *= .5; x *= 2.03; y *= 2.03 } return s / m }
}
// 新地圖的形狀：k 是第幾次嘗試。回傳 {water, hill, west 路從西邊來, H 路在哪一列, dry 樹的疏密}
function shape(kind, seed, k, f) {
  const r = rng((seed * 7.31 + k * .1379 + .013) % 1), u = (a, b) => a + (b - a) * r(), P = () => r() * 6.283, mir = r() < .5, some = (n, m) => n + (r() * (m - n + 1) | 0), H = kind == 'bay' ? 48 : 64, sin = Math.sin;
  const wob = (a, l) => { const p = P(); return t => a * sin(t / l + p) }, sum = (...F) => t => { let s = 0; for (const g of F) s += g(t); return s }, blob = (n, f) => Array.from({ length: n }, f);
  let wet, up, salt = () => 0, entryW = false; const bars = [], ponds = [], hills = [], runs = []; // bars 沙洲與小島、ponds 池塘、hills 小山、runs 小溪
  const far = (x, z, q) => Math.hypot(x - 64, z - H) > q && !((entryW ? x < 70 : x > 58) && Math.abs(z - H) < q - 8); // 離市中心和對外道路夠遠
  const spot = (q, x0, x1, z0, z1) => { for (let t = 0; t < 12; t++) { const x = u(x0, x1), z = u(z0, z1); if (far(x, z, q)) return [x, z] } return null };
  const add = (L, n, R0, R1, box, more) => { for (let i = 0; i < n; i++) { const R = u(R0, R1), p = spot(R + 13, ...box), a = P(), k = u(1, 1.7); if (p) L.push({ x: p[0], z: p[1], R, c: Math.cos(a), s: sin(a), k, ...more?.(R) }) } };
  const eN = sum(wob(u(3, 8), u(13, 24)), wob(u(1, 4), u(6, 11))), eE = sum(wob(u(3, 8), u(13, 24)), wob(u(1, 4), u(6, 11))), eW = sum(wob(u(3, 8), u(13, 24)), wob(u(1, 4), u(6, 11))), wall = (v, n, k = 13) => v + n * k, gap = z => 48 * Math.exp(-(((z - H) / 7.5) ** 2)); // 對外道路穿過的山口
  if (kind == 'river') {
    const c0 = u(36, 50), sl = u(-.2, .1), c = sum(wob(u(3, 9), u(14, 26)), wob(u(3, 11), u(34, 60))), w0 = u(3.2, 5.6), z1 = u(76, 92), w1 = u(8, 16), zs = u(112, 121), sw = wob(3, u(11, 19)), mid = z => c0 + (z - 64) * sl + c(z), eh = u(100, 112), nh = u(14, 24), wh = u(-16, 12);
    for (let i = some(0, 2); i--;) { const z = u(88, 108); bars.push({ x: mid(z) + u(-4, 4), z, R: u(2.2, 4), k: u(1.5, 2.2) }) }
    if (r() < .65) { const top = r() < .5, zc = u(...top ? [16, 42] : [84, 102]), g = wob(u(2, 5), u(9, 17)), hw = u(1.2, 1.9), west = r() < .5; runs.push((x, z) => { const m = mid(z); return (west ? x < m + 1 : x > m - 1) ? hw - Math.abs(z - zc - g(x)) : -9 }) }
    add(ponds, some(0, 2), 2, 4.5, [16, 112, 12, 108]); add(hills, some(0, 2), 5, 9, [14, 100, 14, 104], R => ({ h: R * u(3, 5) }));
    salt = (x, z) => ss(-15, 3, z - zs + sw(x)); wet = (x, z, w) => Math.max(w0 + ss(z1, 132, z) * w1 + w * .35 - Math.abs(x - mid(z)), z - zs + sw(x) + w); up = (x, z, n) => Math.max(wall(x - eh + eE(z), n, 14) - gap(z), (nh - z + eN(x)) * .8 - 6 + n * 9, wall(wh - x + eW(z), n, 10)) }
  else if (kind == 'bay') {
    const c0 = u(92, 106), B = [[u(10, 118), u(-9, 13), u(120, 420)], [u(10, 118), u(-9, 9), u(80, 260)]], ba = u(46, 84), bd = u(15, 29), bs = u(20, 34), sw = wob(1.6, u(9, 14)), nh = u(8, 20), eh = u(108, 119), wh = u(-14, 14), c = x => { const q = Math.abs(x - ba) / bs; let v = c0 + sw(x) - bd * (.72 * Math.sqrt(Math.max(0, 1 - q * q)) + .28 * Math.exp(-q * q)); for (const [a, d, s] of B) v -= d * Math.exp(-((x - a) ** 2) / s); return v };
    for (let i = some(0, 3); i--;) { const x = u(12, 116); bars.push({ x, z: c(x) + u(9, 20), R: u(2.4, 6), k: u(.6, 1.1) }) }
    if (r() < .7) { const xc = u(14, 46), g = wob(u(2, 6), u(9, 20)), hw = u(1.4, 2.6); runs.push((x, z) => z < c(x) + 3 ? hw + ss(50, 95, z) * 1.6 - Math.abs(x - xc - g(z)) : -9) }
    add(ponds, some(0, 2), 2, 4, [14, 114, 14, 80]); add(hills, some(0, 2), 5, 10, [12, 112, 14, 84], R => ({ h: R * u(3, 5) }));
    salt = (x, z) => ss(-9, 0, z - c(x)); wet = (x, z, w) => z - c(x) + w; up = (x, z, n) => Math.max(wall(nh - z + eN(x), n, 12), wall(x - eh + eE(z), n, 10) - gap(z), wall(wh - x + eW(z), n, 10)) }
  else if (kind == 'basin') {
    entryW = true; const lx = u(76, 100), lz = u(74, 98), R = u(7, 12), q = u(.7, 1.1), g = wob(u(3, 7), u(10, 17)), hw = u(1.8, 2.8), xn = u(82, 102), g2 = wob(u(2, 6), u(9, 16)), h2 = u(1.2, 2), nh = u(13, 21), wh = u(10, 19), eh = u(107, 116), sh = u(112, 124), l2 = P(), r2 = R * u(.55, .8), x2 = lx + Math.cos(l2) * R * .85, z2 = lz + sin(l2) * R * .85;
    runs.push((x, z) => z > lz ? hw - Math.abs(x - lx - g(z) + g(lz)) : -9); if (r() < .75) runs.push((x, z) => z < lz ? h2 - Math.abs(x - lerp(xn, lx, ss(0, lz, z)) - g2(z) * (1 - ss(lz - 14, lz, z))) : -9);
    add(ponds, some(0, 2), 2, 4.5, [24, 106, 22, 108]); add(hills, some(1, 3), 5, 9, [22, 106, 22, 106], R => ({ h: R * u(3, 5) }));
    wet = (x, z, w) => { const a = R + w - Math.hypot((x - lx) * q, z - lz), b = r2 + w - Math.hypot(x - x2, (z - z2) * q); return smax(a, b, 2.5) }; up = (x, z, n) => Math.max(wall(nh - z + eN(x), n, 12), wall(wh - x + eW(z), n, 12) - gap(z), wall(x - eh + eE(z), n, 12), wall(z - sh + eN(x + 40), n, 10) - 10 * Math.exp(-(((x - lx) / 9) ** 2))) }
  else if (kind == 'valley') {
    const c0 = u(38, 49), sl = u(-.1, .1), c = sum(wob(u(3, 7), u(14, 24)), wob(u(2, 7), u(30, 50))), off = wob(u(4.5, 8), u(9, 15)), h1 = u(2.1, 3.2), h2 = u(1.7, 2.7), ww = u(17, 27), ew = u(100, 111), wa = wob(u(2, 6), u(12, 22)), ea = wob(u(2, 6), u(12, 22)), mid = z => c0 + (z - 64) * sl + c(z);
    for (let i = some(1, 2); i--;) { const zc = r() < .5 ? u(12, 44) : u(84, 116), g = wob(u(1.5, 4), u(8, 14)), hw = u(1.1, 1.6), west = r() < .4; runs.push((x, z) => { const m = mid(z); return (west ? x < m : x > m) ? hw - Math.abs(z - zc - g(x)) : -9 }) }
    add(ponds, some(0, 1), 2, 4, [26, 100, 14, 114]); add(hills, some(0, 2), 5, 8, [28, 100, 12, 116], R => ({ h: R * u(3, 5) }));
    wet = (x, z, w) => { const m = mid(z), o = Math.max(0, off(z)); return smax(h1 + w * .3 - Math.abs(x - m - o), h2 + w * .3 - Math.abs(x - m + o), 1.6) }; up = (x, z, n) => Math.max(wall(ww + wa(z) - x, n, 14), wall(x - ew - ea(z), n, 14) - gap(z)) * 1.25 }
  else if (kind == 'delta') {
    const sx = u(48, 80), sz = u(12, 28), zs = u(106, 116), sw = wob(2.5, u(10, 18)), E = [[u(12, 28), u(.72, .98)], [sx < 64 ? sx + u(-16, 2) : sx + u(-2, 16), u(.95, 1.25)], [u(100, 116), u(.72, .98)]], g = E.map(() => wob(u(1.5, 4), u(8, 15))), hw = E.map(() => [u(1.9, 3.2), u(2, 6)]), t0 = wob(u(2, 5), u(10, 18)), nh = u(4, 14);
    for (let i = some(1, 3); i--;) bars.push({ x: u(14, 114), z: zs + u(5, 13), R: u(1.6, 2.8), k: 1 / u(2.4, 4.5) });
    add(ponds, some(1, 4), 2, 3.8, [12, 116, 34, 104]); add(hills, some(0, 1), 5, 8, [12, 116, 10, 60], R => ({ h: R * u(2.6, 4) }));
    salt = (x, z) => ss(-20, 2, z - zs + sw(x)); wet = (x, z, w) => { let v = z - zs + sw(x) + w; if (z < sz + 2) v = Math.max(v, 4.2 + w * .3 - Math.abs(x - sx - t0(z) + t0(sz))); if (z > sz - 6) for (let i = 0; i < 3; i++) { const q = (z - sz) / (110 - sz), xc = sx + (E[i][0] - sx) * Math.max(0, q) ** E[i][1] + g[i](z) * ss(0, .25, q); v = smax(v, hw[i][0] + ss(84, 122, z) * hw[i][1] + w * .3 - Math.abs(x - xc) * (1 - .22 * Math.min(1, Math.abs(E[i][0] - sx) / 60)) - Math.max(0, sz - z), 1.6) } return v };
    up = (x, z, n) => Math.max(wall(nh - z + eN(x), n, 11), wall(x - 126 + eE(z), n, 10) - gap(z), wall(-4 - x + eW(z), n, 10)) }
  else {
    const cx = u(53, 59), cz = u(59, 68), rx = u(38, 44), rz = u(38, 47), A = [2, 3, 4, 5, 7].map(q => [q, u(.03, .11) * (q > 4 ? .5 : 1), P()]), mx = u(116, 120), mw = wob(2.4, u(11, 17)), a = r() < .5 ? u(1.9, 2.7) : u(.9, 1.4), hx = cx + Math.cos(a) * rx * 1.02, hz = cz + sin(a) * rz * 1.02, hr = u(60, 130), hd = u(9, 15);
    for (let i = some(1, 3); i--;) { const b = u(1, 5.3), q = u(1.2, 1.36); bars.push({ x: cx + Math.cos(b) * rx * q, z: cz + sin(b) * rz * q, R: u(2.6, 5.5), k: u(.7, 1.3) }) }
    const ha = u(3.6, 5.2), big = u(11, 16); hills.push({ x: cx + Math.cos(ha) * rx * .56, z: cz + sin(ha) * rz * .62, R: big, h: big * u(3.6, 5) }); add(hills, some(0, 2), 5, 8, [24, 90, 26, 106], R => ({ h: R * u(3, 4.6) })); add(ponds, some(0, 1), 2, 3.6, [28, 86, 30, 100]);
    wet = (x, z, w) => { const dx = (x - cx) / rx, dz = (z - cz) / rz, th = Math.atan2(dz, dx); let R = 1; for (const [q, m, p] of A) R += m * Math.cos(q * th + p); return Math.min((Math.hypot(dx, dz) / R - 1) * 40 + w * .7 + hd * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / hr), mx - x + mw(z) + w * .8) }; salt = (x, z) => ss(-6, -1, wet(x, z, 0)); up = (x, z, n) => wall(x - 125, n, 12) - gap(z) }
  for (let i = ponds.length; i--;) { const q = ponds[i]; if (wet(q.x, q.z, 0) > -q.R - 4 || runs.some(g => g(q.x, q.z) > -q.R - 3)) ponds.splice(i, 1) } // 池塘離河遠一點
  const water = (x, z) => { const w = (f(x / 13, z / 13) - .5) * 5; let v = wet(x, z, w); for (const q of bars) v = Math.min(v, (Math.hypot(x - q.x, (z - q.z) / q.k) / q.R - 1) * q.R * Math.min(1, q.k) + w * .25); for (const q of runs) v = smax(v, q(x, z) + w * .16, 1.4); for (const q of ponds) { const dx = x - q.x, dz = z - q.z; v = Math.max(v, q.R + w * .55 - Math.hypot(dx * q.c + dz * q.s, (dz * q.c - dx * q.s) * q.k)) } return v };
  const hill = (x, z) => { const n = f(x / 17 + 40, z / 17 + 9, 4); let e = Math.max(0, up(x, z, n)); e = e * (3.2 + 5 * n); if (hills.length) { const m = f(x / 8 + 70, z / 8 + 31, 2); for (const q of hills) { const d = Math.hypot(x - q.x, z - q.z) / (q.R * (.55 + m * .95)); if (d < 1) e = Math.max(e, q.h * (1 - d * d) ** 1.4 * (.8 + n * .4)) } } return e };
  return { salt: mir ? (x, z) => salt(N - x, z) : salt, water: mir ? (x, z) => water(N - x, z) : water, hill: mir ? (x, z) => hill(N - x, z) : hill, west: entryW !== mir, H, dry: u(-.035, .03) } }
// 這張能不能玩：市中心夠平、起始土地夠大又靠得到水、路進得來、以後還有地方擴張
function playable(t, H, west, isle) {
  let all = 0, own = 0, hills = 0, wet = 0, spots = 0, near = 0; for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const i = ix(x, z), v = t[i], inn = x >= 32 && x < 96 && z >= 32 && z < 96; if (v == T.LAND) all++; if (!inn) continue; if (v == T.HILL) hills++; else if (v == T.WATER) wet++; else { own++; if (t[i - 1] == T.WATER || t[i + 1] == T.WATER || t[i - N] == T.WATER || t[i + N] == T.WATER) spots++ } if (v != T.LAND && Math.hypot(x - 64, z - H) < 9) near++ }
  if (all < (isle ? 4900 : 6600) || own < 2350 || hills > 620 || wet < 60 || spots < 34 || near > 4) return false; let br = 0; for (let k = 0; k < 64; k++) if (t[ix(west ? k : N - 1 - k, H)] == T.WATER) { br++; if (k > 53) return false } if (br > 24) return false;
  if (isle) { const s = new Uint8Array(N * N), q = [ix(64, H)]; s[q[0]] = 1; for (let a = 0; a < q.length; a++) { const i = q[a], x = i % N, z = i / N | 0; if (x < 2 || z < 2 || x > N - 3 || z > N - 3) return false; for (const j of [i - 1, i + 1, i - N, i + N]) if (!s[j] && t[j] != T.WATER) { s[j] = 1; q.push(j) } } }
  const seen = new Uint8Array(N * N), q = [ix(64, H)]; seen[q[0]] = 1; for (let a = 0; a < q.length; a++) { const i = q[a], x = i % N; for (const j of [x > 32 && i - 1, x < 95 && i + 1, i >= 33 * N && i - N, i < 95 * N && i + N]) if (j && !seen[j] && t[j] == T.LAND) { seen[j] = 1; q.push(j) } } return q.length > 1750 }

export function makeMap(kind = 'river', seed = OLD) {
  if (!MAPS[kind]) kind = 'river'; const f = noise2(seed), g = noise2(seed * .71 + .11), terrain = new Uint8Array(N * N), trees = new Uint8Array(N * N); let S = null;
  if (seed !== OLD || !/^(river|bay|basin)$/.test(kind)) for (let k = 0; k < 40; k++) { S = shape(kind, seed, k, f); for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const X = x + .5, Z = z + .5, w = S.water(X, Z); terrain[ix(x, z)] = w > 0 ? T.WATER : w <= -3 && S.hill(X, Z) > 1.5 ? T.HILL : T.LAND } if (playable(terrain, S.H, S.west, kind == 'isle')) { S.tries = k; break } }
  // 連續場：water(x,z) > 0 為水；hill(x,z) 為山高（公尺）。x,z 用格座標，可帶小數，也可超出地圖
  const bend = z => 41 + Math.sin(z / 21 + seed * 9) * 7 + Math.sin(z / 47 + 1.3) * 9 + (z - 64) * -.06;
  let lx = NaN, lz = NaN, lw = 0; const water = (x, z) => { if (x === lx && z === lz) return lw; lx = x; lz = z; return lw = water_(x, z) }; // 同一點常常連問好幾次：記住上一次的答案
  const water_ = S ? S.water : (x, z) => {
    const w = (f(x / 13, z / 13) - .5) * 5;
    if (kind == 'river') { const wide = 4.2 + ss(80, 132, z) * 10, r = wide + w * .35 - Math.abs(x - bend(z)); return Math.max(r, z - 117 + Math.sin(x / 15) * 3 + w) }
    if (kind == 'bay') { const c = 96 - 22 * Math.exp(-((x - 70) ** 2) / 620) + Math.sin(x / 11) * 1.6; return z - c + w }
    const l = 9 + w - Math.hypot((x - 88) * .8, z - 84); return Math.max(l, 2.4 + w * .2 - Math.abs(x - 88 - Math.sin(z / 13) * 6) - (z < 84 ? 99 : 0)) };
  // 鹹度：0 淡水（河、溪、湖、池塘），1 海水，中間是河口。只管顏色和說明，不影響地形和規則
  const salt = S ? S.salt : kind == 'river' ? (x, z) => ss(-15, 3, z - 117 + Math.sin(x / 15) * 3) : kind == 'bay' ? (x, z) => ss(-9, 0, z - 96 + 22 * Math.exp(-((x - 70) ** 2) / 620) - Math.sin(x / 11) * 1.6) : () => 0;
  const hill = S ? (x, z) => water(x, z) > -3 ? 0 : S.hill(x, z) : (x, z) => {
    const n = f(x / 17 + 40, z / 17 + 9, 4), e = kind == 'river' ? Math.max(0, x - 104 + n * 14 - (Math.abs(z - 64) < 9 ? (9 - Math.abs(z - 64)) * 6 : 0), (18 - z) * .8 - 6 + n * 9) : kind == 'bay' ? Math.max(0, 14 - z + n * 12, x - 116 + n * 10 - (Math.abs(z - 48) < 9 ? (9 - Math.abs(z - 48)) * 6 : 0)) :
      Math.max(0, 17 - z + n * 12, 15 - x + n * 12 - (Math.abs(z - 64) < 9 ? (9 - Math.abs(z - 64)) * 6 : 0), x - 111 + n * 12);
    return e <= 0 || water(x, z) > -3 ? 0 : e * (3.2 + 5 * n) };
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const i = ix(x, z), X = x + .5, Z = z + .5; terrain[i] = water(X, Z) > 0 ? T.WATER : hill(X, Z) > 1.5 ? T.HILL : T.LAND;
    const t = g(x / 9, z / 9, 3) + (S ? S.dry : 0); trees[i] = terrain[i] == T.WATER ? 0 : terrain[i] == T.HILL ? 3 : t > .66 ? 3 : t > .58 ? 2 : t > .52 && (x * 7 + z * 13) % 3 == 0 ? 1 : 0;
    if (S && terrain[i] == T.LAND) { const r = Math.hypot(X - 64.5, Z - S.H - .5); if (r < 5.5 || r < 9 && (x * 5 + z * 3) % 3) trees[i] = 0 } } // 路口附近清出一塊空地
  // 對外道路：從地圖邊進來的快速道路，末端接一小段大道。起始土地為中央 4 塊
  const H = S ? S.H : kind == 'bay' ? 48 : 64, fromW = S ? S.west : kind == 'basin', road = []; const end = 64;
  for (let k = 0; k < N; k++) { const x = fromW ? k : N - 1 - k; if (fromW ? x > end : x < end) break; road.push({ x, z: H, type: Math.abs(x - end) < 6 ? 2 : 3 }) }
  for (const c of road) { const i = ix(c.x, c.z); for (let dz = -1; dz < 2; dz++) if (terrain[i + dz * N] == T.HILL) terrain[i + dz * N] = T.LAND; trees[i] = 0 }
  return { kind, seed, tries: S?.tries, terrain, trees, water, hill, salt, entry: road[0], roads: road, center: { x: end, z: H } }
}
// 世界座標的地面高度（世界模組畫地形用）；可建平地一律 0
export function heightAt(map, wx, wz) { const x = (wx + HALF) / CELL, z = (wz + HALF) / CELL, w = map.water(x, z); if (w > -.6) return lerp(0, -9, ss(-.6, 3.5, w)); return map.hill(x, z) }
