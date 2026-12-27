// 渡輪的介面文字：放碼頭時說會和誰連起來，還有手冊裡的說明。
import { CAT, CELL } from './data.js';
import { FERRY } from './sim-ferry.js';
const num = v => Math.round(v).toLocaleString('en-US');
// 挑好位置之後補上一句話；f 是 ui.js 的 fit() 結果，own 是正在搬的那一座，short 是手機上短一點的說法
export function sayBerth(sim, key, f, own = 0, short) { if (!f?.r.ok || !CAT[key]?.boat || !sim.ferryLink) return f; f.r = { ...f.r, warn: sim.ferrySay(sim.ferryLink(f.x, f.z, f.w, f.d, f.rot, own), short) }; return f }
export const ferryNote = el => el('section.kindrow', 0, el('h4', 0, '渡輪怎麼開'), [
  ['自己排航線', `同一片水上有兩座以上的碼頭，就自己排航線、自己開船。近的先接起來，一條最多停 ${FERRY.stops} 站，碼頭多就分成幾條。`],
  ['水路要夠寬', '背後的水面要夠寬，船才靠得了岸；水道至少三格寬。橋從中間最高的地方底下過，太短太矮的橋會擋住。'],
  ['多遠都可以嗎', `兩座碼頭的水路最長 ${num(FERRY.leg * CELL)} 公尺，也不能緊貼在一起。放的時候會先說會和哪一座連、多遠。`],
  ['誰會搭', `沿路 ${CAT.ferry.range} 格內的人。開車過河要繞越遠，越多人改搭船。旁邊有公車站，服務範圍變大；旁邊有捷運站，搭捷運的人也會來轉乘。`],
  ['什麼時候少人搭', '颱風天停駛。水又髒又臭，搭的人最多少六成，排污站放遠一點。']].map(([a, b]) => el('div.rule', 0, el('b', 0, a), el('p', 0, b))));
