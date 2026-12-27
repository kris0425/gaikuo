// 蓋出挑戰的起始城市：node tools/quest-make.mjs [關卡…]，成品放 quest/關卡.json。
// 每一座都是先畫好街道圖、放好學校廟宇、真的讓它長好幾年，最後才留下那一關的難題。改了模擬的係數以後要重跑，再跑 test/quest.mjs。
import fs from 'node:fs'; import { Sim } from '../js/sim.js'; import { N, T, CAT, ROAD, ZONE, FARMS, TREES, MILESTONES, LOANS, FLAG, ix, inMap } from '../js/data.js';
const OUT = new URL('../quest/', import.meta.url).pathname, { RL, RH, CL, CH, IN, OF } = ZONE, D4 = [[0, 1], [1, 0], [0, -1], [-1, 0]], [ST, AV, HW] = [1, 2, 3], TREE = Object.fromEntries(TREES.filter(Boolean).map(t => [t.key, t.id])), FM = Object.fromEntries(FARMS.filter(Boolean).map(t => [t.key, t.id]));

export class Town {
  constructor(map, no, o = {}) { const s = this.s = new Sim({ map, mapNo: no, seed: o.seed || .5, own: true, level: o.level }); s.disasters = false; s.milestone = o.ms; s.stats.money = 9e6; this.rich = true; this.miss = []; for (const [x, z] of o.land || []) { s.owned[z * 4 + x] = 1; s.k.bought++ } for (let i = 0; i < N * N; i++) if (s.fixed[i] && s.isOwned(i % N, i / N | 0)) s.fixed[i] = 0 }
  // 一條路：依序經過這些點
  road(t, ...P) { for (let i = 0; i + 1 < P.length; i++) { const r = this.s.buildRoad(t, ...P[i], ...P[i + 1]); if (!r.ok) this.miss.push(`路 ${P[i]}→${P[i + 1]}：${r.reason}`) } return this }
  zone(z, ...R) { for (const r of R) { const p = this.s.paintZone(z, ...r); if (!p.ok) this.miss.push(`分區 ${r}：${p.reason}`) } return this }
  // 離 (x, z) 最近、放得下的地方；大門盡量朝路
  put(key, x, z, o = {}) {
    const s = this.s, c = CAT[key], R = o.r ?? 7; let best = null, bs = 1e9; const front = (a, b, w, d, k) => { let n = 0; const [dx, dz] = D4[k]; for (let p = 0; p < (k & 1 ? d : w); p++) { const X = k & 1 ? (dx > 0 ? a + w : a - 1) : a + p, Z = k & 1 ? b + p : (dz > 0 ? b + d : b - 1); if (inMap(X, Z) && s.road[ix(X, Z)] && s.road[ix(X, Z)] < 3) n++ } return n };
    for (let b = z - R; b <= z + R; b++) for (let a = x - R; a <= x + R; a++) for (let k = 0; k < 4; k++) { if (o.rot != null && k != o.rot) continue; const w = k & 1 ? c.d : c.w, d = k & 1 ? c.w : c.d, rot = c.shore ? s.shoreRot(a, b, w, d, k, key) : k, v = Math.hypot(a + (w - 1) / 2 - x, b + (d - 1) / 2 - z) - front(a, b, w, d, rot) * .4; if (v >= bs) continue; const p = s.previewPlace(key, a, b, rot); if (p.ok) { bs = v; best = [a, b, rot] } }
    if (!best) { this.miss.push(`${c.name} ${x},${z} 放不下`); return this } const r = s.place(key, ...best); if (!r.ok) this.miss.push(c.name + r.reason); this.last = r.id; return this }
  many(key, ...P) { for (const p of P) this.put(key, ...p); return this }
  tree(k, ...R) { for (const r of R) { const p = this.s.plant(TREE[k], ...r); if (!p.ok) this.miss.push(`樹 ${r}：${p.reason}`) } return this }
  farm(k, ...R) { for (const r of R) { const p = this.s.plantFarm(FM[k], ...r); if (!p.ok) this.miss.push(`田 ${r}：${p.reason}`) } return this }
  lines() { for (const k of ['wire', 'pipe']) this.s.autoLine(k, true); return this }
  // 讓它自己長；錢當作用不完，每三個月補接一次水電
  grow(days, f) { const s = this.s; for (let d = 0; d < days; d++) { if (this.rich) s.stats.money = 9e6; if (this.rich && d % 90 === 5) this.lines(); f?.(s, d); s.step() } return this }
  // 收尾：真正的市庫、貸款、稅率；帳本的走勢接得上現在的錢；沒看過的信和要決定的事都清掉
  end(o) {
    const s = this.s, S = s.stats; this.rich = false; if (o.taxes) for (const k in s.taxes) s.setTax(k, typeof o.taxes == 'number' ? o.taxes : o.taxes[k] ?? 9); s.loans = (o.loans || []).map(([i, left]) => ({ i, name: LOANS[i].name, amount: LOANS[i].amount, monthly: LOANS[i].monthly, left }));
    S.money = 9e6; for (let d = 0; d < (o.settle ?? 60); d++) { o.f?.(s, d); s.step(); S.money = Math.max(S.money, 5e6) } while (o.mo ? s.day % 360 !== (o.mo - 1) * 30 + 1 : s.day % 30 !== 1) { s.step(); S.money = 9e6 } /* 從月初開始；mo 是幾月 */
    s.disasters = o.disasters ?? true; S.money = o.money; s.k.debt = 0; s.k.help = 0; s.k.nt = {}; s.k.poor = 0; s.k.bought = o.bought ?? s.k.bought; const L = s.life; L.mail = []; L.card = null; L.nc = s.day + (o.card ?? 45); L.nm = s.day + 12; L.mood = []; L.fest = []; L.paid = 0; s._undo = []; s._tally();
    S.history = S.history.slice(-24); const n = S.history.length; S.history.forEach((h, i) => { h.money = Math.round((o.money - S.net * (n - 1 - i)) / 10 + Math.sin(i * 1.7) * 60) * 10; if (o.past) h.money = Math.round(o.past(n - 1 - i)) }); return this }
  save(id, name) { const s = this.s; s.name = name; const j = slim(s.serialize(), s); fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(OUT + id + '.json', JSON.stringify(j)); this.tell(id, name); if (this.miss.length) console.log('  ✗', this.miss.join('\n  ✗ ')); return s }
  tell(id, name) { const s = this.s, S = s.stats, p = v => Math.round(v * 100) + '%'; console.log(`✓ ${id} ${name}：第 ${s.day} 天、${S.pop} 人、${s.buildings.size} 棟、市庫 ${Math.round(S.money)}、每月 ${Math.round(S.net)}、滿意 ${p(S.happy)}、順暢 ${p(S.traffic)}、教育 ${p(S.edu)}、電 ${S.power.use}/${S.power.cap}、水 ${S.water.use}/${S.water.cap}、污水 ${S.sewage.use}/${S.sewage.cap}、垃圾 ${S.garbage.use}/${S.garbage.cap}、${s.taxes.rl}% 稅，${(fs.statSync(OUT + id + '.json').size / 1024).toFixed(0)} KB`) } }
// 存檔瘦身：樹只記和原本地圖不同的；地價、污染記粗一點（玩幾天就自己算回來）；外觀號由畫面自己挑
const rle = a => { const o = []; for (let i = 0; i < a.length;) { let n = 1; while (i + n < a.length && a[i + n] === a[i] && n < 255) n++; if (n > 2 || a[i] === 255) { o.push(255, n, a[i]); i += n } else o.push(a[i++]) } return Buffer.from(o).toString('base64') }, unrle = s => { const a = Buffer.from(s, 'base64'), o = new Uint8Array(N * N); let j = 0; for (let i = 0; i < a.length;) if (a[i] === 255) { o.fill(a[i + 2], j, j + a[i + 1]); j += a[i + 1]; i += 3 } else o[j++] = a[i++]; return o };
function slim(j, s) {
  const raw = new Sim({ map: j.map, mapNo: j.mapNo, mapSeed: j.mapSeed, own: true }).trees, own = i => s.isOwned(i % N, i / N | 0), q = (a, f) => rle(a.map(f)); delete j.looks; j.tx = q(s.trees, (v, i) => v ^ raw[i]); delete j.trees;
  j.val = q(unrle(j.val), (v, i) => { const k = own(i) ? 6 : 20; return Math.min(250, Math.round(v / k) * k) }); j.pol = q(unrle(j.pol), (v, i) => { const k = own(i) ? 8 : 16; return Math.round(v / k) * k }); j.stats.history.forEach(h => { h.happy = Math.round(h.happy * 100) / 100 }); return j }

const MAKE = {
  farm() { // 竹坑村：山腳下一條街、幾塊田。年輕人想回來種田，等人帶頭
    const t = new Town('valley', 12, { ms: 1, seed: .42 });
    t.road(ST, [64, 64], [77, 64]).road(ST, [58, 56], [58, 72]).road(ST, [66, 57], [66, 71]).road(ST, [58, 57], [66, 57]).road(ST, [58, 71], [70, 71]).road(ST, [74, 52], [74, 64]).road(ST, [48, 64], [48, 73]).road(ST, [44, 64], [44, 57]);
    t.put('tudi', 67, 65).put('kinder', 63, 69).put('pocket', 61, 61).put('wind', 54, 58).put('tower', 57, 73).put('pump', 80, 48).put('outlet', 80, 74).put('landfill', 40, 56).many('fhouse', [72, 61], [50, 71]);
    t.zone(RL, [59, 58, 65, 60], [59, 62, 63, 63], [59, 65, 62, 67], [64, 67, 65, 70]).zone(CL, [64, 65, 65, 66], [67, 62, 69, 63]).zone(IN, [50, 65, 54, 67]);
    t.farm('rice', [75, 53, 79, 62]).farm('veg', [49, 66, 53, 66], [45, 66, 47, 73], [49, 68, 49, 73], [51, 73, 53, 75]).farm('fruit', [69, 54, 73, 57]);
    t.tree('cherry', [58, 64, 72, 64]).tree('bamboo', [54, 53, 57, 55]).lines(); t.grow(700); t.end({ money: 55000, taxes: 9, card: 90, settle: 50, mo: 3 }); return t.save('farm', '竹坑村') },
  debt() { // 汐尾鎮：前任鎮長什麼都蓋、稅又收得少。設施蓋太多、經費開到最大、兩筆貸款
    const t = new Town('bay', 4, { ms: 3, seed: .61 });
    t.road(AV, [44, 48], [76, 48]).road(ST, [64, 34], [64, 85]).road(ST, [57, 36], [57, 56]).road(ST, [71, 36], [71, 83]).road(ST, [50, 36], [50, 54]).road(ST, [50, 36], [71, 36]).road(ST, [40, 42], [76, 42]).road(ST, [50, 54], [76, 54]).road(ST, [76, 42], [76, 68]).road(ST, [60, 61], [76, 61]).road(ST, [60, 54], [60, 76]).road(ST, [60, 68], [76, 68]).road(ST, [60, 76], [74, 76]).road(ST, [64, 83], [74, 83], [74, 76]).road(ST, [40, 42], [40, 48]);
    // 老街：廟口、市場、學校
    t.put('temple', 67, 51).put('market', 61, 51).put('elem', 67, 58).put('elem', 53, 39).put('elem', 67, 72).put('high', 60, 38).put('high', 74, 58);
    t.many('clinic', [54, 51], [73, 45], [62, 65], [67, 79]).many('fire', [47, 45], [73, 51], [62, 73]).many('police', [53, 45], [67, 45], [73, 72], [67, 33]).many('koban', [58, 58], [75, 63]);
    t.many('park', [62, 58], [73, 65], [53, 57], [67, 39]).many('play', [58, 45], [70, 65]).many('pocket', [65, 80], [59, 72]).put('sport', 47, 39).put('pool', 73, 79).put('garden', 76, 71).put('pier', 67, 87).put('light', 72, 88).put('gate', 48, 51).put('church', 54, 33);
    t.many('coal', [38, 45], [36, 39], [36, 51]).many('bigpump', [77, 36], [77, 40]).many('outlet', [61, 88], [76, 86]).put('wwtp', 57, 90).put('landfill', 34, 34).put('recyc', 44, 51).put('recyc', 41, 39).many('bigwind', [60, 86], [70, 87], [74, 34]);
    t.zone(CL, [51, 43, 70, 47], [61, 49, 70, 53], [72, 43, 75, 53]).zone(IN, [37, 43, 49, 47], [41, 37, 49, 41]).zone(RL, [58, 55, 75, 82], [51, 37, 70, 41], [51, 49, 59, 53], [51, 32, 70, 35]);
    t.tree('flame', [58, 48, 75, 48]).tree('shower', [64, 55, 64, 75]).tree('palm', [64, 83, 74, 83]).lines(); t.grow(900);
    t.end({ money: 16000, taxes: 5, loans: [[0, 34], [1, 40]], settle: 90, f: (s, d) => { if (!d) for (const k in s.budgets) s.setBudget(k, 1.4) } }); return t.save('debt', '汐尾鎮') },
  water() { // 墨溪市：溪從市中心穿過去，工廠和排污站都在上游，抽水站在下游
    const t = new Town('basin', 15, { ms: 4, seed: .33 });
    t.road(AV, [80, 64], [57, 64]).road(ST, [57, 64], [38, 64]).road(AV, [64, 44], [64, 80]).road(ST, [57, 46], [57, 80]).road(ST, [71, 50], [71, 80]).road(ST, [78, 44], [78, 80]).road(ST, [48, 46], [78, 46]).road(ST, [52, 52], [78, 52]).road(ST, [57, 58], [78, 58]).road(ST, [57, 70], [78, 70]).road(ST, [57, 76], [78, 76]).road(ST, [44, 56], [44, 80]).road(ST, [38, 58], [38, 80]).road(ST, [38, 58], [44, 58]).road(ST, [38, 70], [48, 70]).road(ST, [38, 80], [44, 80]).road(ST, [48, 46], [48, 40], [57, 40], [57, 46]);
    t.put('temple', 60, 67).put('market', 67, 61).put('elem', 67, 73).put('elem', 41, 67).put('high', 60, 73).put('clinic', 60, 55).put('clinic', 41, 73).put('hospital', 74, 61).put('fire', 74, 55).put('fire', 47, 60).put('police', 67, 55).put('sport', 60, 82).put('park', 41, 61).many('play', [68, 67], [74, 67]).many('pocket', [47, 72], [56, 60], [56, 68], [80, 66]).put('church', 74, 49).put('bus', 63, 63).put('bus', 45, 65).put('bus', 72, 57);
    t.put('coal', 54, 43).put('coal', 82, 52).put('coal', 82, 74).many('pump', [54, 73], [55, 75], [50, 76]).put('treat', 82, 82).put('incin', 74, 41);
    t.zone(RL, [35, 56, 47, 77], [55, 59, 63, 80], [65, 74, 81, 80], [65, 47, 81, 60], [72, 65, 80, 74]).zone(IN, [46, 41, 56, 51], [58, 41, 63, 45], [58, 47, 62, 51], [65, 43, 77, 45], [72, 72, 77, 75], [79, 55, 81, 62], [45, 74, 48, 80]).zone(CH, [58, 61, 63, 63], [65, 65, 70, 67]).zone(CL, [58, 65, 63, 69], [45, 63, 49, 66], [72, 60, 77, 63], [65, 61, 70, 63]).zone(OF, [65, 47, 70, 51], [65, 53, 70, 57]).zone(RH, [58, 53, 63, 57], [65, 68, 70, 72]);
    t.tree('flame', [64, 53, 64, 80]).tree('lilac', [57, 58, 57, 76]).tree('gold', [44, 58, 44, 74]).lines(); t.grow(1300);
    // 難題：便宜的排污站蓋在上游，焚化廠換成市區邊的掩埋場
    const s = t.s, rm = k => { for (const b of [...s.buildings.values()]) if (b.type === k) s.bulldoze(b.x, b.z, b.x, b.z) }; rm('treat'); rm('incin'); t.many('outlet', [47, 57], [45, 54], [46, 51]).many('landfill', [35, 83], [74, 41]).lines();
    t.end({ money: 26000, taxes: 9, loans: [[0, 38], [1, 46]], settle: 240, mo: 5, f: (s, d) => { if (d % 60 === 5) t.lines() } }); return t.save('water', '墨溪市') },
  jam() { // 三汊市：家在河的南邊，公司和工廠在北邊，中間只有一座窄橋
    const t = new Town('delta', 5, { ms: 5, seed: .71 });
    t.road(AV, [54, 64], [76, 64]).road(ST, [76, 64], [92, 64]).road(ST, [86, 36], [86, 64]).road(ST, [92, 36], [92, 64]).road(AV, [78, 36], [78, 57]).road(ST, [70, 36], [70, 50]).road(ST, [70, 36], [92, 36]).road(ST, [70, 43], [92, 43]).road(AV, [70, 50], [92, 50]).road(AV, [78, 57], [86, 57]).road(AV, [86, 50], [86, 61]).road(ST, [86, 57], [92, 57]);
    t.road(ST, [52, 58], [66, 58]).road(ST, [58, 52], [58, 92]).road(ST, [65, 58], [65, 92]).road(ST, [73, 64], [73, 92]).road(ST, [52, 58], [52, 86]).road(ST, [80, 72], [80, 90]).road(ST, [52, 71], [80, 71], [80, 72]).road(ST, [48, 78], [87, 78]).road(ST, [46, 86], [87, 86]).road(ST, [87, 78], [87, 86]).road(ST, [58, 92], [73, 92]).road(ST, [48, 78], [48, 86]);
    // 南邊：廟口、學校、公園；北邊：工業區和新的商辦
    t.put('temple', 62, 67).put('market', 55, 67).many('elem', [55, 75], [69, 75], [77, 82], [82, 47]).put('high', 61, 82).put('univ', 90, 61).put('hospital', 76, 75).many('clinic', [55, 82], [82, 39]).put('firehq', 69, 89).put('fire', 74, 47).put('policehq', 62, 89).put('police', 89, 47).put('library', 69, 61).put('sport', 83, 82).many('park', [62, 74], [55, 90], [74, 40], [84, 75], [77, 89]).many('play', [68, 80], [51, 74], [61, 56], [84, 60]).put('pier', 50, 90).put('church', 55, 61).many('pocket', [75, 68], [67, 73], [90, 40]);
    t.many('gas', [89, 33], [83, 33]).many('bigpump', [66, 33], [66, 36]).put('treat', 95, 54).put('treat', 92, 82).put('incin', 95, 40);
    t.zone(RL, [44, 55, 92, 95]).zone(IN, [71, 32, 95, 42], [87, 44, 95, 56]).zone(OF, [79, 51, 91, 56], [79, 58, 88, 62]).zone(CH, [71, 44, 77, 49], [74, 51, 77, 56]).zone(CL, [57, 62, 75, 66], [53, 59, 57, 63]).zone(RH, [59, 65, 72, 77], [66, 79, 72, 85]);
    t.tree('rain', [58, 64, 73, 64]).tree('pink', [58, 72, 58, 91]).tree('shower', [65, 72, 65, 91]).tree('banyan', [52, 72, 52, 85]).lines(); t.grow(1500);
    t.end({ money: 90000, taxes: 9, settle: 90, mo: 9 }); return t.save('jam', '三汊市') } };
const want = process.argv.slice(2); if (process.argv[1].endsWith('quest-make.mjs')) for (const k of want.length ? want : Object.keys(MAKE)) MAKE[k]();
