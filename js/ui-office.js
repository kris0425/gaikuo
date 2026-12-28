// 市長室與天氣：市民來信、要拿主意的事、政策、成就、預報。規則在 sim-life.js 和 sim-sky.js，這裡只管介面。
import { MILESTONES } from './data.js';
import { POLICY, BADGES, CARDS } from './sim-life.js';
import { SKY, SEASON } from './sim-sky.js';
import { inBloom } from './sim-trees.js';
import { el, add, txt, cls, attr, num, cash, ymd, thumb, settings, keep } from './ui-kit.js';
import { ico } from './ui-icons.js';
import { face } from './ui-face.js';

const icon = (n, s = 24) => el('span', { html: ico(n, s), style: 'display:contents' }), SKI = { clear: 'sun', cloud: 'cloud', rain: 'rain', storm: 'storm', typhoon: 'typhoon', snow: 'snow' };
const BRIEF = { clear: '晴', cloud: '多雲', rain: '雨', storm: '雷雨', typhoon: '颱風', snow: '下雪' };
export const skyIcon = (k, night) => k == 'clear' && night ? 'moon' : SKI[k] || 'sun';
const date = d => { const [, m, q] = ymd(d); return `${m} 月 ${q} 日` }, span = (a, b) => { const [, m, p] = ymd(a), [, n, q] = ymd(b - 1); return m == n ? `${m} 月 ${p}～${q} 日` : `${m} 月 ${p} 日～${n} 月 ${q} 日` };
const TURN = { 2: ['tree', '春天到了：花開了，田裡放水插秧'], 4: ['sun', '夏天到了：天黑得晚，大家換上短袖短褲'], 9: ['tree', '秋天到了：稻子黃了，大家穿起外套'], 11: ['snow', '冬天到了：天黑得早，圍巾和毛帽都戴上了'] };
const pm = v => (v > 0 ? '+' : '−') + Math.round(Math.abs(v) * 100) + '%';

export function createOffice(U, { S, api, audio, hud, world, go, toast, openPane, closePane, dialog, press, setSpeed }) {
  const sim = () => U.sim, life = () => sim().life, P = U.panels, small = () => innerWidth < 700 || innerHeight < 481; let chip = null, shut = '', heard = '', got = [], gt = 0;

  /* ---- 天氣 ---- */
  // 今天的天氣讓哪些事變多變少
  function impact(s) {
    const a = [], p = (i, t, v, good) => Math.abs(v) >= .03 && a.push([i, t, pm(v), good ? v > 0 : v < 0]); p('sun', '太陽能發電', s.solar - 1, 1); p('power', '風力發電', s.wind - 1, 1); p('temp', '冷暖氣用電', (sim()._acLoad?.() || 1) - 1); p('fire', '火災', s.fire - 1); p('tree', '賞花的遊客', sim().flower || 0, 1); return a }
  P.sky = { title: '天氣', ico: 'cloud', build(body, foot, o) {
    const big = el('span.wxi'), deg = el('b'), name = el('span'), eff = el('ul.wxe'), ty = el('div'), list = el('div.fc'), fl = el('div.wxf'), fh = el('h3', 0, '現在的花'); let sig = '', fk = '';
    add(body, [el('div.wxnow', 0, big, el('div.big', 0, deg, name)), ty, eff, fh, fl, el('h3', 0, '接下來'), list, el('button.btn.wide#sky-stats', { style: 'margin-top:1rem', onclick: () => { audio.play('tick'); openPane('stats') } }, icon('chart'), '城市統計')]);
    // 現在開著的花：點了就拿起那種樹來種
    const flowers = () => { const s = sim(), L = s.previewPlant ? inBloom(s.day).slice(0, 5) : [], g = L.map(t => t.id + ':' + s.planted(t.id)).join() + (s.flower ? 'f' : ''); if (g == fk && fl.firstChild) return; fk = g; fh.hidden = fl.hidden = !L.length; txt(fh, L.length && L.every(t => t.rd) ? '現在轉紅的樹' : '現在的花'); fl.replaceChildren(...L.map(t => el('button', { 'aria-label': `種${t.name}`, onclick: () => { audio.play('tick'); if (small()) closePane(); U.choose('park', 'tree-' + t.key) } }, thumb('t:' + t.m), el('b', 0, t.name), s.planted(t.id) ? el('small', 0, `種了 ${num(s.planted(t.id))} 格`) : el('small', 0, t.when)))) };
    return () => { flowers(); const s = sim(), k = s.sky, [y] = ymd(s.day); o.title(date(s.day), `第 ${y} 年・${SEASON[k.month]}`); const f = s.forecast(5), g = [k.k, k.temp, s.day, s.card?.id, s.wx.ty?.at].join(); if (g == sig) return; sig = g; big.innerHTML = ico(skyIcon(k.k), 52); big.dataset.k = k.k; txt(deg, k.temp + '°'); txt(name, `${k.name}，到 ${date(f[0].to - 1)}`);
      eff.replaceChildren(...impact(k).map(([i, t, v, ok]) => el('li' + (ok ? '.up' : '.dn'), 0, icon(i, 18), el('span', 0, t), el('b', 0, v))));
      const t = s.wx.ty, on = t && s.day >= t.at; ty.replaceChildren(...(t ? [el('div.tyb', 0, icon('typhoon', 28), el('p', 0, el('b', 0, `颱風${t.name}`), el('span', 0, on ? t.hit ? '正在城市上空。別擔心，過幾天就走了。' : '從旁邊掃過，只有風雨。' : `大約 ${t.at - s.day} 天後最接近，撲過來的機率 ${Math.round(t.p * 100)}%。` + (t.prep ? '已經做好防颱。' : '') + (t.off ? '到時候停班停課。' : ''))), s.card?.id == 'typhoon' && el('button.go', { onclick: decide }, '決定'))] : []));
      list.replaceChildren(...f.slice(1).map(q => el('div', 0, el('span.wxi', { html: ico(skyIcon(q.k), 24), 'data-k': q.k }), el('b', 0, q.name), el('span', 0, span(q.from, q.to)), el('em', 0, q.temp + '°')))) } } };

  /* ---- 要拿主意的事 ---- */
  function decide() {
    const c = sim().card; if (!c) return; let keepIt = false; const lead = c.again && el('button.sw#card-keep', { role: 'switch', 'aria-checked': 'false', onclick: e => { keepIt = !keepIt; attr(e.currentTarget, 'aria-checked', String(keepIt)); audio.play('tick') } }, el('span', 0, c.again == 1 ? '以後颱風都這樣辦' : '以後每年都這樣辦', el('small', 0, '不再問我，可以在市長室改')), el('i'));
    const d = dialog({ title: c.title, width: 480, body: [el('p.from', 0, icon(c.ico, 20), el('b', 0, c.from), el('span', 0, `還有 ${c.left} 天可以想`)), el('p.say', 0, c.text), el('div.opts', 0, c.opts.map((q, i) => el('button.opt#card-' + i, { disabled: q.no, onclick: () => { const r = sim().answer(i, false, keepIt); if (!r.ok) { audio.play('no'); return toast({ level: 'warn', text: r.reason }) } audio.play(r.cost ? 'coin' : 'zone'); d.close(); draw(); S.pane?.fresh?.() } }, el('b', 0, q.t), q.cost ? el('em' + (q.cost < 0 ? '.up' : ''), 0, (q.cost < 0 ? '收 ' : '花 ') + cash(Math.abs(q.cost))) : el('em', 0, ''), el('small', 0, q.no ? `錢不夠。${q.s}` : q.s)))), lead || null], focus: () => null }) }

  /* ---- 市民來信 ---- */
  const stamp = v => el('span.stamp', { html: face(v.fig) });
  function letter(m) {
    const s = sim(), v = s.mailView(m), done = m.st == 2, b = m.b && s.buildings.get(m.b); if (!m.st) m.st = 1; m.new = 0; draw(); audio.play('page');
    const see = () => { d.close(); if (small()) closePane(true); go(m.x, m.z, 190); if (b) { world.select?.(b); setTimeout(() => { if (S.pane?.k != 'inspect') world.select?.(null) }, 5000) } };
    const d = dialog({ title: done ? `${v.who}的回信` : `${v.who}的來信`, width: 480, onclose: () => S.pane?.fresh?.(), body: [el('div.letter', 0, el('p', 0, done ? v.thanks : v.text), stamp(v), el('small', 0, `${date(done ? m.d : m.a)}　${v.who}`)),
      done ? el('p.want', 0, icon('good', 22), el('span', 0, `你做到了：${v.say}`), el('em.up', 0, '+' + cash(v.reward))) : el('p.want', 0, icon('target', 22), el('span', 0, v.say, el('small', 0, m.st > 2 ? '這封信已經過期了' : `還有 ${num(v.left)} 天`)), el('em.up', 0, '+' + cash(v.reward)))],
      foot: done || m.st > 2 ? [el('button.btn', { onclick: see }, icon('target'), '看看那裡')] : [el('button.btn#mail-see', { onclick: see }, icon('target'), '看看在哪裡'), el('button.btn.plateb#mail-do', { onclick: () => { see(); setTimeout(() => U.choose(v.cat, v.item), 60) } }, icon(v.cat), '現在就辦')] }) }
  // 信箱：要決定的事、還沒辦的信、辦好的信
  function mailTab(box, o) { let sig = ''; const top = el('div.list'), open = el('div.mails'), h2 = el('h3', 0, '辦好了'), done = el('div.mails'), h3 = el('h3', 0, '以後自動處理'), favs = el('div.list'); add(box, [top, open, h2, done, h3, favs]);
    const row = m => { const v = sim().mailView(m), ok = m.st == 2; return el('button.mail' + (m.st == 0 || m.new ? '.new' : ''), { onclick: () => letter(m) }, stamp(v), el('span', 0, el('b', 0, v.who), el('small', 0, ok ? v.thanks : v.text)), el('em' + (ok ? '.up' : ''), 0, ok ? '+' + cash(v.reward) : `${num(v.left)} 天`)) };
    return () => { const s = sim(), L = s.life, c = s.card, A = L.mail.filter(m => m.st < 2).reverse(), B = L.mail.filter(m => m.st == 2).reverse().slice(0, 6), F = Object.keys(L.fav || {}), k = [c?.id, c?.left, A.map(m => m.id + '.' + m.st), B.map(m => m.id + '.' + m.new), F, s.day >> 2].join('|'); if (k == sig) return; sig = k;
      top.replaceChildren(...(c ? [el('button.ask' + (c.left < 12 || c.id == 'typhoon' ? '.warn' : ''), { onclick: decide }, icon(c.ico), el('span', 0, el('b', 0, c.title), el('small', 0, `${c.from}・還有 ${c.left} 天`)), icon('next', 20))] : []));
      open.replaceChildren(...(A.length ? A.map(row) : [el('p.note', { style: 'padding:.75rem 0' }, s.stats.pop < 60 ? '等有人搬進來，就會有人寫信給你。' : '目前沒有新的信。')])); h2.hidden = !B.length; done.replaceChildren(...B.map(row)); h3.hidden = !F.length;
      favs.replaceChildren(...F.map(q => { const d = CARDS[q], t = d.o[L.fav[q]]?.t || ''; return el('div', 0, icon(d.ico), el('span', 0, q == 'typhoon' ? '颱風警報' : d.title.replace(/[？?]$/, ''), el('small', 0, `都選「${t}」`)), el('button.btn', { onclick: () => { delete L.fav[q]; audio.play('tock'); sig = ''; o.fresh() } }, '取消')) })) } }

  /* ---- 政策 ---- */
  function ruleTab(box, o) {
    const head = el('p.note'), list = el('div.rules'); add(box, [head, list]);
    const R = POLICY.map(p => { const cost = el('em'), sub = el('small'), b = el('button.sw#rule-' + p.key, { role: 'switch', onclick: () => { const on = !life().pol[p.key], r = sim().setPolicy(p.key, on); audio.play(r.ok ? on ? 'zone' : 'tock' : 'no'); if (!r.ok) toast({ level: 'info', text: r.reason, again: true }); o.fresh() } }, icon(p.ico), el('span', 0, el('b', 0, p.name), sub, cost), el('i')); list.append(b); return { p, b, cost, sub } });
    return () => { const s = sim(), L = s.life, n = Object.keys(L.pol).length, q = s.polSlots, sum = Object.keys(L.pol).reduce((a, k) => a + s.polCost(k), 0); txt(head, !q ? `升格成「${MILESTONES[1].name}」（${num(MILESTONES[1].pop)} 人）就能推行第一項政策。` : `推行中 ${n} / ${q} 項` + (sum ? `，每月花 ${cash(sum)}` : '。每升格一次可以多推行一項') + '。');
      for (const { p, b, cost, sub } of R) { const lock = !s.sandbox && p.unlock > s.milestone, on = !!L.pol[p.key]; attr(b, 'aria-checked', String(on)); cls(b, 'lock', lock); attr(b, 'aria-disabled', String(lock || !on && n >= q)); txt(sub, lock ? `升格成「${MILESTONES[p.unlock].name}」才能推行` : p.good + (p.bad ? `；${p.bad}` : '')); txt(cost, lock ? '' : `每月 ${cash(s.polCost(p.key))}`) } } }

  /* ---- 成就 ---- */
  function medalTab(box) { const head = el('p.note'), grid = el('ul.medals'); add(box, [head, grid]); let sig = ''; return () => { const A = life().ach, k = Object.keys(A).join(); if (k === sig && grid.firstChild) return; sig = k; const n = BADGES.filter(b => A[b.key] != null).length; txt(head, `拿到 ${n} / ${BADGES.length} 個`); const L = [...BADGES].sort((a, b) => (A[b.key] != null) - (A[a.key] != null)); grid.replaceChildren(...L.map(b => { const d = A[b.key], y = d != null && ymd(d); return el('li' + (y ? '.on' : ''), 0, el('span.md', 0, icon(y ? 'medal' : 'lock', y ? 26 : 20)), el('b', 0, b.name), el('small', 0, b.desc), y && el('em', 0, `第 ${y[0]} 年 ${y[1]} 月`)) })) } }

  const TABS = { mail: ['信箱', mailTab], rule: ['政策', ruleTab], mega: ['大建設', (box, o) => U.mega.tab(box, o)], medal: ['成就', medalTab] }; let tab = 'mail';
  P.office = { title: '市長室', ico: 'mail', build(body, foot, o, to) {
    if (TABS[to]) tab = to; let fresh = null; const box = el('div', { style: 'padding-top:.75rem' }), seg = el('div.seg', { role: 'tablist', 'aria-label': '市長室' }, Object.entries(TABS).map(([k, [t]]) => el('button#office-' + k, { role: 'tab', onclick: () => { if (tab == k) return; tab = k; audio.play('tick'); show() } }, t)));
    function show() { for (const b of seg.children) attr(b, 'aria-selected', String(b.id == 'office-' + tab)); box.replaceChildren(); body.scrollTop = 0; fresh = TABS[tab][1](box, { fresh: () => fresh?.() }); fresh() } add(body, [seg, box]); show(); return () => fresh?.() } };

  /* ---- 按鈕上的數字、畫面上方的通知卡 ---- */
  const count = el('span.n', { hidden: true }), button = el('button.board#q-office', { 'aria-label': '市長室', onclick: () => { if (S.pane?.k == 'office') return closePane(); openPane('office', sim().card || life().mail.some(m => m.st < 2 || m.new) ? 'mail' : tab) } }, icon('mail'), el('span.t', 0, '市長室'), count);
  function draw() {
    const s = sim(), L = s.life, c = s.card, n = L.mail.filter(m => m.st == 0 || m.new).length + (c ? 1 : 0); count.hidden = !n; txt(count, n > 9 ? '9+' : n); cls(count, 'hot', !!c && (c.id == 'typhoon' || c.left < 12)); button.classList.toggle('idle', !n);
    const id = c && !S.away && S.pane?.k != 'office' ? c.id + L.card.a : ''; if (!id || shut == id) { chip?.remove(); chip = null; return }
    if (chip?._id != id) { chip?.remove(); const left = el('small'); chip = el('div.askc.board' + (c.id == 'typhoon' ? '.warn' : ''), { role: 'status' }, icon(c.ico), el('p', 0, el('b', 0, c.title), left), el('button.go#ask-go', { onclick: decide }, '決定'), el('button.x#ask-x', { 'aria-label': '晚點再說', ico: 'x', onclick: () => { shut = id; audio.play('tock'); draw() } })); chip._id = id; chip._l = left; hud.feed.append(chip); if (heard != id) { heard = id; audio.play('ask') } } txt(chip._l, `${c.from}・還有 ${c.left} 天`) }
  function badges() { gt = 0; const n = got.length, b = BADGES.find(q => q.key == got[0]); got = []; if (S.away || !n || !b) return; audio.play(n > 1 ? 'done' : 'done'); toast({ level: 'good', ico: 'medal', text: n > 1 ? `一次拿到 ${n} 個成就` : `得到成就「${b.name}」：${b.desc}`, act: ['看看', () => openPane('office', 'medal')], ms: 7000, again: true }) }

  function bind(s, q) {
    s.on('mail', q(({ m, done }) => { draw(); if (S.away || !m) return; const v = s.mailView(m); if (done) { audio.play('coin'); toast({ level: 'good', ico: 'mail', text: `${v.who}：「${v.thanks}」`, act: ['看信', () => letter(m)], ms: 7000, again: true }) } else { audio.play('page'); toast({ level: 'info', ico: 'mail', text: `${v.who}寫信來了`, act: ['看信', () => letter(m)], ms: 7000, again: true }) } }));
    s.on('card', q(d => { shut = ''; draw(); if (S.away || !d.auto || d.done === undefined) return; const c = CARDS[d.id], o = c?.o[d.done]; if (o) toast({ level: 'info', ico: c.ico, text: `${typeof c.title == 'string' ? c.title.replace(/[？?]$/, '') : '颱風警報'}：${o.t}` }) }));
    s.on('badge', q(({ key }) => { if (S.away) return; got.push(key); if (!gt) gt = setTimeout(badges, 900) }));
    s.on('sky', q(d => { if (S.away) return; if (d.k == 'warn' && api.speed > 1) { setSpeed(1); toast({ level: 'warn', ico: 'typhoon', text: '颱風警報，先放慢速度', again: true }) } }));
    // 換季：每一季第一次遇到時說一聲，之後不再打擾
    s.on('month', q(() => { const m = s.sky.month, t = TURN[m]; if (!t || S.away || (settings.sea | 0) & 1 << m) return; settings.sea |= 1 << m; keep(); toast({ level: 'info', ico: t[0], text: t[1], ms: 7000 }) }));
    s.on('fest', q(f => { if (S.away) return; if (f.k == 'temple' || f.k == 'parade') { const why = U.parade(f.k == 'temple' ? 3 : 1, f.k == 'temple'); if (why == 'rain') return toast({ level: 'info', ico: 'rain', text: '雨太大，繞境等雨小了再出發', ms: 9000 }); if (!why) return toast({ level: 'good', ico: 'park', text: f.k == 'temple' ? '繞境開始了，廟前放起了煙火' : '繞境隊伍從廟口出發了', act: ['去看', () => { if (S.layer) U.setUserLayer(null); world.watchParade?.(); audio.play('whoosh') }], ms: 14000, again: true }); if (f.k == 'parade') return } const p = world.fest?.(f); if (f.k != 'amuse' && f.k != 'stadium') audio.fest?.(f.k == 'boat' ? 'temple' : f.k); else if (f.k == 'stadium') for (const t of [600, 6200]) setTimeout(() => audio.once?.('cheer'), t); if (p) toast({ level: 'good', ico: 'star', text: { year: '跨年煙火開始了！', lamp: '元宵節快樂，天燈升空了', boat: '龍舟賽要開始了！', temple: '廟前放起了煙火', amuse: '遊樂園的夜間遊行開始了', stadium: '冠軍戰結束，球場放起了煙火' }[f.k] || '放煙火了', act: ['去看', () => { if (f.k != 'boat' || !world.watchBoats?.()) world.focus?.(p.x, p.z, p.d || 520); audio.play('whoosh') }], ms: 14000, again: true }) })) }

  /* ---- 上方日期旁的天氣 ---- */
  let hs = ''; function hudSky(iconBox, text) { const s = sim(), k = s.sky, t = s.wx.ty, wait = t && s.day < t.at, h = world.hour, night = h >= 0 && (h < 5.6 || h > 18.6), n = wait ? 'typhoon' : skyIcon(k.k, night), g = n + (wait ? 1 : 0); if (g != hs) { hs = g; iconBox.innerHTML = ico(n, 18); iconBox.dataset.k = wait ? 'typhoon' : k.k } txt(text, wait ? `${t.at - s.day} 天後` : `${k.temp}° ${BRIEF[k.k]}`); cls(text, 'dn', !!wait) }
  function skyHint() { const s = sim(), k = s.sky, t = s.wx.ty; return { t: `${k.name}　${k.temp}°`, d: t && s.day < t.at ? `颱風${t.name}大約 ${t.at - s.day} 天後最接近` : '點開看預報和城市統計', rows: s.forecast(4).slice(1).map(q => [q.name, span(q.from, q.to), q.k == 'typhoon' ? 'dn' : '']) } }
  return { bind, draw, button, letter, decide, hudSky, skyHint, reset() { shut = ''; got = []; hs = ''; chip?.remove(); chip = null; draw() } } }
