// 手機操作：單指永遠是移動畫面。蓋東西分三步：點位置 → 拖把手微調 → 打勾才動工。
// 把手偏在目標旁邊，手指不會擋住要看的格子；操作列的按鈕位置固定，連點也不會按到別的。
import { N, CELL, HALF, TILE, inMap, ix } from './data.js';
import { el, cls, txt, css, clamp, cash } from './ui-kit.js';
import { ico } from './ui-icons.js';

export function createTouch(C) {
  const { S, root, world, dock, top, audio } = C, sim = () => C.sim, GAP = 64;
  const w = v => (v + .5) * CELL - HALF, at = (x, z) => world.project(w(x), world.W?.pickHill ? world.W.groundY(w(x), w(z)) : 0, w(z)); // 山上的設施：把手跟著坡面
  const clear = () => world.showPreview?.(null, S.tool ? { kind: S.tool.kind, key: S.tool.zone ?? S.tool.type ?? S.tool.key } : null);

  /* ---- 操作列：✕　說明　（旋轉）　✓ ---- */
  const b = (id, label, i, fn) => el('button#' + id, { 'aria-label': label, onclick: fn }, el('span', { html: ico(i, 26), style: 'display:contents' }));
  const no = b('touch-no', '結束工具', 'x', () => { audio.play('tock'); if (S.pend && S.tool?.kind != 'move') { S.pend = null; clear(); C.lots(); draw() } else { C.setTool(null); C.openTray(null) } });
  const name = el('b'), sub = el('p'), more = el('span', { html: ico('down', 18), style: 'display:contents' }), mid = el('button.mid#touch-swap', { onclick: () => { if (S.tool?.cat) { audio.play('tick'); C.openTray(S.tray ? null : S.tool.cat) } } }, el('span.row', 0, name, more), sub);
  const look = b('touch-look', '換款式', 'palette', () => C.restyle()); look.append(el('b', 0, '換款式')); const rot = b('touch-rot', '旋轉', 'rotate', () => C.rotate()), ok = b('touch-ok', '確定', 'check', () => commit()), bar = el('div.tbar.plate', { hidden: true, role: 'toolbar', 'aria-label': '建造操作' }, no, mid, look, rot, ok);
  const HINT = { road: ['點一下當起點', '再點終點，或拖把手'], stop: ['點軌道加一站，點車站就拆', ''], line: ['點一下當起點', '再點要接的地方'], unline: ['點要拆的線', '拖把手可以圈一片'], move: ['點新的位置', ''], zone: ['點一個角落', '再點對角，或拖把手'], bulldoze: ['點要拆的東西', '拖把手可以圈一片'], place: ['點一下要蓋的位置', ''], land: ['', ''], plant: ['點一個角落', '再點對角，或拖把手'], farm: ['點一個角落', '再點對角，或拖把手'], fire: ['點城市任何地方就放', ''] };
  function draw() {
    const t = S.tool, p = S.pend; bar.hidden = !t || !S.touch; cls(root, 'tooling', !!t); if (bar.hidden) return grips.forEach(g => g.el.hidden = true);
    const rail = t.kind == 'road' && t.type > 4, stop = rail && t.type > 6; let good = !!p, s = HINT[stop ? 'stop' : t.kind][0], bad = false; txt(name, t.name); more.hidden = !t.cat; more.style.display = t.cat ? 'contents' : 'none'; mid.disabled = !t.cat;
    if (t.kind == 'land') s = p ? `買下這塊地，${cash(p.cost)}` : C.landHint();
    else if (p) { const r = p.r; good = !!r?.ok && !(p.kind == 'draft' && !p.moved); if (r?.same) s = '點新的位置'; else if (!r?.ok) { s = r?.reason || '這裡不行'; bad = true } else if (stop) s = `${r.note}，${C.price(r)}` + (r.warn ? '，' + r.warn : ''); else if (t.kind == 'road') s = p.moved ? `${r.n ?? r.cells.length} 格，${C.price(r)}` + (r.note ? '，' + r.note : '') + (r.over ? '，' + C.raze(r.over) : '') + (r.warn ? '，' + r.warn : '') : HINT.road[1]; else if (t.kind == 'zone') { const n = r.cells.filter(q => q.ok).length; s = p.moved ? `${n} 格` : HINT.zone[1] } else if (t.kind == 'place' || t.kind == 'move') s = C.price(r) + (r.over ? '，' + C.raze(r.over) : '') + (r.warn ? '，' + r.warn : ''); else if (t.kind == 'line' || t.kind == 'plant' || t.kind == 'farm') s = p.moved ? p.text : HINT[t.kind][1]; else s = p.text }
    txt(sub, s); cls(sub, 'bad', bad); cls(sub, 'raze', !bad && good && !!p?.r?.over); ok.disabled = !good; cls(ok, 'go', good); rot.hidden = t.kind != 'place' && t.kind != 'move'; look.hidden = C.looks(t) < 2; no.setAttribute('aria-label', p ? '清除' : '結束工具') }

  /* ---- 草稿 ---- */
  const isRoad = (x, z) => inMap(x, z) && (S.tool?.type > 4 ? sim().rails?.[S.tool.type - 5]?.[ix(x, z)] > 0 : sim().road[ix(x, z)] > 0), own = c => ({ x: clamp(c.x, 0, N - 1), z: clamp(c.z, 0, N - 1) });
  // 道路：離現有的路只差一格就接上去；差一格沒對齊就拉直
  function snap(c, o) {
    const t = S.tool; if (t.kind == 'line' || t.kind == 'unline') { // 靠到最近的電塔、水管上；拉歪一格就拉直
      const s = sim(), a = t.line == 'wire' ? t.kind == 'line' ? s.pyl : s.wire : s.pipe; if (a[ix(c.x, c.z)] || t.kind == 'line' && s.cellB[ix(c.x, c.z)]) return c; let q = null, bd = t.kind == 'line' ? 2.1 : 5; for (let d = -2; d < 3; d++) for (let e = -2; e < 3; e++) if (inMap(c.x + e, c.z + d) && a[ix(c.x + e, c.z + d)] && !(o && o.x == c.x + e && o.z == c.z + d) && e * e + d * d < bd) { bd = e * e + d * d; q = { x: c.x + e, z: c.z + d } } if (q) return q;
      if (o && t.kind == 'line') { const dx = Math.abs(c.x - o.x), dz = Math.abs(c.z - o.z); if (dx == 1 && dz > 2) return { x: o.x, z: c.z }; if (dz == 1 && dx > 2) return { x: c.x, z: o.z } } return c }
    if (t.kind != 'road' || t.type > 6) return c; if (isRoad(c.x, c.z)) return c; for (const [a, d] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) if (isRoad(c.x + a, c.z + d) && !(o && o.x == c.x + a && o.z == c.z + d)) return { x: c.x + a, z: c.z + d };
    if (o) { const dx = Math.abs(c.x - o.x), dz = Math.abs(c.z - o.z); if (dx == 1 && dz > 2) return { x: o.x, z: c.z }; if (dz == 1 && dx > 2) return { x: c.x, z: o.z } } return c }
  function show() {
    const t = S.tool, p = S.pend; if (!t || p?.kind != 'draft') return; const g = [p.a.x, p.a.z, p.b.x, p.b.z]; let r;
    if (t.kind == 'road') { r = sim().previewRoad(t.type, ...g, true); if (t.type > 4 && t.type < 7 && !p.moved) r = { ...r, ok: r.cells.every(c => c.ok !== false), warn: '' }; /* 只點了起點：先不管長度 */ world.showPreview(r, { kind: 'road', key: t.type }) }
    else if (t.kind == 'zone') { r = sim().previewZone(t.zone, ...g); const n = r.cells.some(q => q.ok); world.showPreview(r, { kind: 'zone', key: t.zone }); r = { ...r, ok: r.ok && n, reason: r.reason || (t.zone ? '要在道路兩側 3 格內' : '這裡沒有分區') } }
    else if (t.kind == 'farm') { r = sim().previewFarm(t.fm, ...g); world.showPreview(r, { kind: 'farm', key: t.fm }); p.text = C.farmText(r, r.cost ? C.cash(r.cost) + '，' : '') }
    else if (t.kind == 'plant') { r = sim().previewPlant(t.sp, ...g); world.showPreview(r, { kind: 'plant', key: t.sp }); p.text = C.treeText(r) }
    else if (t.kind == 'line') { r = sim().previewLine(t.line, ...g); world.showPreview(r, { kind: 'line', key: t.line }); p.text = C.lineText(r) }
    else if (t.kind == 'unline') { r = sim().previewCut(t.line, ...g); world.showPreview(r, { kind: 'line', key: t.line, cut: true }); p.text = `拆 ${r.cells.length} 格` + (r.refund ? `，退回 ${cash(r.refund)}` : '') }
    else { r = sim().previewBulldoze(...g); world.showPreview(r, { kind: 'bulldoze' }); const h = C.hits(r), m = C.bill(r); p.text = '拆 ' + (h.text || '樹木') + (m ? '，' + m : ''); r = { ...r, ok: r.cells.length > 0, reason: '這裡沒有東西可拆' } }
    p.r = r; draw() }
  function tap(c) {
    const t = S.tool, p = S.pend; if (!c || !inMap(c.x, c.z)) return; if (t.kind == 'fire') return C.shoot(c); c = own(c); audio.play('tick');
    if (t.kind == 'land') return C.askLand(Math.floor(c.x / TILE), Math.floor(c.z / TILE)); if (t.kind == 'place' || t.kind == 'move') return C.aim(c); const one = t.kind == 'bulldoze' || t.kind == 'unline' || t.type == 7;
    if (one || p?.kind != 'draft') { c = snap(c); S.pend = { kind: 'draft', a: c, b: c, moved: one } } else { const q = snap(c, p.a); p.b = c.x == p.a.x && c.z == p.a.z ? c : q; p.moved = true } show() }
  // 選好建築就先放一個在畫面中間，找得到合適的位置就直接對上去
  function auto() {
    if (S.tool?.kind != 'place') return; const y0 = top.firstChild.getBoundingClientRect().bottom, y1 = dock.getBoundingClientRect().top, y = (y0 + y1) / 2, seen = q => { const s = at(q.x, q.z); return s.x > 36 && s.x < innerWidth - 70 && s.y > y0 + 40 && s.y < y1 - 60 }, c = world.pick(innerWidth / 2, y, true); if (!c) return; let hit = null, sub1 = null; /* sub1：沒有空地時，拆到房子最少麻煩的位置 */
    for (let r = 0; r < 9 && !hit; r++) for (let dz = -r; dz <= r && !hit; dz++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) != r) continue; const q = { x: c.x + dx, z: c.z + dz }; if (inMap(q.x, q.z) && seen(q)) { const f = C.fit(q); if (f?.r.ok) { if (!f.r.over) { hit = q; break } if (!sub1 && !f.r.over.svc) sub1 = q } } } if (!hit && !sub1 && C.toShore(c)) return; C.aim(hit || sub1 || c) }
  function commit() {
    const t = S.tool, p = S.pend; if (!t || !p) return; if (navigator.vibrate) try { navigator.vibrate(12) } catch { }
    if (p.kind == 'place') return C.commitPlace(); if (p.kind == 'land') return C.commitLand(p); if (p.kind != 'draft') return;
    const g = [p.a.x, p.a.z, p.b.x, p.b.z], s = sim(), r = t.kind == 'road' ? s.buildRoad(t.type, ...g, true) : t.kind == 'zone' ? s.paintZone(t.zone, ...g) : t.kind == 'plant' ? s.plant(t.sp, ...g) : t.kind == 'farm' ? s.plantFarm(t.fm, ...g) : t.kind == 'line' ? s.buildLine(t.line, ...g) : t.kind == 'unline' ? s.cutLine(t.line, ...g) : s.bulldoze(...g); S.pend = null; clear();
    if (r.ok) { C.done(r, t.kind == 'farm' ? t.fm ? 'zone' : 'doze' : t.kind == 'plant' ? t.sp ? 'zone' : 'doze' : t.kind == 'bulldoze' || t.kind == 'unline' ? 'doze' : t.kind == 'line' ? t.line == 'wire' ? 'build' : 'road' : r.stop ? r.stop < 0 ? 'doze' : 'build' : t.kind); if (t.kind == 'farm') C.farmSay(r, t) } else { audio.play('no'); C.toast({ level: 'warn', text: r.reason || '現在不能動工' }) } draw() }

  /* ---- 把手 ---- */
  let held = null, walls = [], rt = 0; const DIR = [[0, 1], [0, -1], [-1, 0], [1, 0]];
  function make(id, label) {
    const e = el('div.grip', { hidden: true, role: 'button', 'aria-label': label }, el('i'), el('span', { html: ico('move', 24) })), g = { id, el: e, x: 0, y: 0, ox: 0, oy: GAP, on: false };
    e.addEventListener('pointerdown', v => { v.preventDefault(); v.stopPropagation(); if (held) return; try { e.setPointerCapture(v.pointerId) } catch { } hold(g, v.clientX, v.clientY, v.pointerId) });
    e.addEventListener('pointermove', v => { if (held?.g == g && v.pointerId == held.id) { held.px = v.clientX; held.py = v.clientY } });
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(k, v => { if (held?.g == g && v.pointerId == held.id) release() }); return g }
  const grips = [make('a', '起點把手'), make('b', '位置把手')], layer = el('div.grips', 0, grips.map(g => g.el));
  const goal = g => { const p = S.pend; if (!p) return null; if (p.kind == 'place') return g.id == 'b' ? { x: p.x + (p.w - 1) / 2, z: p.z + (p.d - 1) / 2, r: Math.max(p.w, p.d) } : null; if (p.kind != 'draft') return null; return g.id == 'b' ? p.b : p.a.x == p.b.x && p.a.z == p.b.z ? null : p.a };
  function hold(g, x, y, id) { const q = goal(g); if (!q) return; const s = at(q.x, q.z); held = { g, id, px: x, py: y, sx: x, sy: y, dx: s.x - x, dy: s.y - y, last: '' }; cls(g.el, 'on', true); cls(root, 'dragging', true); audio.play('tick') }
  function release() { if (!held) return; if (S.pend && S.tool && !held.done) { held.done = 1; follow() } cls(held.g.el, 'on', false); held = null; cls(root, 'dragging', false) }
  function follow() {
    const h = held, p = S.pend; if (!p || !S.tool) { h.done = 1; return release() } const c = world.pick(h.px + h.dx, h.py + h.dy, true); if (!c || !inMap(c.x, c.z)) return; const k = c.x + ',' + c.z; if (k == h.last) return; h.last = k;
    if (p.kind == 'place') return C.aim(c); if (p.kind != 'draft') return; if (h.g.id == 'b') p.b = snap(c, p.a); else p.a = snap(c, p.b); p.moved = true; show() }
  // 直接拖預覽的建築或端點也可以；其他地方一律是移動畫面
  const cb = {
    grab(x, y) { const p = S.pend; if (!p || held) return false; const c = world.pick(x, y, true); if (p.kind == 'place') { const q = goal(grips[1]), m = at(q.x, q.z); if (Math.hypot(m.x - x, m.y - y) > 44 && (!c || c.x < p.x - .5 || c.x > p.x + p.w - .5 || c.z < p.z - .5 || c.z > p.z + p.d - .5)) return false; hold(grips[1], x, y, 'c'); return !!held }
      if (p.kind != 'draft') return false; for (const g of [grips[1], grips[0]]) { const q = goal(g), s = q && at(q.x, q.z); if (s && Math.hypot(s.x - x, s.y - y) < 26) { hold(g, x, y, 'c'); return true } } return false },
    drag(q) { if (held) { held.px = q.x; held.py = q.y } }, drop: release };

  function update(dt) {
    zooming(dt); const p = S.pend, live = S.touch && S.tool && p && (p.kind == 'place' || p.kind == 'draft'); if (!live) { if (held) release(); for (const g of grips) if (!g.el.hidden) g.el.hidden = true; return }
    const T = top.firstChild.getBoundingClientRect().bottom, B = dock.getBoundingClientRect().top, W = innerWidth;
    if (held) { // 往邊緣推才自動捲動；一開始就在邊緣附近不算
      const pull = (a, c) => clamp((a - c) / 40, 0, 1), vx = pull(Math.min(36, held.sx - 10), held.px) - pull(held.px, Math.max(W - 36, held.sx + 10)), vy = pull(Math.min(T + 32, held.sy - 10), held.py) - pull(held.py, Math.max(B - 28, held.sy + 10)); if (vx || vy) world.pan(-vx * 320 * dt, -vy * 320 * dt); follow() }
    if (--rt <= 0) { rt = 12; walls = [...root.querySelectorAll('.zoom,.mini>*,.quick button')].map(e => e.getBoundingClientRect()).filter(r => r.width) }
    const pos = grips.map(g => { const q = goal(g); return q && at(q.x, q.z) });
    grips.forEach((g, i) => {
      const s = pos[i], o = pos[1 - i]; g.el.hidden = !s; if (!s) { g.fresh = true; return } if (held?.g == g) { g.ox = held.px - s.x; g.oy = held.py - s.y } else {
        const far = GAP + (p.kind == 'place' ? clamp((goal(g).r - 1) * 7, 0, 40) : 0), L = o && Math.hypot(s.x - o.x, s.y - o.y), c = L > 8 ? [[(s.x - o.x) / L, (s.y - o.y) / L], ...DIR] : DIR; let best = null, bv = -1e9;
        c.forEach(([a, d], k) => { const x = s.x + a * far, y = s.y + d * far, out = Math.max(0, 32 - x) + Math.max(0, x - W + 32) + Math.max(0, T + 34 - y) + Math.max(0, y - B + 34), near = o ? Math.max(0, 78 - Math.hypot(x - o.x, y - o.y)) : 0, wall = walls.some(r => x > r.left - 32 && x < r.right + 32 && y > r.top - 32 && y < r.bottom + 32) ? 160 : 0, v = -out * 4 - wall - near * 2 - k * 6 + (g.k == k ? 10 : 0); if (v > bv) { bv = v; best = [a * far, d * far, k] } });
        g.k = best[2]; const e = g.fresh ? 1 : 1 - Math.exp(-dt * 16); g.ox += (best[0] - g.ox) * e; g.oy += (best[1] - g.oy) * e } g.fresh = false;
      const len = Math.hypot(g.ox, g.oy); css(g.el, 'transform', `translate(${Math.round(s.x + g.ox)}px,${Math.round(s.y + g.oy)}px)`); css(g.el, '--l', Math.max(0, len - 26).toFixed(0) + 'px'); css(g.el, '--a', Math.atan2(-g.oy, -g.ox).toFixed(3) + 'rad') }) }

  /* ---- 縮放與旋轉按鈕（按住會持續） ---- */
  let zd = 0, zt = 0; const zb = (id, label, i, d) => { const e = el('button#' + id, { 'aria-label': label, onclick: v => { if (!v.detail) world.zoom(d < 0 ? .72 : 1.38) } }, el('span', { html: ico(i, 24), style: 'display:contents' })); e.addEventListener('pointerdown', v => { zd = d; zt = 0; try { e.setPointerCapture(v.pointerId) } catch { } }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(k, () => { if (zd == d) { if (zt < .22 && k == 'pointerup') world.zoom(d < 0 ? .72 : 1.38); zd = 0 } }); return e };
  const zooming = dt => { if (zd && (zt += dt) > .22) world.zoom(Math.exp(zd * dt * 1.5)) };
  const zoom = el('div.zoom.board', { role: 'group', 'aria-label': '鏡頭' }, zb('zoom-in', '拉近', 'plus', -1), zb('zoom-out', '拉遠', 'minus', 1), el('button#zoom-turn', { 'aria-label': '轉 45 度', onclick: () => { audio.play('tick'); world.rotate(Math.PI / 4) } }, el('span', { html: ico('rotate', 24), style: 'display:contents' })));

  // 介面旁邊 10 px 內的點選不算，手指稍微偏掉也不會點到地圖
  const nearUi = (x, y) => { for (const e of root.querySelectorAll('.hud .plate,.hud .board,.tools,.svc,.tbar,.tray,.legend,.quick button,.zoom,.mini button,.mini .frame,.toast,.coach,.demo,.pane,.hold')) { if (!e.offsetParent && getComputedStyle(e).position != 'fixed') continue; const r = e.getBoundingClientRect(); if (r.width && x > r.left - 10 && x < r.right + 10 && y > r.top - 10 && y < r.bottom + 10) return true } return false };
  return { bar, layer, zoom, cb, draw, show, tap, lift(x, y) { hold(grips[1], x, y, 'c'); return !!held }, auto, clear, update, nearUi, get held() { return !!held } } }
