// 挑戰的規則：每一關照合理玩家的做法真的玩到過關；放著不動、亂蓋都不會過；存檔讀檔後一樣；時間到會結束。
// node test/quest.mjs [關卡…]；V=1 每個月印一行。機器人只用玩家按得到的公開方法。
import fs from 'node:fs'; import { Sim } from '../js/sim.js'; import { N, T, CAT, CATS, ROAD, ZONE, FARMS, FLAG, ix, inMap } from '../js/data.js'; import { QUESTS, QUEST, METRIC, MEDAL, HOLD, BROKE } from '../js/sim-quest.js'; import { Bot } from './sim-bot.mjs';
const D = new URL('..', import.meta.url).pathname, V0 = +process.env.V || 0; let bad = 0; const ok = (t, v, x = '') => { if (!v) bad++; console.log((v ? '✓ ' : '✗ ') + t, v ? '' : x) };
export const open = id => { const Q = QUEST[id], s = Q.file ? Sim.load(fs.readFileSync(D + 'quest/' + id + '.json', 'utf8')) : new Sim({ own: true, ...Q.new }); s.beginQuest(id); return s };

/* ── 玩家會做的動作 ── */
const all = (s, k) => [...s.buildings.values()].filter(b => b.type === k), rm = (s, b) => s.bulldoze(b.x, b.z, b.x, b.z), wire = s => { s.autoLine('wire'); s.autoLine('pipe') };
// 離 (x, z) 最近放得下的地方；over 可以拆舊房子
function put(s, key, x, z, o = {}) {
  const c = CAT[key], R = o.r ?? 12; if (!s.unlocked(key) || s.money < c.cost + (o.keep ?? 1000)) return false; let best = null, bs = 1e9; for (let b = Math.round(z) - R; b <= z + R; b++) for (let a = Math.round(x) - R; a <= x + R; a++) for (let k = 0; k < 4; k++) { const w = k & 1 ? c.d : c.w, d = k & 1 ? c.w : c.d, v = Math.hypot(a + (w - 1) / 2 - x, b + (d - 1) / 2 - z); if (v >= bs + (o.over ? 6 : 0)) continue; const p = s.previewPlace(key, a, b, k, o.over); if (!p.ok) continue; const u = v + (p.over ? p.over.n * 1.5 + p.over.svc * 20 : 0); if (u < bs) { bs = u; best = [a, b, k] } }
  return best ? s.place(key, ...best, o.over).ok : false }
const road = (s, ...P) => { for (let i = 0; i + 1 < P.length; i++) if (!s.previewRoad(1, ...P[i], ...P[i + 1]).ok) return false; let c = 0; for (let i = 0; i + 1 < P.length; i++) c += s.previewRoad(1, ...P[i], ...P[i + 1]).cost; if (s.money < c + 500) return false; for (let i = 0; i + 1 < P.length; i++) s.buildRoad(1, ...P[i], ...P[i + 1]); return true }, field = (s, k, ...r) => { const p = s.previewFarm(k, ...r); return p.ok && s.money > p.cost + 500 && s.plantFarm(k, ...r).ok }, zone = (s, z, ...R) => { for (const r of R) s.paintZone(z, ...r) };
const taxes = (s, v) => { for (const k in s.taxes) s.setTax(k, v) };

// 每一關的玩法：f(s, d, m)。d 是開始後第幾天；m(k, 天, 做什麼) 到了那天做一次，回傳 false 表示還不行、明天再試
const PLAY = {
  first(s, d, m, L) { const b = L.b ||= new Bot(s, 'good'); if (d % 2 === 0) b.act(); if (d % 10 === 4) wire(s) },
  farm(s, d, m) { // 先補農家、把荒的田顧好，再沿河開水田；八百人以後農會、魚塭、茶園
    m('h1', 1, () => put(s, 'fhouse', 72, 55, { r: 6 })); m('r1', 3, () => road(s, [74, 52], [74, 38])); m('f1', 4, () => field(s, 1, 75, 41, 79, 51)); m('h2', 5, () => put(s, 'fhouse', 73, 46, { r: 5 }));
    m('z1', 8, () => road(s, [58, 72], [58, 78], [70, 78], [70, 71]) && (zone(s, ZONE.RL, [59, 72, 69, 77], [55, 65, 57, 78]), zone(s, ZONE.CL, [71, 65, 73, 70], [70, 65, 70, 70]), zone(s, ZONE.IN, [45, 57, 47, 63], [41, 58, 43, 63], [49, 61, 54, 63]), true)); m('w1', 30, () => put(s, 'wind', 54, 56)); m('w2', 31, () => put(s, 'tower', 56, 74)); m('l1', 32, () => wire(s));
    m('r2', 50, () => road(s, [48, 73], [48, 84])); m('f2', 51, () => field(s, 3, 43, 76, 47, 85)); m('h3', 52, () => put(s, 'fhouse', 50, 80, { r: 4 })); for (const [i, x, z] of [[1, 62, 73], [2, 62, 66], [3, 60, 59], [4, 67, 76]]) m('pk' + i, 20 + i * 12, () => put(s, 'pocket', x, z, { over: 1 })); m('w3', 90, () => put(s, 'wind', 54, 60)); m('cl', 95, () => put(s, 'clinic', 66, 74, { over: 1 })); m('l2', 100, () => wire(s));
    m('r3', 120, () => road(s, [66, 57], [66, 44], [74, 44])); m('f3', 121, () => field(s, 2, 67, 45, 71, 52)); m('h4', 122, () => put(s, 'fhouse', 64, 50, { r: 4 })); m('z2', 125, () => (zone(s, ZONE.RL, [59, 79, 69, 81], [71, 76, 73, 79]), true)); m('el', 150, () => put(s, 'elem', 62, 84) || put(s, 'elem', 62, 75, { over: 1 }));
    m('co', 160, () => s.unlocked('fcoop') && put(s, 'fcoop', 64, 54, { r: 14 })); m('r4', 165, () => s.unlocked('fcoop') && road(s, [74, 64], [74, 78])); m('f4', 166, () => field(s, 5, 75, 65, 79, 74)); m('h5', 167, () => put(s, 'fhouse', 72, 70, { r: 6 })); m('w4', 170, () => put(s, 'wind', 54, 62)); m('l3', 172, () => wire(s));
    m('r5', 200, () => road(s, [48, 84], [38, 84])); m('f5', 201, () => field(s, 4, 34, 78, 38, 83)); m('h6', 202, () => put(s, 'fhouse', 40, 82, { r: 4 })); m('l4', 230, () => wire(s)) },
  water(s, d, m) { // 先救水，再一樣一樣換掉會臭的；電廠要等新的接手才拆
    m('tr', 2, () => put(s, 'treat', 82, 84, { r: 16 })); m('l1', 3, () => { wire(s); return s.stats.sewage.cap > 1800 }); m('out', 12, () => { if (s.stats.sewage.cap < 3000) return false; all(s, 'outlet').forEach(b => rm(s, b)); wire(s) }); m('cl', 5, () => s.setPolicy('clean', true).ok);
    m('in', 40, () => put(s, 'incin', 84, 44, { r: 16 })); m('l2', 50, () => { if (s.stats.garbage.cap < 1500) return false; all(s, 'landfill').forEach(b => rm(s, b)); wire(s) }); for (const [i, x, z] of [[1, 84, 68], [2, 60, 86]]) m('g' + i, 60 + i, () => put(s, 'geo', x, z, { r: 16 }));
    for (let i = 0; i < 3; i++) m('c' + i, 62 + i, () => { wire(s); const P = s.stats.power, b = all(s, 'coal').at(-1); if (P.cap - 600 < P.use * 1.08) return false; rm(s, b); wire(s) }); m('po', 30, () => put(s, 'police', 41, 58, { over: 1 })) },
  jam(s, d, m) { // 第二座橋、把主要的巷道拓寬、公車站，再拉一條捷運過河
    const up = (...L) => { for (const r of L) { const p = s.previewRoad(2, ...r, true); if (p.ok && s.money > p.cost + 3000) s.buildRoad(2, ...r, true); else if (p.ok) return false; else if (V0) console.log('路', r, p.reason) } return true };
    m('b0', 1, () => up([76, 64, 86, 64], [86, 61, 86, 64])); m('b1', 2, () => up([65, 58, 78, 58], [78, 58, 78, 57])); m('u1', 4, () => up([65, 58, 65, 86], [58, 58, 58, 86])); m('u2', 12, () => up([52, 71, 80, 71], [73, 64, 73, 86])); m('u3', 20, () => up([52, 58, 66, 58], [52, 58, 52, 86], [48, 78, 87, 78]));
    [[62, 60], [55, 74], [62, 76], [69, 73], [76, 80], [82, 52], [76, 47], [89, 53], [82, 41], [90, 60]].forEach(([x, z], i) => m('bus' + i, 6 + i * 2, () => put(s, 'bus', x, z, { over: 1 }))); m('b2', 40, () => up([80, 72, 88, 72], [88, 72, 88, 64])); m('mrt', 50, () => { const p = s.previewRoad(5, 62, 88, 86, 47, true); return p.ok && s.money > p.cost + 5000 ? s.buildRoad(5, 62, 88, 86, 47, true).ok : !p.ok && (console.log('捷運', p.reason), true) });
    m('u4', 32, () => up([86, 64, 92, 64], [92, 50, 92, 64], [70, 43, 92, 43], [58, 86, 80, 86])); m('po', 60, () => put(s, 'police', 55, 80, { over: 1 })); m('fi', 61, () => put(s, 'fire', 55, 69, { over: 1 })); for (const [i, x, z] of [[0, 62, 80], [1, 75, 76], [2, 55, 82]]) m('pk' + i, 80 + i, () => put(s, 'park', x, z, { over: 1 })) },
  debt(s, d, m) { m('bud', 2, () => { for (const [k] of [['road'], ...CATS]) s.setBudget(k, 1) }); m('tax', 3, () => taxes(s, 10)); m('coal', 8, () => { all(s, 'coal').slice(1).forEach(b => rm(s, b)); wire(s) }); m('water', 12, () => { rm(s, all(s, 'bigpump')[1]); wire(s) });
    m('high', 20, () => s.setOn(all(s, 'high')[0].id, false)); m('fire', 25, () => { rm(s, all(s, 'fire')[2]); rm(s, all(s, 'clinic')[3]); rm(s, all(s, 'elem')[2]) }); for (const i of [0, 1]) m('pay' + i, 60, () => { const v = s.loanDue(i); return s.money > v + 6000 && s.repayLoan(i).ok }) } };

// pace：熟練的人 1；慢慢來的人每件事晚一點、想到才做
export function run(id, pace = 1, days = 9999, f = PLAY[id], V = 0) {
  const s = open(id), Q = QUEST[id], did = {}, L = {}; let d = 0; const m = (k, at, g) => { if (did[k] || d < (pace > 1 ? 20 + at * pace : at)) return; if (g() !== false) did[k] = d };
  for (; !s.quest.end && d < days; d++) { if (f && (pace === 1 || d % 6 === 0)) f(s, d, m, L); s.step(); if (V && s.day % (+process.env.EV || 90) === 0) say(s) } L.did = did; return { s, d, L } }
const say = s => { const v = s.questView(), S = s.stats; console.log(`   ${String(v.used).padStart(4)} 天　${v.goals.map(g => `${g.ok ? '●' : '○'}${g.name} ${g.text}/${g.need}`).join('　')}　｜${S.pop} 人 $${Math.round(S.money)} ${Math.round(S.net)}/月 滿${Math.round(S.happy * 100)} 順${Math.round(S.traffic * 100)}`) };

if (process.argv[1].endsWith('quest.mjs')) {
  const want = process.argv.slice(2); for (const Q of QUESTS) {
    if (want.length && !want.includes(Q.id)) continue; const s0 = open(Q.id), v0 = s0.questView(); console.log(`── ${Q.name}（${Q.town}）　${v0.goals.map(g => g.name + ' ' + g.text + ' → ' + g.need).join('、')}`);
    const a = run(Q.id, 1, 9999, PLAY[Q.id], V0); if (V0) say(a.s); ok(`熟練的人：${a.d} 天 ${MEDAL[a.s.quest.medal] || a.s.quest.end + ' ' + a.s.quest.why}（期限 ${Q.days}）`, a.s.quest.medal === 1); if (V0 > 2) console.log(JSON.stringify(a.L.did));
    const b = run(Q.id, 2.5, 9999, PLAY[Q.id], V0 > 1); if (V0) say(b.s); ok(`慢慢來的人：${b.d} 天 ${MEDAL[b.s.quest.medal] || b.s.quest.end + ' ' + b.s.quest.why}`, b.s.quest.end === 'win' && b.s.quest.medal > 1);
    const c = run(Q.id, 1, 9999, null); if (V0) say(c.s); ok(`放著不動：${c.d} 天 ${c.s.quest.end} ${c.s.quest.why || ''}`, c.s.quest.end === 'lose');
  } console.log(bad ? bad + ' 項不對' : '全部正確'); process.exit(bad ? 1 : 0) }
