// 市民來信、要市長拿主意的事、政策、城市徽章。掛在 Sim 上，不碰畫面。
// 來信與議題用自己的亂數（種子＋第幾件），不動用模擬的亂數，所以有沒有拆信都不影響城市本來的發展。
import { T, FLAG, CAT, CATALOG, MILESTONES, ix, inMap } from './data.js';

const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, fmt = v => Math.round(v).toLocaleString('en-US'), r100 = v => Math.round(v / 100) * 100;

/* ── 寫信的人：f 是人物模型的造型 ── */
export const WHO = [{ n: '巷口的阿嬤', f: 'elder' }, { n: '國小三年級的小宇', f: 'kid', kid: 1 }, { n: '開早餐店的阿芬', f: 'vendor' }, { n: '剛搬來的上班族', f: 'office' }, { n: '念大學的阿哲', f: 'man2' }, { n: '帶兩個小孩的爸爸', f: 'dad' }, { n: '上夜班的護理師', f: 'dress' }, { n: '退休的老師', f: 'elder2' }, { n: '國中生小晴', f: 'girl', kid: 1 }, { n: '公寓管理員', f: 'man' }, { n: '賣菜的阿姨', f: 'sun' }, { n: '每天晨跑的阿凱', f: 'runner' }];
const home = b => b._Z && b._Z.grp === 'r' && b.pop > 0 && b.progress === 1 && !(b.flags & FLAG.ABANDON), any = (s, k) => s._L.some(b => b.type === k && b.progress === 1), near = (s, b, r, f) => s._L.some(q => f(q) && Math.abs(q.x - b.x) + Math.abs(q.z - b.z) <= r);
const cov = (k, u, lo, hi) => ({ u, at: (s, b) => home(b) && s._sv1(b, k) < lo, ok: (s, b) => s._sv1(b, k) >= hi });
// 想要某一種設施：城裡一座都沒有的時候才會寫
const want = (u, cat, pop, say, t, y) => ({ [u]: { u, pop, one: 1, at: (s, b) => home(b), ok: s => any(s, u), cat, w: .5, say, t, y, k: 1.5 } });
// 農漁村：還沒有人照顧的田有幾格、離這一戶近不近；有農家在種、可以拿來賣的菜和水果。沒有田的城市 fRep 是空的，這兩封信就不會出現
const idle = s => s.fRep ? s.fRep.n - s.fRep.care : 0, byIdle = (s, b, r) => s._fl.some(i => !(s.care[i] & 1) && Math.abs(i % 128 - b.x) + Math.abs((i / 128 | 0) - b.z) <= r), greens = s => s.fRep && s.fRep.care >= 12 ? s.fRep.cells[2] + s.fRep.cells[3] : 0;
// at：這一戶會不會寫這種信；ok：事情辦好了沒；say：要做什麼；t：信的內容；y：回信；cat：打開哪一類工具；w：多久寫一次的比重
export const MAIL = {
  park: { ...cov('park', 'pocket', .1, .3), cat: 'park', w: 1.3, say: '在附近蓋一座公園', t: ['附近連一張長椅都沒有，想出來曬太陽也不知道坐哪。能不能蓋一座小公園？', '放學後我們只能在馬路邊玩，媽媽說很危險。可以有公園嗎？'], y: ['我第一個去坐了那張長椅，風很舒服。謝謝市長！', '我們每天都去公園玩！我畫了一張圖送給你。'] },
  clinic: { ...cov('health', 'clinic', .1, .35), cat: 'health', w: 1, say: '讓診所或醫院照顧到這裡', t: ['感冒要騎半個多小時的車才看得到醫生。這一帶要是有診所就好了。', '上次發燒，爸爸揹著我走了好遠去看醫生。'], y: ['今天拿藥只走了五分鐘，真的方便好多。', '醫生說我好了，可以回去上學了！'] },
  police: { ...cov('police', 'police', .1, .35), cat: 'police', w: .9, say: '讓派出所照顧到這裡', t: ['晚上下班走這條巷子，心裡總是毛毛的。能不能有派出所照應？', '樓下的腳踏車又不見了，這個月第三台。'], y: ['現在晚上看得到巡邏車，回家安心多了。', '腳踏車找回來了！謝謝。'] },
  fire: { ...cov('fire', 'fire', .08, .35), cat: 'fire', w: .7, say: '讓消防隊照顧到這裡', t: ['我們這排都是老房子，消防隊離得好遠，想到就睡不好。', '老師教我們防火，我才發現我家附近沒有消防隊。'], y: ['聽到消防車從附近出發，終於能好好睡覺了。', '消防員讓我戴了他的帽子！'] },
  elem: { ...cov('elem', 'elem', .08, .3), cat: 'edu', w: 1, say: '讓國小照顧到這裡', t: ['孩子明年要上學了，最近的國小遠到要換兩次車。', '我每天要五點半起床才來得及上學，好想睡覺。'], y: ['孩子現在自己走路上學，還交到同班的鄰居。', '我今天睡到七點！'] },
  high: { ...cov('high', 'high', .08, .3), cat: 'edu', w: .7, say: '讓高中照顧到這裡', t: ['孩子國中快畢業了，附近卻沒有高中可以念。', '我想念高中，可是最近的那間要通車一個多小時。'], y: ['開學那天我也跟去了，校園好漂亮。', '我考上了！離家走路就到。'] },
  bus: { u: 'bus', at: (s, b) => home(b) && b._com > .38 && s._sv1(b, 'bus') < .1 && s._sv1(b, 'metro') < .1, ok: (s, b) => s._sv1(b, 'bus') >= .2 || s._sv1(b, 'metro') >= .2, cat: 'transit', w: 1, say: '讓公車站或捷運站照顧到這裡（要兩站才通車）', t: ['每天騎車上班，遇到下雨就一身濕。這裡有公車就好了。', '同學都坐公車回家，只有我要等爸爸下班。'], y: ['第一天搭公車上班，還有位子可以坐。', '我會自己搭公車了！'] },
  jam: { pop: 700, road: 1, cat: 'road', w: 1.2, say: '讓標出來的這段路不再塞車', t: ['上班那條路天天塞，光等紅燈就能吃完早餐。拜託想想辦法。', '校車塞在路上，我又遲到了。'], y: ['今天居然提早二十分鐘到公司，不習慣。', '我這個禮拜都沒有遲到！'] },
  smoke: { at: (s, b) => home(b) && s.pol[ix(b.x, b.z)] > .17, ok: (s, b) => s.pol[ix(b.x, b.z)] < .1, w: .8, say: '讓這裡的空氣變乾淨（搬走工廠，或改用乾淨的電廠）', t: ['窗戶一打開就聞到煙味，衣服都不敢晾在外面。', '體育課老師說今天空氣不好，不能去操場。'], y: ['好久沒看到這麼藍的天，我把棉被都拿出來曬了。', '今天可以在操場上體育課了！'], k: 1.6 },
  trash: { u: 'landfill', at: (s, b) => home(b) && b._gar > .45, ok: (s, b) => b._gar < .2, cat: 'garbage', w: 1, say: '讓這裡的垃圾有人收', t: ['垃圾車好久沒來了，樓下堆得像小山，夏天怎麼得了。', '樓下好臭，我都捏著鼻子出門。'], y: ['晚上又聽到垃圾車的音樂了，大家都下樓聊天。', '不用捏鼻子了！'] },
  dark: { at: (s, b) => home(b) && !!(b.flags & FLAG.POWER) && !(b._tp > s.day), ok: (s, b) => !(b.flags & FLAG.POWER), cat: 'power', w: 1.4, say: '讓這裡有電', t: ['家裡停電好幾天了，冰箱裡的菜都壞了。', '我只能點蠟燭寫功課。'], y: ['燈亮的那一刻，整排樓都在歡呼。', '我可以看卡通了！'] },
  dry: { at: (s, b) => home(b) && !!(b.flags & FLAG.WATER), ok: (s, b) => !(b.flags & FLAG.WATER), cat: 'water', w: 1.4, say: '讓這裡有自來水', t: ['水龍頭打開沒有水，只好每天去別人家提。', '媽媽說沒有水，不能洗澡。我有點開心，可是好臭。'], y: ['今天洗了一個好長的熱水澡。', '我洗得香噴噴的！'] },
  shop: { pop: 160, at: (s, b) => home(b) && !near(s, b, 14, q => q._Z && q._Z.grp === 'c'), ok: (s, b) => near(s, b, 11, q => q._Z && q._Z.grp === 'c' && q.progress === 1), cat: 'zone', item: 'cl', w: 1, say: '在附近劃商業區，等店開張', t: ['想買瓶醬油都要跑好遠，巷口能開幾家店嗎？', '放學想喝飲料，可是附近沒有店。'], y: ['巷口開店了，老闆還多送我一把蔥。', '我喝到飲料了！半糖少冰。'] },
  market: { u: 'market', pop: 2200, one: 1, at: (s, b) => home(b), ok: s => any(s, 'market'), cat: 'park', w: .6, say: '蓋一座夜市', t: ['聽說別的城市都有夜市，我們什麼時候也能逛？', '我想吃雞排，還想撈金魚。'], y: ['昨晚從頭吃到尾，走不動了。', '我撈到三隻金魚！'], k: 1.5 },
  temple: { u: 'temple', pop: 900, one: 1, at: (s, b) => home(b), ok: s => any(s, 'temple') || any(s, 'tudi'), cat: 'park', w: .6, say: '蓋一間廟，土地公廟也可以', t: ['長輩們一直想要一間廟，逢年過節有個地方拜拜。', '阿嬤說要有廟，神明才找得到我們家。'], y: ['廟口現在每天都有人泡茶下棋。', '阿嬤說神明搬來了！'], k: 1.5 },
  library: { u: 'library', one: 1, at: (s, b) => home(b), ok: s => any(s, 'library'), cat: 'land', w: .5, say: '蓋一座圖書館', t: ['想找個安靜的地方看書，跑遍全城都找不到。', '家裡弟弟好吵，我想去圖書館寫功課。'], y: ['我辦了 0008 號借書證，好得意。', '我借了十本書！'], k: 3 },
  sport: { u: 'sport', one: 1, at: (s, b) => home(b), ok: s => any(s, 'sport'), cat: 'park', w: .5, say: '蓋一座運動公園', t: ['我們幾個每天晨跑，只能繞著大馬路跑，一路吸廢氣。', '我們棒球隊沒有地方可以練習。'], y: ['新跑道踩起來好有彈性，今天多跑了兩圈。', '我們贏了第一場比賽！'], k: 2 },
  ...want('play', 'park', 100, '蓋一座兒童遊戲場', ['小孩在家裡跳來跳去，樓下鄰居都來按電鈴了。附近有遊戲場就好了。', '我想溜滑梯，也想盪鞦韆。'], ['孩子玩到滿頭大汗，晚上九點就睡著了。', '我溜了二十次！']),
  ...want('court', 'park', 260, '蓋一座籃球場', ['下班想打球，每次都要騎車去別的鎮。這裡能不能也有球場？', '我們在巷子裡投籃，球一直滾到馬路上。'], ['今天和不認識的人組隊，贏了兩場。', '我投進三分球了！']),
  ...want('garden', 'park', 320, '蓋一座市民農園', ['退休後閒不下來，陽台又種不了幾盆菜。能不能有一塊地讓大家種？', '老師要我們觀察豆子長大，可是家裡沒有土。'], ['第一批小白菜收成了，分給左鄰右舍。', '我的豆子長得比我還高！']),
  ...want('kinder', 'edu', 480, '蓋一座幼兒園', ['我們兩個都要上班，孩子還小，白天沒有人可以帶。', '弟弟每天在家哭，他說他也想上學。'], ['孩子現在每天急著出門，還會唱歌給我們聽。', '弟弟交到好朋友了！']),
  ...want('dog', 'park', 900, '蓋一座寵物公園', ['家裡的狗整天關在公寓裡，看牠趴在門口等出門，很捨不得。', '我想讓小黑跑一跑，可是公園不能放開繩子。'], ['牠跑到舌頭都歪一邊，回家倒頭就睡。', '小黑交到三個朋友！']),
  ...want('pool', 'park', 2200, '蓋一座游泳池', ['夏天熱得受不了，最近的泳池要開一個小時的車。', '體育課說要學游泳，可是我們這裡沒有泳池。'], ['今天游了一千公尺，全身都舒服。', '我會換氣了！']),
  ...want('care', 'health', 2400, '蓋一間長照中心', ['爸媽年紀大了，白天沒有人照顧，上班時一直掛心。', '阿公白天一個人在家，有時候會忘記吃飯。'], ['爸媽說那裡的飯很好吃，還學會了打太鼓。', '阿公教大家下棋，現在是老師了！']),
  ...want('junior', 'edu', 1300, '蓋一座國中', ['孩子小學快畢業了，附近卻沒有國中可以念。', '我們班畢業以後，要分到三個不同的地方上學。'], ['開學典禮那天，孩子突然比我高了。', '我們班又在同一間學校了！']),
  ...want('pier', 'park', 2600, '在水邊蓋一座觀景碼頭', ['想帶爸媽去看夕陽，水邊卻連一張椅子也沒有。', '我想坐天鵝船！'], ['爸媽牽著手看完整個夕陽，我在後面偷拍。', '天鵝船是用腳踩的，好好玩！']),
  ...want('beach', 'park', 5000, '在水邊蓋一座海水浴場', ['我們就住在水邊，卻沒有一個地方可以下水玩。', '我想堆一座比我還高的沙堡。'], ['傍晚在沙灘上走一走，什麼煩惱都忘了。', '我的城堡還有護城河！']),
  ...want('botan', 'park', 5200, '蓋一座植物園', ['退休後迷上種花，好想看看真正的大溫室。', '老師說有一種葉子大到小孩可以坐上去，是真的嗎？'], ['溫室裡好香，我拍了兩百張照片。', '我坐在大王蓮上面，真的沒有沉下去！']),
  ...want('tech', 'edu', 5400, '蓋一所技術學院', ['想學修車、學做機器，可是一定要離開家才有學校念。', '哥哥說他想學做機器人。'], ['今天考到證照，老闆說畢業就來上班。', '哥哥做的機器人會幫我拿拖鞋！']),
  ...want('zoo', 'park', 9500, '蓋一座動物園', ['孩子一直問貓熊長什麼樣子，我們只能看圖片給他看。', '我想看企鵝走路，還想看大象洗澡！'], ['貓熊一直在睡覺，孩子還是看了一個小時，捨不得走。', '企鵝走路真的會跌倒！']),
  ...want('amuse', 'park', 11000, '蓋一座遊樂園', ['放假不知道要帶孩子去哪裡，每次都在家看電視。', '同學都坐過雲霄飛車，我也想坐。'], ['我叫得比孩子還大聲，喉嚨都啞了。', '雲霄飛車我坐了三次！']),
  ...want('medctr', 'health', 19000, '蓋一座醫學中心', ['爸爸要動心臟的手術，最近的大醫院要坐兩個小時的車。', '妹妹半夜發燒，媽媽抱著她等了好久才看到醫生。'], ['手術很順利，住院那幾天我們每天都能去看他。', '急診的醫生還送我一張貼紙。']),
  ...want('train', 'transit', 20000, '蓋火車站', ['在外地工作，每次回家都要轉三趟車。', '我想看真的火車，不是玩具的那種。'], ['火車一進站，就看到爸媽在月台上揮手。', '我跟火車司機揮手，他也跟我揮手！']),
  ...want('light', 'land', 1100, '在水邊蓋一座燈塔', ['爸爸晚上開船回來，岸上黑漆漆的，我們在家裡一直掛心。', '我想看會轉的光！'], ['他說遠遠看到那道光，就知道快到家了。', '我數過了，每六秒就會亮一次！']),
  ...want('aqua', 'land', 9800, '蓋一座水族館', ['孩子只看過餐廳魚缸裡的魚。', '鯨魚真的比公車還大嗎？'], ['海豚一跳起來，全場都在尖叫，我們坐第一排，全身溼透。', '水族館就是一隻鯨魚！']),
  ...want('stadium', 'land', 10500, '蓋一座棒球場', ['想看球賽都要坐車去外地，回到家都半夜了。', '我長大要當投手，可是還沒看過真的比賽。'], ['九局下半逆轉，我喊到沒聲音了。', '我接到一顆界外球！']),
  ...want('wheel', 'land', 12500, '蓋大摩天輪', ['交往三年了，想找一個特別的地方跟她說一件事。', '我想從最高的地方找我們家。'], ['她答應了！就在最高的地方。', '我看到我們家的屋頂了！']),
  ...want('astro', 'land', 14000, '蓋一座天文館', ['城市的燈太亮，孩子沒看過滿天的星星。', '火星上面有人嗎？'], ['燈一關，整個圓頂都是星星，孩子一句話也沒說。', '我長大要開火箭！']),
  ...want('opera', 'land', 24000, '蓋一座歌劇院', ['我們合唱團練了十年，只在學校的禮堂表演過。', '我學了小提琴，想在很大很大的舞台上拉。'], ['布幕拉開的那一刻，我的手一直抖。', '大家都站起來鼓掌！']),
  field: { at: (s, b) => idle(s) >= 24 && idle(s) > s.fRep.n * .3 && home(b) && byIdle(s, b, 24), ok: s => s.nFarm > 0 && idle(s) <= s.fRep.n * .2, cat: 'farm', item: 'fhouse', w: .8, say: '蓋三合院農家，讓田有人照顧', t: ['家附近那片田種下去以後，一直沒有人來照顧，草長得比人還高，看了好捨不得。', '阿公說田要有人顧才會長大，可是那邊都沒有人。'], y: ['現在天一亮就看得到有人在田裡忙，整片田都有精神了。', '農家的伯伯讓我坐他的農機！'], k: 1.2 },
  fresh: { u: 'fmarket', pop: 300, one: 1, at: (s, b) => greens(s) >= 12 && home(b), ok: s => any(s, 'fmarket'), cat: 'farm', w: .7, say: '蓋一座農夫市集', t: ['城外的田收成那麼好，我們買的菜卻是從外地載來的。能不能有個農夫市集？', '我想買早上才採的水果送給阿嬤。'], y: ['買到還帶著露水的菜，老闆說是天亮才採的。', '阿嬤說這是她吃過最甜的！'], k: 1.5 },
  ubike: { u: 'ubike', pop: 900, at: (s, b) => home(b) && cnt(s, q => q.type === 'ubike') < 2, ok: s => cnt(s, q => q.type === 'ubike') >= 2, cat: 'transit', w: .5, say: '蓋兩座以上的公共自行車站', t: ['去買個菜開車太近、走路太遠，要是有腳踏車可以借就好了。', '我想騎腳踏車去圖書館，可是家裡那台壞了。'], y: ['現在買菜騎車五分鐘，菜還是冰的。', '我騎贏哥哥了！'], k: 1.5 } };

/* ── 要市長拿主意的事 ──
   if：什麼時候會遇到；o：選項 {t 標題, s 後果, c 花費, f 效果}；後果寫的都是模擬裡真的會發生的事。沒回覆就照最後一項辦 */
const big = (s, a, k) => r100(a + s.stats.pop * k), M = (s, n) => (s.day % 360 / 30 | 0) + 1 === n;
export const CARDS = {
  typhoon: { from: '防災中心', ico: 'typhoon', if: () => false, title: s => `颱風${s.wx.ty?.name || ''}來了，要停班停課嗎？`, text: s => { const t = s.wx.ty; return t ? `大約 ${Math.max(1, t.at - s.day)} 天後最接近，撲過來的機會是 ${Math.round(t.p * 100)}%。` : '' }, o: [
    { t: '停班停課，也做好防颱', s: '先修剪路樹、清水溝，損失少六成；這 20 天店家、工廠、辦公室的稅收少四成', c: s => big(s, 800, .25), f: s => { const t = s.wx.ty; if (t) { t.off = 1; t.prep = 1 } } }, { t: '停班停課', s: '受傷的人少很多；這 20 天店家、工廠、辦公室的稅收少四成', f: s => { if (s.wx.ty) s.wx.ty.off = 1 } }, { t: '照常上班上課', s: '收入不變，但颱風真的來了會有人受傷，大家會生氣', f: () => { } }] },
  night: { from: '夜市自治會', ico: 'park', if: s => any(s, 'market'), title: '夜市想營業到凌晨兩點', text: '攤商說晚上人潮正多，希望可以晚點收攤。住在旁邊的人就不太開心了。', o: [{ t: '同意', s: '觀光收入多三成，持續四個月；附近的人睡不好', f: s => { s._addMod('tour', .3, 120); s._mood('night', -.014, 120, '夜市太吵') } }, { t: '維持原本的時間', s: '大家睡得好', f: s => s._mood('night', .01, 90, '晚上安靜') }] },
  parade: { from: '廟方', ico: 'park', if: s => any(s, 'temple'), title: '廟方要辦繞境，想請市府幫忙', text: '神轎要繞全城走三天，各地的信眾都會來。', o: [{ t: '出錢贊助，還要放煙火', s: '大家很高興；遊客變多，持續兩個月', c: s => big(s, 1200, .25), f: s => { s._mood('parade', .026, 70, '廟會'); s._addMod('tour', .25, 60); s._fest('temple', 1) } }, { t: '派人維持交通', s: '居民還算滿意', f: s => { s._mood('parade', .01, 50, '廟會'); s.emit('fest', { k: 'parade' }) /* 只是畫面：小隊伍馬上出發 */ } }, { t: '今年先不要', s: '信眾會失望', f: s => s._mood('parade', -.015, 60, '廟會停辦') }] },
  film: { from: '電影劇組', ico: 'eye', pop: 2600, title: '劇組想封一條街拍片', text: '他們看上了這裡的老街，要拍一個禮拜，願意付場地費。', o: [{ t: '歡迎來拍', s: '場地費進市庫；附近會塞一陣子，電影上映後遊客變多', c: s => -big(s, 3000, .45), f: s => { s._mood('film', -.006, 30, '封街拍片'); s._addMod('tour', .2, 150) } }, { t: '婉拒', s: '什麼都不會變', f: () => { } }] },
  factory: { from: '科技公司', ico: 'zone', pop: 1500, title: '有公司想來設廠，希望減稅', text: '他們說能帶來很多工作，條件是工業稅打八折，為期一年。', o: [{ t: '答應減稅', s: '工業稅少兩成，為期一年；想設廠的公司變多', f: s => { s._addMod('ind', -.2, 360); s._addMod('dind', .3, 240) } }, { t: '照規定來', s: '什麼都不會變', f: () => { } }] },
  free: { from: '學生會', ico: 'transit', if: s => (s._st.bus || []).length > 1, title: '學生想要免費搭車', text: '連署書上有三千多個簽名，希望公車和捷運免費半年。', o: [{ t: '免費半年', s: '搭車的人變多，路上的車變少', c: s => big(s, 800, .45), f: s => { s._addMod('bus', .35, 180); s._mood('free', .014, 180, '免費搭車') } }, { t: '維持票價', s: '什麼都不會變', f: () => { } }] },
  dogs: { from: '動物保護志工', ico: 'pop', pop: 900, title: '流浪狗越來越多', text: '有人害怕，也有人天天餵。志工希望有個地方能好好照顧牠們。', o: [{ t: '蓋收容中心', s: '大家都放心了', c: s => big(s, 1000, .3), f: s => s._mood('dogs', .018, 150, '收容中心') }, { t: '拜託志工多幫忙', s: '好一點點', f: s => s._mood('dogs', .004, 60, '志工幫忙') }] },
  old: { from: '老街的住戶', ico: 'city', pop: 2400, title: '老房子要留還是要拆？', text: '建商想把一整排老屋拆掉蓋新大樓，街坊想把它們留下來。', o: [{ t: '出錢整修，留下來', s: '街坊開心；老街會吸引遊客，持續八個月', c: s => big(s, 2000, .4), f: s => { s._mood('old', .018, 150, '老街留下來了'); s._addMod('tour', .3, 240) } }, { t: '讓建商重蓋', s: '全城房子升級快四成，持續半年；街坊會難過', f: s => { s._addMod('up', .4, 180); s._mood('old', -.014, 100, '老街拆了') } }] },
  craft: { from: '一群年輕人', ico: 'coin', pop: 1000, title: '想在廣場辦週末市集', text: '手作、咖啡、街頭表演，他們什麼都準備好了，只差一塊場地。', o: [{ t: '免費借他們', s: '店家收入多一點，大家週末有地方去', f: s => { s._addMod('shop', .05, 150); s._mood('craft', .01, 120, '週末市集') } }, { t: '照規定收場地費', s: '市庫多一筆小錢', c: s => -big(s, 600, .15), f: () => { } }] },
  scoot: { from: '里長', ico: 'road', pop: 1200, title: '騎樓停滿了機車', text: '輪椅和娃娃車都過不去，只能走到馬路上。', o: [{ t: '多劃一些停車格', s: '走路舒服多了', c: s => big(s, 900, .28), f: s => s._mood('scoot', .015, 180, '騎樓暢通') }, { t: '加強拖吊', s: '市庫多一筆罰單；騎士會抱怨', c: s => -big(s, 500, .2), f: s => s._mood('scoot', -.01, 60, '拖吊太嚴') }, { t: '先這樣', s: '什麼都不會變', f: () => { } }] },
  marathon: { from: '跑步社團', ico: 'happy', pop: 5000, title: '想辦一場馬拉松', text: '起跑點在市中心，要封路半天，會有外地的跑者來。', o: [{ t: '辦！', s: '遊客變多，大家與有榮焉', c: s => big(s, 1500, .2), f: s => { s._mood('marathon', .016, 80, '馬拉松'); s._addMod('tour', .35, 50) } }, { t: '今年先不辦', s: '什麼都不會變', f: () => { } }] },
  trees: { from: '商圈', ico: 'park', pop: 1500, if: s => s._L.some(b => b._Z && b._Z.grp === 'c'), title: '路樹擋住了招牌', text: '店家想把門口那排樹鋸掉，附近的居民拿著椅子坐在樹下抗議。', o: [{ t: '請人修剪就好', s: '兩邊都能接受', c: s => big(s, 400, .1), f: s => s._mood('trees', .008, 90, '路樹留下來了') }, { t: '鋸掉', s: '店家收入多一點，持續半年；居民不高興', f: s => { s._addMod('shop', .04, 180); s._mood('trees', -.018, 90, '路樹被鋸') } }, { t: '不准動', s: '居民開心，店家收入少一點', f: s => { s._addMod('shop', -.02, 90); s._mood('trees', .012, 90, '路樹留下來了') } }] },
  name: { from: '一家企業', ico: 'coin', if: s => any(s, 'sport') || any(s, 'dome') || any(s, 'stadium'), title: '企業想替運動場冠名', text: '名字會改成「超好喝飲料運動公園」，他們願意付一大筆錢。', o: [{ t: '收下這筆錢', s: '市庫進帳；有些人覺得很難聽', c: s => -big(s, 5000, .6), f: s => s._mood('name', -.008, 120, '運動場改名') }, { t: '不用了，謝謝', s: '大家鬆了一口氣', f: s => s._mood('name', .006, 90, '名字保住了') }] },
  heat: { from: '衛生局', ico: 'sun', pop: 600, if: s => s.sky.temp >= 33, title: '連續好幾天超過 33 度', text: '有長輩熱到不舒服。要不要開放學校和活動中心，讓大家進去吹冷氣？', o: [{ t: '開放', s: '生病的人變少，大家很感謝', c: s => big(s, 300, .12), f: s => { s._addMod('sick', -.35, 45); s._mood('heat', .012, 60, '有地方避暑') } }, { t: '請大家多喝水', s: '這一個月生病的人會變多', f: s => s._addMod('sick', .3, 30) }] },
  bug: { from: '衛生局', ico: 'health', pop: 1500, if: s => { const m = s.day % 360 / 30 | 0; return m > 5 && m < 10 }, title: '有人被蚊子叮了發高燒', text: '雨後到處積水，蚊子越來越多。要不要全城一起清積水？', o: [{ t: '全城動員', s: '生病的人少很多', c: s => big(s, 500, .16), f: s => { s._addMod('sick', -.4, 90); s._mood('bug', .008, 60, '防蚊') } }, { t: '各家自己清', s: '這兩個月生病的人會變多', f: s => s._addMod('sick', .5, 60) }] },
  dry: { from: '自來水公司', ico: 'water', pop: 1500, if: s => { const m = s.day % 360 / 30 | 0; return m > 0 && m < 4 }, title: '好久沒下雨，水庫快見底了', text: '再不下雨就不夠用了。你想怎麼辦？', o: [{ t: '花錢調水過來', s: '大家照常用水', c: s => big(s, 1200, .4), f: () => { } }, { t: '請大家省著用', s: '用水少一成五，為期兩個月；大家覺得不方便', f: s => { s._addMod('wat', -.15, 60); s._mood('dry', -.014, 60, '限水') } }, { t: '先看看再說', s: '接下來兩個月，抽水站和水塔出水少兩成', f: s => s._addMod('wcap', -.2, 60) }] },
  panda: { from: '動物園', ico: 'park', if: s => any(s, 'zoo'), title: '貓熊寶寶出生了！', text: '只有一根香蕉那麼重，還沒有名字。大家都想幫牠取名。', o: [{ t: '辦全城票選', s: '最後叫「圓仔湯」；遊客多三成五，持續四個月', c: s => big(s, 1500, .15), f: s => { s._mood('panda', .02, 120, '貓熊寶寶'); s._addMod('tour', .35, 120) } }, { t: '讓保育員取就好', s: '大家還是很開心', f: s => s._mood('panda', .012, 90, '貓熊寶寶') }] },
  game: { from: '棒球聯盟', ico: 'star', if: s => any(s, 'stadium'), title: '冠軍戰要在我們的球場開打', text: '兩邊的球迷都要來，門票十分鐘就賣完了。', o: [{ t: '加開公車，賽後放煙火', s: '遊客多五成，持續兩個月；大家都很興奮', c: s => big(s, 2400, .25), f: s => { s._addMod('tour', .5, 60); s._addMod('bus', .15, 60); s._mood('game', .018, 90, '冠軍戰'); s._fest('stadium', 2) } }, { t: '照平常的比賽辦', s: '遊客多一點', f: s => s._addMod('tour', .18, 45) }] },
  meteor: { from: '天文館', ico: 'star', if: s => any(s, 'astro'), title: '流星雨要來了，半夜要不要關路燈？', text: '館長說，城市越暗，看得到的流星越多。', o: [{ t: '半夜關三個小時', s: '大家都到屋頂上看星星；那陣子小偷也會多一點', f: s => { s._mood('meteor', .02, 70, '流星雨'); s._addMod('crime', .2, 20) } }, { t: '路燈照常開', s: '什麼都不會變', f: () => { } }] },
  show: { from: '歌劇院', ico: 'eye', if: s => any(s, 'opera'), title: '巡迴全世界的劇團想來演三個月', text: '光是服裝和布景，就要用十二輛貨櫃車來載。', o: [{ t: '請他們來', s: '遊客多四成五，持續三個月', c: s => big(s, 2800, .22), f: s => { s._addMod('tour', .45, 90); s._mood('show', .01, 90, '看了一場好戲') } }, { t: '把檔期留給本地的劇團', s: '團員和他們的家人都很感動', f: s => s._mood('show', .014, 60, '自己人的舞台') }] },
  fair: { from: '展覽館', ico: 'coin', if: s => any(s, 'expo'), title: '要不要爭取主辦城市博覽會？', text: '各國的城市都會來擺攤，要準備很久，也要花很多錢。', o: [{ t: '辦最大的', s: '遊客多六成，持續半年；想來設廠的公司也變多', c: s => big(s, 9000, .9), f: s => { s._addMod('tour', .6, 180); s._addMod('dind', .25, 180); s._mood('fair', .016, 120, '城市博覽會') } }, { t: '辦小一點的', s: '店家收入多一點，持續四個月', c: s => big(s, 1800, .2), f: s => s._addMod('shop', .05, 120) }, { t: '先不要', s: '什麼都不會變', f: () => { } }] },
  calf: { from: '水族館', ico: 'water', if: s => any(s, 'aqua'), title: '有一隻小海豚擱淺了', text: '牠被漁網纏住，尾巴受傷，志工已經陪了牠一整夜。', o: [{ t: '帶回來治療', s: '全城都在關心牠，來看牠的人也變多', c: s => big(s, 700, .1), f: s => { s._mood('calf', .022, 90, '小海豚好起來了'); s._addMod('tour', .15, 90) } }, { t: '請志工繼續照顧', s: '好一點點', f: s => s._mood('calf', .006, 45, '志工辛苦了') }] },
  relic: { from: '博物院', ico: 'land', if: s => any(s, 'palace'), title: '國外的博物館想借三件國寶', text: '他們願意拿自己的收藏來交換，或是付一筆借展費。', o: [{ t: '交換，辦一檔大展', s: '遊客多三成五，持續五個月', c: s => big(s, 1200, .1), f: s => s._addMod('tour', .35, 150) }, { t: '收借展費', s: '市庫進帳', c: s => -big(s, 2600, .25), f: () => { } }, { t: '留在家裡', s: '有些人比較放心', f: s => s._mood('relic', .005, 60, '國寶留在家裡') }] },
  coast: { from: '遊樂園', ico: 'star', if: s => any(s, 'amuse'), title: '遊樂園想辦夜間遊行', text: '花車、樂隊、煙火，每個週末晚上繞園區一圈，要辦三個月。', o: [{ t: '出錢一起辦', s: '遊客多四成，持續三個月；附近晚上會比較吵', c: s => big(s, 2600, .25), f: s => { s._addMod('tour', .4, 90); s._mood('coast', .012, 90, '夜間遊行'); s._fest('amuse', 1) } }, { t: '讓他們自己辦', s: '遊客多一點', f: s => s._addMod('tour', .12, 90) }] },
  swim: { from: '救生協會', ico: 'water', if: s => { const m = s.day % 360 / 30 | 0; return any(s, 'beach') && m > 4 && m < 9 }, title: '沙灘上人擠人，救生員不夠', text: '一個人要看三百多個泳客，他們希望多請幾位。', o: [{ t: '多請十位', s: '大家玩得放心，遊客也變多', c: s => big(s, 900, .12), f: s => { s._mood('swim', .014, 90, '安心玩水'); s._addMod('tour', .15, 90) } }, { t: '早上和傍晚才開放', s: '有些人會抱怨', f: s => s._mood('swim', -.006, 60, '沙灘縮短開放') }] },
  bikes: { from: '騎車上班的人', ico: 'transit', if: s => cnt(s, b => b.type === 'ubike') >= 4, title: '公共自行車前半小時免費？', text: '他們說這樣短程就不會有人開車了。', o: [{ t: '免費半年', s: '搭車和騎車的人變多，路上的車變少', c: s => big(s, 500, .22), f: s => { s._addMod('bus', .2, 180); s._mood('bikes', .01, 180, '免費騎車') } }, { t: '維持收費', s: '什麼都不會變', f: () => { } }] },
  poolx: { from: '家長會', ico: 'water', if: s => { const m = s.day % 360 / 30 | 0; return any(s, 'pool') && m > 4 && m < 8 }, title: '暑假的游泳池能不能開到晚上？', text: '白天太熱，下班以後才有空帶孩子去。', o: [{ t: '開到晚上十點', s: '家長和孩子都開心，熱到生病的人也變少', c: s => big(s, 400, .1), f: s => { s._mood('poolx', .012, 75, '夜間泳池'); s._addMod('sick', -.12, 60) } }, { t: '維持原本的時間', s: '什麼都不會變', f: () => { } }] },
  year: { from: '文化局', ico: 'star', pop: 500, gap: 200, if: s => M(s, 11) || M(s, 12) && s.day % 30 < 12, title: '今年要辦跨年煙火嗎？', text: '全城的人都想一起倒數。', o: [{ t: '辦最大的', s: '大家開心一整季，遊客也變多', c: s => big(s, 3000, .7), f: s => { s._mood('year', .03, 110, '跨年煙火'); s._addMod('tour', .4, 70); s._fest('year', 3, (s.day / 360 | 0) * 360 + 360) } }, { t: '放一點就好', s: '有過節的感覺', c: s => big(s, 700, .15), f: s => { s._mood('year', .013, 80, '跨年煙火'); s._fest('year', 1, (s.day / 360 | 0) * 360 + 360) } }, { t: '今年不辦', s: '有點冷清', f: s => s._mood('year', -.008, 60, '冷清的跨年') }] },
  lamp: { from: '文化局', ico: 'star', pop: 1200, gap: 200, if: s => M(s, 2) && s.day % 30 < 20, title: '元宵節要不要辦燈會？', text: '學校的孩子已經開始做燈籠了。', o: [{ t: '辦一場大燈會', s: '遊客變多，大家開心', c: s => big(s, 1500, .3), f: s => { s._mood('lamp', .02, 70, '燈會'); s._addMod('tour', .35, 50); s._fest('lamp', 1) } }, { t: '各校自己掛就好', s: '有一點過節的感覺', f: s => s._mood('lamp', .005, 40, '元宵節') }] },
  boat: { from: '划船協會', ico: 'water', pop: 900, gap: 200, if: s => M(s, 5) && s.day % 30 > 5, title: '端午節想辦龍舟賽', text: '八支隊伍都報名了，就等市府點頭。', o: [{ t: '辦！', s: '岸邊會擠滿加油的人', c: s => big(s, 900, .18), f: s => { s._mood('boat', .016, 60, '龍舟賽'); s._addMod('tour', .25, 40); s._fest('boat', 1) } }, { t: '今年先不辦', s: '什麼都不會變', f: () => { } }] },
  bbq: { from: '里民', ico: 'park', pop: 400, gap: 200, if: s => M(s, 9) && s.day % 30 < 20, title: '中秋節想在公園烤肉', text: '一年就這一次，大家都想聚一聚。', o: [{ t: '開放烤肉', s: '大家開心；這一個月垃圾會變多', f: s => { s._mood('bbq', .016, 50, '中秋烤肉'); s._addMod('gar', .15, 30) } }, { t: '不開放', s: '公園乾乾淨淨，但有人會抱怨', f: s => s._mood('bbq', -.01, 40, '不能烤肉') }] } };

/* ── 政策：同時能推行的數目跟著城市等級增加。cost 是每位居民每月的花費 ── */
export const POLICY = [
  { key: 'sort', name: '垃圾分類', ico: 'garbage', unlock: 1, cost: .056, fx: { gar: -.25 }, good: '垃圾少四分之一' },
  { key: 'save', name: '省電家電補助', ico: 'power', unlock: 2, cost: .08, fx: { pow: -.12 }, good: '用電少一成二' },
  { key: 'thrift', name: '省水馬桶補助', ico: 'water', unlock: 2, cost: .056, fx: { wat: -.15 }, good: '用水和污水少一成五' },
  { key: 'rent', name: '租屋補貼', ico: 'pop', unlock: 2, cost: .128, fx: { draw: .13 }, good: '想搬來的人變多' },
  { key: 'clean', name: '工廠排放標準', ico: 'zone', unlock: 2, cost: .019, fx: { pol: -.4, ind: -.1 }, good: '工廠污染少四成', bad: '工業稅少一成' },
  { key: 'watch', name: '社區巡守隊', ico: 'police', unlock: 2, cost: .032, fx: { crime: -.35 }, good: '竊案少三分之一' },
  { key: 'check', name: '老屋消防安檢', ico: 'fire', unlock: 3, cost: .04, fx: { fire: -.45 }, good: '火災少將近一半' },
  { key: 'quiet', name: '夜間噪音管制', ico: 'mute', unlock: 3, cost: .013, fx: { noise: -.35, shop: -.05 }, good: '店面和夜市的噪音少三分之一', bad: '商業稅少半成' },
  { key: 'ride', name: '公車捷運優惠', ico: 'transit', unlock: 3, cost: .112, fx: { bus: .3 }, good: '搭車的人多三成，路上的車變少' },
  { key: 'renew', name: '老屋拉皮補助', ico: 'city', unlock: 4, cost: .144, fx: { up: .5 }, good: '房子升級快一半' },
  { key: 'exam', name: '免費健康檢查', ico: 'health', unlock: 4, cost: .064, fx: { sick: -.35 }, good: '生病的人少三分之一' },
  { key: 'tour', name: '觀光行銷', ico: 'land', unlock: 4, cost: .08, fx: { tour: .5 }, good: '觀光收入多一半' }];
export const POL = Object.fromEntries(POLICY.map(p => [p.key, p]));

/* ── 城市徽章 ── */
const cnt = (s, f) => { let n = 0; for (const b of s._L) if (b.progress === 1 && b.on && f(b)) n++; return n }, green = s => { let ok = 0; for (const b of s._L) if (b._c && b._c.power && b.on && b.progress === 1) { if (b.type === 'coal' || b.type === 'gas') return false; if (b._c.wx || b.type === 'geo') ok++ } return ok > 0 && s.stats.power.cap >= s.stats.power.use };
const MARKS = CATALOG.filter(c => c.cat === 'land' && !c.world && (!c.grand || /^(sci|port|hsr|airport|space)$/.test(c.key))).map(c => c.key);
const deck = s => Object.keys(s.life.deck || {}).length; // 圖鑑收了幾種（由 ui-deck.js 記）
export const BADGES = [
  { key: 'light', name: '第一盞燈', desc: '第一戶人家有水有電', ok: s => s._L.some(b => home(b) && !(b.flags & (FLAG.POWER | FLAG.WATER)) && s.stats.power.cap > 0 && s.stats.water.cap > 0) },
  { key: 'k1', name: '千人小鎮', desc: '人口滿 1,000', ok: s => s.stats.pop >= 1000 }, { key: 'k10', name: '萬家燈火', desc: '人口滿 10,000', ok: s => s.stats.pop >= 1e4 }, { key: 'k50', name: '大都會', desc: '人口滿 50,000', ok: s => s.stats.pop >= 5e4 },
  { key: 'letter1', name: '見信如晤', desc: '完成第一封市民來信', ok: s => s.life.ok >= 1 }, { key: 'letter10', name: '有求必應', desc: '完成 10 封市民來信', ok: s => s.life.ok >= 10 }, { key: 'letter30', name: '全民市長', desc: '完成 30 封市民來信', ok: s => s.life.ok >= 30 },
  { key: 'gale', name: '風雨過後', desc: '挺過一個登陸的颱風', ok: s => s.life.gale >= 1 }, { key: 'ready', name: '有備無患', desc: '颱風登陸，全城沒有人受傷', ok: s => s.life.safe >= 1 },
  { key: 'happy', name: '幸福城市', desc: '人口 5,000 以上，滿意度 75%', ok: s => s.stats.pop >= 5000 && s.stats.happy >= .75 }, { key: 'green', name: '乾淨的電', desc: '人口 3,000 以上，只用風力、太陽能和地熱，而且夠用', ok: s => s.stats.pop >= 3000 && green(s) },
  { key: 'river', name: '清澈的水', desc: '人口 4,000 以上，污水都處理過才排放', ok: s => s.stats.pop >= 4000 && s.stats.sewage.cap >= s.stats.sewage.use && !s._L.some(b => b.type === 'outlet' && b.on) },
  { key: 'flow', name: '一路暢通', desc: '人口 8,000 以上，車流順暢度 90%', ok: s => s.stats.pop >= 8000 && s.stats.traffic >= .9 }, { key: 'ride', name: '大眾運輸', desc: '8 座公車站和 3 座捷運站', ok: s => cnt(s, b => b._c && s._kind(b) === 'bus') >= 8 && cnt(s, b => b.type === 'metro') >= 3 },
  { key: 'book', name: '書香城市', desc: '人口 6,000 以上，教育 65%', ok: s => s.stats.pop >= 6000 && s.stats.edu >= .65 }, { key: 'park', name: '綠手指', desc: '20 座公園', ok: s => cnt(s, b => /公園|運動/.test(b._c?.sub)) >= 20 }, { key: 'fun', name: '每天都是假日', desc: '休閒設施蓋滿 12 種', ok: s => new Set(s._L.filter(b => b._c && b._c.cat === 'park' && b.progress === 1).map(b => b.type)).size >= 12 },
  { key: 'bike', name: '騎車剛剛好', desc: '10 座公共自行車站', ok: s => cnt(s, b => b.type === 'ubike') >= 10 }, { key: 'all', name: '老小都顧到', desc: '3 座幼兒園和 3 間長照中心', ok: s => cnt(s, b => b.type === 'kinder') >= 3 && cnt(s, b => b.type === 'care') >= 3 }, { key: 'post', name: '巷口就有人', desc: '消防小站和警察小站各 5 座', ok: s => cnt(s, b => b.type === 'firebox') >= 5 && cnt(s, b => b.type === 'koban') >= 5 },
  { key: 'sea', name: '靠海真好', desc: '觀景碼頭和海水浴場都蓋好，而且水是乾淨的', ok: s => any(s, 'pier') && s._L.some(b => b.type === 'beach' && b.progress === 1 && s._taint(b) < .15) }, { key: 'trip', name: '全家出遊', desc: '動物園、遊樂園和植物園都蓋好', ok: s => ['zoo', 'amuse', 'botan'].every(k => any(s, k)) }, { key: 'grow', name: '從小念到大', desc: '幼兒園、國小、國中、高中、技術學院和大學都有', ok: s => ['kinder', 'elem', 'junior', 'high', 'tech', 'univ'].every(k => any(s, k)) },
  { key: 'top', name: '豪宅落成', desc: '第一棟 5 級的房子', ok: s => s._L.some(b => b._Z && b._Z.grp === 'r' && b.level >= 5) }, { key: 'safe', name: '平安的一年', desc: '人口 3,000 以上，整年沒有火災', ok: s => s.stats.pop >= 3000 && s.day - (s.life.burn || 0) >= 360 && s.life.burn >= 0 && s.disasters },
  { key: 'rich', name: '市庫滿滿', desc: '市庫有 1,000,000', ok: s => !s.sandbox && s.stats.money >= 1e6 }, { key: 'loan', name: '無債一身輕', desc: '還清一筆貸款', ok: s => s.life.paid >= 1 },
  { key: 'land', name: '全部都是我的', desc: '買下 16 塊土地', ok: s => { let n = 0; for (const v of s.owned) n += v; return n >= 16 } }, { key: 'mark', name: '四大地標', desc: '圖書館、美術館、巨蛋和雲頂塔都蓋好', ok: s => ['library', 'museum', 'dome', 'cloud'].every(k => any(s, k)) },
  { key: 'marks', name: '地標收藏家', desc: '蓋好 8 座地標', ok: s => cnt(s, b => b._c && b._c.cat === 'land') >= 8 }, { key: 'marks2', name: '一座也不少', desc: '每一種地標都蓋好', ok: s => MARKS.every(k => any(s, k)) },
  { key: 'globe', name: '環遊世界', desc: '十座世界地標都蓋好', ok: s => CATALOG.every(c => !c.world || any(s, c.key)) }, { key: 'deck1', name: '街景收藏家', desc: '建築圖鑑收錄 60 種', ok: s => deck(s) >= 60 }, { key: 'deck2', name: '建築百科', desc: '建築圖鑑收錄 120 種', ok: s => deck(s) >= 120 },
  { key: 'mega1', name: '大興土木', desc: '完成第一項大建設', ok: s => s.megaDone + s.grandDone >= 1 }, { key: 'mega5', name: '脫胎換骨', desc: '五項全城計畫都完工', ok: s => ['ave', 'ug', 'bank', 'roof', 'glow'].every(k => s.life.mega?.[k]?.d) }, { key: 'mega10', name: '十大建設', desc: '完成十項大建設', ok: s => s.megaDone + s.grandDone >= 10 }, { key: 'megaall', name: '沒有蓋不出來的', desc: '每一項大建設都完工', ok: s => s.megaDone + s.grandDone >= 5 + CATALOG.filter(c => c.grand === 1).length }, { key: 'cent1', name: '世紀開端', desc: '完成第一項世紀工程', ok: s => s.centDone >= 1 }, { key: 'cent6', name: '百年之後', desc: '完成六項世紀工程', ok: s => s.centDone >= 6 }, { key: 'cent12', name: '未來都市', desc: '十二項世紀工程全部完工', ok: s => s.centDone >= 12 }, { key: 'peak', name: '山上樂園', desc: '山上有 8 種不同的設施', ok: s => new Set(s._L.filter(b => b._c?.mt && b.progress >= 1).map(b => b.type)).size >= 8 },
  { key: 'bloom1', name: '花開了', desc: '自己種一種會開花的樹，20 格以上', ok: s => s.treeKinds >= 1 }, { key: 'bloom6', name: '花開四季', desc: '種六種會開花的樹，每種 20 格以上', ok: s => s.treeKinds >= 6 },
  { key: 'paddy', name: '稻浪', desc: '有農家照顧的水田滿 200 格', ok: s => s.fRep?.cells[1] >= 200 && s._fl.reduce((n, i) => n + (s.farm[i] === 1 && s.care[i] & 1), 0) >= 200 }, { key: 'catch', name: '滿載而歸', desc: '蓋好漁港，魚塭滿 60 格', ok: s => s.fRep?.cells[5] >= 60 && any(s, 'fport') },
  { key: 'ten', name: '十年有成', desc: '市長當滿十年', ok: s => s.day >= 3600 && s.stats.pop >= 500 }];

const id2 = k => k === 'typhoon' ? 1 : CARDS[k].gap ? 2 : 0; // 會再遇到的事：1 颱風、2 每年的節慶
export function mixLife(Sim) {
  const P = {
    // life：mail 來信、card 等你決定的事、mood 大家的心情、mods 一段時間的影響、pol 推行中的政策、ach 拿到的徽章（第幾天）
    _initLife() { this.life = { mail: [], card: null, mood: [], mods: [], pol: {}, ach: {}, seen: {}, fav: {}, n: 0, m: 0, nm: 0, nc: 0, ok: 0, gale: 0, safe: 0, paid: 0, burn: 0 }; this._mv = 0; this._mm = {} },
    _saveLife() { return JSON.parse(JSON.stringify(this.life)) }, _loadLife(j) { this._initLife(); if (j) Object.assign(this.life, JSON.parse(JSON.stringify(j))); else this.life.burn = this.day; this._tally() },
    _tally() { // 把政策和還沒過期的影響加總
      const L = this.life, m = this._mm = {}, day = this.day; L.mood = L.mood.filter(q => q.to > day); L.mods = L.mods.filter(q => q.to > day); for (const q of L.mods) m[q.k] = (m[q.k] || 0) + q.v; for (const k in L.pol) for (const f in POL[k]?.fx) m[f] = (m[f] || 0) + POL[k].fx[f]; this._mv = clamp(L.mood.reduce((a, q) => a + q.v, 0), -.12, .12) + this._megaFx(m) + this._farmFx(m); this._treeFx(m) },
    _mod(k) { return this._mm[k] || 0 }, // 某一項目前的加減成數
    _mood(id, v, days, name) { const L = this.life; L.mood = L.mood.filter(q => q.id !== id); L.mood.push({ id, v, to: this.day + days, name }); this._tally() },
    _addMod(k, v, days) { this.life.mods.push({ k, v, to: this.day + days }); this._tally() },
    _fest(k, size, at = this.day + 2) { (this.life.fest ||= []).push({ k, size, at }) },

    /* ── 政策 ── */
    get polSlots() { return this.sandbox ? POLICY.length : Math.max(0, this.milestone) }, polCost(k) { const p = POL[k]; return p ? Math.round(p.cost * this.stats.pop) : 0 },
    setPolicy(k, on) { const p = POL[k], L = this.life; if (!p) return { ok: false, reason: '沒有這項政策' }; if (!on) { delete L.pol[k]; this._tally(); return { ok: true } } if (!this.sandbox && p.unlock > this.milestone) return { ok: false, reason: `${MILESTONES[p.unlock].name}（${fmt(MILESTONES[p.unlock].pop)} 人）解鎖` }; if (!L.pol[k] && Object.keys(L.pol).length >= this.polSlots) return { ok: false, reason: `現在最多同時推行 ${this.polSlots} 項，先停掉一項` }; L.pol[k] = 1; this._tally(); return { ok: true } },

    /* ── 每天 ── */
    _daily() {
      const L = this.life, day = this.day, S = this.stats; this._farmDay(); this._tally(); if (this._mgo) this._megaDay(); this._grandDay(); this._treeDay(); if (this._exa[0]) L.burn = day; // _exa[0]：正在失火的那一棟
      for (const m of L.mail) if (m.st < 2) this._check(m); if (L.mail.length > 30) L.mail = L.mail.slice(-30); // 舊信只留最近的
      if (day % 5 === 0) for (const a of BADGES) if (!L.ach[a.key] && a.ok(this)) { L.ach[a.key] = day; this.emit('badge', { key: a.key }) }
      if (L.fest?.length) L.fest = L.fest.filter(f => { if (day < f.at) return true; this.emit('fest', f) }); if (L.card && day >= L.card.to) { const c = L.card; this.answer(CARDS[c.id].o.length - 1, true) }
      if (S.pop < 60) return; if (!L.nm) L.nm = day + 10; if (!L.nc) L.nc = day + 60; if (day >= L.nm && L.mail.filter(m => m.st < 2).length < 3) this._write(); if (!L.card && S.pop >= 400 && !this.wx.ty && !this._festive() && day >= L.nc) this._issue() },
    _festive() { for (const k in CARDS) { const c = CARDS[k]; if (c.gap && this.stats.pop >= c.pop && this.day - (this.life.seen['c' + k] ?? -999) > c.gap && c.if(this)) { this._ask(k, {}, this.day + 40); return true } } return false },

    /* ── 市民來信 ── */
    _hl(a, b = 0) { return this._hs(5000 + a, b) },
    _mailOk(k) { const d = MAIL[k]; return (!d.u || this.unlocked(d.u)) && this.stats.pop >= (d.pop || 60) && !(d.one && any(this, d.u)) },
    _write() {
      const L = this.life, n = L.n, S = this.stats, live = new Set(L.mail.filter(m => m.st < 2).map(m => m.k)), last = k => L.seen[k] ?? -999, O = Object.keys(MAIL).filter(k => this._mailOk(k) && !live.has(k) && this.day - last(k) > (MAIL[k].k > 1.4 ? 500 : 260)), C = [];
      for (const k of O) { const d = MAIL[k]; let b = null; if (d.road) { let m = .98, i = -1; for (let q = 0; q < this.R; q++) { const c = this.nodeCell[q]; if (!this.fixed[c] && this.road[c] < 3 && this.flow[c] > m) { m = this.flow[c]; i = c } } if (i < 0) continue; C.push([k, null, i, d.w]) } else { const T0 = this._hl(n, 40) * this._L.length | 0; for (let t = 0; t < Math.min(260, this._L.length); t++) { const q = this._L[(T0 + t * 7) % this._L.length]; if (d.at(this, q)) { b = q; break } } if (b) C.push([k, b, -1, d.w]) } }
      if (!C.length) { L.nm = this.day + 20; return } let r = this._hl(n, 1) * C.reduce((a, c) => a + c[3], 0), j = 0; while (j < C.length - 1 && r >= C[j][3]) r -= C[j++][3]; const [k, b, i] = C[j], w = this._hl(n, 2) * WHO.length | 0, d = MAIL[k], x = b ? b.x : i % 128, z = b ? b.z : i / 128 | 0;
      const m = { id: ++L.n, k, b: b ? b.id : 0, i, x, z, a: this.day, to: this.day + 400, w, v: WHO[w].kid ? 1 : 0, st: 0, r: r100((1000 + Math.min(S.pop, 24000) * .32) * (d.k || 1)) }; L.mail.push(m); L.seen[k] = this.day; L.nm = this.day + 80 + (this._hl(n, 3) * 90 | 0); this.emit('mail', { m }) },
    _check(m) {
      const d = MAIL[m.k], b = m.b ? this.buildings.get(m.b) : null; let ok = false, gone = false; if (!d) gone = true; else if (d.road) ok = this.day - m.a > 5 && (!this.road[m.i] || this.flow[m.i] < .78); else if (!b || b.flags & FLAG.ABANDON) gone = true; else ok = this.day - m.a > 1 && d.ok(this, b); // 路拆掉重排也算解決
      if (ok) { m.st = 2; m.d = this.day; m.new = 1; this.life.ok++; this._pay(-m.r); this._mood('mail' + m.id, .012, 80, '市長有在聽'); this.emit('mail', { m, done: true }) } else if (gone || this.day >= m.to) { m.st = 3; m.d = this.day } },
    mailView(m) { const d = MAIL[m.k], w = WHO[m.w] || WHO[0]; return { m, who: w.n, fig: w.f, text: d.t[m.v] || d.t[0], thanks: d.y[m.v] || d.y[0], say: d.say, cat: d.cat, item: d.u || d.item, left: Math.max(0, m.to - this.day), reward: m.r } },

    /* ── 要拿主意的事 ── */
    _issue() { const L = this.life, O = Object.keys(CARDS).filter(k => { const c = CARDS[k]; return k !== 'typhoon' && !c.gap && this.stats.pop >= (c.pop || 400) && this.day - (L.seen['c' + k] ?? -9999) > 900 && (!c.if || c.if(this)) }); if (!O.length) { L.nc = this.day + 30; return } const A = O.includes('heat') ? ['heat'] : O; this._ask(A[this._hl(L.m, 60) * A.length | 0], {}, this.day + 90) },
    _ask(id, d, to) {
      const L = this.life; if (L.card) this.answer(CARDS[L.card.id].o.length - 1, true); L.m++; L.seen['c' + id] = this.day; L.card = { id, a: this.day, to, d, new: 1 }; if (id !== 'typhoon' && !CARDS[id].gap) L.nc = this.day + 240 + (this._hl(L.m, 61) * 180 | 0);
      const f = L.fav[id]; if (f !== undefined && this.answer(f, true).ok) return; this.emit('card', { id }) },
    get card() { // 給介面用：目前等你決定的事
      const c = this.life.card, d = c && CARDS[c.id]; if (!d) return null; const t = v => typeof v === 'function' ? v(this) : v; return { id: c.id, from: d.from, ico: d.ico, title: t(d.title), text: t(d.text), left: Math.max(0, c.to - this.day), again: id2(c.id), opts: d.o.map(o => { const cost = o.c ? o.c(this) : 0; return { t: o.t, s: o.s, cost, no: cost > 0 && !this.sandbox && this.stats.money < cost } }) } },
    answer(i, auto, keep) { // keep：以後同一件事都照這樣辦
      const c = this.life.card, d = c && CARDS[c.id], o = d && d.o[i]; if (!o) return { ok: false, reason: '這件事已經過去了' }; const cost = o.c ? o.c(this) : 0; if (cost > 0 && !this.sandbox && this.stats.money < cost) return { ok: false, reason: `錢不夠，要 ${fmt(cost)}` }; this.life.card = null; if (keep) this.life.fav[c.id] = i; if (cost) this._pay(cost); o.f(this); this._tally(); this.emit('card', { id: c.id, done: i, auto: !!auto }); return { ok: true, cost, text: o.t } } };
  for (const k of Object.getOwnPropertyNames(P)) Object.defineProperty(Sim.prototype, k, Object.getOwnPropertyDescriptor(P, k)) }
