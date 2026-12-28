// 車輛模型：真人用建模軟體做的，不是程式算出來的。資料在 models-vehdata.js（app/vehicles.mjs 轉的），來源與授權見 img/VEHICLES.txt
// 每台三、四版：0 貼近看（約九千面）、1 街上（約一千八百面）、2 遠景（約六百面）、3 停在建築旁邊、寫進建築模型的（大車一千面、機車三百多；小車直接用遠景版）
import { META, FX, col } from './models-kit.js';
const D = { M: {} }, wait = {};
const load = n => wait[n] ||= (n == 2 ? import('./models-vehdata3.js') : n ? import('./models-vehdata2.js') : import('./models-vehdata.js')).then(async m => {
  const s = atob(m.DATA), z = new Uint8Array(s.length); for (let i = 0; i < z.length; i++) z[i] = s.charCodeAt(i); const B = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); for (const id in m.VEHM) D.M[id] = Object.assign(m.VEHM[id], { P: m.PAL, B }) });
// all：連午夜追緝、玩家提供的那兩批也要（只有路上的車流用；幫手做建築用不到）
export const loadVehicles = all => Promise.all(all ? [load(0), load(1), load(2)] : [load(0)]);
export const vehInfo = id => D.M[id];
// 解開一版：把各欄的差值加回來，轉成著色器認得的格式。輪子的 aUv＝[輪心 z, ±(輪心 x 公分＋半徑)]
function open(id, l) {
  const m = D.M[id], { v: n, t, o } = m.lv[l], B = m.B, b = m.b, small = (a, len, s) => { const r = new Uint8Array(len); let k = o[a]; for (let q = 0; q < s; q++) { let v = 0; for (let i = q; i < len; i += s) r[i] = v = v + B[k++] & 255 } return r }, big = (a, len, s) => { const r = new Uint16Array(len); let k = o[a]; for (let q = 0; q < s; q++) { let v = 0; for (let i = q; i < len; i += s) { const d = B[k] | B[k + len] << 8; k++; r[i] = v = v + (d >> 1 ^ -(d & 1)) & 65535 } } return r };
  const p = big(0, n * 3, 3), N = small(1, n * 3, 3), c = small(2, n, 1), w = small(3, n, 1), I = big(4, t * 3, 1), P = new Float32Array(n * 3), nn = new Int8Array(n * 4), uv = new Float32Array(n * 2), C = new Uint8Array(n * 4), A = new Uint8Array(n * 4), L = [META.plain.i, META.glass.i, META.emit.i], H = Math.ceil(b[4]);
  for (let i = 0; i < n; i++) { const e = m.P[c[i]], a = i * 4; for (let q = 0; q < 3; q++) { P[i * 3 + q] = b[q] + p[i * 3 + q] / 65535 * (b[q + 3] - b[q]); nn[a + q] = N[i * 3 + q]; C[a + q] = e[q] } C[a + 3] = e[4]; A[a] = L[e[5]]; A[a + 1] = e[3]; A[a + 3] = H; if (w[i]) { const [x, z, r] = m.wh[w[i] - 1]; uv[i * 2] = z; uv[i * 2 + 1] = (Math.abs(x) < .02 ? 1 : Math.sign(x)) * (Math.round(Math.abs(x) * 100) + r) } else if (e[5]) { uv[i * 2] = .4; uv[i * 2 + 1] = .55 } }
  return { P, nn, uv, C, A, I, n } }
// 寫進建築模型裡的一台：不會動、燈不亮。c 是車色，不給就用原本的
export const veh = (k, id, c = '#f4f4f1') => k.stamp('veh' + id + c, k => k.part(() => { const g = open(id, D.M[id].lv.length - 1), n = k.n, K = col(c); for (let i = 0; i < g.n; i++) { const a = i * 4, b = i * 3, f = g.A[a + 1]; k.as(FX.OFF, () => k.v(g.P[b], g.P[b + 1], g.P[b + 2], g.nn[a] / 127, g.nn[a + 1] / 127, g.nn[a + 2] / 127, g.A[a] == META.plain.i ? 0 : .4, g.A[a] == META.plain.i ? 0 : .55, f ? [g.C[a] / 255, g.C[a + 1] / 255, g.C[a + 2] / 255] : K, g.A[a]), g.C[a + 3] / 255) } for (const i of g.I) k.i.push(n + i) }));
// 停在路邊、停車場的車和機車
export const parkedCar = (k, x, z, ry, c, y = .12) => k.d(() => k.at(x, y, z, ry, () => veh(k, k.pick(['car', 'car', 'car2', 'car3', 'car4']), c)));
export const parkedMoto = (k, x, z, ry, c, y = .12) => k.d(() => k.at(x, y, z, ry, () => veh(k, ['moto', 'moto2', 'moto3'][c.charCodeAt(1) % 3], c)));
// 做成 three.js 的模型；more：再加上去的東西（騎士）
export function vehGeo(T, id, l, more) {
  let g = open(id, l); if (more) { const a = more.attributes, n = g.n + a.position.count, j = (x, y) => { const r = new x.constructor(x.length + y.length); r.set(x); r.set(y, x.length); return r }, I = new (n > 65535 ? Uint32Array : Uint16Array)(g.I.length + more.index.count); I.set(g.I); for (let i = 0; i < more.index.count; i++) I[g.I.length + i] = more.index.array[i] + g.n; g = { P: j(g.P, a.position.array), nn: j(g.nn, a.normal.array), uv: j(g.uv, a.aUv.array), C: j(g.C, a.aCol.array), A: j(g.A, a.aMat.array), I, n } }
  const o = new T.BufferGeometry, A = (k, v, s, m) => o.setAttribute(k, new T.BufferAttribute(v, s, m)); A('position', g.P, 3); A('normal', g.nn, 4, true); A('aUv', g.uv, 2); A('aCol', g.C, 4, true); A('aMat', g.A, 4, false); o.setIndex(new T.BufferAttribute(g.I, 1)); o.computeBoundingBox(); o.computeBoundingSphere(); return o }
