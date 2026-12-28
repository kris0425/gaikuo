// 拍照模式：跟著公車走、坐雲霄飛車、挑角度、換時刻與濾鏡，按下快門就收進相簿。
// 鏡頭怎麼動在 world-shot.js，景深與濾鏡的著色在 world-light.js；這裡管按鈕、取景框與照片
import { el, txt, cls, css, attr, thumb, clamp, dateText, ymd, calm } from './ui-kit.js';
import { ico } from './ui-icons.js';

const PIC = { bus: 'v:bus', garbage: 'v:garbage', taxi: 'v:taxi', scooter: 'v:scooter', car: 'v:car', truck: 'v:truck', ped: 'p:folk', mrt: 'p:mrtn', tra: 'p:tran', amuse: 'p:coasthead', zoo: 'p:tourloco', wheel: 'wheel', airport: 'p:jet0', ferry: 'p:fyboat', parade: 'i:parade' };
const NONE = { bus: '蓋兩座公車站才會有公車', garbage: '蓋了掩埋場才會有垃圾車', ped: '等有人搬進來', mrt: '在「運輸」拉一條高架捷運就能坐', tra: '在「運輸」拉一條高架鐵路就能坐', amuse: '蓋了遊樂園就能坐', zoo: '蓋了動物園就能坐', wheel: '蓋了大摩天輪就能坐', ferry: '蓋兩座渡輪碼頭就能坐', parade: '蓋一座廟才能辦繞境' };
const VIEWS = [['street', 'road', '街道'], ['skyline', 'city', '天際線'], ['tilt', 'cube', '模型'], ['top', 'map', '正上方'], ['tour', 'film', '自動運鏡']];
const SKIES = [['auto', '照城市的'], ['clear', '晴'], ['cloud', '多雲'], ['rain', '雨'], ['storm', '雷雨'], ['typhoon', '颱風'], ['snow', '下雪']];
const MONTHS = [['auto', '現在的季節'], [.8, '1 月 過年'], [1.3, '2 月 櫻花'], [2.5, '3 月 風鈴木'], [3.1, '4 月 木棉'], [4.3, '5 月 油桐花'], [5.6, '6 月 鳳凰花'], [6.8, '7 月 紫薇'], [9.4, '10 月 欒樹'], [10.5, '11 月 楓紅'], [11.6, '12 月 聖誕']];
const LENS = [[64, '超廣角'], [46, '廣角'], [32, '標準'], [15, '望遠']], BLUR = [[0, '關'], [.010, '淡'], [.023, '深']];
// 濾鏡：[飽和、對比、褪色、顆粒]、暗的地方染什麼色、亮的地方染什麼色
const LOOKS = [['raw', '原色', [1, 1, 0, 0], [0, 0, 0], [0, 0, 0]], ['film', '底片', [.86, 1.05, .10, .05], [.012, .028, .036], [.035, .016, -.03]], ['warm', '暖陽', [1.06, 1.03, .03, .015], [.02, 0, -.02], [.055, .022, -.045]],
  ['cool', '清冷', [.86, 1.05, .02, .01], [-.02, .004, .036], [-.022, .004, .028]], ['vivid', '鮮豔', [1.32, 1.1, 0, 0], [0, 0, 0], [.012, .006, 0]], ['mono', '黑白', [0, 1.17, .02, .05], [0, 0, 0], [0, 0, 0]]];
const MAX = 30, RAW = LOOKS[0];

// 把濾鏡算在一小張圖上（跟著色器同一套算式），給按鈕當預覽
function tint(src, dst, L) {
  const [, , [sa, ko, fa, gr], ls, lh] = L, s = src.data, d = dst.data, C = v => v < 0 ? 0 : v > 1 ? 255 : v * 255;
  for (let i = 0; i < s.length; i += 4) { const r = s[i] / 255, g = s[i + 1] / 255, b = s[i + 2] / 255, l = r * .3 + g * .59 + b * .11, k = (1 - l) * (1 - l), n = gr ? (Math.random() - .5) * gr * (1.1 - l) : 0; [r, g, b].forEach((v, j) => { let c = (l + (v - l) * sa - .5) * ko + .5 + ls[j] * k + lh[j] * l; c += ([.93, .95, .97][j] - c) * fa * (1 - l); d[i + j] = C(c + n) }); d[i + 3] = 255 } return dst }

export function createPhoto(U, C) {
  const { S, api, audio, world, root } = C, icon = (n, s = 24) => el('span', { html: ico(n, s), style: 'display:contents' }), canvas = document.getElementById('view'), html = document.documentElement;
  const pic = { z: 100, a: 0, la: [...RAW[2]], ls: [0, 0, 0], lh: [0, 0, 0], fine: false }, shots = [], P = { tab: 'follow', blur: 0, look: RAW, ratio: 0, grid: false, stamp: false, paper: false, time: -1, sky: 'auto', month: 'auto' };
  let box = null, host = null, after = null, V = {}, old = null, own = null, busy = false, t1 = 0, t2 = 0, wide = false, hinted = 0, book = null, count = 0, dl = null, sayT = 0, kindKey = '', looked = null; const shot = () => world.shot;
  (async () => { try { dl = await window.claude?.use?.('downloads') || null } catch { } })();

  /* ---------- 畫面 ---------- */
  const seg = (id, label, L, get, set) => { const b = el('div.sg', { role: 'radiogroup', 'aria-label': label, id }, L.map(([v, t]) => el('button', { role: 'radio', onclick: () => { audio.play('tick'); set(v); mark() } }, t))), mark = () => { const g = get(); [...b.children].forEach((e, i) => attr(e, 'aria-checked', String(L[i][0] === g))) }; b.mark = mark; mark(); return b };
  const sw = (id, i, t, get, set) => { const b = el('button.tg#' + id, { role: 'switch', onclick: () => { audio.play('tick'); set(!get()); b.mark() } }, icon(i, 20), t); b.mark = () => attr(b, 'aria-checked', String(!!get())); b.mark(); return b };
  const SEC = {
    follow: ['target', '跟拍', b => { V.kinds = el('div.kr'); V.ride = el('div.rw'); b.append(V.kinds, V.ride); kindKey = '' }],
    view: ['eye', '角度', b => { V.views = el('div.vw', 0, VIEWS.map(([k, i, t]) => el('button', { id: 'cam-v-' + k, 'data-k': k, onclick: () => goView(k) }, icon(i, 26), t))); b.append(V.views, el('p.nt', 0, S.touch ? '一指移動，兩指拉近和轉動。點一下房子可以對焦。' : '拖曳移動，右鍵轉動，滾輪拉近。點一下房子可以對焦。')) }],
    time: ['sun', '天色', b => {
      const r = V.time = el('input#cam-time', { type: 'range', min: 0, max: 24, step: .25, value: '12', 'aria-label': '時刻', oninput: () => { own ??= world.hour ?? 12; P.time = +r.value; world.setTime?.(P.time % 24); clock() }, onchange: () => audio.play('tick') });
      V.now = el('button.tg#cam-now', { onclick: () => { audio.play('tick'); P.time = -1; myTime(); clock() } }, '照城市的'); V.tt = el('output', { for: 'cam-time' });
      b.append(el('div.tm', 0, V.tt, r, V.now), V.sky = el('div.chs', { role: 'radiogroup', 'aria-label': '天氣' }, SKIES.map(([k, t]) => el('button.tg', { role: 'radio', 'data-k': k, onclick: () => { audio.play('tick'); P.sky = k; if (k == 'auto') C.applySettings('sky'); else world.setSky?.(k); skyMark() } }, t)))); if (world.setMonth) b.append(V.mon = el('div.chs#cam-mon', { role: 'radiogroup', 'aria-label': '季節' }, MONTHS.map(([k, t]) => el('button.tg', { role: 'radio', 'data-k': k, onclick: () => { audio.play('tick'); P.month = k; world.setMonth(k == 'auto' ? null : k); monMark() } }, t)))); clock(); skyMark(); monMark() }],
    lens: ['lens', '鏡頭', b => b.append(V.lens = seg('cam-lens', '焦段', LENS, () => { const f = shot().f, q = LENS.reduce((a, l) => Math.abs(l[0] - f) < Math.abs(a[0] - f) ? l : a); return Math.abs(q[0] - f) < q[0] * .12 ? q[0] : 0 }, v => { P.lens = v; shot().lens(v) }), el('div.ln', 0, el('b', 0, '背景模糊'), V.blur = seg('cam-blur', '背景模糊', BLUR, () => P.blur, v => { P.blur = v })))],
    look: ['palette', '濾鏡', b => { V.looks = el('div.lr', { role: 'radiogroup', 'aria-label': '濾鏡' }, LOOKS.map(L => { const c = el('canvas', { width: 108, height: 80 }), e = el('button', { role: 'radio', 'data-k': L[0], onclick: () => { audio.play('tick'); P.look = L; lookMark() } }, c, L[1]); e.c = c; return e })); b.append(V.looks); if (looked) paintLooks(); lookMark() }],
    frame: ['frame', '構圖', b => b.append(V.ratio = el('div.rt'), el('div.chs', 0, sw('cam-grid', 'grid', '格線', () => P.grid, v => { P.grid = v; fit() }), sw('cam-stamp', 'plot', '地名和日期', () => P.stamp, v => { P.stamp = v; fit() }), sw('cam-paper', 'album', '白邊', () => P.paper, v => { P.paper = v; fit() })))] };

  function build() {
    V = {}; const tabs = el('nav.ct', { role: 'tablist', 'aria-label': '拍照設定' }), body = el('div.cs'); V.tabs = tabs; V.body = body; V.sec = {};
    for (const [k, [i, t, f]] of Object.entries(SEC)) { tabs.append(el('button', { id: 'cam-t-' + k, role: 'tab', 'data-k': k, onclick: () => { audio.play('tick'); P.tab = k; tabMark() } }, icon(i, 20), t)); const c = el('div.in'); body.append(V.sec[k] = el('section', { 'data-k': k, 'aria-label': t }, el('h3', 0, t), c)); f(c) }
    V.frame = el('div.fr', 0, el('i.gr'), V.stamp = el('div.st', 0, el('b'), el('span')));
    box = el('section.cam#cam', { 'aria-label': '拍照' }, V.view = el('div.cv', 0, V.frame, V.ring = el('i.fo', { hidden: true }), V.dark = el('i.dk'), V.label = el('div.cl'), el('button.cx#cam-x', { 'aria-label': '離開拍照', onclick: () => close() }, icon('x'))),
      V.panel = el('div.cp', 0, tabs, body, el('div.ca', 0, V.album = el('button.ab#cam-album', { 'aria-label': '相簿', onclick: () => openBook() }, icon('album'), V.num = el('b', { hidden: true })), el('button.sh#cam-shoot', { 'aria-label': '拍照', onclick: () => shoot() }, el('i')), V.pause = el('button.pz#cam-pause', { onclick: () => { api.speed = api.speed ? 0 : 1; audio.play(api.speed ? 'tick' : 'tock'); pauseMark() } }))));
    root.insertBefore(box, C.layerTop); tabMark(); pauseMark(); albumMark(); new ResizeObserver(() => box && fit()).observe(V.panel) }

  function tabMark() { for (const b of V.tabs.children) { const on = b.dataset.k == P.tab; attr(b, 'aria-selected', String(on)) } for (const k in V.sec) cls(V.sec[k], 'on', k == P.tab); if (P.tab == 'look') t2 = 9 }
  function pauseMark() { const on = !!api.speed; if (V.pause._on === on) return; V.pause._on = on; V.pause.replaceChildren(icon(on ? 'pause' : 'play')); attr(V.pause, 'aria-label', on ? '讓城市停住' : '讓城市繼續動') }
  // 時刻回到城市自己的：調時刻之前走到幾點，就從幾點接下去
  function myTime() { if (own !== null) world.setTime?.('auto', own); own = null; C.applySettings('time') }
  const hhmm = h => { h = (h + 24) % 24; const m = Math.round(h * 4) % 96; return `${m >> 2}:${String(m % 4 * 15).padStart(2, '0')}` };
  function clock() { const h = P.time < 0 ? world.hour ?? 12 : P.time; if (P.time < 0) V.time.value = String(Math.round(h * 4) / 4); txt(V.tt, hhmm(h)); attr(V.now, 'aria-checked', String(P.time < 0)) }
  function skyMark() { for (const b of V.sky.children) attr(b, 'aria-checked', String(b.dataset.k == P.sky)) }
  function monMark() { if (V.mon) for (const b of V.mon.children) attr(b, 'aria-checked', String(b.dataset.k == P.month)) }
  function lookMark() { for (const b of V.looks.children) attr(b, 'aria-checked', String(b.dataset.k == P.look[0])) }
  function albumMark() { if (!V.album) return; const s = shots.at(-1); css(V.album, 'background-image', s ? `url(${s.url})` : 'none'); cls(V.album, 'has', !!s); V.num.hidden = !s; if (s) txt(V.num, shots.length) }
  function say(t, ms = 3200) { V.say = t; sayT = ms / 1000; label() }
  function label() { const i = shot().info(); let t = V.say || ''; if (!t && shot().touring) t = '自動運鏡・點一下畫面停止'; if (!t && i) t = i.name + (i.shut ? '・打烊了' : i.up != null ? `・離地 ${i.up} 公尺` : i.k == 'ped' ? '' : i.kmh > 2 ? `・時速 ${i.kmh} 公里` : i.k == 'ferry' ? '・靠岸中' : /^(amuse|zoo|mrt|tra)$/.test(i.k) ? '・停在站上' : '・停著'); txt(V.label, t); cls(V.label, 'on', !!t) }

  /* ---------- 版面：橫的放右邊，直的放下面；畫布跟著縮 ---------- */
  function fit() {
    if (!box) return; const w = innerWidth > innerHeight * 1.05 && innerWidth > 620; if (w != wide || !box._w) { box._w = 1; wide = w; cls(box, 'wide', w); cls(box, 'low', !w); V.rt = '' }
    css(html, '--cr', w ? V.panel.offsetWidth + 'px' : '0px'); css(html, '--cb', w ? '0px' : V.panel.offsetHeight + 'px'); ratios(); const [fw, fh] = rect(), u = Math.min(fw, fh) / 100, [b0, b1] = paper(u);
    css(V.frame, 'width', fw + 'px'); css(V.frame, 'height', fh + 'px'); css(V.frame, '--u', u + 'px'); css(V.frame, 'margin-top', P.paper ? (b0 - b1) / 2 + 'px' : '0px'); css(V.frame, 'box-shadow', (P.paper ? `0 0 0 ${b0}px #fbfaf6,0 ${b1 - b0}px 0 ${b0}px #fbfaf6,` : '') + '0 0 0 200vmax #000000b3'); cls(V.frame, 'cut', !!P.ratio || P.paper); cls(V.frame, 'grid', P.grid); cls(V.frame, 'paper', P.paper); V.stamp.hidden = !P.stamp; css(V.stamp, 'bottom', P.paper ? -(b1 / 2 + u * 3.3) + 'px' : u * 4 + 'px'); if (P.stamp) { txt(V.stamp.children[0], api.cityName || '街廓'); txt(V.stamp.children[1], dateText(C.sim.day)) } }
  function ratios() { const tall = !wide, L = [[0, '滿版', tall ? .62 : 1.5], [tall ? 3 / 4 : 4 / 3, tall ? '3:4' : '4:3'], [1, '1:1'], [16 / 9, '16:9'], [9 / 16, '9:16']], key = String(tall); if (V.rt != key) { V.rt = key; if (P.ratio == 4 / 3 || P.ratio == 3 / 4) P.ratio = L[1][0]; V.ratio.replaceChildren(...L.map(([v, t, s]) => { const q = v || s; return el('button', { role: 'radio', onclick: () => { audio.play('tick'); P.ratio = v; fit() } }, el('i', { style: `width:${(q > 1 ? 1.5 : 1.5 * q).toFixed(3)}rem;height:${(q > 1 ? 1.5 / q : 1.5).toFixed(3)}rem` }), t) })); V.rl = L } [...V.ratio.children].forEach((b, i) => attr(b, 'aria-checked', String(V.rl[i][0] === P.ratio))) }
  const paper = u => P.paper ? [u * 4.5, P.stamp ? u * 14 : u * 8.5] : [0, 0];
  function rect() { const W = V.view.clientWidth || innerWidth, H = V.view.clientHeight || innerHeight, r = P.ratio; if (!r && !P.paper) return [W, H]; const q = r || W / H; let w = Math.min(W, H * q), h = w / q; if (P.paper) { const u = Math.min(w, h) / 100, [a, b] = paper(u), k = Math.min(1, W / (w + a * 2) * .97, H / (h + a + b) * .97); w *= k; h *= k } return [Math.round(w), Math.round(h)] }

  /* ---------- 跟拍 ---------- */
  const STY = k => [k != 'wheel' && ['chase', '後面'], ['air', '空中'], ['ride', k == 'ped' ? '視線' : /amuse|zoo|wheel|airport/.test(k) ? '座位' : /^(mrt|tra)$/.test(k) ? '車頭' : k == 'ferry' ? '船上' : k == 'parade' ? '陪著走' : '車上'], ['side', k == 'wheel' ? '地面' : /amuse|zoo/.test(k) ? '旁邊' : /^(mrt|tra)$/.test(k) ? '橋邊' : k == 'ferry' ? '水邊' : '路邊']].filter(Boolean);
  function kinds() {
    const L = shot().kinds(), now = shot().kind, key = L.map(k => +k.on).join('') + now + shot().style; if (key == kindKey) return; const first = !V.kinds.children.length; kindKey = key;
    if (first) for (const q of L) V.kinds.append(el('button', { id: 'cam-k-' + q.k, 'data-k': q.k, onclick: () => follow(q.k) }, thumb(PIC[q.k], 128), el('span', 0, q.n)));
    L.forEach((q, i) => { const b = V.kinds.children[i]; attr(b, 'aria-pressed', String(q.k == now)); attr(b, 'aria-disabled', q.on ? null : 'true') });
    if (!now) return V.ride.replaceChildren(el('p.nt', 0, '也可以直接點畫面上的車子或路人。')); const sg = seg('cam-style', '從哪裡拍', STY(now), () => shot().style, v => { shot().set(v); label() }); V.ride.replaceChildren(sg, el('button.ib#cam-swap', { 'aria-label': '換一台', title: '換一台', onclick: () => follow(now) }, icon('swap')), el('button.ib#cam-leave', { 'aria-label': '不跟了', title: '不跟了', onclick: () => { audio.play('tock'); shot().leave(); kinds(); label() } }, icon('x'))) }
  function follow(k, o) {
    const q = shot().kinds().find(q => q.k == k); if (!o && q && !q.on) { audio.play('no'); return say(NONE[k] || '現在路上沒有' + q.n) } if (!shot().follow(k, o)) { audio.play('no'); return say(k == 'parade' ? world.W.parade.late ? '雨太大，廟方說等雨小一點再辦' : '廟前的路太短，隊伍排不開' : '附近找不到' + (q?.n || '車子')) }
    audio.play('whoosh'); V.say = ''; if (!api.speed) { api.speed = 1; pauseMark() } if (shot().info()?.shut) say('打烊了。把時刻調到白天就會開。', 4200); kinds(); label() }
  function goView(k) { audio.play('whoosh'); V.say = ''; if (k == 'tour') { shot().tour(); if (!api.speed) { api.speed = 1; pauseMark() } } else { shot().view(k); if (k == 'tilt') { P.blur = BLUR[2][0]; V.blur?.mark() } } kinds(); label() }
  function tap(x, y) {
    if (book || busy) return; if (shot().touring) { shot().stop(); return label() } const h = shot().hit(x, y, S.touch ? 26 : 16); if (h) return follow(h[2], h[1]);
    if (shot().sub) return; const r = V.view.getBoundingClientRect(); if (shot().focus(x, y)) { V.ring.hidden = false; css(V.ring, 'left', x - r.left + 'px'); css(V.ring, 'top', y - r.top + 'px'); V.ring.getAnimations?.().forEach(a => a.cancel()); V.ring.animate([{ transform: 'translate(-50%,-50%) scale(1.5)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .2 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .8 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }], 1100).onfinish = () => { V.ring.hidden = true } } }

  /* ---------- 濾鏡預覽：抓一格現在的畫面，縮小再上色 ---------- */
  function grab() { if (P.look !== RAW || !canvas.width) return; try { const c = document.createElement('canvas'); c.width = 108; c.height = 80; const x = c.getContext('2d', { willReadFrequently: true }), q = 108 / 80, W = canvas.width, H = canvas.height, w = Math.min(W, H * q), h = w / q; x.imageSmoothingQuality = 'high'; x.drawImage(canvas, (W - w) / 2, (H - h) / 2, w, h, 0, 0, 108, 80); const g = x.getImageData(0, 0, 108, 80); let n = 0; for (let i = 0; i < g.data.length; i += 404) n += g.data[i] + g.data[i + 1] + g.data[i + 2]; if (!n) return; /* 這一格還沒畫好 */ looked = g; paintLooks() } catch (e) { console.debug('濾鏡預覽', e) } }
  function paintLooks() { for (const b of V.looks.children) { const x = b.c.getContext('2d'); x.putImageData(tint(looked, x.createImageData(108, 80), LOOKS.find(l => l[0] == b.dataset.k)), 0, 0) } }

  /* ---------- 快門 ---------- */
  const tick2 = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  function sign(x, u, X, Y, H, W) { // 路牌樣子的地名，旁邊是日期
    const name = api.cityName || '街廓', h = u * 6.6, pad = u * 2.6; x.font = `400 ${u * 4}px Huninn,"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`; x.textBaseline = 'middle'; const w = x.measureText(name).width + pad * 2, R = (a, b, c, d, r) => { x.beginPath(); x.roundRect ? x.roundRect(a, b, c, d, r) : x.rect(a, b, c, d) };
    if (!P.paper) { x.shadowColor = '#0007'; x.shadowBlur = u * 1.4; x.shadowOffsetY = u * .3 } x.fillStyle = '#0b4a9c'; R(X, Y, w, h, u * 1.3); x.fill(); x.shadowColor = 'transparent'; x.lineWidth = u * .34; x.strokeStyle = '#ffffffe0'; R(X + u * .55, Y + u * .55, w - u * 1.1, h - u * 1.1, u * .85); x.stroke(); x.fillStyle = '#fff'; x.fillText(name, X + pad, Y + h * .53);
    x.font = `500 ${u * 2.9}px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`; const d = dateText(C.sim.day); if (P.paper) { x.fillStyle = '#5b6570'; x.textAlign = 'right'; x.fillText(d, W, Y + h * .53) } else { x.fillStyle = '#fff'; x.shadowColor = '#000a'; x.shadowBlur = u; x.fillText(d, X + w + u * 2, Y + h * .53) } x.shadowColor = 'transparent'; x.textAlign = 'left' }
  function compose(src) { const w = src.width, h = src.height, u = Math.min(w, h) / 100, [a, b] = paper(u); if (!P.paper && !P.stamp) return src; const c = document.createElement('canvas'); c.width = Math.round(w + a * 2); c.height = Math.round(h + a + b); const x = c.getContext('2d'); x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, Math.round(a), Math.round(a)); if (P.stamp) P.paper ? sign(x, u, a, a + h + (b - u * 6.6) / 2, h, a + w) : sign(x, u, u * 4, h - u * 10.6, h, w); return c }
  async function shoot() {
    if (busy || book || !box) return; busy = true; const sh = document.getElementById('cam-shoot'); cls(sh, 'hit', true); audio.play('shot'); css(V.dark, 'transition', 'none'); cls(V.dark, 'on', true); await tick2(); let c = null, s = null; const [fw, fh] = rect();
    try { c = world.photo({ fw, fh, long: S.touch ? 2048 : 2880 }) } catch (e) { console.error('拍照', e) } css(V.dark, 'transition', 'opacity .22s'); cls(V.dark, 'on', shot().dim); cls(sh, 'hit', false);
    if (c && box) try { if (P.stamp) await Promise.race([document.fonts?.load?.('400 40px Huninn', api.cityName || '街廓'), new Promise(r => setTimeout(r, 500))]).catch(() => { }); const o = compose(c), b = await new Promise(r => o.toBlob(r, 'image/jpeg', .93)); if (b) { const [y, m, d] = ymd(C.sim.day), i = shot().info(); s = { url: URL.createObjectURL(b), blob: b, w: o.width, h: o.height, cap: `${api.cityName || '街廓'}　${dateText(C.sim.day)}`, file: `${(api.cityName || '街廓').replace(/[\\/:*?"<>|\s]+/g, '')}-${y}年${m}月${d}日-${++count}.jpg`, sub: i?.name || '' }; shots.push(s); if (shots.length > MAX) URL.revokeObjectURL(shots.shift().url) } } catch (e) { console.error('照片', e) }
    if (!s) { busy = false; audio.play('no'); return box && say('這張沒有拍成，請再按一次') } if (!box) return busy = false; await fly(s); busy = false; if (box) { albumMark(); if (shots.length == 1 && !hinted++) say(dl ? '收進相簿了，點左下角可以看和儲存' : '收進相簿了，點左下角可以看', 3600) } }
  async function fly(s) { // 照片縮小、飛進左下角的相簿
    const a = V.frame.getBoundingClientRect(), b = V.album.getBoundingClientRect(); setTimeout(() => audio.play('wind'), calm() ? 0 : 260); if (calm()) return; const im = el('img.fly', { src: s.url, alt: '', style: `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px` }); try { await im.decode() } catch { } if (!box) return; box.append(im); const k = Math.max(b.width / a.width, b.height / a.height);
    await new Promise(r => { const m = im.animate([{ transform: 'none', borderRadius: '0', opacity: 1 }, { transform: 'scale(.9)', borderRadius: '.75rem', opacity: 1, offset: .3, easing: 'cubic-bezier(.5,0,.3,1)' }, { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px) scale(${k})`, borderRadius: '3rem', opacity: .9 }], { duration: 620, easing: 'ease-out' }); m.onfinish = m.oncancel = r; setTimeout(r, 900) }); im.remove() }

  /* ---------- 相簿 ---------- */
  function openBook(i = shots.length - 1) {
    if (book || !(box || host)) return; if (!shots.length) { audio.play('no'); return say('還沒有照片，先按中間的快門') } audio.play('open'); const sp = api.speed; api.speed = 0; let at = i, sure = false, from = 0; const im = el('img', { draggable: false }), cap = el('p'), n = el('small'), hint = el('p.nt', 0, S.touch ? '長按照片可以存到手機' : '在照片上按右鍵可以另存圖片'), B = (id, ic, t, fn, c = '') => el('button.bb' + c + '#' + id, { onclick: fn }, icon(ic, 22), el('span', 0, t));
    const go = d => { const k = at + d; if (k < 0 || k >= shots.length) return; at = k; audio.play('page'); show(d) }, prev = el('button.ar.l', { 'aria-label': '前一張', onclick: () => go(-1) }, icon('prev', 30)), next = el('button.ar.r', { 'aria-label': '下一張', onclick: () => go(1) }, icon('next', 30));
    const save = B('cam-save', 'save', '儲存', async () => { const s = shots[at]; save.disabled = true; try { await dl.save({ filename: s.file, data: s.blob }); s.kept = true; audio.play('coin') } catch (e) { if (e?.code != 'declined') { audio.play('no'); txt(hint, e?.code == 'rate_limited' ? '存得太快了，等一下再按' : (S.touch ? '沒有存成，改用長按照片的方式' : '沒有存成，改用右鍵另存圖片')) } } save.disabled = false; show(0) }, '.main'), del = B('cam-del', 'garbage', '刪除', () => { if (!sure) { sure = true; audio.play('ask'); txt(del.lastChild, '確定刪除'); return cls(del, 'sure', true) } audio.play('doze'); const [s] = shots.splice(at, 1); URL.revokeObjectURL(s.url); if (!shots.length) return done(); at = Math.min(at, shots.length - 1); show(0) });
    function show(d) { const s = shots[at]; sure = false; cls(del, 'sure', false); txt(del.lastChild, '刪除'); im.src = s.url; im.alt = s.cap; txt(cap, s.cap + (s.sub ? '　' + s.sub : '')); txt(n, `${at + 1} / ${shots.length}`); prev.disabled = !at; next.disabled = at == shots.length - 1; if (dl) txt(save.lastChild, s.kept ? '再存一次' : '儲存'); if (d && !calm()) im.animate([{ transform: `translateX(${d * 3}rem)`, opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 180, easing: 'ease-out' }) }
    const x = el('button.cx#cam-bx', { 'aria-label': '關閉相簿', onclick: () => done() }, icon('x')), page = el('div.al', { role: 'dialog', 'aria-modal': 'true', 'aria-label': '相簿', tabindex: -1 }, el('div.at', 0, x, n), el('div.ap', { onpointerdown: e => { from = e.clientX }, onpointerup: e => { const d = e.clientX - from; if (e.pointerType != 'mouse' && Math.abs(d) > 48) go(d > 0 ? -1 : 1) } }, im), prev, next, el('div.af', 0, cap, hint, el('div.bs', 0, dl && save, del)));
    function done() { if (!book) return; book = null; page.remove(); api.speed = sp; albumMark(); audio.play('tock'); after?.(); host = after = null } book = { go, done, el: page }; (box || host).append(page); show(0); page.focus({ preventScroll: true }) }

  /* ---------- 開與關 ---------- */
  function open() {
    if (S.cam || S.away || !world.shot || U.dialogs.length) return false; C.quiet(); old = { speed: api.speed, layer: S.layer, bare: S.bare }; if (S.layer) C.setUserLayer(null); if (S.bare) U.pc.bare(false); S.cam = S.bare = true; root.classList.add('bare'); html.classList.add('camera'); if (api.speed > 1) api.speed = 1; audio.play('whoosh');
    world.shot.begin(); world.shot.cut = v => { shot().dim = v; css(V.dark, 'transition', 'opacity .38s'); cls(V.dark, 'on', v) }; Object.assign(P, { tab: 'follow', time: -1, sky: 'auto' }); pic.a = 0; own = null; build(); fit(); kinds(); requestAnimationFrame(() => box && cls(box, 'in', true)); say(S.touch ? '點車子或路人就能跟拍' : '點車子或路人就能跟拍。空白鍵是快門，Esc 離開。', 4200); return true }
  function close() {
    if (!box) return; if (P.month != 'auto') { P.month = 'auto'; world.setMonth?.(null) } book?.done(); audio.play('tock'); const sh = world.shot; sh.cut = null; sh.end(); world.setPic(null); S.cam = S.bare = false; root.classList.remove('bare'); html.classList.remove('camera'); box.remove(); box = null; busy = false; myTime(); C.applySettings('sky'); api.speed = old.speed; if (old.layer) C.setUserLayer(old.layer); C.back() }

  // 鍵盤：空白鍵或 Enter 是快門，Esc 一層一層退
  function key(e) {
    const on = e.target.closest?.('#cam button,#cam input'); if (e.key == 'Escape') { e.preventDefault(); if (book) return book.done(); if (shot().touring) { shot().stop(); return label() } if (shot().sub) { audio.play('tock'); shot().leave(); kinds(); return label() } return close() }
    if (book) { if (e.key == 'ArrowLeft' || e.key == 'ArrowRight') { e.preventDefault(); book.go(e.key == 'ArrowLeft' ? -1 : 1) } else if (e.key == 'Tab') { const L = [...book.el.querySelectorAll('button')].filter(b => !b.disabled), i = L.indexOf(document.activeElement); e.preventDefault(); L[(i + (e.shiftKey ? -1 : 1) + L.length) % L.length]?.focus() } return }
    if ((e.code == 'Space' || e.code == 'Enter') && !on) { e.preventDefault(); return e.repeat || shoot() } if (e.repeat) return; if (e.code == 'KeyP') { e.preventDefault(); V.pause.click() } else if (e.code == 'KeyG') { P.grid = !P.grid; document.getElementById('cam-grid')?.mark(); fit() } }

  const add = async (c, sub = '') => { const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .93)); if (!b) return null; const [y, m, d] = ymd(C.sim.day), name = api.cityName || '街廓', s = { url: URL.createObjectURL(b), blob: b, w: c.width, h: c.height, cap: `${name}　${dateText(C.sim.day)}`, file: `${name.replace(/[\\/:*?"<>|\s]+/g, '')}-${y}年${m}月${d}日-${++count}.jpg`, sub }; shots.push(s); if (shots.length > MAX) URL.revokeObjectURL(shots.shift().url); return s };
  return { add, show(h, f) { if (!shots.length || book) return; host = h; after = f; openBook() }, hide() { book?.done() }, get booked() { return !!book }, open, close, key, tap, get on() { return !!box }, get shots() { return shots }, get P() { return P }, shoot, openBook,
    update(dt) {
      if (!box) return; const s = shot(), k = 1 - Math.exp(-dt * 7), z = s.eye ? 60 : clamp(s.z, 2, 4000), L = P.look; pic.z *= (z / pic.z) ** k; pic.a += ((s.eye ? P.blur * .7 : P.blur) - pic.a) * k; if (pic.a < 1e-4) pic.a = 0; for (let i = 0; i < 4; i++) pic.la[i] += (L[2][i] - pic.la[i]) * k; for (let i = 0; i < 3; i++) { pic.ls[i] += (L[3][i] - pic.ls[i]) * k; pic.lh[i] += (L[4][i] - pic.lh[i]) * k } world.setPic(pic);
      if (s.lost) say('開走了，再選一台吧'); if (sayT > 0 && (sayT -= dt) <= 0) { V.say = ''; label() } if ((t1 += dt) > .25) { t1 = 0; label(); kinds(); pauseMark(); V.lens?.mark(); if (P.time < 0) clock(); if (P.stamp) txt(V.stamp.children[1], dateText(C.sim.day)) } if ((t2 += dt) > 1.4 && (wide || P.tab == 'look')) { t2 = 0; grab() }
      if (innerWidth != V.iw || innerHeight != V.ih) { V.iw = innerWidth; V.ih = innerHeight; fit() } } } }
