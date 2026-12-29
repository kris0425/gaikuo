// 山上的介面文字：放設施時說會和誰連起來、步道多長，還有手冊裡的說明。
import { CAT, CELL } from './data.js';
import { HILLS } from './sim-hills.js';
const num = v => Math.round(v).toLocaleString('en-US'); let last = 0, timer = 0;
export const onHill = t => !!t && !!CAT[t.key]?.mt; // 要在山坡上找位置的工具
// 挑好位置之後補上一句話；f 是 ui.js 的 fit() 結果，own 是正在搬的那一座，short 是手機上短一點的說法。
// 排一條步道要幾十毫秒：滑鼠還在動就先不算，停下來再補（again）
export function sayHill(sim, key, f, own = 0, short, again) {
  clearTimeout(timer); if (!f?.r.ok || !CAT[key]?.mt || !sim.hillLink) return f; const t = performance.now(), hot = t - last < 150; last = t; let say;
  if (key === 'trail' && hot && !sim.hillKnown(key, f.x, f.z, f.rot, own)) { say = '步道會自己鋪到山頂'; timer = setTimeout(() => { last = 0; again?.() }, 170) } else say = sim.hillSay(key, sim.hillLink(key, f.x, f.z, f.w, f.d, f.rot, own), short); f.r = { ...f.r, warn: say }; return f }
export const hillNote = el => el('section.kindrow', 0, el('h4', 0, '山上怎麼玩'), [
  ['登山步道', `登山口放在山腳，旁邊 ${HILLS.foot} 格內要有山坡。木棧步道會自己找好走的路，繞來繞去鋪到山頂；夠長的話中途有涼亭。樹會讓開，拆掉步道就長回來。`],
  ['纜車', `兩座纜車站隔 ${HILLS.near} 到 ${num(HILLS.far)} 公尺，中間沒有太高的大樓，就自己拉起鋼索、立好支柱。一站最多接兩條線，可以一站接一站拉上山，也可以跨過市區。`],
  ['山坡上的設施', '觀景台、溫泉、天空步道、鞦韆、飛行傘、熱氣球、天文台和雲峰塔要蓋在山坡上，太陡的地方不行。會自己整地、砌擋土牆。'],
  ['自己去玩', '點一下山上的設施，按資訊卡的按鈕就能坐上去：飛一圈、盪出去、泡湯、看星星。颱風天不開放。'],
  ['人要上得來', `旁邊要有步道或纜車站，離 ${num(HILLS.spur)} 公尺以內會自己多鋪一小段路過去。山上有東西可看，搭纜車的人也更多。`],
  ['有什麼好處', '附近的人有地方休閒，地價上升，外地人來玩，搭纜車的人每天買票。茶館旁邊有茶園，客人多兩成。'],
  ['天氣', '下雨天人少一點，颱風天步道封閉、纜車停駛。']].map(([a, b]) => el('div.rule', 0, el('b', 0, a), el('p', 0, b))));
