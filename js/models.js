// 模型對外接口：initModels / getModel / getVehicle / getProp / getThumb / setNight / setTime / materials
import { ZKEY, CAT } from './data.js';
import { Kit, FX, META } from './models-kit.js';
import { buildAtlas } from './models-atlas.js';
import './models-atlas-town.js';
import { materials, makeMaterials, setSky, U } from './models-mat.js';
import { rl, rh, cl, ch, inn, of } from './models-grow.js';
import { svc, svcAny } from './models-svc.js';
import { TOWN } from './models-town.js';
import { TOWN2 } from './models-town2.js';
import { TOWN3 } from './models-town3.js';
import { BUSN } from './models-bus.js';
import { dress } from './models-back.js';
import { CIVIC, CIVICN } from './models-civic.js';
import { BIG, BIGN } from './models-big.js';
import { FUN, FUNN, RIDEP } from './models-fun.js';
import { MARK, MARKN } from './models-mark.js';
import { MARK2 } from './models-mark2.js';
import { MEGAP } from './models-mega.js';
import { GRANDS, GRANDP } from './models-grand.js';
import { CENTS, CENTP, CENTL } from './models-cent.js';
import { GRAND2, GRAND2P, GRAND2L } from './models-grand2.js';
import { CENTS2, CENT2P, CENT2L } from './models-cent2.js';
import { GRAND3, GRAND3P, GRAND3L } from './models-grand3.js';
import { GPS } from './models-race.js';
import { WORLD } from './models-world.js';
import { AIRS, AIRP } from './models-air.js';
import { LOTS, lotKinds, drawLot } from './models-lot.js';
import { BOATP } from './models-boats.js';
import { DECOP } from './models-deco.js';
import { RAILP, RAILT, RLOD } from './models-rail.js';
import { FARMB, FARMBN, FARMP } from './models-farm.js';
import { FERRYB, FERRYP, FERRYL } from './models-ferry.js';
import { HILLB, HILLP, HILLL } from './models-hills.js';
import { HILLB2, HILLP2, HILLL2 } from './models-hills2.js';
import { VEH, PROP, ROADM } from './models-props.js';
import { rider } from './models-moto.js';
import { bakeVeh, loadVehicles, vehInfo, vehGeo } from './models-veh.js';
import { initTrees, getTree, mergeTrees, treeKey, primeTree } from './models-tree.js';
export { materials };
const GROW = { rl, rh, cl, ch, in: inn, of }, CAP = { low: 5, mid: 8, high: 12 }, FULL = { low: 9, mid: 14, high: 22 }, NV = { rl: () => 5, cl: l => 5, rh: (l, L) => l == '1x2' ? 5 : 8, ch: (l, L) => [0, 5, 6, 12][L], of: (l, L) => [0, 5, 7, 10][L], in: () => 3 }; let cap = CAP.mid, full = FULL.mid;
// 每種分區、每種基地、每一級各有幾款
Object.assign(PROP, RIDEP, MEGAP, GRANDP, CENTP, GRAND2P, CENT2P, GRAND3P, AIRP, BOATP, DECOP, RAILP, FARMP, FERRYP, HILLP, HILLP2); Object.assign(ROADM, RAILT); Object.assign(RLOD, FERRYL, HILLL, HILLL2, CENTL, GRAND2L, CENT2L, GRAND3L); const SV = { bus: BUSN, ...CIVICN, ...BIGN, ...FUNN, ...MARKN, ...FARMBN }, CV = { ...svc, ...CIVIC, ...BIG, ...FUN, ...MARK, ...MARK2, ...GRANDS, ...CENTS, ...GRAND2, ...CENTS2, ...GRAND3, ...GPS, ...WORLD, ...AIRS, ...FARMB, ...FERRYB, ...HILLB, ...HILLB2 }; // 公共設施：有好幾款外型的
const lvOf = (key, level) => Math.max(1, Math.min(ZKEY[key].cells.length, level | 0)); // cut：不規則的基地，見 models-lot.js
export const variants = (key, fw, fd, level, cut) => { if (cut && GROW[key]) return lotKinds(key, lvOf(key, level)).length; const a = lotOf(key, fw, fd, level); return a ? listOf(key, a).length : SV[key] || 1 }; const lotOf = (key, fw, fd, level) => { const z = GROW[key]; if (!z) return; let lot = fw + 'x' + fd; if (!z[lot]) lot = z[fd + 'x' + fw] ? fd + 'x' + fw : Object.keys(z)[0]; const L = Math.max(1, Math.min(ZKEY[key].cells.length, level | 0)), n = Math.min(cap, lot == '1x1' && key != 'in' ? 9 : NV[key](lot, L)); return [lot, L, n] };
// 一塊基地能長出哪些房子：原本的款式和新的種類交錯排。款式上限小的手機，每一種也都看得到
const MORE = [TOWN, TOWN2, TOWN3], LIST = {}, listOf = (key, [lot, L, n]) => LIST[key + lot + L] ||= (() => { const ex = [], K = MORE.flatMap(t => t[key]?.[lot] || []).filter(e => L >= e[2] && L <= e[3]), o = []; for (let q = 0; q < 6; q++) for (const e of K) if (q < e[4]) ex.push([e, q]); for (let i = 0; i < Math.max(n, ex.length); i++) { if (i < n) o.push(i); if (i < ex.length) o.push(ex[i]) } return o.slice(0, full) })();
// 這一款叫什麼（資訊面板用）；原本的款式沒有名字，由那邊依大小取名
export const nameOf = (key, fw, fd, level, v, cut) => { if (cut && GROW[key]) { const K = lotKinds(key, lvOf(key, level)); return K[v % K.length][0][0] } const a = lotOf(key, fw, fd, level), i = a && listOf(key, a)[v]; return i && i[0] ? i[0][0] : '' };
// 圖鑑用：所有的種類。原本的款式一級一張，有名字的一種一張（出現在哪些等級、哪些基地）
export const kinds = () => Object.keys(GROW).flatMap(key => { const m = new Map; for (const t of MORE) for (const lot in t[key] || {}) for (const e of t[key][lot]) { const id = key + ':' + e[0], q = m.get(id); if (!q) m.set(id, { id, key, name: e[0], lv: [e[2], e[3]], lots: [lot] }); else { q.lv = [Math.min(q.lv[0], e[2]), Math.max(q.lv[1], e[3])]; if (!q.lots.includes(lot)) q.lots.push(lot) } } for (const e of LOTS[key]) m.set(key + ':' + e[0], { id: key + ':' + e[0], key, name: e[0], lv: [e[2], e[3]], lots: ['odd'] }); return [...ZKEY[key].cells.map((_, i) => ({ id: key + ':' + (i + 1), key, name: '', lv: [i + 1, i + 1], lots: null })), ...m.values()] });
// 有名字的種類挑一款當代表：最高的等級、不大不小的基地
const KIND = {}, kindOf = (key, name) => KIND[key + ':' + name] ||= (() => { const o = LOTS[key].find(e => e[0] == name); if (o) { const big = key != 'rl' && key != 'cl', lv = Math.min(o[3], key == 'rh' ? 3 : 2) < o[2] ? o[2] : Math.min(o[3], key == 'rh' ? 3 : 2); return { fw: big ? 3 : 2, fd: 2, cut: big ? 32 : 8, level: lv, v: lotKinds(key, lv).findIndex(e => e[0] == o) } } const L = MORE.flatMap(t => Object.entries(t[key] || {}).flatMap(([lot, a]) => a.filter(e => e[0] == name).map(e => [lot, e]))), q = L[L.length >> 1]; if (!q) return null; const [fw, fd] = q[0].split('x').map(Number); return { fw, fd, level: q[1][3], kind: q[1] } })();
const memo = {};
let T, R3, atlas; export const info = { ids: 0 };
// o.pause：每畫一小段就停一下，讓開場畫面動
export async function initModels(THREE, renderer, o = {}) { if (T) return materials; const t = performance.now(); T = THREE; size(o.quality); R3 = renderer; const veh = loadVehicles(1); atlas = await buildAtlas(THREE, renderer, o.quality || 'mid', o.pause); await veh; await o.pause?.(1); makeMaterials(THREE, atlas.tex); initTrees(THREE, materials); info.atlas = { size: atlas.size, layers: atlas.layers, bytes: atlas.bytes }; info.initMs = performance.now() - t; return materials }
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 9973 + .5) / 9973 };
const build = (id, f, n = 150) => { const k = new Kit(false, hash(id)), l = new Kit(true, hash(id)); f(k); f(l); return [k, l.trim(n)] };
// 分區：依 seed 選變體；服務：一種
let newest = ''; // 最近新做的模型（圖鑑的縮圖畫完就丟）
const plan = (key, { fw = 1, fd = 1, level = 1, seed = 0, v: va, base, kind, cut } = {}) => {
  if (cut && GROW[key]) { const L = lvOf(key, level), K = lotKinds(key, L), [e, q] = K[(va ?? (seed * K.length | 0)) % K.length]; return [`${key}${fw}x${fd}c${cut}_${L}_${e[1].name}${q}`, k => drawLot(k, e, fw, fd, cut, L)] }
  const z = GROW[key], key0 = key; let f; if (z) { const a = lotOf(key, fw, fd, level), [lot, L] = a, A = base ? Array.from({ length: a[2] }, (_, i) => i) : listOf(key, a), n = A.length, i = kind ? [kind, 0] : A[va == null ? Math.min(n - 1, Math.floor(seed * n)) : va % n]; if (i[0]) { const [e, q] = i; f = k => { e[1](k, L, q, ...e.slice(5)); dress(k, e[1].name, q) }; key += lot + '_' + L + '_' + e[1].name + q } else { f = k => { z[lot](k, L, i); const b = key0 == 'in' ? L < 3 && key0 : key0 == 'cl' ? L > 1 ? 'cls' : lot == '2x2' ? 'clb' : key0 : key0 == 'rl' && L < 2 && lot == '2x2' ? 'san' : key0; if (b) dress(k, b, i) }; key += lot + '_' + L + '_' + i } } else { const v = SV[key] ? (va | 0) % SV[key] : 0, n = key; f = CV[n] ? k => { CV[n](k, v); dress(k, n, v) } : k => svcAny(k, n, fw, fd); if (v) key += '_' + v }
  return [key, f] };
const make = (key, f) => { const [k, l] = build(key, k => { k.cars = []; f(k) }), h = Math.ceil(k.H); const m = { id: key, geo: k.geo(T, h), lod: l.geo(T, h), h: k.H, tris: k.tris, lodTris: l.tris }; if (k.smoke) m.smoke = k.smoke; if (k.glow) m.glow = k.glow; if (k.ppl) m.ppl = k.ppl; if (k.trees) m.trees = k.trees; if (k.cars.length) m.cars = k.cars; return m };
export function getModel(key, o) { const [id, f] = plan(key, o); if (memo[id]) return memo[id]; info.ids++; newest = id; jobs.delete(id); return memo[id] = make(id, f) }
// —— 開城市時請背景幫手一起做模型。沒有幫手也沒關係：主程式自己會做，只是慢一點 ——
// 還沒人做的工作放在 jobs；幫手一次拿幾件，主程式閒著也拿。做好的直接放進 memo
const jobs = new Map, busy = new Map; let crew = [], bell = null; const ring = () => { bell?.(); bell = null }, size = q => { cap = CAP[q] || CAP.mid; full = FULL[q] || FULL.mid };
export const modelKey = (key, o) => plan(key, o)[0], modelState = id => memo[id] ? 'ok' : busy.has(id) ? 'busy' : jobs.has(id) ? 'todo' : '';
export const forge = (t, q, [key, o]) => { T = t; size(q); const [id, f] = plan(key, o); return make(id, f) }; // 幫手那邊用的
const thaw = g => { const a = new T.BufferGeometry, v = q => new T.Vector3(q.x, q.y, q.z); for (const k in g.attributes) { const q = g.attributes[k]; a.setAttribute(k, new T.BufferAttribute(q.array, q.itemSize, q.normalized)) } a.setIndex(new T.BufferAttribute(g.index.array, 1)); a.boundingBox = new T.Box3(v(g.boundingBox.min), v(g.boundingBox.max)); a.boundingSphere = new T.Sphere(v(g.boundingSphere.center), g.boundingSphere.radius); return a };
const fire = w => { w.on = 0; w.h.terminate(); for (const [id, x] of busy) if (x[1] === w) { busy.delete(id); jobs.set(id, x[0]) } crew = crew.filter(q => q !== w); ring() };
const deal = w => { if (!w.on) return; const L = []; for (const [id, s] of [...jobs].slice(-5)) { jobs.delete(id); busy.set(id, [s, w]); L.push([id, s]) } if (L.length) w.h.postMessage({ q: w.q, list: L }); else fire(w) };
export function ask(list, q) {
  const cores = navigator.hardwareConcurrency || 2, n = matchMedia('(pointer:coarse)').matches ? Math.min(2, cores - 1) : Math.min(3, cores - 1); size(q); for (const s of list) { const id = plan(...s)[0]; if (!memo[id] && !busy.has(id)) jobs.set(id, s) } if (jobs.size < 24 || typeof Worker == 'undefined') { if (!crew.length) jobs.clear(); return }
  while (crew.length < n) { let h; try { h = new Worker(new URL('./models-hand.js', import.meta.url), { type: 'module' }) } catch (e) { break } const w = { h, q, on: 1 }; crew.push(w); h.onerror = h.onmessageerror = () => fire(w); h.onmessage = e => { if (e.data != 'ready') for (const [id, m] of e.data) { busy.delete(id); if (m && T && !memo[id]) { m.geo = thaw(m.geo); m.lod = thaw(m.lod); memo[id] = m; info.ids++; info.hand = (info.hand || 0) + 1 } } deal(w); ring() } } }
export const nextModel = () => new Promise(r => { bell = r; setTimeout(r, 400) }); // 等幫手交下一批
// 車燈在哪裡：直接從模型上發光的面量出來（中心、半寬、半高）。f 車頭白燈、r 車尾紅燈，左右各一，機車在正中間只有一個；b 車頂警示燈（第四個數字 1＝藍）
// 一邊有好幾組燈（大燈、霧燈、反光片）就挑最亮的那一組，位置落在燈的表面上，不會浮在車頭前面
function lampsOf(geo) {
  const P = geo.attributes.position, M = geo.attributes.aMat, C = geo.attributes.aCol, I = geo.index, B = geo.boundingBox, S = {}, q = [0, 0, 0], at = (i, k) => k ? k > 1 ? P.getZ(i) : P.getY(i) : P.getX(i);
  for (let t = 0; t < I.count; t += 3) { for (let k = 0; k < 3; k++) q[k] = I.getX(t + k); const fx = Math.round(M.getY(q[0])); if (fx != 9 && fx != 2 || q.some(i => Math.round(M.getY(i)) != fx)) continue; const [a, b, c] = q, r = C.getX(a), g = C.getY(a), l = C.getZ(a), e = fx == 2 ? 'b' : r > .75 && g > .75 && l > .6 ? 'f' : r > .6 && g < .5 && l < .5 ? 'r' : ''; if (!e) continue;
    const [x, y, z] = [0, 1, 2].map(k => (at(a, k) + at(b, k) + at(c, k)) / 3); if (e != 'b' && (y > 1.95 || (e == 'f' ? z < B.max.z - .75 : z > B.min.z + .75))) continue; /* 公車頭上的路線燈箱不算 */ const n = [[1, 2], [2, 0], [0, 1]].map(([u, v]) => ((at(b, u) - at(a, u)) * (at(c, v) - at(a, v)) - (at(b, v) - at(a, v)) * (at(c, u) - at(a, u))) / 2), nz = e == 'r' ? -n[2] : n[2], w = Math.hypot(...n); if (nz < 1e-6 || nz < w * .12) continue; // 只看朝前（朝後）的面
    (S[e + (Math.abs(x) < .25 ? 0 : Math.sign(x))] ||= []).push({ e, x, y, z, w, u: l > r, v: q.slice() }) }
  const L = { f: [], r: [], b: [] }; for (const s in S) { const T3 = S[s], g = T3.map((_, i) => i), find = i => { while (g[i] != i) i = g[i] = g[g[i]]; return i }, mid = s[1] == '0'; for (let i = 0; i < T3.length; i++) for (let j = 0; j < i; j++) { const a = T3[i], b = T3[j]; if (a.e == 'b' || Math.abs(a.x - b.x) < .3 && Math.abs(a.y - b.y) < .16 && Math.abs(a.z - b.z) < .5) g[find(i)] = find(j) }
    const G = {}; T3.forEach((o, i) => (G[find(i)] ||= []).push(o)); const K = Object.values(G).map(l => ({ l, w: l.reduce((s, o) => s + o.w, 0) })).sort((a, b) => b.w - a.w)[0], m = k => K.l.reduce((s, o) => s + o[k] * o.w, 0) / K.w, x = mid && s[0] != 'b' ? 0 : m('x'), y = m('y'), z0 = m('z'); if (s[0] == 'b') { L.b.push([x, y, Math.max(...K.l.flatMap(o => o.v.map(i => P.getZ(i)))) - .17, +K.l[0].u]); continue }
    let z = z0, best = 9; for (const o of K.l) { const d = Math.hypot(o.x - x, o.y - y); if (d < best) { best = d; z = o.z } } const V = K.l.flatMap(o => o.v), half = f => (Math.max(...V.map(f)) - Math.min(...V.map(f))) / 2; L[s[0]].push([x, y, z + (s[0] == 'f' ? .05 : -.05), half(i => P.getX(i)), half(i => P.getY(i))]) }
  if (L.r.length > 2) L.r = L.r.filter(l => Math.abs(l[0]) > .25); return L } // 第三煞車燈自己會亮，不另外加光暈
// 把量到的車燈放進世界：m 是車子的矩陣（從 o 開始），光暈的大小跟著燈走。br 尾燈多亮
export function glowLamps(D, m, o, L, br, front = true) {
  const put = (p, s, mn, r, g, b) => D.add(m[o] * p[0] + m[o + 4] * p[1] + m[o + 8] * p[2] + m[o + 12], m[o + 1] * p[0] + m[o + 5] * p[1] + m[o + 9] * p[2] + m[o + 13], m[o + 2] * p[0] + m[o + 6] * p[1] + m[o + 10] * p[2] + m[o + 14], s, mn, 0, 0, r, g, b);
  if (front) for (const p of L.f) put(p, .4 + p[3] * 1.5, 1.1, 1.5, 1.4, 1.15); for (const p of L.r) put(p, .26 + Math.max(p[3], p[4]) * 1.5, .9, br, br * .04, br * .02) }
export function getVehicle(kind) {
  const id = 'v:' + kind, [m, who, sea] = VEH[kind] || [vehInfo(kind) ? kind : 'car']; if (memo[id]) return memo[id]; const q = vehInfo(m), near = new Kit(false, hash(id)); if (who != null) rider(near, who, sea, 1); const R = who == null ? [] : [near, ...build(id, k => rider(k, who, sea), 260)], man = R.map(k => k.geo(T)), [geo, mid, lod] = [0, 1, 2].map(l => vehGeo(T, m, l, man[l])), b = geo.boundingBox; man.forEach(g => g.dispose());
  return memo[id] = { geo, mid, lod, lamps: lampsOf(geo), len: b.max.z - b.min.z, h: b.max.y, w: q.hw, tris: geo.index.count / 3, midTris: mid.index.count / 3, lodTris: lod.index.count / 3, wr: q.wh[0][2] } }
// 很遠的停車用的方塊車（約 80 個三角形）：沿車身量八個斷面的高和寬，顏色取那一段面積最大的
export function tinyVehicle(kind) {
  const id = 'vt:' + kind; if (memo[id]) return memo[id]; const v = getVehicle(kind), q = vehInfo((VEH[kind] || [kind])[0]) || vehInfo('car'), g = v.mid, P = g.attributes.position.array, C = g.attributes.aCol.array, M = g.attributes.aMat, I = g.index.array, B = g.boundingBox, n = 7, z0 = B.min.z + .06, dz = (B.max.z - B.min.z - .12) / n, A = Array.from({ length: n + 1 }, () => [0, 0, 0]), S = Array.from({ length: n }, () => [{}, {}, {}]), cut = [];
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k] * 3, b = I[t + (k + 1) % 3] * 3; for (let s = 0; s <= n; s++) { const z = z0 + s * dz, d = P[b + 2] - P[a + 2]; if ((P[a + 2] - z) * (P[b + 2] - z) > 0 || Math.abs(d) < 1e-6) continue; const f = (z - P[a + 2]) / d, x = Math.abs(P[a] + (P[b] - P[a]) * f), y = P[a + 1] + (P[b + 1] - P[a + 1]) * f; cut.push(s, x, y); A[s][0] = Math.max(A[s][0], y) } }
  const H = Math.max(...A.map(a => a[0])), belt = H * .56; for (let i = 0; i < cut.length; i += 3) { const a = A[cut[i]], x = cut[i + 1], y = cut[i + 2]; if (y > a[0] * .86) a[2] = Math.max(a[2], x); if (y < belt) a[1] = Math.max(a[1], x) }
  for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]].map(i => i * 3), ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2], X = Math.abs(uy * wz - uz * wy), Y = uz * wx - ux * wz, y = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, s = Math.max(0, Math.min(n - 1, ((P[a + 2] + P[b + 2] + P[c + 2]) / 3 - z0) / dz | 0)), i = I[t], w = Y > X ? 0 : X > Math.abs(Y) ? y > belt ? 1 : 2 : -1; if (w < 0 || w == 0 && y < belt * .8 || w == 2 && y < belt * .45) continue; const key = M.getX(i) == META.glass.i ? '52,68,82,1' /* 車窗 */ : [C[i * 4], C[i * 4 + 1], C[i * 4 + 2], M.getY(i) ? 1 : 0].join(), o = S[s][w]; o[key] = (o[key] || 0) + Math.max(X, Y) }
  const best = (o, d) => { const e = Object.entries(o).sort((a, b) => b[1] - a[1])[0]; return e ? e[0].split(',').map(Number) : d }, k = new Kit(false, .5), W = [255, 255, 255, 0], face = (e, a, b, c, d) => k.as(e[3] ? FX.OFF : FX.WIN, () => k.q(a, b, c, d, 'plain', [e[0] / 255, e[1] / 255, e[2] / 255])), lo = .3;
  for (let i = 0; i < n; i++) { const [h, w, u] = A[i], [h2, w2, u2] = A[i + 1], za = z0 + i * dz, zb = za + dz, m = Math.min(h, belt), m2 = Math.min(h2, belt), l = best(S[i][2], W), up = best(S[i][1], l), tp = best(S[i][0], l); for (const s of [1, -1]) { const f = (c, a, b, d, e) => s > 0 ? face(c, a, b, d, e) : face(c, b, a, e, d); f(l, [s * w2, lo, zb], [s * w, lo, za], [s * w, m, za], [s * w2, m2, zb]); if (h > belt + .1 || h2 > belt + .1) f(up, [s * w2, m2, zb], [s * w, m, za], [s * u, h, za], [s * u2, h2, zb]) } face(tp, [-u2, h2, zb], [u2, h2, zb], [u, h, za], [-u, h, za]) }
  { const [h, w, u] = A[0], [h2, w2, u2] = A[n], a = z0, b = z0 + n * dz; face(best(S[0][2], W), [w, lo, a], [-w, lo, a], [-u, h, a], [u, h, a]); face(best(S[n - 1][2], W), [-w2, lo, b], [w2, lo, b], [u2, h2, b], [-u2, h2, b]) }
  for (const [x, z, r0] of q.wh) { const r = r0, X = Math.max(Math.abs(x) + .13, .1); for (const s of Math.abs(x) < .02 ? [1, -1] : [Math.sign(x)]) { const a = [s * X, .02, z + s * r * .8], b = [s * X, .02, z - s * r * .8]; face([26, 26, 28, 1], a, b, [s * X, r * 1.9, z - s * r * .8], [s * X, r * 1.9, z + s * r * .8]) } }
  return memo[id] = { geo: k.geo(T) } }
export function getProp(name) { const id = 'p:' + name; if (memo[id]) return memo[id]; if (!PROP[name]) return null; const [k, l] = build(id, PROP[name], /^pylon/.test(name) ? 420 : RLOD[name] || 110); return memo[id] = { geo: k.geo(T), lod: l.geo(T), h: k.H, tris: k.tris } }
export const around = { before: null, after: null }; // 畫縮圖前後要做的事（電腦版光照用）
export function setNight(n) { U.uNight.value = n; setSky(T, n) }
export function setTime(s) { U.uTime.value = s % 3600 }
export function setHour(h) { const w = (a, b, v) => Math.max(0, Math.min(1, (v - a) / (b - a))); U.uLit.value = h < 6 ? .12 + .1 * w(4, 6, h) : h < 12 ? .3 : h < 22 ? .3 + .38 * w(17, 20, h) : .68 - .5 * w(22, 25, h); U.uShop.value = h < 5 ? .25 : h > 22 ? 1 - .75 * w(22, 24, h) : 1 }
// 縮圖：鍵＝目錄鍵、'rl' 或 'rl:3'、'road:1'／'street'…、'v:car'、'p:lamp'。'rl:日式宿舍'。回傳 canvas，透明底；ui-kit 會記住畫好的圖
let TS; const RK = { street: 1, avenue: 2, highway: 3, elev: 4 };
const thumbModel = key => { const [a, b] = key.split(':'); if (GROW[a] && b && !+b) { const k = kindOf(a, b); return k && getModel(a, k) } if (GROW[a]) { const z = ZKEY[a], lv = +b || 1, lot = a == 'rl' || a == 'cl' ? (a == 'rl' && lv == 1 ? [2, 2] : [1, 1]) : a == 'in' ? [2, 2] : lv > 2 && a == 'rh' ? [2, 2] : z.lots[0]; return getModel(a, { fw: lot[0], fd: lot[1], level: lv, base: 1, ...(a == 'rh' && lv > 3 ? { v: lv == 5 ? 4 : 3 } : { seed: .3 }) }) } const c = CAT[a]; return c && getModel(a, { fw: c.w, fd: c.d }) };
const thumbTrees = key => { const a = key.split(':'), rd = RK[a[0]] || a[0] == 'road' && a[1], m = rd ? memo['road' + rd] : thumbModel(key); return m?.trees ? mergeTrees(m.trees.map(([x, y, z, h, t, q]) => { const n = t == 'b' ? 'bush' : t == 1 ? 'tree0' : t == 2 ? 'palm' : t == 3 ? 'tree3' : q < .6 ? 'tree2' : 'tree4', s = getTree(n).h; return [x, y, z, t == 'b' ? h * .78 : h / s, q * 6.28, n] })) : null };
const thumbCars = key => { const m = thumbModel(key); if (!m?.cars) return null; const k = new Kit(false, .5); for (const [x, y, z, ry, id, c, s] of m.cars) k.at(x, y, z, ry, () => bakeVeh(k, id, c), s); return k.geo(T, Math.ceil(m.h)) };
function thumbMesh(key) { let [a, b] = key.split(':'); if (RK[a]) { b = RK[a]; a = 'road' } if (a == 'road') { const id = 'road' + b; memo[id] ||= (([k]) => ({ geo: k.geo(T), trees: k.trees }))(build(id, ROADM[id])); return [memo[id].geo, materials.prop] } if (a == 'v') return VEH[b] && [getVehicle(b).geo, materials.prop]; if (a == 't') return [primeTree(b), materials.tree]; /* 't:tree11'：開得最好的樣子 */ if (a == 'p' && treeKey(b)) return [getTree(b).geo, materials.tree]; if (a == 'p') { const p = getProp(b); return p && [p.geo, materials.prop] } const m = thumbModel(key); return m && [m.geo, materials.building] }
function thumbSet() {
  if (!TS) { const S = new T.Scene, d = new T.DirectionalLight('#fff3dc', 3.4), h = new T.HemisphereLight('#d6e8f8', '#a79c86', 1.7); d.position.set(-.55, .95, .8); S.add(d, h); const q = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { t: { value: null } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D t; void main(){ vec4 c=texture2D(t,v); vec3 a=c.a>0.?c.rgb/c.a:vec3(0.); a=a/(1.+max(0.,max(a.r,max(a.g,a.b))-.8)*.35); a=clamp(a,0.,1.); a=mix(a*12.92,1.055*pow(a,vec3(1./2.4))-.055,step(.0031308,a)); float l=dot(a,vec3(.3,.59,.11)); a=clamp(mix(vec3(l),a,1.12),0.,1.); gl_FragColor=vec4(a,c.a); }' })); q.frustumCulled = false; TS = { S, m: new T.Mesh, C: new T.OrthographicCamera, q, qs: new T.Scene().add(q), qc: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1) }; TS.S.add(TS.m); TS.m.frustumCulled = false } return TS }
// 工具列小圖用的程式：回傳一串「編一支」的工作
export const thumbKinds = (one, hdr) => { const { S, C, q, qs, qc } = thumbSet(), g = new T.BufferGeometry; return [...['building', 'prop', 'tree'].map(k => () => { around.before?.(); try { one({ isMesh: true, geometry: g, material: materials[k] }, S, hdr, C) } finally { around.after?.() } }), () => one(q, qs, hdr, qc)] };
export function getThumb(key, size = 128) {
  if (!T) return null; newest = ''; const M = thumbMesh(key), once = (size == 208 || size == 256) && newest; if (!M) return null; /* once：書裡的大圖，為了畫圖才做的模型畫完就丟；工具列的留著，等一下就要蓋 */ const Z = Math.min(1024, size * 2);
  thumbSet();
  const r = R3, { S, m, C, q, qs, qc } = TS; m.geometry = M[0]; m.material = M[1]; const TL = GROW[key.split(':')[0]] || CAT[key] || RK[key] || key.startsWith('road') ? thumbTrees(key) : null; if (TL) { TS.t ||= new T.Mesh(TL, materials.tree); TS.t.geometry = TL; TS.t.frustumCulled = false; S.add(TS.t) } const CL = GROW[key.split(':')[0]] || CAT[key] ? thumbCars(key) : null; if (CL) { TS.c ||= new T.Mesh(CL, materials.building); TS.c.geometry = CL; TS.c.frustumCulled = false; S.add(TS.c) } const b = M[0].boundingBox, c = b.getCenter(new T.Vector3), yaw = key.startsWith('v:') ? .75 : .52, pit = key.startsWith('road') || RK[key] ? .75 : .5; C.up.set(0, 1, 0); C.position.set(c.x + Math.sin(yaw) * Math.cos(pit) * 500, c.y + Math.sin(pit) * 500, c.z + Math.cos(yaw) * Math.cos(pit) * 500); C.near = 1; C.far = 1200; C.lookAt(c); C.updateMatrixWorld(); const I = C.matrixWorldInverse.copy(C.matrixWorld).invert(), v = new T.Vector3; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const P = M[0].attributes.position, O = key.startsWith('t:') && M[0].attributes.aOff; for (let i = 0; i < P.count; i += P.count > 4000 && !O ? 3 : 1) { v.fromBufferAttribute(P, i).applyMatrix4(I); if (O) { v.x += O.getX(i) * .9; v.y += O.getY(i) * .9 } x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y) } const s = Math.max(x1 - x0, y1 - y0) / 2 * 1.04, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; C.left = cx - s; C.right = cx + s; C.top = cy + s; C.bottom = cy - s; C.updateProjectionMatrix();
  // 保存渲染器狀態
  const o = { t: r.getRenderTarget(), cc: r.getClearColor(new T.Color), ca: r.getClearAlpha(), ac: r.autoClear, tm: r.toneMapping, sh: r.shadowMap.autoUpdate, sn: r.shadowMap.needsUpdate, ir: r.info.autoReset, u: ['uNight', 'uLayer', 'uTime', 'uGlow', 'uSnow'].map(k => U[k].value), q: U.uSea.value.clone(), a: U.uSkyTop.value.clone(), b: U.uSkyHor.value.clone() }; const A = new T.WebGLRenderTarget(Z, Z, { type: T.HalfFloatType, samples: 4 }), B = new T.WebGLRenderTarget(size, size, { depthBuffer: false }), buf = new Uint8Array(size * size * 4); r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; r.info.autoReset = false; r.toneMapping = T.NoToneMapping; r.autoClear = true; r.setClearColor(0, 0); U.uNight.value = U.uLayer.value = U.uSnow.value = 0; U.uSea.value.set(0, 1, 0, 0); /* 縮圖一律畫成沒下雪的夏天，圖鑑才會一致 */ U.uTime.value = 0; U.uGlow.value = 1; setSky(T, 0);
  around.before?.(); try { r.setRenderTarget(A); r.render(S, C); q.material.uniforms.t.value = A.texture; A.texture.minFilter = T.LinearFilter; r.setRenderTarget(B); r.render(qs, qc); r.readRenderTargetPixels(B, 0, 0, size, size, buf) } finally { around.after?.(); r.setRenderTarget(o.t); r.setClearColor(o.cc, o.ca); r.autoClear = o.ac; r.toneMapping = o.tm; r.shadowMap.autoUpdate = o.sh; r.shadowMap.needsUpdate = o.sn; r.info.autoReset = o.ir; ['uNight', 'uLayer', 'uTime', 'uGlow', 'uSnow'].forEach((k, i) => U[k].value = o.u[i]); U.uSea.value.copy(o.q); U.uSkyTop.value.copy(o.a); U.uSkyHor.value.copy(o.b); A.dispose(); B.dispose(); if (TL) { S.remove(TS.t); TL.dispose() } if (CL) { S.remove(TS.c); CL.dispose() } if (key.startsWith('t:')) M[0].dispose() }
  const e = document.createElement('canvas'); e.width = e.height = size; const x = e.getContext('2d'), im = x.createImageData(size, size); for (let y = 0; y < size; y++) im.data.set(buf.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4); x.putImageData(im, 0, 0); if (once) { memo[once].geo.dispose(); memo[once].lod.dispose(); delete memo[once]; info.ids-- } return e
}
export { Kit, META, GROW }; export const _node = (t, c = 12, f = 40) => { T = t; cap = c; full = f; for (const k in LIST) delete LIST[k] }; export { loadVehicles }; // 測試用
