// 模型對外接口：initModels / getModel / getVehicle / getProp / getScaffold / getThumb / setNight / setTime / materials
import { ZKEY, CAT, CELL } from './data.js';
import { Kit, META, inset } from './models-kit.js';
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
import { WORLD } from './models-world.js';
import { AIRS, AIRP } from './models-air.js';
import { LOTS, lotKinds, drawLot, outline } from './models-lot.js';
import { BOATP } from './models-boats.js';
import { DECOP } from './models-deco.js';
import { RAILP, RAILT, RLOD } from './models-rail.js';
import { FARMB, FARMBN, FARMP } from './models-farm.js';
import { FERRYB, FERRYP, FERRYL } from './models-ferry.js';
import { HILLB, HILLP, HILLL } from './models-hills.js';
import { HILLB2, HILLP2, HILLL2 } from './models-hills2.js';
import { VEH, PROP, ROADM } from './models-props.js';
import { rider } from './models-moto.js';
import { loadVehicles, vehInfo, vehGeo } from './models-veh.js';
import { initTrees, getTree, mergeTrees, treeKey, primeTree } from './models-tree.js';
export { materials };
const GROW = { rl, rh, cl, ch, in: inn, of }, CAP = { low: 5, mid: 8, high: 12 }, FULL = { low: 9, mid: 14, high: 22 }, NV = { rl: () => 5, cl: l => 5, rh: (l, L) => l == '1x2' ? 5 : 8, ch: (l, L) => [0, 5, 6, 12][L], of: (l, L) => [0, 5, 7, 10][L], in: () => 3 }; let cap = CAP.mid, full = FULL.mid;
// 每種分區、每種基地、每一級各有幾款
Object.assign(PROP, RIDEP, MEGAP, GRANDP, CENTP, GRAND2P, CENT2P, GRAND3P, AIRP, BOATP, DECOP, RAILP, FARMP, FERRYP, HILLP, HILLP2); Object.assign(ROADM, RAILT); Object.assign(RLOD, FERRYL, HILLL, HILLL2, CENTL, GRAND2L, CENT2L, GRAND3L); const SV = { bus: BUSN, ...CIVICN, ...BIGN, ...FUNN, ...MARKN, ...FARMBN }, CV = { ...svc, ...CIVIC, ...BIG, ...FUN, ...MARK, ...MARK2, ...GRANDS, ...CENTS, ...GRAND2, ...CENTS2, ...GRAND3, ...WORLD, ...AIRS, ...FARMB, ...FERRYB, ...HILLB, ...HILLB2 }; // 公共設施：有好幾款外型的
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
const memo = {}, bytes = {};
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
const make = (key, f) => { const [k, l] = build(key, f), h = Math.ceil(k.H); const m = { id: key, geo: k.geo(T, h), lod: l.geo(T, h), h: k.H, tris: k.tris, lodTris: l.tris }; if (k.smoke) m.smoke = k.smoke; if (k.glow) m.glow = k.glow; if (k.ppl) m.ppl = k.ppl; if (k.trees) m.trees = k.trees; return m };
export function getModel(key, o) { const [id, f] = plan(key, o); if (memo[id]) return memo[id]; info.ids++; newest = id; jobs.delete(id); return memo[id] = make(id, f) }
// —— 開城市時請背景幫手一起做模型。沒有幫手也沒關係：主程式自己會做，只是慢一點 ——
// 還沒人做的工作放在 jobs；幫手一次拿幾件，主程式閒著也拿。做好的直接放進 memo
const jobs = new Map, busy = new Map; let crew = [], bell = null; const ring = () => { bell?.(); bell = null }, size = q => { cap = CAP[q] || CAP.mid; full = FULL[q] || FULL.mid };
export const modelKey = (key, o) => plan(key, o)[0], modelState = id => memo[id] ? 'ok' : busy.has(id) ? 'busy' : jobs.has(id) ? 'todo' : '';
export const forge = (t, q, [key, o]) => { T = t; size(q); const [id, f] = plan(key, o); return make(id, f) }; // 幫手那邊用的
const thaw = g => { const a = new T.BufferGeometry, b = new T.Vector3, v = q => new T.Vector3(q.x, q.y, q.z); for (const k in g.attributes) { const q = g.attributes[k]; a.setAttribute(k, new T.BufferAttribute(q.array, q.itemSize, q.normalized)) } a.setIndex(new T.BufferAttribute(g.index.array, 1)); a.boundingBox = new T.Box3(v(g.boundingBox.min), v(g.boundingBox.max)); a.boundingSphere = new T.Sphere(v(g.boundingSphere.center), g.boundingSphere.radius); return a };
const fire = w => { w.on = 0; w.h.terminate(); for (const [id, x] of busy) if (x[1] === w) { busy.delete(id); jobs.set(id, x[0]) } crew = crew.filter(q => q !== w); ring() };
const deal = w => { if (!w.on) return; const L = []; for (const [id, s] of [...jobs].slice(-5)) { jobs.delete(id); busy.set(id, [s, w]); L.push([id, s]) } if (L.length) w.h.postMessage({ q: w.q, list: L }); else fire(w) };
export function ask(list, q) {
  const cores = navigator.hardwareConcurrency || 2, n = matchMedia('(pointer:coarse)').matches ? Math.min(2, cores - 1) : Math.min(3, cores - 1); size(q); for (const s of list) { const id = plan(...s)[0]; if (!memo[id] && !busy.has(id)) jobs.set(id, s) } if (jobs.size < 24 || typeof Worker == 'undefined') { if (!crew.length) jobs.clear(); return }
  while (crew.length < n) { let h; try { h = new Worker(new URL('./models-hand.js', import.meta.url), { type: 'module' }) } catch (e) { break } const w = { h, q, on: 1 }; crew.push(w); h.onerror = h.onmessageerror = () => fire(w); h.onmessage = e => { if (e.data != 'ready') for (const [id, m] of e.data) { busy.delete(id); if (m && T && !memo[id]) { m.geo = thaw(m.geo); m.lod = thaw(m.lod); memo[id] = m; info.ids++; info.hand = (info.hand || 0) + 1 } } deal(w); ring() } } }
export const nextModel = () => new Promise(r => { bell = r; setTimeout(r, 400) }); // 等幫手交下一批
// 車燈在哪裡：直接從模型上發光的面量出來（中心、半寬、半高）。f 車頭白燈、r 車尾紅燈，左右各一，機車在正中間只有一個；b 車頂警示燈（第四個數字 1＝藍）
function lampsOf(geo) {
  const P = geo.attributes.position, M = geo.attributes.aMat, C = geo.attributes.aCol, I = geo.index, B = geo.boundingBox, S = {}, q = [0, 0, 0];
  for (let t = 0; t < I.count; t += 3) { for (let k = 0; k < 3; k++) q[k] = I.getX(t + k); const fx = Math.round(M.getY(q[0])); if (fx != 9 && fx != 2 || q.some(i => Math.round(M.getY(i)) != fx)) continue; const [a, b, c] = q, r = C.getX(a), g = C.getY(a), l = C.getZ(a), e = fx == 2 ? 'b' : r > .75 && g > .75 && l > .6 ? 'f' : r > .6 && g < .5 && l < .5 ? 'r' : ''; if (!e) continue;
    const x = (P.getX(a) + P.getX(b) + P.getX(c)) / 3, y = (P.getY(a) + P.getY(b) + P.getY(c)) / 3, z = (P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3; if (e != 'b' && (y > 1.95 || (e == 'f' ? z < B.max.z - .75 : z > B.min.z + .75))) continue; /* 公車頭上的路線燈箱不算 */ const nz = ((P.getX(b) - P.getX(a)) * (P.getY(c) - P.getY(a)) - (P.getY(b) - P.getY(a)) * (P.getX(c) - P.getX(a))) / 2 * (e == 'r' ? -1 : 1); if (nz < 1e-6) continue; // 只看朝前（朝後）的面
    const o = S[e + (Math.abs(x) < .25 ? 0 : Math.sign(x))] ||= { e, w: 0, x: 0, y: 0, s: 0, u: l > r, z: e == 'r' ? 99 : -99, a: 99, b: -99, c: 99, d: -99 }; o.w += nz; o.x += x * nz; o.y += y * nz; o.s += z * nz; for (const i of q) { o.a = Math.min(o.a, P.getX(i)); o.b = Math.max(o.b, P.getX(i)); o.c = Math.min(o.c, P.getY(i)); o.d = Math.max(o.d, P.getY(i)); o.z = e == 'r' ? Math.min(o.z, P.getZ(i)) : Math.max(o.z, P.getZ(i)) } }
  const L = { f: [], r: [], b: [] }; for (const o of Object.values(S)) L[o.e].push(o.e == 'b' ? [o.x / o.w, o.y / o.w, o.z - .17, +o.u] : [o.x / o.w, o.y / o.w, (o.z + o.s / o.w) / 2 + (o.e == 'f' ? .04 : -.04), (o.b - o.a) / 2, (o.d - o.c) / 2]); if (L.r.length > 2) L.r = L.r.filter(l => Math.abs(l[0]) > .25); return L } // 第三煞車燈自己會亮，不另外加光暈
// 把量到的車燈放進世界：m 是車子的矩陣（從 o 開始），光暈的大小跟著燈走。br 尾燈多亮
export function glowLamps(D, m, o, L, br, front = true) {
  const put = (p, s, mn, r, g, b) => D.add(m[o] * p[0] + m[o + 4] * p[1] + m[o + 8] * p[2] + m[o + 12], m[o + 1] * p[0] + m[o + 5] * p[1] + m[o + 9] * p[2] + m[o + 13], m[o + 2] * p[0] + m[o + 6] * p[1] + m[o + 10] * p[2] + m[o + 14], s, mn, 0, 0, r, g, b);
  if (front) for (const p of L.f) put(p, .4 + p[3] * 1.5, 1.1, 1.5, 1.4, 1.15); for (const p of L.r) put(p, .26 + Math.max(p[3], p[4]) * 1.5, .9, br, br * .04, br * .02) }
export function getVehicle(kind) {
  const id = 'v:' + kind, [m, who, sea] = VEH[kind] || VEH.car; if (memo[id]) return memo[id]; const q = vehInfo(m), R = who == null ? [] : build(id, k => rider(k, who, sea), 260), man = R.map(k => k.geo(T)), [geo, mid, lod] = [0, 1, 2].map(l => vehGeo(T, m, l, man[l >> 1])), b = geo.boundingBox; man.forEach(g => g.dispose());
  return memo[id] = { geo, mid, lod, lamps: lampsOf(geo), len: b.max.z - b.min.z, h: b.max.y, w: q.hw, tris: geo.index.count / 3, midTris: mid.index.count / 3, lodTris: lod.index.count / 3, wr: q.wh[0][2] } }
export function getProp(name) { const id = 'p:' + name; if (memo[id]) return memo[id]; if (!PROP[name]) return null; const [k, l] = build(id, PROP[name], /^pylon/.test(name) ? 420 : RLOD[name] || 110); return memo[id] = { geo: k.geo(T), lod: l.geo(T), h: k.H, tris: k.tris } }
export const around = { before: null, after: null }; // 畫縮圖前後要做的事（電腦版光照用）
export function setNight(n) { U.uNight.value = n; setSky(T, n) }
export function setTime(s) { U.uTime.value = s % 3600 }
export function setHour(h) { const w = (a, b, v) => Math.max(0, Math.min(1, (v - a) / (b - a))); U.uLit.value = h < 6 ? .12 + .1 * w(4, 6, h) : h < 12 ? .3 : h < 22 ? .3 + .38 * w(17, 20, h) : .68 - .5 * w(22, 25, h); U.uShop.value = h < 5 ? .25 : h > 22 ? 1 - .75 * w(22, 24, h) : 1 }
// 施工鷹架：鋼管＋綠色防塵網（網在材質上半透明）
let netTex, netMat; export function getScaffold(fw, fd, h, cut) {
  h = Math.max(6, Math.ceil(h / 4) * 4); const id = `s:${fw}_${fd}_${h}_${cut || 0}`; if (memo[id]) return memo[id];
  if (!netMat) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = 'rgba(52,140,92,.80)'; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 128; i += 4) { x.fillStyle = 'rgba(20,80,50,.22)'; x.fillRect(i, 0, 1.4, 128); x.fillRect(0, i, 128, 1.4) } for (let i = 0; i < 5; i++) { x.fillStyle = `rgba(160,220,180,${.08 + i % 2 * .07})`; x.fillRect(i * 27, 0, 11, 128) } x.fillStyle = '#e4e9ea'; for (const q of [0, 64]) { x.fillRect(q, 0, 5, 128); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(q + 5, 0, 2, 128); x.fillStyle = '#e4e9ea' } x.fillStyle = '#c79f3a'; x.fillRect(0, 118, 128, 8); x.fillStyle = '#dfe5e6'; x.fillRect(0, 60, 128, 4); x.strokeStyle = '#d5dbdc'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 118); x.lineTo(64, 0); x.moveTo(64, 118); x.lineTo(128, 0); x.stroke(); netTex = new T.CanvasTexture(c); netTex.colorSpace = T.SRGBColorSpace; netTex.wrapS = netTex.wrapT = T.RepeatWrapping; netTex.anisotropy = 4; netMat = new T.MeshLambertMaterial({ map: netTex, transparent: true, side: T.DoubleSide, depthWrite: true, alphaTest: .05 }); netMat.name = 'scaffold' }
  const X = fw * 8 - .5, Z = fd * 8 - .5, p = [], n = [], u = [], ix = []; const q = (x0, z0, x1, z1, nx, nz) => { const i = p.length / 3, l = Math.hypot(x1 - x0, z1 - z0) / 4; p.push(x0, .1, z0, x1, .1, z1, x1, h, z1, x0, h, z0); for (let j = 0; j < 4; j++) n.push(nx, 0, nz); const L = Math.round(l), V = Math.round(h / 4); u.push(0, 0, L, 0, L, V, 0, V); ix.push(i, i + 1, i + 2, i, i + 2, i + 3) }; if (cut) { const P = inset(outline(fw, fd, cut), .5); P.forEach((a, i) => { const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); q(a[0], a[1], b[0], b[1], -(b[1] - a[1]) / l, (b[0] - a[0]) / l) }) } else { q(-X, Z, X, Z, 0, 1); q(X, -Z, -X, -Z, 0, -1); q(X, Z, X, -Z, 1, 0); q(-X, -Z, -X, Z, -1, 0) }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeBoundingSphere(); return memo[id] = { geo: g, mat: netMat, h }
}
// 縮圖：鍵＝目錄鍵、'rl' 或 'rl:3'、'road:1'／'street'…、'v:car'、'p:lamp'。'rl:日式宿舍'。回傳 canvas，透明底；ui-kit 會記住畫好的圖
let TS; const RK = { street: 1, avenue: 2, highway: 3, elev: 4 };
const thumbModel = key => { const [a, b] = key.split(':'); if (GROW[a] && b && !+b) { const k = kindOf(a, b); return k && getModel(a, k) } if (GROW[a]) { const z = ZKEY[a], lv = +b || 1, lot = a == 'rl' || a == 'cl' ? (a == 'rl' && lv == 1 ? [2, 2] : [1, 1]) : a == 'in' ? [2, 2] : lv > 2 && a == 'rh' ? [2, 2] : z.lots[0]; return getModel(a, { fw: lot[0], fd: lot[1], level: lv, base: 1, ...(a == 'rh' && lv > 3 ? { v: lv == 5 ? 4 : 3 } : { seed: .3 }) }) } const c = CAT[a]; return c && getModel(a, { fw: c.w, fd: c.d }) };
const thumbTrees = key => { const a = key.split(':'), rd = RK[a[0]] || a[0] == 'road' && a[1], m = rd ? memo['road' + rd] : thumbModel(key); return m?.trees ? mergeTrees(m.trees.map(([x, y, z, h, t, q]) => { const n = t == 'b' ? 'bush' : t == 1 ? 'tree0' : t == 2 ? 'palm' : t == 3 ? 'tree3' : q < .6 ? 'tree2' : 'tree4', s = getTree(n).h; return [x, y, z, t == 'b' ? h * .78 : h / s, q * 6.28, n] })) : null };
function thumbMesh(key) { let [a, b] = key.split(':'); if (RK[a]) { b = RK[a]; a = 'road' } if (a == 'road') { const id = 'road' + b; memo[id] ||= (([k]) => ({ geo: k.geo(T), trees: k.trees }))(build(id, ROADM[id])); return [memo[id].geo, materials.prop] } if (a == 'v') return VEH[b] && [getVehicle(b).geo, materials.prop]; if (a == 't') return [primeTree(b), materials.tree]; /* 't:tree11'：開得最好的樣子 */ if (a == 'p' && treeKey(b)) return [getTree(b).geo, materials.tree]; if (a == 'p') { const p = getProp(b); return p && [p.geo, materials.prop] } const m = thumbModel(key); return m && [m.geo, materials.building] }
function thumbSet() {
  if (!TS) { const S = new T.Scene, d = new T.DirectionalLight('#fff3dc', 3.4), h = new T.HemisphereLight('#d6e8f8', '#a79c86', 1.7); d.position.set(-.55, .95, .8); S.add(d, h); const q = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { t: { value: null } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D t; void main(){ vec4 c=texture2D(t,v); vec3 a=c.a>0.?c.rgb/c.a:vec3(0.); a=a/(1.+max(0.,max(a.r,max(a.g,a.b))-.8)*.35); a=clamp(a,0.,1.); a=mix(a*12.92,1.055*pow(a,vec3(1./2.4))-.055,step(.0031308,a)); float l=dot(a,vec3(.3,.59,.11)); a=clamp(mix(vec3(l),a,1.12),0.,1.); gl_FragColor=vec4(a,c.a); }' })); q.frustumCulled = false; TS = { S, m: new T.Mesh, C: new T.OrthographicCamera, q, qs: new T.Scene().add(q), qc: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1) }; TS.S.add(TS.m); TS.m.frustumCulled = false } return TS }
// 工具列小圖用的程式：回傳一串「編一支」的工作
export const thumbKinds = (one, hdr) => { const { S, C, q, qs, qc } = thumbSet(), g = new T.BufferGeometry; return [...['building', 'prop', 'tree'].map(k => () => { around.before?.(); try { one({ isMesh: true, geometry: g, material: materials[k] }, S, hdr, C) } finally { around.after?.() } }), () => one(q, qs, hdr, qc)] };
export function getThumb(key, size = 128) {
  if (!T) return null; newest = ''; const M = thumbMesh(key), once = (size == 208 || size == 256) && newest; if (!M) return null; /* once：書裡的大圖，為了畫圖才做的模型畫完就丟；工具列的留著，等一下就要蓋 */ const Z = Math.min(1024, size * 2);
  thumbSet();
  const r = R3, { S, m, C, q, qs, qc } = TS; m.geometry = M[0]; m.material = M[1]; const TL = GROW[key.split(':')[0]] || CAT[key] || RK[key] || key.startsWith('road') ? thumbTrees(key) : null; if (TL) { TS.t ||= new T.Mesh(TL, materials.tree); TS.t.geometry = TL; TS.t.frustumCulled = false; S.add(TS.t) } const b = M[0].boundingBox, c = b.getCenter(new T.Vector3), yaw = key.startsWith('v:') ? .75 : .52, pit = key.startsWith('road') || RK[key] ? .75 : .5; C.up.set(0, 1, 0); C.position.set(c.x + Math.sin(yaw) * Math.cos(pit) * 500, c.y + Math.sin(pit) * 500, c.z + Math.cos(yaw) * Math.cos(pit) * 500); C.near = 1; C.far = 1200; C.lookAt(c); C.updateMatrixWorld(); const I = C.matrixWorldInverse.copy(C.matrixWorld).invert(), v = new T.Vector3; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const P = M[0].attributes.position, O = key.startsWith('t:') && M[0].attributes.aOff; for (let i = 0; i < P.count; i += P.count > 4000 && !O ? 3 : 1) { v.fromBufferAttribute(P, i).applyMatrix4(I); if (O) { v.x += O.getX(i) * .9; v.y += O.getY(i) * .9 } x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y) } const s = Math.max(x1 - x0, y1 - y0) / 2 * 1.04, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; C.left = cx - s; C.right = cx + s; C.top = cy + s; C.bottom = cy - s; C.updateProjectionMatrix();
  // 保存渲染器狀態
  const o = { t: r.getRenderTarget(), cc: r.getClearColor(new T.Color), ca: r.getClearAlpha(), ac: r.autoClear, tm: r.toneMapping, sh: r.shadowMap.autoUpdate, sn: r.shadowMap.needsUpdate, ir: r.info.autoReset, u: ['uNight', 'uLayer', 'uTime', 'uGlow', 'uSnow'].map(k => U[k].value), q: U.uSea.value.clone(), a: U.uSkyTop.value.clone(), b: U.uSkyHor.value.clone() }; const A = new T.WebGLRenderTarget(Z, Z, { type: T.HalfFloatType, samples: 4 }), B = new T.WebGLRenderTarget(size, size, { depthBuffer: false }), buf = new Uint8Array(size * size * 4); r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; r.info.autoReset = false; r.toneMapping = T.NoToneMapping; r.autoClear = true; r.setClearColor(0, 0); U.uNight.value = U.uLayer.value = U.uSnow.value = 0; U.uSea.value.set(0, 1, 0, 0); /* 縮圖一律畫成沒下雪的夏天，圖鑑才會一致 */ U.uTime.value = 0; U.uGlow.value = 1; setSky(T, 0);
  around.before?.(); try { r.setRenderTarget(A); r.render(S, C); q.material.uniforms.t.value = A.texture; A.texture.minFilter = T.LinearFilter; r.setRenderTarget(B); r.render(qs, qc); r.readRenderTargetPixels(B, 0, 0, size, size, buf) } finally { around.after?.(); r.setRenderTarget(o.t); r.setClearColor(o.cc, o.ca); r.autoClear = o.ac; r.toneMapping = o.tm; r.shadowMap.autoUpdate = o.sh; r.shadowMap.needsUpdate = o.sn; r.info.autoReset = o.ir; ['uNight', 'uLayer', 'uTime', 'uGlow', 'uSnow'].forEach((k, i) => U[k].value = o.u[i]); U.uSea.value.copy(o.q); U.uSkyTop.value.copy(o.a); U.uSkyHor.value.copy(o.b); A.dispose(); B.dispose(); if (TL) { S.remove(TS.t); TL.dispose() } if (key.startsWith('t:')) M[0].dispose() }
  const e = document.createElement('canvas'); e.width = e.height = size; const x = e.getContext('2d'), im = x.createImageData(size, size); for (let y = 0; y < size; y++) im.data.set(buf.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4); x.putImageData(im, 0, 0); if (once) { memo[once].geo.dispose(); memo[once].lod.dispose(); delete memo[once]; info.ids-- } return e
}
export { Kit, META, GROW }; export const _node = (t, c = 12, f = 40) => { T = t; cap = c; full = f; for (const k in LIST) delete LIST[k] }; export { loadVehicles }; // 測試用
