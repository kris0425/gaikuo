// 電腦版介面：大小跟著視窗走、按鈕標快捷鍵、滑過去有說明牌、水電儀表、建議清單、全螢幕、藏起介面、裝成電腦程式
// 只在「有滑鼠、視窗夠大」時打開（#ui 加上 .pc）；手機與平板完全不受影響
import { el, txt, cls, css, attr, num, clamp, settings, keep } from './ui-kit.js';
import { ico } from './ui-icons.js';
import { app } from './desktop.js';

// 工具列每一顆按鈕各有一個字母，直接印在按鈕上
export const KEY = { road: 'C', zone: 'Z', power: 'V', water: 'O', garbage: 'G', health: 'Y', fire: 'N', police: 'J', edu: 'K', park: 'I', transit: 'U', farm: '4', land: 'B', doze: 'X', layers: 'L', plot: 'T' };
const SAY = { road: '畫巷道、大道、快速道路和高架道路', zone: '指定哪裡蓋住宅、店面、工廠和辦公室', power: '蓋電廠，道路會自己送電', water: '抽水站、水塔和污水設施', garbage: '掩埋場、回收廠和焚化廠', health: '診所、醫院和長照中心', fire: '消防小站、分隊和消防局', police: '警察小站、派出所和警察局', edu: '從幼兒園到大學', park: '公園、球場、廟宇、夜市，還有登山步道', transit: '公車、捷運、渡輪、纜車和自行車站', farm: '水田、果園、茶園、魚塭，還有農會和漁港', land: '圖書館、美術館、巨蛋和雲頂塔', doze: '拆掉建築、道路或樹木', layers: '用顏色看供水、地價或車流', plot: '買新的土地往外擴張' };
// 建議清單：點一下就飛過去，並打開用得到的工具
const GO = { road: 'road', noroad: 'road', island: 'road', avenue: 'road', traffic: 'road', zone: 'zone', zr: 'zone', zc: 'zone', zi: 'zone', zo: 'zone', goods: 'zone', jobs: 'zone', power: 'power', water: 'water', sewage: 'water', taint: 'water', garbage: 'garbage', health: 'health', sick: 'health', elem: 'edu', high: 'edu', police: 'police', crime: 'police', park: 'park', fire: 'fire', land: 'plot', farm: 'farm', fcoop: 'farm', fport: 'farm', ferry: 'transit', hill: 'park' };
const SIZE = { s: .87, l: 1.15 };
const MAC = /Mac/.test(navigator.platform || ''); export const MOD = MAC ? '⌘' : 'Ctrl', ALT = MAC ? '⌥' : 'Alt'; // 鍵帽上印的字
export const keys = (...k) => k.map(q => el('kbd', 0, q));

export function createPC(C) {
  const { U, S, root, world, api, audio, top, tools, quick, zoom, mini, toast, press, openPane, go } = C, doc = document.documentElement, icon = (n, s = 24) => el('span', { html: ico(n, s), style: 'display:contents' });

  /* ---- 大小：以 1440×810 為 1 倍，視窗越大介面跟著放大 ---- */
  const mouse = matchMedia('(hover:hover) and (pointer:fine)'); let K = 1;
  function fit() {
    const W = innerWidth, H = innerHeight, on = mouse.matches && W >= 1000 && H >= 560; let k = 1; if (on) k = clamp((1 + Math.max(0, Math.min(W / 1440, H / 810) - 1) * .75) * (SIZE[settings.scale] || 1), .85, Math.max(1, Math.min(W / 1000, H / 560)));
    S.pc = on; cls(root, 'pc', on); const v = W / k; cls(root, 'wide', on && v >= 1340); cls(root, 'snug', on && v >= 1340 && v < 1424); if (k !== K) { K = k; doc.style.setProperty('--k', k.toFixed(4)); world.setUiScale?.(k) } uw = 0; room() } // 先換大小再量
  // 上面一排放不下時（視窗窄、城市名字長、數字大），先收起水電儀表
  let uw = 0; function room() { const on = root.classList.contains('roomy'), [a, b] = top.firstChild.children; if (on && util.offsetWidth) uw = util.offsetWidth + 6 * K; cls(root, 'roomy', S.pc && a.offsetWidth + b.offsetWidth + (on ? 0 : uw || 322 * K) + 12 * K <= top.clientWidth) }
  addEventListener('resize', () => { const a = S.pc, k = K; fit(); if (a != S.pc || k != K) C.redraw() }); mouse.addEventListener?.('change', () => { fit(); C.redraw() });

  /* ---- 說明牌：任何元素掛上 _h（物件或函式），滑鼠停一下就出現 ---- */
  const card = el('div.hint.board', { hidden: true, role: 'tooltip' }); let hot = null, ht = 0, gone = 0;
  const hint = (e, h) => { if (e) { e._h = h; e.removeAttribute('title'); const k = typeof h == 'object' && h.k; if (k) e.setAttribute('aria-keyshortcuts', [k].flat().join('+')) } return e };
  function hide() { clearTimeout(ht); if (!card.hidden) { card.hidden = true; gone = performance.now() } }
  function show(e) {
    const h = typeof e._h == 'function' ? e._h() : e._h; if (!h || !e.isConnected) return; card.replaceChildren(el('p.h', 0, el('b', 0, h.t), h.k && el('span', 0, keys(...[h.k].flat()))), ...(h.d ? [el('p', 0, h.d)] : []), ...(h.rows?.length ? [el('dl', 0, h.rows.map(([a, b, c]) => el('div', 0, el('dt', 0, a), el('dd' + (c ? '.' + c : ''), 0, b))))] : []), ...(h.bad ? [el('p.why', 0, icon('lock', 16), h.bad)] : [])); card.hidden = false;
    const r = e.getBoundingClientRect(), w = card.offsetWidth, t = card.offsetHeight, m = 8 * K, box = e.closest('.tray,.tools,.strip')?.getBoundingClientRect() || r, side = e.closest('.rcol') ? -1 : e.closest('.quick') ? 1 : 0; let x = r.left + r.width / 2 - w / 2, y = r.top + r.height / 2 > innerHeight * .5 ? box.top - t - m : r.bottom + m;
    if (side) { x = side < 0 ? (e.closest('.zoom') || e).getBoundingClientRect().left - w - m : r.right + m; y = r.top + r.height / 2 - t / 2 } css(card, 'transform', `translate(${Math.round(clamp(x, 6, innerWidth - w - 6))}px,${Math.round(clamp(y, 6, innerHeight - t - 6))}px)`) }
  document.addEventListener('pointerover', v => { let e = v.target; if (v.pointerType != 'mouse' || v.buttons) return; while (e && e != document && !e._h) e = e.parentNode; e = e && e._h ? e : null; if (e === hot) return; hot = e; clearTimeout(ht); if (!e) { hide(); return } const quickly = !card.hidden || performance.now() - gone < 350; ht = setTimeout(() => hot === e && show(e), quickly ? 60 : 380) });
  addEventListener('pointerdown', hide, true); addEventListener('wheel', hide, { passive: true, capture: true }); addEventListener('blur', hide); addEventListener('keydown', hide, true);

  /* ---- 工具列上的字母 ---- */
  for (const b of tools.querySelectorAll('button')) { const k = b.id.slice(5), n = b.lastChild.textContent; if (!KEY[k]) continue; b.append(el('span.kc', { 'aria-hidden': 'true' }, KEY[k])); hint(b, { t: n, k: KEY[k], d: SAY[k] }); b._h = () => ({ t: n, k: KEY[k], d: SAY[k], bad: b.classList.contains('shut') ? '這一類還沒解鎖' : '' }) }

  /* ---- 上方：水、電、污水、垃圾用掉幾成 ---- */
  const cells = [['power', '用電', 'power'], ['water', '用水', 'water'], ['sewage', '污水', 'drain'], ['garbage', '垃圾', 'garbage']].map(([k, t, i]) => { const v = el('b'), g = el('i'); return { k, t, v, g, e: el('span.ug', 0, icon(i, 18), v, el('span.gauge', 0, g)) } });
  const util = el('div.board.util', 0, hint(el('button#hud-util', { 'aria-label': '公用設施', onclick: () => openPane('util') }, cells.map(c => c.e)), () => ({ t: '公用設施', d: '超過 85% 就該再蓋一座', rows: cells.map(c => { const s = U.sim.stats[c.k] || { cap: 0, use: 0 }; return [c.t, s.cap || s.use ? `${num(s.use)} / ${num(s.cap)}` : '還沒有', s.use >= s.cap && s.use ? 'dn' : ''] }) }))); top.querySelector('.a').append(util);
  function gauges() { for (const c of cells) { const s = U.sim.stats[c.k] || { cap: 0, use: 0 }, p = s.cap ? s.use / s.cap : s.use ? 9 : 0, none = !s.cap && !s.use; txt(c.v, none ? '無' : p > 9 ? '不夠' : Math.round(p * 100) + '%'); css(c.g, '--p', String(Math.round(clamp(p, 0, 1) * 100))); cls(c.e, 'warn', p > .85 && p < 1); cls(c.e, 'bad', p >= 1); cls(c.e, 'none', none) } room() }

  /* ---- 左下：建議清單 ---- */
  const list = el('div.tl'), count = el('span.n', { hidden: true }), fold = el('button.x#todo-fold', { 'aria-label': '收合建議', onclick: () => { settings.todo = settings.todo === false; keep(); audio.play('tick'); foldTodo() } }, icon('down')), todo = el('section.todo.board', { 'aria-label': '建議' }, el('header', 0, el('h2', 0, '建議'), count, fold), list); let sig = '';
  function foldTodo() { const s = settings.todo === false; cls(todo, 'shut', s); attr(fold, 'aria-expanded', s ? 'false' : 'true') } foldTodo(); quick.append(todo);
  function act(q) {
    audio.play('tick'); if (q.act) return q.act.open ? openPane(...q.act.open) : openPane('advice'); if (/^(debt|broke|loan)$/.test(q.id)) { if (S.pane?.k != 'budget') openPane('budget'); return } if (q.x != null) go(q.x, q.z);
    const t = q.id == 'fire' && q.level == 'bad' ? null : GO[q.id]; if (t && S.tray != t && S.tool?.cat != t && !(t == 'plot' && S.tool?.kind == 'land')) press(t) }
  function advice(a) {
    const n = a.filter(q => q.level != 'good').length, k = JSON.stringify(a.map(q => [q.id, q.text, q.level])); if (k == sig) return; sig = k; count.hidden = !n; txt(count, n); cls(count, 'hot', a.some(q => q.level == 'bad'));
    list.replaceChildren(...(a.length ? a.slice(0, 3).map(q => el('button.td.' + q.level, { onclick: () => act(q) }, icon(q.level == 'good' ? 'good' : 'warn', 20), el('span', 0, q.text))) : [el('p.note', 0, '目前沒有需要處理的事。')]), ...(a.length > 3 ? [el('button.td.all#todo-all', { onclick: () => S.pane?.k == 'advice' || openPane('advice') }, el('span', 0, `看全部 ${a.length} 項`), icon('next', 18))] : [])) }

  /* ---- 右下：鏡頭按鈕 ---- */
  const turn = zoom.querySelector('#zoom-turn'), turn2 = el('button#zoom-turn2.only-pc', { 'aria-label': '往另一邊轉 45 度', onclick: () => { audio.play('tick'); world.rotate?.(-Math.PI / 4) } }, icon('rotate')), full = el('button#view-full.only-pc', { 'aria-label': '全螢幕', onclick: () => fullscreen() }, icon('full')); zoom.append(turn2, full);
  hint(zoom.querySelector('#zoom-in'), { t: '拉近', k: '+', d: '滾輪也可以' }); hint(zoom.querySelector('#zoom-out'), { t: '拉遠', k: '-', d: '滾輪也可以' }); hint(turn, { t: '向左轉', k: 'Q', d: '按住滑鼠右鍵拖曳可以自由旋轉' }); hint(turn2, { t: '向右轉', k: 'E', d: '按住滑鼠右鍵拖曳可以自由旋轉' }); hint(full, () => ({ t: isFull() ? '離開全螢幕' : '全螢幕', k: [ALT, 'Enter'] })); hint(mini, { t: '小地圖', k: 'M', d: '點一下或拖曳，鏡頭就過去' });

  const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement), canFull = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled || isFull()); full.hidden = !canFull();
  async function fullscreen() { audio.play('tick'); try { if (isFull()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document); else { await (doc.requestFullscreen || doc.webkitRequestFullscreen).call(doc); navigator.keyboard?.lock?.(['Escape']).catch(() => { }) } } catch { toast({ level: 'info', text: '這裡不能切全螢幕。把遊戲開在自己的分頁，再試一次。', again: true }) } }
  for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, () => { full.replaceChildren(icon(isFull() ? 'unfull' : 'full')); hide() });

  /* ---- 藏起介面：只看城市。動一下滑鼠會出現「顯示介面」 ---- */
  const back = el('button.board.back-ui#ui-back', { hidden: true, onclick: () => bare(false) }, icon('eye'), '顯示介面', keys('Esc')); let bt = 0;
  function bare(v = !S.bare) { if (S.away || S.cam || S.bare === v) return; if (v) { C.setTool(null); C.openTray(null); C.closePane(true) } S.bare = v; cls(root, 'bare', v); back.hidden = !v; hide(); audio.play(v ? 'whoosh' : 'tick'); if (v) peekBack() }
  function peekBack() { cls(back, 'seen', true); clearTimeout(bt); bt = setTimeout(() => cls(back, 'seen', false), 2400) } addEventListener('pointermove', () => S.bare && !S.cam && peekBack(), { passive: true });

  /* ---- 全螢幕時，滑鼠推到邊緣就捲動 ---- */
  let ef = 0, es = 0, out = false; doc.addEventListener('pointerleave', () => { out = true }); doc.addEventListener('pointerenter', () => { out = false });
  function edge() { const W = innerWidth, H = innerHeight, on = S.pc && settings.edge && !out && !S.touch && !S.away && !U.dialogs.length && (isFull() || W >= screen.width && H >= screen.height), f = on ? (S.py < 3) - (S.py > H - 4) : 0, s = on ? (S.px > W - 4) - (S.px < 3) : 0; if (f != ef || s != es) world.edge?.(ef = f, es = s) }

  /* ---- 裝成電腦程式 ---- */
  const appText = () => app.state == 'available' ? ['安裝成電腦程式', '有自己的視窗和圖示'] : app.state == 'installed' && app.canOpen ? ['打開電腦程式', '這台電腦已經裝好了'] : null;
  async function runApp() { audio.play('tick'); const r = app.state == 'installed' ? await app.open() : await app.install(); if (r == 'installed') toast({ level: 'good', text: '正在安裝，好了會出現在你的程式清單裡', ms: 6000, again: true }); else if (r == 'failed' || r == 'unavailable') toast({ level: 'warn', text: '現在沒辦法安裝，請稍後再試', again: true }) }
  app.menu({ fresh: () => U.newCity(), save: () => C.save(), saves: () => U.act('save'), set: () => S.pane?.k == 'settings' || openPane('settings'), bare: () => bare(), photo: () => U.photo.open(), walk: () => U.walk.open(), full: () => fullscreen(), help: () => U.act('help'), book: () => U.book(), deck: () => U.book('deck') }, () => !S.away);

  /* ---- 開始畫面 ---- */
  function start(box, nav) {
    const b = el('button#start-app', { hidden: true, onclick: runApp }, icon('app'), el('span', 0, el('span.t'), el('small'))); nav.append(b); app.on(() => { const t = S.pc && appText(); b.hidden = !t; if (t) { txt(b.querySelector('.t'), t[0]); txt(b.querySelector('small'), t[1]) } });
    box.append(el('ul.moves.only-pc', { 'aria-label': '滑鼠操作' }, [['左鍵拖曳', '移動'], ['右鍵拖曳', '旋轉'], ['滾輪', '縮放'], ['H', '全部按鍵']].map(([k, t]) => el('li', 0, keys(k), t)))) }

  // 面板沒有蓋到小地圖時，小地圖留著
  let under = false, ut = 0; function cover() { const p = S.pc && S.pane?.el, a = p && p.getBoundingClientRect(), b = p && zoom.parentNode.getBoundingClientRect(), v = !!p && a.bottom > b.top - 4; if (v != under) cls(root, 'under', under = v) }
  fit(); root.append(card, back); return { fit, hint, hide, gauges, advice, fullscreen, canFull, isFull, bare, start, cover, appText, runApp, inApp: () => app.inside, get k() { return K }, update(dt) { edge(); if ((ut += dt) > .12) { ut = 0; cover() } } } }
