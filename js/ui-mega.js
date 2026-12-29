// 大建設：市長室裡的一章。規則在 sim-mega.js，畫面在 world-mega.js，這裡只管一張張大照片、開工、暫停、完工的慶祝。
import { MILESTONES } from './data.js';
import { MEGA, MG, CREWS, GRAND, CENT, GR, TEN, ALL } from './sim-mega.js';
import { el, add, txt, cls, attr, css, num, cash, calm, settings } from './ui-kit.js';
import { ico } from './ui-icons.js';

const icon = (n, s = 24) => el('span', { html: ico(n, s), style: 'display:contents' }), pic = (k, lazy) => el('img', { src: `img/mega-${k}.jpg`, alt: '', loading: lazy ? 'lazy' : null, draggable: 'false' });
const TAG = { lock: ['lock', '還不能推動'], ready: ['good', '可以開工'], work: ['crane', '施工中'], off: ['pause', '暫停中'], wait: ['warn', '沒錢停工'], done: ['medal', '完工了'], save: ['money', '存錢中'], site: ['good', '可以蓋了'] };
export const megaNew = i => [...MEGA, ...GRAND, ...CENT].filter(m => m.unlock == i);

export function createMegaUI(U, { S, audio, world, go, toast, openPane, closePane, dialog, photo, applySettings }) {
  const sim = () => U.sim, months = v => sim().sandbox ? 2 : v.m.months, need = m => `${MILESTONES[m.unlock].name}（${num(MILESTONES[m.unlock].pop)} 人）`;
  const line = v => v.st == 'lock' ? `升格成${need(v.m)}就能推動` : v.st == 'ready' ? sim().sandbox ? `${months(v)} 個月完成` : `${cash(v.cost)}，${v.m.months} 個月` : v.st == 'work' ? `還要 ${v.left} 個月` : v.st == 'off' ? `先停在 ${Math.round(v.p * 100)}%` : v.st == 'wait' ? '市庫有錢就會自己接著蓋' : v.m.good;

  // 大型建設和世紀工程：真的蓋一座
  const gst = v => v.st == 'ready' ? 'site' : v.st, gline = v => v.st == 'lock' ? `升格成${need(v.m)}就能蓋` : v.st == 'save' ? `${cash(v.cost)}，還差 ${cash(v.short)}` : v.st == 'ready' ? sim().sandbox ? '選一塊地就能蓋' : `${cash(v.cost)}，選一塊地就能蓋` : v.st == 'work' ? `還要 ${v.left} 個月` : v.m.good;

  /* ---- 市長室的分頁：一張照片一項 ---- */
  function tab(box) {
    const head = el('p.note'), list = el('div.megas'), big = el('div.megas'), far = el('div.megas'), h1 = el('h4.mg-h', 0, '全城計畫'), h2 = el('h4.mg-h', 0, '大型建設'), h3 = el('h4.mg-h', 0, '世紀工程'); add(box, [head, h1, list, h2, big, h3, far]);
    const R = MEGA.map(m => { const t = el('span.mg-tag'), s = el('small'), g = el('span.gauge', 0, el('i')), b = el('button.mg#mega-' + m.key, { onclick: () => show(m.key) }, pic(m.key, 1), t, el('span.mg-n', 0, el('b', 0, m.name), s, g)); list.append(b); return { m, b, t, s, g } });
    const Q = [...GRAND, ...CENT].map(m => { const t = el('span.mg-tag'), s = el('small'), g = el('span.gauge', 0, el('i')), b = el('button.mg#mega-' + m.key, { onclick: () => showGrand(m.key) }, pic(m.key, 1), t, el('span.mg-n', 0, el('b', 0, m.name), s, g)); (m.grand === 2 ? far : big).append(b); return { m, b, t, s, g } });
    return () => { const s = sim(), n = s.megaBusy, d = s.megaDone + s.grandDone; txt(head, d == ALL ? `${ALL} 項全部完工了。這座城市因為你變得不一樣。` : d >= TEN ? `十大建設達成！全部 ${ALL} 項，完成 ${d} 項。` : d ? `完成 ${d} 項。湊滿十項就是十大建設。` : `${ALL} 項大工程隨你挑，湊滿十項就是十大建設。`); txt(h1, `全城計畫・按月付款，施工中 ${n} / ${CREWS}`); txt(h2, '大型建設・選一塊地蓋一座'); txt(h3, `世紀工程・錢多到花不完時再來，完成 ${s.centDone} / ${CENT.length}`);
      for (const { m, b, t, s: sub, g } of Q) { const v = s.grandView(m.key), st = gst(v), [i, w] = TAG[st]; if (b._st != st) { b._st = st; b.dataset.st = st == 'site' ? 'ready' : st; t.replaceChildren(icon(i, 18), w) } txt(sub, gline(v)); g.hidden = v.st != 'work'; css(g.firstChild, '--p', String(Math.round(v.p * 100))) }
      for (const { m, b, t, s: sub, g } of R) { const v = s.megaView(m.key), [i, w] = TAG[v.st]; if (b._st != v.st) { b._st = v.st; b.dataset.st = v.st; t.replaceChildren(icon(i, 18), w) } txt(sub, line(v)); g.hidden = !(v.st == 'work' || v.st == 'off' || v.st == 'wait'); css(g.firstChild, '--p', String(Math.round(v.p * 100))) } } }

  /* ---- 點開一項：照片、好處、花多少、按鈕 ---- */
  function show(k) {
    const s = sim(), v = s.megaView(k), m = v.m, st = v.st, run = st == 'work' || st == 'off' || st == 'wait', free = s.sandbox, rows = [];
    audio.play('page'); rows.push(['完工後', m.good]); if (!free) { if (st != 'done') rows.push(['工程款', run ? `總共 ${cash(v.cost)}，每月付 ${cash(v.pay)}` : `${cash(v.cost)}，分 ${m.months} 個月，每月 ${cash(v.pay)}`]); rows.push(['維護費', m.up ? `每月 ${cash(m.up)}` : '不用']) } if (free && !run && st != 'done') rows.push(['工期', `${months(v)} 個月，不用花錢`]);
    // 收入跟不上的話先說清楚
    const net = s.stats.net || 0, short = !free && st == 'ready' && net < v.pay ? Math.floor(Math.max(0, s.stats.money) / (v.pay - net)) : 99, hint = st == 'ready' && s.megaBusy >= CREWS ? `同時最多進行 ${CREWS} 項，要等一項完工。` : short < m.months ? short < 1 ? '現在的錢還不夠付第一個月。' : `照現在的收入，錢大約只夠付 ${short} 個月。不夠時會先停工，有錢再接著蓋。` : '';
    const act = (r, snd) => { if (!r.ok) { audio.play('no'); return toast({ level: 'warn', text: r.reason, again: true }) } audio.play(snd); d.close(); S.pane?.fresh?.() };
    const see = (t, main) => el('button.btn' + (main ? '.main' : '') + '#mega-see', { onclick: () => { d.close(); visit(k) } }, icon('eye'), t);
    const d = dialog({ title: m.name, width: 480, body: [el('div.mg-ph', { 'data-st': st }, pic(k), el('span.mg-tag', 0, icon(TAG[st][0], 18), TAG[st][1])), el('p.say', 0, m.desc), run ? el('div.mg-pr', 0, el('span.gauge', 0, el('i', { style: `--p:${Math.round(v.p * 100)}` })), el('b', 0, `${Math.round(v.p * 100)}%`), el('span', 0, `還要 ${v.left} 個月`)) : null, el('dl.mg-dl', 0, rows.map(([a, b]) => [el('dt', 0, a), el('dd', 0, b)])), st == 'lock' ? el('p.mg-hint', 0, icon('lock', 20), `升格成${need(m)}就能推動。`) : hint ? el('p.mg-hint', 0, icon('info', 20), hint) : null],
      foot: st == 'ready' ? [el('button.btn', { onclick: () => d.close() }, '再想想'), el('button.btn.main#mega-go', { onclick: () => act(sim().startMega(k), 'fanfare') }, icon('crane'), '開工')] : st == 'work' ? [el('button.btn#mega-hold', { onclick: () => act(sim().holdMega(k, true), 'tock') }, icon('pause'), '先暫停'), see('去工地看看', 1)] : st == 'off' ? [see('去看看'), el('button.btn.main#mega-on', { onclick: () => act(sim().holdMega(k, false), 'build') }, icon('play'), '繼續施工')] : st == 'wait' ? [el('button.btn#mega-hold', { onclick: () => act(sim().holdMega(k, true), 'tock') }, icon('pause'), '先暫停'), see('去看看')] : st == 'done' ? [see('去看看', 1)] : [el('button.btn', { onclick: () => d.close() }, '知道了')] }) }

  /* ---- 大型建設：選地點、去看看 ---- */
  function showGrand(k) {
    const s = sim(), v = s.grandView(k), m = v.m, st = v.st, t = TAG[gst(v)], rows = [['完工後', m.good]]; audio.play('page'); if (!s.sandbox) { if (!v.b) rows.push(['建設費', cash(v.cost)]); rows.push(['維護費', `每月 ${cash(m.upkeep)}`]) } if (!v.b) rows.push(['工期', `${Math.round((s.sandbox ? 20 : m.days) / 30) || 1} 個月`], ['要多大', `${m.w} × ${m.d} 格${m.quay ? '，背面靠水' : m.fill ? '，可以填一點海' : ''}`]);
    const d = dialog({ title: m.name, width: 480, body: [el('div.mg-ph', { 'data-st': st == 'save' ? 'off' : st }, pic(k), el('span.mg-tag', 0, icon(t[0], 18), t[1])), el('p.say', 0, m.desc), st == 'work' ? el('div.mg-pr', 0, el('span.gauge', 0, el('i', { style: `--p:${Math.round(v.p * 100)}` })), el('b', 0, `${Math.round(v.p * 100)}%`), el('span', 0, `還要 ${v.left} 個月`)) : null, el('dl.mg-dl', 0, rows.map(([a, b]) => [el('dt', 0, a), el('dd', 0, b)])), st == 'lock' ? el('p.mg-hint', 0, icon('lock', 20), `升格成${need(m)}就能蓋。`) : st == 'save' ? el('p.mg-hint', 0, icon('info', 20), `還差 ${cash(v.short)}。可以先看看要蓋在哪裡。`) : null],
      foot: st == 'lock' ? [el('button.btn', { onclick: () => d.close() }, '知道了')] : v.b ? [el('button.btn.main#mega-see', { onclick: () => { d.close(); visit(k) } }, icon('eye'), st == 'done' ? '去看看' : '去工地看看')] : [el('button.btn', { onclick: () => d.close() }, '再想想'), el('button.btn.main#mega-site', { onclick: () => { d.close(); site(k) } }, icon('target'), '選地點')] }) }
  // 幫忙找地：飛過去、把要蓋的樣子先擺上，再按一次換下一個
  const turn = {};
  function site(k) {
    const m = GR[k], L = sim().grandSites(k); if (!L.length) { audio.play('no'); return toast({ level: 'warn', text: m.quay ? `找不到${k == 'seapln' ? '水面夠寬' : '能停大船'}的岸邊。需要 ${m.w} × ${m.d} 格、背面靠寬水面，先買靠水的土地。` : `找不到 ${m.w} × ${m.d} 格的地方，先買一塊地。`, ms: 9000, again: true }) }
    const n = turn[k] = ((turn[k] ?? -1) + 1) % L.length, q = L[n]; closePane(true); audio.play('whoosh'); if (U.aimAt(k, q)) U.aimTip = toast({ level: 'info', ico: 'target', text: `第 ${n + 1} 個地點，共 ${L.length} 個${q.far ? '。還沒有路，蓋好再接過去' : q.n ? '。會拆到舊房子' : ''}`, act: L.length > 1 ? ['換個地方', () => site(k)] : undefined, ms: 14000, again: true }) }

  /* ---- 去看看：飛到最好看的地方；夜景就幫忙等到晚上 ---- */
  function visit(k, party) {
    const p = world.megaSpot?.(k); if (!p) return; setTimeout(() => closePane(true), 0); audio.play('whoosh'); world.focus(p.x, p.z, p.d * (GR[k] && innerWidth < innerHeight ? 1.6 : 1), p.yaw, p.p); if (k != 'glow') return;
    if (party) return void world.fest?.({ k: 'mega', size: 2 }); const h = world.hour, dark = h > 19.9 && h < 21.2; if (dark) return; const auto = settings.time == null || settings.time === 'auto'; world.setTime(auto ? 'auto' : 20.5, auto ? 19.93 : undefined);
    if (!auto) toast({ level: 'info', ico: 'moon', text: '先切到晚上八點半', act: ['回到原本的時刻', () => applySettings('time')], ms: 15000, again: true }) }

  /* ---- 完工 ---- */
  let wait = [];
  function finish(k) {
    if (S.away) return; if (S.cam) return void wait.push(k); if (k == 'all') return all(); if (k == 'more') return all(2); if (k == 'cent') return all(1); const m = MG[k] || GR[k], ct = m.grand === 2, n = ct ? sim().centDone : sim().megaDone + sim().grandDone, bits = calm() ? [] : Array.from({ length: 26 }, (_, i) => el('i.bit', { style: `left:${(i * 37) % 100}%;animation-delay:${(i % 9) * .11}s;background:${['#d33a1e', '#f1c232', '#0b4a9c', '#fff'][i % 4]}` })); audio.play('fanfare');
    const d = dialog({ title: '完工了！', live: true, width: 480, body: el('div.party.mg-done', 0, bits, el('div.mg-ph', 0, pic(k)), el('div.title-sign', 0, el('b', 0, m.name), el('span', 0, `${ct ? '世紀工程' : n > TEN ? '大建設' : '十大建設'}第 ${n} 項`)), el('p.gift', 0, m.good + '。')), foot: [el('button.btn', { onclick: () => d.close() }, '晚點再看'), el('button.btn.main#mega-visit', { onclick: () => { d.close(); visit(k, true) } }, icon('eye'), k == 'glow' ? '看燈光秀' : '去看看')], focus: () => document.getElementById('mega-visit') }) }
  // 湊滿十項、大建設全部、世紀工程全部：滿天煙火，再送一句話
  function all(c) { const s = sim(), T = ['十大建設', '世紀工程', `${ALL} 項大建設`][c || 0], L = c == 1 ? CENT : [...MEGA, ...GRAND].filter(m => c || (GR[m.key] ? s.grandView(m.key).st : s.megaView(m.key).st) == 'done').slice(0, c ? 99 : TEN);
    const bits = calm() ? [] : Array.from({ length: 40 }, (_, i) => el('i.bit', { style: `left:${(i * 37) % 100}%;animation-delay:${(i % 9) * .11}s;background:${['#d33a1e', '#f1c232', '#0b4a9c', '#fff'][i % 4]}` })); audio.play('fanfare');
    const d = dialog({ title: T + (c ? '全部完工！' : '達成！'), live: true, width: 480, body: el('div.party.mg-done', 0, bits, el('div.mg-ten', { 'data-n': L.length }, L.map(m => pic(m.key))), el('div.title-sign', 0, el('b', 0, T), el('span', 0, `${sim().name || '這座城市'}，${c == 1 ? '全世界都在看' : c ? '沒有你蓋不出來的東西' : '因為你不一樣了'}`)), el('p.gift', 0, '今晚全城放煙火慶祝。')), foot: [el('button.btn.main#mega-fire', { onclick: () => { d.close(); setTimeout(() => closePane(true), 0); const h = world.hour, dark = h > 18.8 || h < 4; if (!dark) world.setTime('auto', 19.6); world.fest?.({ k: 'mega', size: 3 }) } }, icon('star'), '看煙火')], focus: () => document.getElementById('mega-fire') }) }
  function bind(s, q) { s.on('grand', q(({ k }) => { if (S.pane?.k == 'office') S.pane.fresh?.(); finish(k) })); s.on('mega', q(({ k, done }) => { if (S.pane?.k == 'office') S.pane.fresh?.(); if (done) finish(k) })) }
  return { tab, show: k => GR[k] ? showGrand(k) : show(k), site, visit, bind, finish, back() { for (const k of wait.splice(0)) finish(k) }, reset() { wait = [] } } }
