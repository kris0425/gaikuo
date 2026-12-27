// 新手導覽：看真正的模擬狀態決定做到哪一步，可以隨時略過，不擋操作
import { el, cls, settings, keep } from './ui-kit.js';
import { ico } from './ui-icons.js';
import { KEY } from './ui-pc.js';
import { LINES } from './data.js';
import { SEA } from './map.js';

export function createCoach(U, feed) {
  const S = U.S; let on = false, step = 0, box = null, base = null, list = [], ring = [], wait = 0, c = null;
  const count = () => { const s = U.sim, z = [0, 0, 0, 0, 0, 0, 0]; let r = 0; for (let i = 0; i < s.zone.length; i++) { if (s.zone[i]) z[s.zone[i]]++; if (s.road[i]) r++ } return { r, res: z[1] + z[2], com: z[3] + z[4], ind: z[5] + z[6] } };
  const cap = k => { if (U.sim.stats[k]?.cap > 0) return true; for (const b of U.sim.buildings.values()) if (b._c?.[k]) return true; return false }, own = () => !!U.sim.own, linked = k => U.sim.linked ? U.sim.linked(k) : cap(k); // linked：真的接到房子那邊了
  const cam = () => U.world.camInfo?.() || null, movedCam = () => { const a = base?.cam, b = cam(); return a && b && (Math.hypot(a.x - b.x, a.z - b.z) > 3 || Math.abs(a.dist / b.dist - 1) > .08) };
  const fac = () => innerWidth < 700 ? '「設施」裡的' : '';
  const key = k => S.pc ? `（${KEY[k]}）` : ''; // 電腦版順便教快捷鍵
  const STEPS = [
    { t: '先看看這塊地', p: () => S.touch ? '單指拖曳移動，雙指縮放。右下角也有縮放和旋轉按鈕。' : '按住左鍵拖曳移動，滾輪縮放，右鍵旋轉。' + (S.pc ? '也可以用 W A S D。' : ''), ok: movedCam },
    { t: '畫一條路', p: () => S.touch ? '點「道路」選巷道。在大路上點一下當起點，再點終點，按打勾。' : `點「道路」${key('road')}選巷道，從現有的大路往旁邊拖。`, ring: ['tool-road', 'item-street'], ok: () => c.r >= base.r + 6 },
    { t: '劃住宅區', p: () => S.touch ? '點「分區」選低密度住宅。在新路旁點兩個對角，按打勾。' : `點「分區」${key('zone')}選低密度住宅，在新路兩側拖一個方框。`, ring: ['tool-zone', 'item-rl'], ok: () => c.res >= 10 },
    { t: '有店面，也要有工作', p: () => '再劃一點商業和工業。工廠離住宅遠一點。', ring: ['tool-zone', 'item-cl', 'item-in'], subs: [['商業', () => c.com >= 3, 'item-cl'], ['工業', () => c.ind >= 4, 'item-in']] },
    { t: '接上電', p: () => !own() ? `點${fac()}「電力」${key('power')}蓋一座風力機或火力電廠。道路會自己送電。` : !cap('power') ? `點${fac()}「電力」${key('power')}，先蓋一座風力機。` : S.touch ? '再選「電線」：點風力機當起點，再點房子旁邊，按打勾。' : '再選「電線」，從風力機拖到房子旁邊。', ring: ['tool-power', 'item-wind', 'item-wire'], subs: () => own() ? [['電廠', () => cap('power'), 'item-wind'], ['電線拉到房子', () => linked('power'), 'item-wire']] : [['電廠', () => cap('power'), 'item-wind']] },
    { t: '有水，也要能排水', p: () => !(cap('water') && cap('sewage')) ? `點${fac()}「水」${key('water')}，在水邊蓋抽水站和排污站。${SEA.has(U.sim.mapKind) ? '兩個離遠一點' : '排污站放下游'}，抽水站才乾淨。` : own() ? `再用「水管」把它們接到房子旁邊，水管兩旁 ${LINES.pipe.reach} 格都用得到。懶得拉就按「幫我接」。` : '把路開到它們旁邊，水就會送過去。', ring: ['tool-water', 'item-pump', 'item-outlet', 'item-pipe'], subs: () => [['抽水站', () => cap('water'), 'item-pump'], ['排污站', () => cap('sewage'), 'item-outlet'], ...(own() ? [['水管接到房子', () => cap('water') && cap('sewage') && linked('water') && linked('sewage'), 'item-pipe']] : [])] },
    { t: '看人搬進來', p: () => U.api.speed ? '工地搭好鷹架就快了。想快一點，按加速。' : '遊戲暫停中，按播放讓時間往前走。', ring: ['speed-2'], ok: () => U.sim.stats.pop >= 12 },
    { t: '用圖層找問題', p: () => `點「圖層」${key('layers')}看看供水、地價或車流。`, ring: ['tool-layers'], ok: () => S.sawLayer && S.sawLayer !== base.layer }];
  const subs = s => typeof s.subs == 'function' ? s.subs() : s.subs, done = s => s.subs ? subs(s).every(q => q[1]()) : s.ok();

  function draw() {
    const s = STEPS[step]; unring(); if (!box) box = el('section.coach.board', { 'aria-label': '教學' }); if (!box.isConnected) feed.prepend(box);
    list = (subs(s) || []).map(([t, f, id]) => { const l = el('li', 0, t); l._f = f; l._id = id; return l }); const p = el('p'); box._p = [p, s.p];
    box.replaceChildren(el('header', 0, el('h3', 0, s.t), el('button#coach-skip', { 'aria-label': '略過教學', onclick: () => { U.audio.play('tock'); finish(true) } }, '略過')), p, ...(list.length ? [el('ul', 0, list)] : []), el('div.bar', { 'aria-hidden': 'true' }, STEPS.map((_, i) => el('i' + (i <= step ? '.on' : ''))))); text() }
  function text() { const [p, f] = box._p, t = f(); if (p.textContent !== t) p.textContent = t; for (const l of list) { const k = !!l._f(); if (l._on !== k) { l._on = k; cls(l, 'on', k); if (k) l.insertAdjacentHTML('afterbegin', ico('check', 18)) } } }
  function unring() { ring.forEach(e => e.classList.remove('ring')); ring = [] }
  // 光圈跟著下一個該按的按鈕走：先工具列，再托盤裡的項目
  function rings() {
    const want = []; for (const id of STEPS[step].ring || []) { let e = document.getElementById(id); if (!e) continue; if (id.startsWith('tool-') && !e.offsetParent) e = document.getElementById('tool-more'); if (id.startsWith('tool-') && (S.tray == id.slice(5) || S.tool?.cat == id.slice(5))) continue; if (e.getAttribute('aria-pressed') == 'true' || list.some(l => l._id == id && l._on)) continue; want.push(e) }
    if (want.length != ring.length || want.some((e, i) => e != ring[i])) { unring(); want.forEach(e => e.classList.add('ring')); ring = want } }
  function finish(skip) { stop(); settings.coach = 1; keep(); if (!skip) { U.audio.play('done'); U.toast({ level: 'good', text: '基本功都會了，接下來看你的。', ms: 5000 }) } }
  function stop() { on = false; unring(); box?.remove(); box = null }
  function start(force) { stop(); if (!force && (settings.coach || U.api.isDemo || U.sim.stats.pop > 0 || U.sim.buildings.size)) return; on = true; step = 0; wait = 0; c = count(); base = { cam: cam(), r: c.r, layer: force ? null : S.sawLayer }; if (force) S.sawLayer = null; draw() }

  return { start, reset: stop, begin: () => start(false), saw(e) { if (on && (e == 'road' || e == 'zone')) c = count() }, get step() { return on ? step : -1 },
    tick() { if (!on) return; if (!box.isConnected) feed.prepend(box); if (step == 0 && !base.cam) base.cam = cam(); text(); rings(); if (!done(STEPS[step])) return void (wait = 0); if (++wait < 3) return; wait = 0; if (++step >= STEPS.length) return finish(); U.audio.play('done'); draw() } } }
