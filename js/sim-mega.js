// 大建設：要花很多錢、好幾個月，完成後整座城市看得到變化。掛在 Sim 上，不碰畫面。
// 按月撥款：每天扣一點、往前蓋一點；市庫沒錢就停工，有錢了自己接著蓋。完工後的好處一直都在。
import { N, T, MILESTONES, DAYS_MONTH, CATALOG } from './data.js';

const NN = N * N, k1 = v => Math.round(v / 1000) * 1000, fmt = v => Math.round(v).toLocaleString('en-US'), cells = (s, f) => { let n = 0; for (let i = 0; i < NN; i++) if (f(s, i)) n++; return n };
const street = (s, i) => s.road[i] > 0 && !s.fixed[i], alley = (s, i) => s.road[i] === 1 && !s.fixed[i], W = T.WATER, bank = (s, i) => { const x = i % N, z = i / N | 0; return !s.terrain[i] && s.isOwned(x, z) && (x > 0 && s.terrain[i - 1] === W || x < N - 1 && s.terrain[i + 1] === W || z > 0 && s.terrain[i - N] === W || z < N - 1 && s.terrain[i + N] === W) };
const houses = s => { let n = 0; for (const b of s.buildings.values()) if (b._Z) n++; return n };
export const CREWS = 2; // 同時最多進行幾項

/* unlock 第幾級才能推動；months 工期（每個月付一次）；cost 照城市的大小算，開工那天定案；up 完工後每月維護；
   fx 完工後的影響（和政策同一套）：rnoise 車聲、air 空氣自己變乾淨、vroad 路邊地價、vsea 水邊地價、nocut 颱風不停電；mood 大家的心情 */
export const MEGA = [
  { key: 'ave', name: '林蔭大道', ico: 'tree', unlock: 4, months: 8, cost: s => k1(70000 + 90 * cells(s, street)), up: 900, fx: { rnoise: -.3, air: .004, vroad: .035 }, mood: .012, desc: '巷道和大道都種上兩排大樹，樹下鋪滿花。', good: '車聲少三成，空氣變乾淨，路邊地價上升' },
  { key: 'ug', name: '電線地下化', ico: 'power', unlock: 5, months: 10, cost: s => k1(120000 + 200 * cells(s, alley)), up: 0, fx: { nocut: 1, fire: -.15 }, mood: .014, desc: '巷子裡的電線桿和電線全部收到地下，路燈也一起換新。', good: '颱風來了不再停電，火災少一成五，抬頭就看得到天空' },
  { key: 'bank', name: '水岸步道', ico: 'water', unlock: 5, months: 10, cost: s => k1(140000 + 500 * cells(s, bank)), up: 1400, fx: { tour: .3, vsea: .1 }, mood: .014, desc: '沿著水邊鋪一條木棧道和自行車道，有路燈、長椅和觀景台。', good: '觀光收入多三成，水邊的地價上升' },
  { key: 'roof', name: '綠屋頂', ico: 'sun', unlock: 6, months: 12, cost: s => k1(240000 + 300 * houses(s)), up: 1600, fx: { pow: -.15, sick: -.1, air: .003 }, mood: .01, desc: '平屋頂種上花草和小樹，工廠和大樓的屋頂裝太陽能板。', good: '用電少一成五，生病的人少一成' },
  { key: 'glow', name: '城市夜景', ico: 'moon', unlock: 6, months: 12, cost: s => k1(300000 + 250 * houses(s)), up: 2600, fx: { tour: .4, shop: .05, pow: .03 }, mood: .01, desc: '高樓和橋裝上會變色的燈，每天晚上八點有燈光秀。', good: '觀光收入多四成，店家收入多半成' }];
export const MG = Object.fromEntries(MEGA.map(m => [m.key, m]));
// 後五項是真的蓋一座：規則和一般公共設施一樣（目錄在 data.js），這裡管完工、全市的影響、幫忙找地
export const GRAND = CATALOG.filter(c => c.grand === 1), CENT = CATALOG.filter(c => c.grand === 2) /* 世紀工程：十大建設之後的另一章，自己算幾項、自己慶祝 */, GR = Object.fromEntries([...GRAND, ...CENT].map(c => [c.key, c])), TEN = 10 /* 完成十項就是「十大建設」 */, ALL = MEGA.length + GRAND.length;

export function mixMega(Sim) {
  const P = {
    // life.mega[key]：{c 總價, p 完成幾成 0..1, x z 開工時的市中心（畫面從那裡往外推進）, a 開工日, d 完工日, off 自己喊停, wait 沒錢停工}
    megaView(k) {
      const m = MG[k], x = this.life.mega?.[k], c = x ? x.c : m.cost(this), lock = !this.sandbox && m.unlock > this.milestone;
      return { m, st: x ? x.d ? 'done' : x.off ? 'off' : x.wait ? 'wait' : 'work' : lock ? 'lock' : 'ready', p: x ? x.p : 0, cost: c, pay: Math.round(c / m.months), left: Math.ceil((1 - (x ? x.p : 0)) * m.months - 1e-6), day: x?.d || 0 } },
    megaAt(k) { return this.life.mega?.[k]?.p || 0 }, // 給畫面用：完成幾成
    get megaBusy() { let n = 0; const M = this.life.mega; for (const k in M) if (!M[k].d) n++; return n }, get megaDone() { let n = 0; const M = this.life.mega; for (const k in M) if (M[k].d) n++; return n },
    startMega(k) {
      const m = MG[k], v = m && this.megaView(k); if (!m) return { ok: false, reason: '沒有這項建設' }; if (v.st === 'lock') return { ok: false, reason: `${MILESTONES[m.unlock].name}（${fmt(MILESTONES[m.unlock].pop)} 人）才能推動` }; if (v.st !== 'ready') return { ok: false, reason: v.st === 'done' ? '已經完工了' : '已經開工了' };
      if (this.megaBusy >= CREWS) return { ok: false, reason: `同時最多進行 ${CREWS} 項，先等一項完工` }; if (!this.sandbox && this.stats.money < v.pay) return { ok: false, reason: `第一個月要付 ${fmt(v.pay)}，錢還不夠` };
      const h = this._hub(); (this.life.mega ||= {})[k] = { c: v.cost, p: 0, x: Math.round(h.x), z: Math.round(h.z), a: this.day }; this._note('good', `「${m.name}」開工了，預計 ${this.sandbox ? 2 : m.months} 個月完成`, undefined, undefined, 'mg' + k, 1); this.emit('mega', { k, on: true }); return { ok: true } },
    holdMega(k, off) { const x = this.life.mega?.[k]; if (!x || x.d) return { ok: false, reason: '沒有在施工' }; if (off) x.off = 1; else delete x.off; delete x.wait; this.emit('mega', { k }); return { ok: true } },
    // 這個月的工程款和維護費（_finance 每天來問，扣三十分之一）。付得出來的才會往前蓋
    _megaPay() {
      const M = this.life.mega, go = this._mgo = []; let c = 0; for (const k in M) { const x = M[k], m = MG[k]; if (!m) continue; if (x.d) { c += m.up; continue } if (x.off) continue; const pay = x.c / m.months;
        if (!this.sandbox && this.stats.money < (x.wait ? pay : 1)) { if (!x.wait) { x.wait = 1; this._note('warn', `市庫沒錢了，「${m.name}」先停工`, undefined, undefined, 'mw' + k, 20); this.emit('mega', { k }) } continue }
        if (x.wait) { delete x.wait; this.emit('mega', { k }) } c += pay; go.push(k) } return c },
    _megaDay() {
      for (const k of this._mgo || []) { const x = this.life.mega[k], m = MG[k]; x.p = Math.round((x.p + (this.sandbox ? m.months / 2 : 1) / (m.months * DAYS_MONTH)) * 1e6) / 1e6; if (x.p < .99999) continue; x.p = 1; x.d = this.day; this._ad = true; this._tally(); this.emit('mega', { k, done: true }) } this._mgo = null },
    _megaFx(m) { const M = this.life.mega; let v = 0; for (const k in M) if (M[k].d && MG[k]) { for (const f in MG[k].fx) m[f] = (m[f] || 0) + MG[k].fx[f]; v += MG[k].mood } const G = this._gd = this._grands(); for (const k in G) if (G[k].progress >= 1) { for (const f in GR[k].fx) m[f] = (m[f] || 0) + GR[k].fx[f]; v += GR[k].mood } return v },
    // —— 大型建設和世紀工程：真的蓋一座 ——
    _grands() { const o = {}; for (const b of this.buildings.values()) if (b._c && b._c.grand) o[b.type] = b; return o },
    _built(t) { const G = this._grands(); let n = 0; for (const k in G) if (G[k].progress >= 1 && GR[k].grand === t) n++; return n }, get grandDone() { return this._built(1) }, get centDone() { return this._built(2) },
    grandView(k) { const m = GR[k], b = this._grands()[k], S = this.stats; return { m, b, st: b ? b.progress >= 1 ? 'done' : 'work' : !this.unlocked(k) ? 'lock' : this.sandbox || S.money >= m.cost ? 'ready' : 'save', p: b ? b.progress : 0, cost: m.cost, left: Math.max(1, Math.ceil((1 - (b ? b.progress : 0)) * (this.sandbox ? 20 : m.days) / DAYS_MONTH)), short: Math.max(0, m.cost - S.money) } },
    // 每天看一下：第一次完工就慶祝；完成十項、全部蓋好、世紀工程全部蓋好各再慶祝一次
    _grandDay() { const G = this._gd || {}, L = this.life; for (const k in G) if (G[k].progress >= 1 && !L.grand?.[k]) { (L.grand ||= {})[k] = this.day; this._ad = true; this.emit('grand', { k, n: GR[k].grand === 2 ? this.centDone : this.megaDone + this.grandDone }) } if (L.grand && !L.grand.all && this.megaDone + this.grandDone >= TEN) { L.grand.all = this.day; this.emit('grand', { k: 'all', n: TEN }) } if (L.grand && !L.grand.more && this.megaDone + this.grandDone >= ALL) { L.grand.more = this.day; this.emit('grand', { k: 'more', n: ALL }) } if (L.grand && !L.grand.cent && this.centDone >= CENT.length) { L.grand.cent = this.day; this.emit('grand', { k: 'cent', n: CENT.length }) } },
    // 背後三排要幾乎都是水，貨輪才停得進來
    quayOk(x, z, w, d, rot, e = 3) { /* e：水面要有幾格寬 */ const r = rot + 2 & 3, [a, b, m, n] = r === 0 ? [x, z + d, w, e] : r === 1 ? [x + w, z, e, d] : r === 2 ? [x, z - e, w, e] : [x - e, z, e, d]; let v = 0; for (let j = b; j < b + n; j++) for (let i = a; i < a + m; i++) if (i >= 0 && j >= 0 && i < N && j < N && this.terrain[j * N + i] === W && !this.road[j * N + i] && !this.elev[j * N + i]) v++; return v >= m * n * .9 && (e <= 3 || this.quayOk(x, z, w, d, rot)) /* 遠近都要是水 */ },
    // 幫忙找地：放得下、正面有路、拆得少、離市中心近。最多給 max 個，彼此隔開
    grandSites(key, max = 5) {
      const c = GR[key], P = N + 1, sum = f => { const a = new Int32Array(P * P); for (let z = 0; z < N; z++) { let r = 0; for (let x = 0; x < N; x++) { r += f(z * N + x, x, z) ? 1 : 0; a[(z + 1) * P + x + 1] = a[z * P + x + 1] + r } } return a }, q = (a, x, z, w, d) => x < 0 || z < 0 || x + w > N || z + d > N ? 0 : a[(z + d) * P + x + w] - a[z * P + x + w] - a[(z + d) * P + x] + a[z * P + x], keep = new Set; for (const b of this.buildings.values()) if (b._c && b._c.unique) keep.add(b.id);
      const bad = sum((i, x, z) => !this.isOwned(x, z) || this.terrain[i] && (this.terrain[i] !== W || !c.fill || this.cellB[i]) || this.road[i] || this.elev[i] || this.rl[i] || this.wire[i] || keep.has(this.cellB[i])), wet = sum(i => this.terrain[i] === W), old = sum(i => this.cellB[i] > 0), rd = sum(i => this.road[i] === 1 || this.road[i] === 2), h = this._hub(), L = [], O = [];
      for (let far = 0; far < 2 && !L.length; far++) for (let rot = 0; rot < 4; rot++) { /* 先找路邊；都沒有才找還沒有路的地方 */ const w = rot & 1 ? c.d : c.w, d = rot & 1 ? c.w : c.d; for (let z = 0; z + d <= N; z++) for (let x = 0; x + w <= N; x++) { if (q(bad, x, z, w, d)) continue; const v = q(wet, x, z, w, d); if (v > w * d * (c.fill || 0)) continue; const f = rot === 0 ? q(rd, x, z + d, w, 1) : rot === 1 ? q(rd, x + w, z, 1, d) : rot === 2 ? q(rd, x, z - 1, w, 1) : q(rd, x - 1, z, 1, d); if (!f !== !!far || c.quay && !this.quayOk(x, z, w, d, rot, Math.max(3, c.quay))) continue; const n = q(old, x, z, w, d); L.push([n * 1.4 + v * .2 + Math.hypot(x + w / 2 - h.x, z + d / 2 - h.z) * .7 - f * .4, x, z, w, d, rot, n, far]) } }
      L.sort((a, b) => a[0] - b[0]); for (const [, x, z, w, d, rot, n, far] of L) { if (O.length >= max) break; if (O.some(o => Math.hypot(o.x + o.w / 2 - x - w / 2, o.z + o.d / 2 - z - d / 2) < 7)) continue; if (this._site(c, x, z, w, d, rot, null, []).reason) continue; O.push({ x, z, w, d, rot, n, far }) } return O },
    // 錢夠了就提醒一下
    _megaTip(add) { if (this.sandbox || this.megaBusy) return; const S = this.stats; for (const m of MEGA) { const v = this.megaView(m.key); if (v.st === 'ready' && S.money > v.pay * 3 && S.net > v.pay * .45) { add(29, 'mega', 'good', `市庫有餘力，可以推動「${m.name}」了`, undefined, undefined, { open: ['office', 'mega'], label: '去看看' }); return } } for (const m of [...GRAND, ...CENT]) { const v = this.grandView(m.key); if (v.st === 'ready' && S.money > v.cost * 1.2 && S.net > m.upkeep * 1.5) { add(29, 'mega', 'good', `市庫有餘力，可以蓋「${m.name}」了`, undefined, undefined, { open: ['office', 'mega'], label: '去看看' }); return } } } };
  for (const k of Object.getOwnPropertyNames(P)) Object.defineProperty(Sim.prototype, k, Object.getOwnPropertyDescriptor(P, k)) }
