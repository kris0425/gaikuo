// 高架道路：地面路網上面的另一層（sim.elev）。兩頭各三格匝道，之後都是全高：可以跨過道路、路口和水面，也能沿著大道蓋在它正上方。
// 路網節點用「格子編號＋N×N」代表高架上的那一格；匝道口（foot）接到旁邊那一格的地面道路。
import { N, T, ROADS, MILESTONES, ix, inMap } from './data.js';
const NN = N * N, D4 = [[0, 1], [1, 0], [0, -1], [-1, 0]], WATER = T.WATER, SEA = 1.5, MIN = 7, fmt = v => Math.round(v).toLocaleString('en-US');
export const nb = (i, k) => { const x = i % N; return k === 0 ? (i + N < NN ? i + N : -1) : k === 1 ? (x < N - 1 ? i + 1 : -1) : k === 2 ? (i >= N ? i - N : -1) : x ? i - 1 : -1 }; // 往 +z、+x、-z、-x 的鄰格
export function mixElev(S) {
  Object.assign(S.prototype, {
    _initElev() { this.elev = new Uint8Array(NN); this.elv = new Uint8Array(NN); this.foot = new Int8Array(NN).fill(-1); this.nElev = 0; this.eV = 0; this._e1 = new Uint8Array(NN); this._e2 = new Uint8Array(NN); this._e3 = new Int8Array(NN); this._eq = new Int32Array(NN) },
    // 高度級 lv：匝道口 1、再來 2、3，其餘 4（全高）；ft：匝道口朝哪一邊下到地面
    _elevs(E = this.elev, lv = this.elv, ft = this.foot) {
      const q = this._eq, { road, terrain } = this; let a = 0, b = 0;
      for (let i = 0; i < NN; i++) {
        ft[i] = -1; if (!E[i]) { lv[i] = 0; continue } lv[i] = 4; let g = 0, m = 0; for (let k = 0; k < 4; k++) { const j = nb(i, k); if (j >= 0 && E[j]) { g++; m = k } } if (g > 1) continue;
        lv[i] = 1; q[b++] = i; if (!g) continue; const h = (m + 2) & 3; ft[i] = h; if (!road[i]) for (const k of [h, (m + 1) & 3, (m + 3) & 3]) { const j = nb(i, k); if (j >= 0 && road[j] && !terrain[j] && !E[j]) { ft[i] = k; break } } }
      while (a < b) { const i = q[a++], v = lv[i] + 1; if (v > 3) continue; for (let k = 0; k < 4; k++) { const j = nb(i, k); if (j >= 0 && E[j] && lv[j] > v) { lv[j] = v; q[b++] = j } } } },
    footOf(i, ft = this.foot) { const j = ft[i] < 0 ? -1 : nb(i, ft[i]); return j >= 0 && this.road[j] && !this.terrain[j] ? j : -1 }, // 匝道口接到哪一格地面道路
    _elevDone() { let n = 0; for (let i = 0; i < NN; i++) if (this.elev[i]) n++; this.nElev = n; this.eV++; this._elevs(); this._nd = this._cd = this._ln = true },
    // 地面這一格能不能在正上方放往 k 方向的匝道：要夠寬、直的、兩邊沒有接別條路
    _under(i, k) { if (this.road[i] < 2 || this.terrain[i]) return false; for (let q = 0; q < 4; q++) { const j = nb(i, q), r = j >= 0 && this.road[j]; if ((q & 1) === (k & 1) ? !r : r) return false } return true },
    // 新的、或高度被改到的格子裡，哪幾格不合規則：[格子, 原因]
    _elevBad(E, lv) {
      const o = []; for (let i = 0; i < NN; i++) {
        if (!E[i] || lv[i] > 3 || this.elev[i] && lv[i] === this.elv[i]) continue; let g = 0, a = 0, bend = false; for (let k = 0; k < 4; k++) { const j = nb(i, k); if (j < 0 || !E[j]) continue; if (g++ && (k & 1) !== (a & 1)) bend = true; a = k }
        if (g > 2) o.push([i, '匝道上不能分岔']); else if (this.terrain[i] === WATER) o.push([i, '匝道要落在陸地上，再拉長一點']); else if (this.road[i]) { if (this.road[i] < 2) o.push([i, '巷道太窄，匝道要落在空地或大道上']); else if (bend || !this._under(i, a)) o.push([i, '匝道下面不能有路口或轉彎，要三格直路']) } } return o },
    // 從 s 出發相連的那一整條：有沒有全高的格子、有沒有下到地面的匝道口、幾個接到了路
    _elevRun(s, E, lv, ft) { const seen = this._seen = this._seen || new Uint8Array(NN), q = [s]; seen.fill(0); seen[s] = 1; let top = 0, end = 0, on = 0; for (let h = 0; h < q.length; h++) { const i = q[h]; if (lv[i] === 4) top++; if (ft[i] >= 0) { end++; if (this.footOf(i, ft) >= 0) on++ } for (let k = 0; k < 4; k++) { const j = nb(i, k); if (j >= 0 && E[j] && !seen[j]) { seen[j] = 1; q.push(j) } } } return { q, top, end, on } },
    previewElev(x0, z0, x1, z1, over) {
      const R = ROADS[4], P = [], cells = [], old = over ? [] : null, { road, terrain, elev } = this; let cost = 0, reason = '', bad = 0, warn = ''; const say = s => { bad++; if (!reason) reason = s }, add = (x, z) => { if (inMap(x, z)) P.push(ix(x, z)) };
      let x = x0, z = z0; add(x, z); const gx = () => { while (x !== x1) { x += Math.sign(x1 - x); add(x, z) } }, gz = () => { while (z !== z1) { z += Math.sign(z1 - z); add(x, z) } }; if (Math.abs(x1 - x0) >= Math.abs(z1 - z0)) { gx(); gz() } else { gz(); gx() }
      // 頭尾落在路上：往內縮，縮到匝道放得下（路旁的空地，或大道上連續三格直路）
      const way = n => Math.abs(P[n] - P[n ? n - 1 : 1]) === N ? 0 : 1, no = (n, d) => { const i = P[n]; if (elev[i] || !road[i]) return false; for (let k = 0; k < 3; k++) { const j = P[n + d * k]; if (j === undefined || !elev[j] && !this._under(j, way(n + d * k))) return true } return false };
      let a = 0, b = P.length - 1; while (a < b && no(a, 1)) a++; while (b > a && no(b, -1)) b--; const Q = P.slice(a, b + 1), E = this._e1, lv = this._e2, ft = this._e3, ok = new Map; E.set(elev); let fresh = -1;
      for (const i of Q) { if (elev[i]) { ok.set(i, true); continue } fresh = i; let g = true; const no1 = s => { g = false; say(s) }; if (terrain[i] === T.HILL) no1('高架道路不能穿過山'); else if (!this.isOwned(i % N, i / N | 0)) no1('這塊地還沒買'); else if (terrain[i] === WATER && road[i]) no1('橋的上面不能再疊高架道路'); else if (this.cellB[i] && !this._cover1(i, old, say)) g = false; else if (this.pyl[i]) no1('有電塔擋住'); else cost += R.cost * (terrain[i] === WATER ? SEA : 1); ok.set(i, g); if (g) E[i] = 1 }
      this._elevs(E, lv, ft); const wrong = (i, s) => { if (ok.has(i)) ok.set(i, false); say(s) };
      if (P.length < 2) say(`按住拖曳，至少 ${MIN} 格`); else if (Q.length < 2 && P.length > 3) say('巷道太窄，匝道要落在空地或大道上'); else if (fresh < 0) say('這裡已經有高架道路了'); else if (!bad) {
        const r = this._elevRun(fresh, E, lv, ft); if (!r.top) { for (const i of Q) ok.set(i, false); say(r.end ? `太短了，至少要 ${MIN} 格` : '至少要有一頭下到地面') } else { for (let i = 0; i < NN && !bad; i++) if (this.elv[i] === 4 && lv[i] < 4) wrong(i, '岔出去的那一段至少要三格'); for (const [i, s] of this._elevBad(E, lv)) wrong(i, s) }
        if (!bad && r.on < r.end) warn = r.on ? '有一頭還沒接到道路' : '兩頭都還沒接到道路' }
      if (!this.unlocked(R.key)) { bad++; reason = `${MILESTONES[R.unlock].name}（${fmt(MILESTONES[R.unlock].pop)} 人）解鎖` }
      for (const i of Q) cells.push({ x: i % N, z: i / N | 0, ok: ok.get(i), bridge: terrain[i] === WATER, lv: lv[i] || 1, ...(this.cellB[i] && ok.get(i) ? { over: 1 } : 0) });
      const q = this._raze(old, cells); if (q) cost += q.cost - q.refund; if (!bad && !this.sandbox && cost > 0 && this.stats.money - cost < 0) { bad++; reason = '錢不夠' } return { ok: !bad && cells.length > 0, cost, reason, cells, over: q, warn, elev: 1 } },
    buildElev(x0, z0, x1, z1, over) {
      const p = this.previewElev(x0, z0, x1, z1, over); if (!p.ok) return p; const ch = [], tr = [], zo = [], gone = this._clear(p.over); for (const c of p.cells) { const i = ix(c.x, c.z); if (this.elev[i]) continue; ch.push([i, this.zone[i], this.trees[i]]); this.elev[i] = 1; if (this.zone[i]) { this.zone[i] = 0; zo.push(i) } if (this.trees[i]) { this.trees[i] = 0; tr.push(i) } }
      this._pay(p.cost); this._push({ t: 'elev', label: ROADS[4].name, cost: p.cost, ch, day: this.day, gone }); if (tr.length) this._ad = true; this._elevDone(); this._net(); this.emit('road', { cells: this._cells(ch.map(c => c[0])) }); if (tr.length) this.emit('trees', { cells: this._cells(tr) }); if (zo.length) this.emit('zone', { cells: this._cells(zo) }); return p },
    // 拆掉 list 之後，太低而壓到路的、太短沒有用的也一起拆，剩下的都合規則。回傳要拆的全部格子
    _elevCut(list) {
      if (!list.length) return list; const E = this._e1, lv = this._e2, ft = this._e3, out = new Set(list); E.set(this.elev); for (const i of list) E[i] = 0;
      for (let t = 0; t < 400; t++) { this._elevs(E, lv, ft); const bad = this._elevBad(E, lv).map(q => q[0]), done = new Set; for (let s = 0; s < NN; s++) if (E[s] && lv[s] < 4 && !done.has(s)) { const r = this._elevRun(s, E, lv, ft); for (const i of r.q) done.add(i); if (!r.top) bad.push(...r.q) } if (!bad.length) break; for (const i of bad) { E[i] = 0; out.add(i) } } return [...out] },
    _elevDrop(list) { for (const i of list) { this.elev[i] = 0; this.flow[i + NN] = this.flowT[i + NN] = this.acc[i + NN] = 0 } this._elevDone() },
    // 復原「拆除」：放得回去才放
    _elevBack(list) { const E = this._e1; E.set(this.elev); for (const i of list) { if (this.cellB[i] || this.pyl[i] || this.terrain[i] === WATER && this.road[i] || !this.isOwned(i % N, i / N | 0)) return false; E[i] = 1 } this._elevs(E, this._e2, this._e3); if (this._elevBad(E, this._e2).length) return false; for (const i of list) { this.elev[i] = 1; this.zone[i] = 0; this.trees[i] = 0 } this._elevDone(); return true },
    // 這一格要蓋的新路，會不會讓旁邊匝道底下的大道變成路口
    _rampSide(i) { if (!this.nElev) return false; for (let k = 0; k < 4; k++) { const j = nb(i, k); if (j < 0 || !this.elev[j] || this.elv[j] > 3 || !this.road[j]) continue; let ax = 0; for (let q = 0; q < 4; q++) { const m = nb(j, q); if (m >= 0 && this.elev[m]) ax = q & 1 } if ((k & 1) !== ax) return true } return false } }) }
