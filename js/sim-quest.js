// 挑戰：有起始城市、目標、期限的關卡。關卡表和規則都在這裡，介面在 ui-quest.js。
// 只有玩挑戰的城市才有 sim.quest；其他城市不多算、不多存，結果一個數字都不差。這裡不用亂數。
import { N, T, FLAG, CAT, ix } from './data.js';
import { SKY } from './sim-sky.js';

const NN = N * N, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, fmt = v => Math.round(v).toLocaleString('en-US'), pct = v => Math.floor(v * 100 + 1e-6) + '%', cash = v => (v < -.5 ? '−$' : '$') + fmt(Math.abs(v));
export const HOLD = 10, BROKE = 90, STUCK = 45; // 全部達成後要穩住幾天、市庫透支幾天算失敗、幾天沒進展就給提示

// 每一種目標怎麼量。ico 是圖示、t 給人看的寫法；down 表示越小越好
const homes = (s, f) => { let a = 0, n = 0; for (const b of s.buildings.values()) if (b.pop) { n += b.pop; if (f(b)) a += b.pop } return n ? a / n : 0 };
const cap = (s, gale) => { let v = 0; for (const b of s.buildings.values()) { const c = b._c; if (c?.power && b.on && b.progress >= 1) v += c.power * s._bud('power') * (c.wx ? gale ? SKY.typhoon[c.wx] : s.sky[c.wx] : 1) } return v };
export const METRIC = {
  pop: { name: '人口', ico: 'pop', get: s => s.stats.pop, t: v => fmt(v) },
  happy: { name: '滿意度', ico: 'face3', get: s => s.stats.happy, t: pct },
  flow: { name: '道路順暢', ico: 'road', get: s => s.stats.traffic, t: pct },
  net: { name: '每月淨收入', short: '月收入', ico: 'money', get: s => s.stats.net, t: cash },
  owe: { name: '還欠的貸款', short: '欠款', ico: 'book', down: 1, get: s => s.loans.reduce((a, l) => a + s.loanDue(l.i), 0), t: v => v < 1 ? '還清' : cash(v) },
  util: { name: '有水有電的家', short: '有水有電', ico: 'power', get: s => homes(s, b => !(b.flags & (FLAG.POWER | FLAG.WATER))), t: pct },
  food: { name: '在地食物', ico: 'farm', get: s => s.food || 0, t: pct },
  farm: { name: '農漁收成（每月）', short: '農漁收成', ico: 'farm', get: s => (s.fRep?.year || 0) / 12, t: cash },
  // 自己的土地上，乾淨的水面占幾成
  river: { name: '乾淨的水面', short: '乾淨水面', ico: 'water', get: s => { let a = 0, n = 0; for (let i = 0; i < NN; i++) if (s.terrain[i] === T.WATER && s.isOwned(i % N, i / N | 0)) { n++; if (s.wpol[i] < .15) a++ } return n ? a / n : 1 }, t: pct },
  air: { name: '空氣乾淨的家', short: '乾淨空氣', ico: 'tree', get: s => homes(s, b => s.pol[ix(b.x + (b.w >> 1), b.z + (b.d >> 1))] < .03), t: pct },
  tour: { name: '觀光收入（每月）', short: '觀光收入', ico: 'cam', get: s => s.stats.breakdown['觀光'] || 0, t: cash },
  boat: { name: '每天搭船的人', short: '搭船的人', ico: 'transit', get: s => s.boatRide || 0, t: fmt },
  edu: { name: '教育程度', short: '教育', ico: 'edu', get: s => s.stats.edu, t: pct },
  smart: { name: '好工作', ico: 'office', get: s => { let a = 0; for (const b of s.buildings.values()) if (b.type === 'of' || b.type === 'in' && b.level > 2) a += b.jobs; return a }, t: fmt },
  // 颱風天有電的家：颱風來之前先照現在的電廠估，來了就照每天真的有電的比例平均
  gale: { name: '颱風天有電的家', short: '颱風有電', ico: 'typhoon', get: (s, q) => q.n ? q.g / q.n : clamp(cap(s, 1) / Math.max(1, s.stats.power.use)) * .96, t: pct } };

// 關卡。lv 難度 1～5；days 金、銀、銅牌的期限（天，用整月），過了銅牌的期限就結束；file 有起始城市存檔（quest/ 裡，用 tools/quest-make.mjs 蓋的），new 從空地開始；cam 開場看哪裡；tips 卡住時的提示；again 沒過關時的一句建議
export const QUESTS = [
  { id: 'first', name: '第一天上班', town: '清溪', lv: 1, new: { map: 'river', mapNo: 3, seed: .27 }, say: '一片空地，等你蓋出第一個村子。', brief: '河邊有一塊空地，聽說要蓋新村子。畫路、劃住宅和工廠，接好水電，等第一批鄰居搬來。', goals: [{ k: 'pop', v: 240 }, { k: 'util', v: .95 }], days: [120, 210, 360],
    tips: ['住宅劃在路的兩旁，工廠離遠一點。有工作，人才會搬來。', '風力機和配水塔哪裡都能蓋。蓋好按「幫我接」，線就自己拉好。'], again: '先開暫停，把路、住宅、工廠和水電都弄好，再按播放。' },
  { id: 'farm', name: '回鄉種田', town: '竹坑村', lv: 1, file: 1, cam: [64, 63, 340, -.5, .8], say: '三百多人的小村，田荒著一半。', brief: '年輕人想回來種田。蓋農家、開新田，讓農漁收成養得起這個村子。不用蓋大樓，村子也能過得很好。', goals: [{ k: 'farm', v: 2000 }, { k: 'pop', v: 800 }, { k: 'happy', v: .62 }], days: [360, 480, 660],
    tips: ['一間農家只顧 9 格內的 48 格田，沒人顧就沒有收成。水田靠水邊、茶園靠山，收得比較多。', '人口到 800 就能蓋農會，收成多賣兩成五，也能開始養魚、種茶。'], again: '一開始先補一間農家，把沒人顧的田顧好，錢會來得快很多。' },
  { id: 'debt', name: '掏空的市庫', town: '汐尾鎮', lv: 2, file: 1, cam: [65, 57, 430, -.5, .8], say: '前任鎮長什麼都蓋，市庫只剩兩個月。', brief: '前任鎮長蓋了一堆用不到的設施，稅又收得太少，還欠了兩筆貸款。錢快用完了，請你把帳救回來。', goals: [{ k: 'net', v: 5000 }, { k: 'owe', v: 0 }, { k: 'happy', v: .7 }], days: [240, 330, 480],
    tips: ['先看預算：經費開到 140% 了，調回 100% 就省很多。稅率也太低。', '電和水多出好幾倍。用不到的電廠、抽水站、學校先停用或拆掉。'], again: '第一天就把經費和稅率調好，再慢慢拆掉多的設施，別讓大家突然停水停電。' },
  { id: 'water', name: '臭水溪', town: '墨溪市', lv: 3, file: 1, cam: [60, 62, 460, -.5, .8], say: '溪水又黑又臭，一打開水龍頭就搖頭。', brief: '排污站、工廠和掩埋場都在溪的上游，抽水站在下游，大家喝的水和聞到的味道都不對。請把溪水和空氣救回來。', goals: [{ k: 'river', v: .9 }, { k: 'air', v: .9 }, { k: 'happy', v: .7 }], days: [270, 390, 540],
    tips: ['先蓋一座水資源中心，接上水管，再拆掉上游的排污站。溪水幾天就會變清。', '臭味來自電廠、掩埋場和舊工廠。電廠可以換成地熱，垃圾交給焚化廠，市長室還有「工廠排放標準」。'], again: '錢不夠就先救水。水資源中心蓋好、水管接上了，再拆上游的排污站。' },
  { id: 'storm', name: '颱風要來了', town: '望潮市', lv: 3, file: 1, cam: [64, 56, 480, -.5, .8], say: '全靠風力發電的海邊城市，強颱兩個月後就到。', brief: '風太大的時候，風力機會停下來。兩個月後有強颱要來，請先準備別的電廠，讓大家在颱風天有電，過了以後也能好好過日子。', goals: [{ k: 'gale', v: .9, after: 1 }, { k: 'happy', v: .68 }], days: [120, 150, 210],
    tips: ['蓋一座不看天氣的電廠，火力和地熱都可以。颱風天，風力只剩三成五，太陽能剩一半。', '收到颱風警報時，選「停班停課，也做好防颱」，停電和受傷會少很多。再蓋一間診所。'], again: '電廠蓋好要接上電線才有用。警報來的時候，記得選停班停課和防颱。' },
  { id: 'jam', name: '一座橋塞全城', town: '三汊市', lv: 4, file: 1, cam: [73, 62, 520, -.5, .8], say: '家在河這邊，公司在河那邊，中間只有一座窄橋。', brief: '每天早上，一萬多人擠同一座橋去上班。再開幾條路過河，或讓大家改搭公車、捷運和渡輪，把路疏通。', goals: [{ k: 'flow', v: .8 }, { k: 'pop', v: 12000 }, { k: 'happy', v: .65 }], days: [120, 240, 360],
    tips: ['打開車流圖層，最紅的就是那座橋。再搭一座橋，接到不同的路上，車子才會分開走。', '巷道升級成大道，車流多兩倍半。住家和公司兩邊都要有車站，才會有人改搭公車或捷運。'], again: '先看車流圖層，第二座橋要離原本的橋遠一點，兩頭都接到大路。' },
  { id: 'isle', name: '離島好假期', town: '鯨尾島', lv: 4, file: 1, cam: [76, 62, 480, -.5, .8], say: '島上只剩三塊地，想靠觀光過好日子。', brief: '島很小，沒有地方可以一直蓋房子。把海邊變成大家想來玩的地方，再開幾條渡輪，讓人搭船逛整座島。', goals: [{ k: 'tour', v: 850 }, { k: 'boat', v: 500 }, { k: 'happy', v: .68 }], days: [330, 450, 600],
    tips: ['觀景碼頭、海水浴場、夜市、農夫市集和休閒農場都會帶來遊客。路上塞車，遊客就少。', '渡輪碼頭要兩座以上，水路相通才會開船。旁邊放一座公車站，搭船的人會多很多。'], again: '一開始就去借錢，先蓋市集、夜市和休閒農場，遊客來得最快。' },
  { id: 'tech', name: '黑手變晶片', town: '鐵砧市', lv: 4, file: 1, cam: [68, 60, 480, -.5, .8], say: '鐵皮工廠一間接一間，年輕人想找別的工作。', brief: '這裡的工廠養大了一整代人，可是學校太少，好工作也少。多蓋學校，讓公司願意來，舊工廠也會自己升級成科技廠房。', goals: [{ k: 'edu', v: .6 }, { k: 'smart', v: 2500 }, { k: 'happy', v: .65 }], days: [150, 240, 420],
    tips: ['學校有服務範圍。打開教育圖層，顏色淡的地方再補一間國中、高中或技術學院。', '辦公大樓要劃在大道旁邊。工廠旁邊有消防隊和派出所，教育程度夠高，就會升級成不冒煙的科技廠房。'], again: '高中和技術學院第一天就蓋，學生要讀好幾個月才會變成人才。' },
  { id: 'race', name: '衝向直轄市', town: '五溪鎮', lv: 5, file: 1, cam: [63, 62, 400, -.5, .8], say: '兩千人的小鎮，縣長問你敢不敢拚。', brief: '從小鎮一路升格到直轄市，人口要到一萬八千人。土地、水電、學校、交通，每一樣都要跟得上。', goals: [{ k: 'pop', v: 18000 }, { k: 'happy', v: .6 }], days: [990, 1200, 1500],
    tips: ['人口要一直長，住宅、店面、工作要一起開。需求條往上長的，就是還缺的。', '升格有獎金，也能多買地。早一點蓋高密度住宅，大樓要劃在大道旁邊。'], again: '別讓市庫閒著。錢夠就買地、開新街廓，住宅和工作一起長。' },
];
export const QUEST = Object.fromEntries(QUESTS.map(q => [q.id, q]));
export const MEDAL = ['', '金牌', '銀牌', '銅牌'];

export function mixQuest(Sim) {
  const P = {
    // 開始一關：從今天算起。at 哪天開始、s 一開始的數字（進度條用）、hold 全部達成幾天了、red 透支幾天了、hit 哪幾項達成過、best／bd 進度最好的一次和那一天
    beginQuest(id) { const Q = QUEST[id]; if (!Q) return false; const q = this.quest = { id, at: this.day, s: [], hold: 0, red: 0, hit: 0, best: 0, bd: this.day, end: '' }; q.s = Q.goals.map(g => Math.round(METRIC[g.k].get(this, q) * 1000) / 1000); this.questGoals().forEach((g, i) => { if (g.ok) q.hit |= 1 << i }); return true },
    quitQuest() { if (this.quest && !this.quest.end) { this.quest.end = 'quit'; this.quest.day = this.day } }, // 不玩了：城市留著，變回一般的城市
    _saveQuest() { return this.quest ? { quest: JSON.parse(JSON.stringify(this.quest)) } : {} },
    _loadQuest(j) { if (j && QUEST[j.id] && Array.isArray(j.s)) this.quest = JSON.parse(JSON.stringify(j)) },
    // 目前每一項的數字；規則、介面、測試都看這一份
    questGoals() {
      const q = this.quest, Q = QUEST[q.id]; return Q.goals.map((g, i) => { const m = METRIC[g.k], v = m.get(this, q), wait = !!g.after && !q.done, ok = !wait && (m.down ? v <= g.v : v >= g.v), a = q.s[i], far = m.down ? a - g.v : g.v - a;
        return { ...g, name: g.name || m.name, short: m.short || m.name, ico: m.ico, down: !!m.down, now: v, ok, wait, text: m.t(v), need: m.t(g.v), p: ok ? 1 : clamp(far > 0 ? (m.down ? a - v : v - a) / far : m.down ? g.v / Math.max(1, v) : v / Math.max(1e-6, g.v), 0, .99) } }) },
    questView() {
      const q = this.quest; if (!q) return null; const Q = QUEST[q.id], used = (q.end ? q.day : this.day) - q.at, goals = this.questGoals(), k = Q.days.findIndex(d => used <= d) + 1; return { q, Q, goals, used, left: Math.max(0, Q.days[2] - used), next: k || 4, lead: k ? Q.days[k - 1] - used : 0, ok: goals.every(g => g.ok), hold: q.hold, stuck: !q.end && this.day - q.bd > STUCK, red: q.red } },
    _questEnd(end, why) { const q = this.quest; q.end = end; q.day = this.day; q.why = why || ''; if (end === 'win') q.medal = QUEST[q.id].days.findIndex(d => q.day - q.at <= d) + 1 || 3; this.emit('quest', { k: end, medal: q.medal, why: q.why }) },
    // 每天結算一次
    _questDay() {
      const q = this.quest, Q = QUEST[q.id]; if (q.end) return; this._questGale(q);
      const G = this.questGoals(), used = this.day - q.at; let sum = 0; G.forEach((g, i) => { sum += g.p; if (g.ok && !(q.hit & 1 << i)) { q.hit |= 1 << i; this.emit('quest', { k: 'goal', i, g }) } }); if (sum > q.best + .04) { q.best = Math.round(sum * 100) / 100; q.bd = this.day }
      q.hold = G.every(g => g.ok) ? q.hold + 1 : 0; if (q.hold >= HOLD) return this._questEnd('win');
      q.red = this.stats.money < 0 ? q.red + 1 : 0; if (q.red === 1 || q.red === BROKE - 30) this.emit('quest', { k: 'red', left: BROKE - q.red }); if (q.red >= BROKE) return this._questEnd('lose', 'debt');
      const bad = G.find(g => g.k === 'gale' && q.done && !g.ok); if (bad) return this._questEnd('lose', 'gale'); // 颱風過了就沒有第二次
      if (used >= Q.days[2]) this._questEnd('lose', 'time') },
    // 颱風那幾天每天記一次有電的家；走了以後這個數字就定下來
    _questGale(q) { if (q.done) return; const t = this.wx.ty; if (t && t.hit && this.day >= t.at && this.day < t.at + 20) { q.n = (q.n || 0) + 1; q.g = Math.round(((q.g || 0) + homes(this, b => !(b.flags & FLAG.POWER))) * 1e4) / 1e4 } else if (q.n) q.done = 1 } };
  for (const k of Object.getOwnPropertyNames(P)) Object.defineProperty(Sim.prototype, k, { ...Object.getOwnPropertyDescriptor(P, k), enumerable: false }) }
