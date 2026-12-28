// 挑戰的介面：關卡清單、任務說明、畫面上方的小牌子、進度面板、過關和沒過關。規則和關卡表在 sim-quest.js。
import { QUESTS, QUEST, METRIC, MEDAL, HOLD, BROKE } from './sim-quest.js';
import { el, add, txt, cls, css, attr, settings, keep, calm } from './ui-kit.js';
import { ico } from './ui-icons.js';

const icon = (n, s = 24) => el('span', { html: ico(n, s), style: 'display:contents' }), pic = (id, lazy) => el('img', { src: `img/quest-${id}.jpg`, alt: '', loading: lazy ? 'lazy' : null, draggable: 'false' });
const left = d => d >= 60 ? `${Math.ceil(d / 30)} 個月` : `${Math.max(0, d)} 天`, took = d => d < 30 ? `${d} 天` : `${Math.floor(d / 30)} 個月` + (d % 30 ? `又 ${d % 30} 天` : '');
const medal = (m, s = 22) => el('span.qm' + (m ? '.m' + m : ''), { role: 'img', 'aria-label': m ? MEDAL[m] : '還沒過關' }, icon('medal', s)), hard = n => el('span.qdots', { role: 'img', 'aria-label': `難度 ${n}，最高 5` }, [1, 2, 3, 4, 5].map(i => el('i' + (i <= n ? '.on' : ''))));
const want = g => { const m = METRIC[g.k]; return m.t(g.v) + (m.down ? '' : ' 以上') };
// 沒過關的說法：先說發生什麼事，不怪人
const SORRY = { time: ['時間到了', '這次還差一點，不過城市已經比你接手的時候好了。', '沒關係，多試幾次就熟了。先看看差在哪裡。'], debt: ['市庫撐不下去了', `市庫透支了 ${BROKE} 天，縣府先把帳接過去管。`], gale: ['颱風夜，很多人家裡沒電', '颱風走了，大家都平安，只是點了好幾天蠟燭。'] };

export function createQuestUI(U, { S, api, audio, world, hud, go, toast, openPane, closePane, dialog }) {
  const sim = () => U.sim, best = () => settings.quest ||= {}; let told = 0, tips = 0, wait = null, drawn = 0;

  /* ---- 獎牌：記在設定裡，有雲端就多放一份 ---- */
  function record(id, m, d) { const b = best()[id]; if (!b || m < b[0] || m === b[0] && d < b[1]) { best()[id] = [m, d]; keep(); sync() } return b }
  function sync() { api.medals?.(best()).then(m => { if (m && JSON.stringify(m) !== JSON.stringify(settings.quest)) { settings.quest = m; keep() } }).catch(() => { }) }

  /* ---- 關卡清單 ---- */
  function list() {
    const R = best(), n = QUESTS.filter(q => R[q.id]).length; sync();
    const d = dialog({ title: '挑戰', width: 960, body: [el('p.note', 0, n ? `過了 ${n} / ${QUESTS.length} 關。想先玩哪一關都可以。` : '每座城市都有自己的難題。期限內達成目標就過關，越快獎牌越好。想先玩哪一關都可以。'),
      el('div.qs', 0, QUESTS.map((q, i) => el('button.mg.qc#quest-' + q.id, { onclick: () => { audio.play('page'); d.close(); brief(q.id) } }, pic(q.id, i > 3), el('span.mg-tag', 0, `第 ${i + 1} 關`, hard(q.lv)), medal(R[q.id]?.[0]), el('span.mg-n', 0, el('b', 0, q.name), el('small', 0, q.say)))))] }) }

  /* ---- 任務說明 ---- */
  const goalRows = q => el('ul.qg', 0, q.goals.map(g => { const m = METRIC[g.k]; return el('li', 0, icon(m.ico), el('span', 0, m.name), el('b', 0, want(g))) })), dayRows = q => el('ul.qd', { 'aria-label': '期限' }, q.days.map((v, i) => el('li', 0, medal(i + 1, 20), el('b', 0, `${v / 30} 個月`), el('small', 0, i < 2 ? `內拿${MEDAL[i + 1]}` : '是最後期限'))));
  function brief(id) {
    const q = QUEST[id], b = best()[id], mine = !S.away && !api.isDemo && !sim().quest && sim().stats.pop > 0;
    const d = dialog({ title: q.name, width: 520, body: el('div.qb', 0, el('div', 0, el('div.mg-ph', 0, pic(id), el('span.mg-tag', 0, q.town, hard(q.lv))), el('p.say', 0, q.brief)), el('div', 0, el('h3.qh', 0, '目標'), goalRows(q), el('h3.qh', 0, '期限'), dayRows(q), b ? el('p.note', 0, `你的紀錄：${MEDAL[b[0]]}，${took(b[1])}`) : null, mine ? el('p.note', 0, '目前的城市會先自動存好。') : null)),
      foot: [el('button.btn#quest-back', { onclick: () => { audio.play('tock'); d.close(); list() } }, '看別關'), el('button.btn.main#quest-go', { onclick: () => begin(id, d) }, icon('play'), '開始')], focus: () => document.getElementById('quest-go') }) }
  async function begin(id, d) { d?.close(); audio.play('fanfare'); const ok = await api.startQuest(id); if (!ok) return toast({ level: 'warn', text: '這一關沒有載到，請再試一次', again: true }); if (!api.speed) toast({ level: 'info', ico: 'pause', text: '時間先停著，看完城市再按播放', ms: 9000, again: true }) }

  /* ---- 畫面上方的小牌子：剩多久、每一項到哪裡 ---- */
  const time = el('b'), bar = el('button.qbar.plate#quest-bar', { onclick: () => S.pane?.k == 'quest' ? closePane() : openPane('quest') }, el('span.qt', 0, el('small', 0, '還剩'), time)); let cells = [], of = null;
  function draw(now) {
    const q = sim().quest; if (!q || q.end || S.away) { if (bar.isConnected) bar.remove(); of = null; return } const t = performance.now(); if (!now && of === q && t - drawn < 450 && bar.isConnected) return; drawn = t; const v = sim().questView();
    if (of !== q) { of = q; tips = 0; cells = v.goals.map(g => { const c = { ic: el('span.qi'), n: el('b'), t: el('small', 0, g.short), g: el('i') }; c.e = el('span.qc1', 0, el('span.ql', 0, c.ic, c.t), el('span.qn', 0, c.n, el('small', 0, ' / ' + g.need)), c.g); return c }); bar.replaceChildren(bar.firstChild, ...cells.map(c => c.e)); cls(bar, 'tri', cells.length > 2); told = sim().day }
    if (!bar.isConnected) hud.feed.prepend(bar);
    // 全部達成以後改成倒數：再穩住幾天
    const near = v.ok && v.hold; txt(bar.firstChild.firstChild, near ? '再穩住' : '還剩'); txt(time, near ? `${HOLD - v.hold} 天` : left(v.left)); cls(bar, 'win', near); cls(bar, 'late', !near && v.left < 60); attr(bar, 'aria-label', `挑戰「${v.Q.name}」，還剩 ${left(v.left)}，${v.goals.map(g => g.name + g.text + (g.ok ? '，達成' : '')).join('，')}`);
    v.goals.forEach((g, i) => { const c = cells[i], k = g.ok ? 'check' : g.ico; if (c.k !== k) { c.k = k; c.ic.innerHTML = ico(k, 16) } txt(c.n, g.text); cls(c.e, 'ok', g.ok); css(c.g, '--p', String(Math.round((g.wait ? 0 : g.p) * 100))) });
    if (v.stuck && sim().day - told > 60 && !S.pane) { told = sim().day; toast({ level: 'info', ico: 'info', text: '卡住了嗎？看一個提示', act: ['看提示', () => { tips = Math.max(1, tips); openPane('quest') }], ms: 12000, again: true }) } }

  /* ---- 進度面板 ---- */
  U.panels.quest = { title: '挑戰', ico: 'medal', build(body, foot, o) {
    const v0 = sim().questView(); if (!v0 || v0.q.end) { body.append(el('p.note', 0, '目前沒有在玩挑戰。')); return null } const Q = v0.Q; o.title(Q.name);
    const rows = v0.goals.map(g => { const r = { ic: el('span.qi'), n: el('b'), g: el('span.gauge', 0, el('i')), w: el('small') }; r.e = el('li', 0, r.ic, el('span', 0, g.name, r.w), el('span.qv', 0, r.n, ' / ' + g.need), r.g); return r }), say = el('p.qsay'), line = el('div.qline', { 'aria-hidden': 'true' }, el('i'), Q.days.map((d, i) => el('span', { style: `left:${d / Q.days[2] * 100}%` }, medal(i + 1, 16)))), rest = el('p.note'), hint = el('div.qtips'), more = el('button.btn.wide#quest-tip', { onclick: () => { tips++; audio.play('page'); o.fresh() } }, icon('info'), el('span'));
    add(body, [el('ul.qrows', 0, rows.map(r => r.e)), say, el('h3', 0, '時間'), line, rest, el('h3', 0, '可以怎麼做'), hint, more]); foot.hidden = false;
    add(foot, [el('button.btn#quest-quit', { onclick: () => ask('不玩這一關了？', '挑戰會結束，這座城市留著給你慢慢蓋。', '結束挑戰', () => { sim().quitQuest(); closePane(true); draw(1) }) }, '結束挑戰'), el('button.btn#quest-again', { onclick: () => ask('從頭再來一次？', '會回到這一關剛開始的樣子。', '重新開始', () => { closePane(true); begin(Q.id) }) }, icon('rotate', 20), '重來')]);
    return () => { const v = sim().questView(); if (!v || v.q.end) return; v.goals.forEach((g, i) => { const r = rows[i], k = g.ok ? 'check' : g.ico; if (r.k !== k) { r.k = k; r.ic.innerHTML = ico(k, 20) } txt(r.n, g.text); cls(r.e, 'ok', g.ok); css(r.g.firstChild, '--p', String(Math.round(g.p * 100))); txt(r.w, g.k == 'gale' ? v.q.done ? '颱風走了，這就是結果' : v.q.n ? '颱風來了，正在算' : '照現在的電廠估的' : '') });
      txt(say, v.ok ? `全部達成了！再穩住 ${HOLD - v.hold} 天就過關。` : v.red ? `市庫透支 ${v.red} 天了，滿 ${BROKE} 天就會結束。` : ''); say.hidden = !say._t; cls(say, 'bad', !v.ok && !!v.red); css(line.firstChild, '--p', String(Math.min(100, v.used / Q.days[2] * 100)));
      txt(rest, `已經過了 ${took(v.used)}，還剩 ${left(v.left)}。` + (v.next < 3 ? `再 ${left(v.lead)}內過關是${MEDAL[v.next]}。` : '')); if (hint._n !== tips) { hint._n = tips; hint.replaceChildren(...Q.tips.slice(0, tips).map(t => el('p.mg-hint', 0, icon('info', 20), el('span', { style: 'flex:1' }, t)))) } more.hidden = tips >= Q.tips.length; txt(more.lastChild, tips ? '再給一個提示' : '給我一個提示') } } };
  function ask(t, s, yes, f) { audio.play('ask'); const d = dialog({ title: t, width: 420, body: el('p', 0, s), foot: [el('button.btn', { onclick: () => { audio.play('tock'); d.close() } }, '先不要'), el('button.btn.main#quest-yes', { onclick: () => { d.close(); f() } }, yes)], focus: () => document.getElementById('quest-yes') }) }

  /* ---- 過關：紙片、獎牌、滿天煙火 ---- */
  function win() {
    const v = sim().questView(), { Q, q } = v, m = q.medal, had = record(Q.id, m, v.used), next = QUESTS[QUESTS.indexOf(Q) + 1]; closePane(true); audio.play('fanfare'); const auto = settings.time == null || settings.time === 'auto', h = world.hour; if (auto && h < 18.8 && h > 4) world.setTime?.('auto', 19.6); setTimeout(() => world.fest?.({ k: 'mega', size: 2 }), 900);
    const bits = calm() ? [] : Array.from({ length: 30 }, (_, k) => el('i.bit', { style: `left:${(k * 37) % 100}%;animation-delay:${(k % 9) * .11}s;background:${['#d33a1e', '#f1c232', '#0b4a9c', '#fff'][k % 4]}` }));
    const d = dialog({ title: '過關了！', live: true, width: 480, body: el('div.party.mg-done.qwin', 0, bits, el('div.mg-ph', 0, pic(Q.id)), medal(m, 60), el('div.title-sign', 0, el('b', 0, MEDAL[m]), el('span', 0, `${Q.town}・${Q.name}`)), el('p.gift', 0, `花了 ${took(v.used)}`), el('p.note', 0, had && (m < had[0] || m === had[0] && v.used < had[1]) ? `比上次的${MEDAL[had[0]]}、${took(had[1])}更好！` : m > 1 ? `${Q.days[m - 2] / 30} 個月內過關，就能拿${MEDAL[m - 1]}。` : '這座城市交給你，大家都很放心。')),
      foot: [el('button.btn#quest-stay', { onclick: () => d.close() }, '留下來繼續玩'), el('button.btn.main#quest-next', { onclick: () => { d.close(); next ? brief(next.id) : list() } }, next ? '下一關' : '看所有挑戰')], focus: () => document.getElementById('quest-next') }) }

  /* ---- 沒過關：說清楚差哪裡，給一句建議 ---- */
  function lose() {
    const v = sim().questView(), { Q, q } = v, [t, s0, s1] = SORRY[q.why] || SORRY.time, s = s1 && q.best < v.goals.length * .6 ? s1 : s0; closePane(true); audio.play('ask');
    const d = dialog({ title: t, width: 480, body: [el('p.say', 0, s), el('ul.qrows', 0, v.goals.map(g => el('li' + (g.ok ? '.ok' : ''), 0, el('span.qi', { html: ico(g.ok ? 'check' : g.ico, 20) }), el('span', 0, g.name), el('span.qv', 0, el('b', 0, g.text), ' / ' + g.need), el('span.gauge', 0, el('i', { style: `--p:${Math.round(g.p * 100)}` }))))), el('p.mg-hint', 0, icon('info', 20), el('span', { style: 'flex:1' }, Q.again))],
      foot: [el('button.btn#quest-keep', { onclick: () => d.close() }, '留著這座城市'), el('button.btn.main#quest-retry', { onclick: () => begin(Q.id, d) }, icon('rotate'), '再試一次')], focus: () => document.getElementById('quest-retry') }) }
  const finish = k => { if (S.away) return; if (S.cam) return void (wait = k); draw(1); k == 'win' ? win() : lose() }; // 拍照、逛街的時候等離開了再說

  function bind(s, q) {
    if (s.quest?.end === 'win' && s.quest.medal) record(s.quest.id, s.quest.medal, s.quest.day - s.quest.at); // 換了裝置，獎牌從存檔補回來
    s.on('quest', q(d => { if (d.k == 'win' || d.k == 'lose') return void setTimeout(() => sim() === s && finish(d.k), 0); if (S.away) return; if (d.k == 'goal') { audio.play('done'); draw(1); toast({ level: 'good', ico: 'check', text: `達成目標：${d.g.name} ${d.g.need}`, again: true }) } else if (d.k == 'red') { audio.play('alert'); toast({ level: 'bad', ico: 'money', text: `市庫透支了，${d.left} 天內要補回來`, act: ['看預算', () => openPane('budget')], ms: 9000, again: true }) } })) }
  return { list, brief, begin, bind, draw, get on() { return !!sim().quest && !sim().quest.end }, back() { const k = wait; wait = null; if (k) finish(k) }, reset() { wait = null; bar.remove(); of = null; drawn = 0 } } }
