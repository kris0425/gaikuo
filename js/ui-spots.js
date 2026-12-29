// 地點的聲音：鏡頭靠近哪裡，就聽得到那裡。這裡只算「有什麼、多大聲、在左邊還是右邊」，播放在 ui-amb.js。
// 一直有的（BED）：遊樂園的人聲、動物園、球場、海鷗、下課的操場、夜市、工廠、工地、噴泉。
// 偶爾一聲（ONE）：獅子、歡呼、火車進站、汽笛、公雞、狗。照點敲的（AT）：廟鐘、教堂鐘樓、學校鐘聲。
import { N, CELL, HALF, FLAG } from './data.js';

const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x) }, SHUT = FLAG.FIRE | FLAG.ABANDON | FLAG.NOROAD;
const PLUG = /^(amuse|wheel|zoo|stadium|dome|pool|market|fount|train|aqua)$/; // 沒電就安靜；海鷗、廟鐘、公園裡的小孩不用電
// 幾點到幾點有聲音，頭尾慢慢來；過了半夜就寫超過 24
const gate = (h, a, b) => { if (h < a - .5) h += 24; return ss(a - .4, a + .3, h) * (1 - ss(b - .3, b + .4, h)) };

// 種類 → [循環, 多大聲, 傳多遠（公尺）, 幾點, 到幾點, 多怕雨 0–1]
const BREAK = (g, r) => [['kids', g * .42, r, 7.6, 16.6, 1], ['kids', g, r, 9.8, 11, 1], ['kids', g, r, 12, 13.5, 1], ['kids', g * .9, r, 15.4, 16.6, 1]]; // 上課小聲，下課和放學最熱鬧
const BED = {
  amuse: [['fair', 1, 70, 9, 22, 1]], wheel: [['fair', .5, 46, 10, 23, 1]], zoo: [['zoo', 1, 66, 5.2, 18.6, .6], ['fair', .2, 50, 9, 17.5, 1]],
  stadium: [['crowd', 1, 92, 17.7, 21.6, 1], ['crowd', .3, 60, 13, 16.8, 1]], dome: [['crowd', .42, 62, 18.6, 21.8, 0]], sport: [['kids', .4, 46, 7, 19.5, 1]],
  pier: [['gull', .85, 62, 5.2, 18.8, .8]], light: [['gull', .75, 62, 5.2, 18.8, .8]], ferry: [['gull', .5, 50, 5.2, 18.8, .8]], beach: [['gull', .5, 62, 5.2, 18.8, .8], ['kids', .5, 46, 9, 18.4, 1]], gondola: [['kids', .3, 38, 8, 20, 1]], camp: [['kids', .6, 40, 8, 21.5, 1]], tea: [['market', .26, 34, 10, 21.5, .6]], spring: [['fount', .55, 34, 0, 24, 0]], swing: [['kids', .7, 46, 8, 22.5, 1]], glide: [['kids', .34, 40, 7, 19, 1]], hotair: [['fair', .22, 44, 9, 22, 1]], pagoda: [['kids', .22, 34, 8, 18.5, 1]],
  biodome: [['fount', .7, 60, 7, 23, 0], ['kids', .4, 60, 9, 19, 1]], supert: [['fount', .5, 46, 7, 23, 0], ['market', .3, 56, 10, 22, .3]], games: [['crowd', .9, 110, 17.5, 22, 1], ['kids', .4, 70, 8, 17.5, 1]], fusion: [['works', .55, 70]], magic: [['fair', 1, 110, 8.5, 22.5, 1], ['kids', .5, 80, 9, 20, 1]], skylift: [['works', .22, 70], ['market', .3, 60, 7, 23, .3]],
  balfest: [['fair', .7, 100, 9, 22.5, 1], ['market', .5, 70, 10, 22, .8]], warmus: [['fount', .15, 40, 8, 20, 0]],
  ...Object.fromEntries(['racing', 'gpmon', 'gpsuz', 'gpspa', 'gpmza', 'gpsil'].map(k => [k, [['crowd', .9, 110, 9, 22, 1]]])), livehall: [['crowd', .5, 80, 17.5, 22.5, 1], ['fount', .1, 40, 8, 23, 0]], waterpk: [['kids', .9, 80, 8.5, 19, 1], ['fount', .7, 60, 8, 21, 0]], dam: [['fount', 1, 90, 0, 24, 0]], cpark: [['kids', .4, 60, 8, 18.6, 1], ['fount', .5, 60, 7, 23, 0]], megamall: [['market', .5, 70, 10, 22, .3], ['fount', .3, 40, 8, 23, 0]], cinepark: [['fair', .5, 70, 9, 22, 1]], cruise: [['gull', .8, 80, 5.2, 18.8, .8], ['market', .3, 60, 7, 21, .4]], shipyrd: [['works', .9, 90], ['gull', .4, 70, 5.2, 18.8, .8]], unicity: [['kids', .3, 70, 8, 18, 1]], skidome: [['kids', .4, 60, 9, 21, .2]], buddha: [['fount', .2, 40, 6, 20, 0]], helio: [['works', .25, 60]],
  seapln: [['gull', .5, 62, 5.2, 18.8, .8]], cargoap: [['works', .3, 70]], airfld: [['works', .1, 50, 5.6, 24.2]], airbase: [['works', .14, 60]], vertipt: [['fount', .12, 40, 7, 23, 0]],
  sydney: [['gull', .5, 62, 5.2, 18.8, .8], ['crowd', .2, 60, 18, 22.5, .6]], wmill: [['kids', .3, 50, 8.5, 18.5, 1], ['fount', .3, 46, 0, 24, 0]], taj: [['fount', .4, 46, 6, 21, 0]], colos: [['market', .3, 60, 9, 19, .8]],
  titan: [['kids', .4, 60, 9, 20, 1], ['works', .2, 50]], sphere: [['crowd', .4, 90, 17, 23, .4], ['fount', .4, 50, 8, 23, 0]], collide: [['works', .4, 80]], dino: [['kids', .6, 80, 8.5, 18.5, 1], ['fount', .5, 60, 0, 24, 0], ['zoo', .7, 80, 5.2, 18.6, .6]], wtree: [['kids', .3, 60, 8, 20, 1], ['fount', .3, 60, 0, 24, 0]], arcol: [['fount', .8, 90, 0, 24, 0], ['market', .3, 80, 7, 23, .3]],
  kinder: BREAK(.85, 34), elem: BREAK(1, 46), junior: BREAK(.75, 46), high: BREAK(.5, 46), play: [['kids', .75, 30, 8, 19, 1]], pool: [['kids', .7, 36, 9, 20, 1]], park: [['kids', .34, 34, 8, 18.6, 1]], skate: [['kids', .3, 28, 9, 20, 1]],
  fmarket: [['market', .6, 46, 5.4, 12.8, .6]], fport: [['gull', .8, 66, 5.2, 18.8, .8], ['market', .4, 44, 5, 11, .5]], fstay: [['kids', .5, 46, 9, 18, 1]], fcoop: [['works', .25, 44, 7.5, 17.5]],
  market: [['market', 1, 52, 16.8, 24.7, .6]], fmarket: [['market', .7, 40, 6.4, 17.6, .7]], fount: [['fount', 1, 38, 7.6, 23, 0]],
  coal: [['works', .9, 68]], gas: [['works', .7, 56]], geo: [['works', .5, 50]], incin: [['works', .8, 60]], recyc: [['works', .8, 44, 7, 18.5]], desal: [['works', .5, 50]], treat: [['works', .35, 44]], port: [['works', .6, 80], ['gull', .4, 70, 5.2, 18.8, .8]], sci: [['fount', .5, 34, 7.6, 22, 0]], airport: [['works', .16, 60, 5.6, 24.2]], landfill: [['works', .45, 50, 7, 17.5]] };
// 種類 → [聲音, 多大聲, 傳多遠, 幾點, 到幾點, 至少隔幾秒, 平均再等幾秒, 多怕雨]
const ONE = {
  zoo: [['roar', .5, 105, 5, 20.6, 24, 26, .5], ['howler', .3, 92, 5.2, 18, 30, 34, .5]], stadium: [['cheer', .5, 130, 17.9, 21.6, 12, 13, 1]],
  train: [['train', .46, 92, 5.4, 24.3, 30, 20, 0]], hsr: [['train', .34, 100, 5.8, 24.2, 36, 24, 0]], pier: [['horn', .4, 170, 5.4, 22, 44, 46, 0]], light: [['horn', .4, 170, 5.4, 22, 44, 46, 0]],
  games: [['cheer', .55, 150, 17.9, 21.8, 12, 13, 1]], pagoda: [['bell-2', .3, 70, 6, 20.6, 24, 32, .3]],
  fport: [['horn', .3, 150, 4.8, 18.6, 40, 40, 0]], fhouse: [['cock', .26, 80, 4.6, 7, 6, 6, .8], ['dog', .24, 56, 17.5, 28, 16, 24, .9]],
  bigben: [['bell-2', .45, 150, 6, 22, 40, 30, 0]], pisa: [['bell-2', .3, 80, 7, 20.6, 40, 36, .3]],
  tudi: [['bell-2', .26, 48, 6, 20.6, 26, 38, .3]], temple: [['bell-2', .28, 54, 7, 20.4, 20, 32, .3]], dog: [['dog', .3, 46, 6.5, 20, 9, 11, 1]], garden: [['cock', .26, 66, 4.6, 7, 6, 5, .8]] };
const POND = [['fount', .4, 34]]; // 魚塭的水車，日夜都在打水
const HOME = [['dog', .22, 80, 19.4, 28.6, 17, 26, .9], ['cock', .24, 100, 4.6, 6.9, 7, 7, .8]]; // 住家：夜裡的狗、清晨的公雞（房子少、樹多的地方才有）
// 剛好發生的事：[聲音, 多大聲, 傳多遠]；雲霄飛車往下衝、飛機起降、貨輪離港、高鐵通過、火箭升空
const NOW = { ride: ['ride', .5, 86], land: ['jet-2', .42, 230], prop: ['jet-1', .2, 170], fly: ['jet-1', .46, 300], ship: ['horn', .5, 260], rail: ['hsr', .4, 130], metro: ['train', .2, 74], train: ['train', .36, 96], rocket: ['rocket', .75, 620], boat: ['horn', .26, 120], dock: ['bell-1', .15, 46] }, SOON = { amuse: ['ride'], airport: ['jet-1', 'jet-2'], cargoap: ['jet-1', 'jet-2'], airbase: ['jet-1', 'jet-2'], airfld: ['jet-1'], seapln: ['jet-1'], port: ['horn'], hsr: ['hsr'], space: ['rocket'], ferry: ['horn', 'bell-1'] }; // SOON：靠近了就先抓下來
// 種類 → [聲音, 多大聲, 傳多遠, 幾點敲]
const AT = { temple: ['bell-1', .5, 130, [6, 18]], church: ['tower', .46, 140, [8, 12, 18]], univ: ['tower', .36, 130, [8, 12, 17]], elem: ['chime', .4, 92, [8, 12, 16]], junior: ['chime', .4, 92, [8, 12, 16]], high: ['chime', .4, 92, [8, 12, 17]], tech: ['chime', .34, 92, [8, 12, 17]] };
// 各段循環的音量，和 ui-amb.js 裡的浪、鳥、雨配過
const LV = { fair: .46, zoo: .40, crowd: .44, gull: .30, kids: .34, market: .40, works: .30, site: .34, fount: .30 }, TAKES = { dog: 2, cock: 2 };
export const LOOPS = Object.keys(LV), files = () => [...LOOPS.map(k => 'env-' + k), ...new Set([...Object.values(NOW), ...Object.values(ONE).flat(), ...HOME, ...Object.values(AT)].map(a => a[0]))].flatMap(n => TAKES[n] ? Array.from({ length: TAKES[n] }, (_, i) => `${n}-${i + 1}`) : [n]);

export function createSpots() {
  let list = [], size = -1, wait = 0, last = -1, hub = null; const next = {}, struck = {}, turn = {};
  // 會出聲的房子先挑出來，幾秒更新一次
  function scan(sim) {
    size = sim.buildings.size; wait = 4; list = []; for (const b of sim.buildings.values()) { const z = b._Z?.id || 0, on = b.progress >= 1; let bed, one, at;
      if (!on) bed = [['site', .85, 46, 6.8, 18.6, .8]]; else if (b.flags & SHUT || !z && !b.on || b.flags & FLAG.POWER && (z == 5 || PLUG.test(b.type))) continue; else if (z == 5) bed = [['works', .42 + .08 * b._a, 48, 6.8, 19], ['works', .2, 42]]; else if (z == 3 || z == 4) bed = [['market', .07 + .05 * b.level + (z == 4 ? .06 : 0), 30, 10.5, 22.6, .5]]; else if (z == 1) one = HOME; else if (z) continue; else { bed = BED[b.type]; one = ONE[b.type]; at = AT[b.type] }
      if (bed || one || at || SOON[b.type] && b.progress >= 1) list.push({ id: b.id, t: b.type, x: (b.x + b.w / 2) * CELL - HALF, z: (b.z + b.d / 2) * CELL - HALF, w: b.w * CELL / 2, d: b.d * CELL / 2, bed, one, at }) }
    // 魚塭是一格一格的：八格見方算一處
    if (sim.nFarm) { const G = new Map; for (const i of sim._fl) if (sim.farm[i] === 5) { const x = i % N, z = i / N | 0, k = (z >> 3) * 16 + (x >> 3), g = G.get(k) || { n: 0, x: 0, z: 0 }; g.n++; g.x += x + .5; g.z += z + .5; G.set(k, g) } for (const [k, g] of G) if (g.n > 3) { const r = Math.sqrt(g.n) * CELL / 2; list.push({ id: -1 - k, t: 'pond', x: g.x / g.n * CELL - HALF, z: g.z / g.n * CELL - HALF, w: r, d: r, bed: POND }) } } }
  // 從耳朵到房子最近的地方：距離、左右
  const o = { d: 0, p: 0 }; function to(e, q) { let X = q.x - e.x, Z = q.z - e.z; X = Math.sign(X) * Math.max(0, Math.abs(X) - q.w); Z = Math.sign(Z) * Math.max(0, Math.abs(Z) - q.d); o.d = Math.hypot(X, Math.max(0, e.y - 4), Z); o.p = Math.max(-.75, Math.min(.75, (X * e.rx + Z * e.rz) / (o.d * .8 + 25))); return o }
  const amp = (d, r) => Math.max(0, 1 / (1 + (d / r) ** 2) - .035) / .965, tone = a => Math.round(900 + 11000 * Math.min(1, a) ** .8);
  /* e：{ ear 耳朵 {x,y,z,rx,rz}, h 幾點, wx 天氣, speed, dt, rural 附近是不是鄉下 0–1, shore 附近有多少海 }
     回傳 { beds: {循環: {v 音量, p 左右, f 多悶}}, shots: [[檔名, 音量, 左右, 多悶, 快慢]], soon: 先抓下來的檔名 } */
  function hear(sim, e) {
    if (sim !== hub) { hub = sim; size = -1; last = -1 } if ((wait -= e.dt) <= 0 || sim.buildings.size != size) scan(sim);
    const h = e.h >= 0 ? e.h : 12, w = e.wx || {}, wet = Math.min(1, (w.rain || 0) * 1.5), gale = (w.gust || 0) > .7, dry = k => k ? (gale ? 0 : 1 - k * wet) : 1, S = {}, C = {}, T = {}, R = { beds: {}, shots: [], soon: [] };
    const put = (k, a, p) => { const s = S[k] ||= { q: 0, p: 0, m: 0 }; s.q += a * a; s.p += a * a * p; s.m = Math.max(s.m, a) };
    for (const q of list) { const { d, p } = to(e.ear, q);
      if (q.bed) for (const [k, g, r, a, b, rain] of q.bed) { if (d > r * 5.2) continue; const v = g * amp(d, r) * (e.ear.walk && d < 2 ? 1.35 : 1) * (a === undefined ? 1 : gate(h, a, b)) * dry(rain); if (v > .004) put(k, v, p) }
      if (q.one) for (const y of q.one) { const [k, g, r, a, b, , , rain] = y; if (d > r * 5.2) continue; const v = amp(d, r) * gate(h, a, b) * dry(rain) * (k == 'cock' && q.one == HOME ? e.rural || 0 : 1); if (v < .06) continue; const c = C[k] ||= { v: 0, n: 0, y }; if (q.one != HOME) { if (v > c.v) Object.assign(c, { v, p, y, n: 1e9 }) } else if (c.n < 1e9 && Math.random() * ++c.n < 1) Object.assign(c, { v, p, y }) } // 住家：附近的隨便挑一戶
      if (q.at) { const [k, g, r] = q.at; if (d < r * 5.2) { const v = amp(d, r); if (v > .05 && v > (T[k]?.v || 0)) T[k] = { v, p, y: q.at } } }
      if (SOON[q.t] && d < (q.t == 'amuse' ? 360 : 1100)) R.soon.push(...SOON[q.t]) }
    if (sim.stops) for (const s of sim.stops) if (Math.hypot((s.i % N + .5) * CELL - HALF - e.ear.x, ((s.i / N | 0) + .5) * CELL - HALF - e.ear.z) < 420) { R.soon.push('train'); break } // 附近有自己蓋的車站
    if (e.ear.fest) { const { d, p } = to(e.ear, { x: e.ear.fest.x, z: e.ear.fest.z, w: 5, d: 5 }), v = .62 * amp(d, 40) * dry(.6); if (v > .01) put('market', v, p) } // 繞境隊伍旁邊的人聲
    if (e.shore > .02) put('gull', Math.min(.42, e.shore * 1.3) * gate(h, 5.2, 18.8) * dry(.8) / (1 + (e.ear.y / 90) ** 2), 0);
    const still = e.speed ? 1 : .5; for (const k in S) { const s = S[k], v = Math.min(1.15, Math.sqrt(s.q)) * LV[k] * still; if (v > .008) R.beds[k] = { v, p: s.p / s.q, f: tone(s.m) } }
    const name = k => { if (!TAKES[k]) return k; turn[k] = ((turn[k] ?? (Math.random() * TAKES[k] | 0)) + 1) % TAKES[k]; return `${k}-${turn[k] + 1}` }, say = (k, g, c, rate = 1) => R.shots.push([name(k), g * c.v ** .8, c.p, tone(c.v), rate]);
    for (const k in next) next[k] -= e.dt; for (const k in struck) struck[k] -= e.dt;
    if (e.speed) for (const k in C) { const c = C[k], [, g, , , , gap, mean] = c.y; R.soon.push(TAKES[k] ? k + '-1' : k); if ((next[k] ??= Math.random() * mean * .6) <= 0) { if (Math.random() < e.dt / mean * 2) { next[k] = gap + Math.random() * mean; say(k, g, c, .96 + Math.random() * .08) } } }
    // 照點敲：剛好走過那個鐘點（自己調時刻的時候不算）
    const step = last < 0 ? 0 : (h - last + 24) % 24; if (e.speed && step > 0 && step < .7) for (const k in T) { const c = T[k]; if (!c.y[3].some(H => (H - last + 24) % 24 <= step && H != last) || struck[k] > 0) continue; struck[k] = 46; say(k, c.y[1], c) } for (const k in T) if (T[k].y[3].some(H => (H - h + 24) % 24 < 1.2)) R.soon.push(k); last = h;
    return R }
  // 某個地方剛好發生一聲
  function once(n, ear, x, z) { const [k, g, r] = NOW[n], { d, p } = to(ear, { x, z, w: 34, d: 34 }), a = amp(d, r); return a > .03 ? [k, g * a ** .8, p, tone(a), .96 + Math.random() * .08] : null }
  return { hear, once, get list() { return list } } }
