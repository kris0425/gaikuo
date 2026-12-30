// 公車服務：每一站停哪一格路、班車從哪裡開來、誰在等車、上車與下車。只是畫面，不影響模擬。
import { N, CELL, HALF, FLAG, ix, inMap } from './data.js';
import { HW } from './world-roads.js';
import { clamp, lerp } from './world-util.js';
const D = [[0, 1], [1, 0], [0, -1], [-1, 0]], STEP = [N, 1, -N, -1], KIND = { bus: 1, depot: 1 }, DOOR = 4.9, EXIT = -.3, HALFW = 1.5; // 前門、後門離車身中心多遠（往車頭為正）；車身半寬
const mid = v => (v + .5) * CELL - HALF, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const up = b => b && KIND[b.type] && b.progress >= 1, frontCell = b => { const [dx, dz] = D[b.rot]; return [b.x + (b.w >> 1) + (dx > 0 ? b.w - (b.w >> 1) : dx < 0 ? -(b.w >> 1) - 1 : 0), b.z + (b.d >> 1) + (dz > 0 ? b.d - (b.d >> 1) : dz < 0 ? -(b.d >> 1) - 1 : 0)] };
// 這格路的哪幾邊是公車站的正面（位元 0–3：+z、+x、−z、−x）。畫停靠格、挪開行道樹用
export function bays(sim, x, z) { let m = 0; for (let k = 0; k < 4; k++) { const a = x + D[k][0], b = z + D[k][1]; if (!inMap(a, b)) continue; const id = sim.cellB[ix(a, b)], q = id && sim.buildings.get(id); if (!up(q) || q.rot != ((k + 2) & 3)) continue; const f = frontCell(q); if (f[0] == x && f[1] == z) m |= 1 << k } return m }

export function createStops(W) {
  const { sim } = W; let L = [], at = new Map, sig = '', T = 0, tick = 0;
  // —— 找出每一站：車頭方向 h（站在右手邊）、停在這格的哪裡 ——
  const mark = () => { const s = []; for (const b of sim.buildings.values()) if (up(b)) s.push(b.id + ':' + b.x + ',' + b.z + ',' + b.rot); return s.sort().join(' ') }; sig = mark();
  function scan() {
    const o = [], n = mark(); for (const b of sim.buildings.values()) if (up(b) && !(b.on === false || b.flags & (FLAG.ABANDON | FLAG.FIRE))) o.push(b); const old = new Map(L.map(q => [q.id, q])); L = []; at.clear();
    for (const b of o) { const [x, z] = frontCell(b), h = (b.rot + 3) & 3; for (const e of [0, 1, -1]) { const X = x + D[h][0] * e, Z = z + D[h][1] * e; if (!inMap(X, Z) || !sim.road[ix(X, Z)] || W.bridgeAt(X, Z)) continue; const a = W.roads.arms(X, Z); if (!a[h] || !a[h ^ 2] || !inMap(X + D[h][0], Z + D[h][1]) || !inMap(X - D[h][0], Z - D[h][1]) || W.roads.junction(X, Z)) continue;
      const J = q => W.roads.junction(X + D[q][0], Z + D[q][1]), s = J(h) ? 4.4 : J(h ^ 2) ? 10.4 : 8, c = ix(X, Z), q = old.get(b.id) || { id: b.id, P: null, due: Math.random() * 6, more: 0 }; Object.assign(q, { b, c, h, s, x: X, z: Z, wx: mid(X), wz: mid(Z), t: sim.road[c] }); L.push(q); (at.get(c) || at.set(c, []).get(c)).push(q); break } }
    if (n != sig) { const A = new Set(sig.split(' ')), B = new Set(n.split(' ')); for (const q of [...A].filter(q => !B.has(q)).concat([...B].filter(q => !A.has(q)))) if (q) { const [x, z] = q.split(':')[1].split(','); W.roads.touch(+x, +z) } } sig = n }
  // —— 路線：在路網上找，不迴轉。狀態＝格×4＋進來時的方向 ——
  const seen = new Int32Array(N * N * 4), from = new Int32Array(N * N * 4); let stamp = 0;
  const road = (x, z) => inMap(x, z) && sim.road[ix(x, z)];
  function search(c0, h0, back, ok, max = 2600) {
    stamp++; const q = [c0 * 4 + h0], dep = [0]; let best = -1, bd = 0; seen[q[0]] = stamp; from[q[0]] = -1; const chain = s => { const o = []; for (; s >= 0; s = from[s]) o.push(s >> 2); return back ? o : o.reverse() };
    for (let k = 0; k < q.length && k < max; k++) { const s = q[k], c = s >> 2, h = s & 3, d = dep[k], x = c % N, z = c / N | 0; if (d && ok(c, h, d)) return chain(s); if (d > bd) { bd = d; best = s } if (d > 34) break;
      const push = (n, g) => { const e = n * 4 + g; if (seen[e] == stamp) return; seen[e] = stamp; from[e] = s; q.push(e); dep.push(d + 1) };
      if (back) { const X = x - D[h][0], Z = z - D[h][1]; if (road(X, Z)) for (const g of [h, (h + 1) & 3, (h + 3) & 3]) push(ix(X, Z), g) } else for (const g of d ? [h, (h + 1) & 3, (h + 3) & 3] : [h]) { const X = x + D[g][0], Z = z + D[g][1]; if (road(X, Z)) push(ix(X, Z), g) } }
    return back && bd > 2 ? chain(best) : null }
  // 派一班車：從看不見的地方出發，停這一站，再接著開往附近兩三站
  function send(s) {
    const V = W.traffic.V, busy = c => V.some(v => v.p[v.j] == c && v.s < 15), up = search(s.c, s.h, true, (c, h, d) => d > 4 && !W.traffic.sees(c) && !busy(c)); if (!up || busy(up[0])) return false; const p = [...up], goals = [s.id]; let c = s.c, h = s.h;
    for (let k = 0; k < 3; k++) { const n = search(c, h, false, (e, g) => { const q = at.get(e); return q && q.some(t => t.h == g && !goals.includes(t.id) && road(t.x + D[g][0], t.z + D[g][1])) }, 1500); if (!n || n.length > 40) break; p.push(...n.slice(1)); c = n[n.length - 1]; const t = at.get(c).find(t => !goals.includes(t.id) && t.h == (STEP.indexOf(c - n[n.length - 2]))); if (!t) break; goals.push(t.id); h = t.h }
    p.push(c + STEP[h]); p.push(...W.traffic.onward(c + STEP[h], h, 16)); const v = W.traffic.spawn(Int32Array.from(p), 'bus', 0, 4, false, null, 1); if (!W.traffic.room(v)) { V.pop(); return false } v.line = 1; v.goals = goals; v.age = .4; return true }
  const runs = () => L.length > 1 || L[0]?.b.type === 'depot'; // 轉運站一座就會發車
  const tod = h => h < 5.2 || h > 23.4 ? 0 : h < 6.5 ? .4 : h < 9.3 ? 1 : h < 16 ? .6 : h < 19.5 ? 1 : h < 21.5 ? .55 : .28;
  function lines(dt) {
    const c = W.cam.c, R = clamp(c.d * .9, 240, 560), f = tod(W.light.hour), V = W.traffic.V; if (!runs() || !f || c.d > 1100) return; let near = 0, n = 0; for (const v of V) if (v.line) { n++; /* 跑完了、又看不見：收班 */ if (!v.goals.length && !v.hold && !W.traffic.sees(v.p[v.j])) v.out = 9 }
    for (const s of L) { s.far = Math.hypot(s.wx - c.x, s.wz - c.z); if (s.far < R) near++ } const cap = Math.min(9, 1 + Math.ceil(near * .8));
    for (const s of L) { if (s.far > R) continue; if ((s.due -= dt) > 0) continue; if (n >= cap || V.some(v => v.goals && v.goals[0] === s.id && !v.out)) { s.due = 1.5 + Math.random() * 2; continue } s.due = send(s) ? (n++, lerp(46, 15, f) * (.8 + Math.random() * .5)) : 6 } }

  // —— 等車的人 ——
  const spots = s => { const o = W.build.of(s.id); if (!o || !o.m.ppl) return null; if (s.m !== o.m) { s.m = o.m; s.S = o.m.ppl.filter(q => q.wait); s.P = null } const a = o.rot * Math.PI / 2; s.cx = o.c[0]; s.cz = o.c[1]; s.ca = Math.cos(a); s.sa = Math.sin(a); s.r = a; return s.S.length ? s : null };
  const toW = (s, x, z) => [s.cx + x * s.ca + z * s.sa, s.cz - x * s.sa + z * s.ca], some = n => Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
  const person = (s, k) => { const q = s.S[k]; let w; for (let i = 0; i < 6; i++) { w = W.people.someone(q.who); if (!/^(sun|runner|elder$)/.test(w.name)) break } w.um = null; if (!q.sit && !w.arm && Math.random() < .45) w.arm = 1; return { w, k, st: 0, x: 0, z: 0, y: q.y || .12, yaw: 0, ph: Math.random() * 6.28, g: 0, sit: 0, a: 1, t: 0 } };
  const seat = (s, p) => { const q = s.S[p.k];[p.x, p.z] = toW(s, q.x, q.z); p.yaw = q.ry + s.r; p.sit = q.sit ? 1 : 0; p.st = 0; p.g = 0; p.a = 1 };
  const freeSlot = s => { const o = s.S.map((_, i) => i).filter(i => !s.P.some(p => p.k == i && p.st != 1 && p.st != 2)); return o.length ? o[Math.random() * o.length | 0] : -1 };
  const go = (p, x, z, v, dt) => { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz), e = Math.min(l, v * dt); if (l > .02) { p.x += dx / l * e; p.z += dz / l * e; p.yaw += wrap(Math.atan2(dx, dz) - p.yaw) * Math.min(1, dt * 9) } p.g += ((l > .15 ? 1 : 0) - p.g) * Math.min(1, dt * 8); p.ph += e / (p.w.s * 2.05) * 6.283; return l < .15 };
  // 車門外、車門裡的位置（bus 在世界座標；右手邊＝(−cos, sin)）
  const door = (v, f, r) => { const s = Math.sin(v.yaw), c = Math.cos(v.yaw); return [v.x + s * f - c * r, v.z + c * f + s * r] };
  function crowd(dt) { // 由行人模組每格呼叫一次
    const c = W.cam.c; if (c.d > 460 || W.layer || !runs()) { for (const s of L) s.P = null; return } const h = W.light.hour, f = tod(h), R = clamp(c.d * .95, 110, 300), typ = W.wx?.gust > .7; let left = W.q.peds * .4;
    for (const s of L) { const d = Math.hypot(s.wx - c.x, s.wz - c.z); if (d > R || !spots(s)) { s.P = null; continue } const want = typ ? 0 : s.S.length * lerp(.0, .85, f); if (!s.P) { s.P = []; for (let n = Math.min(some(want * (.5 + Math.random() * .5)), s.S.length, left); n > 0; n--) { const k = freeSlot(s); if (k < 0) break; const p = person(s, k); seat(s, p); s.P.push(p) } }
      if (dt && (s.more -= dt) < 0) { s.more = lerp(9, 2.2, f) * (.6 + Math.random()); if (s.P.filter(p => p.st != 2).length < want && s.P.length < left) { const k = freeSlot(s); if (k >= 0) { const p = person(s, k), e = Math.random() < .5 ? -1 : 1;[p.x, p.z] = toW(s, e * 8.2, 8.8); p.yaw = s.r - e * 1.57; p.st = 3; p.a = 0; s.P.push(p) } } }
      for (let i = s.P.length - 1; i >= 0; i--) { const p = s.P[i], q = s.S[p.k]; let sit = 0;
        if (p.st == 0) { sit = 1; if (!want && (p.a -= dt * .6) <= 0) { s.P.splice(i, 1); continue } const y = q.ry + s.r; p.yaw += wrap(y - p.yaw) * Math.min(1, dt * 4); p.g += (0 - p.g) * Math.min(1, dt * 8) }
        else if (p.st == 3) { p.a = Math.min(1, p.a + dt * 2.5); const [x, z] = toW(s, q.x, q.z); if (go(p, x, z, 1.5, dt)) p.st = 0 }
        else if (p.st == 1) { const v = p.bus; if ((p.t -= dt) <= 0) { if (v.dwell > 0 || p.in) { const [x, z] = door(v, DOOR, p.in ? .5 : HALFW + .35); if (go(p, x, z, p.in ? 1.3 : 2.1, dt)) p.in = 1; if (p.in && (p.in += dt) > 1.55) { s.P.splice(i, 1); continue } } else { p.st = 3; p.bus = null } } }
        else if (p.st == 2) { if ((p.t -= dt) <= 0) { p.a = 1; if (go(p, p.tx, p.tz, 1.45, dt)) { W.people.join(p.w, p.x, p.z, s.x, s.z, (s.b.rot + 2) & 3, p.yaw, p.ph); s.P.splice(i, 1); continue } } else p.a = 0 }
        p.sit += ((sit && q.sit ? 1 : 0) - p.sit) * Math.min(1, dt * 6); if (p.a > .02) W.people.put(p.w, p.x, p.st ? .17 : p.y, p.z, p.yaw, p.ph, p.g, p.sit, undefined, p.a) } left -= s.P.length } }
  // 車停好了：等車的人排隊上車，也有人下車。回傳要停幾秒
  function arrive(v, s) {
    if (v.goals) { const i = v.goals.indexOf(s.id); if (i >= 0) v.goals.splice(i, 1) } s.due = Math.max(s.due, 9); let t = 3.6; if (!s.P || !spots(s) || v.yaw === undefined) return t + Math.random() * 2; const [dx, dz] = door(v, DOOR, HALFW + .35), A = s.P.filter(p => p.st == 0 || p.st == 3).map(p => [Math.hypot(p.x - dx, p.z - dz), p]).sort((a, b) => a[0] - b[0]).slice(0, 7);
    A.forEach(([d, p], i) => { p.st = 1; p.bus = v; p.in = 0; p.t = .7 + i * .55; t = Math.max(t, p.t + d / 2.1 + 1.6) }); const n = some(.4 + Math.random() * 2.2); for (let i = 0; i < n; i++) { const p = person(s, 0);[p.x, p.z] = door(v, EXIT, .7); const [ex, ez] = door(v, EXIT + (Math.random() - .5) * 2.4, HW[s.t] - v.o + .9 + Math.random() * .7); Object.assign(p, { st: 2, t: .9 + i * .75, tx: ex, tz: ez, yaw: v.yaw - 1.57, a: 0, w: Object.assign(p.w, { arm: p.w.arm == 1 ? 0 : p.w.arm }) }); s.P.push(p); t = Math.max(t, p.t + 1.4) } return Math.min(t, 12) }
  return {
    get list() { return L }, at: c => at.get(c), arrive, crowd,
    // 這班車前面兩格內要停的站：[離停車點幾公尺, 站]
    ahead(v) { let d = -v.s; const p = v.p; for (let j = v.j; j < p.length - 1 && j < v.j + 3; j++) { const q = at.get(p[j]); if (q) for (const s of q) if (p[j + 1] - p[j] == STEP[s.h] && (!j || p[j] - p[j - 1] == STEP[s.h]) && !(j == v.j && v.done === s.id) && d + s.s > -1.2) return [d + s.s, s]; d += j == v.j ? v.len : 16 } return null },
    update(real, dt) { if ((T -= real) < 0) { T = .8; scan() } if ((tick += dt) > .5) { lines(tick); tick = 0 } }, scan, dispose() { L = []; at.clear() } } }
