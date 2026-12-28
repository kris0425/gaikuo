// 逛街的畫面：搖桿、按鈕、鍵盤滑鼠、旁邊是什麼店的小卡、換造型、拍照。人和鏡頭怎麼動在 world-walk.js。
// 手機：左手推搖桿（手指放哪裡，搖桿就在哪裡）、右手滑動轉頭；按鈕排在右下角的弧線上。按著按鈕滑動算轉頭，放開不會誤觸。
import { CAT, FARMS, rng } from './data.js';
import { el, txt, cls, css, attr, thumb, clamp, calm } from './ui-kit.js';
import { ico } from './ui-icons.js';
import { cardOf, idOf } from './ui-deck.js';
import { PROP } from './models-props.js';
import { bake, outfit } from './models-people.js';
import { WHO } from './world-walk.js';

// 選造型用的小圖：每個人擺一個輕鬆走路的樣子
for (const [n] of WHO) PROP['who_' + n] ||= k => bake(k, n, { hip: .16, knee: .06, sho: .2, elb: .3, spread: .1 }, { ...outfit(n, rng(.37)), s: 1 }, [0, 0, 0], .5);
const SAY = { bank: ['水岸步道', '沿著水邊的木棧道，走累了有長椅，也看得到對岸。'], br: ['橋上', '風大一點。停下來看看水，再走過去。'], hill: ['山上的林子', '樹很密，慢慢走。'], trail: ['登山步道', '一階一階往上走，慢慢來。跟著路走就會到山頂。'], hut: ['半路的涼亭', '坐下來喝口水、吹吹風，再往上走。'], peak: ['山頂', '走到最高的地方了。旁邊那根小石柱是三角點，記得拍照。'], stop: '搭上去就能到城市的另一頭。' };
// 站在哪裡能搭什麼
const GO = { bus: ['bus', '公車'], hub: ['bus', '公車'], ferry: ['ferry', '渡輪'], gondola: ['gondola', '纜車'], wheel: ['wheel', '摩天輪'], amuse: ['amuse', '雲霄飛車'], zoo: ['zoo', '小火車'] }, RAIL = [['mrt', '捷運'], ['tra', '火車']], SIT = { gondola: '坐穩了，慢慢看風景。要下車就按鈴，到站再下', wheel: '轉到最高的地方看得最遠', amuse: '坐穩了', zoo: '小火車繞園一圈' };
const DEAD = .13, PULL = 1.5; // 搖桿：推多少才算數；拖出去多遠底座就跟著走

export function createWalkUI(U, C) {
  const { S, api, audio, world, root } = C, icon = (n, s = 24) => el('span', { html: ico(n, s), style: 'display:contents' }), canvas = document.getElementById('view'), html = document.documentElement, W = () => world.walk, photo = () => U.photo;
  const K = new Set; let box = null, V = {}, old = null, who = 'man', stick = null, looks = null, t1 = 0, sayT = 0, busy = false, want = '', wantT = 0, shown = '', run = false, told = 0, toldCar = 0, lock = false, still = 0;

  /* ---------- 畫面 ---------- */
  const btn = (id, c, label, i, k, fn) => press(el('button.wa' + c + '#' + id, { 'aria-label': label }, icon(i, 26), el('b', 0, label), el('kbd', { 'aria-hidden': 'true' }, k)), fn);
  // 手指：放開的那一下才算按，另一隻手正推著搖桿也按得到（瀏覽器這時候不會送 click）；按著滑出去就當成轉頭。滑鼠和鍵盤照平常的 click
  function press(b, fn) {
    let d = null; b.addEventListener('click', e => { if (e.pointerType == 'touch' || e.pointerType == 'pen') return; fn(); if (e.detail) b.blur() /* 按過就放掉，空白鍵才會是快門 */ }); b.addEventListener('pointerdown', e => { if (e.pointerType != 'mouse') d = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false } });
    b.addEventListener('pointermove', e => { if (!d || e.pointerId != d.id) return; const x = e.clientX - d.x, y = e.clientY - d.y; if (!d.on && Math.hypot(x, y) < 14) return; d.on = true; d.x = e.clientX; d.y = e.clientY; turn(x, y, .0056) }); b.addEventListener('pointerup', e => { const q = d; if (q?.id != e.pointerId) return; d = null; if (!q.on) fn() }); b.addEventListener('pointercancel', e => { if (d?.id == e.pointerId) d = null });
    b.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault() }, { passive: false }); return b }
  function build() {
    V = {}; const pad = V.pad = el('div.wp', { 'aria-hidden': 'true' });
    V.run = btn('walk-run', '.run', '跑', 'run', 'Shift', () => { if (W().ride) return; run = !run; audio.play('tick'); mark() }); for (const [k, v] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false], ['lostpointercapture', false]]) V.run.addEventListener(k, e => { if (W().ride) V.brake = v && !e.button });
    V.ride = btn('walk-ride', '.ride', '騎車', 'moto', 'F', () => ride()); V.car = btn('walk-car', '.car', '開車', 'car', 'R', () => drive()); V.eye = btn('walk-eye', '.eye', '視角', 'eye', 'V', () => eye());
    box = el('section.cam.walk#walk', { 'aria-label': '逛街' }, pad, V.joy = el('div.wj', 0, el('i')), V.dark = el('i.dk'), V.label = el('div.cl', { role: 'status' }), V.card = el('div.wc', { role: 'status', hidden: true }, V.ct = el('b'), V.cs = el('small'), V.cp = el('p')),
      press(el('button.cx#walk-x', { 'aria-label': '離開逛街' }, icon('x')), () => close()),
      el('div.wt', 0, V.album = press(el('button.wi.ab#walk-album', { 'aria-label': '相簿', hidden: true }, V.num = el('b')), () => book()), V.who = press(el('button.wi#walk-who', { 'aria-label': '換造型', 'aria-expanded': 'false' }, icon('shirt')), () => people()), press(el('button.wi#walk-shoot', { 'aria-label': '拍照' }, icon('cam')), () => shoot())),
      V.hop = press(el('button.wh#walk-hop', { hidden: true }, V.hi = icon('transit', 24), V.ht = el('b')), () => hop()), el('div.wb', 0, V.eye, V.car, V.ride, V.run));
    root.insertBefore(box, C.layerTop); pads(pad); album(); mark(); rest() }
  const say = (t, ms = 3600) => { V.say = t; sayT = ms / 1000; label() };
  function label() { const w = W(); let t = V.say || ''; if (!t && w.ride) t = `時速 ${Math.round((w.P.kmh || 0) / 1.3)} 公里`; /* 人和車放大了 1.3 倍，速度換算回來 */ if (!t && w.aboard) { const i = world.shot.info(); t = i ? `${i.name}　${i.up != null ? '離地 ' + i.up + ' 公尺' : i.kmh > 1 ? '時速 ' + i.kmh + ' 公里' : '停車中'}` : '' } txt(V.label, t); cls(V.label, 'on', !!t) }
  function mark() { const w = W(), r = w.ride, k = w.kid, c = w.car; cls(box, 'driving', c); cls(box, 'riding', r && !c); attr(V.who, 'aria-label', c ? '換車' : '換造型'); { const i = c ? 'car' : 'shirt'; if (V.who._i != i) { V.who._i = i; V.who.innerHTML = ico(i, 24) } } const set = (b, i, t, key) => { const q = i + t; if (b._q == q) return; b._q = q; b.replaceChildren(icon(i, 26), el('b', 0, t), el('kbd', { 'aria-hidden': 'true' }, key)); attr(b, 'aria-label', t) }; set(V.ride, k ? 'bike' : 'moto', r ? '下車' : k ? '騎單車' : '騎車', 'F'); set(V.car, 'car', c ? '下車' : '開車', 'R'); attr(V.car, 'aria-pressed', String(c)); set(V.run, r ? 'brake' : 'run', r ? '煞車' : '跑', r ? 'S' : 'Shift'); attr(V.run, 'aria-pressed', r ? null : String(run)); attr(V.ride, 'aria-pressed', String(r)); attr(V.eye, 'aria-pressed', String(w.V.eye)) }
  /* ---------- 搭車 ---------- */
  const seat = q => { if (!q) return null; if (q.k[0] == 's') { const s = C.sim.stops.find(s => 's' + s.id == q.k); return s && RAIL[s.k] } return q.b && q.b.progress >= 1 && q.b.on !== false ? GO[q.b.type] : null };
  function hops() { const w = W(), a = w.aboard, g = a ? null : seat(w.place), on = !!a || !!g && !w.ride && !w.busy && !!world.shot.nearest(g[0], w.P.x, w.P.z), t = a ? a.bell ? a.k == 'ferry' ? '靠岸就下船' : '到站就下車' : a.k == 'ferry' ? '下船' : a.k == 'wheel' ? '下來' : '下車' : g ? '搭' + g[1] : ''; V.hop.hidden = !on; cls(box, 'hop', on && !a); if (on && V.hop._t != t) { V.hop._t = t; V.hi.innerHTML = ico(a ? 'walk' : g[0] == 'wheel' || g[0] == 'amuse' ? 'star' : 'transit', 24); txt(V.ht, t); cls(V.hop, 'wait', !!a?.bell); V.hop.disabled = !!a?.bell } V.goes = g }
  async function hop() { const w = W(); if (busy) return; if (w.aboard) { audio.play('ask'); w.bell(); return hops() } const g = V.goes; if (!g) return; busy = true; audio.play('whoosh'); cls(V.dark, 'on', true); await new Promise(r => setTimeout(r, calm() ? 0 : 260)); const ok = box && w.board(g[0]); busy = false; if (!box) return; cls(V.dark, 'on', false); if (!ok) { audio.play('no'); return say(`現在沒有${g[1]}，等一下再來`) } stick = null; joy(); cls(box, 'aboard', true); shown = want = ''; cls(V.card, 'on', false); say(SIT[g[0]] || (S.touch ? '滑動看風景，要下車就按鈴' : '拖曳看風景，要下車就按鈴'), 4600); hops() }
  function off() { cls(box, 'aboard', false); audio.play('tock'); W().landed = ''; cls(V.dark, 'on', true); setTimeout(() => V.dark && cls(V.dark, 'on', false), 60); run = false; mark(); say(''); hops() }
  function album() { const s = photo().shots.at(-1); V.album.hidden = !s; if (s) { css(V.album, 'background-image', `url(${s.url})`); txt(V.num, photo().shots.length) } }

  /* ---------- 旁邊是什麼 ---------- */
  function about(q) {
    if (!q) return null; if (q.farm) return [FARMS[q.farm].name, '', FARMS[q.farm].desc]; if (q.x === undefined) return [q.name || SAY[q.k][0], q.y ? `海拔 ${q.y} 公尺` : '', SAY[q.k][1]]; const i = C.sim.inspect(q.x, q.z), b = i.b; if (!i.title) return null; if (!b) return [i.title, i.sub, SAY.stop];
    if (b.progress < 1) return [i.title, '施工中', '還在蓋，過一陣子再來看。']; const bad = i.problems.find(t => /廢棄|失火|火/.test(t)); return [i.title, b.kind == 'svc' ? i.sub : i.sub.split('・')[0], bad || (b.kind == 'svc' ? CAT[b.type]?.desc : cardOf(idOf(b))?.say) || ''] }
  function place(dt) { if (W().landed) off(); hops(); if (W().busy || W().aboard) return; const q = W().car && W().P.v > 5 ? null : W().place, k = q?.k || ''; { const m = W().my; if (m.red) { m.red = 0; say('剛剛是紅燈，下次停一下', 2600) } } if (k != want) { want = k; wantT = k ? .3 : 1.1 } if (want == shown || (wantT -= dt) > 0) return; shown = want; let a = null; try { a = about(q) } catch (e) { console.error('旁邊是什麼', e) } if (a) { txt(V.ct, a[0]); txt(V.cs, a[1]); txt(V.cp, a[2]); V.card.hidden = false } cls(V.card, 'on', !!a) }

  /* ---------- 手指與滑鼠 ---------- */
  const turn = (x, y, k) => { if (!photo().booked) W().turn(x * k, y * k * .8) };
  function joy() { const r = V.r; css(V.joy, 'transform', `translate(${stick ? stick.x : V.jx}px,${stick ? stick.y : V.jy}px)`); css(V.joy.firstChild, 'transform', stick ? `translate(${clamp(stick.dx, -1, 1) * r}px,${clamp(stick.dy, -1, 1) * r}px)` : 'none'); cls(V.joy, 'on', !!stick) }
  function rest() { const u = parseFloat(getComputedStyle(html).fontSize) || 16, cs = getComputedStyle(V.pad); V.r = 3.1 * u; V.jx = 5.6 * u + (parseFloat(cs.paddingLeft) || 0); V.jy = innerHeight - 6.4 * u - (parseFloat(cs.paddingBottom) || 0); V.iw = innerWidth; V.ih = innerHeight; W().low = innerHeight < 520; /* 矮的畫面：人往上移一點，不要被小卡擋到 */ joy() }
  const mine = (x, y) => x < innerWidth * (innerWidth > innerHeight ? .42 : .5) && y > innerHeight * (innerWidth > innerHeight ? .22 : .45); // 左下這一塊是搖桿，其他地方都是轉頭
  function pads(p) {
    p.addEventListener('pointerdown', e => {
      e.preventDefault(); if (W().busy) W().skip(); /* 俯衝到一半點一下：直接到街上 */ try { p.setPointerCapture(e.pointerId) } catch { } if (V.panel) people(false); if (e.pointerType != 'mouse' && !stick && !W().aboard && mine(e.clientX, e.clientY)) { stick = { id: e.pointerId, x: clamp(e.clientX, V.r + 12, innerWidth), y: clamp(e.clientY, 0, innerHeight - V.r - 12), dx: 0, dy: 0 }; drag(e); return }
      if (!looks) looks = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: e.timeStamp, m: e.pointerType == 'mouse' }; cls(p, 'held', true) });
    const drag = e => { let x = (e.clientX - stick.x) / V.r, y = (e.clientY - stick.y) / V.r; const l = Math.hypot(x, y); if (l > PULL) { const k = (l - PULL) / l * V.r; stick.x += x * k; stick.y += y * k; x *= PULL / l; y *= PULL / l } const m = Math.min(1, l) / Math.max(l, 1e-3); stick.dx = x * m; stick.dy = y * m; joy() };
    p.addEventListener('pointermove', e => { if (stick?.id == e.pointerId) return drag(e); if (lock) return; if (looks?.id != e.pointerId) return; turn(e.clientX - looks.x, e.clientY - looks.y, looks.m ? .0042 : .0056); looks.x = e.clientX; looks.y = e.clientY });
    const up = e => { if (stick?.id == e.pointerId) { stick = null; joy() } if (looks?.id == e.pointerId) { if (looks.m && e.type == 'pointerup' && Math.hypot(e.clientX - looks.sx, e.clientY - looks.sy) < 5 && e.timeStamp - looks.t < 350) hold(); looks = null; cls(p, 'held', false) } }; for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) p.addEventListener(k, up);
    for (const k of ['contextmenu', 'dragstart', 'selectstart']) p.addEventListener(k, e => e.preventDefault()); for (const k of ['touchstart', 'touchmove', 'touchend']) p.addEventListener(k, e => { if (e.cancelable) e.preventDefault() }, { passive: false }); /* 雙指、連點都不縮放 */
    p.addEventListener('wheel', e => { e.preventDefault(); W().zoom(Math.exp(clamp(e.deltaY * (e.deltaMode == 1 ? 30 : 1), -240, 240) * .0012)) }, { passive: false }) }
  // 電腦：點一下畫面把滑鼠鎖住，之後移動滑鼠就能轉頭；Esc 放開
  function hold() { if (lock || !V.pad.requestPointerLock) return; try { V.pad.requestPointerLock()?.catch?.(() => { }) } catch { } }
  document.addEventListener('pointerlockchange', () => { const v = !!box && document.pointerLockElement === V.pad; if (v == lock) return; lock = v; if (box) say(v ? '移動滑鼠轉頭，Esc 放開滑鼠' : '再按一次 Esc 就離開逛街', 2600) });
  addEventListener('mousemove', e => { if (lock && box) turn(clamp(e.movementX, -160, 160), clamp(e.movementY, -160, 160), .0024) }, { passive: true });
  addEventListener('keyup', e => { K.delete(e.code); if (e.key == 'Shift') { K.delete('ShiftLeft'); K.delete('ShiftRight') } }); addEventListener('blur', () => { K.clear(); stick = looks = null; if (box) joy() });

  /* ---------- 按鈕做的事 ---------- */
  function ride() { const w = W(); if (w.busy || w.car) return; if (!w.mount()) { audio.play('no'); return say('這裡太窄，走到寬一點的地方再騎') } run = false; V.brake = false; audio.play(w.ride ? 'whoosh' : 'tock'); V.say = ''; if (w.ride && told < 2) { told = 2; say(S.touch ? '搖桿往前推是加油，左右轉彎，往後拉是煞車' : 'W 加油、S 煞車、A 和 D 轉彎', 4200) } mark(); label() }
  // 開車：車在旁邊就直接坐進去；太遠就先把車叫到最近的路邊，畫面暗一下再上車
  const WHY = { kid: '小朋友不能開車，換個大人再上車', road: '附近沒有路可以停車，走到路邊再試', fast: '先停下來再下車', tight: '這裡門打不開，往前開一點再下車' };
  async function drive() {
    const w = W(); if (w.busy || w.aboard || busy || w.ride && !w.car) return; const far = !w.car && !w.kid && !w.my.near(); if (far) { busy = true; cls(V.dark, 'on', true); await new Promise(r => setTimeout(r, calm() ? 0 : 240)); busy = false; if (!box) return } const q = w.auto(); if (far) { cls(V.dark, 'on', false) } if (q) { audio.play('no'); return WHY[q] && say(WHY[q]) }
    people(false); run = false; V.brake = false; audio.play(w.car ? 'whoosh' : 'tock'); V.say = ''; if (w.car && toldCar < 2) { toldCar++; say(S.touch ? '搖桿往前推是油門，往後拉是煞車和倒車' : 'W 油門、S 煞車和倒車、A 和 D 轉彎', 4600) } mark(); label() }
  function eye() { audio.play('tick'); if (W().aboard) { const s = world.shot; s.set(s.style == 'ride' ? 'chase' : 'ride'); return } W().eye(); mark() }
  function people(v = !V.panel) {
    if (!v) { V.panel?.remove(); V.panel = null; attr(V.who, 'aria-expanded', 'false'); return } audio.play('open'); if (W().car) { garage(); return attr(V.who, 'aria-expanded', 'true') } V.panel = el('div.ww', { role: 'group', 'aria-label': '換造型' }, WHO.map(([k, t]) => el('button', { 'data-k': k, 'aria-pressed': String(k == who), onclick: () => { audio.play('tick'); who = k; W().dress(k); mark(); for (const b of V.panel.querySelectorAll('button')) attr(b, 'aria-pressed', String(b.dataset.k == k)) } }, thumb('p:who_' + k, 128), el('span', 0, t))), el('p.nt', 0, '再點一次同一個人，會換一套衣服。')); box.append(V.panel); attr(V.who, 'aria-expanded', 'true') }
  function garage() { const m = W().my; V.panel = el('div.ww', { role: 'group', 'aria-label': '換車' }, W().cars().map(([k, t], i) => el('button', { 'data-k': k, 'aria-pressed': String(i == m.C.k), onclick: () => { audio.play('tick'); m.pick(i, i == m.C.k ? m.C.c + 1 : m.C.c); for (const b of V.panel.querySelectorAll('button')) attr(b, 'aria-pressed', String(b.dataset.k == k)) } }, thumb('p:my_' + k, 128), el('span', 0, t))), el('p.nt', 0, '再點一次同一台車，會換顏色。')); box.append(V.panel) }
  const tick2 = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  async function shoot() {
    if (busy || !box || photo().booked || W().busy) return; busy = true; people(false); audio.play('shot'); css(V.dark, 'transition', 'none'); cls(V.dark, 'on', true); await tick2(); let c = null, s = null; const r = canvas.getBoundingClientRect(); try { c = world.photo({ fw: r.width, fh: r.height, long: S.touch ? 2048 : 2880 }) } catch (e) { console.error('拍照', e) } css(V.dark, 'transition', 'opacity .22s'); cls(V.dark, 'on', false);
    try { s = c && await photo().add(c, V.card.classList.contains('on') ? V.ct.textContent : '') } catch (e) { console.error('照片', e) } busy = false; if (!box) return; if (!s) { audio.play('no'); return say('這張沒有拍成，請再按一次') } album(); if (photo().shots.length < 3) say('收進相簿了，點右上角的照片可以看') }
  function book() { K.clear(); stick = null; joy(); if (lock) document.exitPointerLock?.(); photo().show(box, album) }

  /* ---------- 開與關 ---------- */
  function open() {
    if (S.cam || S.away || !W() || U.dialogs.length) return false; C.quiet(); old = { speed: api.speed, layer: S.layer, bare: S.bare }; if (S.layer) C.setUserLayer(null); if (S.bare) U.pc.bare(false); world.edge?.(0, 0);
    if (!W().begin({ who, calm: calm() })) { if (old.layer) C.setUserLayer(old.layer); audio.play('no'); C.toast?.({ level: 'warn', text: '這裡還沒有地方可以走，先畫一條路', again: true }); return false }
    S.cam = S.bare = true; root.classList.add('bare'); html.classList.add('walking'); api.speed = 1; audio.play('whoosh'); K.clear(); stick = looks = null; run = busy = false; want = shown = ''; V.say = ''; build(); requestAnimationFrame(() => box && cls(box, 'in', true)); say(S.touch ? '左手推著走，右手滑動轉頭' : '用 W A S D 走路，拖曳滑鼠轉頭', 5200); return true }
  function close() {
    if (!box) return; photo().hide(); if (lock) document.exitPointerLock?.(); audio.play('tock'); W().end(calm()); S.cam = S.bare = false; root.classList.remove('bare'); html.classList.remove('walking'); box.remove(); box = null; V.panel = null; lock = false; stick = looks = null; K.clear(); api.speed = old.speed; if (old.layer) C.setUserLayer(old.layer); C.back() }

  const MOVE = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'];
  function key(e) {
    if (photo().booked) return photo().key(e); if (e.key == 'Escape') { e.preventDefault(); if (V.panel) return people(false); return close() } if (e.ctrlKey || e.metaKey || e.altKey) return; if (MOVE.includes(e.code)) { e.preventDefault(); K.add(e.code); return }
    const on = e.target.closest?.('#walk button'); if (e.code == 'Space' && !on) { e.preventDefault(); return e.repeat || shoot() } if (['KeyQ', 'KeyE', 'KeyR', 'KeyF', 'KeyG', 'Equal', 'Minus'].includes(e.code)) e.preventDefault(); if (e.repeat) return; if (e.code == 'KeyG') hop(); else if (W().aboard && ['KeyF', 'KeyC', 'KeyR'].includes(e.code)) return; else if (e.code == 'KeyR') drive(); else if (e.code == 'KeyF') { if (!W().car) ride() } else if (e.code == 'KeyV') eye(); else if (e.code == 'KeyC') people() }

  return { open, close, key, tap() { }, shoot, ride, get on() { return !!box }, get who() { return who },
    update(dt) {
      if (!box) return; const w = W(); if (!w.live) return close(); if (w.my.bump) { audio.play('tock'); if (S.touch && w.my.bump > .3) try { navigator.vibrate?.(30) } catch { } w.my.bump = 0 } if (w.aboard) K.clear(); const I = w.I, has = (...k) => k.some(q => K.has(q)) ? 1 : 0, bk = photo().booked; let x = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'), y = has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown'); if (x && y && !w.ride) { x *= .7071; y *= .7071 }
      if (stick) { const l = Math.hypot(stick.dx, stick.dy), m = l < DEAD ? 0 : (Math.min(1, l) - DEAD) / (1 - DEAD) / l; x = stick.dx * m; y = -stick.dy * m; if (w.ride && Math.abs(y) < .12) y = 0 } if (bk) x = y = 0; I.x = x; I.y = y; I.brake = !!V.brake && w.ride && !bk; I.run = has('ShiftLeft', 'ShiftRight') ? true : run && !w.ride;
      if (run && !w.ride) { still = x || y ? 0 : still + dt; if (still > 1.6) { run = false; mark() } } else still = 0; /* 停下來一下子就變回走路 */ if (innerWidth != V.iw || innerHeight != V.ih) rest(); if (sayT > 0 && (sayT -= dt) <= 0) { V.say = ''; label() } if ((t1 += dt) > .2) { place(t1); t1 = 0; label(); if (I.run != V.wasRun) { V.wasRun = I.run; cls(V.run, 'lit', I.run && !w.ride) } } } } }
