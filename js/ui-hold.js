// 長按建築（電腦也可以按右鍵）：跳出小選單，移動、拆除、停用、看資料。按住不放直接拖，就是搬家
import { CELL, HALF, LINES, ix, inMap } from './data.js';
import { el, cls, css, txt, clamp, cash } from './ui-kit.js';
import { ico } from './ui-icons.js';
export function createHold(C) {
  const { S, root, world, audio, dock, top } = C, sim = () => C.sim, w = v => v * CELL - HALF; let cur = null, box = null;
  const act = (id, i, t, sub, fn, c = '') => el('button' + c + '#hold-' + id, { onclick: fn }, el('span', { html: ico(i, 26), style: 'display:contents' }), el('b', 0, t), el('small', 0, sub || ' '));
  function close(keep) { if (!cur) return; cur = null; box.remove(); box = null; if (!keep && S.pane?.k != 'inspect') world.select?.(null) }
  // 附近一格內的電塔也算，手指不用很準
  function tower(c) { const s = sim(); for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) if (inMap(c.x + a, c.z + b) && s.pyl?.[ix(c.x + a, c.z + b)]) return { x: c.x + a, z: c.z + b }; return null }
  function open({ cell }) {
    if (S.tool || S.away || S.bare || !cell || !inMap(cell.x, cell.z) || C.busy()) return false; const s = sim(), id = s.cellB[ix(cell.x, cell.z)], b = id ? s.buildings.get(id) : null, p = b ? null : tower(cell); if (!b && !p || !s.isOwned(cell.x, cell.z)) return false;
    close(); C.clean(); if (S.touch && navigator.vibrate) try { navigator.vibrate(14) } catch { } audio.play('open');
    let head, acts, h = 9; if (b) {
      const i = s.inspect(b.x, b.z) || {}, mv = s.previewMove(b.id, b.x, b.z, b.rot), r = s.previewBulldoze(b.x, b.z, b.x, b.z), svc = b.kind == 'svc'; h = Math.min(46, (world.W.build.info(b)?.h || 8) * clamp(b.progress, .15, 1));
      const doze = act('doze', 'doze', '拆除', C.bill(r), () => { if (svc && !doze.sure) { doze.sure = 1; txt(doze.children[1], '確定拆除'); cls(doze, 'sure', true); audio.play('ask'); return } close(); C.doze([b.x, b.z, b.x, b.z]) }, '.cut');
      acts = [act('move', 'move', '移動', cash(mv.cost), () => { close(true); C.startMove(b) }), doze, svc && act('on', b.on ? 'pause' : 'play', b.on ? '停用' : '啟用', b.on ? '省維護費' : '', () => { s.setOn(b.id, !b.on); audio.play(b.on ? 'tick' : 'tock'); close() }), act('info', 'info', '看資料', '', () => { const x = b.x, z = b.z; close(true); C.inspect(x, z) })]; head = [i.title || '建築', b.progress < 1 ? '施工中' : i.sub]; world.select?.(b) }
    else { const q = s.previewCut('wire', p.x, p.z, p.x, p.z); h = 22; head = ['電塔', q.edges.length ? `接著 ${q.edges.length} 條線` : '沒有接線']; acts = [act('cut', 'cut', '拆除', q.refund ? '退回 ' + cash(q.refund) : '', () => { close(); C.cut(p) }, '.cut'), act('wire', 'wire', '拉線', '從這裡接', () => { close(); C.wireFrom(p) })] }
    box = el('section.hold.board', { role: 'dialog', 'aria-label': head[0] }, el('header', 0, el('b', 0, head[0]), head[1] && el('small', 0, head[1])), el('div.acts', 0, acts), el('i.tail')); root.append(box); cur = { b, x: b ? w(b.x + b.w / 2) : w(p.x + .5), z: b ? w(b.z + b.d / 2) : w(p.z + .5), h, W: box.offsetWidth, H: box.offsetHeight }; place(); return true }
  function place() {
    const c = cur, a = world.project(c.x, c.h, c.z), g = world.project(c.x, 0, c.z), T = top.firstChild.getBoundingClientRect().bottom + 6, B = dock.getBoundingClientRect().top - 8; if (!a.visible && (a.x < -80 || a.x > innerWidth + 80 || a.y < -80 || a.y > innerHeight + 80)) return close();
    let y = a.y - c.H - 14, under = false; if (y < T) { const v = g.y + 26; if (v + c.H <= B) { y = v; under = true } else y = clamp(y, T, Math.max(T, B - c.H)) } const x = clamp(a.x - c.W / 2, 8, Math.max(8, innerWidth - c.W - 8)); css(box, 'transform', `translate(${Math.round(x)}px,${Math.round(y)}px)`); css(box, '--ax', clamp(a.x - x, 18, c.W - 18).toFixed(0) + 'px'); cls(box, 'under', under) }
  addEventListener('pointerdown', e => { if (cur && !box.contains(e.target) && e.target != C.canvas) close() }, true);
  return { open, close, get on() { return !!cur }, lift(x, y) { const b = cur?.b; if (!b) return false; close(true); return C.startMove(b, { x, y }) }, update() { if (!cur) return; if (cur.b && !sim().buildings.has(cur.b.id)) return close(); place() } } }
