// 種樹：自己挑樹種，種成樹林或行道樹。掛在 Sim 上，不碰畫面。
// sp：空地種的是哪一種（0＝原本就有的，樹種由畫面挑）；rt：道路旁種的是哪一種（0＝照原本的，NOT＝移走了）。樹有多密一樣看 trees
import { N, T, ROAD, TREES, PLANT, ix } from './data.js';

export const NOT = 255; const NN = N * N, YEAR = 360, fmt = v => Math.round(v).toLocaleString('en-US'), ENOUGH = 20, FULL = 400;
// 十二個數字是一月到十二月：月中是那個數字，月和月之間慢慢變。回傳 0～1
export const level = (d, day) => { const q = ((day % YEAR) / 30 + 11.5) % 12, i = q | 0; return d ? (+d[i] + (+d[(i + 1) % 12] - +d[i]) * (q - i)) / 9 : 0 };
export const showing = (t, day) => level(t.bl || t.rd, day); // 這一天開了幾成的花（楓香、落羽松是葉子轉紅）
// 城裡現在看得到什麼花：開到四成以上的，開得最好的排前面
export const inBloom = day => TREES.filter(t => t && showing(t, day) >= .4).sort((a, b) => showing(b, day) - showing(a, day));

export function mixTrees(Sim) {
  const P = {
    _initTrees() { this.sp = new Uint8Array(NN); this.rt = new Uint8Array(NN); this._tn = null; this.flower = 0 },
    // 只存還在的樹；沒種過就什麼都不多存
    _treeSave(pack) { const a = this.sp.map((v, i) => this.trees[i] ? v : 0), b = this.rt.map((v, i) => this.road[i] ? v : 0); return a.some(v => v) || b.some(v => v) ? { sp: pack(a), rt: pack(b) } : {} },
    _treeLoad(j, unpack) { if (j.sp) unpack(j.sp, this.sp); if (j.rt) unpack(j.rt, this.rt); for (let i = 0; i < NN; i++) { if (!TREES[this.sp[i]]) this.sp[i] = 0; if (this.rt[i] !== NOT && !TREES[this.rt[i]]) this.rt[i] = 0 } this._treeCount() },
    _treeCount() { const c = new Uint16Array(TREES.length); let n = 0; for (let i = 0; i < NN; i++) { const a = this.trees[i] ? this.sp[i] : 0, b = this.road[i] && this.rt[i] !== NOT ? this.rt[i] : 0; if (a) { c[a]++; n++ } if (b) { c[b]++; n++ } } this._tn = n ? c : null },
    planted(id) { return this._tn ? this._tn[id] : 0 }, // 這種樹種了幾格
    get treeKinds() { let n = 0; if (this._tn) for (const t of TREES) if (t?.bl && this._tn[t.id] >= ENOUGH) n++; return n }, // 會開花的種了幾種（每種 20 格以上才算）

    // 拖一個方框：空地種成樹林，巷道和大道種成行道樹；id 0 是把樹移走
    previewPlant(id, x0, z0, x1, z1) {
      const t = TREES[id], cells = [], why = {}, X0 = Math.max(0, Math.min(x0, x1)), X1 = Math.min(N - 1, Math.max(x0, x1)), Z0 = Math.max(0, Math.min(z0, z1)), Z1 = Math.min(N - 1, Math.max(z0, z1)); let land = 0, road = 0, reason = '';
      for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) {
        const i = ix(x, z), r = this.road[i]; let no = '';
        if (!this.isOwned(x, z)) no = 'own'; else if (this.terrain[i] === T.WATER || r === ROAD.HIGHWAY || this.fixed[i]) no = 'no'; else if (r && (this.elev[i] || this.rl[i])) no = 'built'; else if (r) { if (t?.land) no = 'road'; else if (this.rt[i] === (id || NOT)) no = 'same'; else road++ }
        else if (this.cellB[i] || this.pyl[i] || this.elev[i] || this.rl[i] || this.farm[i]) no = 'built'; else if (!id) { if (this.trees[i]) land++; else no = 'same' } else if (this.zone[i]) no = 'zone'; else if (this.trees[i] === 3 && this.sp[i] === id) no = 'same'; else land++;
        if (no) why[no] = 1; cells.push({ x, z, ok: !no }) }
      const n = land + road, cost = id ? land * PLANT.land + road * PLANT.road : land * PLANT.clear;
      if (!n) reason = why.same ? id ? `這裡已經種${t.name}了` : '這裡沒有樹' : why.zone ? '這裡劃了分區，要留給房子' : why.road ? `${t.name}不能種在路邊` : why.built ? '這裡有東西擋住' : why.own ? '這塊地還沒買' : '這裡不能種樹'; else if (!this.sandbox && this.stats.money < cost) reason = `錢不夠，還差 $${fmt(cost - this.stats.money)}`;
      return { ok: !reason, reason, cells, n, land, road, cost } },
    plant(id, x0, z0, x1, z1) {
      const p = this.previewPlant(id, x0, z0, x1, z1); if (!p.ok) return p; const ch = [], a = [], b = [];
      for (const c of p.cells) { if (!c.ok) continue; const i = ix(c.x, c.z), r = this.road[i] ? 1 : 0; ch.push([i, r, this.trees[i], this.sp[i], this.rt[i]]); if (r) { this.rt[i] = id || NOT; b.push(i) } else { this.trees[i] = id ? 3 : 0; this.sp[i] = id; a.push(i) } }
      this._pay(p.cost); this._push({ t: 'plant', label: id ? TREES[id].name : '移走樹木', id, cost: p.cost, ch }); this._treeDone(a, b, id); return p },
    _treeDone(a, b, id) { this._ad = true; this._treeCount(); if (a.length) this.emit('trees', { cells: this._cells(a) }); this.emit('plant', { cells: this._cells(a.concat(b)), id }) },
    _undoPlant(e) { const tc = [], rc = []; let n = 0, done = 0; for (const [i, r, t, s, q] of e.ch) { n++; if (r) { if (!this.road[i] || this.rt[i] !== (e.id || NOT)) continue; this.rt[i] = q; rc.push(i) } else { if (this.road[i] || this.elev[i] || this.rl[i] || this.farm[i] || this.cellB[i] || this.pyl[i] || this.trees[i] !== (e.id ? 3 : 0) || this.sp[i] !== e.id) continue; this.trees[i] = t; this.sp[i] = s; tc.push(i) } done++ } if (done) { this._treeCount(); this.emit('plant', { cells: this._cells(tc.concat(rc)), id: 0, undo: 1 }) } return { n, done, tc } },

    // 花開的時候有人來賞花：一種種滿 400 格，盛開時觀光多兩成；最多三成
    _treeFx(m) { this.flower = 0; const c = this._tn; if (!c) return; let v = 0; for (const t of TREES) if (t && (t.bl || t.rd) && c[t.id] >= ENOUGH) v += Math.min(1, c[t.id] / FULL) * showing(t, this.day); this.flower = Math.min(.3, v * .2); if (this.flower) m.tour = (m.tour || 0) + this.flower },
    // 開到一半那天說一聲，並記下開得最密的地方
    _treeDay() { const c = this._tn, d = this.day; if (!c) return; for (const t of TREES) if (t && (t.bl || t.rd) && c[t.id] >= ENOUGH && showing(t, d) >= .5 && showing(t, d - 1) < .5) { const q = this.treeSpot(t.id); this._note('good', t.bl ? `${t.name}開了，大家都跑出來看` : `${t.name}轉紅了，大家都跑出來看`, q.x, q.z, 'fl' + t.id, 200) } },
    treeSpot(id) { const C = 8, M = N / C, s = new Uint16Array(M * M), on = i => this.road[i] ? this.rt[i] === id : this.trees[i] && this.sp[i] === id; for (let i = 0; i < NN; i++) if (on(i)) s[((i / N | 0) / C | 0) * M + (i % N / C | 0)]++; let b = 0; for (let k = 1; k < s.length; k++) if (s[k] > s[b]) b = k; if (!s[b]) return null; let X = 0, Z = 0, n = 0; for (let z = (b / M | 0) * C, e = z + C; z < e; z++) for (let x = b % M * C, f = x + C; x < f; x++) if (on(ix(x, z))) { X += x; Z += z; n++ } return { x: Math.round(X / n), z: Math.round(Z / n), n } } };
  for (const k of Object.keys(P)) Object.defineProperty(Sim.prototype, k, { ...Object.getOwnPropertyDescriptor(P, k), enumerable: false }) }
