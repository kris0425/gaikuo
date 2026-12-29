// 時光回放：從每棟房子的落成日，把一座城市從空地到現在重演一遍。只有資料，不碰畫面。
// 存檔只記得房子哪天蓋的，其他東西的日子用推的：路要先有才蓋得了房子，田跟著附近的農家，樹跟著旁邊的路。
// 重演用的是另一份假的城市（ghost），真正的城市一個數字都不會動。
import { own, N, MILESTONES, CAT, ix, inMap, fw, fd, FARM } from './data.js';
import { MG } from './sim-mega.js';
const NN = N * N, D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], same = a => a, put = (a, t) => t.set(a);
export const ENOUGH = { n: 12, day: 180 }; // 至少要有這麼多棟、過了這麼多天，才有得看
export const canReplay = s => s.buildings.size >= ENOUGH.n && s.day >= ENOUGH.day;

// variants(b, level)：這種房子在這一級有幾款（畫面那邊才知道）
export function chronicle(s, Sim, { variants = () => 1, beat = 1 / 120 } = {}) {
  const L = [...s.buildings.values()].sort((a, b) => a.born - b.born || a.id - b.id), D = Math.max(1, s.day), nB = L.length;
  // —— 時間軸：一半照日子、一半照棟數，冷清的那幾年快快過，熱鬧的時候看得清楚 ——
  const born = L.map(b => Math.min(D, b.born)), rank = d => { let a = 0, b = nB; while (a < b) { const m = a + b >> 1; born[m] <= d ? a = m + 1 : b = m } return a / nB }, A = .03, B = .93, tau = d => A + (B - A) * (.42 * Math.min(1, Math.max(0, d / D)) + .58 * rank(d));
  const dayAt = t => { let a = 0, b = D; if (t <= A) return 0; if (t >= B) return D; for (let k = 0; k < 22; k++) { const m = (a + b) / 2; tau(m) < t ? a = m : b = m } return b };
  const snap = t => Math.round(t / beat) * beat; // 路和樹一拍一拍改，畫面才來得及重做
  const g = new Sim({ map: s.mapKind, mapNo: s.mapNo, mapSeed: s.mapSeed, level: s.level, seed: s.seed, sandbox: true, name: s.name }), road0 = g.road.slice(), tree0 = g.trees.slice(); g.owned.set(s.owned); g.own = s.own; g.disasters = false; g._rn = { v: -1, lines: [] };
  // —— 每一格最早什麼時候有房子 ——
  const near = new Float32Array(NN).fill(9), at = new Float32Array(NN).fill(9); for (const b of L) { const t = tau(b.born); for (let z = b.z - 2; z < b.z + b.d + 2; z++) for (let x = b.x - 2; x < b.x + b.w + 2; x++) if (inMap(x, z)) { const i = ix(x, z); if (t < near[i]) near[i] = t; if (x >= b.x && z >= b.z && x < b.x + b.w && z < b.z + b.d) at[i] = t } }
  // 離得比較遠的格子：往外一圈一圈借
  const wide = near.slice(); { const q = []; for (let i = 0; i < NN; i++) if (wide[i] < 9) q.push(i); for (let h = 0; h < q.length; h++) { const i = q[h], x = i % N, z = i / N | 0; for (const [a, b] of D4) if (inMap(x + a, z + b)) { const j = ix(x + a, z + b); if (wide[j] === 9) { wide[j] = wide[i]; q.push(j) } } } if (!q.length) wide.fill(.5) }
  // —— 路：從對外道路往外長。裡面的路要用到，外面的就得先有 ——
  const rt = new Float32Array(NN).fill(9), par = new Int32Array(NN).fill(-2), Q = []; for (let i = 0; i < NN; i++) if (s.road[i]) { rt[i] = near[i]; if (road0[i]) { par[i] = -1; Q.push(i) } } for (let h = 0; h < Q.length; h++) { const i = Q[h], x = i % N, z = i / N | 0; for (const [a, b] of D4) if (inMap(x + a, z + b)) { const j = ix(x + a, z + b); if (s.road[j] && par[j] === -2) { par[j] = i; Q.push(j) } } }
  for (let h = Q.length; h--;) { const i = Q[h], p = par[i]; if (p >= 0 && rt[i] < 8 && rt[i] - .004 < rt[p]) rt[p] = rt[i] - .004 } for (const i of Q) { const p = par[i]; if (p === -1) rt[i] = 0; else if (rt[i] === 9) rt[i] = Math.min(.95, Math.max(rt[p], wide[i])) } for (let i = 0; i < NN; i++) if (s.road[i] && par[i] === -2) rt[i] = Math.min(rt[i], wide[i]); // 沒接上的
  const E = [], ev = (t, go, back, k = 0) => E.push({ t: Math.max(.004, t), k, go, back }), dirt = { road: 0, trees: 0, farm: 0, zone: 0 };
  // 一批格子一起改：t → [[格子, 陣列, 新的值]…]
  const lump = new Map, cell = (t, kind, i, arr, v) => { const k = kind + snap(t); let o = lump.get(k); if (!o) lump.set(k, o = { t: snap(t), kind, L: [] }); o.L.push([i, arr, v]) };
  const LEAD = .014; for (let i = 0; i < NN; i++) {
    const r = Math.max(0, rt[i] - LEAD), busy = s.road[i] || s.elev[i] || s.rl[i] || s.cellB[i] || s.farm[i] || s.pyl[i], tf = s.farm[i] ? wide[i] : 0; if (s.road[i] && !road0[i] || s.road[i] && road0[i] !== s.road[i]) cell(r, 'road', i, g.road, s.road[i]); else if (!s.road[i] && road0[i]) cell(.5, 'road', i, g.road, 0);
    const clear = s.road[i] ? r : s.cellB[i] ? at[i] - .004 : s.farm[i] ? 0 : Math.min(.95, wide[i]); if (s.farm[i]) { let q = 9; for (const b of L) if (b._c?.tend) { const d = Math.hypot(i % N - b.x - (b.w - 1) / 2, (i / N | 0) - b.z - (b.d - 1) / 2); if (d <= FARM.range + .5) q = Math.min(q, tau(b.born) + .006 + d * .0035) } const t = q < 9 ? q : tf; cell(t, 'farm', i, g.farm, s.farm[i]); if (tree0[i]) cell(t, 'trees', i, g.trees, 0) }
    else if (s.trees[i] !== tree0[i] || s.sp[i]) { const t = busy ? clear : Math.min(.96, clear + .02 + (i * .618 % 1) * .03); if (s.trees[i] !== tree0[i]) cell(t, 'trees', i, g.trees, s.trees[i]); if (s.sp[i]) cell(t, 'trees', i, g.sp, s.sp[i]) }
    if (s.rt[i] && s.road[i]) cell(Math.min(.96, r + .06), 'road', i, g.rt, s.rt[i]); if (s.zone[i]) cell(s.cellB[i] ? at[i] - .003 : Math.min(.97, wide[i] + .05), 'zone', i, g.zone, s.zone[i]) }
  for (const { t, kind, L: C } of lump.values()) { const old = C.map(([i, a]) => a[i]); ev(t, () => { for (const [i, a, v] of C) a[i] = v; dirt[kind] = 1 }, () => { C.forEach(([i, a], k) => { a[i] = old[k] }); dirt[kind] = 1 }, kind === 'zone' ? 1 : 0) }
  // —— 高架、軌道、自來水和電線：一整條一起出現 ——
  const mean = C => { const v = C.map(i => wide[i]).sort((a, b) => a - b); return v.length ? v[v.length * .6 | 0] : .5 }; if (s.nElev) { const seen = new Uint8Array(NN); for (let i = 0; i < NN; i++) if (s.elev[i] && !seen[i]) { const C = [i]; seen[i] = 1; for (let h = 0; h < C.length; h++) { const x = C[h] % N, z = C[h] / N | 0; for (const [a, b] of D4) if (inMap(x + a, z + b)) { const j = ix(x + a, z + b); if (s.elev[j] && !seen[j]) { seen[j] = 1; C.push(j) } } } const set = v => () => { for (const j of C) g.elev[j] = v ? s.elev[j] : 0; g._elevDone(); dirt.road = 1 }; ev(snap(mean(C)), set(1), set(0), 2) } }
  if (s.nRail) { const C = []; for (let i = 0; i < NN; i++) if (s.rl[i]) C.push(i); const j = s._railSave(a => a.slice()); ev(snap(mean(C)), () => { g._railLoad({ ...j, rl: j.rl }, put); g.rV++; dirt.road = 1 }, () => { for (const a of g.rails) a.fill(0); g.stops = []; g._railDone(); g._rn = { v: -1, lines: [] }; g.rV++; dirt.road = 1 }, 2) }
  { const j = s._lineSave(), C = []; for (let i = 0; i < NN; i++) if (s.pyl[i]) C.push(i); if (C.length || s.nPipe) ev(snap(C.length ? Math.min(...C.map(i => wide[i])) : .05), () => { g._lineLoad(j); g.lineV++ }, () => { g.pipe.fill(0); g.pyl.fill(0); g.spans = []; g._remask(); g.lineV++ }, 2) }
  // —— 房子：先是小小一棟，後來才長高 ——
  const models = [], first = {}, notes = [];
  for (const o of L) {
    const t = tau(o.born), b = { ...o, flags: 0, progress: 1, on: true }, grow = o.kind === 'grow', top = o.level, L1 = grow && top > 1 && t < .86 ? 1 : top, full = o.look, seat = l => { b.level = l; if (l === top) b.look = full; else { const n = variants(b, l); b.look = l * 100 + Math.min(n - 1, b.seed * n | 0); } };
    seat(L1); if (grow) models.push([b.type, { fw: fw(b), fd: fd(b), cut: b.cut, level: L1, v: b.look % 100 }]); const show = () => { seat(L1); g.buildings.set(b.id, b); for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) if (own(b, x, z)) g.cellB[ix(x, z)] = b.id; g._ld = true; g._access(b); g.emit('add', { b }) }, hide = () => { g.buildings.delete(b.id); for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) if (own(b, x, z)) g.cellB[ix(x, z)] = 0; g._ld = true; g.emit('remove', { b }) };
    ev(t, show, hide, 3); const span = Math.min(.42, (.965 - t) * .92), n = top - L1; for (let l = L1 + 1; l <= top; l++) { const q = t + span * ((l - L1) / n) * (.75 + .25 * o.seed); if (l < top) models.push([b.type, { fw: fw(b), fd: fd(b), cut: b.cut, level: l, v: Math.min(variants(b, l) - 1, b.seed * variants(b, l) | 0) }]); ev(q, () => { seat(l); g.emit('change', { b }) }, () => { seat(l - 1); g.emit('change', { b }) }, 4) }
    b._t0 = t; b._t1 = grow && n ? t + span : t; if (!grow && !first[o.type]) { first[o.type] = 1; notes.push([t, o.type, CAT[o.type]]) } }
  // —— 大建設的五項全城計畫 ——
  for (const k in s.life.mega || {}) { const m = s.life.mega[k]; if (!m || !(m.p > 0)) continue; const a = tau(m.a || 0), z = m.p >= 1 ? Math.min(.97, Math.max(a + .05, tau(m.d || D))) : .97, n = 8; for (let j = 1; j <= n; j++) { const p = m.p * j / n, q = m.p * (j - 1) / n; ev(a + (z - a) * j / n, () => { g.life.mega = { ...g.life.mega, [k]: { ...m, p } } }, () => { const { [k]: _, ...r } = g.life.mega || {}; g.life.mega = q ? { ...r, [k]: { ...m, p: q } } : r }, 5) } notes.push([z, k, { name: MG[k]?.name, mega: 1 }]) }
  E.sort((a, b) => a.t - b.t || a.k - b.k);
  const pops = L.filter(b => b.pop), all = L.reduce((n, b) => n + b.pop, 0) || 1, frac = (b, t) => { const t0 = tau(b.born); return t < t0 ? 0 : b.level < 2 ? Math.min(1, (t - t0) / .02) : Math.min(1, .3 + .7 * (t - t0) / Math.min(.42, (.965 - t0) * .92)) };
  const popAt = t => t >= .975 ? s.stats.pop : pops.reduce((n, b) => n + b.pop * frac(b, t), 0) / all * s.stats.pop | 0;
  // —— 鏡頭要看哪裡：已經蓋好的房子的重心和散開多遠 ——
  const track = Array.from({ length: 61 }, (_, k) => { const t = Math.max(k / 60, tau(born[Math.min(nB - 1, 3)])); let X = 0, Z = 0, S = 0; for (const b of L) { const q = tau(b.born); if (q > t) break; const w = b.w * b.d * (1 + 2.2 * Math.exp(-(t - q) * 14)); X += (b.x + b.w / 2) * w; Z += (b.z + b.d / 2) * w; S += w } X /= S; Z /= S; let r = 0, n = 0; const R = []; for (const b of L) { if (tau(b.born) > t) break; R.push(Math.hypot(b.x + b.w / 2 - X, b.z + b.d / 2 - Z)) } R.sort((a, b) => a - b); r = R[R.length * .88 | 0] || 4; return [X, Z, r] });
  for (let k = 1; k < 61; k++) for (let j = 0; j < 3; j++) track[k][j] = track[k - 1][j] + (track[k][j] - track[k - 1][j]) * .34; const spot = t => { const q = Math.max(0, Math.min(1, t)) * 60, k = Math.min(59, q | 0), f = q - k; return [0, 1, 2].map(j => track[k][j] + (track[k + 1][j] - track[k][j]) * f) };
  // —— 字幕：升格，和第一座特別的設施。兩句之間至少隔 0.045 ——
  const say = []; { const ms = []; let m = 0; for (let k = 0; k <= 400; k++) { const p = popAt(k / 400); while (m + 1 < MILESTONES.length && p >= MILESTONES[m + 1].pop) { m++; ms.push([k / 400, m]) } } for (const [t, i] of ms) say.push({ t, up: MILESTONES[i].name }); const rate = c => /^(power|water|garbage|util)$/.test(c.cat) ? 0 : c.mega ? 9 : c.grand ? 9 : c.unique ? 7 : /^(high|univ|hospital|stadium|zoo|amuse|temple|hub|metro|harbor)/.test(c.key) ? 5 : c.cat === 'edu' || c.cat === 'health' ? 4 : c.cat === 'park' || c.cat === 'farm' ? 3 : 1; for (const [t, k, c] of notes.sort((a, b) => rate(b[2]) - rate(a[2]))) if (c.name && rate(c) && say.length < 22 && t > .05 && t < .95 && say.every(q => Math.abs(q.t - t) > .045)) say.push({ t, key: k, name: c.name, mega: !!c.mega }); say.sort((a, b) => a.t - b.t) }
  let p = 0, now = 0;
  const api = { ghost: g, events: E.length, days: D, tau, dayAt, popAt, spot, say, models, get t() { return now },
    // 跳到時間軸的 t（0～1），往前往後都可以。回傳這次動了幾件事
    seek(t) {
      let n = 0; while (p < E.length && E[p].t <= t) { E[p++].go(); n++ } while (p && E[p - 1].t > t) { E[--p].back(); n++ } now = t; g.day = Math.round(dayAt(t)); if (!n) return 0; const d = dirt;
      if (d.road) { g._nd = g._cd = g._ln = true; g._net(); g._ld = true } if (g._ld) { g._lists(); g._ad = true } if (d.road) { for (let i = 0; i < NN; i++) if (g.road[i]) { g.flow[i] = s.flow[i] * Math.min(1, .25 + t); if (g.elev[i]) g.flow[i + NN] = s.flow[i + NN] } g.emit('road', { cells: [] }) } if (d.farm) { g._farmDone(); for (const i of g._fl) g.fa[i] = 40; g._farmCare(); g.emit('farm', {}) } if (d.trees || d.farm) { g._treeCount(); g.emit('trees', { cells: [] }) } if (d.zone) g.emit('zone', { cells: [] }); d.road = d.trees = d.farm = d.zone = 0; return n } };
  api.seek(0); return api }

// 檢查用：演完之後，假的城市看起來要和真的一樣
export function differ(s, g) { const out = [], eq = (k, a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; if (n) out.push(k + ' ' + n) }; for (const k of ['road', 'trees', 'sp', 'rt', 'zone', 'cellB', 'farm', 'elev', 'rl', 'pyl', 'pipe']) eq(k, s[k], g[k]); if (s.buildings.size !== g.buildings.size) out.push('棟數'); for (const b of s.buildings.values()) { const q = g.buildings.get(b.id); if (!q || q.level !== b.level || q.look !== b.look || q.rot !== b.rot || q.type !== b.type) { out.push('房子 ' + b.id); break } } for (const k in s.life.mega || {}) if (s.life.mega[k]?.p > 0 && g.life.mega?.[k]?.p !== s.life.mega[k].p) out.push('大建設 ' + k); if (s.stops.length !== g.stops.length) out.push('車站'); return out }
