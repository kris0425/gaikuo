// 時光回放的畫面：把城市從第一天演到今天。資料在 replay.js，這裡管時間軸、鏡頭、天色、字幕和按鈕。
import { CELL } from './data.js';
import { Sim } from './sim.js';
import { chronicle, canReplay } from './replay.js';
import { el, txt, cls, css, attr, clamp, calm, num } from './ui-kit.js';
import { ico } from './ui-icons.js';
import { createTape, filmKind } from './film-save.js';
const lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), END = 11; // 演完之後，天黑、開燈、轉一圈

export function createReplay(U, C) {
  const { S, api, audio, world, root } = C, icon = (n, s = 24) => el('span', { html: ico(n, s), style: 'display:contents' }), html = document.documentElement; let box = null, V = {}, F = null, old = null, busy = false, dl = null; (async () => { try { dl = await window.claude?.use?.('downloads') || null } catch { } })();
  const span = d => { const y = Math.floor(d / 360), m = Math.floor(d % 360 / 30); return y ? y + ' 年' + (m ? ` ${m} 個月` : '') : `${Math.max(1, m)} 個月` };

  /* ---------- 畫面 ---------- */
  function build() {
    V = {}; const seek = V.seek = el('input#film-seek', { type: 'range', min: 0, max: 1000, step: 1, value: '0', 'aria-label': '看到哪一年' }); let was = false; const grab = () => { if (V.hold) return; V.hold = true; was = F.play; F.play = false }, drop = () => { if (!V.hold) return; V.hold = false; F.play = was || F.t < 1; mark() };
    seek.addEventListener('pointerdown', grab); seek.addEventListener('pointerup', drop); seek.addEventListener('pointercancel', drop); seek.addEventListener('input', () => { F.t = +seek.value / 1000; F.tail = 0; F.cap = 0; F.said = -1; card(false) }); seek.addEventListener('change', drop);
    V.go = el('button.fp#film-play', { onclick: () => { if (F.t >= 1 && F.tail >= END) return again(); F.play = !F.play; audio.play('tick'); mark() } });
    box = el('section.film#film', { 'aria-label': '時光回放' }, el('button.fx#film-x', { 'aria-label': '回到城市', onclick: () => close() }, icon('x')), V.say = el('div.fs', { role: 'status' }), V.rec = el('div.fr2', { hidden: true }, el('i'), V.recT = el('span')),
      V.bar = el('div.fb', 0, el('div.fy', 0, V.year = el('b'), el('div', 0, V.pop = el('strong'), el('span', 0, '人'))), el('div.fc', 0, V.go, seek)),
      V.card = el('div.fe', { hidden: true }, V.sign = el('div.title-sign'), V.sum = el('p'), el('div.fn', 0, el('button.btn#film-again', { onclick: () => again() }, icon('rotate', 20), '再看一次'), canSave() && (V.save = el('button.btn#film-save', { onclick: () => save() }, icon('film', 20), V.saveT = el('span', 0, '存成影片'))), el('button.btn.go#film-done', { onclick: () => close() }, '回到城市'))));
    root.insertBefore(box, C.layerTop); mark() }
  function mark() { const on = F.play && !(F.t >= 1 && F.tail >= END); if (V.go._on === on) return; V.go._on = on; V.go.replaceChildren(icon(on ? 'pause' : 'play', 26)); attr(V.go, 'aria-label', on ? '停一下' : '繼續看') }
  function card(on) {
    if (!V.card || V.card.hidden === !on) return; V.card.hidden = !on; cls(box, 'end', on); if (!on) return; const s = C.sim, c = F.c; V.sign.replaceChildren(el('b', 0, api.cityName || s.name), el('span', 0, `${span(s.day)}，從一條路開始`)); let road = 0, shops = 0; for (let i = 0; i < s.road.length; i++) if (s.road[i] && !s.fixed[i]) road++; for (const b of s.buildings.values()) if (b._c) shops++;
    V.sum.replaceChildren(...[[num(s.stats.pop), '人'], [num(s.buildings.size - shops), '棟房子'], [num(shops), '座設施'], [(road * CELL / 1000).toFixed(1), '公里的路']].map(([a, b]) => el('span', 0, el('b', 0, a), b))); audio.play('fanfare') }

  /* ---------- 存成影片：從頭再演一次，邊演邊錄 ---------- */
  const canSave = () => !!filmKind() && (dl || !window.claude);
  const sums = () => { const s = C.sim, n = [...s.buildings.values()].filter(b => !b._c).length; return `${num(s.stats.pop)} 人　${num(n)} 棟房子` };
  function save() {
    if (F.blob) return keep(); const s = C.sim; let tape = null; try { tape = createTape({ view: document.getElementById('view'), audio, title: { name: api.cityName || s.name, sub: `${span(s.day)}，從一條路開始`, line: sums() } }); tape?.start() } catch (e) { console.warn('錄影', e); tape = null }
    if (!tape) { audio.play('no'); return txt(V.saveT, '這支手機錄不了') } again(); F.tape = tape; F.fade = F.endA = 0; V.rec.hidden = false; cls(box, 'taping', true); let wait = 2; api.film.after(() => { if (wait-- > 0) return; const c = F.c, a = c.say[F.said]; F.fade += ((F.cap > .3 && a ? 1 : 0) - F.fade) * .16; F.endA += ((F.tail > 5.2 ? 1 : 0) - F.endA) * .1; if (a) F.word = a; try { tape.draw({ year: V.year.textContent, pop: V.pop.textContent, t: F.t, say: F.word ? line(F.word) : '', big: !!F.word?.up, fade: F.fade, end: F.endA < .02 ? 0 : F.endA > .98 ? 1 : F.endA }) } catch (e) { console.warn('錄影', e); untape() } }) }
  async function untape(ok) { const q = F?.tape; if (!q) return; F.tape = null; api.film.after(null); const b = await q.stop(); if (!box || !F) return; V.rec.hidden = true; cls(box, 'taping', false); if (ok && b) { F.blob = b; F.ext = q.ext; audio.play('coin') } if (V.saveT) txt(V.saveT, ok ? b ? '儲存影片' : '沒有錄成，再試一次' : '存成影片'); if (ok) card(true) }
  async function keep() { V.save.disabled = true; const name = `${String(api.cityName || '街廓').replace(/[\\/:*?"<>|\s]+/g, '')}-時光回放.${F.ext}`; try { if (dl) await dl.save({ filename: name, data: F.blob }); else { const f = new File([F.blob], name, { type: F.blob.type }); if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }); else { const u = URL.createObjectURL(F.blob), a = el('a', { href: u, download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(u), 3e4) } } audio.play('coin'); txt(V.saveT, '再存一次') } catch (e) { if (e?.code != 'declined' && e?.name != 'AbortError') { audio.play('no'); txt(V.saveT, e?.code == 'rate_limited' ? '等一下再按' : '沒有存成，再按一次') } } V.save.disabled = false }

  /* ---------- 開始與結束 ---------- */
  function able() { return canReplay(C.sim) }
  async function open() {
    if (busy || S.cam || S.away || U.dialogs.length || !api.film) return false; const s = C.sim; if (!able()) { audio.play('no'); C.toast({ level: 'info', ico: 'film', text: '城市再長大一點，才有故事可以看', again: true }); return false }
    busy = true; C.quiet(); old = { speed: api.speed, layer: S.layer, bare: S.bare }; if (S.layer) C.setUserLayer(null); if (S.bare) U.pc.bare(false); world.edge?.(0, 0); S.cam = S.bare = true; root.classList.add('bare'); html.classList.add('filming');
    let ok = false; try { const c = chronicle(s, Sim, { variants: (b, l) => world.kinds(b, l) }), n = c.events; F = { c, t: 0, tail: 0, play: true, dur: clamp(20 + n / 95, 26, 46), yaw: (world.camInfo().yaw || 0) - 1.1, mon: world.month, m0: -9, said: -1, cap: 0, pop: 0, tick: 0 }; build(); ok = await api.film.begin(c.ghost, c.models) } catch (e) { console.error('時光回放', e) }
    busy = false; if (!ok) { finish(); C.toast({ level: 'warn', text: '回放準備不起來，再試一次', again: true }); return false } world.setSky?.('clear'); world.setDeco?.('off'); paint(0, true); requestAnimationFrame(() => box && cls(box, 'in', true)); audio.play('whoosh'); return true }
  function finish() { F?.tape?.stop(); box?.remove(); box = null; F = null; S.cam = S.bare = false; root.classList.remove('bare'); html.classList.remove('filming'); if (old) { api.speed = old.speed; if (old.layer) C.setUserLayer(old.layer) } old = null; C.applySettings('sky'); C.applySettings('deco'); C.back() }
  async function close() { if (!box || busy) return; if (F.tape) { F.tape.stop(); F.tape = null; api.film.after(null) } busy = true; audio.play('tock'); world.setMonth?.(null); try { await api.film.end() } finally { busy = false; finish() } }
  function again() { audio.play('page'); F.t = 0; F.tail = 0; F.said = -1; F.cap = 0; F.play = true; card(false); mark() }

  /* ---------- 一格一格演 ---------- */
  const line = a => a.up ? `升格為${a.up}` : a.mega ? `${a.name}完工` : `有了第一座${a.name}`;
  function paint(dt, first) {
    const { c } = F, t = F.t, n = c.seek(t); if (n && dt) { F.tick += n; if (t < 1 && F.tick > 3 && (F.sound = (F.sound || 0) - dt) <= 0) { F.sound = .55 + Math.random() * .5; F.tick = 0; audio.play('build') } }
    // 天色：早上開始，演到傍晚；演完天黑，全城的燈亮起來
    const k = F.tail / END, hour = F.tail ? lerp(17.3, 20.4, ease(Math.min(1, F.tail / 6.5))) : lerp(7.4, 17.3, t); world.setTime(hour); const mon = ((F.mon - 11 * (1 - t)) % 12 + 12) % 12; if (first || Math.abs(mon - F.m0) > .13) { F.m0 = mon; world.setMonth?.(mon) }
    // 鏡頭：跟著城市的重心，城市越大退得越遠，慢慢繞
    const [x, z, r] = c.spot(t), tall = innerHeight / innerWidth, far = clamp(r * CELL * 2.25 + 210, 280, 1500) * (tall > 1.2 ? 1.25 : 1) * (1 + .16 * ease(Math.min(1, k * 1.4))), q = calm() ? 0 : 1; world.jump(x - .5, z - .5, far, F.yaw + q * (t * 2.1 + k * .55), lerp(.82, .62, t) - .1 * ease(Math.min(1, k * 1.4)));
    const d = c.dayAt(t), y = Math.floor(d / 360) + 1; txt(V.year, `第 ${y} 年`); const p = c.popAt(t); F.pop += (p - F.pop) * (first || V.hold ? 1 : Math.min(1, dt * 7)); txt(V.pop, num(Math.abs(p - F.pop) < 2 ? p : F.pop)); if (!V.hold) V.seek.value = String(Math.round(t * 1000)); css(V.seek, '--p', t * 100 + '%');
    let i = -1; for (let j = 0; j < c.say.length && c.say[j].t <= t; j++) i = j; if (i !== F.said) { const a = c.say[i]; if (a && t - a.t < .05 && !V.hold) { V.say.replaceChildren(a.up ? icon('star', 22) : icon(a.mega ? 'crane' : 'plus', 20), el('span', 0, line(a))); cls(V.say, 'big', !!a.up); cls(V.say, 'on', true); F.cap = 2.6; if (a.up) audio.play('done') } F.said = i } if (F.cap > 0 && (F.cap -= dt) <= 0 || V.hold) cls(V.say, 'on', false);
    if (F.tape) { txt(V.recT, F.t < 1 ? `錄影中 ${Math.round((F.t * F.dur + F.tail) / (F.dur + END) * 100)}%` : '快好了'); if (F.tail >= END) untape(true) } else if (F.tail > 5.5) card(true) }
  function key(e) { if (e.key == 'Escape') { e.preventDefault(); return close() } if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('#film button')) return; if (e.code == 'Space' || e.code == 'KeyP') { e.preventDefault(); V.go?.click() } }
  return { open, close, key, able, tap() { }, get on() { return !!box }, get F() { return F },
    update(dt) { if (!box || busy || !F) return; if (F.play) { if (F.t < 1) F.t = Math.min(1, F.t + dt / F.dur); else if (F.tail < END + 60) { F.tail += dt; if (F.tail >= END) mark() } } paint(dt) } } }
