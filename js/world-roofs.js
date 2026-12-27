// 屋頂：從房子的模型量出哪裡是平的、上面沒東西，給綠屋頂種樹用；也量出主要的屋頂多高，給夜景打燈用。每種模型只量一次。
import { META } from './models-kit.js';
import { SPECIES } from './models-tree.js';
import { hash } from './data.js';
const memo = new WeakMap;
export function roofOf(m) {
  let R = m.roof || memo.get(m); if (R) return R; const g = m.geo, P = g.attributes.position.array, A = g.attributes.aMat, I = g.index.array, b = g.boundingBox || (g.computeBoundingBox(), g.boundingBox), x0 = Math.floor(b.min.x) - 1, z0 = Math.floor(b.min.z) - 1, W = Math.min(128, Math.ceil(b.max.x) + 1 - x0), D = Math.min(128, Math.ceil(b.max.z) + 1 - z0), H = new Float32Array(W * D).fill(-1), L = new Int8Array(W * D).fill(-1), RC = META.roofc.i, PU = META.pu.i, q3 = P.length / g.attributes.position.count | 0;
  for (let i = 0; i < I.length; i += 3) {
    const a = I[i] * q3, c = I[i + 1] * q3, d = I[i + 2] * q3, ya = P[a + 1], yc = P[c + 1], yd = P[d + 1]; if (ya < 3 && yc < 3 && yd < 3) continue; const ax = P[a] - x0, az = P[a + 2] - z0, cx = P[c] - x0, cz = P[c + 2] - z0, dx = P[d] - x0, dz = P[d + 2] - z0, det = (cx - ax) * (dz - az) - (dx - ax) * (cz - az), l = A.getX(I[i]), flat = det < -1e-4 && Math.abs(ya - yc) + Math.abs(ya - yd) < .02 ? l === RC || l === PU ? 1 : 0 : -2; let any = false;
    if (Math.abs(det) > 1e-4) { const X0 = Math.max(0, Math.min(ax, cx, dx) | 0), X1 = Math.min(W - 1, Math.max(ax, cx, dx) | 0), Z0 = Math.max(0, Math.min(az, cz, dz) | 0), Z1 = Math.min(D - 1, Math.max(az, cz, dz) | 0); for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) { const px = x + .5 - ax, pz = z + .5 - az, s = (px * (dz - az) - (dx - ax) * pz) / det, t = ((cx - ax) * pz - px * (cz - az)) / det; if (s < -.001 || t < -.001 || s + t > 1.001) continue; any = true; const y = ya + s * (yc - ya) + t * (yd - ya), k = z * W + x; if (y > H[k]) { H[k] = y; L[k] = flat } } }
    if (!any) { const x = (ax + cx + dx) / 3 | 0, z = (az + cz + dz) / 3 | 0, y = Math.max(ya, yc, yd); if (x >= 0 && z >= 0 && x < W && z < D) { const k = z * W + x; if (y > H[k] + .12) { H[k] = y; L[k] = -2 } } } }
  // 主要的屋頂：從最高的往下數，數到兩成的面積
  const hs = []; for (let k = 0; k < H.length; k++) if (H[k] > 3) hs.push(H[k]); hs.sort((a, b) => b - a); const top = hs.length ? hs[Math.min(hs.length - 1, hs.length * .22 | 0)] : 0;
  // 四周一公尺都空著的格子
  const F = new Uint8Array(W * D); let n = 0; for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) { const k = z * W + x; if (L[k] !== 1) continue; let ok = 1; for (let j = -1; j < 2 && ok; j++) for (let i = -1; i < 2; i++) { const q = k + j * W + i; if (L[q] !== 1 || Math.abs(H[q] - H[k]) > .1) { ok = 0; break } } if (ok) { F[k] = 1; n++ } }
  const pv = []; if (n > 80) for (let z = 1; z < D - 4 && pv.length < Math.min(3, n / 90); z += 1) for (let x = 1; x < W - 7; x += 1) { let ok = 1; for (let j = 0; j < 4 && ok; j++) for (let i = 0; i < 7; i++) if (!F[(z + j) * W + x + i]) { ok = 0; break } if (!ok) continue; pv.push([x0 + x + 3.5, H[z * W + x], z0 + z + 2]); for (let j = -1; j < 6; j++) for (let i = -1; i < 9; i++) if (z + j < D && z + j >= 0) F[(z + j) * W + x + i] = 0; break }
  const sp = [], L2 = []; for (let k = 0; k < F.length; k++) if (F[k]) L2.push(k); L2.sort((a, b) => hash(a, 7, 3) - hash(b, 7, 3)); const cap = Math.min(18, Math.ceil(n / 11)); for (const k of L2) { if (sp.length >= cap) break; const x = x0 + k % W + .5, z = z0 + (k / W | 0) + .5; if (sp.some(q => Math.abs(q[1] - H[k]) < 1 && Math.hypot(q[0] - x, q[2] - z) < 2.5)) continue; sp.push([x, H[k], z]) }
  R = { top, sp, pv, area: n }; memo.set(m, R); return R }
// 綠屋頂上的樹叢、小樹和太陽能板，加進那棟房子自己的一組
export function roofPlants(o, p) {
  const R = roofOf(o.m), b = o.b, a = o.rot * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), at = (x, z) => [o.c[0] + x * c + z * s, o.c[1] - x * s + z * c], tr = ['tree4', 'tree7', 'tree2', 'tree6', 'tree8'][hash(b.id, 5, 61) * 5 | 0];
  R.sp.forEach(([x, y, z], i) => { const r = hash(b.id, i, 62), q = at(x + hash(b.id, i, 63) * .6 - .3, z + hash(b.id, i, 64) * .6 - .3), n = r < .2 ? tr : r < .46 ? 'bush1' : 'bush', k = r < .2 ? (1.15 + r * 2.4) / SPECIES[n].r : .34 + hash(b.id, i, 65) * .22; (p[n] ||= []).push([q[0], y - .03, q[1], hash(b.id, i, 66) * 6.283, k]) });
  for (const [x, y, z] of R.pv) { const q = at(x, z); (p.pv ||= []).push([q[0], y, q[1], a, 1]) } return p }
