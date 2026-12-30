// 鏡頭與輸入：平移、旋轉、縮放（對準游標）、慣性、觸控。只處理畫布上的指標事件。
import * as THREE from 'three';
import { N, CELL, HALF } from './data.js';
import { createClear } from './world-clear.js';
export const FOV = 32, DMIN = 45;
const DEG = Math.PI / 180, clamp = (v, a, b) => v < a ? a : v > b ? b : v, TANF = Math.tan(FOV * DEG / 2);
export function createCam({ canvas, on, W }) {
  const cam = new THREE.PerspectiveCamera(FOV, 1, 1, 9000);
  const g = { x: 0, y: 0, z: 0, d: 430, yaw: -.5, p: 47 * DEG, f: FOV }, c = { ...g }, v = { x: 0, z: 0 };   // g＝目標，c＝目前
  let vw = 1, vh = 1, tool = false, fly = 0, moved = 9, still = matchMedia('(prefers-reduced-motion: reduce)').matches, tour = null, free = null, tf = TANF, pull = 1; // tour：開局的空拍；free：拍照時的鏡頭（可以壓低、離地、換焦段、跟著東西走），平常是 null，y 固定 0、f 固定 32
  // 擋到鏡頭時自動讓開的量：l 抬高多少、m 退後幾倍。玩家自己調的角度（g、c）不變，過了就慢慢回來
  const clr = createClear(W), D0 = { l: 0, m: 1 }, D1 = { l: 0, m: 1 }, D2 = { l: 0, m: 1 }, go = { l: 0, m: 0, x: 0, z: 0, px: 0, pz: 0 }, eff = s => free || !D0.l && D0.m === 1 ? s : { ...s, p: Math.max(s.p, Math.min(82 * DEG, s.p + D0.l)), d: s.d * D0.m };
  function steer(dt, now) {
    if (free) { D0.l = go.l = go.m = go.x = go.z = 0; D0.m = 1; go.px = c.x; go.pz = c.z; return } if (now) go.x = go.z = 0; else if (dt > 0) { const k = Math.min(1, dt * 12), lim = c.d * 3; go.x += (clamp((c.x - go.px) / dt, -lim, lim) - go.x) * k; go.z += (clamp((c.z - go.pz) / dt, -lim, lim) - go.z) * k } go.px = c.x; go.pz = c.z;
    const a = clr.solve(c, D0, D1); let q = D1; if (!now) { const b = clr.solve({ ...g, x: g.x + go.x * .4, z: g.z + go.z * .4 }, D0, D2); if (b > a) q = D2 } // 順便看前面一點，快到了就先抬
    if (now || still) { D0.l = q.l; D0.m = q.m; go.l = go.m = 0; return } const w = a && !clr.see(c, D0.l, D0.m) ? 15 : clr.cost(q.l, q.m) > clr.cost(D0.l, D0.m) ? 9 : 3, n = Math.max(1, Math.ceil(dt / .02)), h = dt / n; for (let i = 0; i < n; i++) for (const k of ['l', 'm']) { go[k] += ((q[k] - D0[k]) * w * w - 2 * w * go[k]) * h; D0[k] += go[k] * h }
    if (Math.abs(D0.l - q.l) < 1e-3 && Math.abs(D0.m - q.m) < 1e-3 && Math.abs(go.l) + Math.abs(go.m) < .01) { D0.l = q.l; D0.m = q.m; go.l = go.m = 0 } }
  const AX = ['x', 'y', 'z', 'd', 'yaw', 'p', 'f'], vel = Object.fromEntries(AX.map(n => [n, 0]));
  const halt = () => { if (tour) { tour = null; Object.assign(g, c); lim(g) } }; // 玩家一動手，鏡頭就停在當下的位置
  const dMax = () => 3300 * clamp(1.25 / (vw / vh), 1, 1.9);
  // 由鏡頭狀態直接算，不必等矩陣更新
  const basis = s => { const sp = Math.sin(s.p), cp = Math.cos(s.p), sy = Math.sin(s.yaw), cy = Math.cos(s.yaw); return { ex: s.x + sy * cp * s.d, ey: s.y + sp * s.d, ez: s.z + cy * cp * s.d, fx: -sy * cp, fy: -sp, fz: -cy * cp, rx: cy, rz: -sy, ux: -sy * sp, uy: cp, uz: -cy * sp } };
  const ray = (px, py, s = c) => { const r = canvas.getBoundingClientRect(), nx = ((px - r.left) / r.width * 2 - 1) * tf * vw / vh, ny = (1 - (py - r.top) / r.height * 2) * tf, b = basis(eff(s)); return { ox: b.ex, oy: b.ey, oz: b.ez, x: b.fx + b.rx * nx + b.ux * ny, y: b.fy + b.uy * ny, z: b.fz + b.rz * nx + b.uz * ny } };
  const ground = (px, py, s = c, y = s.y) => { const r = ray(px, py, s); if (r.y > -.02) return null; const t = (y - r.oy) / r.y; return t > 0 && t < 2e4 ? { x: r.ox + r.x * t, z: r.oz + r.z * t } : null };
  const knoll = s => { if (s.d > 520 || !W.groundY) return 0; const Y = W.groundY, r = 13, h = (Y(s.x, s.z) * 2 + Y(s.x - r, s.z) + Y(s.x + r, s.z) + Y(s.x, s.z - r) + Y(s.x, s.z + r)) / 6, t = clamp((520 - s.d) / 300, 0, 1); return Math.max(0, h - .6) * t * t * (3 - 2 * t) };
  const lim = s => { s.x = clamp(s.x, -HALF, HALF); s.z = clamp(s.z, -HALF, HALF); if (free) { s.d = clamp(s.d, free.min, dMax()); s.p = clamp(s.p, free.low, 86 * DEG); s.y = clamp(s.y, 0, 240); s.f = clamp(s.f, 8, 80); return } s.d = clamp(s.d, DMIN, dMax()); s.p = clamp(s.p, 25 * DEG, 80 * DEG); s.y = knoll(s); s.f = FOV };
  const shift = (dx, dz) => { g.x += dx; g.z += dz; c.x += dx; c.z += dz; lim(g); lim(c); moved = 0 };
  const zoomAt = (f, px, py) => { halt(); if (free) { g.d *= f; lim(g); fly = 0; moved = 0; return } const d = clamp(g.d * f, DMIN, dMax()), k = d / g.d, a = px === undefined ? null : ground(px, py, g); if (a && Math.hypot(a.x - g.x, a.z - g.z) < g.d * 3) { g.x = a.x + (g.x - a.x) * k; g.z = a.z + (g.z - a.z) * k } g.d = d; lim(g); fly = 0; moved = 0 };
  const rotate = (dy, dp, now) => { halt(); g.yaw += dy; g.p += dp; lim(g); if (now) { c.yaw += dy; c.p += dp; lim(c) } fly = 0; moved = 0 };
  // 拍照時的平移：畫面跟著手指走。鏡頭放得越低，上下拖就越偏向升降
  const slide = (px, py) => { const k = 2 * c.d * tf / vh, a = -px * k, b = py * k, sp = Math.sin(c.p), cp = Math.cos(c.p), sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), t = clamp((c.p / DEG - 12) / 23, 0, 1), up = (1 - t * t * (3 - 2 * t)) * b * cp, f = (b - up * cp) / Math.max(sp, .12); g.y = c.y = clamp(c.y + up, 0, 240); shift(cy * a - sy * f, -sy * a - cy * f) };
  const cellOf = p => { if (!p) return null; const x = Math.floor((p.x + HALF) / CELL), z = Math.floor((p.z + HALF) / CELL); return x >= 0 && z >= 0 && x < N && z < N ? { x, z } : null };
  // 沿視線走格子：先碰到的建築算點到它；沒有就是地面
  const pick = (px, py, flat = tool && !W.pickTall) => {
    const r = ray(px, py), e = ground(px, py, c, 0); if (flat && W.pickRail && W.sim.nRail && r.y < -.05) { const y1 = 32, st = 3 / (Math.hypot(r.x, r.z) || 1e-6); for (let t = Math.max(0, (y1 - r.oy) / r.y), t1 = (11 - r.oy) / r.y; t < t1; t += Math.min(st, (t1 - t) / 2 + .02)) { const q = cellOf({ x: r.ox + r.x * t, z: r.oz + r.z * t }), i = q && q.z * N + q.x; if (q && W.sim.rl[i] && W.rail.deckY(i) + 1.2 > r.oy + r.y * t) return q } } const up = (q, x, z) => W.sim.terrain[q.z * N + q.x] == 2 ? W.groundY(x, z) : 0; if (flat && W.pickHill && r.y < -.005) { const st = 3 / (Math.hypot(r.x, r.z) || 1e-6); for (let t = Math.max(0, (180 - r.oy) / r.y), t1 = -r.oy / r.y; t < t1; t += Math.min(st, (t1 - t) / 2 + .02)) { const x = r.ox + r.x * t, z = r.oz + r.z * t, q = cellOf({ x, z }); if (q && up(q, x, z) > r.oy + r.y * t) return q } } if (flat || !W.heightOfCell) return cellOf(e);
    if (r.y > -.005) return null; const top = 260, t0 = Math.max(0, (top - r.oy) / r.y), t1 = -r.oy / r.y, hl = Math.hypot(r.x, r.z) || 1e-6, st = 4 / hl;
    for (let t = t0; t < t1; t += Math.min(st, (t1 - t0) / 8 + .01)) { const q = cellOf({ x: r.ox + r.x * t, z: r.oz + r.z * t }); if (q && Math.max(W.heightOfCell(q.x, q.z), up(q, r.ox + r.x * t, r.oz + r.z * t), W.elev && W.sim.elev?.[q.z * N + q.x] ? W.elev.deckY(q.z * N + q.x, r.ox + r.x * t, r.oz + r.z * t) + .9 : 0, q && W.rail?.top(q.z * N + q.x) || 0) > r.oy + r.y * t) return q }
    return cellOf(e) };
  // —— 指標 ——
  const P = new Map, off = []; const listen = (t, e, f, o) => { t.addEventListener(e, f, o); off.push(() => t.removeEventListener(e, f, o)) };
  let mode = null, sx = 0, sy = 0, lx = 0, ly = 0, lt = 0, drag = false, last = null, timer = 0, downSent = false, pinch = null, tapDead = false, space = false, finger = false, t0 = 0, turn = 0, grow = 0, spun = false, ht = 0; // ht：長按計時；finger：這一下是手指或觸控筆
  const same = (a, b) => a === b || a && b && a.x == b.x && a.z == b.z, tell = (k, a) => { try { on[k]?.(a) } catch (e) { console.error(e) } };
  const sendDown = () => { clearTimeout(timer); if (mode == 'draw' && !downSent) { downSent = true; last = pick(sx, sy); tell('down', last) } };
  const arm = () => { clearTimeout(ht); if (tool || tapDead) return; const x = sx, y = sy; ht = setTimeout(() => { if (mode == 'tap' && !drag && P.size == 1 && on.hold?.({ cell: pick(x, y), x, y })) mode = 'held' }, 430) }; // 按著不動：長按
  const cancel = () => { clearTimeout(timer); clearTimeout(ht); if (mode == 'draw' && downSent) tell('cancel'); mode = null; downSent = false };
  const two = () => { const [a, b] = [...P.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), a: Math.atan2(b.y - a.y, b.x - a.x) } };
  const pinchFree = () => { const n = two(), [a, b] = [...P.values()], [A, B] = pinch.s, ya = a.y - A.y, yb = b.y - B.y, zm = Math.log(n.d / pinch.d0); let da = n.a - pinch.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; turn += da;
    if (!pinch.k) { if (Math.abs(zm) > .08 || Math.abs(turn) > .16 || Math.hypot(n.x - pinch.x0, n.y - pinch.y0) > 34) pinch.k = 'zoom'; else if (Math.min(Math.abs(ya), Math.abs(yb)) > 9 && ya * yb > 0) pinch.k = 'tilt' }
    if (pinch.k == 'tilt') rotate(0, (n.y - pinch.y) * .0055); else if (pinch.k) { if (!free.orbit) slide(n.x - pinch.x, n.y - pinch.y); zoomAt(pinch.d / n.d); if (Math.abs(turn) > .16) rotate(da, 0) } snap(); Object.assign(pinch, n) };
  const startPinch = () => { mode = 'pinch'; pinch = two(); pinch.s = [...P.values()].map(q => ({ ...q })); pinch.d0 = pinch.d; pinch.x0 = pinch.x; pinch.y0 = pinch.y; tapDead = true; turn = grow = 0; spun = false; v.x = v.z = 0 };
  listen(canvas, 'pointerdown', e => {
    if (e.pointerType == 'mouse' && P.size) return; e.preventDefault(); canvas.focus?.({ preventScroll: true }); document.activeElement && document.activeElement != document.body && document.activeElement != canvas && document.activeElement.blur?.();
    try { canvas.setPointerCapture(e.pointerId) } catch { } P.set(e.pointerId, { x: e.clientX, y: e.clientY }); const gliding = Math.hypot(v.x, v.z) > c.d * .05; halt(); v.x = v.z = 0; fly = 0;
    if (P.size == 2) { if (mode == 'grab') tell('drop', true); cancel(); startPinch(); return } if (P.size > 2) return;
    finger = e.pointerType != 'mouse'; t0 = e.timeStamp; tapDead = finger && gliding; /* 點一下只是要讓畫面停住，不算點選 */ sx = lx = e.clientX; sy = ly = e.clientY; lt = e.timeStamp; drag = false; downSent = false; last = null;
    if (finger) { mode = 'tap'; if (tool && on.grab?.(sx, sy)) mode = 'grab'; else arm(); return }
    if (e.button == 2 || e.button == 0 && e.ctrlKey) mode = 'rot'; /* Ctrl＋左鍵：觸控板沒有右鍵拖曳 */ else if (e.button == 1) mode = 'pan'; else if (e.button == 0) mode = tool && !space ? 'draw' : 'pan'; else mode = null; if (mode == 'pan' && e.button == 0 && !space) { mode = 'tap'; arm() }
    if (mode == 'draw') sendDown() });
  listen(canvas, 'pointermove', e => {
    const q = P.get(e.pointerId); if (!q) { if (e.pointerType != 'touch') hover(e.clientX, e.clientY); return }
    q.x = e.clientX; q.y = e.clientY; const x = e.clientX, y = e.clientY;
    if (mode == 'pinch' && P.size >= 2 && free) return pinchFree(); if (mode == 'pinch' && P.size >= 2) { const n = two(), a = ground(pinch.x, pinch.y, g), b = ground(n.x, n.y, g); if (a && b) shift(clamp(a.x - b.x, -g.d, g.d), clamp(a.z - b.z, -g.d, g.d)); zoomAt(pinch.d / n.d, n.x, n.y); let da = n.a - pinch.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; if (Math.abs(da) < .6 && n.d > 70) { grow += Math.log(n.d / pinch.d); if (spun) spin(da, n.x, n.y); else { turn += da; if (Math.abs(turn) > .3 && Math.abs(turn) > Math.abs(grow) * 1.2) spun = true } } snap(); pinch = n; return }
    if (mode == 'held' && Math.hypot(x - sx, y - sy) > (finger ? 10 : 6)) mode = on.lift?.(sx, sy) ? 'grab' : null; if (mode == 'held') return; // 長按之後繼續拖：把建築拿起來
    if (mode == 'grab') { lx = x; ly = y; lt = e.timeStamp; tell('drag', { x, y }); return }
    if (!drag && Math.hypot(x - sx, y - sy) > (finger ? 12 : 6)) { drag = true; if (mode == 'draw') sendDown(); if (mode == 'tap') mode = 'pan'; canvas.style.cursor = mode == 'pan' ? 'grabbing' : mode == 'rot' ? 'move' : '' }
    if (mode == 'pan' && drag && free) { if (free.orbit) rotate((lx - x) * .006, (y - ly) * .0045, true); else slide(x - lx, y - ly) }
    else if (mode == 'pan' && drag) { const a = ground(lx, ly), b = ground(x, y); if (a && b) { const dx = clamp(a.x - b.x, -c.d, c.d), dz = clamp(a.z - b.z, -c.d, c.d), dt = Math.max(4, e.timeStamp - lt) / 1000; shift(dx, dz); v.x += (dx / dt - v.x) * .4; v.z += (dz / dt - v.z) * .4 } }
    else if (mode == 'rot' && drag) rotate((lx - x) * .0055, (y - ly) * .004, still);
    else if (mode == 'draw' && downSent) { const q = pick(x, y, true); if (!same(q, last)) { last = q; tell('move', q); hovered = q; tell('hover', q) } }
    lx = x; ly = y; lt = e.timeStamp });
  const end = (e, lost) => {
    if (!P.delete(e.pointerId)) return; canvas.style.cursor = ''; clearTimeout(ht);
    if (mode == 'pinch') { if (P.size >= 2) startPinch(); else { mode = null; if (P.size == 1) { const q = [...P.values()][0]; sx = lx = q.x; sy = ly = q.y; drag = false; mode = 'tap'; tapDead = true; lt = e.timeStamp } } return } if (P.size) return;
    if (mode == 'grab') { mode = null; tell('drop', lost); return } if (mode == 'held') { mode = null; return }
    if (lost) { cancel(); return }
    if (mode == 'draw') { sendDown(); tell('up', last) } else if (mode == 'tap' && !tapDead && !tool && !drag && e.timeStamp - t0 > 430 && on.hold?.({ cell: pick(sx, sy), x: sx, y: sy })); /* 畫面太忙、計時器來不及：放開時再補 */ else if (mode == 'tap' && !tapDead && !(finger && e.timeStamp - t0 > 700)) tell('click', pick(e.clientX, e.clientY)); else if (mode == 'rot' && !drag && (tool || !on.menu?.({ cell: pick(e.clientX, e.clientY), x: e.clientX, y: e.clientY }))) tell('cancel');
    if (mode == 'pan' && (still || e.timeStamp - lt > 60)) v.x = v.z = 0; if (finger) { const m = Math.hypot(v.x, v.z), top = c.d * 1.8; if (m > top) { v.x *= top / m; v.z *= top / m } } mode = null };
  listen(canvas, 'pointerup', e => end(e, false)); listen(canvas, 'pointercancel', e => end(e, true)); listen(canvas, 'lostpointercapture', e => P.has(e.pointerId) && end(e, true));
  let hovered = null; const hover = (x, y) => { hx = x; hy = y; const q = pick(x, y); if (!same(q, hovered)) { hovered = q; tell('hover', q) } }; let hx = -1, hy = -1;
  listen(canvas, 'pointerleave', e => { if (!P.size) { hx = -1; if (hovered) { hovered = null; tell('hover', null) } } });
  for (const k of ['contextmenu', 'dragstart', 'selectstart', 'gesturestart']) listen(canvas, k, e => e.preventDefault());
  const stop = e => { if (e.cancelable) e.preventDefault() }; listen(canvas, 'touchstart', stop, { passive: false }); listen(canvas, 'touchmove', stop, { passive: false });
  listen(canvas, 'wheel', e => { e.preventDefault(); const k = e.deltaMode == 1 ? 30 : e.deltaMode == 2 ? 300 : 1, d = clamp(e.deltaY * k, -240, 240); zoomAt(Math.exp(d * (e.ctrlKey ? .01 : .0016)), e.clientX, e.clientY) }, { passive: false });
  const spin = (a, px, py) => { const p = ground(px, py, g); if (p) { const s = Math.sin(a), k = Math.cos(a), dx = g.x - p.x, dz = g.z - p.z; g.x = p.x + dx * k + dz * s; g.z = p.z - dx * s + dz * k } g.yaw += a; lim(g) }, snap = () => { Object.assign(c, g); moved = 0 };
  // —— 鍵盤 ——
  const K = new Set, KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract', 'ShiftLeft', 'ShiftRight']; let ef = 0, es = 0; // ef、es：滑鼠推到視窗邊緣的方向
  const typing = e => { const t = e.target; return t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) };
  listen(window, 'keydown', e => { if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return; if (e.code == 'Space' && (e.target == document.body || e.target == canvas)) space = true; if (KEYS.includes(e.code)) { K.add(e.code); if (e.code.startsWith('Arrow') && (e.target == document.body || e.target == canvas)) e.preventDefault() } });
  listen(window, 'keyup', e => { K.delete(e.code); if (e.code == 'Space') space = false }); listen(window, 'blur', () => { K.clear(); space = false });
  canvas.style.touchAction = 'none'; canvas.style.outline = 'none'; canvas.style.userSelect = canvas.style.webkitUserSelect = 'none';
  // 拍照時眼睛不可以卡在房子或山裡：近拍遇到牆就往前縮，遠拍只管眼睛那一點
  const solid = (x, y, z) => { if (W.groundY && y < W.groundY(x, z) + 1.1) return true; const q = cellOf({ x, z }); if (q && W.elev && W.sim.elev?.[q.z * N + q.x]) { const d = W.elev.deckY(q.z * N + q.x, x, z); if (y < d + 1.6 && (y > d - 2 || d < 4)) return true } const rt = q && W.rail?.top(q.z * N + q.x); if (rt && y < rt + .8 && y > (W.sim.stAt[q.z * N + q.x] ? 6 : rt - 4)) return true; return !!q && !!W.heightOfCell && W.heightOfCell(q.x, q.z) + .8 > y };
  const reach = b => { const X = b.ex - c.x, Y = b.ey - c.y, Z = b.ez - c.z, at = t => solid(c.x + X * t, c.y + Y * t, c.z + Z * t), st = Math.max(.012, 2.5 / c.d); let t = 0; if (c.d < 90) { while (t < 1 && at(t)) t += st; if (t >= 1) { while (t < 1 + 70 / c.d && at(t)) t += st; return t } for (; t < 1; t += st) if (at(t)) return Math.max(.1, t - st * 1.5); return 1 } for (t = 1; t > .25 && at(t);) t -= st; return t };
  const place = (dt = 0) => { const e = eff(c), b = basis(e); tf = c.f == FOV ? TANF : Math.tan(c.f * DEG / 2); cam.fov = c.f; if (free) return shoot(b, dt); E.set(b.ex, b.ey, b.ez); A.set(c.x, c.y, c.z); glide(dt); cam.position.copy(E); cam.up.set(0, 1, 0); cam.lookAt(A); cam.near = Math.max(1, e.d * .05); cam.far = e.d * 3 + 7500; cam.aspect = vw / vh; cam.updateProjectionMatrix(); cam.updateMatrixWorld() };
  const E = new THREE.Vector3, A = new THREE.Vector3, E0 = new THREE.Vector3, A0 = new THREE.Vector3; let mix = 1, mixT = 1, mixUp = 0; // E 眼睛、A 看的地方；換鏡位時從舊的滑到新的
  // 從一個方向轉到另一個方向：用角度轉。只拉直線的話，前後相反時畫面會在中間突然翻過去
  const turn3 = (e0, a0, e1, a1, k, q) => { const x0 = a0.x - e0.x, y0 = a0.y - e0.y, z0 = a0.z - e0.z, x1 = a1.x - e1.x, y1 = a1.y - e1.y, z1 = a1.z - e1.z, l0 = Math.hypot(x0, y0, z0) || 1, l1 = Math.hypot(x1, y1, z1) || 1; turn3.on = (x0 * x1 + y0 * y1 + z0 * z1) / l0 / l1 < -.1; const h0 = Math.atan2(x0, z0), w = Math.atan2(x1, z1) - h0, h = h0 + Math.atan2(Math.sin(w), Math.cos(w)) * k, p0 = Math.asin(y0 / l0), p = p0 + (Math.asin(y1 / l1) - p0) * q, l = l0 + (l1 - l0) * k; return turn3.v.set(Math.sin(h) * Math.cos(p), Math.sin(p), Math.cos(h) * Math.cos(p)).multiplyScalar(l) }; turn3.v = new THREE.Vector3;
  const glide = dt => { if (mix < 1) { mix = Math.min(1, mix + dt / mixT); const k = mix * mix * (3 - 2 * mix); turn3(E0, A0, E, A, k, k); E.lerpVectors(E0, E, k); E.y += Math.sin(k * Math.PI) * mixUp; if (turn3.on || !free) A.copy(E).add(turn3.v); else A.lerpVectors(A0, A, k) } };
  function shoot(b, dt) {
    const s = free.drive; let ux = 0, uy = 1, uz = 0; if (s) { E.set(s.ex, s.ey, s.ez); A.set(s.ax, s.ay, s.az); if (s.up) { ux = s.ux; uy = s.uy; uz = s.uz } } else { const w = reach(b); pull = dt ? pull + (w - pull) * (1 - Math.exp(-dt * (w < pull ? 10 : 2.6))) : w; E.set(c.x + (b.ex - c.x) * pull, c.y + (b.ey - c.y) * pull, c.z + (b.ez - c.z) * pull); A.set(c.x, c.y, c.z) }
    glide(dt); const l = E.distanceTo(A); cam.position.copy(E); cam.up.set(ux, uy, uz); cam.lookAt(A); cam.near = s?.near || clamp(l * .03, .35, 12); cam.far = Math.max(c.d, l) * 3 + 7500; cam.aspect = vw / vh; cam.updateProjectionMatrix(); cam.updateMatrixWorld() }
  const api = {
    // —— 拍照用 ——
    get free() { return free }, setFree(o) { if (!o == !free) { if (o) Object.assign(free, o); return } halt(); v.x = v.z = 0; if (o) { free = { min: 12, low: 1.5 * DEG, orbit: false, own: false, drive: null, ...o }; pull = mix = 1 } else { free = null; mix = 1; fly = still ? 0 : 1 } lim(g); if (!free) { lim(c); if (still) snap(); steer(0, true) } moved = 0; place() },
    put(o, now) { Object.assign(g, o); lim(g); if (now) { snap(); pull = 1; steer(0, true); place() } else fly = 1; moved = 0 }, // 改鏡頭的目標：x、z 是世界座標
    hold() { const e = cam.position.clone(), l = e.distanceTo(A) || 40; return [e, e.clone().add(cam.getWorldDirection(new THREE.Vector3).multiplyScalar(l))] }, blend(sec = 1, from = this.hold(), up = 0) { E0.copy(from[0]); A0.copy(from[1]); mix = still ? 1 : 0; mixT = sec; mixUp = up /* 中途拱起來多高 */ }, cutNow() { mix = 1 }, aimAt: turn3, place, solid, ray,
    cam, g, c, pick, ground, cellOf, get tool() { return tool }, get view() { return eff(c) }, clear: clr, get moving() { return moved < .25 },
    setTool(b) { tool = !!b; if (mode == 'draw' && !b) { mode = null; downSent = false; clearTimeout(timer) } hovered = null },
    pan(dx, dy) { const r = canvas.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, a = ground(x, y), b = ground(x + dx, y + dy); if (a && b) shift(b.x - a.x, b.z - a.z); fly = 0 }, // 以螢幕像素平移
    edge(f, s) { ef = f; es = s }, resize(w, h) { vw = w; vh = h; lim(g); lim(c); place() }, rotate, zoom: f => zoomAt(f),
    focus(x, z, dist, yaw, p) { tour = null; g.x = (x + .5) * CELL - HALF; g.z = (z + .5) * CELL - HALF; if (dist) g.d = dist; if (yaw != null) g.yaw = c.yaw + Math.atan2(Math.sin(yaw - c.yaw), Math.cos(yaw - c.yaw)); if (p != null) g.p = p; lim(g); v.x = v.z = 0; fly = still ? 0 : 1; if (still) snap(); moved = 0 },
    jump(x, z, d, yaw, p) { tour = null; g.x = (x + .5) * CELL - HALF; g.z = (z + .5) * CELL - HALF; if (d) g.d = d; if (yaw !== undefined) g.yaw = yaw; if (p !== undefined) g.p = p; lim(g); v.x = v.z = 0; fly = 0; snap(); steer(0, true); place() },
    // 從高空看一眼整張地圖，再飛到原本要看的地方
    sweep(sec = 5) { if (still) return false; const b = { ...g }, a = { x: b.x * .15, z: b.z * .15, d: dMax() * .8, yaw: b.yaw - .7, p: 66 * DEG }; lim(a); tour = { a, b, t: 0, sec }; Object.assign(c, a); place(); return true },
    info: () => ({ x: (c.x + HALF) / CELL - .5, z: (c.z + HALF) / CELL - .5, dist: c.d, yaw: c.yaw, pitch: c.p }),
    corners: () => { const r = canvas.getBoundingClientRect(); return [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => { const q = ray(r.left + a * r.width, r.top + b * r.height), t = q.y < -.03 ? Math.min(9e3, -q.oy / q.y) : 9e3; return { x: q.ox + q.x * t, z: q.oz + q.z * t } }) },
    update(dt) {
      moved += dt; const R = (K.size || ef || es) && !typing({ target: document.activeElement }) ? 1 : 0;
      if (R) { const f = (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0) + ef, s = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0) + es, sp = g.d * 1.05 * dt * (K.has('ShiftLeft') || K.has('ShiftRight') ? 2.2 : 1), zk = (K.has('Minus') || K.has('NumpadSubtract') ? 1 : 0) - (K.has('Equal') || K.has('NumpadAdd') ? 1 : 0), a = Math.sin(g.yaw), b = Math.cos(g.yaw);
        if (f || s) { halt(); g.x += (-a * f + b * s) * sp; g.z += (-b * f - a * s) * sp; fly = 0; v.x = v.z = 0; moved = 0 }
        const y = (K.has('KeyQ') ? 1 : 0) - (K.has('KeyE') ? 1 : 0), p = (K.has('KeyR') ? 1 : 0) - (K.has('KeyF') ? 1 : 0); if (y || p) rotate(y * dt * 1.7, p * dt * .9); if (zk) zoomAt(Math.exp(zk * dt * 1.7)) }
      if (!P.size && (v.x || v.z)) { shift(v.x * dt, v.z * dt); const k = Math.exp(-dt * (finger ? 6.5 : 5.2)); v.x *= k; v.z *= k; if (Math.hypot(v.x, v.z) < c.d * .01) v.x = v.z = 0 }
      if (tour) { const { a, b, sec } = tour, t = Math.min(1, tour.t += dt / sec), s = t < .12 ? 0 : (q => q * q * q * (q * (q * 6 - 15) + 10))((t - .12) / .88), d = a.d * (b.d / a.d) ** s, k = (d - b.d) / Math.max(1, a.d - b.d); c.d = d; c.x = b.x + (a.x - b.x) * k; c.z = b.z + (a.z - b.z) * k; c.yaw = a.yaw + (b.yaw - a.yaw) * s; c.p = a.p + (b.p - a.p) * s; moved = 0; if (t >= 1) { tour = null; Object.assign(c, g) } steer(dt); place(); return }
      lim(g); const k = 1 - Math.exp(-dt * (still ? 40 : 13)), soft = fly && !still; let e = 0; for (const n of AX) { if (soft) { /* 飛過去：慢慢起步、慢慢停 */ const m = Math.max(1, Math.ceil(dt / .02)), h = dt / m, w = 5.4; for (let i = 0; i < m; i++) { vel[n] += ((g[n] - c[n]) * w * w - 2 * w * vel[n]) * h; c[n] += vel[n] * h } } else { vel[n] = 0; c[n] += (g[n] - c[n]) * k } e += Math.abs(g[n] - c[n]) / (n == 'yaw' || n == 'p' ? .01 : c.d * .01) } if (e < .02) { Object.assign(c, g); fly = 0; for (const n of AX) vel[n] = 0 } else moved = 0;
      if (free?.own) return; /* 跟拍時由 world-shot.js 等車子走完這一格再擺 */ steer(dt); place(dt); if (!free && hx >= 0 && !P.size && moved < .05) hover(hx, hy) },
    dispose() { off.forEach(f => f()); clearTimeout(timer); clearTimeout(ht) } };
  return api }
