// 找破洞：node test/models-holes.mjs [前綴] [印幾名]　從 8 個方位、2 種俯角看每一個模型，看得到牆的背面就是有洞（少一面牆、屋頂沒對齊、整塊歪掉）
// 不需要瀏覽器。每個方向畫一張小深度圖，最前面那一層如果是背面就記下來，連成一大片才算洞；細欄杆、單面的招牌只有一小條，不會被當成洞
import * as T from '../.work/web/node_modules/three/build/three.module.js';
import { ZONES, CATALOG } from '../js/data.js'; const M = await import(process.env.MOD || '../js/models.js'); await M.loadVehicles(1); M._node?.(T); const { META } = M, pre = process.argv[2] || '', top = +process.argv[3] || 25, part = (process.env.PART || '0/1').split('/').map(Number);
const S = 150, Z = new Float32Array(S * S), F = new Int8Array(S * S), Q = new Int32Array(S * S), leaf = new Set(Object.values(META).filter(m => /leaf|water|net|mesh|glass2/.test(m.name || '')).map(m => m.i));
// 回傳最大的一片洞有幾平方公尺，和從哪個方向看到的
function holes(g) {
  const p = g.attributes.position.array, ix = g.index.array, n = p.length / 3, sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n), mt = g.attributes.aMat?.array; const W = { 12: { a: 0 }, 42: { a: 0 } };
  for (const pt of [12, 42]) for (let q = 0; q < 8; q++) {
    const a = q * Math.PI / 4 + .2, e = pt * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    // 右、上、朝向鏡頭
    for (let i = 0; i < n; i++) { const X = p[i * 3], Y = p[i * 3 + 1], W = p[i * 3 + 2], u = X * ca - W * sa, d = X * sa + W * ca, v = Y * ce - d * se; sx[i] = u; sy[i] = v; sz[i] = d * ce + Y * se; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v }
    const c = Math.max(x1 - x0, y1 - y0, 1) / (S - 2); Z.fill(-1e9); F.fill(0);
    for (let t = 0; t < ix.length; t += 3) { const i = ix[t], j = ix[t + 1], k = ix[t + 2]; if (mt && leaf.has(mt[i * 4])) continue; const ax = (sx[i] - x0) / c + 1, ay = (sy[i] - y0) / c + 1, bx = (sx[j] - x0) / c + 1, by = (sy[j] - y0) / c + 1, dx = (sx[k] - x0) / c + 1, dy = (sy[k] - y0) / c + 1, A = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax); if (Math.abs(A) < 1e-6) continue; const s = A > 0 ? 1 : -1, u0 = Math.max(0, Math.ceil(Math.min(ax, bx, dx))), u1 = Math.min(S - 1, Math.floor(Math.max(ax, bx, dx))), v0 = Math.max(0, Math.ceil(Math.min(ay, by, dy))), v1 = Math.min(S - 1, Math.floor(Math.max(ay, by, dy)));
      for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) { const w0 = ((bx - u) * (dy - v) - (by - v) * (dx - u)) / A, w1 = ((dx - u) * (ay - v) - (dy - v) * (ax - u)) / A, w2 = 1 - w0 - w1; if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue; const z = w0 * sz[i] + w1 * sz[j] + w2 * sz[k], o = v * S + u; if (z > Z[o] + (s > 0 ? -.03 : .03)) { Z[o] = z; F[o] = s } } }
    // 背面連成的最大一片
    let best = 0, at = 0; for (let o = 0; o < S * S; o++) { if (F[o] != -1) continue; let h = 0, l = 0, m = 0, yy = 0; Q[l++] = o; F[o] = 2; while (h < l) { const r = Q[h++], u = r % S, v = r / S | 0; m++; yy += v; if (u && F[r - 1] == -1) { F[r - 1] = 2; Q[l++] = r - 1 } if (u < S - 1 && F[r + 1] == -1) { F[r + 1] = 2; Q[l++] = r + 1 } if (v && F[r - S] == -1) { F[r - S] = 2; Q[l++] = r - S } if (v < S - 1 && F[r + S] == -1) { F[r + S] = 2; Q[l++] = r + S } } if (m > best) { best = m; at = yy / m } }
    const area = best * c * c; if (area > W[pt].a) W[pt] = { a: area, az: Math.round(a * 57.3), pt, y: Math.round(at * c + y0) } } return [W[42], W[12]] }
const rows = [], t0 = Date.now(); let k = 0; const one = (id, f) => { if (!id.startsWith(pre) || k++ % part[1] != part[0]) return; const m = f(), a = holes(m.geo), b = m.lod ? holes(m.lod) : [{ a: 0 }, { a: 0 }]; rows.push([id, a, b, m.h, m.id]) };
for (const z of ZONES.filter(Boolean)) for (const [fw, fd] of z.lots) for (let l = 1; l <= z.cells.length; l++) for (let v = 0; v < M.variants(z.key, fw, fd, l); v++) one(`${z.key}${fw}x${fd}_${l}_${v}`, () => { const m = M.getModel(z.key, { fw, fd, level: l, v }); m.nm = M.nameOf?.(z.key, fw, fd, l, v); return m });
for (const c of CATALOG) for (let v = 0, n = M.variants(c.key); v < n; v++) one(c.key + (v ? '_' + v : ''), () => M.getModel(c.key, { fw: c.w, fd: c.d, v }));
const val = r => Math.max(r[1][0].a, r[1][1].a * .6, r[2][0].a * .5, r[2][1].a * .3), seen = new Map; rows.sort((a, b) => val(b) - val(a)); for (const r of rows) { const k = r[4].replace(/\d+$/, ''); if (seen.has(k)) seen.get(k).n++; else seen.set(k, { r, n: 1 }) } // 同一種只列最糟的一款
const s = q => q.a < .05 ? '     －   ' : q.a.toFixed(0).padStart(5) + '@' + String(q.az).padEnd(4); let bad = 0; for (const { r, n } of [...seen.values()].slice(0, top)) { if (val(r) > 12) bad++; console.log(r[0].padEnd(14), '近', s(r[1][0]), s(r[1][1]), '遠', s(r[2][0]), s(r[2][1]), '高', String(Math.round(r[3])).padStart(3), '共', n, '款', r[4]) }
console.log(rows.length, '個模型', ((Date.now() - t0) / 1000).toFixed(1) + ' 秒', '大洞', bad, '種（近／遠：俯角 42°、12° 最大一片的平方公尺@方位）')
