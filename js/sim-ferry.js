// 渡輪：兩座以上的碼頭在同一片水上，就自己排航線、自己開船。航線、班次、載客都從地圖和碼頭算出來，不用另外存。
// 只跟碼頭有關：沒有渡輪碼頭的城市，模擬結果一個數字都不差。
import { N, T, CAT, CELL, RAILS, ix, inMap } from './data.js';
import { nb } from './sim-elev.js';
const NN = N * N, D4 = [[0, 1], [1, 0], [0, -1], [-1, 0]], D8 = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, -1], [-1, 1]], clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, fmt = v => Math.round(v).toLocaleString('en-US');
// near 兩座碼頭至少隔幾格；leg 一段水路最長幾格、line 整條航線最長幾格、stops 一條最多停幾站；pace 每分鐘開幾公尺、halt 靠一次岸幾分鐘、gap 班距超過幾分鐘就多派一艘；fare 每月票收＝每天人數 × 這個數
export const FERRY = { near: 6, leg: 110, line: 180, stops: 4, pace: 250, halt: 3, gap: 12, boats: 3, fare: .7, xfer: 4, wide: 3 };
// 船公司（虛構）：一條航線一家
export const FLEET = [['海燕渡輪', '#1c78c0'], ['晴灣輪船', '#dd4f38'], ['青嶼渡船', '#12907a'], ['金浪輪渡', '#e39517'], ['紫貝渡輪', '#7a57a8'], ['月河輪船', '#2c4f86']];
const NAMES = '月潮、柳岸、蘆花、潮音、漁歌、沙鷗、珊瑚、霧笛、晚潮、風帆、貝灣、水月、浪花、石堤、蘭舟、荷風、燈影、珠貝、雲帆、曙光、舊埠、新埠、海棠、銀沙、虹橋、葦塘、鷗渡、螢火、暖流、星砂'.split('、');

export function mixFerry(S) {
  const P = {
    _initFerry() { this.covF = []; this.boatFare = 0; this.boatRide = 0; this.fyName = new Map; this._fn = null },
    _ferrySave() { const o = []; for (const b of this.buildings.values()) if (b._c?.boat && this.fyName.has(b.id)) o.push([b.id, this.fyName.get(b.id)]); return o.length ? { fy: o } : {} },
    _ferryLoad(j) { for (const [id, n] of j.fy || []) this.fyName.set(id, '' + n) },
    get nFerry() { return this._st?.ferry?.length || 0 },
    // 颱風天停駛
    ferryOff() { return this.sky.gust >= 1 },
    dockName(b) { let n = this.fyName.get(b.id); if (n) return n; const used = new Set; for (const q of this.buildings.values()) if (q !== b && q._c?.boat && this.fyName.has(q.id)) used.add(this.fyName.get(q.id)); const h = Math.imul(ix(b.x, b.z) + 1, 2654435761) >>> 0; for (let t = 0; t < NAMES.length && !n; t++) { const q = NAMES[(h + t) % NAMES.length]; if (!used.has(q)) n = q } this.fyName.set(b.id, n = n || '第' + b.id); return n },

    // ── 水面：哪些格子船過得去 ──
    // open 前後左右斜角都是水（所以水道至少三格寬）；橋只能從最高的那一格底下過，高架和軌道要跨得直，而且那一格沒有橋墩
    _seaSig() { const L = this._fw ||= (() => { const o = []; for (let i = 0; i < NN; i++) if (this.terrain[i] === T.WATER) o.push(i); return o })(), { road, elev, rl, cellB } = this; let h = 7; for (const i of L) { const v = (road[i] ? 1 : 0) | (elev[i] ? 2 : 0) | rl[i] << 2 | (cellB[i] ? 16 : 0); if (v) h = Math.imul(h ^ i * 32 + v, 16777619) } return h },
    seaMap() {
      const sig = this._seaSig(); if (this._sm?.sig === sig) return this._sm; const { terrain, road, elev, elv, rl, rails, cellB } = this, wet = new Uint8Array(NN), open = new Uint8Array(NN), nav = new Uint8Array(NN), cost = new Uint8Array(NN), gates = new Map;
      for (let i = 0; i < NN; i++) wet[i] = terrain[i] === T.WATER && !cellB[i] && !(elev[i] && elv[i] < 4) ? 1 : 0;
      for (const i of this._fw) { if (!wet[i]) continue; const x = i % N, z = i / N | 0; let n = 0; for (const [a, b] of D8) if (inMap(x + a, z + b) && wet[ix(x + a, z + b)]) n++; open[i] = n === 8 ? 1 : 0 }
      // 橋：能過的那一格叫航道
      const seen = new Uint8Array(NN), bd = new Uint8Array(NN); for (const s of this._fw) {
        if (!road[s] || seen[s]) continue; const C = [s]; seen[s] = 1; for (let a = 0; a < C.length; a++) for (let d = 0; d < 4; d++) { const j = nb(C[a], d); if (j >= 0 && road[j] && terrain[j] === T.WATER && !seen[j]) { seen[j] = 1; C.push(j) } }
        const q = []; for (const i of C) for (let d = 0; d < 4; d++) { const j = nb(i, d); if (j >= 0 && road[j] && terrain[j] !== T.WATER && !bd[i]) { bd[i] = 1; q.push(i) } } for (let a = 0; a < q.length; a++) for (let d = 0; d < 4; d++) { const j = nb(q[a], d); if (j >= 0 && road[j] && terrain[j] === T.WATER && !bd[j]) { bd[j] = Math.min(99, bd[q[a]] + 1); q.push(j) } }
        // 直直的一段橋一個航道：離岸最遠的那一格，一樣遠就挑中間
        const run = new Map; for (const i of C) { if (bd[i] < FERRY.wide || !open[i]) continue; const ax = this._spanAt(road, i); if (ax < 0) continue; const s2 = ax ? N : 1, st = ax ? 1 : N; if (!open[i - s2] || !open[i + s2] || road[i - s2] || road[i + s2]) continue; let a = i, b = i; while (this._spanAt(road, a - st) === ax && terrain[a - st] === T.WATER) a -= st; while (this._spanAt(road, b + st) === ax && terrain[b + st] === T.WATER) b += st; const v = Math.min(5, bd[i]) * 100 - Math.abs(i - (a + b) / 2) / st, o = run.get(a * 2 + ax); if (!o || v > o.v) run.set(a * 2 + ax, { v, i, ax, st, a, b }) }
        for (const o of run.values()) gates.set(o.i, { ...o, cells: C, bd: C.map(i => bd[i]), m: Math.min(5, bd[o.i], bd[o.i - o.st] || 99, bd[o.i + o.st] || 99) }) }
      for (const i of this._fw) { if (!open[i]) continue; if (road[i] && !gates.has(i)) continue; const odd = (i % N) + (i / N | 0) & 1; if (elev[i]) { const ax = this._spanAt(elev, i); if (ax < 0 || !odd) continue; const s = ax ? 1 : N; if (elv[i - s] < 3 || elv[i + s] < 3) continue } if (rl[i]) { let ok = 1; for (let k = 0; k < 2; k++) if (rails[k][i]) { const v = rails[k][i] & 15, s = v === 10 ? 1 : v === 5 ? N : 0; if (!s || !open[odd ? i + s : i - s]) ok = 0 } if (!ok) continue } nav[i] = 1 }
      // 離岸越近越不想走
      const clr = new Uint8Array(NN), Q = []; for (let i = 0; i < NN; i++) if (!wet[i]) Q.push(i); else clr[i] = 99; for (let h = 0; h < Q.length; h++) { const i = Q[h], x = i % N, z = i / N | 0; for (const [a, b] of D8) if (inMap(x + a, z + b)) { const j = ix(x + a, z + b); if (clr[j] > clr[i] + 1) { clr[j] = clr[i] + 1; Q.push(j) } } } for (const i of this._fw) cost[i] = clr[i] > 3 ? 10 : clr[i] > 2 ? 12 : 15;
      return this._sm = { sig, wet, open, nav, cost, gates, clr } },
    // 這一格的路（高架）是不是直直的一段：0 沿 z、1 沿 x、-1 不是
    _spanAt(a, i) { const n = d => { const j = nb(i, d); return j >= 0 && a[j] > 0 }, z = n(0) && n(2), x = n(1) && n(3); return z && !n(1) && !n(3) ? 0 : x && !n(0) && !n(2) ? 1 : -1 },

    // ── 碼頭靠哪裡：背面往外幾格就有夠寬的水面。回傳 {i 船停的那一格, k 往外幾格}，靠不了是 null ──
    berth(x, z, w, d, rot) {
      const r = rot + 2 & 3, [dx, dz] = D4[r], n = r & 1 ? d : w, M = this.seaMap(); if (!this.waterSides(x, z, w, d)[r]) return null; let best = null; for (let p = 0; p < n; p++) { const a = r === 1 ? x + w - 1 : r === 3 ? x : x + p, b = r === 0 ? z + d - 1 : r === 2 ? z : z + p; let hit = 0; for (let k = 1; k <= 4 && !hit; k++) { const X = a + dx * k, Z = b + dz * k; if (!inMap(X, Z)) return null; const i = ix(X, Z); if (this.road[i] || this.cellB[i] || this.elev[i] || this.rl[i] || this.terrain[i] === T.HILL) return null; if (!M.nav[i]) continue; for (const s of [-1, 1]) { const j = ix(X + dz * s, Z + dx * s); if (this.road[j] || this.elev[j] || this.rl[j]) return null } hit = k; if (!best || k < best.k) best = { i, k } } if (!hit) return null; } return best.k < 4 ? best : null },
    berthRot(x, z, w, d, rot) { for (let k = 0; k < 4; k++) { const r = rot + (w === d ? k : k * 2) & 3; if (this.berth(x, z, w, d, r)) return r } return -1 },
    // 放碼頭時的規矩；沒問題就回傳空字串
    _berthWhy(x, z, w, d, rot, me) { if (this.berthRot(x, z, w, d, rot) < 0) return '背後的水面不夠寬，渡輪靠不了岸'; const cx = x + w / 2, cz = z + d / 2; for (const b of this.buildings.values()) if (b._c?.boat && b.id !== me && Math.max(Math.abs(b.x + b.w / 2 - cx), Math.abs(b.z + b.d / 2 - cz)) < FERRY.near - 1) return '離另一座渡輪碼頭太近'; return '' },

    // ── 找水路：從 s 出發，到每一格要多遠 ──
    _sail(s, lim = FERRY.leg) {
      const { nav, cost } = this.seaMap(), { road } = this, D = this._sd ||= new Int32Array(NN), F = this._sf ||= new Int32Array(NN), B = this._sb ||= []; D.fill(1e9); F.fill(-1); if (!nav[s]) return { D, F }; for (const b of B) if (b) b.length = 0; D[s] = 0; (B[0] ||= []).push(s); const top = lim * 15 + 60;
      for (let c = 0; c < B.length && c < top; c++) { const L = B[c]; if (!L) continue; for (let h = 0; h < L.length; h++) { const i = L[h]; if (D[i] !== c) continue; const x = i % N, z = i / N | 0; for (let k = 0; k < 8; k++) { const [a, b] = D8[k]; if (!inMap(x + a, z + b)) continue; const j = ix(x + a, z + b); if (!nav[j]) continue; if (k > 3 && (road[i] || road[j] || !nav[ix(x + a, z)] || !nav[ix(x, z + b)])) continue; /* 橋下要直直過 */ const e = c + (k > 3 ? cost[j] * 14 / 10 | 0 : cost[j]); if (e < D[j]) { D[j] = e; F[j] = i; (B[e] ||= []).push(j) } } } }
      return { D, F } },
    _wake(F, s, e) { const o = []; for (let i = e, n = 0; i >= 0 && n < NN; i = F[i], n++) { o.push(i); if (i === s) return o.reverse() } return null },
    _span(p) { let n = 0; for (let i = 1; i < p.length; i++) n += Math.abs(p[i] - p[i - 1]) === N || Math.abs(p[i] - p[i - 1]) === 1 ? 1 : 1.4142; return n }, // 這條水路幾格長

    // ── 航線：最近的兩座先接起來，一條最多停四站；接不完的另外開一條，直到同一片水上的碼頭都通 ──
    ferryNet() {
      const L = []; for (const b of this.buildings.values()) if (b._c?.boat && b.progress >= 1 && b.on) L.push(b); const sig = (L.length ? this._seaSig() : 0) + '|' + L.map(b => [b.id, b.x, b.z, b.rot].join()).join(';'); if (this._fn?.sig === sig) return this._fn;
      const old = this._fn?.of, net = this._fn = { sig, docks: [], routes: [], gates: [], of: new Map }; if (!L.length) return net; for (const b of L) { const q = this.berth(b.x, b.z, b.w, b.d, b.rot), o = { b, id: b.id, name: this.dockName(b), i: q ? q.i : -1, k: q ? q.k : 0, routes: [], g: net.docks.length, ride: old?.get(b.id)?.ride || 0, x: old?.get(b.id)?.x || [] }; net.docks.push(o); net.of.set(b.id, o) }
      const Q = net.docks, E = [], far = (a, b) => Math.max(Math.abs(a.b.x - b.b.x), Math.abs(a.b.z - b.b.z)); Q.forEach((a, m) => { if (a.i < 0) return; const { D, F } = this._sail(a.i); for (let n = m + 1; n < Q.length; n++) { const b = Q[n]; if (b.i < 0 || D[b.i] > 1e8 || far(a, b) < FERRY.near) continue; const path = this._wake(F, a.i, b.i), len = this._span(path) + a.k + b.k; if (len <= FERRY.leg) E.push({ m, n, path, len }) } }); E.sort((a, b) => a.len - b.len || a.m - b.m || a.n - b.n);
      const g = Q.map((_, i) => i), root = i => { while (g[i] !== i) i = g[i]; return i }, C = Q.map((_, i) => ({ s: [i], legs: [], len: 0 })), at = Q.map((_, i) => i), rest = [], tie = (a, b) => { a = root(a); b = root(b); g[Math.max(a, b)] = Math.min(a, b) }, turn = l => ({ m: l.n, n: l.m, path: l.path.slice().reverse(), len: l.len });
      for (const e of E) { const a = C[at[e.m]], b = C[at[e.n]]; if (root(e.m) === root(e.n)) continue; const ea = a.s[0] === e.m || a.s[a.s.length - 1] === e.m, eb = b.s[0] === e.n || b.s[b.s.length - 1] === e.n; if (!ea || !eb || a.s.length + b.s.length > FERRY.stops || a.len + b.len + e.len > FERRY.line) { rest.push(e); continue } const flip = c => { c.s.reverse(); c.legs = c.legs.reverse().map(turn) }; if (a.s[a.s.length - 1] !== e.m) flip(a); if (b.s[0] !== e.n) flip(b); const id = at[e.m]; a.s.push(...b.s); a.legs.push(e, ...b.legs); a.len += b.len + e.len; for (const i of b.s) at[i] = id; C[at[e.m]] = a; tie(e.m, e.n) }
      const R = [...new Set(at)].map(i => C[i]).filter(c => c.s.length > 1), busy = Q.map((_, i) => R.some(c => c.s.includes(i)) ? 1 : 0); for (const e of rest) { if (root(e.m) === root(e.n) || busy[e.m] > 1 || busy[e.n] > 1) continue; R.push({ s: [e.m, e.n], legs: [e], len: e.len }); busy[e.m]++; busy[e.n]++; tie(e.m, e.n) }
      Q.forEach((q, i) => { q.g = root(i) }); const used = new Set; R.sort((a, b) => Math.min(...a.s) - Math.min(...b.s) || a.len - b.len).slice(0, 14).forEach((c, k) => { const trip = c.legs.reduce((s, l) => s + this.sailMin(l.len), 0), boats = clamp(Math.ceil(trip * 2 / FERRY.gap), 1, Math.min(FERRY.boats, c.s.length)), F = FLEET[k % FLEET.length], r = { k, name: F[0] + (k < FLEET.length ? '' : ' ' + (1 + (k / FLEET.length | 0))), col: F[1], stops: c.s.map(i => Q[i]), legs: c.legs.map(l => ({ a: Q[l.m], b: Q[l.n], path: l.path, len: l.len })), len: c.len, boats, every: Math.max(4, Math.round(trip * 2 / boats)) }; net.routes.push(r); for (const q of r.stops) q.routes.push(r); for (const l of r.legs) for (const i of l.path) if (this.road[i]) used.add(i) });
      const { gates } = this.seaMap(); for (const i of [...used].sort((a, b) => a - b)) if (gates.has(i)) net.gates.push(gates.get(i)); return net },
    sailMin(len) { return Math.max(2, Math.round(len * CELL / FERRY.pace + FERRY.halt)) }, // 這麼長的水路要開幾分鐘（含靠岸）
    ferryGates() { return this.ferryNet().gates },
    ferryQuay() { const n = this.ferryNet(); if (!n.quay) { n.quay = new Set; for (const q of n.docks) if (q.i >= 0) for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) if (inMap(q.i % N + a, (q.i / N | 0) + b)) n.quay.add(q.i + b * N + a) } return n.quay }, // 碼頭前面的水面

    // 這裡放一座碼頭會怎樣：和誰連、水路多長；連不起來就說為什麼。me 是正在搬的那一座
    ferryLink(x, z, w, d, rot, me = 0) {
      const L = [], q = this.berth(x, z, w, d, rot); if (!q) return { ok: false, why: '背後的水面不夠寬，渡輪靠不了岸', tip: '水面不夠寬', path: null }; for (const b of this.buildings.values()) if (b._c?.boat && b.id !== me && b.on) { const o = this.berth(b.x, b.z, b.w, b.d, b.rot); L.push({ b, i: o ? o.i : -1, k: o ? o.k : 0, d: Math.max(Math.abs(b.x - x), Math.abs(b.z - z)) }) }
      if (!L.length) return { ok: false, first: true, why: '這是第一座。再蓋一座、水路相通就會開船', tip: '第一座，再蓋一座就開船', path: null }; const { D, F } = this._sail(q.i, FERRY.leg * 2), near = L.filter(o => o.d < FERRY.near), V = L.filter(o => o.i >= 0 && o.d >= FERRY.near && D[o.i] < 1e8).map(o => { const path = this._wake(F, q.i, o.i); return { ...o, path, len: this._span(path) + q.k + o.k } }).sort((a, b) => a.len - b.len);
      if (V.length && V[0].len <= FERRY.leg) { const o = V[0]; return { ok: true, name: this.dockName(o.b), b: o.b, len: o.len, m: Math.round(o.len * CELL / 10) * 10, min: this.sailMin(o.len), n: V.filter(e => e.len <= FERRY.leg).length, path: o.path, wait: o.b.progress < 1 } }
      if (V.length) return { ok: false, why: `離最近的${this.dockName(V[0].b)}碼頭太遠：水路 ${fmt(V[0].len * CELL)} 公尺，最多 ${fmt(FERRY.leg * CELL)}`, tip: `離${this.dockName(V[0].b)}太遠，水路 ${fmt(V[0].len * CELL)} 公尺`, path: null }; if (near.length === L.length) return { ok: false, why: `離${this.dockName(near[0].b)}碼頭太近，隔遠一點才開船`, tip: '離別的碼頭太近，不開船', path: null };
      const M = this.seaMap(), hit = f => { const S = new Uint8Array(NN), o = [q.i]; S[q.i] = 1; for (let h = 0; h < o.length; h++) for (let k = 0; k < 4; k++) { const j = nb(o[h], k); if (j >= 0 && !S[j] && f(j)) { S[j] = 1; o.push(j) } } return L.some(o => o.i >= 0 && S[o.i]) }; const [why, tip] = hit(j => M.open[j]) ? ['中間有橋擋住：橋下不夠高，船過不去', '中間的橋太矮，船過不去'] : hit(j => this.terrain[j] === T.WATER) ? ['中間的水道太窄，船過不去', '水道太窄，船過不去'] : ['和別的碼頭不在同一片水上', '和別的碼頭水路不通']; return { ok: false, why, tip, path: null } },
    ferrySay(l, short) { return short ? l.ok ? `連${l.name}，水路 ${fmt(l.m)} 公尺` : l.tip : l.ok ? `會和${l.name}碼頭連起來，水路 ${fmt(l.m)} 公尺，約 ${l.min} 分鐘` + (l.n > 1 ? `；同一片水上共 ${l.n + 1} 座` : '') : l.why },

    // ── 服務範圍、搭乘人數、票收 ──
    // 每一組相通的碼頭一份：v 是這條路上的人多方便、w 是他會去哪一座。兩頭去的是不同的碼頭，才會搭船
    _covFerry() {
      const F = this.covF = []; this.boatFare = this.boatRide = 0; if (!this.nFerry) return; const net = this.ferryNet(), { dist, nodeCell, cellNode, cov } = this, R = this.RG, C = CAT.ferry, eff = b => this._eff(b), bud = this._bud('transit'); for (const q of net.docks) { q.ride = 0; q.x = []; q.v = 0 } const G = new Map; for (const r of net.routes) for (const q of r.stops) (G.get(q.g) || G.set(q.g, new Set).get(q.g)).add(q);
      const stops = (this._st.bus || []).filter(b => eff(b) > 0 && b._k === this.ec), subs = (this._st.metro || []).filter(b => eff(b) > 0 && b._k === this.ec), T1 = this.nRail ? [...this.railNet().stops.values()].filter(q => q.lines.length) : [], rails = [cov.metro, ...this.covR];
      for (const S of G.values()) {
        const v = new Float32Array(NN), w = new Uint16Array(NN), L = [...S]; let live = 0; for (const q of L) {
          const b = q.b, e = eff(b); if (!e || b._n < 0 || b._k !== this.ec) continue; q.v = e * this._smell(b); live++; const B = stops.filter(o => this._gap2(b, o) <= FERRY.xfer); for (const o of subs) if (this._gap2(b, o) <= FERRY.xfer) q.x.push(o._c.name); for (const o of T1) if (this.stopCells(o.s).some(i => this._far(b, i % N, i / N | 0) <= FERRY.xfer)) q.x.push(`${o.s.n}站（${RAILS[o.s.k].name}）`); if (B.length) q.x.unshift(B[0]._c.name);
          const rg = C.range * CELL, far = B.length ? rg * 1.8 : rg; this._dij(cellNode[b._n], this.cS, far); for (let i = 0; i < R; i++) { const d = dist[i]; if (d > far) continue; const c = nodeCell[i], u = q.v * Math.max(d <= rg ? 1 - (d / rg) ** 2 * .85 : 0, B.length ? .6 * cov.bus[c] * (1 - (d / far) ** 2 * .7) : 0); if (u > v[c]) { v[c] = u; w[c] = q.b.id & 65535 || 65535 } } }
        if (live < 2) continue; for (const a of rails) { const near = L.filter(q => q.v && a[q.b._n] > .7 * bud && q.x.some(n => !/^(公車站|客運轉運站)$/.test(n))); if (near.length !== 1) continue; const q = near[0], k = q.b.id & 65535 || 65535; for (let i = 0; i < R; i++) { const c = nodeCell[i], u = .8 * a[c] * q.v; if (u > v[c]) { v[c] = u; w[c] = k } } } /* 捷運只到其中一岸：搭捷運的人也會過來坐船 */
        F.push({ v, w, L }) }
      for (const r of net.routes) { const k = 'fy' + r.stops.map(q => q.id).join('_'), nt = this.k.nt, was = Object.keys(nt).some(q => /^fy\d/.test(q) && q.slice(2).split('_').some(id => r.stops.some(o => o.id === +id))); this._note('good', `${r.name}${was ? `現在停 ${r.stops.length} 站` : '開航了'}：${r.stops.map(q => q.name).join('－')}`, r.stops[0].b.x, r.stops[0].b.z, k, 1e9) }
      let jt = 0; for (const b of this._L) jt += b.jobs; for (const { v, w, L } of F) { const H = new Map(L.map(q => [q.b.id & 65535 || 65535, { q, h: 0, j: 0 }])); let J = 0; for (const b of this._L) { if (b._n < 0 || !b.pop && !b.jobs) continue; const o = H.get(w[b._n]); if (!o) continue; const e = v[b._n]; o.h += b.pop * e; o.j += b.jobs * e; J += b.jobs * e } const o = [...H.values()].filter(o => o.q.v), W = o.reduce((s, p) => s + p.h + p.j * .6, 0); if (!W) continue; const k = C.transit * (1 + this._mod('bus')); for (const p of o) { const out = 1 - (p.h + p.j * .6) / W; p.r = 2.4 * k * p.h * Math.min(1, 1.3 * (J - p.j) / Math.max(1, jt) + .22 * out) } const all = o.reduce((s, p) => s + p.r, 0); /* 去了會回來：對岸那一座上船的人一樣多 */ for (const p of o) { p.q.ride = Math.round(p.r + (all - p.r) * (p.h + p.j * .6) / W); this.boatRide += p.q.ride } }
      this.boatFare = this.boatRide * FERRY.fare },
    _gap2(a, b) { return Math.max(a.x - b.x - b.w + 1, b.x - a.x - a.w + 1, a.z - b.z - b.d + 1, b.z - a.z - a.d + 1, 0) }, // 兩棟之間隔幾格
    _smell(b) { return 1 - clamp((this._taint(b) - .2) * 1.2, 0, .6) }, // 水又髒又臭，願意搭的人變少
    // 開車的人裡有多少改搭船：兩頭要去不同的碼頭；開車要繞越遠，越想搭船
    _ferryWay(mb) { const L = this.covF; if (!L.length || this.ferryOff()) return null; const nc = this.nodeCell, { dist } = this, t = CAT.ferry.transit * mb; return (a, d) => { let v = 1; const i = nc[a], j = nc[d]; for (const f of L) { const p = f.w[i], q = f.w[j]; if (p && q && p !== q) { const e = f.v[i] * f.v[j]; v *= 1 - Math.min(.7, t * (e > .44 ? 1 : 1.5 * Math.sqrt(e)) * clamp(dist[d] / 700, .3, 1.3)) } } return v } },
    _ferryPay() { return this.covF.length && !this.ferryOff() ? this.boatFare : 0 },

    // ── 建議 ──
    _ferryTip(add) {
      if (this.nFerry) { const net = this.ferryNet(), q = net.docks.find(q => !q.routes.length); if (q) { const { b } = q, l = this.ferryLink(b.x, b.z, b.w, b.d, b.rot, b.id); add(47, 'ferry', 'warn', l.first ? `${q.name}碼頭還沒有船。再蓋一座、水路相通就會開船` : `${q.name}碼頭還沒有船：${l.ok ? '另一座還沒開始營運' : l.why}`, b.x, b.z) } return }
      // 過河的橋塞車，兩岸又都住了人：提一次渡輪，兩個月後就不再說
      if (!this.unlocked('ferry')) return; const nt = this.k.nt, t0 = nt.fytip; if (t0 !== undefined && this.day - t0 > 60) return; let m = 1.1, at = -1; for (const g of this.seaMap().gates.values()) for (const i of g.cells) if (this.flow[i] > m && !this.fixed[i]) { m = this.flow[i]; at = g.i } if (at < 0) return; if (t0 === undefined) nt.fytip = this.day; add(57, 'ferry', 'warn', `過河的橋塞車（${Math.round(m * 100)}%）。兩岸各蓋一座渡輪碼頭，有人就會改搭船`, at % N, at / N | 0) },

    // ── 資訊卡 ──
    _ferryRows(b, row, problems) {
      if (b.progress < 1) return; const q = this.ferryNet().of.get(b.id); if (!q) return; const off = this.ferryOff(); row('碼頭', q.name); for (const r of q.routes) { row('航線', `${r.name}：${r.stops.map(o => o.name).join('－')}`); const k = r.stops.indexOf(q), nx = [r.legs[k], r.legs[k - 1]].filter(Boolean).map(l => { const o = l.a === q ? l.b : l.a; return `${o.name}，${fmt(Math.round(l.len * CELL / 10) * 10)} 公尺，約 ${this.sailMin(l.len)} 分鐘` }); row('下一站', nx.join('；')); row('班次', off ? '颱風天停駛' : `約 ${r.every} 分鐘一班，${r.boats} 艘船`) }
      if (q.routes.length) row('每天上船', off ? '停駛' : fmt(q.ride) + ' 人'); if (q.x.length) row('轉乘', [...new Set(q.x)].slice(0, 3).join('、')); const s = this._smell(b); if (!q.routes.length) { const l = this.ferryLink(b.x, b.z, b.w, b.d, b.rot, b.id); problems.push('還沒有船：' + (l.ok ? '另一座碼頭還沒開始營運' : l.why)) } else if (off) problems.push('颱風天風浪太大，停駛一天'); else if (s < .95) problems.push(`水又髒又臭，搭的人少了 ${Math.round((1 - s) * 10) || 1} 成。把排污站搬遠一點`); if (b._n < 0) problems.push('旁邊沒有路，乘客走不到') } };
  for (const k of Object.keys(P)) Object.defineProperty(S.prototype, k, { ...Object.getOwnPropertyDescriptor(P, k), enumerable: false });
  // 公車、捷運重算完，渡輪跟著重算（轉乘看它們）；污水散開後，搭船的人也會變
  const { _cov1, _spill } = S.prototype; S.prototype._cov1 = function (k, more) { if (k === 'ferry') return this._covFerry(); _cov1.call(this, k, more); if (k === 'metro' && more === undefined && (this.covF.length || this.nFerry)) this._covFerry() };
  S.prototype._spill = function () { _spill.call(this); if (this.nFerry && !this._cp.includes('ferry')) this._cp.push('ferry') } }
