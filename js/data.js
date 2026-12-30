// 共用常數與目錄。所有模組只讀；數值平衡在這裡改。
export const N = 128, CELL = 16, HALF = N * CELL / 2, TILE = 32;
export const T = { LAND: 0, WATER: 1, HILL: 2 };
export const ROAD = { NONE: 0, STREET: 1, AVENUE: 2, HIGHWAY: 3 };
export const ZONE = { NONE: 0, RL: 1, RH: 2, CL: 3, CH: 4, IN: 5, OF: 6 };
export const ix = (x, z) => z * N + x, inMap = (x, z) => x >= 0 && z >= 0 && x < N && z < N;
export const cx2w = c => (c + .5) * CELL - HALF;
// 不規則的基地：b.cut 記外框裡哪幾格不是這棟的（見 sim-lot.js）。own 問某一格是不是它的
export const lotBit = (b, x, z) => { const X = x - b.x, Z = z - b.z, r = b.rot & 3, p = r === 0 ? X : r === 1 ? b.d - 1 - Z : r === 2 ? b.w - 1 - X : Z, q = r === 0 ? b.d - 1 - Z : r === 1 ? b.w - 1 - X : r === 2 ? Z : X; return q * (r & 1 ? b.d : b.w) + p };
export const own = (b, x, z) => !b.cut || !(b.cut >> lotBit(b, x, z) & 1);
export const fw = b => b.rot & 1 ? b.d : b.w, fd = b => b.rot & 1 ? b.w : b.d;
export const FLAG = { POWER: 1, WATER: 2, SEWAGE: 4, GARBAGE: 8, SICK: 16, CRIME: 32, FIRE: 64, ABANDON: 128, NOROAD: 256, NOWORK: 512, NOGOODS: 1024, UPGRADE: 2048 }; // 位元為 1 代表「有這個問題」（UPGRADE 例外：剛升級）

export const ROADS = [null,
  { id: 1, key: 'street', name: '巷道', cost: 40, upkeep: .4, cap: 1, speed: 1, zone: true, unlock: 0, desc: '雙線道，兩側可以劃分區。' },
  { id: 2, key: 'avenue', name: '大道', cost: 90, upkeep: 1, cap: 2.6, speed: 1.4, zone: true, unlock: 2, desc: '四線道加行道樹，車多不塞；高密度大樓要臨大道。' },
  { id: 3, key: 'highway', name: '快速道路', cost: 160, upkeep: 2, cap: 5, speed: 2.4, zone: false, unlock: 0, desc: '最快，但兩側不能蓋房子，也比較吵。' },
  { id: 4, key: 'elev', name: '高架道路', cost: 380, upkeep: 4, cap: 4.4, speed: 2.4, zone: false, unlock: 2, desc: '跨過馬路和河，不用等紅綠燈，也能蓋在大道正上方。兩頭各三格是匝道，會接到旁邊的路。' }];
export const BRIDGE_MUL = 4;
// 高架軌道。id 接在道路後面，工具共用同一套拖曳；k 種類；stop／stopUp 每座車站的造價與維護；gap 大約隔幾格一站；half 月台往兩頭各伸幾格；range 走路幾格內會來搭；snap 幾格內自己接上
export const RAILS = [
  { id: 5, k: 0, key: 'mrt', name: '高架捷運', cost: 600, upkeep: 4, stop: 8000, stopUp: 120, unlock: 4, gap: 10, half: 1, range: 11, snap: 4, desc: '拉一條線就會通車：車站自己放好，靠近舊的路線會自動接上，也能和地下捷運站轉乘。' },
  { id: 6, k: 1, key: 'tra', name: '高架鐵路', cost: 760, upkeep: 5, stop: 14000, stopUp: 220, unlock: 5, gap: 18, half: 2, range: 17, snap: 5, desc: '車站離得比較遠，一站服務的範圍更大。靠近舊的軌道會自動接上，可以跨過馬路、河和捷運。' },
  { id: 7, k: -1, key: 'stop', name: '車站', cost: 8000, unlock: 4, desc: '點在軌道上就多一站，點車站就拆掉。' }];
export const RAILC = [[['紅線', '#d7282f'], ['藍線', '#0a6ebd'], ['綠線', '#0b8a4f'], ['橘線', '#f28c1e'], ['棕線', '#a4632c'], ['黃線', '#edc01c'], ['紫線', '#7d4ba0'], ['粉線', '#e5739f'], ['青線', '#14a0a3'], ['灰線', '#737b80']], [['幹線', '#e8762c'], ['山線', '#2f8f5b'], ['海線', '#1f78b4'], ['東線', '#c9433c'], ['南線', '#8a5aa8'], ['北線', '#d0a01f'], ['支線', '#5d8f99']]]; // 路線的名字與顏色
// 自己拉的管線。hop：中間空幾格以內會自己接上；reach：水管兩旁幾格內有水
// 可以自己種的樹。id 寫在存檔裡，不能改，也不能重複用；m 是模型。bl 開花、rd 轉紅：十二個數字依序是一月到十二月，0～9。land 只能種在空地；c 是畫方框時的顏色
export const PLANT = { land: 15, road: 25, clear: 2 }; // 每格多少錢：空地、路邊、移走
export const TREES = [null,
  { id: 1, key: 'cherry', m: 'tree11', name: '山櫻花', when: '1～2 月開花', c: '#ff5f92', bl: '893000000001', desc: '過年前後最早開的花。葉子還沒長出來，整棵樹就先紅了。' },
  { id: 2, key: 'gold', m: 'tree6', name: '黃花風鈴木', when: '3 月開花', c: '#ffcf1f', bl: '049500000000', desc: '葉子掉光才開花，整條路一下子變成金黃色。' },
  { id: 3, key: 'pink', m: 'tree7', name: '洋紅風鈴木', when: '3～4 月開花', c: '#ff9dbd', bl: '016950000000', desc: '一開就是滿滿一樹粉紅色，風吹過來滿地都是花。' },
  { id: 4, key: 'kapok', m: 'tree15', name: '木棉', when: '2～4 月開花', c: '#ff6a2a', bl: '039700000000', desc: '樹幹直直的，花又大又重，掉下來會「咚」一聲。' },
  { id: 5, key: 'lilac', m: 'tree17', name: '苦楝', when: '3～4 月開花', c: '#b79be0', bl: '008900000000', desc: '淡紫色的小花很香。冬天結滿金黃色的果子，鳥最愛吃。' },
  { id: 6, key: 'tung', m: 'tree16', name: '油桐', when: '4～5 月開花', c: '#fbfaf2', bl: '000690000000', desc: '白色的花落滿地，像五月下雪。種在山上最好看。' },
  { id: 7, key: 'shower', m: 'tree13', name: '阿勃勒', when: '5～7 月開花', c: '#ffe04a', bl: '000089510000', desc: '黃色的花一串一串往下垂，風一吹就像下黃金雨。' },
  { id: 8, key: 'flame', m: 'tree5', name: '鳳凰木', when: '5～8 月開花', c: '#f0512c', bl: '000169852000', desc: '畢業季開的花。樹冠像一把大傘，底下很涼。' },
  { id: 9, key: 'myrtle', m: 'tree14', name: '大花紫薇', when: '6～8 月開花', c: '#b06fd8', bl: '000005984000', desc: '夏天開紫色的花，冬天葉子還會轉紅，一年看兩次。' },
  { id: 10, key: 'rain', m: 'tree8', name: '台灣欒樹', when: '9～11 月開花', c: '#f3c53a', bl: '000000029963', desc: '先開黃色的花，再結紅褐色的果子，一個秋天換好幾種顏色。' },
  { id: 11, key: 'silk', m: 'tree12', name: '美人樹', when: '10～11 月開花', c: '#f587b8', bl: '000000004993', desc: '樹幹胖胖的像酒瓶，秋天開滿粉紅色的花。' },
  { id: 12, key: 'maple', m: 'tree18', name: '楓香', when: '11～1 月轉紅', c: '#e0652a', rd: '720000000489', desc: '天氣一冷葉子就變紅，風一吹落滿地。' },
  { id: 13, key: 'cypress', m: 'tree10', name: '落羽松', when: '11～1 月轉紅', c: '#c8763a', rd: '850000000379', desc: '長得又高又直，喜歡靠近水。冬天整排變成鐵鏽色。' },
  { id: 14, key: 'almond', m: 'tree4', name: '小葉欖仁', when: '3 月長新葉', c: '#b9d566', desc: '枝葉一層一層的，像撐開的傘。春天的新葉最嫩。' },
  { id: 15, key: 'camphor', m: 'tree2', name: '樟樹', when: '整年都綠', c: '#94b84e', desc: '長得大、好遮蔭，葉子揉一揉有香味。' },
  { id: 16, key: 'banyan', m: 'tree0', name: '榕樹', when: '整年都綠', c: '#7da544', desc: '會長長長的氣根，廟前面最常見，乘涼聊天都靠它。' },
  { id: 17, key: 'palm', m: 'palm', name: '椰子樹', when: '整年都綠', c: '#a3c052', desc: '種在海邊或大道中間，一看就很有南國的味道。' },
  { id: 18, key: 'bamboo', m: 'tree9', name: '竹子', when: '整年都綠', c: '#b7cc62', land: 1, desc: '風一吹沙沙響。根會到處跑，不能種在路邊。' }];

export const LINES = {
  wire: { key: 'wire', cat: 'power', name: '電線', cost: 30, upkeep: .3, hop: 2, desc: '立電塔、拉高壓線，把電廠和城市接起來。房子和分區隔兩格以內會自己接通，再遠就要拉線。' },
  pipe: { key: 'pipe', cat: 'water', name: '水管', cost: 20, upkeep: .15, reach: 5, desc: '埋在地下，兩旁 5 格內都有水，污水也走同一條。要接到抽水站和排污站。' } };

// cells：每格居民或工作數，依等級；lots：可用基地 [面寬, 進深]
export const ZONES = [null,
  { id: 1, key: 'rl', name: '低密度住宅', short: '透天', color: '#7ccf6b', unlock: 0, grp: 'r', cells: [8, 9, 10, 11, 12], lots: [[1, 1], [1, 2], [2, 2]], desc: '透天厝與老公寓。安靜、怕污染。' },
  { id: 2, key: 'rh', name: '高密度住宅', short: '大樓', color: '#2f9e57', unlock: 3, grp: 'r', cells: [28, 36, 45, 55, 66], lots: [[1, 2], [2, 2], [3, 2], [3, 3]], desc: '華廈與高樓。大基地要臨大道。' },
  { id: 3, key: 'cl', name: '低密度商業', short: '店面', color: '#6db7ff', unlock: 0, grp: 'c', cells: [5, 7, 9], lots: [[1, 1], [1, 2], [2, 2]], desc: '騎樓店面。需要客人與貨物。' },
  { id: 4, key: 'ch', name: '高密度商業', short: '百貨', color: '#2468c9', unlock: 3, grp: 'c', cells: [18, 26, 36], lots: [[2, 2], [3, 2], [3, 3]], desc: '旅館、百貨、複合商場。' },
  { id: 5, key: 'in', name: '工業', short: '工廠', color: '#f0b429', unlock: 0, grp: 'i', cells: [8, 11, 14], lots: [[1, 1], [2, 2], [3, 2], [3, 3]], desc: '提供工作與貨物，會污染、會有貨車。升級成科技廠房就不再冒煙。' },
  { id: 6, key: 'of', name: '辦公', short: '辦公', color: '#8f7be8', unlock: 3, grp: 'o', cells: [24, 34, 46], lots: [[2, 2], [3, 2], [3, 3]], desc: '乾淨、薪水高，需要受過教育的人。' }];
export const ZKEY = Object.fromEntries(ZONES.filter(Boolean).map(z => [z.key, z]));

// 農漁村：在空地上拉一塊就種起來。year＝一格一年的收成；m＝一月到十二月各收幾成（加起來是 1）；grow＝種下去幾個月才有完整收成；hill＝山坡上也能種
export const FARMS = [null,
  { id: 1, key: 'rice', name: '水田', cost: 60, year: 66, m: [0, 0, 0, 0, 0, .35, .05, 0, 0, .1, .5, 0], grow: 4, unlock: 0, color: '#9ccf4f', when: '6 月、11 月', eff: '靠水邊長得好', desc: '一年收兩次。春天放水插秧，夏天和秋天整片金黃，冬天休耕開滿花，還會有人來拍照。' },
  { id: 2, key: 'veg', name: '菜園', cost: 80, year: 78, m: [.1, .1, .1, .1, .08, .06, .05, .05, .06, .1, .1, .1], grow: 1, unlock: 0, color: '#4fa646', when: '整年都收', eff: '種下去就有收', desc: '高麗菜、青蔥、胡蘿蔔，整年都有進帳。怕颱風。' },
  { id: 3, key: 'fruit', name: '果園', cost: 150, year: 132, m: [.14, .05, 0, 0, 0, .12, .2, .1, 0, .05, .14, .2], grow: 12, unlock: 1, color: '#f0912e', when: '7 月、11～1 月', eff: '一年後大豐收', desc: '柑橘、芒果和蓮霧。果樹要長一年才有完整的收成。' },
  { id: 4, key: 'tea', name: '茶園', cost: 180, year: 144, m: [0, 0, 0, .3, .1, .1, .05, .1, .05, .2, .1, 0], grow: 10, unlock: 2, hill: 1, color: '#2f7d5a', when: '4～11 月', eff: '山坡上也能種', desc: '一排一排沿著山坡種。種在山上或山腳下收得多，平地會少三成。' },
  { id: 5, key: 'fish', name: '魚塭', cost: 240, year: 186, m: [.04, 0, 0, .04, .06, .08, .1, .12, .14, .16, .16, .1], grow: 5, unlock: 2, color: '#3f93c4', when: '7～12 月最多', eff: '收得最多，怕寒流', desc: '水車打著水花，養虱目魚、吳郭魚和蝦。靠水邊比較好養，寒流來會凍傷。' }];
// range：農家走得到幾格；sell、up：農會幫多遠的田賣、多賣幾成；eat：每位居民每月吃掉多少；sea：漁港一月到十二月的漁獲
export const FARM = { range: 9, sell: 32, up: .25, eat: .12, sea: [.7, .6, .8, 1, 1.1, 1.1, 1, 1, 1.1, 1.3, 1.3, 1] };

// 服務建築。w＝面寬、d＝進深（格）。cap 為容量，range 為沿道路的有效距離（格）。
export const CATALOG = [
  { key: 'wind', cat: 'power', name: '風力機', w: 1, d: 1, cost: 4000, upkeep: 40, unlock: 0, power: 80, noise: 3, wx: 'wind', desc: '乾淨但發電少，旁邊有點吵。不必接路。', free: true },
  { key: 'coal', cat: 'power', name: '火力電廠', w: 4, d: 3, cost: 14000, upkeep: 420, unlock: 0, power: 600, pollute: 9, desc: '便宜有力，煙很大。' },
  { key: 'bigwind', cat: 'power', name: '大型風力機', w: 2, d: 2, cost: 12000, upkeep: 110, unlock: 3, power: 260, noise: 3, wx: 'wind', open: 1, desc: '比小的高一倍，一座抵三座。風大的日子特別有力。不必接路。', free: true },
  { key: 'geo', cat: 'power', name: '地熱電廠', w: 3, d: 2, cost: 32000, upkeep: 420, unlock: 3, power: 700, desc: '抽地底的熱水發電，不看天氣，冒的是白白的水蒸氣，不是煙。' },
  { key: 'solar', cat: 'power', name: '太陽能場', w: 4, d: 3, cost: 26000, upkeep: 260, unlock: 4, power: 500, wx: 'solar', open: 1, desc: '零污染，佔地大。' },
  { key: 'gas', cat: 'power', name: '燃氣電廠', w: 4, d: 3, cost: 40000, upkeep: 780, unlock: 5, power: 2400, pollute: 3, desc: '大城市的主力電源。' },
  { key: 'pump', cat: 'water', name: '抽水站', w: 1, d: 1, cost: 3000, upkeep: 80, unlock: 0, water: 600, shore: true, desc: '從河海抽水，水量大。要緊鄰水邊，放在排污站的上游。' },
  { key: 'tower', cat: 'water', name: '配水塔', w: 1, d: 1, cost: 1800, upkeep: 50, unlock: 0, water: 120, desc: '哪裡都能蓋，水量少。' },
  { key: 'outlet', cat: 'water', name: '排污站', w: 1, d: 1, cost: 2500, upkeep: 60, unlock: 0, sewage: 600, shore: true, pollute: 4, spill: 1, desc: '把污水直接排進河海。便宜，但下游的水會變髒。要緊鄰水邊。' },
  { key: 'bigtower', cat: 'water', name: '高架水塔', w: 2, d: 2, cost: 6500, upkeep: 170, unlock: 2, water: 480, open: 1, desc: '哪裡都能蓋，一座抵四座配水塔。圓球漆得很漂亮，遠遠就看得到。' },
  { key: 'wwtp', cat: 'water', name: '污水處理廠', w: 3, d: 2, cost: 9500, upkeep: 190, unlock: 2, sewage: 1100, shore: true, pollute: 1, spill: .3, desc: '沉澱過再放流，下游乾淨得多。要緊鄰水邊。' },
  { key: 'bigpump', cat: 'water', name: '大型抽水站', w: 2, d: 2, cost: 15000, upkeep: 340, unlock: 3, water: 3600, shore: true, desc: '四部大泵浦，抵得過六座抽水站。要緊鄰水邊。' },
  { key: 'treat', cat: 'water', name: '水資源中心', w: 3, d: 3, cost: 18000, upkeep: 320, unlock: 4, sewage: 2000, desc: '污水處理到乾淨為止，不必靠水邊，也不污染河川。' },
  { key: 'desal', cat: 'water', name: '海水淡化廠', w: 4, d: 3, cost: 36000, upkeep: 760, unlock: 5, water: 5400, shore: true, clean: 1, desc: '把海水或髒掉的河水濾成乾淨的水，不怕上游有污水。要緊鄰水邊。' },
  { key: 'landfill', cat: 'garbage', name: '掩埋場', w: 4, d: 4, cost: 6000, upkeep: 160, unlock: 1, garbage: 400, pollute: 6, desc: '垃圾車的家。臭味會影響地價。' },
  { key: 'recyc', cat: 'garbage', name: '資源回收廠', w: 3, d: 2, cost: 14000, upkeep: 260, unlock: 2, garbage: 700, pollute: 1, desc: '瓶罐和紙張分好類，壓成方塊再賣掉。幾乎不臭。' },
  { key: 'incin', cat: 'garbage', name: '焚化廠', w: 3, d: 3, cost: 28000, upkeep: 480, unlock: 4, garbage: 1800, power: 150, pollute: 2, desc: '燒垃圾還能發電，煙囪是地標。' },
  { key: 'clinic', cat: 'health', name: '診所', w: 2, d: 2, cost: 6000, upkeep: 180, unlock: 1, cap: 1200, range: 26, desc: '顧好附近居民的健康。' },
  { key: 'care', cat: 'health', name: '長照中心', w: 2, d: 2, cost: 9000, upkeep: 240, unlock: 3, cap: 1600, range: 30, desc: '陪長輩散步、復健、聊天，附近的人也少生病。' },
  { key: 'hospital', cat: 'health', name: '醫院', w: 4, d: 3, cost: 34000, upkeep: 900, unlock: 4, cap: 8000, range: 60, desc: '有救護車與直升機坪。' },
  { key: 'medctr', cat: 'health', name: '醫學中心', w: 5, d: 4, cost: 90000, upkeep: 2200, unlock: 6, cap: 24000, range: 100, desc: '兩棟大樓、急診和直升機坪，一座顧半個大城市。' },
  { key: 'firebox', cat: 'fire', name: '消防小站', w: 1, d: 1, cost: 2400, upkeep: 75, unlock: 1, range: 14, desc: '一格就放得下，顧一個街區。' },
  { key: 'fire', cat: 'fire', name: '消防分隊', w: 2, d: 2, cost: 6500, upkeep: 180, unlock: 2, range: 28, desc: '降低火災機率，出車滅火。' },
  { key: 'firehq', cat: 'fire', name: '消防局', w: 3, d: 3, cost: 24000, upkeep: 520, unlock: 5, range: 60, desc: '涵蓋整個大區，雲梯車也停在這裡。' },
  { key: 'koban', cat: 'police', name: '警察小站', w: 1, d: 1, cost: 2200, upkeep: 70, unlock: 2, range: 14, desc: '一格就放得下，巷口有人顧。' },
  { key: 'police', cat: 'police', name: '派出所', w: 2, d: 2, cost: 6000, upkeep: 170, unlock: 2, range: 28, desc: '壓低犯罪，巡邏車會繞行。' },
  { key: 'policehq', cat: 'police', name: '警察局', w: 3, d: 3, cost: 26000, upkeep: 560, unlock: 5, range: 60, desc: '涵蓋整個大區，門口整夜有人值班。' },
  { key: 'kinder', cat: 'edu', name: '幼兒園', w: 2, d: 2, cost: 5000, upkeep: 150, unlock: 1, cap: 260, range: 18, as: 'elem', desc: '小巧的第一間學校，跟國小一起算名額。' },
  { key: 'elem', cat: 'edu', name: '國小', w: 3, d: 3, cost: 9000, upkeep: 260, unlock: 1, cap: 600, range: 28, desc: '有操場。教育第一步。' },
  { key: 'junior', cat: 'edu', name: '國中', w: 3, d: 3, cost: 16000, upkeep: 430, unlock: 2, cap: 1100, range: 40, as: 'elem', desc: '有風雨球場和腳踏車棚，跟國小一起算名額，收的學生多一倍。' },
  { key: 'high', cat: 'edu', name: '高中', w: 4, d: 3, cost: 19000, upkeep: 480, unlock: 3, cap: 900, range: 44, desc: '辦公與高級住宅需要。' },
  { key: 'tech', cat: 'edu', name: '技術學院', w: 4, d: 3, cost: 42000, upkeep: 980, unlock: 4, cap: 2200, range: 64, as: 'high', desc: '實習工廠和演講廳，跟高中一起算名額。機車停得滿滿的。' },
  { key: 'univ', cat: 'edu', name: '大學', w: 5, d: 4, cost: 60000, upkeep: 1400, unlock: 5, cap: 3000, range: 80, desc: '整座城市的人才來源。' },
  { key: 'pocket', cat: 'park', name: '口袋公園', w: 1, d: 1, cost: 600, upkeep: 12, unlock: 0, park: 1, range: 6, sub: '公園', open: 1, desc: '一棵大樹和幾張長椅。' },
  { key: 'park', cat: 'park', name: '鄰里公園', w: 2, d: 2, cost: 2400, upkeep: 40, unlock: 1, park: 2, range: 10, sub: '公園', open: 1, desc: '涼亭、溜滑梯、步道。' },
  { key: 'play', cat: 'park', name: '兒童遊戲場', w: 1, d: 1, cost: 1100, upkeep: 18, unlock: 1, park: 1.5, range: 8, sub: '公園', open: 1, jobs: 0, desc: '大象溜滑梯、火箭、攀爬網，三種樣子。' },
  { key: 'garden', cat: 'park', name: '市民農園', w: 2, d: 2, cost: 2600, upkeep: 30, unlock: 1, park: 2, range: 10, sub: '公園', open: 1, jobs: 2, desc: '一人一格菜園，長輩最愛。維護很便宜。' },
  { key: 'dog', cat: 'park', name: '寵物公園', w: 2, d: 2, cost: 3600, upkeep: 45, unlock: 2, park: 2.3, range: 12, sub: '公園', open: 1, jobs: 2, desc: '草地、跳圈和隧道，給狗狗跑個夠。' },
  { key: 'botan', cat: 'park', name: '植物園', w: 4, d: 4, cost: 26000, upkeep: 340, unlock: 4, park: 5, range: 26, sub: '公園', open: 1, jobs: 18, desc: '玻璃溫室、荷花池和樹籬迷宮。' },
  { key: 'court', cat: 'park', name: '籃球場', w: 1, d: 1, cost: 1400, upkeep: 20, unlock: 1, park: 1.5, range: 8, sub: '運動', open: 1, jobs: 0, desc: '一座全場，後面有彩繪牆，晚上開燈。' },
  { key: 'skate', cat: 'park', name: '滑板公園', w: 2, d: 2, cost: 5200, upkeep: 70, unlock: 2, park: 2.5, range: 13, sub: '運動', open: 1, jobs: 3, desc: '碗池、弧面坡道和塗鴉牆。' },
  { key: 'pool', cat: 'park', name: '游泳池', w: 3, d: 2, cost: 12000, upkeep: 200, unlock: 3, park: 3.5, range: 18, sub: '運動', desc: '露天的有滑水道，室內的有波浪屋頂。' },
  { key: 'sport', cat: 'park', name: '運動公園', w: 4, d: 4, cost: 14000, upkeep: 220, unlock: 3, park: 4, range: 20, sub: '運動', open: 1, desc: '跑道、球場、大草坪。' },
  { key: 'tudi', cat: 'park', name: '土地公廟', w: 1, d: 1, cost: 1600, upkeep: 20, unlock: 0, park: 1, range: 7, sub: '信仰', jobs: 0, desc: '榕樹下的小廟，街坊聊天的地方。' },
  { key: 'temple', cat: 'park', name: '廟宇', w: 2, d: 3, cost: 9000, upkeep: 90, unlock: 2, park: 3, range: 14, noise: 1, sub: '信仰', desc: '地方信仰中心，地價與人氣都上升。' },
  { key: 'church', cat: 'park', name: '教堂', w: 2, d: 2, cost: 8000, upkeep: 80, unlock: 2, park: 2.6, range: 14, sub: '信仰', off: 0, jobs: 6, desc: '白色尖塔、紅磚或金色曲面，傍晚亮起花窗。' },
  { key: 'market', cat: 'park', name: '夜市', w: 2, d: 3, cost: 8000, upkeep: 120, unlock: 3, park: 2, shop: 60, range: 16, noise: 3, sub: '熱鬧', desc: '晚上才熱鬧。帶動商業，也帶來噪音。' },
  { key: 'fount', cat: 'park', name: '水舞廣場', w: 2, d: 2, cost: 9000, upkeep: 130, unlock: 4, park: 3, shop: 20, range: 14, sub: '熱鬧', open: 1, jobs: 4, desc: '一圈圈水柱跳舞，晚上打上彩色燈光。' },
  { key: 'pier', cat: 'park', name: '觀景碼頭', w: 3, d: 2, cost: 18000, upkeep: 240, unlock: 3, park: 3.5, shop: 60, range: 20, sub: '熱鬧', open: 1, shore: true, jobs: 12, desc: '木棧道一路伸到水上，看夕陽、看船。要緊鄰水邊。' },
  { key: 'beach', cat: 'park', name: '海水浴場', w: 4, d: 2, cost: 16000, upkeep: 200, unlock: 4, park: 4, shop: 50, range: 24, sub: '熱鬧', open: 1, shore: true, swim: 1, jobs: 14, desc: '沙灘、陽傘、救生員。要緊鄰水邊，水太髒就沒人想下去。' },
  { key: 'zoo', cat: 'park', name: '動物園', w: 5, d: 4, cost: 64000, upkeep: 900, unlock: 5, park: 6, shop: 160, range: 36, sub: '熱鬧', open: 1, jobs: 60, unique: true, desc: '長頸鹿、貓熊、台灣黑熊和企鵝，還有繞園區的小火車。' },
  { key: 'amuse', cat: 'park', name: '遊樂園', w: 5, d: 4, cost: 98000, upkeep: 1300, unlock: 5, park: 5, shop: 320, range: 34, noise: 3, sub: '熱鬧', open: 1, jobs: 90, unique: true, desc: '雲霄飛車、摩天輪、旋轉木馬，晚上整片亮起來。' },
  // 山上：mt 1＝山的一份子（走步道、搭纜車才到得了，js/sim-hills.js）；hill 1＝可以蓋在山坡上
  { key: 'trail', cat: 'park', name: '登山口', w: 1, d: 1, cost: 3200, upkeep: 45, unlock: 1, park: 2.6, range: 16, sub: '山上', off: 1, open: 1, mt: 1, jobs: 1, desc: '放在山腳，木棧步道自己沿著山坡鋪到山頂，中途有涼亭，山頂有平台。' },
  { key: 'gondola', cat: 'park', name: '纜車站', w: 2, d: 2, cost: 18000, upkeep: 230, unlock: 3, park: 2.6, shop: 80, range: 18, sub: '山上', off: 1, open: 1, mt: 1, hill: 1, jobs: 10, desc: '兩座以上、距離剛好就自動拉起鋼索。平地、山坡都能蓋，坐在車廂裡看風景。' },
  { key: 'view', cat: 'park', name: '觀景台', w: 1, d: 1, cost: 5200, upkeep: 60, unlock: 2, park: 2.2, shop: 45, range: 14, sub: '山上', off: 1, open: 1, mt: 1, hill: 1, jobs: 1, desc: '架在山坡上的木平台。傍晚看夕陽，晚上整座城市的燈都在腳下。' },
  { key: 'camp', cat: 'park', name: '露營區', w: 2, d: 2, cost: 8000, upkeep: 95, unlock: 2, park: 2.6, shop: 90, range: 16, sub: '山上', off: 1, open: 1, mt: 1, hill: 1, jobs: 4, desc: '在山坡上整平一塊地，搭帳篷、升營火，晚上掛起一串串小燈。' },
  { key: 'tea', cat: 'park', name: '山上茶館', w: 2, d: 2, cost: 15000, upkeep: 170, unlock: 3, park: 2.8, shop: 140, range: 18, sub: '山上', off: 1, open: 1, mt: 1, hill: 1, jobs: 12, desc: '兩層木造茶館掛滿紅燈籠，看著山景喝茶。旁邊有茶園，客人更多。' },
  { key: 'spring', cat: 'park', name: '山中溫泉', w: 2, d: 2, cost: 26000, upkeep: 280, unlock: 4, park: 3, shop: 200, range: 20, sub: '山上', off: 1, open: 1, mt: 1, hill: 1, jobs: 14, desc: '三個石頭砌的露天池冒著白煙，木造湯屋在後面。冬天客人最多。' },
  { key: 'skywalk', cat: 'park', name: '天空步道', w: 2, d: 2, cost: 42000, upkeep: 360, unlock: 5, park: 3, shop: 180, range: 22, sub: '山上', off: 1, open: 1, mt: 1, hill: 1, jobs: 8, desc: '一圈玻璃步道伸出山坡外，腳下就是山谷。蓋得越高，客人越多。' },
  { key: 'swing', cat: 'park', name: '高空鞦韆', w: 2, d: 2, cost: 34000, upkeep: 300, unlock: 4, park: 2.8, shop: 170, range: 18, sub: '山上', off: 1, open: 1, mt: 1, hill: 1, jobs: 6, desc: '十幾公尺高的大鞦韆，往山谷外面盪出去。可以自己坐上去。' },
  { key: 'glide', cat: 'park', name: '飛行傘起飛場', w: 2, d: 2, cost: 58000, upkeep: 420, unlock: 5, park: 2.8, shop: 220, range: 22, sub: '山上', off: 1, open: 1, mt: 1, hill: 1, jobs: 10, desc: '從草坡上跑幾步就飛起來，繞一大圈再降落回來。可以跟著飛。' },
  { key: 'hotair', cat: 'park', name: '熱氣球營地', w: 2, d: 2, cost: 76000, upkeep: 520, unlock: 6, park: 3, shop: 260, range: 26, sub: '山上', off: 1, open: 1, mt: 1, hill: 1, jobs: 12, desc: '彩色大氣球升到八十公尺高，整座城市都在腳下。可以搭上去。' },
  { key: 'starhut', cat: 'park', name: '山頂天文台', w: 2, d: 2, cost: 92000, upkeep: 560, unlock: 6, park: 3, shop: 160, edu: .06, range: 28, sub: '山上', off: 1, open: 1, mt: 1, hill: 1, jobs: 16, desc: '白色圓頂和大望遠鏡，晚上打開來看星星。附近的學生也跟著受惠。' },
  { key: 'pagoda', cat: 'park', name: '雲峰塔', w: 2, d: 2, cost: 120000, upkeep: 640, unlock: 6, park: 3.4, shop: 240, range: 30, sub: '山上', off: 1, open: 1, mt: 1, hill: 1, jobs: 10, desc: '七層木塔立在山上，全城都看得到。爬到頂樓，繞著走一圈看風景。' },
  { key: 'ubike', cat: 'transit', name: '公共自行車站', w: 1, d: 1, cost: 800, upkeep: 18, unlock: 2, bike: .2, range: 7, off: 1, open: 1, desc: '兩站之間騎車來回，短程就不開車。' },
  { key: 'bus', cat: 'transit', name: '公車站', w: 1, d: 1, cost: 1500, upkeep: 60, unlock: 3, transit: .22, range: 9, desc: '至少兩站才會通車，讓附近的人少開車。' },
  { key: 'depot', cat: 'transit', name: '客運轉運站', w: 3, d: 2, cost: 12000, upkeep: 260, unlock: 4, transit: .34, range: 16, as: 'bus', hub: 1, jobs: 24, desc: '五個月台，一座就能通車，跟公車站串在一起。' },
  { key: 'ferry', cat: 'transit', name: '渡輪碼頭', w: 2, d: 2, cost: 9000, upkeep: 160, unlock: 4, transit: .34, range: 11, off: 1, open: 1, shore: true, boat: 1, jobs: 8, desc: '兩座以上、水路相通就自動開船，載人過河過海灣。背面朝水，水面要夠寬。' },
  { key: 'metro', cat: 'transit', name: '捷運站', w: 2, d: 2, cost: 32000, upkeep: 650, unlock: 5, transit: .5, range: 14, desc: '至少兩站，地下自動連線。' },
  { key: 'train', cat: 'transit', name: '火車站', w: 5, d: 3, cost: 70000, upkeep: 1300, unlock: 6, transit: .6, range: 22, shop: 200, as: 'metro', hub: 1, jobs: 120, unique: true, desc: '紅磚鐘塔的大車站，一座就能通車，也把遊客載進城裡。' },
  { key: 'fhouse', cat: 'farm', sub: '種田', name: '三合院農家', w: 2, d: 2, cost: 4000, upkeep: 60, unlock: 0, tend: 48, off: 1, jobs: 6, desc: '住著一家種田人，照顧 9 格內的田，一間顧 48 格。沒有農家就沒有收成。' },
  { key: 'fmarket', cat: 'farm', sub: '賣菜、捕魚、玩', name: '農夫市集', w: 2, d: 2, cost: 7000, upkeep: 110, unlock: 1, park: 2.2, shop: 50, range: 14, fresh: 1, off: 1, open: 1, jobs: 8, desc: '早上現採的菜直接賣給鄰居。城裡吃得到在地的菜，大家更開心、店家生意也好。' },
  { key: 'fcoop', cat: 'farm', sub: '賣菜、捕魚、玩', name: '農會', w: 3, d: 3, cost: 16000, upkeep: 260, unlock: 2, sell: 1, jobs: 30, desc: '碾米、冷藏、辦展售。32 格內的田，收成多賣兩成五。' },
  { key: 'fport', cat: 'farm', sub: '賣菜、捕魚、玩', name: '漁港', w: 4, d: 3, cost: 30000, upkeep: 340, unlock: 3, haul: 1100, shop: 60, noise: 1, shore: true, jobs: 40, desc: '漁船清晨出海、傍晚回港，魚市場現撈現賣。水要乾淨才抓得到魚，離排污站遠一點。' },
  { key: 'fstay', cat: 'farm', sub: '賣菜、捕魚、玩', name: '休閒農場', w: 4, d: 3, cost: 26000, upkeep: 300, unlock: 4, park: 4, shop: 150, range: 22, open: 1, off: 0, jobs: 16, desc: '小木屋、乳牛、草地和向日葵，假日很多人帶小孩來玩。' },
  { key: 'gate', cat: 'land', name: '古城門', w: 2, d: 2, cost: 12000, upkeep: 60, unlock: 2, park: 3, shop: 30, range: 16, unique: true, off: 1, open: 1, jobs: 4, sub: '文化', desc: '地標。石頭城座上的燕尾脊城樓，兩百年前進城都要從這裡過。' },
  { key: 'library', cat: 'land', name: '圖書館', w: 3, d: 2, cost: 22000, upkeep: 300, unlock: 4, park: 3, edu: .1, range: 24, unique: true, sub: '文化', desc: '地標。教育與地價加分。' },
  { key: 'astro', cat: 'land', name: '天文館', w: 3, d: 3, cost: 46000, upkeep: 520, unlock: 5, park: 4, edu: .12, range: 30, unique: true, sub: '文化', desc: '地標。大星球裡面是星空劇場，旁邊的圓頂晚上開放看星星。' },
  { key: 'museum', cat: 'land', name: '美術館', w: 4, d: 3, cost: 70000, upkeep: 700, unlock: 6, park: 6, shop: 200, range: 34, unique: true, sub: '文化', desc: '地標。吸引遊客消費。' },
  { key: 'opera', cat: 'land', name: '歌劇院', w: 4, d: 3, cost: 120000, upkeep: 1200, unlock: 6, park: 6, shop: 260, edu: .08, range: 38, unique: true, sub: '文化', desc: '地標。正面是一整幅拉開的紅色大布幕，晚上最好看。' },
  { key: 'palace', cat: 'land', name: '博物院', w: 5, d: 4, cost: 160000, upkeep: 1500, unlock: 7, park: 8, shop: 600, edu: .1, range: 50, unique: true, sub: '文化', desc: '地標。三層白石台基上的大殿，過了牌坊慢慢走進去。' },
  { key: 'light', cat: 'land', name: '燈塔', w: 2, d: 2, cost: 9000, upkeep: 50, unlock: 2, park: 3, shop: 20, range: 18, unique: true, off: 1, open: 1, jobs: 3, shore: true, sub: '好玩', desc: '地標。背面要靠水。天黑以後，光束會一直掃過水面。' },
  { key: 'wheel', cat: 'land', name: '大摩天輪', w: 3, d: 3, cost: 76000, upkeep: 620, unlock: 5, park: 6, shop: 260, range: 40, unique: true, sub: '好玩', desc: '地標。五十多公尺高，立在商場的屋頂上，晚上會發光。' },
  { key: 'aqua', cat: 'land', name: '水族館', w: 4, d: 3, cost: 88000, upkeep: 1000, unlock: 5, park: 5, shop: 320, range: 34, unique: true, sub: '好玩', desc: '地標。房子就是一隻藍鯨，前面的池子裡有海豚表演。' },
  { key: 'stadium', cat: 'land', name: '棒球場', w: 5, d: 5, cost: 90000, upkeep: 1100, unlock: 5, park: 5, shop: 380, range: 36, unique: true, sub: '好玩', desc: '地標。外牆縫著紅色縫線，像一顆大棒球；晚上六座燈塔全開。' },
  { key: 'dome', cat: 'land', name: '巨蛋', w: 5, d: 5, cost: 140000, upkeep: 1600, unlock: 6, park: 6, shop: 500, range: 40, unique: true, sub: '好玩', desc: '地標。比賽日全城塞車。' },
  { key: 'cityhall', cat: 'land', name: '市政府', w: 4, d: 3, cost: 48000, upkeep: 700, unlock: 4, park: 4, range: 30, unique: true, jobs: 300, sub: '城市', desc: '地標。走上階梯穿過大圓洞，左邊的木頭圓樓是議會。' },
  { key: 'expo', cat: 'land', name: '展覽館', w: 5, d: 3, cost: 84000, upkeep: 900, unlock: 5, shop: 480, jobs: 600, park: 3, range: 30, unique: true, sub: '城市', desc: '地標。三道波浪屋頂，辦展覽、開大會都在這裡。門口有一隻大黑熊。' },
  { key: 'cloud', cat: 'land', name: '雲頂塔', w: 4, d: 4, cost: 260000, upkeep: 2400, unlock: 7, park: 9, shop: 900, jobs: 1200, range: 60, unique: true, sub: '城市', desc: '全市最高樓，國際都會的象徵。' },
  // 世界地標：各國大家都認得的建築，模型在 models-world.js
  { key: 'wmill', cat: 'land', name: '荷蘭風車', w: 5, d: 4, cost: 96000, upkeep: 760, unlock: 5, park: 7, shop: 280, range: 36, unique: true, sub: '世界', world: 1, desc: '地標。三座大風車慢慢轉，前面是一條一條的鬱金香田。' },
  { key: 'pisa', cat: 'land', name: '比薩斜塔', w: 5, d: 3, cost: 110000, upkeep: 820, unlock: 5, park: 6, shop: 340, range: 34, unique: true, sub: '世界', world: 1, desc: '地標。義大利的鐘樓，蓋到一半就歪了，歪了八百年還沒倒。' },
  { key: 'bigben', cat: 'land', name: '大笨鐘', w: 5, d: 3, cost: 150000, upkeep: 1100, unlock: 6, park: 7, shop: 400, range: 38, unique: true, sub: '世界', world: 1, desc: '地標。英國國會旁的鐘塔，四面大鐘晚上會亮。' },
  { key: 'liberty', cat: 'land', name: '自由女神像', w: 4, d: 4, cost: 170000, upkeep: 1200, unlock: 6, park: 8, shop: 440, range: 42, unique: true, sub: '世界', world: 1, desc: '地標。美國紐約港的銅像，右手火把、左手書板，頭冠有七道光芒。' },
  { key: 'colos', cat: 'land', name: '羅馬競技場', w: 6, d: 5, cost: 190000, upkeep: 1300, unlock: 6, park: 8, shop: 500, range: 42, unique: true, sub: '世界', world: 1, desc: '地標。兩千年前的大看台，塌了一半，正好看得到裡面的迷宮。' },
  { key: 'himeji', cat: 'land', name: '姬路城', w: 5, d: 5, cost: 210000, upkeep: 1400, unlock: 6, park: 9, shop: 460, range: 44, unique: true, sub: '世界', world: 1, desc: '地標。日本的白鷺城，五層白牆黑瓦立在石垣上，旁邊種滿櫻花。' },
  { key: 'eiffel', cat: 'land', name: '艾菲爾鐵塔', w: 5, d: 5, cost: 250000, upkeep: 1700, unlock: 7, park: 9, shop: 700, range: 52, unique: true, sub: '世界', world: 1, desc: '地標。法國巴黎的鐵塔，晚上整座閃閃發亮，全城都看得到。' },
  { key: 'sydney', cat: 'land', name: '雪梨歌劇院', w: 6, d: 5, cost: 270000, upkeep: 1800, unlock: 7, park: 9, shop: 640, range: 48, unique: true, sub: '世界', world: 1, desc: '地標。澳洲港邊的白色貝殼屋頂，一片疊著一片。' },
  { key: 'taj', cat: 'land', name: '泰姬瑪哈陵', w: 6, d: 6, cost: 290000, upkeep: 1700, unlock: 7, park: 10, shop: 620, range: 50, unique: true, sub: '世界', world: 1, desc: '地標。印度的白色大理石陵墓，倒影映在長長的水池裡。' },
  { key: 'pyramid', cat: 'land', name: '金字塔', w: 8, d: 6, cost: 320000, upkeep: 1600, unlock: 7, park: 9, shop: 760, range: 52, unique: true, sub: '世界', world: 1, desc: '地標。埃及的三座大金字塔，前面趴著獅身人面像，還有駱駝隊。' },
  // 大型建設（十大建設的後五項）：grand 列進市長室的「大建設」；days 工期（進度存檔時是兩百等份，用能整除的天數）；fill 最多幾成的地可以填海；quay 背後要有一整排水面給船靠；fx、mood 完工後全市的影響；good 給人看的說法
  { key: 'sci', cat: 'land', sub: '大建設', name: '科學園區', w: 8, d: 6, cost: 460000, upkeep: 2800, unlock: 6, jobs: 900, park: 2, range: 26, unique: true, grand: 1, days: 100, fx: { ind: .2, dind: .08 }, mood: .008, good: '多九百個好工作，工業稅多兩成', desc: '晶圓廠、研發大樓和一座大湖，工程師騎單車上班。' },
  { key: 'port', cat: 'land', sub: '大建設', name: '貨櫃港', w: 12, d: 5, cost: 620000, upkeep: 3400, unlock: 6, jobs: 700, noise: 3, pollute: 1, range: 22, unique: true, shore: true, quay: 1, fill: .45, grand: 1, days: 100, fx: { ind: .25, shop: .05 }, mood: .006, good: '工業稅多兩成半，店家收入多半成', desc: '三部大吊車忙著上下貨，貨櫃輪開進開出。背面要有一整排水面。' },
  { key: 'hsr', cat: 'land', sub: '大建設', name: '高鐵站', w: 14, d: 4, cost: 820000, upkeep: 3800, unlock: 7, jobs: 500, shop: 260, range: 26, noise: 2, unique: true, grand: 1, days: 100, fx: { tour: .6, shop: .06 }, mood: .01, good: '觀光收入多六成，店家收入也變多', desc: '流線屋頂下兩座月台，列車從山洞裡衝出來，停一下又出發。' },
  { key: 'airport', cat: 'land', sub: '大建設', name: '國際機場', w: 14, d: 7, cost: 1150000, upkeep: 5200, unlock: 7, jobs: 1100, shop: 300, noise: 7, pollute: 1, range: 24, unique: true, fill: .4, grand: 1, days: 200, fx: { tour: 1.2 }, mood: .012, good: '觀光收入多一倍多，全城看得到飛機起降', desc: '航廈、塔台和一條跑道，三家航空公司的飛機輪流起降。旁邊會吵。' },
  { key: 'airfld', cat: 'land', sub: '大建設', name: '地方機場', w: 10, d: 6, cost: 420000, upkeep: 2600, unlock: 5, jobs: 260, shop: 120, noise: 4, range: 20, unique: true, fill: .4, grand: 1, days: 100, fx: { tour: .35 }, mood: .006, good: '觀光收入多三成半，螺旋槳小飛機開始飛', desc: '一條短跑道、紅屋頂的小航廈，三架螺旋槳飛機飛離島和鄰近城市。比國際機場便宜很多。' },
  { key: 'seapln', cat: 'land', sub: '大建設', name: '水上機場', w: 9, d: 4, cost: 390000, upkeep: 2200, unlock: 5, jobs: 160, park: 5, shop: 220, noise: 2, range: 30, unique: true, shore: true, quay: 6, fill: .45, grand: 1, days: 100, fx: { tour: .4 }, mood: .012, good: '觀光收入多四成，水上飛機在海面起降', desc: '木棧橋邊停著三架水上飛機，直接在水面上滑行、起飛、降落。背面要有一整排水面。' },
  { key: 'cargoap', cat: 'land', sub: '大建設', name: '貨運機場', w: 14, d: 7, cost: 980000, upkeep: 4600, unlock: 7, jobs: 900, noise: 7, pollute: 1, range: 24, unique: true, fill: .4, grand: 1, days: 200, fx: { ind: .3, shop: .08 }, mood: .006, good: '工業稅多三成，店家收入也變多', desc: '三棟大倉庫、輸送帶和貨櫃，四具引擎的大貨機日夜起降。旁邊會吵。' },
  { key: 'airbase', cat: 'land', sub: '大建設', name: '空軍基地', w: 14, d: 6, cost: 1100000, upkeep: 4800, unlock: 7, jobs: 700, noise: 8, range: 24, unique: true, fill: .4, grand: 1, days: 200, fx: { crime: -.1, fire: -.05, tour: .2 }, mood: .012, good: '犯罪少一成，白天看得到特技小組拉彩色煙', desc: '遮棚、機堡和雷達，戰鬥機輪流升空。白天會有三架特技機排成隊形飛過跑道。旁邊很吵。' },
  { key: 'vertipt', cat: 'land', sub: '大建設', name: '空中計程車站', w: 6, d: 5, cost: 860000, upkeep: 3600, unlock: 7, jobs: 220, shop: 260, noise: 1, range: 30, unique: true, fill: .3, grand: 1, days: 150, fx: { shop: .1, tour: .2 }, mood: .014, good: '店家收入多一成，空中計程車在大樓間飛', desc: '像花一樣的三片平台，電動小飛機直直升起、繞城市一圈再回來。不吵，也不用跑道。' },
  { key: 'space', cat: 'land', sub: '大建設', name: '太空中心', w: 9, d: 7, cost: 1500000, upkeep: 6000, unlock: 8, jobs: 600, shop: 260, noise: 5, range: 24, unique: true, fill: .4, grand: 1, days: 200, fx: { tour: .8 }, mood: .03, good: '全市的人都更開心，觀光收入多八成', desc: '火箭從組裝大樓推出來，倒數，點火，升空！' },
  // 再十五項（十大建設之後的大建設，規則一樣；從便宜排到貴）
  { key: 'cpark', cat: 'land', sub: '大建設', name: '中央公園', w: 10, d: 8, cost: 300000, upkeep: 1800, unlock: 5, park: 10, range: 60, fill: .4, unique: true, grand: 1, days: 100, fx: { air: .006 }, mood: .02, good: '全城空氣變乾淨，旁邊的住家最開心', desc: '一座大湖、玻璃溫室和音樂亭，走一圈要半小時。' },
  { key: 'safehq', cat: 'land', sub: '大建設', name: '防災指揮中心', w: 6, d: 5, cost: 340000, upkeep: 2600, unlock: 5, jobs: 400, range: 20, unique: true, grand: 1, days: 100, fx: { fire: -.15, crime: -.12 }, mood: .01, good: '火災少一成五，犯罪少一成多', desc: '雷達、直升機和待命的車隊，颱風天全城看這裡。' },
  { key: 'waterpk', cat: 'land', sub: '大建設', name: '水上樂園', w: 8, d: 6, cost: 380000, upkeep: 3000, unlock: 5, jobs: 350, park: 7, shop: 420, noise: 3, range: 40, fill: .4, unique: true, grand: 1, days: 100, fx: { tour: .3 }, mood: .012, good: '觀光收入多三成，附近的人假日有地方去', desc: '三條滑水道、造浪池和一個大喇叭，夏天最熱鬧。' },
  { key: 'buddha', cat: 'land', sub: '大建設', name: '山海大佛', w: 6, d: 6, cost: 420000, upkeep: 1400, unlock: 5, jobs: 80, park: 6, range: 44, fill: .4, unique: true, grand: 1, days: 100, fx: { tour: .35 }, mood: .014, good: '觀光收入多三成五，大家心情平靜', desc: '五十公尺高的青銅大佛，坐在蓮花上看著整座城市。' },
  { key: 'balfest', cat: 'land', sub: '大建設', name: '熱氣球嘉年華', w: 10, d: 9, cost: 450000, upkeep: 2400, unlock: 5, jobs: 260, park: 7, shop: 520, range: 48, fill: .3, unique: true, grand: 1, days: 100, fx: { tour: .4 }, mood: .016, good: '觀光收入多四成，可以搭熱氣球升空', desc: '十五顆大氣球輪流升上天，有彩虹、貓和熊。晚上全部留在草地上一起發亮。' },
  { key: 'livehall', cat: 'land', sub: '大建設', name: '流行音樂中心', w: 7, d: 5, cost: 480000, upkeep: 3200, unlock: 6, jobs: 450, park: 5, shop: 420, noise: 3, range: 40, fill: .4, unique: true, grand: 1, days: 100, fx: { tour: .3, shop: .03 }, mood: .014, good: '觀光收入多三成，店家收入也變多', desc: '像一顆切面的黑寶石，晚上整棟亮起來，草地上天天有演唱會。' },
  { key: 'warmus', cat: 'land', sub: '大建設', name: '戰爭博物館', w: 9, d: 7, cost: 510000, upkeep: 2600, unlock: 6, jobs: 240, park: 4, shop: 260, range: 40, fill: .3, unique: true, grand: 1, days: 100, fx: { tour: .3, crime: -.04 }, mood: .012, good: '觀光收入多三成，大家更珍惜平安的日子', desc: '被劈開的石頭屋、長明火和名字牆，草地上有退役的戰車、飛機和潛水艇。' },
  { key: 'unicity', cat: 'land', sub: '大建設', name: '大學城', w: 10, d: 7, cost: 540000, upkeep: 4200, unlock: 6, jobs: 1200, park: 5, range: 46, fill: .3, unique: true, grand: 1, days: 100, fx: { up: .1, ind: .06 }, mood: .012, good: '房子升級快一成，工業稅多一點', desc: '圓頂圖書館、鐘塔和椰林大道，學生騎車趕上課。' },
  { key: 'megamall', cat: 'land', sub: '大建設', name: '超級購物城', w: 8, d: 6, cost: 580000, upkeep: 3600, unlock: 6, jobs: 1400, park: 4, shop: 1400, range: 44, unique: true, grand: 1, days: 100, fx: { shop: .1 }, mood: .01, good: '店家收入多一成', desc: '彩虹大門、玻璃長廊，屋頂上還有一座小摩天輪。' },
  { key: 'dam', cat: 'land', sub: '大建設', name: '水庫大壩', w: 10, d: 7, cost: 640000, upkeep: 2400, unlock: 6, jobs: 120, power: 1600, water: 9000, park: 4, range: 30, unique: true, grand: 1, days: 100, fx: { wat: -.1 }, mood: .008, good: '自己發電、供水，全城用水少一成', desc: '弧形大壩擋住一座湖，五道洩洪門沖出白水。' },
  { key: 'cinepark', cat: 'land', sub: '大建設', name: '電影城', w: 8, d: 6, cost: 700000, upkeep: 4000, unlock: 6, jobs: 700, park: 6, shop: 700, noise: 2, range: 44, fill: .3, unique: true, grand: 1, days: 100, fx: { tour: .45 }, mood: .014, good: '觀光收入多四成五', desc: '四座攝影棚、西部小鎮和一艘墜毀的飛碟，隨時在拍片。' },
  { key: 'cruise', cat: 'land', sub: '大建設', name: '郵輪碼頭', w: 12, d: 4, cost: 760000, upkeep: 3800, unlock: 6, jobs: 400, park: 4, shop: 600, range: 30, shore: true, quay: 1, fill: .45, unique: true, grand: 1, days: 100, fx: { tour: .7 }, mood: .008, good: '觀光收入多七成', desc: '海浪屋頂的航站，十幾萬噸的郵輪停在後面。背面要有一整排水面。' },
  { key: 'shipyrd', cat: 'land', sub: '大建設', name: '造船廠', w: 10, d: 5, cost: 820000, upkeep: 3600, unlock: 6, jobs: 1500, noise: 4, pollute: 1, range: 20, shore: true, quay: 1, fill: .45, unique: true, grand: 1, days: 100, fx: { ind: .2, dind: .06 }, mood: .004, good: '多一千五百個工作，工業稅多兩成', desc: '龍門大吊車底下，一艘大船正蓋到一半。背面要有一整排水面。' },
  { key: 'medcity', cat: 'land', sub: '大建設', name: '國際醫學城', w: 8, d: 6, cost: 900000, upkeep: 5200, unlock: 7, jobs: 1800, range: 40, park: 2, unique: true, grand: 1, days: 100, fx: { sick: -.12 }, mood: .014, good: '生病的人少一成多，多一千八百個工作', desc: '兩棟病房大樓、研究塔和屋頂停機坪，急診日夜開著。' },
  { key: 'helio', cat: 'land', sub: '大建設', name: '太陽能塔電廠', w: 10, d: 9, cost: 980000, upkeep: 2200, unlock: 7, jobs: 150, power: 5200, range: 0, unique: true, grand: 1, days: 100, fx: { air: .004 }, mood: .006, good: '很多乾淨的電，天氣不好也照發', desc: '上千面鏡子追著太陽，把一百公尺高的塔頂照到發白。' },
  { key: 'skidome', cat: 'land', sub: '大建設', name: '室內滑雪場', w: 10, d: 4, cost: 1060000, upkeep: 4600, unlock: 7, jobs: 400, park: 7, shop: 520, range: 44, fill: .3, unique: true, grand: 1, days: 100, fx: { tour: .5 }, mood: .014, good: '觀光收入多五成，夏天也能玩雪', desc: '一條翹上天的長屋子，裡面是三百公尺的雪坡。' },
  { key: 'racing', cat: 'land', sub: '大建設', name: '國際賽車場', w: 14, d: 8, cost: 1300000, upkeep: 5600, unlock: 7, jobs: 600, park: 5, shop: 700, noise: 6, range: 44, fill: .4, unique: true, grand: 1, days: 200, fx: { tour: .9, ind: .04 }, mood: .012, good: '觀光收入多九成，可以坐進車裡跑一圈', desc: '七百多公尺的賽道和大看台，八輛賽車追來追去。旁邊會吵。' },
  // 五座照世界上著名的賽道縮小的大賽車場：路線在 models-race.js，方程式賽車只在這幾座和上面的國際賽車場裡跑
  { key: 'gpmza', cat: 'land', sub: '大建設', name: '蒙札極速賽道', w: 22, d: 11, cost: 1500000, upkeep: 6200, unlock: 7, jobs: 700, park: 6, shop: 760, noise: 6, range: 48, fill: .4, unique: true, grand: 1, days: 200, fx: { tour: .5 }, mood: .012, good: '觀光收入多五成，可以坐進車裡跑一圈', desc: '照義大利蒙札的路線做：公園大樹裡的超長直線，旁邊留著老的傾斜彎道。' },
  { key: 'gpsil', cat: 'land', sub: '大建設', name: '銀石機場賽道', w: 20, d: 13, cost: 1650000, upkeep: 6600, unlock: 7, jobs: 760, park: 6, shop: 800, noise: 6, range: 48, fill: .4, unique: true, grand: 1, days: 200, fx: { tour: .55 }, mood: .012, good: '觀光收入多五成五，可以坐進車裡跑一圈', desc: '照英國銀石的路線做：老機場改的，跑道、停機棚都還在，連續快彎最刺激。' },
  { key: 'gpsuz', cat: 'land', sub: '大建設', name: '鈴鹿八字賽道', w: 22, d: 12, cost: 1800000, upkeep: 7000, unlock: 7, jobs: 800, park: 6, shop: 900, noise: 6, range: 48, fill: .4, unique: true, grand: 1, days: 200, fx: { tour: .6 }, mood: .014, good: '觀光收入多六成，可以坐進車裡跑一圈', desc: '照日本鈴鹿的路線做：全世界少見的八字形，賽道從自己上面跨過去。有摩天輪和櫻花。' },
  { key: 'gpspa', cat: 'land', sub: '大建設', name: '斯帕森林賽道', w: 20, d: 14, cost: 1950000, upkeep: 7200, unlock: 8, jobs: 760, park: 6, shop: 820, noise: 6, range: 48, fill: .4, unique: true, grand: 1, days: 200, fx: { tour: .65 }, mood: .015, good: '觀光收入多六成五，可以坐進車裡跑一圈', desc: '照比利時斯帕的路線做：衝上山坡，再鑽進一大片森林。' },
  { key: 'gpmon', cat: 'land', sub: '大建設', name: '摩納哥海港賽道', w: 20, d: 12, cost: 2200000, upkeep: 8200, unlock: 8, jobs: 1000, park: 6, shop: 1500, noise: 6, range: 48, fill: .4, unique: true, grand: 1, days: 200, fx: { tour: .75 }, mood: .016, good: '觀光收入多七成五，可以坐進車裡跑一圈', desc: '照摩納哥的路線做：公寓、賭場和遊艇中間的街道賽道，還要穿過一條隧道。' },
  // 世紀工程（grand: 2）：大建設之後的十二項，規則和上面的一樣
  { key: 'biodome', cat: 'land', sub: '世紀工程', name: '雲端植物園', w: 8, d: 7, cost: 2400000, upkeep: 7000, unlock: 7, jobs: 500, park: 6, shop: 320, range: 40, unique: true, fill: .4, grand: 2, days: 200, fx: { tour: .5, air: .006 }, mood: .015, good: '全城空氣自己變乾淨，觀光收入多五成', desc: '三座玻璃大圓頂種滿熱帶雨林，外面一排會發光的擎天樹。' },
  { key: 'supert', cat: 'land', sub: '世紀工程', name: '天際塔', w: 5, d: 5, cost: 3200000, upkeep: 8500, unlock: 8, jobs: 3000, park: 6, shop: 900, range: 60, unique: true, grand: 2, days: 200, fx: { tour: .5, shop: .1 }, mood: .015, good: '店家收入多一成，觀光收入多五成', desc: '三百多公尺，一路往上扭轉的玻璃高塔，比雲頂塔還高。' },
  { key: 'games', cat: 'land', sub: '世紀工程', name: '世界運動園區', w: 10, d: 8, cost: 4200000, upkeep: 9500, unlock: 8, jobs: 900, park: 7, shop: 600, noise: 3, range: 50, unique: true, fill: .4, grand: 2, days: 200, fx: { tour: .7, sick: -.1 }, mood: .03, good: '生病的人少一成，大家更開心，觀光收入多七成', desc: '八萬人的主場館、游泳館和自由車館，聖火塔日夜燒著。' },
  { key: 'fusion', cat: 'land', sub: '世紀工程', name: '核融合電廠', w: 8, d: 6, cost: 5500000, upkeep: 6000, unlock: 8, jobs: 700, power: 12000, range: 0, unique: true, fill: .4, grand: 2, days: 200, fx: { air: .008, ind: .15 }, mood: .01, good: '乾淨的電用不完，工業稅多一成五', desc: '玻璃屋頂下一圈發光的電漿，就像把一顆小太陽關在裡面。' },
  { key: 'magic', cat: 'land', sub: '世紀工程', name: '夢幻樂園', w: 10, d: 8, cost: 7500000, upkeep: 14000, unlock: 9, jobs: 2200, park: 8, shop: 1500, noise: 3, range: 60, unique: true, fill: .4, grand: 2, days: 200, fx: { tour: 1.6, shop: .08 }, mood: .035, good: '觀光收入多一倍半，店家收入也變多', desc: '護城河中間一座大城堡，旁邊有海盜灣、火山和旋轉茶杯。' },
  { key: 'skylift', cat: 'land', sub: '世紀工程', name: '太空電梯', w: 8, d: 8, cost: 12000000, upkeep: 18000, unlock: 9, jobs: 1500, shop: 600, range: 60, park: 6, unique: true, fill: .5, grand: 2, days: 200, fx: { tour: 1.5, ind: .2, shop: .08 }, mood: .05, good: '全世界都來看，觀光、工業、店家收入一起增加', desc: '一條纜線直直通到天上，電梯艙日夜上上下下。人類的下一步。' },
  { key: 'titan', cat: 'land', sub: '世紀工程', name: '巨人機器人', w: 6, d: 6, cost: 2800000, upkeep: 6500, unlock: 7, jobs: 300, park: 7, shop: 420, range: 50, fill: .4, unique: true, grand: 2, days: 200, fx: { tour: .6, fire: -.06 }, mood: .02, good: '觀光收入多六成，全城的孩子都來看', desc: '六十公尺高的機器人站在整備架中間，眼睛晚上會亮。' },
  { key: 'sphere', cat: 'land', sub: '世紀工程', name: '星球劇場', w: 7, d: 7, cost: 3700000, upkeep: 8000, unlock: 8, jobs: 700, park: 7, shop: 800, range: 56, fill: .4, unique: true, grand: 2, days: 200, fx: { tour: .8, shop: .05 }, mood: .02, good: '觀光收入多八成，店家收入多半成', desc: '整顆球都是螢幕，晚上像一顆行星落在城市裡。' },
  { key: 'collide', cat: 'land', sub: '世紀工程', name: '粒子加速器', w: 10, d: 9, cost: 4800000, upkeep: 8800, unlock: 8, jobs: 1600, range: 30, park: 2, fill: .4, unique: true, grand: 2, days: 200, fx: { ind: .25, up: .08 }, mood: .012, good: '工業稅多兩成五，房子升級更快', desc: '地上一圈透明的大圓環，光點在裡面繞圈狂奔。' },
  { key: 'dino', cat: 'land', sub: '世紀工程', name: '恐龍島', w: 10, d: 8, cost: 6400000, upkeep: 12000, unlock: 8, jobs: 1100, park: 9, shop: 1100, noise: 2, range: 60, fill: .5, unique: true, grand: 2, days: 200, fx: { tour: 1.3 }, mood: .03, good: '觀光收入多一倍多', desc: '長頸龍在湖邊吃草，暴龍關在電網裡，火山還在冒煙。' },
  { key: 'wtree', cat: 'land', sub: '世紀工程', name: '世界樹', w: 8, d: 8, cost: 9000000, upkeep: 9000, unlock: 9, jobs: 200, park: 12, range: 80, fill: .4, unique: true, grand: 2, days: 200, fx: { air: .012, sick: -.08, tour: .7 }, mood: .045, good: '空氣變得很乾淨，大家更健康也更開心', desc: '一百三十公尺高的大樹，晚上結滿發光的果實，可以沿樹幹走上去。' },
  { key: 'arcol', cat: 'land', sub: '世紀工程', name: '雲中城', w: 9, d: 9, cost: 15000000, upkeep: 22000, unlock: 9, jobs: 6000, park: 8, shop: 2000, power: 4000, water: 12000, range: 70, fill: .4, unique: true, grand: 2, days: 200, fx: { tour: 1, shop: .1, ind: .1 }, mood: .05, good: '自己發電、供水，六千個工作，什麼收入都增加', desc: '一百五十公尺高的綠色金字塔，中間一道瀑布，像把整個小鎮疊起來。' }];
// as：算進哪一種服務；off：不用水電；open：露天場地（不會失火、地面照公園畫）；hub：一座就能通車；wx：看天氣發電；sub：工具列的小分類；bike：短程少開車
for (const c of CATALOG) { c.off ??= c.cat === 'power' || c.cat === 'park' && c.park < 3; c.jobs ??= c.cat === 'transit' || c.key === 'pocket' ? 0 : 2 + c.w * c.d * 3 }
export const CAT = Object.fromEntries(CATALOG.map(c => [c.key, c]));
export const CATS = [['power', '電力'], ['water', '水與污水'], ['garbage', '垃圾'], ['health', '醫療'], ['fire', '消防'], ['police', '警政'], ['edu', '教育'], ['park', '休閒'], ['transit', '運輸'], ['farm', '農漁'], ['land', '地標']];

export const MILESTONES = [
  { pop: 0, name: '聚落', gift: 0, land: 0 }, { pop: 240, name: '村', gift: 12000, land: 1 }, { pop: 800, name: '鄉', gift: 18000, land: 2 }, { pop: 2000, name: '鎮', gift: 26000, land: 3 },
  { pop: 4500, name: '縣轄市', gift: 40000, land: 5 }, { pop: 9000, name: '市', gift: 60000, land: 7 }, { pop: 18000, name: '直轄市', gift: 100000, land: 9 }, { pop: 36000, name: '國際都會', gift: 200000, land: 12 },
  { pop: 52000, name: '世界名城', gift: 300000, land: 12 }, { pop: 80000, name: '夢想之都', gift: 500000, land: 12 }]; // land＝累計可加購的土地塊數
export const START_MONEY = 80000, DAYS_MONTH = 30, SPEEDS = { fast: [0, .7, 2, 5], mid: [0, .33, 1, 3], slow: [0, .18, .7, 2] }, SUN = { fast: .65, mid: .28, slow: .14 }; // 時間快慢：SPEEDS 每秒幾天（日曆），SUN 太陽走多快（fast 一天約五分，mid 約十二分，slow 約二十四分）
// 難度：money 開局資金；up 花費倍數；gift 升格獎金倍數；land 地價倍數；tol 市民多容忍幾 % 的稅；fire 火災倍數
export const LEVELS = {
  easy: { name: '輕鬆', desc: '開局 15 萬，中央幫忙出四分之一的花費，市民也比較好說話。', money: 150000, up: .75, gift: 1.3, land: .8, tol: 1.5, fire: .5 },
  normal: { name: '標準', desc: '開局 8 萬，花費和市民都照一般情況。', money: START_MONEY, up: 1, gift: 1, land: 1, tol: 0, fire: 1 },
  hard: { name: '困難', desc: '開局 5 萬，花費多四分之一，地價貴、火災多，市民更挑剔。', money: 50000, up: 1.25, gift: .5, land: 1.4, tol: -1, fire: 1.7 } };
export const LOANS = [{ name: '農會貸款', amount: 20000, monthly: 560, months: 40, unlock: 1 }, { name: '市政公債', amount: 60000, monthly: 1500, months: 48, unlock: 3 }, { name: '建設基金', amount: 160000, monthly: 3700, months: 54, unlock: 5 }, { name: '重大建設公債', amount: 400000, monthly: 9000, months: 56, unlock: 6 }];

// 圖層：ramp 由低到高；good 為 1 表示高值好
export const LAYERS = [
  { key: 'zone', name: '分區', cat: true }, { key: 'traffic', name: '車流', ramp: ['#2fbf71', '#f4c430', '#d7263d'], lo: '順暢', hi: '堵塞' },
  { key: 'power', name: '電力', ramp: ['#d7263d', '#ffd23f'], lo: '沒電', hi: '供電中' }, { key: 'water', name: '供水', ramp: ['#d7263d', '#1b98e0'], lo: '沒水', hi: '供水中' },
  { key: 'garbage', name: '垃圾', ramp: ['#e9ecef', '#b08a3e', '#5c3d12'], lo: '乾淨', hi: '堆積' }, { key: 'value', name: '地價', ramp: ['#eef4f8', '#7fb7d6', '#0b4f8a'], lo: '低', hi: '高' },
  { key: 'pollution', name: '污染', ramp: ['#f3f1ec', '#b79a5b', '#5a3e1b'], lo: '乾淨', hi: '嚴重' }, { key: 'noise', name: '噪音', ramp: ['#f2f0f6', '#c79be0', '#6a1b9a'], lo: '安靜', hi: '很吵' },
  { key: 'happy', name: '滿意度', ramp: ['#d7263d', '#f4c430', '#2fbf71'], lo: '不滿', hi: '滿意' }, { key: 'health', name: '醫療', ramp: ['#f6e9ec', '#e07a8b', '#b3123a'], lo: '不足', hi: '充足' },
  { key: 'fire', name: '消防', ramp: ['#f7ece6', '#f29f6b', '#d2491b'], lo: '不足', hi: '充足' }, { key: 'police', name: '警政', ramp: ['#e9eef8', '#7f9ce0', '#1f3f9b'], lo: '不足', hi: '充足' },
  { key: 'edu', name: '教育', ramp: ['#f4f0e2', '#d9b44a', '#8a6100'], lo: '低', hi: '高' }, { key: 'transit', name: '大眾運輸', ramp: ['#eaf5f3', '#6cc4b4', '#0b7a68'], lo: '沒有', hi: '方便' }];
export const LAYER = Object.fromEntries(LAYERS.map(l => [l.key, l]));

export function rng(s) { let a = (s * 4294967296) >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
// 位置 → 0～1 的固定亂數（畫面用；不會動到規則的亂數）
export const hash = (x, z, k = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(k + 1, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 };
