// 高架捷運與高架鐵路：每一格記軌道往哪幾個方向接（sim.rails[種類]），車站另外記在 sim.stops。
// 拉的時候會自己接上附近的軌道、自己設站、自己分出行車路線。只跟軌道有關：沒有軌道的城市完全不受影響。
import { N, T, RAILS, RAILC, MILESTONES, CAT, ix, inMap } from './data.js';
import { nb } from './sim-elev.js';
const NN = N * N, ON = 128, none = () => { }, fmt = v => Math.round(v).toLocaleString('en-US'), r2 = v => Math.round(v), clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const bits = v => (v & 1) + (v >> 1 & 1) + (v >> 2 & 1) + (v >> 3 & 1); // 接了幾個方向（位元 0–3：+z、+x、−z、−x）
export const axis = v => (v & 15) === 5 ? 0 : (v & 15) === 10 ? 1 : -1; // 直的一格：0 沿 z、1 沿 x；轉彎、岔路、盡頭是 -1
const dirOf = (i, j) => j - i === N ? 0 : j - i === 1 ? 1 : i - j === N ? 2 : 3, BRIDGE = 1.5, XFER = 4; // 水上的造價倍數；兩種車站隔幾格以內可以轉乘
const SITE = new Set(['health', 'edu', 'park', 'land']), PLAIN = new Set(['clinic', 'care', 'kinder', 'elem', 'junior', 'pocket', 'park', 'play', 'court', 'garden', 'dog', 'skate', 'fount', 'tudi']); // 哪些設施的名字可以當站名
const NAMES = '木棉、鳳凰、榕蔭、白鷺、荷塘、星光、晴川、雲橋、松風、月河、海音、山嵐、春櫻、金穗、紅瓦、青石、水車、風鈴、桂花、石榴、蓮霧、芒草、螢火、藍灣、星河、楓香、欒樹、含笑、流蘇、茉莉、夕照、長堤、渡口、磨坊、古井、書街、花市、南風、北辰、東籬、綠野、銀杏、曉市、雨豆、相思、柳岸、鵲橋、稻香、麥田、竹屋、茶園、柑園、梅林、桃源、杏花、雲影、霞光、潮汐、貝殼、漁火'.split('、');

export function mixRail(S) {
  Object.assign(S.prototype, {
    _initRail() { this.rails = [new Uint8Array(NN), new Uint8Array(NN)]; this.rl = new Uint8Array(NN); this.stAt = new Uint16Array(NN); this.stops = []; this.sNext = 1; this.nRail = 0; this.rV = 0; this._railUp = 0; this.covR = []; this.fare = 0; this.riders = 0 },
    // 軌道或車站有變動：重算哪一格上面有軌道、車站佔哪幾格、維護費
    _railDone() {
      const { rails: [a, b], rl, stAt } = this; let n = 0, up = 0; for (let i = 0; i < NN; i++) { rl[i] = (a[i] ? 1 : 0) | (b[i] ? 2 : 0); if (rl[i]) for (let k = 0; k < 2; k++) if (rl[i] >> k & 1) { n++; up += RAILS[k].upkeep * (this.terrain[i] === T.WATER ? BRIDGE : 1) } }
      stAt.fill(0); for (const s of this.stops) { for (const i of this.stopCells(s)) stAt[i] = s.id; up += RAILS[s.k].stopUp } this.nRail = n; this._railUp = up; this.rV++; this._cd = this._ln = true; if (!this._cp.includes('metro')) this._cp.push('metro'); if (!n) { this.covR = []; this.fare = this.riders = 0 } },
    stopCells(s) { const h = RAILS[s.k].half, d = s.ax ? 1 : N, o = []; for (let q = -h; q <= h; q++) o.push(s.i + d * q); return o },
    stopOf(i) { const id = this.stAt[i]; return id ? this.stops.find(s => s.id === id) : null },

    // ── 這一格能不能架軌道。ax：走向（0 沿 z、1 沿 x、-1 轉彎或岔路）；old：會拆到的房子收在這裡 ──
    _railCell(k, i, ax, old, say) {
      const { terrain, elev } = this, no = s => { say(s); return false };
      if (terrain[i] === T.HILL) return no('軌道不能穿過山'); if (!this.isOwned(i % N, i / N | 0)) return no('這塊地還沒買');
      if (this.stAt[i]) return no('上面有車站，往旁邊挪一點'); const o = this.rails[1 - k][i]; if (o) { const e = axis(o); if (ax < 0 || e < 0 || e === ax) return no(`和${RAILS[1 - k].name}重疊了，要直直地跨過去`) }
      if (elev[i]) { let a = 0; for (let d = 0; d < 4; d++) { const j = nb(i, d); if (j >= 0 && elev[j] || this.foot[i] === d) a |= 1 << d } const e = axis(a); if (ax < 0 || e < 0 || e === ax) return no('要直直地跨過高架道路') }
      if (this.cellB[i] && !this._cover1(i, old, say)) return false; if (this.pyl[i]) return no('有電塔擋住'); return true },
    _railL(x0, z0, x1, z1, zf) { let x = x0, z = z0; const o = [ix(x, z)], gx = () => { while (x !== x1) { x += Math.sign(x1 - x); o.push(ix(x, z)) } }, gz = () => { while (z !== z1) { z += Math.sign(z1 - z); o.push(ix(x, z)) } }; if (zf) { gz(); gx() } else { gx(); gz() } return o },
    // 從 s（前一格是 prev）往外找最好接的目標，回傳要走的格子（含頭尾）。hit(i)：0 不是目標、1 中間、2 盡頭
    _railTie(k, s, prev, R, hit, skip) {
      const sx = s % N, sz = s / N | 0; let best = null, bs = 1e9; for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
        const n = Math.abs(dx) + Math.abs(dz), x = sx + dx, z = sz + dz; if (!n || n > R || !inMap(x, z)) continue; const t = ix(x, z), w = hit(t); if (!w) continue;
        for (const zf of dx && dz ? [0, 1] : [0]) {
          const q = this._railL(sx, sz, x, z, zf), old = []; let bad = false, turn = 0, pd = prev >= 0 ? dirOf(prev, s) : -1;
          for (let j = 0; j < q.length - 1 && !bad; j++) { const d = dirOf(q[j], q[j + 1]); if (pd >= 0 && d !== pd) { turn++; if (((d + 2) & 3) === pd) bad = true } if (j && (hit(q[j]) || skip?.has(q[j]) || this.rails[k][q[j]] || !this._railCell(k, q[j], d === pd ? d & 1 : -1, old, none))) bad = true; pd = d } if (bad) continue;
          if (w === 2) { const v = this.rails[k][t] & 15; if (v && !(v >> pd & 1)) turn++ } const sc = n + turn * .7 - (w === 2 ? 1.6 : 0) + (w === 1 && this.stAt[t] ? 1.2 : 0) + old.length * 1.2; if (sc < bs) { bs = sc; best = { q, sc, w, t } } } } return best },

    // ── 自動設站：壞掉的站往旁邊挪、盡頭補一站、中間隔一段放一站 ──
    // B：改好之後的軌道；touch：有變動的格子
    _railStops(k, B, touch) {
      const R = RAILS[k], h = R.half, L = this.stops.filter(s => s.k === k).map(s => ({ ...s })), at = new Map, put = s => { for (const i of this.stopCells(s)) at.set(i, s) }, off = s => { for (const i of this.stopCells(s)) if (at.get(i) === s) at.delete(i) }, out = { L, add: 0, move: 0, lost: 0, open: [] }; for (const s of L) put(s);
      const fits = (c, ax, me) => {
        if (ax < 0) return false; const s = ax ? 1 : N, w = ax ? 10 : 5, p = ax ? c % N : c / N | 0, lo = ax ? 8 : 4, hi = ax ? 2 : 1; if (p < h || p > N - 1 - h) return false;
        for (let q = -h; q <= h; q++) { const i = c + s * q, v = B[i] & 15; if (!B[i] || v & ~w || q > -h && !(v & lo) || q < h && !(v & hi) || this.terrain[i] || this.elev[i] || this.rails[1 - k][i]) return false; const o = at.get(i); if (o && o !== me) return false }
        for (const q of [-1, 1]) { const e = c + s * q * h, i = e + s * q, o = at.get(i); if (B[e] & (q < 0 ? lo : hi) && o && o !== me) return false } return true };
      const axOf = c => { const v = B[c] & 15; return v && !(v & ~5) ? 0 : v && !(v & ~10) ? 1 : -1 };
      for (const s of L.slice()) { if (fits(s.i, s.ax, s)) continue; off(s); let hit = -1; const near = B[s.i] ? [s.i] : this.stopCells(s).concat(this.stopCells({ ...s, i: s.i + (s.ax ? 1 : N) * (2 * h + 1) }), this.stopCells({ ...s, i: s.i - (s.ax ? 1 : N) * (2 * h + 1) })).filter(i => i >= 0 && i < NN && B[i]).slice(0, 1), seen = new Map(near.map(i => [i, 0])), q = [...near]; for (let a = 0; a < q.length && hit < 0; a++) { const c = q[a]; if (fits(c, axOf(c), s)) { hit = c; break } if (seen.get(c) > 6) break; for (let d = 0; d < 4; d++) if (B[c] >> d & 1) { const j = nb(c, d); if (!seen.has(j)) { seen.set(j, seen.get(c) + 1); q.push(j) } } } if (hit < 0) { L.splice(L.indexOf(s), 1); out.lost++ } else { s.i = hit; s.ax = axOf(hit); put(s); out.move++ } }
      for (const t of touch) { if (!B[t] || bits(B[t]) !== 1 || at.has(t)) continue; let c = t, d = [0, 1, 2, 3].find(q => B[t] >> q & 1), done = false; for (let n = 1; n <= h + 5; n++) { c = nb(c, d); if (c < 0 || !B[c]) break; const o = at.get(c); if (o) { /* 太短了放不下新的：把原來那一站移到新的盡頭 */ let e = t; const f = [0, 1, 2, 3].find(q => B[t] >> q & 1); for (let m = 0; m < h; m++) e = nb(e, f); off(o); const keep = o.i; if (fits(e, axOf(e), o)) { o.i = e; o.ax = axOf(e); out.move++; done = true } else o.i = keep; put(o); break } if (n >= h && fits(c, axOf(c))) { const s = { id: 0, k, i: c, ax: axOf(c), n: '' }; L.push(s); put(s); out.add++; done = true; break } const v = B[c] & 15 & ~(1 << ((d + 2) & 3)); if (bits(v) !== 1) break; d = [0, 1, 2, 3].find(q => v >> q & 1) } if (!done) out.open.push(t) }
      // 中間：離前後的站夠遠、旁邊有路的地方，挑人多的
      const D = new Int16Array(NN), G = Math.max(2 * h + 2, Math.round(R.gap * .72)), C = [...touch].filter(c => fits(c, axOf(c))), base = new Map; for (const c of C) { const v = this._stopWorth(k, c, axOf(c)); if (v >= 0) base.set(c, v) }
      while (base.size && L.length < 240) { D.fill(-1); const q = []; for (const s of L) { D[s.i] = 0; q.push(s.i) } for (let a = 0; a < q.length; a++) { const c = q[a]; for (let d = 0; d < 4; d++) if (B[c] >> d & 1) { const j = nb(c, d); if (D[j] < 0) { D[j] = D[c] + 1; q.push(j) } } }
        let b = -1, bv = -1; for (const [c, v] of base) { const e = D[c] < 0 ? 99 : D[c]; if (e < G || !fits(c, axOf(c))) { base.delete(c); continue } const sc = v + Math.min(e, R.gap) / R.gap; if (sc > bv) { bv = sc; b = c } } if (b < 0) break; const s = { id: 0, k, i: b, ax: axOf(b), n: '' }; L.push(s); put(s); out.add++; base.delete(b) }
      return out },
    // 在這裡設站好不好：附近的人和工作、能不能轉乘。旁邊沒有路就不行（-1）
    _stopWorth(k, c, ax) {
      if (this._stopRoad(k, c, ax) < 0) return -1; const x = c % N, z = c / N | 0; let m = 0; for (let b = -4; b < 5; b++) for (let a = -4; a < 5; a++) { if (!inMap(x + a, z + b)) continue; const o = this.buildings.get(this.cellB[ix(x + a, z + b)]); if (o) m += (o.pop + o.jobs) / o._a } let v = Math.min(1.6, m / 260); if (this.road[c]) v += .15;
      for (const s of this.stops) if (s.k !== k && Math.max(Math.abs(s.i % N - x), Math.abs((s.i / N | 0) - z)) < 6) { v += .8; break } for (const b of this._st?.metro || []) if (this._far(b, x, z) < 4) { v += .8; break } for (const b of this._st?.bus || []) if (this._far(b, x, z) < 4) { v += b._c.hub ? .6 : .25; break } return v },
    _far(b, x, z) { return Math.max(b.x - x, x - b.x - b.w + 1, b.z - z, z - b.z - b.d + 1, 0) }, // 一點離建築幾格
    _stopRoad(k, c, ax) { const h = RAILS[k].half, s = ax ? 1 : N, p = ax ? N : 1; for (let r = 0; r < 3; r++) for (let q = 0; q <= h; q++) for (const e of q ? [q, -q] : [0]) for (const f of r ? [r, -r] : [0]) { const x = c % N + (ax ? e : f), z = (c / N | 0) + (ax ? f : e); if (inMap(x, z)) { const j = c + s * e + p * f; if (this.road[j]) return j } } return -1 },

    // ── 預覽 ──
    _railPlan(k, P, over) {
      const R = RAILS[k], cur = this.rails[k], B = Uint8Array.from(cur), old = over ? [] : null, seqs = [P], ok = new Map, inP = new Set(P), L = P.length; let reason = '', bad = 0, cost = 0, nw = 0, br = 0; const say = s => { bad++; if (!reason) reason = s }, joined = new Set; this._lists(); const comp = this.railNet().cp[k];
      if (L > 1) { // 頭尾：附近有同一種軌道就接上去
        const near = a => { for (let j = 0; j < Math.min(L, R.snap + 1); j++) if (cur[P[a ? L - 1 - j : j]]) return true; return false }, hit = i => !cur[i] || inP.has(i) ? 0 : bits(cur[i]) < 2 ? 2 : 1;
        let ends = [0, 1].map(a => near(a) ? null : this._railTie(k, P[a ? L - 1 : 0], P[a ? L - 2 : 1], R.snap, hit, inP)); const [h, t] = ends; if (h && t && h.w === 1 && t.w === 1 && comp[h.t] === comp[t.t]) ends = [h.sc <= t.sc ? h : t]; /* 兩頭都只是靠近同一條線的中間：接一頭就好，不要變成並排的梯子 */ for (const o of ends) if (o) seqs.push(o.q);
        for (const q of seqs) for (const i of q) if (comp[i]) joined.add(comp[i]);
        // 別條線的盡頭剛好在旁邊：也接過來
        let n = 0; if (this.nRail) for (let i = 0; i < NN && n < 2; i++) if (cur[i] && bits(cur[i]) === 1 && comp[i] && !joined.has(comp[i])) { const d = [0, 1, 2, 3].find(q => cur[i] >> q & 1), q = this._railTie(k, i, nb(i, d), R.snap - 1, j => inP.has(j) ? j === P[0] || j === P[L - 1] ? 2 : 1 : 0); if (q) { seqs.push(q.q); joined.add(comp[i]); n++ } } }
      for (const q of seqs) for (let j = 0; j + 1 < q.length; j++) { const d = dirOf(q[j], q[j + 1]); B[q[j]] |= ON | 1 << d; B[q[j + 1]] |= ON | 1 << ((d + 2) & 3) }
      // 接好之後多出來、短得放不下車站的線頭：收掉
      const need = 2 * R.half + 1; let all = [...new Set([].concat(...seqs))], cut = 0; if (L > 1) { const Z = all.filter(i => bits(B[i]) > 2), was = new Set(Z.filter(i => B[i] !== cur[i])), del = []; for (const j of was) for (let d = 0; d < 4; d++) { if (!(B[j] >> d & 1) || bits(B[j]) < 3) continue; const o = []; let c = nb(j, d), p = d; while (o.length < need && bits(B[c]) === 2) { o.push(c); p = [0, 1, 2, 3].find(q => q !== ((p + 2) & 3) && B[c] >> q & 1); c = nb(c, p) } if (bits(B[c]) === 1 && o.length + 1 < need) { o.push(c); B[j] &= ~(1 << d); for (const i of o) { B[i] = 0; del.push(i) } } }
        if (del.length) { if (all.some(i => B[i] && !cur[i]) || !del.some(i => inP.has(i)) || all.some(i => B[i] && B[i] !== cur[i])) { cut = del.length; all = all.filter(i => B[i]) } else { for (const i of all) B[i] = cur[i]; for (const i of P) ok.set(i, false); say(`岔出去要 ${need} 格以上，才放得下車站`) } } }
      const touch = new Set(all.filter(i => B[i] !== cur[i])); if (cut) for (let i = 0; i < NN; i++) if (cur[i] && !B[i]) touch.add(i); for (const i of all) for (let d = 0; d < 4; d++) { const j = nb(i, d); if (j >= 0 && B[j] !== cur[j]) touch.add(j) }
      for (const i of all) { if (!touch.has(i)) { if (!ok.has(i)) ok.set(i, true); continue } const ax = axis(B[i]), fresh = !cur[i]; let g = true; const no = s => { g = false; say(s) }; if (!fresh) { if (ax < 0 && (this.elev[i] || this.rails[1 - k][i])) no('這裡上下還有別的路線，岔路要換個位置') } else { g = this._railCell(k, i, ax, old, no) && g; nw++; const wet = this.terrain[i] === T.WATER; if (wet) br++; cost += R.cost * (wet ? BRIDGE : 1) } ok.set(i, g) }
      let st = null; if (L < 2) say('按住拖曳，自動接線和設站'); else if (!touch.size) { if (!bad) say('這裡已經有軌道了') } else if (!bad) {
        st = this._railStops(k, B, touch); for (const t of st.open) { if (ok.has(t)) ok.set(t, false); say(this.terrain[t] ? '盡頭要在陸地上，才放得下車站' : `盡頭要有 ${need} 格直的，才放得下車站`) }
        if (!bad) { const seen = new Set, q = [all.find(i => B[i])]; seen.add(q[0]); for (let a = 0; a < q.length; a++) for (let d = 0; d < 4; d++) if (B[q[a]] >> d & 1) { const j = nb(q[a], d); if (!seen.has(j)) { seen.add(j); q.push(j) } } if (st.L.filter(s => seen.has(s.i)).length < 2) say(`太短了，至少要 ${need * 2 + 1} 格，才放得下兩站`) } cost += st.add * R.stop }
      return { k, B, all, ok, cost, old, st, reason, bad, nw, br, joined, seqs } },
    previewRail(type, x0, z0, x1, z1, over) {
      const R = RAILS.find(r => r.id === type); if (R.k < 0) return this.previewStop(x1, z1); const k = R.k, dx = Math.abs(x1 - x0), dz = Math.abs(z1 - z0), main = dx >= dz ? 0 : 1, lost = p => p.bad ? 1e3 + p.bad : (p.old ? p.old.reduce((s, b) => s + (b._c ? 12 : 1), 0) : 0) + (p.st ? p.st.move * 2 + p.st.lost * 4 : 0);
      if (!inMap(x0, z0) || !inMap(x1, z1)) return { ok: false, cost: 0, reason: '超出地圖', cells: [], rail: k + 1 }; let p = this._railPlan(k, this._railL(x0, z0, x1, z1, main), over); if (dx && dz) { const q = this._railPlan(k, this._railL(x0, z0, x1, z1, 1 - main), over); if (lost(q) + 1 < lost(p)) p = q }
      let { cost, reason, bad } = p, warn = ''; if (!this.unlocked(R.key)) { bad++; reason = `${MILESTONES[R.unlock].name}（${fmt(MILESTONES[R.unlock].pop)} 人）解鎖` }
      const stc = new Set; if (p.st) for (const s of p.st.L) { const o = this.stops.find(q => q.id === s.id && s.id); if (!o || o.i !== s.i) for (const i of this.stopCells(s)) stc.add(i) } const cells = [...new Set([...p.all, ...stc])].map(i => ({ x: i % N, z: i / N | 0, ok: p.ok.get(i) ?? true, bridge: this.terrain[i] === T.WATER, ...(this.cellB[i] && p.ok.get(i) ? { over: 1 } : 0), ...(stc.has(i) ? { st: 1 } : 0), v: p.B[i] & 15 }));
      const q = this._raze(p.old, cells); if (q) cost += q.cost - q.refund; if (!bad && !this.sandbox && cost > 0 && this.stats.money < cost) { bad++; reason = '錢不夠' }
      if (!bad && p.st) { const dry = p.st.L.filter(s => !s.id && this._stopRoad(k, s.i, s.ax) < 0).length; if (dry) warn = `有 ${dry} 站旁邊沒有路，乘客走不到` }
      const names = new Set; if (p.joined.size) for (const l of this.railNet().lines) if (l.k === k && p.joined.has(l.comp)) names.add(l.name); const join = p.joined.size ? names.size && names.size < 3 ? '接上' + [...names].join('、') : '接上原來的軌道' : '';
      return { ok: !bad && p.nw + p.all.length > 0, cost, reason, cells, over: q, warn, rail: k + 1, n: p.nw, ns: p.st ? p.st.add : 0, join, note: [p.st && p.st.add ? `${p.st.add} 站` : '', join].filter(Boolean).join('，'), p } },
    buildRail(type, x0, z0, x1, z1, over) {
      const R = RAILS.find(r => r.id === type); if (R.k < 0) return this.buildStop(x1, z1); const p = this.previewRail(type, x0, z0, x1, z1, over); if (!p.ok) return p; const { k, B, st } = p.p, cur = this.rails[k], ch = [], tr = [], zo = [], st0 = this.stops.map(s => ({ ...s })), nx = this.sNext, was = this._railSum(), gone = this._clear(p.over);
      for (let i = 0; i < NN; i++) { if (B[i] === cur[i]) continue; ch.push([k, i, cur[i], this.zone[i], this.trees[i]]); cur[i] = B[i]; if (this.zone[i]) { this.zone[i] = 0; zo.push(i) } if (this.trees[i]) { this.trees[i] = 0; tr.push(i) } }
      this.stops = [...this.stops.filter(s => s.k !== k), ...st.L]; this._stopNames(); this._pay(p.cost); this._push({ t: 'rail', label: R.name, cost: p.cost, ch, st0, nx, day: this.day, gone }); if (tr.length) this._ad = true; this._railDone(); this._railEmit(ch.map(c => c[1]), tr, zo); return { ...p, open: this._railNews(was) } },
    _railEmit(rc, tr, zo) { this.emit('road', { cells: this._cells(rc) }); if (tr.length) this.emit('trees', { cells: this._cells(tr) }); if (zo.length) this.emit('zone', { cells: this._cells(zo) }) },
    // 哪條線幾站；蓋好之後拿來說「紅線通車了」
    _railSum() { return new Map(this.railNet().lines.filter(l => l.on).map(l => [l.k * 100 + l.c, l.stops.length])) },
    _railNews(was) { const L = this.railNet().lines.filter(l => l.on), a = L.filter(l => !was.has(l.k * 100 + l.c)), b = L.filter(l => was.has(l.k * 100 + l.c) && was.get(l.k * 100 + l.c) !== l.stops.length); return a.length ? `${a.map(l => l.name).join('、')}通車了，共 ${a.reduce((s, l) => s + l.stops.length, 0)} 站` : b.length ? b.map(l => `${l.name}現在有 ${l.stops.length} 站`).join('，') : '' },

    // ── 車站：點軌道加一站，點車站拆掉 ──
    previewStop(x, z) {
      const say = s => ({ ok: false, cost: 0, reason: s, cells: inMap(x, z) ? [{ x, z, ok: false }] : [], stop: 1 }); if (!inMap(x, z)) return say('超出地圖'); let i = ix(x, z), b = 9; if (this.nRail && !this.rl[i]) for (let dz = -2; dz < 3; dz++) for (let dx = -2; dx < 3; dx++) { const e = dx * dx + dz * dz; if (inMap(x + dx, z + dz) && this.rl[ix(x + dx, z + dz)] && e < b) { b = e; i = ix(x + dx, z + dz) } } const s = this.stopOf(i); if (s) { const back = r2(RAILS[s.k].stop * .25); return { ok: true, cost: -back, refund: back, reason: '', cells: this.stopCells(s).map(j => ({ x: j % N, z: j / N | 0, ok: true, st: 1, cut: 1 })), stop: -1, s, note: `拆掉${s.n}站`, name: s.n } }
      if (!this.nRail) return say('先拉一條捷運或鐵路，再加車站'); if (!this.rl[i]) return say('點在軌道上，就會多一站');
      const ks = [0, 1].filter(k => this.rl[i] >> k & 1); let best = null; for (const k of ks) { const B = this.rails[k], seen = new Map([[i, 0]]), q = [i]; for (let a = 0; a < q.length; a++) { const c = q[a], n = seen.get(c), v = B[c] & 15, ax = v && !(v & ~5) ? 0 : v && !(v & ~10) ? 1 : -1; if (this._stopFits(k, c, ax)) { if (!best || n < best.n) best = { k, i: c, ax, n }; break } if (n > 2) break; for (let d = 0; d < 4; d++) if (B[c] >> d & 1) { const j = nb(c, d); if (!seen.has(j)) { seen.set(j, n + 1); q.push(j) } } } }
      if (!best) return say(this.elev[i] ? '下面是高架道路，車站要換個位置' : `這裡放不下車站，要 ${2 * RAILS[ks[0]].half + 1} 格直的，也不能緊貼別的車站`); const R = RAILS[best.k], cells = this.stopCells(best).map(j => ({ x: j % N, z: j / N | 0, ok: true, st: 1 })), poor = !this.sandbox && this.stats.money < R.stop, dry = this._stopRoad(best.k, best.i, best.ax) < 0; return { ok: !poor, cost: R.stop, reason: poor ? '錢不夠' : '', cells, stop: 1, s: best, warn: dry ? '旁邊沒有路，乘客走不到' : '', note: '多一站' } },
    _stopFits(k, c, ax) { if (ax < 0) return false; const h = RAILS[k].half, B = this.rails[k], s = ax ? 1 : N, w = ax ? 10 : 5, p = ax ? c % N : c / N | 0, lo = ax ? 8 : 4, hi = ax ? 2 : 1; if (p < h || p > N - 1 - h) return false; for (let q = -h; q <= h; q++) { const i = c + s * q, v = B[i] & 15; if (!v || v & ~w || q > -h && !(v & lo) || q < h && !(v & hi) || this.terrain[i] || this.elev[i] || this.rails[1 - k][i] || this.stAt[i]) return false } for (const q of [-1, 1]) { const e = c + s * q * h; if (B[e] & (q < 0 ? lo : hi) && this.stAt[e + s * q]) return false } return true },
    buildStop(x, z) {
      const p = this.previewStop(x, z); if (!p.ok) return p; const st0 = this.stops.map(s => ({ ...s })), nx = this.sNext, was = this._railSum(); if (p.stop < 0) this.stops = this.stops.filter(s => s.id !== p.s.id); else this.stops = [...this.stops, { id: 0, k: p.s.k, i: p.s.i, ax: p.s.ax, n: '' }]; this._stopNames(); this._pay(p.cost); this._push({ t: 'rail', label: p.stop < 0 ? '拆車站' : '車站', cost: p.cost, ch: [], st0, nx, day: this.day, gone: null }); this._railDone(); this._railEmit(p.cells.map(c => ix(c.x, c.z)), [], []); return { ...p, open: this._railNews(was) } },
    // 站名：附近有學校、公園、地標就用它的名字，沒有就挑一個好聽的
    _stopNames() {
      const used = new Set(this.stops.filter(s => s.id).map(s => s.n)); for (const s of this.stops) { if (s.id) continue; s.id = this.sNext++; const x = s.i % N, z = s.i / N | 0; let b = null, bd = 6; for (const o of this.buildings.values()) { if (!o._c || !SITE.has(o._c.cat) || PLAIN.has(o.type)) continue; const n = this._siteName(o), d = this._far(o, x, z) - (o._c.cat === 'land' ? 2 : 0); if (d < bd && !used.has(n)) { bd = d; b = n } }
        if (!b) { let h = Math.imul(s.i + 1, 2654435761) >>> 0; for (let t = 0; t < NAMES.length && !b; t++) { const n = NAMES[(h + t) % NAMES.length]; if (!used.has(n)) b = n } b = b || '第' + s.id } s.n = b; used.add(b) } },
    _siteName(o) { const n = o._c.name; return n === '市政府' ? '市府' : n === '廟宇' ? '廟口' : n === '夜市' || n === '觀光夜市' ? '夜市' : n.length > 5 ? n.slice(0, 4) : n },

    // ── 拆除：list 是格子；one＝只點了一格：先拆車站，再拆軌道（上面那一層先拆）──
    _railCut(list, one) {
      const o = { ch: [], st: [], refund: 0, n: 0, cells: [] }; if (!list.length) return o; if (one) { const s = this.stopOf(list[0]); if (s) { o.st.push(s); o.refund = r2(RAILS[s.k].stop * .25); o.cells = this.stopCells(s); return o } }
      for (let k = 0; k < 2; k++) { const B = this.rails[k], M = new Map, get = i => M.has(i) ? M.get(i) : B[i], drop = i => { const v = get(i); M.set(i, 0); for (let d = 0; d < 4; d++) if (v >> d & 1) { const j = nb(i, d), w = get(j) & ~(1 << ((d + 2) & 3)); if (w & 15) M.set(j, w); else M.set(j, 0) } }; for (const i of list) if (get(i) && !(one && k && this.rl[i] & 1)) drop(i); if (!M.size) continue;
        for (const [i, v] of M) { if (v === B[i]) continue; o.ch.push([k, i, v]); if (!v) { o.n++; o.cells.push(i); o.refund += r2(RAILS[k].cost * .2) } }
        for (const s of this.stops) if (s.k === k && this.stopCells(s).some((i, q, a) => { const v = get(i) & 15; return !v || q && !(v & (s.ax ? 8 : 4)) || q < a.length - 1 && !(v & (s.ax ? 2 : 1)) })) { o.st.push(s); o.refund += r2(RAILS[k].stop * .25) } } return o },
    _railDrop(o) { const e = { ch: o.ch.map(([k, i]) => [k, i, this.rails[k][i]]), st0: this.stops.map(s => ({ ...s })) }; for (const [k, i, v] of o.ch) this.rails[k][i] = v; if (o.st.length) { const g = new Set(o.st.map(s => s.id)); this.stops = this.stops.filter(s => !g.has(s.id)) } this._railDone(); return e },
    _railBack(e) { for (const [k, i, v] of e.ch) this.rails[k][i] = v; this.stops = e.st0.map(s => ({ ...s })); if (e.nx) this.sNext = e.nx; this._railDone(); return [...new Set([...e.ch.map(c => c[1]), ...this.stops.flatMap(s => this.stopCells(s))])] },

    // ── 路網：哪些連在一起、分成幾條行車路線 ──
    railNet() {
      if (this._rn && this._rn.v === this.rV) return this._rn; const was = this._rn ? this._rn.lines : [], net = { v: this.rV, lines: [], comps: [null], stops: new Map }, cp = net.cp = [new Uint16Array(NN), new Uint16Array(NN)]; if (!this.nRail) return this._rn = net;
      for (let k = 0; k < 2; k++) { const B = this.rails[k]; for (let i = 0; i < NN; i++) if (B[i] && !cp[k][i]) { const id = net.comps.length, q = [i]; cp[k][i] = id; for (let a = 0; a < q.length; a++) for (let d = 0; d < 4; d++) if (B[q[a]] >> d & 1) { const j = nb(q[a], d); if (!cp[k][j]) { cp[k][j] = id; q.push(j) } } net.comps.push({ id, k, cells: q.sort((a, b) => a - b), stops: [], lines: [] }) } }
      for (const s of this.stops) { const c = net.comps[cp[s.k][s.i]]; if (c) c.stops.push(s); net.stops.set(s.id, { s, comp: c?.id || 0, lines: [] }) }
      for (const c of net.comps) if (c) for (const w of this._railWalks(c)) { const l = { k: c.k, c: -1, name: '', col: '', comp: c.id, path: w.path, loop: w.loop, stops: [], on: false }, by = new Map(c.stops.map(s => [s.i, s])); w.path.forEach((i, p) => { const s = by.get(i); if (s) l.stops.push({ p, s }) }); l.on = new Set(l.stops.map(q => q.s.id)).size > 1; c.lines.push(l); net.lines.push(l) }
      // 顏色跟著原來的路線走：和舊路線共用最多車站的那一條沿用舊顏色
      for (let k = 0; k < 2; k++) { const L = net.lines.filter(l => l.k === k).sort((a, b) => b.on - a.on), O = was.filter(l => l.k === k && l.c >= 0), pr = [], used = new Set; for (const l of L) for (const o of O) { const a = new Set(o.sts || o.stops.map(q => q.s.id)); let n = 0; for (const q of l.stops) if (a.has(q.s.id)) n++; if (n > 0) pr.push([n + (n === a.size ? .5 : 0), l, o]) } pr.sort((a, b) => b[0] - a[0]); for (const [, l, o] of pr) if (l.c < 0 && !used.has(o.c)) { l.c = o.c; used.add(o.c) } for (const l of L) { if (l.c < 0) { let c = 0; while (used.has(c)) c++; l.c = c; used.add(c) } const P = RAILC[k], q = P[l.c % P.length]; l.name = l.c < P.length ? q[0] : q[0] + (1 + (l.c / P.length | 0)); l.col = q[1] } }
      for (const l of net.lines) for (const { s } of l.stops) { const q = net.stops.get(s.id); if (l.on && !q.lines.includes(l)) q.lines.push(l) } return this._rn = net },
    // 把相連的一片拆成幾條來回跑的路線：從盡頭到盡頭，先挑最長的，直到每一段都有車；沒有盡頭的就是環狀線。狀態＝格×4＋要往哪個方向開（不能原地掉頭）
    _railWalks(c) {
      const B = this.rails[c.k], ends = c.cells.filter(i => bits(B[i]) === 1), seen = this._ws = this._ws || new Int32Array(NN * 4), par = this._wp = this._wp || new Int32Array(NN * 4), out = [], done = new Set, eid = e => { const i = e >> 2, d = e & 3; return d < 2 ? i * 2 + d : nb(i, d) * 2 + d - 2 }, head = i => [0, 1, 2, 3].find(d => B[i] >> d & 1);
      this._wn = this._wn || 0; const walk = from => { const m = ++this._wn, q = [from]; seen[from] = m; par[from] = -1; for (let a = 0; a < q.length; a++) { const e = q[a], j = nb(e >> 2, e & 3), d = e & 3; for (const t of [d, (d + 1) & 3, (d + 3) & 3]) if (B[j] >> t & 1) { const f = j * 4 + t; if (seen[f] !== m) { seen[f] = m; par[f] = e; q.push(f) } } } return q }, trace = e => { const o = []; for (; e >= 0; e = par[e]) o.push(e); return o.reverse() }, edges = c.cells.reduce((n, i) => n + (B[i] & 1) + (B[i] >> 1 & 1), 0), cells = E => [...E.map(e => e >> 2), nb(E[E.length - 1] >> 2, E[E.length - 1] & 3)], add = (E, loop) => { for (const e of E) done.add(eid(e)); out.push({ path: loop ? E.map(e => e >> 2) : cells(E), loop }) };
      const ways = []; if (ends.length > 1) for (const t of ends.slice(0, 24)) { for (const e of walk(t * 4 + head(t))) { const j = nb(e >> 2, e & 3); if (j > t && bits(B[j]) === 1) ways.push(trace(e)) } }
      while (done.size < edges && out.length < 14) { let b = null, bv = 0; for (const w of ways) { let n = 0; for (const e of w) if (!done.has(eid(e))) n++; const v = n ? n - (w.length - n) * .15 : 0; if (v > bv) { bv = v; b = w } } if (!b) break; add(b, false) }
      for (const i of c.cells) for (let d = 0; d < 2 && out.length < 14; d++) { if (!(B[i] >> d & 1) || done.has(i * 2 + d)) continue; const e0 = i * 4 + d, r0 = nb(i, d) * 4 + d + 2, tip = e => nb(e >> 2, e & 3), stop = (q, not) => q.find(e => bits(B[tip(e)]) === 1 && tip(e) !== not) ?? (not === undefined ? undefined : stop(q)); const a = stop(walk(e0)), A = a === undefined ? null : trace(a), b = A && stop(walk(r0), tip(a)), BK = b === undefined || !A ? null : trace(b); if (A && BK) { const back = BK.map(e => nb(e >> 2, e & 3) * 4 + ((e & 3) + 2 & 3)).reverse(); back.pop(); add([...back, ...A], false) } else { const q = walk(e0), l = q.find(e => e !== e0 && this._thru(e, e0)); if (l !== undefined) add(trace(l), true); else done.add(i * 2 + d) } }
      return out },
    _thru(e, f) { return ((e & 3) + 2 & 3) !== (f & 3) && nb(e >> 2, e & 3) === f >> 2 }, // e 開過去之後能不能接著開 f

    // ── 服務範圍、搭乘人數、票收 ──
    // 兩種車站、地下捷運站、火車站靠得近就算同一個路網，可以轉乘
    _covRail() {
      const net = this.railNet(), g = net.comps.map((_, i) => i), root = i => { while (g[i] !== i) i = g[i]; return i }, join = (a, b) => { a = root(a); b = root(b); if (a !== b) g[Math.max(a, b)] = Math.min(a, b) }, M = (this._st.metro || []).filter(b => this._eff(b) > 0 && b._k === this.ec), st = [], R = this.RG, { dist, nodeCell, cellNode } = this;
      for (const q of net.stops.values()) { q.x = []; q.n = -1; q.ride = 0; if (!q.lines.length) continue; const { s } = q, x = s.i % N, z = s.i / N | 0, r = this._stopRoad(s.k, s.i, s.ax); if (r >= 0 && cellNode[r] >= 0 && this.comp[cellNode[r]] === this.ec) q.n = cellNode[r]; for (const b of M) if (this.stopCells(s).some(i => this._far(b, i % N, i / N | 0) <= XFER)) { join(0, q.comp); q.x.push(b._c.name) } st.push(q); for (const o of st) if (o.comp !== q.comp && Math.max(Math.abs(o.s.i % N - x), Math.abs((o.s.i / N | 0) - z)) <= XFER + 1) { join(o.comp, q.comp); q.x.push(`${o.s.n}站（${RAILS[o.s.k].name}）`); o.x.push(`${s.n}站（${RAILS[s.k].name}）`) } }
      const live = st.filter(q => q.n >= 0), size = new Map; for (const q of live) size.set(root(q.comp), (size.get(root(q.comp)) || 0) + 1); this._cov1('metro', size.get(root(0)) || 0); const met = this.cov.metro, who = this.covS.metro, A = new Map, W = new Map, bud = this._bud('transit');
      for (const [r, n] of size) { if (r === root(0)) { A.set(r, met) } else if (n > 1) A.set(r, new Float32Array(NN)); W.set(r, new Int32Array(NN)) }
      for (const q of live) { const r = root(q.comp), out = A.get(r), w = W.get(r); if (!out) continue; const rg = RAILS[q.s.k].range * 16; this._dij(q.n, this.cS, rg); for (let i = 0; i < R; i++) { const d = dist[i] / rg; if (d > 1) continue; const v = Math.min(1, bud * (1 - d * d * .85)), c = nodeCell[i]; if (v > out[c]) { out[c] = v; w[c] = q.s.id; if (out === met) who[c] = 0 } } }
      this.covR = [...A.values()].filter(a => a !== met); this._rg = { root: net.comps.map((_, i) => root(i)), in: r => A.has(r) };
      // 每天搭多少人：起點、終點都在車站附近的人才會搭
      let all = 0, jt = 0; for (const b of this._L) jt += b.jobs; for (const [r, w] of W) { const a = A.get(r); if (!a) continue; let H = 0, J = 0; for (const b of this._L) { if (b._n < 0 || !b.pop && !b.jobs) continue; const v = a[b._n], id = w[b._n]; if (!v) continue; H += b.pop * v; J += b.jobs * v; if (id) { const q = net.stops.get(id); q.ride += b.pop * v + b.jobs * v * .7 } } let n = 0; for (const q of live) if (root(q.comp) === r) n += q.ride; const T0 = 2.4 * H * Math.min(1, 1.3 * J / Math.max(1, jt) + .12) * CAT.metro.transit * (1 + this._mod('bus')); for (const q of live) if (root(q.comp) === r) { q.ride = n ? r2(T0 * q.ride / Math.max(1, H + J * .7)) : 0; all += q.ride } }
      this.riders = all; this.fare = all * FARE },

    // ── 說明卡 ──
    _railInfo(i) {
      const net = this.railNet(), rows = [], problems = [], row = (label, value) => rows.push({ label, value: '' + value }), s = this.stopOf(i), k = this.rl[i] & 1 ? 0 : 1, R = RAILS[k]; if (s) {
        const q = net.stops.get(s.id), S = RAILS[s.k]; row('路線', q.lines.length ? q.lines.map(l => l.name).join('、') : '還沒通車'); row('每天上車', fmt(q.ride || 0) + ' 人'); row('服務範圍', `沿路 ${S.range} 格`); if (q.x?.length) row('轉乘', [...new Set(q.x)].slice(0, 3).join('、')); row('每月維護', '$' + fmt(S.stopUp * this.budgets.transit)); if (!q.lines.length) problems.push('同一條線上要有兩站以上才會通車'); if (this._stopRoad(s.k, s.i, s.ax) < 0) problems.push('旁邊沒有路，乘客走不到'); else if (q.n === -1 && q.lines.length) problems.push('旁邊的路沒有連到對外道路'); return { title: s.n + '站', sub: S.name + '車站', rows, problems, stop: s, lines: q.lines } }
      const L = net.lines.filter(l => l.k === k && l.path.includes(i)), up = this.rl[i] === 3; row('路線', L.filter(l => l.on).map(l => l.name).join('、') || '還沒通車'); const l = L.find(l => l.on); if (l) { row(l.loop ? '環狀' : '起訖', l.loop ? `繞一圈 ${new Set(l.stops.map(q => q.s.id)).size} 站` : `${l.stops[0].s.n}－${l.stops[l.stops.length - 1].s.n}`); if (!l.loop) row('車站', l.stops.length + ' 站') } row('每月維護', `每格 $${(R.upkeep * this.budgets.transit).toFixed(1)}`); if (up) row('下面', RAILS[1].name); else if (this.elev[i]) row('下面', '高架道路'); else if (this.road[i]) row('下面', '道路'); if (!l) problems.push('要有兩站以上才會通車。用「車站」工具點軌道，就能多一站'); return { title: R.name, sub: this.terrain[i] === T.WATER ? '跨過水面' : bits(this.rails[k][i]) > 2 ? '岔路' : '', rows, problems, lines: L.filter(l => l.on) } },

    // ── 存檔 ──
    _railSave(pack) { if (!this.nRail) return {}; return { rl: this.rails.map(pack), rs: this.stops.map(s => [s.id, s.k, s.i, s.ax, s.n]), rc: this.railNet().lines.map(l => [l.k, l.c, l.stops.map(q => q.s.id)]) } },
    _railLoad(j, unpack) { if (!j.rl) return; j.rl.forEach((a, k) => unpack(a, this.rails[k])); this.stops = (j.rs || []).map(([id, k, i, ax, n]) => ({ id, k, i, ax, n })); this.sNext = this.stops.reduce((m, s) => Math.max(m, s.id), 0) + 1; this._railDone(); this._rn = { v: -1, lines: (j.rc || []).map(([k, c, sts]) => ({ k, c, sts, stops: [] })) } }
  }) }
const FARE = .3; // 每月票收＝每天搭乘人數 × 這個數
