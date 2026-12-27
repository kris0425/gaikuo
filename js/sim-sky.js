// 天氣與四季：晴、多雲、下雨、雷陣雨、颱風。掛在 Sim 上，不碰畫面。
// 平常的天氣只由種子和日期決定，不用模擬的亂數，所以預報一定準，讀檔後也一模一樣。颱風會不會真的撲過來，要到當天才知道。
import { N, T, FLAG, ix } from './data.js';

const NN = N * N, YEAR = 360, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, fmt = v => Math.round(v).toLocaleString('en-US');
// solar、wind：太陽能與風力發電的倍數；fire：起火機率倍數；rain、gloom、gust、bolt 給畫面用（雨量、陰暗、風、打雷）
export const SKY = {
  clear: { name: '晴', solar: 1.12, wind: .95, fire: 1.15, rain: 0, gloom: 0, gust: .1, bolt: 0, dt: 2 },
  cloud: { name: '多雲', solar: .98, wind: 1, fire: 1, rain: 0, gloom: .5, gust: .2, bolt: 0, dt: 0 },
  rain: { name: '下雨', solar: .84, wind: 1.1, fire: .4, rain: .55, gloom: .75, gust: .35, bolt: 0, dt: -3 },
  storm: { name: '雷陣雨', solar: .76, wind: 1.2, fire: .4, rain: .85, gloom: .9, gust: .55, bolt: 1, dt: -2 },
  typhoon: { name: '颱風', solar: .5, wind: .35, fire: .1, rain: 1, gloom: 1, gust: 1, bolt: .25, dt: -4 },
  snow: { name: '下雪', solar: .8, wind: 1, fire: .5, rain: 0, gloom: .46, gust: .14, bolt: 0, dt: -16, snow: 1 } };
export const SEASON = ['冬天', '冬天', '春天', '春天', '梅雨季', '梅雨季', '夏天', '夏天', '颱風季', '秋天', '秋天', '冬天'];
const WARM = [16, 17, 19, 23, 26, 29, 32, 32, 29, 26, 22, 18]; // 各月均溫
// 各月的天氣比重：晴、多雲、雨、雷陣雨（冬天乾、五六月梅雨、七八月午後雷陣雨）
const MIX = [[1, 1.1, .4, 0], [.9, 1.2, .5, 0], [1, 1.1, .7, .2], [.9, 1.1, .9, .6], [.6, 1, 1.7, .9], [.7, .8, 1.6, 1.3], [1.1, .6, .35, 2.6], [1, .6, .4, 2.8], [1.1, .8, .7, 1.2], [1.3, .8, .35, .15], [1.3, .9, .3, 0], [1.1, 1, .4, 0]];
const KIND = ['clear', 'cloud', 'rain', 'storm'], LEN = { clear: [32, 70], cloud: [16, 34], rain: [22, 40], storm: [12, 19] };
const NEXT = { clear: [0, 1, .55, 1], cloud: [.9, 0, 1.2, .8], rain: [1.1, 1, 0, .35], storm: [1.5, .8, .35, 0] }; // 接在誰後面
const NAMES = ['石虎', '藍鵲', '黑熊', '雲豹', '山茶', '月桃', '飛魚', '紫斑蝶', '夜鷺', '桐花', '白鷺', '櫻鮭', '帝雉', '木棉', '海芋', '螢火', '水鹿', '玉山', '百合', '穿山甲'];
export const GALE = 20, WARN = 36, ASK = 28; // 颱風停留幾天、幾天前發布警報、幾天前要決定停不停班
const h01 = (s, a, b = 0) => { let h = Math.imul((s * 4294967296) >>> 0 ^ Math.imul(a + 1, 374761393), 668265263) ^ Math.imul(b + 7, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 15, 2246822519); return ((h ^ h >>> 16) >>> 0) / 4294967296 };
const month = d => (d % YEAR) / 30 | 0;

export function mixSky(Sim) {
  const P = {
    // wx：ty 目前的颱風、yr 已經處理過的颱風季、down 倒掉還沒補種的樹、hot 今天的用電倍數
    _initSky() { this.wx = { ty: null, done: -1, n: 0, down: [] }; this._sp = null; this._now = null },
    _saveSky() { const w = this.wx; return { ty: w.ty ? { ...w.ty } : null, done: w.done, n: w.n, down: w.down.map(q => [...q]) } },
    _loadSky(j) { this._initSky(); if (j) Object.assign(this.wx, { ty: j.ty ? { ...j.ty } : null, done: j.done ?? -1, n: j.n | 0, down: (j.down || []).map(q => [...q]) }) },
    _hs(a, b) { return h01(this.seed, a, b) },

    // 從第一天開始一段一段往後排；第一段是長長的晴天，讓新手安心開局
    _spell(day) {
      const L = this._sp ||= [{ k: 'clear', a: 0, b: 66 + (this._hs(0, 1) * 30 | 0) }]; while (L.at(-1).b <= day) { const i = L.length, p = L.at(-1), w = MIX[month(p.b)].map((v, j) => v * NEXT[p.k][j]); let r = this._hs(i, 2) * w.reduce((a, b) => a + b), j = 0; while (j < 3 && r >= w[j]) r -= w[j++]; const k = KIND[j], [lo, hi] = LEN[k]; L.push({ k, a: p.b, b: p.b + Math.round((lo + (hi - lo) * this._hs(i, 3)) * (k == 'rain' && (month(p.b) == 4 || month(p.b) == 5) ? 1.3 : 1)) }) }
      let a = 0, b = L.length - 1; while (a < b) { const m = a + b >> 1; if (L[m].b <= day) a = m + 1; else b = m } return a },
    // 某一天的天氣（颱風來時前後都在下雨）
    skyOn(day) { const t = this.wx.ty; if (t) { if (day >= t.at && day < t.at + GALE) return t.hit || this.day < t.at ? 'typhoon' : 'rain'; // 還沒到之前，預報一律當作會來
       if (day >= t.at - 6 && day < t.at || day >= t.at + GALE && day < t.at + GALE + (t.hit ? 10 : 3)) return 'rain' } return this._cold(day) ? 'snow' : this._sp?.[this._spell(day)].k ?? this._sp[0].k },
    // 寒流：每年聖誕節前後一定下一次雪，過年前後看運氣；第一年的一月不下，讓新手安心開局
    _cold(day) { const y = Math.floor((day + 60) / YEAR); if (y < 1) return 0; const a = y * YEAR - 26 + (this._hs(y, 300) * 8 | 0); if (day >= a && day < a + 26 + (this._hs(y, 301) * 10 | 0)) return 1; const c = y * YEAR + 18 + (this._hs(y, 302) * 14 | 0); return this._hs(y, 303) < .7 && day >= c && day < c + 14 + (this._hs(y, 304) * 10 | 0) ? 2 : 0 },
    get sky() { if (this._now && this._now.day === this.day && this._now.ty === this.wx.ty) return this._now; this._spell(this.day); const k = this.skyOn(this.day), t = this.wx.ty, f = k == 'typhoon' ? this._gale() : 0; return this._now = { day: this.day, ty: t, k, ...SKY[k], power: f, temp: this.tempOn(this.day, k), month: month(this.day), season: SEASON[month(this.day)] } },
    tempOn(day, k) { const m = month(day), t = day % 30 / 30, w = t < .5 ? WARM[(m + 11) % 12] * (.5 - t) + WARM[m] * (.5 + t) : WARM[m] * (1.5 - t) + WARM[(m + 1) % 12] * (t - .5); return Math.round(w + SKY[k].dt + (this._hs(this._spell(day), 4) - .5) * 3) },
    // 往後幾段天氣：給預報用
    forecast(n = 4) { const o = []; let d = this.day, k = this.skyOn(d), a = d; for (let q = d + 1; o.length <= n && q < d + 420; q++) { const v = this.skyOn(q); if (v !== k) { o.push({ k, name: SKY[k].name, from: a, to: q, temp: this.tempOn(a + (q - a >> 1), k) }); k = v; a = q } } return o.slice(0, n) },
    // 冷氣：熱天用電多一點
    _acLoad() { const s = this.sky; return 1 + .1 * clamp((s.temp - 30) / 5) + .03 * clamp((13 - s.temp) / 4) },

    /* ── 颱風 ── */
    _tyPlan(y) { const r = this._hs(y, 90), n = r < .25 ? 0 : r < .8 ? 1 : 2, o = []; for (let i = 0; i < n; i++) o.push(y * YEAR + (n == 1 ? 196 + this._hs(y, 91) * 86 : i ? 262 + this._hs(y, 92) * 28 : 186 + this._hs(y, 93) * 34 | 0) | 0); return o },
    _gale() { const t = this.wx.ty; return t ? Math.sin(Math.PI * (this.day - t.at + .5) / GALE) * t.pow : 0 }, // 今天的風有多強 0..1
    get dayOff() { const t = this.wx.ty; return !!(t && t.off && this.day >= t.at - 1 && this.day < t.at + GALE) },
    get workK() { return this.dayOff ? .6 : 1 }, // 停班停課：商店、工廠、辦公室這幾天的稅收
    _weather() { // 每天一次
      const w = this.wx, S = this.stats, day = this.day; let t = w.ty; if (this._cold(day) && !this._cold(day - 1)) { this._mood('snow', .008, 40, '下雪了'); this._note('good', '寒流來了，平地也下雪！大家都跑出來拍照', undefined, undefined, 'snow', 40) }
      if (!t && this.disasters && S.pop >= 2000) { const y = day / YEAR | 0; for (const at of this._tyPlan(y)) { if (at <= w.done || at - day > WARN || at - day < ASK) continue; w.done = at; const i = w.n++, p = Math.round((.35 + .55 * this._hs(at, 5)) * 20) / 20, hit = this._hs(at, 6) < p; t = w.ty = { name: NAMES[(this._hs(0, 77) * 20 + i * 7 | 0) % NAMES.length], at, p, hit, pow: hit ? .6 + .4 * this._hs(at, 7) : 0, prep: 0, off: 0, ask: 0, tree: 0, cut: 0, dmg: 0, hurt: 0 }; this._now = null; this._note('warn', `颱風${t.name}形成，大約 ${at - day} 天後接近`, undefined, undefined, 'ty' + at, 1); this.emit('sky', { k: 'warn', ty: t }); break } }
      if (w.down.length && !(t && day >= t.at - 1)) this._replant();
      if (!t) return; if (!t.ask && day >= t.at - ASK) { t.ask = 1; this._ask('typhoon', { at: t.at }, t.at - 2) }
      if (day === t.at) { this._now = null; this.emit('sky', { k: 'start', ty: t }); this._note(t.hit ? 'bad' : 'warn', t.hit ? `颱風${t.name}登陸了，風雨很大` : `颱風${t.name}偏離了，只掃到外圍`, undefined, undefined, 'tys' + t.at, 1) }
      if (t.hit && day >= t.at && day < t.at + GALE) this._blow(t);
      if (day === t.at + GALE) { this._now = null; this._after(t) } if (day >= t.at + GALE + (t.hit ? 10 : 3)) { w.ty = null; this._now = null } },
    _blow(t) { // 風雨中的一天：倒樹、停電、屋頂受損、有人受傷
      const e = this._gale() * (1 - .62 * t.prep), day = this.day, r = k => this._hs(day, 200 + k), L = this._L; if (e < .05 || !L.length) return; const pop = this.stats.pop, tr = [];
      let n = Math.round(e * 9 + r(0)); for (let k = 0; k < 160 && n > 0; k++) { const i = r(k + 1) * NN | 0; if (!this.trees[i] || this.terrain[i] || !this.isOwned(i % N, i / N | 0)) continue; this.trees[i]--; this.wx.down.push([i, 1]); tr.push(i); t.tree++; n-- } if (tr.length) { this._ad = true; this.emit('trees', { cells: this._cells(tr) }) }
      const cut = this._mod('nocut') ? 0 : Math.round(Math.min(40, L.length * .02) * e + r(170)); /* 電線都在地下就吹不斷 */ for (let k = 0; k < cut; k++) { const b = L[r(180 + k) * L.length | 0]; if (b.progress < 1 || b._tp > day || b.flags & FLAG.ABANDON || b._c && b._c.cat === 'power') continue; b._tp = day + 5 + Math.round((5 + 13 * r(230 + k)) * (1 - .5 * t.prep)); t.cut++ }
      if (r(290) < e * .5) { const b = L[r(291) * L.length | 0]; if (b._Z && b.progress === 1 && !(b.flags & (FLAG.ABANDON | FLAG.FIRE)) && b._a < 9) { b.progress = .4; b._fix = 1; t.dmg++; this.emit('change', { b }) } }
      for (let k = 0, q = e * (t.off ? .25 : 1.1) * (1 + pop / 9000); k < 6 && r(292 + k * 2) < q - k; k++) { const b = L[r(293 + k * 2) * L.length | 0]; if (b.pop && !b._ts) { b._ts = day + 9; b.flags |= FLAG.SICK; t.hurt++; if (this._sv1(b, 'health') > .15) this._send('ambulance', 'health', b); this.emit('change', { b }) } } },
    _after(t) { // 清點損失
      const cost = Math.round((t.tree * 22 + t.cut * 30 + t.dmg * 260) / 10) * 10; if (cost) this._pay(cost); if (t.hit) { this.life.gale++; if (!t.hurt) this.life.safe++ } const calm = !t.hit, v = calm ? (t.off ? .015 : .008) : t.off ? .025 : -.075; this._mood('ty', v, t.hit && !t.off ? 130 : 80, calm ? t.off ? '多放了幾天假' : '颱風沒來' : t.off ? '颱風時平安在家' : '颱風天還要上班');
      t.cost = cost; this.emit('sky', { k: 'end', ty: { ...t } }); const s = calm ? t.off ? `颱風${t.name}沒有來，店家白白關了幾天` : `颱風${t.name}走遠了，一切照常` : `颱風${t.name}過去了：倒了 ${t.tree} 棵樹、${t.cut} 棟停電、${t.dmg} 棟屋頂受損，清理花了 ${fmt(cost)}`; this._note(calm ? 'info' : 'warn', s, undefined, undefined, 'tye' + t.at, 1); this.wx.log = { day: this.day, text: s } },
    _replant() { // 倒掉的樹慢慢補種回去
      const w = this.wx, c = []; for (let k = 0; k < 2 && w.down.length; k++) { const [i, v] = w.down.shift(); if (this.trees[i] < 3 && !this.road[i] && !this.elev[i] && !this.cellB[i] && !this.pyl[i] && !this.zone[i]) { this.trees[i] += v; c.push(i) } } if (c.length) { this._ad = true; this.emit('trees', { cells: this._cells(c) }) } } };
  for (const k of Object.getOwnPropertyNames(P)) Object.defineProperty(Sim.prototype, k, Object.getOwnPropertyDescriptor(P, k)) }
