// 高架道路：地面路網上面的另一層（sim.elev）。兩頭各三格匝道，之後都是全高：可以跨過道路、路口和水面，也能沿著大道蓋在它正上方。
// 路網節點用「格子編號＋N×N」代表高架上的那一格；匝道口（foot）接到旁邊那一格的地面道路。
import { N, T, ROADS, MILESTONES, ix, inMap } from './data.js';
const NN = N * N, D4 = [[0, 1], [1, 0], [0, -1], [-1, 0]], WATER = T.WATER, SEA = 1.5, MIN = 7, JAM = 1.05, STUCK = 1.15, UNDER = '匝道下面不能有路口或轉彎，要三格直路', FAR = '再拉長一點，過了路口還要三格放匝道', NARROW = '巷道太窄，匝道要落在空地或大道上', fmt = v => Math.round(v).toLocaleString('en-US');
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
        if (g > 2) o.push([i, '匝道上不能分岔']); else if (this.terrain[i] === WATER) o.push([i, '匝道要落在陸地上，再拉長一點']); else if (this.road[i]) { if (this.road[i] < 2) o.push([i, NARROW]); else if (bend || !this._under(i, a)) o.push([i, UNDER]) } } return o },
    // 從 s 出發相連的那一整條：有沒有全高的格子、有沒有下到地面的匝道口、幾個接到了路
    _elevRun(s, E, lv, ft) { const seen = this._seen = this._seen || new Uint8Array(NN), q = [s]; seen.fill(0); seen[s] = 1; let top = 0, end = 0, on = 0; for (let h = 0; h < q.length; h++) { const i = q[h]; if (lv[i] === 4) top++; if (ft[i] >= 0) { end++; if (this.footOf(i, ft) >= 0) on++ } for (let k = 0; k < 4; k++) { const j = nb(i, k); if (j >= 0 && E[j] && !seen[j]) { seen[j] = 1; q.push(j) } } } return { q, top, end, on } },
    _cross(i) { let n = 0; for (let k = 0; k < 4; k++) { const j = nb(i, k); if (j >= 0 && this.road[j]) n++ } return n > 2 }, // 地面這一格是不是路口
    // 匝道口外面三格裡最塞的一格：[格子, 車流]；不塞就是 null
    _exitHot(m, ft = this.foot) { let j = this.footOf(m, ft), c = -1, f = JAM; for (let k = 0; k < 3 && j >= 0 && this.road[j]; k++, j = nb(j, ft[m])) if (this.flow[j] > f) { f = this.flow[j]; c = j } return c < 0 ? null : [c, f] },
    // 匝道口 m 再往外推幾格，就能越過塞車的路口、落在順的路上；推不過去是 0。make(x, z)＝把那一頭改到 (x, z) 的預覽
    _elevPast(m, d, make) { for (let n = 4; n < 13; n++) { const x = m % N + D4[d][0] * n, z = (m / N | 0) + D4[d][1] * n; if (!inMap(x, z)) return 0; const p = make(x, z); if (p.ok && !p.warn && !p.hot.length) return n } return 0 },
    _straight(m, E = this.elev) { for (let k = 0; k < 4; k++) { const j = nb(m, k); if (j >= 0 && E[j]) return (k + 2) & 3 } return -1 }, // 匝道口順著橋的方向往外
    // 這一格（橋上的匝道，或地面的路口）是不是高架的塞車出口：{ f 車流, n 接長幾格會順 }。只看路口：落地那一格本來就會多出下橋的車，不算
    exitJam(i, up) {
      if (!this.nElev) return null; let m = -1, h = null; if (up) { m = i; for (let v = this.elv[i]; v > 1 && v < 4; v--) for (let k = 0; k < 4; k++) { const j = nb(m, k); if (j >= 0 && this.elev[j] && this.elv[j] === v - 1) { m = j; break } } if (this.elv[m] === 1 && this.foot[m] >= 0) { let j = this.footOf(m), f = STUCK; for (let k = 0; k < 3 && j >= 0; k++, j = nb(j, this.foot[m])) if (this.flow[j] > f && this._cross(j)) h = [j, f = this.flow[j]] } }
      else if (this.flow[i] > STUCK && this._cross(i)) for (let q = 0; q < NN && !h; q++) if (this.foot[q] >= 0) { let j = this.footOf(q); for (let k = 0; k < 3 && j >= 0; k++, j = nb(j, this.foot[q])) if (j === i) { m = q; h = [i, this.flow[i]]; break } }
      if (!h) return null; const key = [m, this.eV, this.day, this.R, this.buildings.size].join(); if (this._xj?.key !== key) { const d = this._straight(m), x = m % N, z = m / N | 0; this._xj = { key, n: d === this.foot[m] ? this._elevPast(m, d, (X, Z) => this.previewElev(x, z, X, Z, false, 1)) : 0 } } return { f: h[1], n: this._xj.n } },
    previewElev(x0, z0, x1, z1, over, sub) {
      const R = ROADS[4], P = [], cells = [], old = over ? [] : null, { road, terrain, elev } = this; let cost = 0, reason = '', bad = 0, warn = ''; const say = s => { bad++; if (!reason) reason = s }, add = (x, z) => { if (inMap(x, z)) P.push(ix(x, z)) };
      let x = x0, z = z0; add(x, z); const gx = () => { while (x !== x1) { x += Math.sign(x1 - x); add(x, z) } }, gz = () => { while (z !== z1) { z += Math.sign(z1 - z); add(x, z) } }; if (Math.abs(x1 - x0) >= Math.abs(z1 - z0)) { gx(); gz() } else { gz(); gx() }
      // 從匝道口外的路口（或再過去一格）順著橋的方向拉：把中間的格子和舊匝道一起接上，變成同一座橋
      let tied = 0; if (P.length > 1 && this.nElev) { const dir = (i, j) => j - i === N ? 0 : j - i === 1 ? 1 : i - j === N ? 2 : 3, tie = (i, d) => { const o = [], b = (d + 2) & 3; if (elev[i]) return o; for (let k = 0, j = i; k < 2; k++) { j = nb(j, b); if (j < 0) return []; o.push(j); if (!elev[j]) continue; if (this.elv[j] !== 1 || this._straight(j) !== d) return []; for (let q = 0, p = -1, c = j; q < 2; q++) { let g = -1; for (let w = 0; w < 4; w++) { const y = nb(c, w); if (y >= 0 && y !== p && elev[y]) g = y } if (g < 0) break; o.push(g); p = c; c = g } tied++; return o } return [] }, L = P.length, h = tie(P[0], dir(P[0], P[1])), t = tie(P[L - 1], dir(P[L - 1], P[L - 2])); if (h.length) P.unshift(...h.reverse()); if (t.length) P.push(...t) }
      // 頭尾落在路上：往內縮，縮到匝道放得下（路旁的空地，或大道上連續三格直路）
      const way = n => Math.abs(P[n] - P[n ? n - 1 : 1]) === N ? 0 : 1, no = (n, d) => { const i = P[n]; if (elev[i] || !road[i]) return false; for (let k = 0; k < 3; k++) { const j = P[n + d * k]; if (j === undefined || !elev[j] && !this._under(j, way(n + d * k))) return true } return false };
      let a = 0, b = P.length - 1; while (a < b && no(a, 1)) a++; while (b > a && no(b, -1)) b--; const Q = P.slice(a, b + 1), E = this._e1, lv = this._e2, ft = this._e3, ok = new Map, hot = []; E.set(elev); let fresh = -1, nw = 0;
      for (const i of Q) { if (elev[i]) { ok.set(i, true); continue } fresh = i; nw++; let g = true; const no1 = s => { g = false; say(s) }; if (terrain[i] === T.HILL) no1('高架道路不能穿過山'); else if (!this.isOwned(i % N, i / N | 0)) no1('這塊地還沒買'); else if (terrain[i] === WATER && road[i]) no1('橋的上面不能再疊高架道路'); else if (this.cellB[i] && !this._cover1(i, old, say)) g = false; else if (this.pyl[i]) no1('有電塔擋住'); else if (this.stAt[i]) no1('上面有車站，往旁邊挪一點'); else cost += R.cost * (terrain[i] === WATER ? SEA : 1); ok.set(i, g); if (g) E[i] = 1 }
      this._elevs(E, lv, ft); const wrong = (i, s) => { if (ok.has(i)) ok.set(i, false); say(s) };
      for (const i of Q) if (this.rl[i] && !elev[i] && ok.get(i)) { /* 只能直直地從軌道底下穿過 */ let a = 0; for (let k = 0; k < 4; k++) { const j = nb(i, k); if (j >= 0 && E[j] || ft[i] === k) a |= 1 << k } const e = (a & 15) === 5 ? 0 : (a & 15) === 10 ? 1 : -1; for (const r of this.rails) if (r[i]) { const v = r[i] & 15; if (e < 0 || (e ? v !== 5 : v !== 10)) { ok.set(i, false); say('要直直地從軌道底下穿過'); break } } }
      if (P.length < 2) say(`按住拖曳，至少 ${MIN} 格`); else if (tied && fresh < 0) say(P.some(i => road[i] === 1) ? NARROW : FAR); else if (Q.length < 2 && P.length > 3) say(NARROW); else if (fresh < 0) say('這裡已經有高架道路了'); else if (!bad) {
        const r = this._elevRun(fresh, E, lv, ft); if (!r.top) { for (const i of Q) ok.set(i, false); say(r.end ? `太短了，至少要 ${MIN} 格` : '至少要有一頭下到地面') } else { for (let i = 0; i < NN && !bad; i++) if (this.elv[i] === 4 && lv[i] < 4) wrong(i, '岔出去的那一段至少要三格'); for (const [i, s] of this._elevBad(E, lv)) wrong(i, tied && s === UNDER ? FAR : s) }
        if (!bad && r.on < r.end) warn = r.on ? '有一頭還沒接到道路' : '兩頭都還沒接到道路';
        if (!bad) for (const m of new Set([Q[Q.length - 1], Q[0]])) { if (ft[m] < 0 || elev[m] && this.foot[m] === ft[m]) continue; const h = this._exitHot(m, ft), d = this._straight(m, E); if (h) hot.push({ x: h[0] % N, z: h[0] / N | 0, m, d: d === ft[m] ? d : -1, end: m === Q[Q.length - 1] }) } }
      if (!this.unlocked(R.key)) { bad++; reason = `${MILESTONES[R.unlock].name}（${fmt(MILESTONES[R.unlock].pop)} 人）解鎖` }
      for (const i of Q) cells.push({ x: i % N, z: i / N | 0, ok: ok.get(i), bridge: terrain[i] === WATER, lv: lv[i] || 1, ...(this.cellB[i] && ok.get(i) ? { over: 1 } : 0) });
      const q = this._raze(old, cells); if (q) cost += q.cost - q.refund; if (!bad && !sub && !this.sandbox && cost > 0 && this.stats.money - cost < 0) { bad++; reason = '錢不夠' }
      if (hot.length && !sub && !warn && !bad) { const h = hot[0], had = q ? q.list.length : 0, n = h.d < 0 ? 0 : this._elevPast(h.m, h.d, (X, Z) => { const p = h.end ? this.previewElev(x0, z0, X, Z, over, 1) : this.previewElev(X, Z, x1, z1, over, 1); p.hot = p.hot.filter(o => o.end === h.end); return p.over && p.over.list.length > had ? { ok: false } : p }); warn = `${h.end ? '出口' : '起點'}的路${this._cross(ix(h.x, h.z)) ? '口' : ''}很塞，${n ? `${h.end ? '再拉' : '退後'} ${n} 格` : '換個地方'}比較順` }
      return { ok: !bad && cells.length > 0, cost, reason, cells, over: q, warn, elev: 1, n: nw, hot } },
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
