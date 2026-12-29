// 管線與搬家：自己拉的電線、水管怎麼接通，誰有水有電，還有把建築搬到別的地方。掛在 Sim 上，一樣不碰畫面。
// 兩種玩法：own＝false 時道路本身就送水電（舊存檔），另外拉的線只用來把沒連在一起的地方接起來；own＝true 時全靠自己拉。
import { own, N, T, FLAG, CAT, LINES, ix, inMap } from './data.js';

const NN = N * N, MAXC = 64, D4 = [[0, 1], [1, 0], [0, -1], [-1, 0]], fmt = v => Math.round(v).toLocaleString('en-US');
export const MAXK = 512; // 最多幾個獨立的網
const FAR = 9999, DEAD = 1000, SPAN = 6, LONG = 16, WET = 3; // DEAD：水管沒接到水源；SPAN：電塔間距；LONG：最長跨距；WET：水底管線的價格倍數
const DISC = []; { const r = LINES.pipe.reach; for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) if (x * x + z * z <= r * r + r) DISC.push([x, z, x * x + z * z]) }
const b64 = a => { const u = new Uint8Array(Uint16Array.from(a).buffer); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s) };
const unb64 = s => { const t = atob(s || ''), u = new Uint8Array(t.length); for (let i = 0; i < u.length; i++) u[i] = t.charCodeAt(i); return new Uint16Array(u.buffer) };

// 兩格之間直線經過的格子（含頭尾）
export function trace(a, b) {
  let x = a % N, z = a / N | 0; const X = b % N, Z = b / N | 0, dx = Math.abs(X - x), dz = Math.abs(Z - z), sx = x < X ? 1 : -1, sz = z < Z ? 1 : -1, o = [a]; let e = dx - dz;
  while (x !== X || z !== Z) { const t = 2 * e; if (t > -dz) { e -= dz; x += sx } if (t < dx) { e += dx; z += sz } o.push(ix(x, z)) } return o }
const key = (a, b) => Math.min(a, b) * NN + Math.max(a, b);

export function mixLines(Sim) {
  const P = {
    _initLines(own) {
      this.own = !!own; this.pipe = new Uint8Array(NN); this.pyl = new Uint8Array(NN); this.spans = []; this.wire = new Uint8Array(NN); this.nWire = this.nPipe = 0; this.lineV = 0;
      this.pnet = new Int16Array(NN).fill(-1); this.pid = new Int16Array(NN).fill(-1); this.wnet = new Int16Array(NN).fill(-1); this.snet = new Int16Array(NN).fill(-1); this._wd2 = new Uint16Array(NN).fill(FAR); this._sd2 = new Uint16Array(NN).fill(FAR);
      this._la = new Uint8Array(NN); this._lb = new Int16Array(NN); this._ln = true; this._rP = this._rW = null },

    /* ── 誰和誰接在一起 ── */
    _flood(a, net) { // 上下左右相連的算同一個網
      const q = this._en; net.fill(-1); let c = 0; for (let s = 0; s < NN; s++) { if (!a[s] || net[s] >= 0) continue; const id = Math.min(c++, MAXK - 1); let h = 0, t = 0; q[t++] = s; net[s] = id;
        while (h < t) { const i = q[h++], x = i % N; let j = i + 1; if (x < N - 1 && a[j] && net[j] < 0) { net[j] = id; q[t++] = j } j = i - 1; if (x && a[j] && net[j] < 0) { net[j] = id; q[t++] = j } j = i + N; if (j < NN && a[j] && net[j] < 0) { net[j] = id; q[t++] = j } j = i - N; if (j >= 0 && a[j] && net[j] < 0) { net[j] = id; q[t++] = j } } }
      return Math.min(c, MAXK) },
    _wide(f) { const a = this._la; a.fill(0); for (let i = 0; i < NN; i++) if (f(i)) { const x = i % N, z = i / N | 0; for (let q = z ? z - 1 : 0; q <= z + 1 && q < N; q++) for (let p = x ? x - 1 : 0; p <= x + 1 && p < N; p++) a[q * N + p] = 1 } return a }, // 往外長一格
    // 電：房子、分區、電線都會導電，中間空兩格以內自己接上
    _powerNet(net, extra) { const { cellB, zone, wire } = this; return this._flood(this._wide(i => cellB[i] || zone[i] || wire[i] || extra && extra[i]), net) },
    // 水：水管兩旁五格內都接得到；供水與污水設施本身就是管線的一段。o.w、o.s 分別是最近的供水網與污水網，優先挑有水源的
    _waterNet(o, extra) {
      const a = this._la, { pipe } = this, src = []; for (let i = 0; i < NN; i++) a[i] = pipe[i] || extra && extra[i] ? 1 : 0;
      for (const b of this.buildings.values()) if (b._c && (b._c.water || b._c.sewage)) { src.push(b); for (let z = b.z - 1; z <= b.z + b.d; z++) for (let x = b.x - 1; x <= b.x + b.w; x++) if (inMap(x, z)) a[ix(x, z)] = 1 }
      const n = this._flood(a, o.id), hw = new Uint8Array(n), hs = new Uint8Array(n); for (const b of src) { const k = o.id[ix(b.x, b.z)]; if (b._c.water) hw[k] = 1; if (b._c.sewage) hs[k] = 1 }
      o.w.fill(-1); o.s.fill(-1); o.wd.fill(FAR); o.sd.fill(FAR);
      for (let i = 0; i < NN; i++) if (a[i]) { const k = o.id[i], x = i % N, z = i / N | 0, pw = hw[k] ? 0 : DEAD, ps = hs[k] ? 0 : DEAD; for (const [dx, dz, d] of DISC) { const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= N || Z >= N) continue; const j = Z * N + X; if (d + pw < o.wd[j]) { o.wd[j] = d + pw; o.w[j] = k } if (d + ps < o.sd[j]) { o.sd[j] = d + ps; o.s[j] = k } } } return n },
    _own4() { return { id: this.pid, w: this.wnet, s: this.snet, wd: this._wd2, sd: this._sd2 } },
    _near(b, dist, net) { let m = FAR, k = -1; for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) if (own(b, x, z)) { const i = ix(x, z); if (dist[i] < m) { m = dist[i]; k = net[i] } } return k },
    _nets() { // 每棟建築接在哪個電網（_kp）、供水網（_kw）、污水網（_ks）；_kc 是水設施自己那一段
      if (!this._ln) return; this._ln = false; const B = this.buildings; this._rP = this._rW = null;
      if (this.own) { this._powerNet(this.pnet); this._waterNet(this._own4()); for (const b of B.values()) { const i = ix(b.x, b.z); b._kp = this.pnet[i]; b._kc = this.pid[i]; b._kw = this._near(b, this._wd2, this.wnet); b._ks = this._near(b, this._sd2, this.snet) } return }
      if (!this.nWire && !this.nPipe) { for (const b of B.values()) b._kp = b._kw = b._ks = b._kc = b._k; return }
      this._rP = this._join(this.wire, '_kp'); this._rW = this._join(this.pipe, '_kw'); for (const b of B.values()) b._ks = b._kc = b._kw },
    _join(mask, f) { // 道路送水電時：拉的線把不同的路網、離路太遠的設施併成一個
      const net = this._lb, a = this._wide(i => mask[i]), n = Math.min(this._flood(a, net), MAXK - MAXC), { road, comp, cellNode } = this, R = Int32Array.from({ length: MAXC + n }, (_, i) => i), root = i => { while (R[i] !== i) i = R[i] = R[R[i]]; return i }, tie = (p, q) => { p = root(p); q = root(q); if (p !== q) R[Math.max(p, q)] = Math.min(p, q) }, id = i => MAXC + Math.min(net[i], n - 1);
      for (let i = 0; i < NN; i++) if (a[i] && road[i]) tie(id(i), comp[cellNode[i]]); for (const b of this.buildings.values()) { let t = -1; for (let z = b.z; z < b.z + b.d && t < 0; z++) for (let x = b.x; x < b.x + b.w; x++) if (own(b, x, z)) if (a[ix(x, z)]) { t = id(ix(x, z)); break } if (t >= 0 && b._k >= 0) tie(t, b._k); b[f] = t >= 0 ? t : b._k }
      for (const b of this.buildings.values()) if (b[f] >= 0) b[f] = root(b[f]); return i => root(i) },
    _remask() { const w = this.wire; w.fill(0); let n = 0; for (const [a, b] of this.spans) for (const i of trace(a, b)) if (!w[i]) { w[i] = 1; n++ } for (let i = 0; i < NN; i++) if (this.pyl[i]) { if (!w[i]) n++; w[i] = 2 } this.nWire = n; let p = 0; for (let i = 0; i < NN; i++) p += this.pipe[i]; this.nPipe = p; this._ln = this._cd = true; this.lineV++ },

    /* ── 拉線 ── */
    _stand(i) { return this.pyl[i] ? 2 : this.road[i] || this.elev[i] || this.rl[i] || this.cellB[i] || this.terrain[i] === T.WATER || !this.isOwned(i % N, i / N | 0) ? 0 : 1 }, // 這格能不能立電塔（2＝已經有了）
    _wall(i) { return this.cellB[i] > 0 || !this.isOwned(i % N, i / N | 0) }, // 電線不能從這格上面過
    _wcost(i) { return this._wall(i) ? 0 : this.wire[i] ? .8 : this.road[i] ? 1.25 : this.terrain[i] === T.WATER ? 1.5 : this.terrain[i] ? 1.3 : this.zone[i] ? 2.6 : 1 },
    _feet(i) { // 從這裡拉線，第一座電塔可以立在哪些格子：點到房子就立在旁邊，點到路或水就找最近的空地
      const b = this.cellB[i] ? this.buildings.get(this.cellB[i]) : null, o = [], x0 = b ? b.x : i % N, z0 = b ? b.z : i / N | 0, x1 = b ? b.x + b.w - 1 : x0, z1 = b ? b.z + b.d - 1 : z0; if (!b && this._stand(i)) return [i];
      for (let r = 1; r < 3 && !o.length; r++) for (let z = z0 - r; z <= z1 + r; z++) for (let x = x0 - r; x <= x1 + r; x++) if ((x === x0 - r || x === x1 + r || z === z0 - r || z === z1 + r) && inMap(x, z) && this._stand(ix(x, z))) o.push(ix(x, z)); return o },
    _string(go) { // 一串格子拉直成幾段，每段隔幾格立一座電塔；拉不成回傳原因
      const nodes = [go[0]], edges = [], sum = [0]; if (!this._stand(go[0])) return '這裡沒地方立電塔'; for (let k = 1; k < go.length; k++) sum[k] = sum[k - 1] + this._wcost(go[k]) * (go[k] % N !== go[k - 1] % N && (go[k] / N | 0) !== (go[k - 1] / N | 0) ? 1.42 : 1);
      const line = (a, b) => { const p = trace(a, b); let s = 0; for (let k = 1; k < p.length; k++) { const c = this._wcost(p[k]); if (!c) return 1e9; s += c } return s * Math.hypot(a % N - b % N, (a / N | 0) - (b / N | 0)) / Math.max(1, p.length - 1) };
      const free = (a, b) => !trace(a, b).some(i => this._wall(i)), seg = (a, b) => { // 兩個轉折點之間立幾座電塔；中間每一小段也要通得過
        const p = trace(a, b), L = p.length - 1, n = Math.max(1, Math.ceil(L / SPAN)), o = [0]; for (let k = 1; k < n; k++) { const t = Math.round(L * k / n); for (const d of [0, 1, -1, 2, -2]) { const q = t + d, l = o.at(-1); if (q > l && q < L && q - l <= LONG && this._stand(p[q]) && free(p[l], p[q])) { o.push(q); break } } } return L - o.at(-1) <= LONG && free(p[o.at(-1)], p[L]) ? [...o, L].map(k => p[k]) : null };
      for (let i = 0; i < go.length - 1;) { let j = go.length - 1, q = null; for (; j > i; j--) if (this._stand(go[j]) && line(go[i], go[j]) <= (sum[j] - sum[i]) * 1.08 + .6 && (q = seg(go[i], go[j]))) break; if (!q) return `跨太遠了，中間要有地方立電塔（最多 ${LONG} 格）`; for (let k = 1; k < q.length; k++) { nodes.push(q[k]); edges.push([q[k - 1], q[k]]) } i = j }
      return { nodes, edges } },
    _planWire(x0, z0, x1, z1) {
      const o = { kind: 'wire', cost: 0, reason: '', cells: [], nodes: [], edges: [] }, say = s => { o.reason = o.reason || s }; if (!inMap(x0, z0) || !inMap(x1, z1)) { say('超出地圖'); return o }
      const s = ix(x0, z0), e = ix(x1, z1), all = trace(s, e), bad = t => { say(t); for (const i of all) o.cells.push({ x: i % N, z: i / N | 0, ok: false }); return o }, F = this._feet(s), G = s === e ? F : this._feet(e); if (!F.length || !G.length) return bad(all.some(i => !this.isOwned(i % N, i / N | 0)) ? '這塊地還沒買' : '這裡沒地方立電塔');
      // 拉向一整片房子時，碰到它的邊就接通了，不必穿進去
      const dist = (i, j) => Math.hypot(i % N - j % N, (i / N | 0) - (j / N | 0)), net = this.pnet, tn = this.own && (this.cellB[e] || this.zone[e]) && net[e] !== net[s] ? net[e] : -1, goal = new Set(G), hit = i => goal.has(i) || tn >= 0 && net[i] === tn && this._stand(i) > 0; let a = F[0], b = G[0], bd = 1e9; for (const p of F) for (const q of G) { const d = dist(p, q) + dist(p, e) * .01; if (d < bd) { bd = d; a = p; b = q } }
      let go = trace(a, b), k = go.findIndex(hit); if (k >= 0) go.length = k + 1; if (go.some((i, n) => this._wall(i) || this.zone[i] && n > 1 && n < go.length - 2)) go = this._way(i => F.includes(i), hit, i => this._wcost(i), true, i => Math.max(0, dist(i, e) - 14) * .8); if (!go) return bad(all.some(i => !this.isOwned(i % N, i / N | 0)) ? '中間有地還沒買' : '被擋住了，拉不過去');
      const q = this._string(go); if (typeof q === 'string') return bad(q); o.nodes = q.nodes; const have = new Set(this.spans.map(s => key(...s))), seen = new Set, put = i => { if (seen.has(i)) return; seen.add(i); if (!this.wire[i]) o.cost += LINES.wire.cost; o.cells.push({ x: i % N, z: i / N | 0, ok: true }) }; for (const i of q.nodes) put(i); for (const s of q.edges) { for (const i of trace(...s)) put(i); if (!have.has(key(...s))) { have.add(key(...s)); o.edges.push(s) } } return o },
    _planPipe(x0, z0, x1, z1) {
      const o = { kind: 'pipe', cost: 0, reason: '', cells: [] }, put = (x, z) => { if (!inMap(x, z)) return; const i = ix(x, z), ok = this.isOwned(x, z), wet = this.terrain[i] === T.WATER; if (!ok) o.reason = '這塊地還沒買'; else if (!this.pipe[i]) o.cost += LINES.pipe.cost * (wet ? WET : 1); o.cells.push({ x, z, ok, wet }) };
      let x = x0, z = z0; put(x, z); const gx = () => { while (x !== x1) { x += Math.sign(x1 - x); put(x, z) } }, gz = () => { while (z !== z1) { z += Math.sign(z1 - z); put(x, z) } }; if (Math.abs(x1 - x0) >= Math.abs(z1 - z0)) { gx(); gz() } else { gz(); gx() } return o },
    previewLine(kind, x0, z0, x1, z1) {
      const o = kind === 'wire' ? this._planWire(x0, z0, x1, z1) : this._planPipe(x0, z0, x1, z1); if (!o.reason && !this.sandbox && o.cost > 0 && this.stats.money - o.cost < -10000) o.reason = '錢不夠'; o.ok = !o.reason && o.cells.length > 0; if (o.ok) Object.assign(o, this._gain(kind, o)); return o },
    // 這條線畫下去，會多接上幾棟
    _gain(kind, o) {
      this._net(); this._nets(); const ex = this._ex1 = this._ex1 || new Uint8Array(NN); ex.fill(0); for (const c of o.cells) ex[ix(c.x, c.z)] = 1; let gain = 0, live = false, cut = 0; const B = this.buildings; if (!this.own) return { gain: -1, live: true };
      const uses = b => b.on && !(b._c && b._c.off);
      if (kind === 'wire') { const net = this._lb; this._powerNet(net, ex); const now = new Uint8Array(MAXK), then = new Uint8Array(MAXK); for (const b of B.values()) if (b._c && b._c.power) { now[b._kp] = 1; then[net[ix(b.x, b.z)]] = 1 } for (const b of B.values()) if (uses(b) && !now[b._kp] && then[net[ix(b.x, b.z)]]) gain++; live = !!then[net[ix(o.cells[0].x, o.cells[0].z)]] }
      else { const t = this._xw = this._xw || { id: new Int16Array(NN), w: new Int16Array(NN), s: new Int16Array(NN), wd: new Uint16Array(NN), sd: new Uint16Array(NN) }; this._waterNet(t, ex); const d = (b, a) => { let m = FAR; for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) if (own(b, x, z)) m = Math.min(m, a[ix(x, z)]); return m < DEAD }; for (const b of B.values()) { if (!uses(b)) continue; if (!d(b, this._wd2) && d(b, t.wd)) gain++; else if (b._Z && !d(b, this._sd2) && d(b, t.sd)) cut++ } const i = ix(o.cells[0].x, o.cells[0].z); live = t.wd[i] < DEAD || t.sd[i] < DEAD }
      return { gain, drain: cut, live } },
    buildLine(kind, x0, z0, x1, z1) {
      const p = this.previewLine(kind, x0, z0, x1, z1); if (!p.ok) return p; const e = kind === 'wire' ? this._layWire(p) : this._layPipe(p.cells.map(c => ix(c.x, c.z))); if (!e) return p; this._pay(p.cost); e.cost = p.cost; this._push(e); this._lineDone(kind, e); return p },
    _layWire(p) {
      const e = { t: 'wire', label: LINES.wire.name, addN: [], addE: [], delN: [], delE: [], zo: [], tr: [] }; for (const i of p.nodes) if (!this.pyl[i]) { this.pyl[i] = 1; e.addN.push(i); if (this.trees[i]) { e.tr.push([i, this.trees[i]]); this.trees[i] = 0 } } for (const s of p.edges) { this.spans.push(s); e.addE.push(s) } if (!e.addN.length && !e.addE.length) return null;
      for (const s of [...p.edges, ...e.addN.map(i => [i, i])]) for (const i of trace(...s)) if (this.zone[i] && !this.cellB[i]) { e.zo.push([i, this.zone[i]]); this.zone[i] = 0 } return e },
    _layPipe(c) { const e = { t: 'pipe', label: LINES.pipe.name, add: [], del: [], cost: 0 }; for (const i of c) if (!this.pipe[i]) { this.pipe[i] = 1; e.add.push(i) } return e.add.length ? e : null },
    _lineDone(kind, e) { this._remask(); this._nets(); this.emit('line', { kind }); if (e?.tr?.length) { this._ad = true; this.emit('trees', { cells: this._cells(e.tr.map(q => q[0])) }) } if (e?.zo?.length) this.emit('zone', { cells: this._cells(e.zo.map(q => q[0])) }) },

    /* ── 拆線 ── */
    previewCut(kind, x0, z0, x1, z1) {
      const X0 = Math.min(x0, x1), X1 = Math.max(x0, x1), Z0 = Math.min(z0, z1), Z1 = Math.max(z0, z1), inn = i => { const x = i % N, z = i / N | 0; return x >= X0 && x <= X1 && z >= Z0 && z <= Z1 }, o = { kind, cells: [], cost: 0, refund: 0, reason: '', nodes: [], edges: [] };
      if (kind === 'pipe') { for (let z = Math.max(0, Z0); z <= Math.min(N - 1, Z1); z++) for (let x = Math.max(0, X0); x <= Math.min(N - 1, X1); x++) if (this.pipe[ix(x, z)]) { o.cells.push({ x, z, ok: true }); o.refund += LINES.pipe.cost * .2 } }
      else { const near = this._la; near.fill(0); o.edges = this.spans.filter(s => trace(...s).some(inn)); const cut = new Set(o.edges), deg = new Map; for (const s of this.spans) if (!cut.has(s)) for (const i of s) deg.set(i, 1); const gone = new Set; for (const s of o.edges) for (const i of s) if (!deg.has(i)) gone.add(i); for (let i = 0; i < NN; i++) if (this.pyl[i] && inn(i) && !deg.has(i)) gone.add(i); o.nodes = [...gone]; const seen = new Set(o.nodes); for (const s of o.edges) for (const i of trace(...s)) seen.add(i); for (const i of seen) o.cells.push({ x: i % N, z: i / N | 0, ok: true }); o.refund = o.cells.length * LINES.wire.cost * .2 }
      o.refund = Math.round(o.refund); o.ok = o.cells.length > 0; if (!o.ok) o.reason = kind === 'pipe' ? '這裡沒有水管' : '這裡沒有電線'; return o },
    cutLine(kind, x0, z0, x1, z1) {
      const p = this.previewCut(kind, x0, z0, x1, z1); if (!p.ok) return p; let e; if (kind === 'pipe') { e = { t: 'pipe', label: '拆水管', add: [], del: p.cells.map(c => ix(c.x, c.z)), cost: -p.refund }; for (const i of e.del) this.pipe[i] = 0 } else { e = { t: 'wire', label: '拆電線', addN: [], addE: [], delN: p.nodes, delE: p.edges, zo: [], cost: -p.refund }; this._rip(p.nodes, p.edges) } this._pay(e.cost); this._push(e); this._lineDone(kind); return p },
    _rip(nodes, edges) { const k = new Set(edges.map(s => key(...s))); this.spans = this.spans.filter(s => !k.has(key(...s))); for (const i of nodes) this.pyl[i] = 0 },
    _pylonsIn(cells) { // 這些電塔拆掉時，連著的線和落單的塔一起算
      const s = new Set(cells), edges = this.spans.filter(e => s.has(e[0]) || s.has(e[1])), cut = new Set(edges), left = new Set; for (const e of this.spans) if (!cut.has(e)) { left.add(e[0]); left.add(e[1]) } for (const e of edges) for (const i of e) if (!left.has(i)) s.add(i); return { nodes: [...s], edges } },
    _undoLine(e) {
      const zc = [], tc = []; let n = 0, done = 0; if (e.t === 'pipe') { for (const i of e.add) { n++; if (this.pipe[i]) { this.pipe[i] = 0; done++ } } for (const i of e.del) { n++; if (!this.pipe[i]) { this.pipe[i] = 1; done++ } } }
      else { n = e.addN.length + e.addE.length + e.delN.length + e.delE.length; const k = new Set(this.spans.map(s => key(...s))); for (const s of e.addE) if (k.has(key(...s))) done++; this._rip([], e.addE); const used = new Set(this.spans.flat()); for (const i of e.addN) if (this.pyl[i] && !used.has(i)) { this.pyl[i] = 0; done++ } for (const [i, t] of e.tr || []) if (!this.trees[i] && !this.road[i] && !this.cellB[i] && !this.pyl[i]) { this.trees[i] = t; tc.push(i) } for (const [i, z] of e.zo) if (!this.zone[i] && !this.road[i] && !this.cellB[i]) { this.zone[i] = z; zc.push(i) }
        for (const i of e.delN) if (!this.pyl[i] && !this.cellB[i] && !this.road[i]) { this.pyl[i] = 1; done++ } for (const s of e.delE) if (this.pyl[s[0]] && this.pyl[s[1]] && !trace(...s).some(i => this.cellB[i])) { this.spans.push(s); done++; for (const i of trace(...s)) if (this.zone[i] && !this.cellB[i]) { this.zone[i] = 0; zc.push(i) } } }
      this._lineDone(e.t); return { n, done, zc, tc } },

    /* ── 幫我接：沿道路埋水管、挑近路立電塔 ── */
    _way(from, to, cost, diag, guess) { // 從 from 出發找最近的 to；cost 回傳 0 表示過不去；guess 是離終點至少還要多少
      const D = this._wy = this._wy || new Float64Array(NN), F = this._wf = this._wf || new Int32Array(NN), H = []; D.fill(1e9); const push = (d, i) => { H.push([d, i]); let k = H.length - 1; while (k) { const p = k - 1 >> 1; if (H[p][0] <= H[k][0]) break; [H[p], H[k]] = [H[k], H[p]]; k = p } }, pop = () => { const t = H[0], e = H.pop(); if (H.length) { H[0] = e; let k = 0; for (; ;) { let c = 2 * k + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[k][0] <= H[c][0]) break; [H[c], H[k]] = [H[k], H[c]]; k = c } } return t };
      const g = guess || (() => 0); for (let i = 0; i < NN; i++) if (from(i)) { D[i] = 0; F[i] = -1; push(g(i), i) }
      while (H.length) { const [f, i] = pop(), d = D[i]; if (f > d + g(i) + 1e-6) continue; if (to(i)) { const o = []; for (let j = i; j >= 0; j = F[j]) o.push(j); return o.reverse() } const x = i % N, z = i / N | 0; for (let k = 0; k < (diag ? 8 : 4); k++) { const dx = k < 4 ? D4[k][0] : k & 1 ? 1 : -1, dz = k < 4 ? D4[k][1] : k & 2 ? 1 : -1, X = x + dx, Z = z + dz; if (!inMap(X, Z)) continue; const j = ix(X, Z), c = cost(j); if (!c) continue; const v = d + c * (k < 4 ? 1 : 1.414); if (v < D[j] - 1e-6) { D[j] = v; F[j] = i; push(v + g(j), j) } } } return null },
    _thirsty() { const o = []; for (const b of this.buildings.values()) if (b._Z || !b._c.off && !b._c.water && !b._c.sewage) o.push(b); return o },
    autoPipe() { // 回傳新的水管格
      const own = i => this.isOwned(i % N, i / N | 0), { pipe, road, cellB, terrain } = this, net = new Uint8Array(NN), cov = new Uint8Array(NN), add = [], src = [...this.buildings.values()].filter(b => b._c && (b._c.water || b._c.sewage)); if (!src.length) return add;
      const ring = b => { const o = []; for (let z = b.z - 1; z <= b.z + b.d; z++) for (let x = b.x - 1; x <= b.x + b.w; x++) if (inMap(x, z)) o.push(ix(x, z)); return o }, id = new Int16Array(NN), a = this._la, mark = () => { for (let i = 0; i < NN; i++) a[i] = pipe[i] || net[i] === 2 ? 1 : 0; for (const b of src) for (const i of ring(b)) a[i] = 1; return this._flood(a, id) };
      const cost = i => !own(i) ? 0 : pipe[i] ? .05 : terrain[i] === T.WATER ? 6 : cellB[i] ? 3.4 : road[i] === 3 ? 1.6 : road[i] ? 1 : 2.1, put = w => { for (const i of w) if (!pipe[i] && !a[i]) { net[i] = 2; add.push(i) } };
      mark(); const main = () => id[ix(src[0].x, src[0].z)], stuck = new Set; // 先把所有水設施和已經埋好的水管接成一套
      for (let t = 0; t < 200; t++) { const m = main(), w = this._way(i => a[i] && id[i] === m, i => a[i] && id[i] !== m && !stuck.has(i), cost); if (!w) break; const n0 = add.length; put(w); if (add.length === n0) stuck.add(w.at(-1)); mark() }
      const m = main(), stamp = i => { const x = i % N, z = i / N | 0; for (const [dx, dz] of DISC) if (inMap(x + dx, z + dz)) cov[ix(x + dx, z + dz)] = 1 }; for (let i = 0; i < NN; i++) if (a[i] && id[i] === m) { net[i] = net[i] || 1; stamp(i) }
      const cells = b => b.id ? this._cellsOf(b) : [ix(b.x, b.z)]; let dry = this._thirsty().filter(b => !cells(b).some(i => cov[i])); for (let i = 0; i < NN; i++) if (this.zone[i] && !cellB[i] && !cov[i] && own(i)) dry.push({ x: i % N, z: i / N | 0, w: 1, d: 1 }); // 還空著的分區也先接好
      for (let t = 0; t < 900 && dry.length; t++) { const want = this._lb; want.fill(0); for (const b of dry) { const x = b.x + (b.w >> 1), z = b.z + (b.d >> 1); for (const [dx, dz, d] of DISC) if (d < 14 && inMap(x + dx, z + dz)) want[ix(x + dx, z + dz)] = 1 } const w = this._way(i => net[i], i => want[i] && own(i), cost); if (!w) break; for (const i of w) if (!net[i]) { net[i] = 2; if (!pipe[i]) add.push(i); stamp(i) } const n = dry.length; dry = dry.filter(b => !cells(b).some(i => cov[i])); if (dry.length === n) break } return add },
    autoWire() { // 把每一片沒接在一起的地方連成一個電網；回傳要立的電塔和線
      const nodes = [], edges = [], net = new Int16Array(NN), ex = new Uint8Array(NN), dead = new Set, use = b => b._Z || b._c.power || !b._c.off, was = this.pyl.slice();
      for (let t = 0; t < 120; t++) { this._powerNet(net, ex); const w = new Float32Array(MAXK), pw = new Uint8Array(MAXK); for (const b of this.buildings.values()) if (use(b)) { const k = net[ix(b.x, b.z)]; w[k] += b._a + (b._c && b._c.power ? 1e4 : 0); if (b._c && b._c.power) pw[k] = 1 } for (let i = 0; i < NN; i++) if (this.zone[i] && net[i] >= 0) w[net[i]] += .01; let m = -1; for (let k = 0; k < MAXK; k++) if (pw[k] && (m < 0 || w[k] > w[m])) m = k; if (m < 0) break;
        const go = this._way(i => net[i] === m && this._stand(i) > 0, i => net[i] >= 0 && net[i] !== m && w[net[i]] > 0 && !dead.has(i) && this._stand(i) > 0, i => this._wcost(i), true); if (!go) break; const q = this._string(go), z = go.at(-1); if (typeof q === 'string') { for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (inMap(z % N + a, (z / N | 0) + b)) dead.add(ix(z % N + a, (z / N | 0) + b)); if (dead.size > 200) break; continue }
        for (const i of q.nodes) { if (!was[i] && !nodes.includes(i)) nodes.push(i); this.pyl[i] = 1; ex[i] = 1 } for (const s of q.edges) { edges.push(s); for (const i of trace(...s)) ex[i] = 1 } }
      this.pyl.set(was); const have = new Set(this.spans.map(s => key(...s))); return { nodes, edges: edges.filter(s => !have.has(key(...s)) && have.add(key(...s))) } },
    autoLine(kind, free) {
      this._net(); const B = [...this.buildings.values()]; if (kind === 'wire') { if (!B.some(b => b._c && b._c.power)) return { ok: false, reason: '還沒有電廠，先蓋一座' }; const p = this.autoWire(); if (!p.nodes.length && !p.edges.length) return { ok: false, reason: '都接好了' }; const seen = new Set; for (const s of [...p.edges, ...p.nodes.map(i => [i, i])]) for (const i of trace(...s)) if (!this.wire[i]) seen.add(i); const cost = free ? 0 : seen.size * LINES.wire.cost; if (!free && !this.sandbox && this.stats.money - cost < -10000) return { ok: false, cost, reason: `錢不夠，要 ${fmt(cost)}` }; const e = this._layWire(p); if (!e) return { ok: false, reason: '都接好了' }; this._pay(cost); e.cost = cost; if (!free) this._push(e); this._lineDone('wire', e); return { ok: true, cost, text: `電線接好了，花了 ${fmt(cost)}` } }
      if (!B.some(b => b._c && (b._c.water || b._c.sewage))) return { ok: false, reason: '還沒有抽水站或配水塔，先蓋一座' }; const add = this.autoPipe(), cost = free ? 0 : add.reduce((s, i) => s + LINES.pipe.cost * (this.terrain[i] === T.WATER ? WET : 1), 0); if (!add.length) return { ok: false, reason: '都接好了' }; if (!free && !this.sandbox && this.stats.money - cost < -10000) return { ok: false, cost, reason: `錢不夠，要 ${fmt(cost)}` }; const e = this._layPipe(add); if (!e) return { ok: false, reason: '都接好了' }; this._pay(cost); e.cost = cost; if (!free) this._push(e); this._lineDone('pipe', e); return { ok: true, cost, text: `水管接好了，花了 ${fmt(cost)}` } },
    setOwn(v) { // 切換玩法。改成自己拉時，先沿著現有道路免費鋪好，城市不會突然停水停電
      v = !!v; if (v === this.own) return; this.own = v; this._ln = true; this._net(); this._nets(); if (v) { this.autoLine('pipe', true); this.autoLine('wire', true) } this._undo = this._undo.filter(e => e.t !== 'wire' && e.t !== 'pipe'); this._ln = true; this._nets(); this._lists(); this._utility(); this.lineV++; this.emit('line', { kind: 'all' }) },
    linked(k) { // 有沒有任何一片分區真的接到電／水／排水（導覽用）
      const S = [...this.buildings.values()].filter(b => b._c && (k === 'power' ? b._c.power : k === 'water' ? b._c.water : b._c.sewage)); if (!S.length) return false; if (!this.own) return true; this._net(); this._nets(); const ids = new Set(S.map(b => k === 'power' ? b._kp : b._kc)), net = k === 'power' ? this.pnet : k === 'water' ? this.wnet : this.snet; for (let i = 0; i < NN; i++) if (this.zone[i] && ids.has(net[i])) return true; return false },

    _feeds(b, k) { // 這座設施有沒有真的送到別人家；城裡還沒有房子時不算問題
      let any = false; for (const v of this.buildings.values()) { if (v === b || v._c && (v._c.power || v._c.water || v._c.sewage)) continue; any = true; if (k === 'power' ? v._kp === b._kp : (b._c.water ? v._kw : v._ks) === b._kc) return true } return !any },

    /* ── 說明文字 ── */
    // 停電停水的原因：沒接到，還是不夠用
    _utilWhy(b, f) {
      const g = this._grid, own = this.own; if (f === FLAG.POWER && b._tp > this.day) return `停電，颱風吹斷線路，再 ${b._tp - this.day} 天修好`; if (f === FLAG.POWER) return !own ? this.stats.power.cap ? '停電，電不夠用' : '停電，還沒有電廠' : g.pc[b._kp] > 0 ? '停電，電不夠用' : this.stats.power.cap ? '沒接到電，要拉電線過來' : '沒有電，還沒蓋電廠';
      if (f === FLAG.WATER) return !own ? this.stats.water.cap ? '停水，水不夠用' : '停水，還沒有水源' : b._kw < 0 ? '附近沒有水管' : g.wc[b._kw] > 0 ? '停水，水不夠用' : '水管沒接到抽水站或水塔'; return !own ? '污水排不掉' : b._ks < 0 ? '附近沒有水管可以排污水' : g.sc[b._ks] > 0 ? '污水太多，處理不完' : '水管沒接到排污站' },
    _lineAdvice(add) {
      if (!this.own) return; const g = this._grid, S = this.stats, top = f => { let n = 0, m = null; for (const b of this._L) if (b.progress === 1 && !(b.flags & FLAG.ABANDON) && f(b)) { n++; if (!m || b._a > m._a || b._a === m._a && b._Z && !m._Z) m = b } return [n, m] }, bad = S.pop > 60 ? 'bad' : 'warn', uses = b => b.on && !(b._c && b._c.off);
      if (S.power.cap) { const [n, b] = top(b => uses(b) && !(g.pc[b._kp] > 0)); if (n) add(91.5, 'wire', bad, `${n} 棟建築還沒接到電，從電廠拉電線過去`, b.x, b.z, { fn: 'autoLine', args: ['wire'], label: '幫我接' }) }
      if (S.water.cap) { const [n, b] = top(b => uses(b) && !(g.wc[b._kw] > 0)); if (n) add(89.5, 'pipe', bad, `${n} 棟建築還沒有自來水，把水管拉到附近`, b.x, b.z, { fn: 'autoLine', args: ['pipe'], label: '幫我接' }) }
      if (S.sewage.cap) { const [n, b] = top(b => b._Z && uses(b) && !(g.sc[b._ks] > 0)); if (n && !(S.water.cap && !(g.wc[b._kw] > 0))) add(79.5, 'drain', 'warn', `${n} 棟建築的污水沒有出路，把水管接到排污站`, b.x, b.z, { fn: 'autoLine', args: ['pipe'], label: '幫我接' }) } },
    _lineSave() { const o = {}; if (this.own) o.own = 1; if (this.nPipe) { const c = []; for (let i = 0; i < NN; i++) if (this.pipe[i]) c.push(i); o.pipe = b64(c) } const y = []; for (let i = 0; i < NN; i++) if (this.pyl[i]) y.push(i); if (y.length) { o.pyl = b64(y); o.span = b64(this.spans.flat()) } return o },
    _lineLoad(j) { this.own = !!j.own; for (const i of unb64(j.pipe)) if (i < NN) this.pipe[i] = 1; for (const i of unb64(j.pyl)) if (i < NN) this.pyl[i] = 1; const s = unb64(j.span); for (let k = 0; k + 1 < s.length; k += 2) this.spans.push([s[k], s[k + 1]]); this._remask() },

    /* ── 水邊 ── */
    waterSides(x, z, w, d) { const n = [0, 0, 0, 0], t = (a, b) => inMap(a, b) && this.terrain[ix(a, b)] === T.WATER ? 1 : 0; for (let i = 0; i < w; i++) { n[0] += t(x + i, z + d); n[2] += t(x + i, z - 1) } for (let i = 0; i < d; i++) { n[1] += t(x + w, z + i); n[3] += t(x - 1, z + i) } return n }, // 四面各有幾格是水，順序同 rot
    shoreRot(x, z, w, d, rot = 0, key) { if (key && CAT[key]?.boat) { const r = this.berthRot(x, z, w, d, rot); if (r >= 0) return r } const n = this.waterSides(x, z, w, d), v = r => n[r + 2 & 3]; let b = rot; if (!v(rot)) for (let k = 0; k < 4; k++) if ((w === d || !((k ^ rot) & 1)) && v(k) > v(b)) b = k; return b }, // 背面朝水；原本就朝水的不動
    _shoreWarn(c, x, z, w, d) { // 抽水站放在髒水裡、排污站放在抽水站上游，先提醒
      const at = { x, z, w, d }; if (c.water) return !c.clean && this._taint(at) > .2 ? '這裡的水被污染了，往上游放' : ''; if (c.swim) return this._taint(at) > .2 ? '這裡的水很髒，沒有人想下去' : ''; if (!c.sewage) return ''; let near = null; for (const b of this.buildings.values()) if (b._c && b._c.shore && (b._c.water && !b._c.clean || b._c.swim)) (near ||= []).push(b); if (!near) return ''; const t = this._xs = this._xs || new Float32Array(NN); this._spread(t, [at], () => c.spill ?? 1); const h = near.find(b => this._taint(b, t) > .2 && this._taint(b) <= .2); return !h ? '' : h._c.swim ? '會弄髒海水浴場，離遠一點放' : '會弄髒下游的抽水站，往下游放' },
    shoreSpots(key) { // 還能蓋的岸邊（回傳會用到的格子）
      const c = CAT[key], o = new Uint8Array(NN), seen = new Set, out = []; if (!c || !c.shore) return out; for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const i = ix(x, z); if (this.terrain[i] || this.road[i] || this.elev[i] || this.rl[i] || this.cellB[i] || !this.isOwned(x, z) || !D4.some(([a, b]) => inMap(x + a, z + b) && this.terrain[ix(x + a, z + b)] === T.WATER)) continue;
        for (let r = 0; r < (c.w === c.d ? 1 : 4); r++) { const w = r & 1 ? c.d : c.w, d = r & 1 ? c.w : c.d; for (let b = z - d + 1; b <= z; b++) for (let a = x - w + 1; a <= x; a++) { const k = (b * 200 + a) * 4 + r; if (seen.has(k)) continue; seen.add(k); if (this._site(c, a, b, w, d, r).reason) continue; for (let q = b; q < b + d; q++) for (let p = a; p < a + w; p++) o[ix(p, q)] = 1 } } }
      for (let i = 0; i < NN; i++) if (o[i]) out.push(i); return out },

    /* ── 搬家 ── */
    previewMove(id, x, z, rot, over) {
      const b = this.buildings.get(id); if (!b) return { ok: false, cost: 0, reason: '找不到這棟建築', cells: [], w: 1, d: 1 }; rot = (rot ?? b.rot) & 3; const c = b._c, fw = b.rot & 1 ? b.d : b.w, fd = b.rot & 1 ? b.w : b.d, w = rot & 1 ? fd : fw, d = rot & 1 ? fw : fd, old = over && c ? [] : null, s = this._site(c, x, z, w, d, rot, b, old), q = this._raze(old, s.cells), cost = (c ? Math.max(100, Math.round(c.cost * .2 / 10) * 10) : 60 * b._a) + (q ? q.cost - q.refund : 0), o = { cost, over: q, cells: s.cells, w, d, warn: s.warn || (c && c.shore && !s.reason ? this._shoreWarn(c, x, z, w, d) : ''), same: x === b.x && z === b.z && rot === b.rot }; let reason = o.same ? '還在原地' : s.reason;
      if (b.flags & FLAG.FIRE) reason = '正在失火，先等火撲滅'; else if (!reason && !this.sandbox && this.stats.money < cost) reason = `錢不夠，還差 ${fmt(cost - this.stats.money)}`; o.reason = reason; o.ok = !reason; return o },
    move(id, x, z, rot, over) {
      const p = this.previewMove(id, x, z, rot, over); if (!p.ok) return p; const gone = this._clear(p.over), b = this.buildings.get(id), from = { x: b.x, z: b.z, w: b.w, d: b.d, rot: b.rot }, to = { x, z, w: p.w, d: p.d, rot: b._c && b._c.shore ? this.shoreRot(x, z, p.w, p.d, rot & 3, b.type) : rot & 3 }, ch = []; for (const c of p.cells) { const i = ix(c.x, c.z); if (this.cellB[i] !== id) ch.push([i, this.zone[i], this.trees[i]]) }
      this._shift(b, to); const tr = [], id2 = b._Z ? b._Z.id : 0; for (const [i, zo, t] of ch) { if (t && !this.terrain[i]) { this.trees[i] = 0; tr.push(i) } this.zone[i] = id2 } this._pay(p.cost); this._push({ t: 'move', label: '搬移' + this._title(b), id, from, to, ...(b.cut ? { cut: b.cut } : 0), ch, cost: p.cost, gone }); if (tr.length) { this._ad = true; this.emit('trees', { cells: this._cells(tr) }) } this.emit('zone', { cells: p.cells }); this.emit('move', { b, from }); p.id = id; return p },
    _shift(b, q) { for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) if (own(b, x, z)) if (this.cellB[ix(x, z)] === b.id) this.cellB[ix(x, z)] = 0; if (b._c) this._dirty(b); Object.assign(b, q); for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) if (own(b, x, z)) this.cellB[ix(x, z)] = b.id; this._net(); this._access(b); this._cd = this._ln = true; if (b._c) this._dirty(b); this._burn = undefined },
    _undoMove(e) {
      const b = this.buildings.get(e.id), zc = [], tc = []; if (!b || b.x !== e.to.x || b.z !== e.to.z || b.rot !== e.to.rot || b.w !== e.to.w || b.d !== e.to.d || (b.cut || 0) !== (e.cut || 0)) return { n: 1, done: 0, zc, tc }; const f = e.from; const g = { ...f, cut: b.cut }; for (let z = f.z; z < f.z + f.d; z++) for (let x = f.x; x < f.x + f.w; x++) { if (!own(g, x, z)) continue; const i = ix(x, z); if (this.cellB[i] && this.cellB[i] !== b.id || this.road[i] || this.elev[i] || this.wire[i]) return { n: 1, done: 0, zc, tc } }
      this._shift(b, f); for (const [i, zo, t] of e.ch) if (!this.cellB[i] && !this.road[i] && !this.wire[i]) { this.zone[i] = zo; zc.push(i); if (t) { this.trees[i] = t; tc.push(i) } } this.emit('move', { b, from: e.to }); return { n: 1, done: 1, zc, tc } } };
  for (const k in P) Object.defineProperty(Sim.prototype, k, { value: P[k], writable: true, configurable: true }) }
