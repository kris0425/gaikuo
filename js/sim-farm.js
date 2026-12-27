// 農漁村：在空地上拉一塊就種起來（sim.farm 每格一種），農家照顧得到的才有收成。照月份收，農會幫忙賣，颱風和寒流會傷到。
// 只跟田有關：沒有田、沒有漁港的城市，模擬結果一個數字都不差。
import { N, T, FARMS, FARM, MILESTONES, CAT, ix, inMap } from './data.js';
import { level } from './sim-trees.js';
const NN = N * N, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, fmt = v => Math.round(v).toLocaleString('en-US'), pct = v => Math.round(v * 100) + '%';
const HURT = { gale: [0, 35, 50, 45, 15, 20], cold: [0, 0, 20, 10, 0, 35] }; // 颱風、寒流最多傷到幾 %（依田的種類）
const FLOWER = '960000000039'; // 冬天休耕的花海，一月到十二月開幾成

export function mixFarm(S) {
  const P = {
    _initFarm() { this.farm = new Uint8Array(NN); this.fa = new Uint8Array(NN); this.care = new Uint8Array(NN); this.harm = [0, 0, 0, 0, 0, 0]; this.nFarm = 0; this.fV = 0; this.food = 0; this.fRep = null; this._fl = []; this._fk = false; this.bloomSea = 0; this._fsea = 0 },
    _farmSave(pack) { return this.nFarm || this.harm.some(v => v) ? { fm: pack(this.farm), fg: pack(this.fa), fh: [...this.harm] } : {} },
    _farmLoad(j, unpack) { if (j.fm) unpack(j.fm, this.farm); if (j.fg) unpack(j.fg, this.fa); if (j.fh) this.harm = FARMS.map((_, i) => j.fh[i] | 0); for (let i = 0; i < NN; i++) if (this.farm[i] && !FARMS[this.farm[i]]) this.farm[i] = 0; this._farmDone() },
    // 田有變動：重新列出來，下次用到時再分配給農家
    _farmDone() { const L = this._fl = []; for (let i = 0; i < NN; i++) if (this.farm[i]) L.push(i); else this.fa[i] = 0; this.nFarm = L.length; this.fV++; this._fk = false; this._ad = true },
    farmOpen(F) { return this.sandbox || F.unlock <= this.milestone },
    farmCount(id) { let n = 0; for (const i of this._fl) if (!id || this.farm[i] === id) n++; return n },

    // 離水多遠（格）：第一次用到才算
    _wetAt(i) { if (!this._wdist) { const d = this._wdist = new Uint8Array(NN).fill(99), q = []; for (let k = 0; k < NN; k++) if (this.terrain[k] === T.WATER) { d[k] = 0; q.push(k) } for (let h = 0; h < q.length; h++) { const k = q[h], v = d[k] + 1; if (v > 24) break; const x = k % N; for (const j of [x ? k - 1 : -1, x < N - 1 ? k + 1 : -1, k - N, k + N]) if (j >= 0 && j < NN && d[j] > v) { d[j] = v; q.push(j) } } } return this._wdist[i] },
    _hillAt(i) { if (!this._hdist) { const d = this._hdist = new Uint8Array(NN), R = 4; for (let k = 0; k < NN; k++) if (this.terrain[k] === T.HILL) for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) if (inMap(k % N + a, (k / N | 0) + b)) d[k + b * N + a] = 1 } return this._hdist[i] },
    // 這塊地適不適合種：水田、魚塭喜歡靠水，茶喜歡山，髒的地方都長不好
    soil(i, t = this.farm[i]) { const w = this._wetAt(i), s = t === 1 || t === 5 ? w <= 6 ? 1.15 : w <= 16 ? 1 : .85 : t === 4 ? this.terrain[i] === T.HILL ? 1.15 : this._hillAt(i) ? 1 : .7 : 1; return s * (1 - clamp(this.pol[i] * 1.8, 0, .7)) },
    grown(i) { return clamp((this.fa[i] + .3) / FARMS[this.farm[i]].grow) },

    // 每間農家照顧離自己最近的幾十格；兩間都搆得到時，先蓋的先挑
    _farmCare() {
      if (this._fk) return; this._fk = true; const { farm, care } = this; care.fill(0); this._fh = new Map; if (!this.nFarm) return; const R = FARM.range;
      for (const b of this.buildings.values()) { if (!b._c?.tend || b.progress < 1 || !b.on) continue; const cx = b.x + (b.w - 1) / 2, cz = b.z + (b.d - 1) / 2, L = []; for (let z = Math.max(0, b.z - R); z < Math.min(N, b.z + b.d + R); z++) for (let x = Math.max(0, b.x - R); x < Math.min(N, b.x + b.w + R); x++) { const i = ix(x, z); if (farm[i] && !care[i]) { const d = Math.hypot(x - cx, z - cz); if (d <= R + .5) L.push([d, i]) } } L.sort((p, q) => p[0] - q[0] || p[1] - q[1]); const n = Math.min(L.length, b._c.tend); for (let k = 0; k < n; k++) care[L[k][1]] = 1; this._fh.set(b.id, n) }
      for (const b of this.buildings.values()) { if (!b._c?.sell || b.progress < 1 || !b.on) continue; const r = FARM.sell, cx = b.x + (b.w - 1) / 2, cz = b.z + (b.d - 1) / 2; let n = 0; for (const i of this._fl) if (Math.hypot(i % N - cx, (i / N | 0) - cz) <= r) { care[i] |= 2; n++ } this._fh.set(b.id, n) } },
    // 一格一個月收多少（m 是月份 0–11；沒給就是整年平均）
    _yield(i, m) { const t = this.farm[i], F = FARMS[t], c = this.care[i]; return c & 1 ? F.year * (m == null ? 1 / 12 : F.m[m]) * this.grown(i) * this.soil(i) * (c & 2 ? 1 + FARM.up : 1) * (1 - this.harm[t] / 100) : 0 },
    // 漁港：越髒越少，颱風天不出海；蓋越多，一座分到的越少
    _haul(b, k, m) { return b._c.haul * (m == null ? 1 : FARM.sea[m]) * Math.pow(.7, k) * (1 - clamp(this._taint(b) * 1.4, 0, .9)) * (b.flags & 3 ? .3 : 1) * (this.sky.gust >= 1 ? 0 : 1) },
    // 漁港背後要有整排水面：四排裡至少三排，兩格內就碰到水，而且往外三格都是水
    _dockOk(x, z, w, d, rot) { const r = rot + 2 & 3, [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][r], n = r & 1 ? d : w, wet = (a, b) => inMap(a, b) && this.terrain[ix(a, b)] === T.WATER && !this.road[ix(a, b)]; let v = 0; for (let k = 0; k < n; k++) { const a = r === 1 ? x + w - 1 : r === 3 ? x : x + k, b = r === 0 ? z + d - 1 : r === 2 ? z : z + k; if ((wet(a + dx, b + dz) || wet(a + dx * 2, b + dz * 2)) && [2, 3, 4].every(q => wet(a + dx * q, b + dz * q))) v++ } return v >= n * .75 },
    _ports() { return this._L.filter(b => b._c?.haul && b.progress === 1 && b.on) },

    // 結算這個月；介面也看這一份
    _farmSum() {
      const has = this.nFarm > 0, S = this.stats, m = (this.day % 360 / 30) | 0, R = this.fRep = { n: this.nFarm, care: 0, sum: [0, 0, 0, 0, 0, 0], cells: [0, 0, 0, 0, 0, 0], year: 0, fish: 0, now: 0, next: null }; if (has) { this._farmCare(); for (const i of this._fl) { const t = this.farm[i]; R.cells[t]++; if (this.care[i] & 1) R.care++; const y = this._yield(i, m); R.sum[t] += y; R.now += y; R.year += this._yield(i) * 12 } }
      const L = this._ports(); L.forEach((b, k) => { const v = this._haul(b, k, m); R.fish += v; R.now += v; R.year += this._haul(b, k) * 12 }); const bud = this._bud('farm') * this.workK; R.now *= bud; R.year *= bud; R.pay = R.now;
      this.food = S.pop ? clamp(R.year / 12 / Math.max(1, S.pop * FARM.eat)) : 0; return R },
    _farmPay() { if (!this.nFarm && !this._L.some(b => b._c?.haul)) { if (this.food) this.food = 0; if (this.fRep?.n || this.fRep?.now) this.fRep = null; return 0 } this._fk = false; return this._farmSum().now },
    // 在地的菜新鮮又便宜：大家開心、市場生意好。冬天的花海有人來拍照
    _farmFx(m) { this.bloomSea = 0; if (!this.nFarm && !this.food) return 0; const f = this.food, mk = this._L.some(b => (b._c?.fresh || b._c?.sell) && b.progress === 1 && b.on) ? 1 : .5; if (f) m.shop = (m.shop || 0) + .06 * f * mk; const n = this.fRep?.cells[1] || 0; if (n >= 40) { this.bloomSea = Math.min(.15, n / 500 * .15) * level(FLOWER, this.day); if (this.bloomSea) m.tour = (m.tour || 0) + this.bloomSea } return .025 * f * mk },

    // 每天：天氣、長大、收成的消息
    _farmDay() {
      if (!this.nFarm) { if (this.harm.some(v => v)) this.harm = this.harm.map(v => Math.max(0, v - 1)); return } const day = this.day, sk = this.sky, gale = sk.gust >= 1, cold = !!sk.snow, d = day % 360, mo = d / 30 | 0, had = Math.max(...this.harm), c = this.fRep?.cells || [];
      this.harm = this.harm.map((v, t) => gale && v < HURT.gale[t] ? Math.min(HURT.gale[t], v + 7) : cold && v < HURT.cold[t] ? Math.min(HURT.cold[t], v + 2) : gale || cold && HURT.cold[t] ? v : Math.max(0, v - 1));
      const at = t => { const L = this._fl.filter(i => this.farm[i] === t); const i = L[L.length >> 1]; return i == null ? [undefined, undefined] : [i % N, i / N | 0] };
      if (gale && !had && this.nFarm >= 10) this._note('warn', '颱風打壞了農作物，這一兩個月的收成會變少', ...at(this.farm[this._fl[0]]), 'fgale', 60); else if (cold && c[5] >= 6 && !this.harm[5]) this._note('warn', '寒流讓魚塭的魚凍傷了，過一陣子會好', ...at(5), 'fcold', 60);
      if (day % 30 === 0) { for (const i of this._fl) if (this.fa[i] < 12) this.fa[i]++;
        const say = (t, text) => { if (c[t] >= 12) this._note('good', text, ...at(t), 'fh' + t + mo, 200) }; if (mo === 5) say(1, '一期稻作收割了，農家忙著曬穀'); if (mo === 10) say(1, '稻子整片金黃，開始秋收'); if (mo === 11) say(1, '休耕的田開滿了花，大家跑來拍照'); if (mo === 3) say(4, '春茶開採了'); if (mo === 6) say(3, '夏天的水果熟了'); if (mo === 9) say(5, '魚塭的魚養肥了，開始收成') }
      this._farmSum() }, /* 重算一次，存檔再讀回來才會和繼續玩一樣 */
    _farmTip(add) { const R = this.fRep; if (!R || !R.n) { const pt = this._L.find(b => b._c?.haul && b.progress === 1 && this._taint(b) > .35); if (pt) add(52, 'fport', 'warn', '漁港外面的水太髒，抓不到什麼魚。把排污站搬遠一點', pt.x, pt.z); return } this._farmCare(); const no = this._fl.filter(i => !(this.care[i] & 1)); if (no.length > 5 && no.length > R.n * .12) { const i = no[no.length >> 1]; add(56, 'farm', 'warn', `${fmt(no.length)} 格田沒有人照顧，不會有收成。在 ${FARM.range} 格內蓋一間三合院農家`, i % N, i / N | 0) } else if (R.n >= 60 && this.unlocked('fcoop') && !this._L.some(b => b._c?.sell)) { const i = this._fl[this._fl.length >> 1]; add(27, 'fcoop', 'good', `蓋一座農會，附近的收成多賣 ${pct(FARM.up)}`, i % N, i / N | 0) } },

    // ── 種田：拖一個方框。id 0 是把田收掉 ──
    previewFarm(id, x0, z0, x1, z1) {
      const F = FARMS[id], cells = [], why = {}, X0 = Math.max(0, Math.min(x0, x1)), X1 = Math.min(N - 1, Math.max(x0, x1)), Z0 = Math.max(0, Math.min(z0, z1)), Z1 = Math.min(N - 1, Math.max(z0, z1)); let n = 0, tr = 0, near = false, care = 0, reason = '';
      if (F && !this.farmOpen(F)) return { ok: false, cells, n: 0, cost: 0, care: 0, reason: `${MILESTONES[F.unlock].name}（${fmt(MILESTONES[F.unlock].pop)} 人）解鎖` };
      const H = []; for (const b of this.buildings.values()) if (b._c?.tend && b.on) H.push([b.x + (b.w - 1) / 2, b.z + (b.d - 1) / 2]);
      for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) {
        const i = ix(x, z); let no = '', far = 0; if (!this.isOwned(x, z)) no = 'own'; else if (this.terrain[i] === T.WATER) no = 'water'; else if (this.road[i] || this.elev[i] || this.rl[i] || this.cellB[i] || this.pyl[i]) no = 'built'; else if (!id) { if (!this.farm[i]) no = 'none' } else if (this.zone[i]) no = 'zone'; else if (this.terrain[i] === T.HILL && !F.hill) no = 'hill'; else if (this.farm[i] === id) no = 'same';
        if (no) why[no] = 1; else { n++; if (this.trees[i]) tr++; if (id && H.some(h => Math.hypot(x - h[0], z - h[1]) <= FARM.range + .5)) near = true; else if (id) far = 1 } cells.push({ x, z, ok: !no, ...(far ? { far } : 0) }) }
      const cost = id ? n * F.cost + tr * 2 : 0; if (id && near) care = this._tryCare(id, cells);
      if (!n) reason = !id ? '這裡沒有田' : why.same ? `這裡已經是${F.name}了` : why.zone ? '這裡劃了分區，要先取消分區' : why.built ? '這裡有東西擋住' : why.hill ? '山坡上只能種茶' : why.water ? '水面上不能種' : why.own ? '這塊地還沒買' : '這裡不能種'; else if (!this.sandbox && this.stats.money < cost) reason = `錢不夠，還差 $${fmt(cost - this.stats.money)}`;
      return { ok: !reason, reason, cells, n, cost, care, warn: id && !reason && care < n * .5 ? near ? '農家照顧不來' : '附近還沒有農家' : '' } },
    // 真的種下去會有幾格有人照顧：先假裝種好算一次，再全部放回去
    _tryCare(id, cells) { this._farmCare(); const { farm, care, nFarm: nf, _fh: fh } = this, c0 = care.slice(), L = cells.filter(c => c.ok).map(c => ix(c.x, c.z)), old = L.map(i => farm[i]); let n = 0; for (const i of L) farm[i] = id; this.nFarm = nf + 1; this._fk = false; this._farmCare(); for (const i of L) n += care[i] & 1; L.forEach((i, k) => { farm[i] = old[k] }); care.set(c0); this.nFarm = nf; this._fh = fh; this._fk = true; return n },
    plantFarm(id, x0, z0, x1, z1) {
      const p = this.previewFarm(id, x0, z0, x1, z1); if (!p.ok) return p; const ch = [], tc = []; for (const c of p.cells) if (c.ok) { const i = ix(c.x, c.z); ch.push([i, this.farm[i], this.fa[i], this.trees[i], this.sp[i]]); this.farm[i] = id; this.fa[i] = 0; if (this.trees[i] && id) { this.trees[i] = 0; tc.push(i) } }
      this._pay(p.cost); this._push({ t: 'farm', label: id ? FARMS[id].name : '收掉田地', id, cost: p.cost, ch }); this._farmDone(); this._farmCare(); if (tc.length) this.emit('trees', { cells: this._cells(tc) }); this.emit('farm', { cells: this._cells(ch.map(c => c[0])), id }); return p },
    _farmFree(i) { return !this.road[i] && !this.elev[i] && !this.rl[i] && !this.cellB[i] && !this.pyl[i] && !this.zone[i] },
    _undoFarm(e) { const tc = [], fc = []; let done = 0; for (const [i, f, a, t, s] of e.ch) { if (this.farm[i] !== e.id || !this._farmFree(i)) continue; this.farm[i] = f; this.fa[i] = a; if (t && !this.trees[i]) { this.trees[i] = t; this.sp[i] = s; tc.push(i) } fc.push(i); done++ } if (done) { this._farmDone(); this.emit('farm', { cells: this._cells(fc), id: 0 }) } return { n: e.ch.length, done, tc } },
    // 蓋了路、房子、軌道或電塔的地方，田就讓出來；記在這一步裡，復原時種回去
    _farmSweep(also) { if (!this.nFarm) return null; const o = []; for (const i of this._fl) if (also ? also.has(i) : !this._farmFree(i)) { o.push([i, this.farm[i], this.fa[i]]); this.farm[i] = 0 } if (!o.length) return null; this._farmDone(); this.emit('farm', { cells: this._cells(o.map(c => c[0])), id: 0 }); return o },
    _farmBack(L) { const o = []; for (const [i, f, a] of L) if (!this.farm[i] && this._farmFree(i)) { this.farm[i] = f; this.fa[i] = a; this.trees[i] = 0; o.push(i) } if (o.length) { this._farmDone(); this.emit('farm', { cells: this._cells(o), id: 0 }) } },

    // ── 資訊卡 ──
    stageOf(t, day = this.day) { const m = day % 360 / 30; return t === 1 ? m < 1.5 ? '冬天休耕，開滿花' : m < 2.4 ? '放水、整地' : m < 3.4 ? '插秧' : m < 4.6 ? '長得正綠' : m < 5.4 ? '稻穗轉黃' : m < 6.2 ? '收割' : m < 7.2 ? '二期插秧' : m < 9 ? '長得正綠' : m < 10 ? '稻穗轉黃' : m < 11 ? '收割' : '休耕，花開了' : t === 2 ? '一批接一批，整年都收' : t === 3 ? m > 5 && m < 8 ? '夏天的水果熟了' : m > 9.6 || m < 1.6 ? '冬天的柑橘熟了' : '長果子' : t === 4 ? m >= 3 && m < 5 ? '採春茶' : m >= 9 && m < 11 ? '採冬茶' : '長新葉' : m >= 7 && m < 11 ? '撈魚' : '養魚' },
    _farmInfo(i) { this._farmCare(); const t = this.farm[i], F = FARMS[t], c = this.care[i], rows = [], problems = [], row = (label, value) => rows.push({ label, value: '' + value }), s = this.soil(i), g = this.grown(i); row('現在', t === 1 && g < 1 && (this.day % 360 < 45 || this.day % 360 >= 330) ? '剛整好地，等春天插秧' : this.stageOf(t)); row('這塊地', s > 1.05 ? '很適合' : s > .9 ? '適合' : s > .65 ? '普通' : '長不太好'); if (g < 1) row('長大', pct(g)); row('一年收成', `$${fmt(this._yield(i) * 12)}`); row('收成的月份', F.when); if (this.harm[t]) row('災損', pct(this.harm[t] / 100)); row('農會', c & 2 ? `有幫忙賣，多 ${pct(FARM.up)}` : '附近沒有');
      if (!(c & 1)) problems.push(`沒有人照顧，不會有收成。${FARM.range} 格內要有三合院農家，一間顧 ${CAT.fhouse.tend} 格`); if (this.pol[i] * 1.8 > .25) problems.push('這裡被污染，長不好'); if (t === 4 && s < .8) problems.push('茶喜歡山，種在山坡上或山腳下收得比較多'); return { title: F.name, sub: `全市 ${fmt(this.farmCount(t))} 格`, rows, problems } },
    _farmRows(b, row, problems) { const C = b._c; this._farmCare(); if (C.tend) { const n = this._fh.get(b.id) || 0; row('照顧', `${n} / ${C.tend} 格`); row('走得到', `${FARM.range} 格內`); if (b.progress === 1 && !n) problems.push('附近沒有田。在旁邊畫一塊水田或菜園') } if (C.sell) { row('幫忙賣', `${fmt(this._fh.get(b.id) || 0)} 格`); row('範圍', `${FARM.sell} 格內，收成多 ${pct(FARM.up)}`) } if (C.fresh) row('在地食材', `全市 ${pct(this.food)}`); if (C.haul) { const L = this._ports(), k = L.indexOf(b), m = (this.day % 360 / 30) | 0; if (k >= 0) row('這個月漁獲', `$${fmt(this._haul(b, k, m))}`); const w = this._taint(b); row('水質', w < .15 ? '乾淨' : w < .4 ? '有點髒' : '很髒'); if (w > .35) problems.push('水太髒，抓不到什麼魚。把排污站搬遠一點'); if (k > 0) problems.push('漁港不只一座，魚群要分著抓') } } };
  for (const k of Object.keys(P)) Object.defineProperty(S.prototype, k, { ...Object.getOwnPropertyDescriptor(P, k), enumerable: false }) }
