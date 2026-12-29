// 不規則的基地：缺角地、岸邊、街廓中間沒臨路的死角。b.cut 是「外框裡哪幾格不是我的」，照正面朝前的樣子記，轉向時不用改
// 位元：第 q 排（0＝臨路那排）第 p 格（0＝面對房子的左手邊）＝ q × 面寬 + p。0 就是完整的長方形。讀格子用 data.js 的 own()
import { N, ZONES, ix, inMap, own, lotBit, FLAG } from './data.js';
const D4 = [[0, 1], [1, 0], [0, -1], [-1, 0]], SIZE = [[2, 2], [3, 2], [2, 3], [3, 3]], MAXN = { r: 6, c: 6, i: 8, o: 8 }, LOW = { rl: 5, cl: 5 };
export const maxLot = Z => LOW[Z.key] || MAXN[Z.grp];
// 形狀能不能蓋：每一排每一行都用到、不能只有角碰角、中間不能包一個洞
export function lotOk(f, d, cut) {
  const on = (p, q) => p >= 0 && q >= 0 && p < f && q < d && !(cut >> q * f + p & 1); let n = 0, s = -1; for (let i = 0; i < f * d; i++) if (!(cut >> i & 1)) { n++; if (s < 0) s = i } if (n < 1) return false;
  for (let p = 0; p < f; p++) { let k = 0; for (let q = 0; q < d; q++) k += on(p, q); if (!k) return false } for (let q = 0; q < d; q++) { let k = 0; for (let p = 0; p < f; p++) k += on(p, q); if (!k) return false }
  for (let q = 0; q < d - 1; q++) for (let p = 0; p < f - 1; p++) if (on(p, q) === on(p + 1, q + 1) && on(p + 1, q) === on(p, q + 1) && on(p, q) !== on(p + 1, q)) return false;
  if (f === 3 && d === 3 && cut === 16) return false; const seen = new Set([s]), L = [s]; for (const i of L) for (const [a, b] of D4) { const p = i % f + a, q = (i / f | 0) + b, j = q * f + p; if (on(p, q) && !seen.has(j)) { seen.add(j); L.push(j) } } return L.length === n }
// 一堆格子 → 外框和缺口
export function lotOf(cells, rot) { let x0 = 1e9, z0 = 1e9, x1 = -1, z1 = -1; for (const i of cells) { const x = i % N, z = i / N | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z) } const l = { x: x0, z: z0, w: x1 - x0 + 1, d: z1 - z0 + 1, rot, n: cells.length }, a = l.w * l.d; if (a > 9) return null; let cut = (1 << a) - 1; for (const i of cells) cut &= ~(1 << lotBit(l, i % N, i / N | 0)); l.cut = cut; return l }

export function mixLot(Sim) {
  const P = {
    _cellsOf(b) { const o = []; for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) if (own(b, x, z)) o.push(ix(x, z)); return o },
    // 從臨路的 (x, z) 往裡看，空地剛好是什麼形狀。fit：這裡放得下普通的長方形，那就要真的用到死角才值得
    _odd(id, x, z, k, maxA, fit) {
      if (this.quest && !this.quest.end) return []; // 挑戰關卡的難度照原本的長法調過，進行中不變
      const [dx, dz] = D4[k], ux = k & 1 ? 0 : 1, uz = k & 1 ? 1 : 0, cap = Math.min(maxA, maxLot(ZONES[id])), out = [];
      for (const [f, d] of SIZE) for (let a = 0; a < f; a++) {
        const seen = new Set([a]), L = [a]; let front = 0, road = 0, av = 0, dead = 0, bad = false; const at = i => [x + ux * (i % f - a) - dx * (i / f | 0), z + uz * (i % f - a) - dz * (i / f | 0)];
        for (const i of L) { const p = i % f, q = i / f | 0, [X, Z] = at(i); if (!q) { front++; const r = this._front(X + dx, Z + dz); if (r) road++; if (r === 2) av++ } if (!this._hasFront(X, Z)) dead++; for (const [s, t] of D4) { const e = p + s, g = q + t, j = g * f + e; if (e < 0 || g < 0 || e >= f || g >= d || seen.has(j)) continue; const [A, B] = at(j); if (this._free(A, B, id)) { seen.add(j); L.push(j) } } if (L.length > cap) { bad = true; break } }
        const n = L.length; if (bad || n < 3 || n === f * d || road * 2 < front || fit && !dead) continue; const l = lotOf(L.map(i => { const [X, Z] = at(i); return ix(X, Z) }), k); if (!l || l.w * l.d !== f * d || !lotOk(f, d, l.cut)) continue; l.i = ix(x, z); l.dead = dead; l.av = av; l.front = front; out.push(l) }
      return out },
    // 旁邊有沒臨路的死角、自己又不大的房子：把地買下來擴建
    _annex() {
      if (this.quest && !this.quest.end) return;
      const D = this.stats.demand; const L = []; for (let i = 0; i < N * N; i++) if (this.zone[i] && !this.cellB[i] && !this.road[i] && !this._hasFront(i % N, i / N | 0)) L.push(i); if (!L.length) return; for (let t = 0; t < 6; t++) {
        const i = L[this.rnd() * L.length | 0], x = i % N, z = i / N | 0, id = this.zone[i]; if (!id || !this._free(x, z, id)) continue; const Z = ZONES[id]; if (!(D[Z.grp] > .08)) continue; const [a, c] = D4[this.rnd() * 4 | 0]; if (!inMap(x + a, z + c)) continue;
        const b = this.buildings.get(this.cellB[ix(x + a, z + c)]); if (!b || b._Z !== Z || b.progress < 1 || b._a > 3 || b.flags || b._n < 0) continue; const cells = this._cellsOf(b), was = cells.length; let best = null;
        const room = i => { const X = i % N, Y = i / N | 0; return this._free(X, Y, id) && !this._hasFront(X, Y) && !this.terrain[i] && !this.elev[i] && !this.rl[i] && !this.wire[i] && !this.farm[i] }, next = [i];
        for (let q = 0; q < next.length && cells.length < Math.min(was + 3, maxLot(Z)); q++) { const j = next[q]; if (cells.includes(j) || !room(j)) continue; const l = lotOf([...cells, j], b.rot); if (!l) continue; cells.push(j); const f = l.rot & 1 ? l.d : l.w, d = l.rot & 1 ? l.w : l.d; if (l.w < 4 && l.d < 4 && lotOk(f, d, l.cut) && (l.cut || Z.lots.some(e => e[0] === f && e[1] === d))) best = { l, cells: cells.slice(was) }; for (const [s, e] of D4) if (inMap(j % N + s, (j / N | 0) + e)) next.push(j + s + e * N) }
        if (best) return this._widen(b, best.l, best.cells) } },
    _widen(b, l, cells) {
      const tr = cells.filter(i => this.trees[i]); for (const i of tr) this.trees[i] = 0; this._tot(b, -1); Object.assign(b, { x: l.x, z: l.z, w: l.w, d: l.d, cut: l.cut, _a: l.n }); b._t = 4 + l.n * 1.5 + (b._Z.id === 2 || b._Z.id === 4 || b._Z.id === 6 ? 4 : 0); this._size(b); this._tot(b, 1); for (const i of this._cellsOf(b)) this.cellB[i] = b.id; b._tu = this.day + 5; this._net(); this._access(b); this._ld = this._cd = this._ln = true;
      if (tr.length) { this._ad = true; this.emit('trees', { cells: this._cells(tr) }) } this.emit('change', { b }); this._note('good', `${this._title(b)}把後面的空地買下來，擴建了`, b.x, b.z, 'annex', 45); return b },
    _cutSave() { const o = []; for (const b of this.buildings.values()) if (b.cut) o.push(b.id, b.cut); return o.length ? { cuts: o } : {} } };
  for (const k in P) Object.defineProperty(Sim.prototype, k, { value: P[k], writable: true, configurable: true }) }
