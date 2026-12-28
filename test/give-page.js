// 附身之後放開的車有沒有自己開走：先 (await import('/test/drive-page.js')).setup('deltaR')，再跑這個。亂開、停好、換下一台，最後等 40 秒
export async function give(D, n = 24) {
  city.ui.U.walk.open(); await D.tick(130, 40); const W = city.world.walk, T = city.world.W.traffic, rel = []; W.possess();
  for (let i = 0; i < n; i++) { await D.hold(['KeyW'], 12); await D.hold(['KeyW', Math.sin(i * 2.3) > 0 ? 'KeyA' : 'KeyD'], 8); for (let k = 0; k < 8 && Math.abs(W.P.v) > .3; k++) if (W.P.v < 0) await D.tick(6); else await D.hold(['KeyS'], 3); const v = W.my.C.v; W.possess(); rel.push({ v, x: v.x, z: v.z }) }
  for (let k = 0; k < 8; k++) { await D.tick(100); for (const r of rel) if (r.moved == null && (!T.V.includes(r.v) || Math.hypot(r.v.x - r.x, r.v.z - r.z) > 5)) r.moved = k }
  const f = q => +(+q || 0).toFixed(1); return { 幾秒後開走: rel.map(r => r.moved == null ? 'X' : r.moved * 5 + 5).join(), 沒走: rel.filter(r => r.moved == null).map(({ v }) => ({ k: v.k, j: v.j, n: v.p.length, s: f(v.s), len: f(v.len), d: v.d, t: v.t, junc: v.junc, in: v.in, wait: f(v.wait), yaw: f(v.yaw), rr: v.rr?.map(f), near: T.V.filter(q => q !== v && Math.hypot(q.x - v.x, q.z - v.z) < 12).map(q => [q.k, f(q.x - v.x), f(q.z - v.z), f(q.yaw), f(q.v), q.key == v.key].join()) })) } }
// 下車以後人站在旁邊不動，看那台車多久開走
export async function stand(D, n = 12) {
  if (!city.world.walk.on) { city.ui.U.walk.open(); await D.tick(130, 40) } const W = city.world.walk, w = city.world.W, T = w.traffic, f = q => +(+q || 0).toFixed(1), out = [], no = [];
  for (let i = 0; i < n; i++) {
    W.possess(); await D.hold(['KeyW'], 10); await D.hold(['KeyW', Math.sin(i * 2.3) > 0 ? 'KeyA' : 'KeyD'], 7); let v, x, z; for (let k = 0; k < 14 && W.car; k++) { if (W.P.v < 0) await D.tick(6); else if (W.P.v > .3) await D.hold(['KeyS'], 3); v = W.my.C.v; x = W.P.x; z = W.P.z; W.leave() } if (W.car) { out.push('下不了車'); continue }
    let k = 0; for (; k < 12 && T.V.includes(v) && Math.hypot(v.x - x, v.z - z) < 5; k++) await D.tick(50); out.push(k < 12 ? k * 2.5 : 'X'); if (k < 12) continue;
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw), dx = W.P.x - v.x, dz = W.P.z - v.z, m = v.j + 1 < v.p.length ? v.p[v.j + 1] : -1; no.push({ k: v.k, 人在前: f(dx * s + dz * c), 人在左: f(dx * c - dz * s), 半寬: f(T.G[v.k].w), 前緣: f(T.G[v.k].z1), 擋: f(W.ahead(v)), j: v.j, n: v.p.length, s: f(v.s), len: f(v.len), d: v.d, junc: v.junc, in: v.in, wait: f(v.wait), v: f(v.v), 燈: v.junc == 2 ? w.sigState(m % 128, m / 128 | 0, v.a & 1) : -1, near: T.V.filter(q => q !== v && Math.hypot(q.x - v.x, q.z - v.z) < 14).map(q => [q.k, f((q.x - v.x) * s + (q.z - v.z) * c), f((q.x - v.x) * c - (q.z - v.z) * s), f(q.yaw - v.yaw), f(q.v)].join()) }) }
  return { 秒: out.join(), 沒走: no } }
// 站在車道正中間不動，車流會不會塞死：回傳每次多久以後第一台車開過去
export async function block(D, n = 6) {
  if (!city.world.walk.on) { city.ui.U.walk.open(); await D.tick(130, 40) } const W = city.world.walk, T = city.world.W.traffic, out = [];
  for (let i = 0; i < n; i++) { const c = T.V.filter(v => v.yaw !== undefined && v.d == 2 && !v.in && !v.out && v.el < 0 && !v.br && v.v > 3 && v.k != 'bus' && Math.hypot(v.x - W.P.x, v.z - W.P.z) < 150), v = c[i * 7 % Math.max(1, c.length)]; if (!v || !W.warp(v.x + Math.sin(v.yaw) * 9, v.z + Math.cos(v.yaw) * 9)) { out.push('-'); await D.tick(20); continue } let k = 0; for (; k < 30 && T.V.includes(v) && (W.P.x - v.x) * Math.sin(v.yaw) + (W.P.z - v.z) * Math.cos(v.yaw) > -3 && Math.hypot(v.x - W.P.x, v.z - W.P.z) < 30; k++) await D.tick(20); out.push(k < 30 ? k : 'X') } return out.join() }
