// 新手導覽（五步）：看真正的模擬狀態決定做到哪一步，可以隨時略過，不擋操作
import { el, cls, settings, keep } from './ui-kit.js';
import { ico } from './ui-icons.js';
import { KEY } from './ui-pc.js';

export function createCoach(U, feed) {
  const S = U.S; let on = false, step = 0, box = null, base = null, list = [], ring = [], wait = 0, c = null;
  const count = () => { const s = U.sim, z = [0, 0, 0, 0, 0, 0, 0]; let r = 0; for (let i = 0; i < s.zone.length; i++) { if (s.zone[i]) z[s.zone[i]]++; if (s.road[i]) r++ } return { r, res: z[1] + z[2], com: z[3] + z[4], ind: z[5] + z[6] } };
  const cap = k => { if (U.sim.stats[k]?.cap > 0) return true; for (const b of U.sim.buildings.values()) if (b._c?.[k]) return true; return false }, own = () => !!U.sim.own, linked = k => U.sim.linked ? U.sim.linked(k) : cap(k); // linked：真的接到房子那邊了
  const fac = () => innerWidth < 700 ? '「設施」裡的' : '', key = k => S.pc ? `（${KEY[k]}）` : ''; // 電腦版順便教快捷鍵
  const wired = () => linked('power'), piped = () => linked('water') && linked('sewage'), wet = () => cap('water') && cap('sewage');
  // 一步只做一件事、只講一句話；怎麼點、怎麼拖，工具自己的提示會說。ask：東西蓋好了只差接線，卡片上給一顆「幫我接」
  const STEPS = [
    { t: '畫一條路', p: () => S.touch ? '點「道路」選巷道，從大路旁邊畫出去。' : `點「道路」${key('road')}選巷道，從大路往旁邊拖。`, ring: ['tool-road', 'item-street'], ok: () => c.r >= base.r + 4 },
    { t: '劃一塊住宅區', p: () => `點「分區」${key('zone')}選低密度住宅，框在新路旁邊。`, ring: ['tool-zone', 'item-rl'], ok: () => c.res >= 6 },
    { t: '蓋一座風力機', p: () => cap('power') ? '只差把電接到房子。' : `點${fac()}「電力」${key('power')}選風力機，放在空地上。`, ring: ['tool-power', 'item-wind'], ask: () => own() && cap('power') && !wired() && 'wire', ok: () => cap('power') && (!own() || wired()) },
    { t: '蓋抽水站和排污站', p: () => wet() ? '只差把水管接到房子。' : `點${fac()}「水」${key('water')}，兩個都蓋在水邊，離遠一點。`, ring: ['tool-water', 'item-pump', 'item-outlet'], subs: [['抽水站', () => cap('water'), 'item-pump'], ['排污站', () => cap('sewage'), 'item-outlet']], ask: () => own() && wet() && !piped() && 'pipe', ok: () => wet() && (!own() || piped()) },
    { t: '等居民搬進來', p: () => U.api.speed ? '房子正在蓋。想快一點，按加速。' : '按播放，讓時間往前走。', ring: ['speed-2'], ok: () => U.sim.stats.pop >= 12 }];

  function draw() {
    const s = STEPS[step]; unring(); if (!box) box = el('section.coach.board', { 'aria-label': '教學' }); if (!box.isConnected) feed.prepend(box);
    list = (s.subs || []).map(([t, f, id]) => { const l = el('li', 0, t); l._f = f; l._id = id; return l }); const p = el('p'), b = s.ask && el('button.btn.main#coach-link', { hidden: true, onclick: () => { const k = s.ask(); if (k) U.autoLine(k) } }, '幫我接'); box._p = [p, s.p, b, s.ask];
    box.replaceChildren(el('header', 0, el('h3', 0, `${step + 1}. ${s.t}`), el('button#coach-skip', { 'aria-label': '略過教學', onclick: () => { U.audio.play('tock'); finish(true) } }, '略過')), p, ...(list.length ? [el('ul', 0, list)] : []), ...(b ? [b] : []), el('div.bar', { 'aria-hidden': 'true' }, STEPS.map((_, i) => el('i' + (i <= step ? '.on' : ''))))); text() }
  function text() { const [p, f, b, ask] = box._p, t = f(); if (b) { const h = !ask(); if (b.hidden != h) b.hidden = h } if (p.textContent !== t) p.textContent = t; for (const l of list) { const k = !!l._f(); if (l._on !== k) { l._on = k; cls(l, 'on', k); if (k) l.insertAdjacentHTML('afterbegin', ico('check', 18)) } } }
  function unring() { ring.forEach(e => e.classList.remove('ring')); ring = [] }
  // 光圈跟著下一個該按的按鈕走：先工具列，再托盤裡的項目
  function rings() {
    const want = []; for (const id of STEPS[step].ask?.() ? [] : STEPS[step].ring || []) /* 只差按「幫我接」時，別的按鈕不亮 */ { let e = document.getElementById(id); if (!e) continue; if (id.startsWith('tool-') && !e.offsetParent) e = document.getElementById('tool-more'); if (id.startsWith('tool-') && (S.tray == id.slice(5) || S.tool?.cat == id.slice(5))) continue; if (e.getAttribute('aria-pressed') == 'true' || list.some(l => l._id == id && l._on)) continue; want.push(e) }
    if (want.length != ring.length || want.some((e, i) => e != ring[i])) { unring(); want.forEach(e => e.classList.add('ring')); ring = want } }
  function finish(skip) { stop(); settings.coach = 1; keep(); if (!skip) { U.audio.play('done'); U.toast({ level: 'good', text: '第一批居民來了！接著劃一點商業和工業，讓大家有地方買東西和上班。', ms: 9000 }) } }
  function stop() { on = false; unring(); box?.remove(); box = null }
  function start(force) { stop(); if (!force && (settings.coach || U.api.isDemo || U.sim.stats.pop > 0 || U.sim.buildings.size)) return; on = true; step = 0; wait = 0; c = count(); base = { r: c.r }; draw() }

  return { start, reset: stop, begin: () => start(false), saw(e) { if (on && (e == 'road' || e == 'zone')) c = count() }, get step() { return on ? step : -1 },
    tick() { if (!on) return; if (!box.isConnected) feed.prepend(box); text(); rings(); if (!STEPS[step].ok()) return void (wait = 0); if (++wait < 3) return; wait = 0; if (++step >= STEPS.length) return finish(); U.audio.play('done'); draw() } } }
