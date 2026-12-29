// 建築圖鑑：每一種房子和設施一張卡。城裡蓋過就收進來，點一張看大圖、看怎麼得到，還可以飛過去看
import { CATALOG, CATS, CAT, ZKEY, MILESTONES, fw, fd } from './data.js';
import * as models from './models.js';
import { el, add, txt, attr, thumb, cash, dateText, catIcon } from './ui-kit.js';
import { ico } from './ui-icons.js';

// 房子的介紹。數字是原本的款式（等級），其他是有名字的種類
const SAY = {
  rl: { 1: ['三合院與老厝', '祖先留下來的房子，曬穀場現在拿來曬棉被。'], 2: ['加蓋老公寓', '頂樓加蓋、鐵窗、冷氣，一點都沒浪費。'], 3: ['整修公寓', '重新貼了磁磚，樓梯間也亮起來了。'], 4: ['電梯公寓', '終於不用扛瓦斯桶上五樓。'], 5: ['綠能住宅', '屋頂鋪滿太陽能板，電費單越來越薄。'],
    曲尺厝: '地彎到哪裡，屋頂就跟到哪裡。', 畸零地公寓: '別人不要的邊邊角角，剛好蓋一棟。', 順地形別墅: '沒有一面牆是照著尺畫的。',
    日式宿舍: '黑瓦和雨淋板，下雨時特別好看。', 眷村平房: '紅門矮牆，過年時整條巷子都是臘肉香。', 巴洛克街屋: '立面滿是花草浮雕，老街最氣派的一排。', 紅磚洋樓: '留洋回來的阿祖蓋的，拱廊到今天還很涼。', 尖頂連棟: '一整排斜屋頂，每一戶的門色都不一樣。', 清水模住宅: '不貼磁磚也不上漆，水泥本身就是表情。', 綠牆透天: '整面牆種滿植物，夏天冷氣可以少開兩度。',
    農舍: '田中央的家，門口總是停著一台農機。', 天井老宅: '中間留一方天空，雨天可以聽水聲。', 雙拼別墅: '兩戶共用一道牆，院子各自經營。', 泳池別墅: '放暑假的時候，朋友突然變多了。', 農家與水田: '春天插秧，秋天收割，房子看著田長大。', 眷村: '一排排矮房子圍著廣場，講話南腔北調。', 日式宿舍群: '老宿舍修好了，圍著庭院，適合慢慢走。', 圍合社區: '房子圍成一圈，中庭是小孩的地盤。', 莊園: '從大門走到玄關，還要再走一小段路。' },
  rh: { 1: ['五樓公寓', '沒有電梯，每天爬樓梯當運動。'], 2: ['華廈', '有電梯、有管理員，包裹有人收。'], 3: ['高層住宅', '風大，衣服乾得特別快。'], 4: ['社區高樓', '樓下有閱覽室和健身房，管理費也不便宜。'], 5: ['景觀豪宅', '整面落地窗，看得到海也看得到山。'],
    波浪大樓: '陽台一圈一圈，遠遠看像海浪。', 階梯社區: '高的那頭看風景，矮的那頭種菜。',
    國民住宅: '早年的集合住宅，鄰居都認識彼此。', 膠囊公寓: '一格一格疊上去，一個人住剛剛好。', 彩繪大樓: '老外牆請畫家重新畫過，路過都會抬頭。', 圓塔住宅: '房間是圓的，買家具要多想一下。', 社會住宅: '只租不賣，讓年輕人先有個落腳處。', 退台住宅: '一層比一層往後退，每戶都有大陽台。', 垂直森林: '每一層樓都種樹，鳥比住戶早起。', 旋轉大樓: '每一層都轉一點點，各家看到的風景不同。', 空橋雙塔: '兩棟樓在半空中牽手。', 山谷社區: '高高低低像一座山，中間留了一條谷。', 積木社區: '把房子當積木疊，疊出很多露台。' },
  cl: { 1: ['騎樓小店', '下雨天走騎樓，一路都不用撐傘。'], 2: ['連排店面', '招牌一塊疊一塊，晚上最好看。'], 3: ['商業大樓', '每層樓都是不同的店，電梯要等一下。'],
    曲巷商場: '走到底再轉彎，永遠有下一間店。', 圓角商場: '轉角磨圓了，走路不會撞到人。',
    便利商店: '半夜也亮著燈，繳費、寄貨、喝咖啡都行。', 咖啡館: '靠窗的位子，一到假日就搶不到。', 街角小店: '轉角兩面都是門面，賣什麼都顯眼。', 花店與書店: '樓下賣花，隔壁賣書，走過去都香香的。', 街角藥局: '十字燈亮著，感冒先來這裡問問。', 健身房: '落地窗裡一排跑步機，晚上比白天熱鬧。', 熱炒店: '大圓桌配啤酒，聊到打烊才想起要回家。', 自助洗車: '投幣計時，動作要快。', 老戲院: '外牆掛著手繪看板，一張票看兩部片。', '歡唱 KTV': '每間包廂都有人在唱同一首歌。', 加油站: '加滿再出發，順便洗把臉。', 傳統市場: '清晨就開市，買菜會多送你一把蔥。', 得來速: '不用下車，晚餐就到手。', '３Ｃ量販': '進去買電池，出來多了一台電視。', 立體停車場: '一直繞到最上面那層，通常就有位子。' },
  ch: { 1: ['旅館', '門口的霓虹燈寫著「有空房」。'], 2: ['百貨', '週年慶那幾天，人會排到馬路上。'], 3: ['複合商場', '逛街、看電影、吃飯，一整天都不用出來。'],
    流線百貨: '一層一層像剛打好的奶油。', 梯田商場: '每一層往後退一點，樹就多一排。',
    貨櫃市集: '退休的貨櫃排成一圈，晚上掛滿燈泡。', 影城: '大銀幕、爆米花，還有很強的冷氣。', 溫泉旅館: '泡完湯，記得喝一瓶牛奶。', 電器大樓: '整棟樓都在播同一個節目。', 旋轉餐廳飯店: '吃一頓飯，城市剛好繞一圈。', 精品百貨: '櫥窗每個月換一次，光看也過癮。', 屋頂樂園百貨: '頂樓有小小的遊樂園，是爸媽那一代的回憶。', 宮殿大飯店: '紅柱黃瓦，每個客人都要在門口拍一張。', 拱廊商場: '玻璃屋頂底下，下雨也能逛。' },
  of: { 1: ['辦公樓', '九點打卡，十二點一起下樓找便當。'], 2: ['企業大樓', '大廳挑高三層樓，盆栽是假的。'], 3: ['玻璃帷幕塔', '天空映在外牆上，雲從樓裡飄過去。'],
    曲面總部: '玻璃一路彎過去，擦窗的人要轉好幾個方向。', 玻璃積木總部: '樓層疊到一半，留了幾塊給樹。',
    銀行: '大柱子、厚鐵門，看起來就很可靠。', 創意園區: '老廠房住進設計師，紅磚牆捨不得拆。', 綠建築: '屋頂發電、雨水澆花，還有很多窗戶。', 魔方總部: '像轉到一半的方塊，沒有人轉得回去。', 電視台: '屋頂的大耳朵，把消息傳到每一戶。', 企業園區: '午休時間，草地上都是人。', 拱門大樓: '中間空一塊，風和光都過得去。', 雙子星大樓: '一樣高的兩兄弟，誰也不讓誰。', 圓環總部: '走一圈會回到原點，開會不怕迷路。' },
  in: { 1: ['鐵皮工廠', '鐵皮屋裡敲敲打打，很多東西都從這裡開始。'], 2: ['鋸齒廠房', '鋸齒屋頂引進北邊的光，眼睛比較不累。'], 3: ['科技廠房', '進門要先換無塵衣，薪水也比較高。不冒煙，附近的空氣是乾淨的。'],
    曲尺廠房: '屋脊跟著地轉彎，天車軌道也是。', 拼接廠房: '前面辦公、後面開工，中間拼得剛剛好。',
    汽車保養廠: '老師傅聽引擎聲就知道哪裡不對。', 資源回收場: '紙、鐵、寶特瓶，分好了都是錢。', 木材行: '一走進去就是檜木香。', 食品工廠: '今天烤餅乾，整條街都聞得到。', 預拌混凝土廠: '全城的水泥車都從這裡出發。', 紅磚窯: '磚頭一塊一塊燒，煙囪一天到晚冒著煙。', 啤酒廠: '大鋼槽裡正在發酵，參觀完可以喝一杯。', 觀光工廠: '看得到生產線，出口剛好是賣場。', 資料中心: '裡面沒幾個人，只有很多很多風扇。', 貨櫃場: '五顏六色的鐵箱子，等著上船。', 油槽區: '圓圓胖胖的大罐子，附近請勿抽菸。', 物流中心: '你昨天買的東西，現在就在裡面。', 鋼構廠: '天車吊著鋼樑，大樓的骨架在這裡做好。', 紡織廠: '機器一開，整天都像在下大雨。', 糖廠: '甘蔗從後門進，冰棒從前門出。', 自動倉儲: '機器手臂自己找貨，晚上也不用開燈。' }
};
// 分區怎麼叫、怎麼畫出來
const SECS = [['r', 'home', '住宅', ['rl', 'rh']], ['c', 'shop', '商業', ['cl', 'ch']], ['o', 'office', '辦公', ['of']], ['i', 'factory', '工業', ['in']], ['s', 'police', '設施', null], ['m', 'star', '地標', null]];
const icon = (n, s = 22) => el('span', { html: ico(n, s), style: 'display:contents' });

let ALL = null; const BY = new Map;
// 所有的卡片：房子照分區和等級排，設施照工具列的順序排
export function cards() {
  if (ALL) return ALL; ALL = []; const put = c => { ALL.push(c); BY.set(c.id, c) };
  for (const k of models.kinds()) { const s = SAY[k.key]?.[k.name || k.lv[0]], z = ZKEY[k.key]; put({ id: k.id, sec: SECS.find(q => q[3]?.includes(k.key))[0], zone: k.key, name: k.name || s?.[0] || z.name, say: (k.name ? s : s?.[1]) || z.desc, lv: k.lv, lots: k.lots }) }
  for (const [cat] of CATS) for (const c of CATALOG) if (c.cat == cat) put({ id: c.key, sec: cat == 'land' ? 'm' : 's', cat, name: c.name, say: c.desc }); return ALL }
export const cardOf = id => (cards(), BY.get(id));
// 這一棟是哪一種。外觀記在 b.look（等級×100＋第幾款）；剛升級、外觀還沒換好的先不算
export const idOf = b => b.kind != 'grow' ? b.type : (b.look / 100 | 0) == b.level ? b.type + ':' + (models.nameOf(b.type, fw(b), fd(b), b.level, b.look % 100, b.cut) || b.level) : '';

export function createDeck(U, C) {
  const { S, audio, toast, world, hud } = C, fresh = new Set, turn = new Map, saw = new Map /* 看過的房子：編號 → 外觀，沒變就不用再查 */; let spare = {}, t = 0, wait = 0, got = [], had = null, chip = null, sec = 'r', miss = false;
  const sim = () => C.sim, bag = () => { const L = sim().life; return L ? L.deck ||= {} : spare }, count = () => { const b = bag(); let k = 0; for (const c of cards()) if (b[c.id] != null) k++; return k };
  const homes = id => { const o = []; for (const b of sim().buildings.values()) if (b.progress >= 1 && idOf(b) == id) o.push(b); return o.sort((a, b) => b.w * b.d - a.w * a.d || a.id - b.id) }; // 最大的先看
  // 走一遍全城，把新出現的種類收進來。第一次打開舊的城市就安靜地補齊，不一個一個報
  function scan() {
    const s = sim(), b = bag(); cards(); let quiet = false; if (had != s) { had = s; quiet = !Object.keys(b).length; fresh.clear(); turn.clear(); saw.clear(); got = [] }
    if (saw.size > s.buildings.size * 2 + 500) saw.clear(); for (const h of s.buildings.values()) { if (h.progress < 1) continue; const lk = h.look || 0; if (saw.get(h.id) === lk) continue; const id = idOf(h); if (!id) continue; saw.set(h.id, lk); if (b[id] != null || !BY.has(id)) continue; b[id] = quiet ? 0 : Math.max(1, s.day); if (quiet) continue; fresh.add(id); if (h.kind == 'grow' && !/:\d$/.test(id)) got.push(id) } }
  function tell() { const ids = got, k = ids.length, c = cardOf(ids[0]); got = []; wait = 90; if (c) toast({ level: 'info', ico: 'deck', text: k > 1 ? `圖鑑多了 ${k} 種：${ids.slice(0, 3).map(i => cardOf(i).name).join('、')}${k > 3 ? '……' : ''}` : `圖鑑多了一種：${c.name}`, act: ['看看', () => k > 1 ? U.book('deck') : show(c.id)], ms: 7000, again: true }) }

  /* ---------- 飛過去看：同一種有好幾棟就輪流看 ---------- */
  const shut = () => { while (U.dialogs.length) U.dialogs.at(-1).close() }, unchip = () => { chip?.remove(); chip = null };
  function visit(id) {
    const L = homes(id), c = cardOf(id); unchip(); if (!L.length) return; const i = ((turn.get(id) ?? -1) + 1) % L.length, b = L[i]; turn.set(id, i); shut(); if (innerWidth < 700) U.closePane(true); if (S.tray) U.openTray(null); if (S.tool) U.setTool(null);
    U.go(b.x + b.w / 2 - .5, b.z + b.d / 2 - .5, 110 + Math.max(b.w, b.d) * 34 + (b.level || 1) * 12); world.select?.(b); setTimeout(() => { if (S.pane?.k != 'inspect') world.select?.(null) }, 5000);
    chip = el('div.askc.board.dkc', { role: 'status' }, icon('deck'), el('p', 0, el('b', 0, c.name), el('small', 0, L.length > 1 ? `第 ${i + 1} 棟，共 ${L.length} 棟` : '城裡只有這一棟')), L.length > 1 && el('button.go#deck-next', { onclick: () => visit(id) }, '下一棟'), el('button.go#deck-back', { onclick: () => { unchip(); sec = c.sec; U.book('deck') } }, '回圖鑑'), el('button.x#deck-x', { 'aria-label': '關閉', ico: 'x', onclick: () => { audio.play('tock'); unchip() } })); for (const e of hud.feed.querySelectorAll('.toast')) e.remove(); hud.feed.append(chip) }

  /* ---------- 一張卡的大圖 ---------- */
  function how(c) {
    if (c.cat) { const q = CAT[c.id], lock = sim().milestone < q.unlock && !sim().sandbox, m = MILESTONES[q.unlock]; return [['佔地', `${q.w}×${q.d} 格`], ['造價', cash(q.cost)], lock && ['解鎖', `${m.name}（${m.pop.toLocaleString('en-US')} 人）`]] }
    const z = ZKEY[c.zone], [a, b] = c.lv; return [['分區', z.name], ['等級', a == b ? `${a} 級` : `${a} 到 ${b} 級`], c.lots && ['基地', c.lots[0] == 'odd' ? '不規則的地，缺角或沒臨路的死角' : c.lots.map(l => l.replace('x', '×')).join('、') + ' 格']] }
  function show(id) {
    scan(); const c = cardOf(id), day = bag()[id], L = homes(id); audio.play('page'); fresh.delete(id); const rows = [...how(c), day > 0 && ['第一次出現', dateText(day)], ['現在城裡', L.length ? `${L.length} ${c.cat ? '座' : '棟'}` : '沒有']].filter(Boolean), pick = (cat, k) => { shut(); U.choose(cat, k) }, lock = c.cat && sim().milestone < CAT[id].unlock && !sim().sandbox;
    const go = L.length ? el('button.btn.plateb#deck-go', { onclick: () => visit(id) }, icon('target'), '飛過去看') : c.cat ? el('button.btn#deck-build', { disabled: lock, onclick: () => pick(c.cat, id) }, icon(catIcon(c.cat)), lock ? '還沒解鎖' : '去蓋一座') : el('button.btn#deck-zone', { onclick: () => pick('zone', c.zone) }, icon('zone'), '去畫分區');
    U.dialog({ title: c.name, width: 480, body: el('div.dkbig' + (day == null ? '.no' : ''), 0, el('div.art', 0, thumb(id, 256)), el('div', 0, el('p', 0, c.say), el('dl', 0, rows.map(([a, b]) => [el('dt', 0, a), el('dd', 0, b)])), !c.cat && day == null && el('p.note', 0, '畫好分區就會自己長出來，附近還沒有的款式會先出現。教育、公園和地價好了，房子才會升級。'))), foot: [go], focus: () => go }) }

  /* ---------- 設定集裡的那一章 ---------- */
  function page() {
    scan(); const all = cards(), b = bag(), n = count(), tabs = el('div.dkt', { role: 'tablist', 'aria-label': '分類' }), grid = el('div.dk'), sw = el('button.sw#deck-miss', { role: 'switch', 'aria-checked': String(miss), onclick: () => { miss = !miss; attr(sw, 'aria-checked', String(miss)); audio.play('tick'); draw() } }, el('span', 0, '只看還沒有的'), el('i'));
    for (const [k, i, name] of SECS) { const L = all.filter(c => c.sec == k), m = L.filter(c => b[c.id] != null).length; tabs.append(el('button', { id: 'deck-' + k, role: 'tab', 'data-k': k, onclick: () => { sec = k; audio.play('tick'); draw() } }, icon(i, 20), el('span', 0, name, el('small', 0, `${m}／${L.length}`)))) }
    const card = (c, now) => { const has = b[c.id] != null, k = now.get(c.id) || 0, u = c.cat ? '座' : '棟', e = el('button' + (has ? '' : '.no'), { 'data-id': c.id, 'aria-label': c.name + (!has ? '，還沒有' : k ? `，城裡有 ${k} ${u}` : '，以前有過'), onclick: () => { e.querySelector('.nw')?.remove(); show(c.id) } }, el('span.art', 0, thumb(c.id, 208)), el('b', 0, c.name), fresh.has(c.id) ? el('i.nw', 0, '新') : k > 1 && el('i', 0, '×' + k)); return e };
    function draw() {
      for (const e of tabs.children) attr(e, 'aria-selected', String(e.dataset.k == sec)); const now = new Map; for (const h of sim().buildings.values()) if (h.progress >= 1) { const id = idOf(h); now.set(id, (now.get(id) || 0) + 1) }
      const L = all.filter(c => c.sec == sec && (!miss || b[c.id] == null)), o = []; let last = ''; for (const c of L) { const g = c.zone ? ZKEY[c.zone].name : c.sec == 's' ? CATS.find(q => q[0] == c.cat)[1] : ''; if (g != last) o.push(el('h4', 0, last = g)); o.push(card(c, now)) } grid.replaceChildren(...o.length ? o : [el('p.note', 0, '這一類都收齊了。')]) }
    draw(); return [el('h3', 0, '建築圖鑑'), el('p', 0, '城裡蓋過的種類會收進來，點一張看介紹，還可以飛過去看。'), el('div.dkh', 0, el('p', 0, el('b', 0, String(n)), `／${all.length} 種`), el('div.pbar', { role: 'img', 'aria-label': `收錄 ${n} 種，全部 ${all.length} 種` }, el('i', { style: `width:${(n / all.length * 100).toFixed(1)}%` })), sw), tabs, grid] }

  return { page, show, scan, visit, get n() { return count() }, get all() { return cards().length }, get fresh() { return fresh.size },
    // 資訊面板用：這一棟的一句介紹
    about(b) { const c = b && b.progress >= 1 && cardOf(idOf(b)); return c || null },
    update(dt) { if (wait > 0) wait -= dt; if ((t += dt) < 2.5) return; t = 0; scan(); if (got.length && wait <= 0 && !U.dialogs.length && !S.tool && !hud.feed.querySelector('.toast')) tell() }, reset() { spare = {}; got = []; wait = 12; t = 9; unchip() } } }
