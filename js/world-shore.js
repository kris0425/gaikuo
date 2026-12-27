// 水邊：抽水站的取水塔、排污站的放流渠怎麼接到水裡；河水往哪裡流；排出來的污水把水染成什麼顏色。
import * as THREE from 'three';
import { N, CELL, HALF, T, CAT, ix, inMap } from './data.js';
import { Kit, materials } from './models.js';
import { shore, shoreLive, shoreReach, WY } from './models-water.js';
import { clamp } from './world-util.js';
import { SEA } from './map.js';
const HP = Math.PI / 2, wc = v => (v + .5) * CELL - HALF;
export function createShore(W) {
  const { sim, scene, u } = W, S = new Map, m4 = new THREE.Matrix4, qt = new THREE.Quaternion, UP = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3, one = new THREE.Vector3(1, 1, 1);
  // —— 髒水的顏色：每格一點，岸邊往陸地多抹一格，水線才不會變淡 ——
  const wp = new Uint8Array(N * N), tw = new THREE.DataTexture(wp, N, N, THREE.RedFormat); tw.minFilter = tw.magFilter = THREE.LinearFilter; u.uWpol.value = tw; let sv = -1;
  function murk() { let top = 0; const a = sim.wpol, L = sim.terrain; for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const i = z * N + x; let v = a[i]; if (L[i] !== T.WATER) { v = 0; for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) if (inMap(x + c, z + b)) v = Math.max(v, a[i + b * N + c]) } wp[i] = v * 255; if (v > top) top = v } tw.needsUpdate = true; u.uMurk.value = top }

  // —— 一座設施：從背面往外找，走到夠深的地方 ——
  function site(key, x, z, w, d, rot) {
    const c = CAT[key], R = shoreReach[key], X = c.w * 8, Z = c.d * 8, cx = (x + w / 2) * CELL - HALF, cz = (z + d / 2) * CELL - HALF, a = rot * HP, cs = Math.round(Math.cos(a)), sn = Math.round(Math.sin(a)), at = (lx, lz) => [cx + lx * cs + lz * sn, cz - lx * sn + lz * cs], g = (lx, lz) => { const p = at(lx, lz); return W.groundY(p[0], p[1]) };
    const wall = (lx, lz) => { const p = at(lx, lz), a = Math.floor((p[0] + HALF) / CELL), b = Math.floor((p[1] + HALF) / CELL); return inMap(a, b) && (sim.road[ix(a, b)] > 0 || sim.cellB[ix(a, b)] > 0) };
    const reach = (off, side) => { let L = 0, best = 0, bd = -9, lim = R.max; for (let t = 1; t <= R.max + 6; t += 1) if (side.some(q => wall(q, -Z - t))) { lim = Math.max(2.5, t - 5); break }
      const dep = t => { let h = WY - g(off, -Z - t); if (R.wide) for (const q of [-R.wide, R.wide]) h = Math.min(h, WY - g(q, -Z - t)); return h }; for (let t = Math.min(R.min, lim); t <= lim; t += .5) { const h = dep(t); if (h > bd) { bd = h; best = t } if (h >= R.deep && dep(t + 1.5) >= R.deep) { L = t; break } } return [L || best || lim, L > 0] };
    let off = R.off, [L, ok] = reach(off, [-X * .7, 0, X * .7]); if (R.alt) { let bs = ok ? L : 1e3; for (let q = R.alt[0]; q <= R.alt[1]; q += 4) { const c0 = Math.abs(q - R.off); if (!c0 || c0 >= bs) continue; const [l, f] = reach(q, [q - 3, q + 7]); if (!f || c0 + l + 4 >= bs) continue; const a = Math.min(q, R.off) - 2, b = Math.max(q, R.off) + 6; let bad = false; for (let x = a; x <= b && !bad; x += 4) bad = wall(x, -Z - 2) || wall(x, -Z - 7); if (!bad) { bs = c0 + l + 4; off = q; L = l; ok = true } } }
    return { key, X, Z, L, off, dry: !ok, cx, cz, a, g, wall, wet: (lx, lz) => g(lx, lz) < WY - .55 && !wall(lx, lz) && !(key !== 'ferry' && W.ferry?.near(...at(lx, lz), 13)) } /* 渡輪會經過的地方不放別的船 */ }
  const geoOf = (o, f = shore) => { const k = new Kit(false, .41); f[o.key](k, o); return k.n ? k.geo(THREE) : null };
  function put(geo, o, mat) { const m = new THREE.InstancedMesh(geo, mat, 1); m.setMatrixAt(0, m4.compose(v3.set(o.cx, 0, o.cz), qt.setFromAxisAngle(UP, o.a), one)); return m }
  const free = e => { for (const m of [e.mesh, e.live]) if (m) { scene.remove(m); m.geometry.dispose(); m.dispose() } }, isS = b => b._c?.shore && shore[b.type];
  const inst = (geo, o) => { const m = put(geo, o, materials.prop); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array([1, 1, 1]), 3); m.customDepthMaterial = materials.propDepth; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.computeBoundingSphere(); scene.add(m); return m };
  // 伸到水裡的東西底下不留樹
  const hit = (wx, wz) => { for (const e of S.values()) { const o = e.o, R = shoreReach[o.key], dx = wx - o.cx, dz = wz - o.cz; if (dx * dx + dz * dz > 14400) continue; const c = Math.cos(o.a), s = Math.sin(o.a), x = dx * c - dz * s, z = dx * s + dz * c; if (z > -o.Z + 3 || z < -o.Z - o.L - (R.end?.[1] || 5)) continue; const w = R.end && z < -o.Z - o.L + 4 ? R.end[0] : R.side || (R.wide || 3) + 2.5; if (Math.abs(x - (R.wide ? 0 : o.off)) < w || o.off !== R.off && z > -o.Z - 9 && x > Math.min(o.off, R.off) - 3 && x < Math.max(o.off, R.off) + 8) return true } return false };
  const around = o => { const L = new Set, r = 74; for (const [x, z] of [[-r, -r], [r, -r], [-r, r], [r, r], [0, 0]]) { const a = Math.floor((o.cx + x + HALF) / CELL), b = Math.floor((o.cz + z + HALF) / CELL); if (inMap(a, b)) L.add((b >> 4) * (N >> 4) + (a >> 4)) } return L };
  function sync() {
    const keep = new Set, re = new Set; for (const b of sim.buildings.values()) { if (!isS(b) || b.progress < 1) continue; keep.add(b.id); const o = site(b.type, b.x, b.z, b.w, b.d, b.rot), sig = [b.type, b.x, b.z, b.rot, o.L, o.off, o.dry, shoreLive[b.type] ? W.ferry?.rev || 0 : 0].join(), old = S.get(b.id); if (old?.sig === sig) continue; if (old) { free(old); for (const c of around(old.o)) re.add(c) } const e = { sig, o, b, mesh: inst(geoOf(o), o) }; if (shoreLive[b.type]) { const g = geoOf(o, shoreLive); if (g) e.live = inst(g, o) } S.set(b.id, e); for (const c of around(o)) re.add(c) }
    for (const [id, e] of S) if (!keep.has(id)) { free(e); S.delete(id); for (const c of around(e.o)) re.add(c) } if (re.size) W.trees?.redo(re) }
  // 晚上、風雨大、水太髒：水上的人和船都收起來
  function live() { const h = W.light?.hour ?? 12, x = W.wx, calm = h > 6.4 && h < 18.6 && !((x?.rain || 0) > .45) && !(x?.gust > .7); for (const e of S.values()) if (e.live) e.live.visible = calm && (!e.b._c?.swim || sim._taint(e.b) < .3 && (W.sea?.[1] ?? 1) > .35) }

  // —— 放置前的預覽：停住一下才畫，拖動時不卡 ——
  let want = null, wait = 0, gm = null, gk = ''; const noGhost = () => { if (gm) { scene.remove(gm); gm.geometry.dispose(); gm.dispose(); gm = null } gk = '' };
  function ghost(p) { if (!p) { want = null; noGhost(); return } const k = [p.key, p.x, p.z, p.rot].join(); if (k === gk) return; if (gm) gm.visible = false; if (want?.k !== k) { want = { ...p, k }; wait = 0 } }
  function drawGhost() { const p = want; want = null; noGhost(); const o = site(p.key, p.x, p.z, p.w, p.d, p.rot), g = geoOf(o); g.setAttribute('iState', new THREE.InstancedBufferAttribute(new Float32Array([1, 1, 0, .5]), 4)); g.setAttribute('iTint', new THREE.InstancedBufferAttribute(new Float32Array([1, 1, 1]), 3)); gm = put(g, o, materials.ghost); gm.frustumCulled = false; gm.renderOrder = 28; scene.add(gm); gk = p.k }

  // —— 水往哪裡流：每一列找出河道的中線，一路往下游連 ——
  function currents() {
    if (SEA.has(sim.mapKind)) return []; const runs = []; for (let z = 0; z < N; z++) { const r = []; for (let x = 0; x < N; x++) if (sim.terrain[ix(x, z)] === T.WATER) { let e = x; while (e + 1 < N && sim.terrain[ix(e + 1, z)] === T.WATER) e++; if (e - x >= 2) r.push([x, e]); x = e } runs.push(r) }
    const out = [], used = new Set; for (let z = 0; z < N; z++) for (const r of runs[z]) { if (used.has(r)) continue; const line = []; let c = r, y = z; while (c) { used.add(c); line.push([(c[0] + c[1]) / 2, y, c[1] - c[0] + 1]); const nx = (runs[++y] || []).filter(q => !used.has(q) && q[0] <= c[1] && q[1] >= c[0]); c = nx.sort((p, q) => q[1] - q[0] - p[1] + p[0])[0] } if (line.length < 7) continue; const sm = line.map((p, i) => { let s = 0, w = 0, n = 0; for (let j = Math.max(0, i - 4); j <= Math.min(line.length - 1, i + 4); j++) { s += line[j][0]; w += line[j][2]; n++ } return [s / n, p[1], w / n] });
      for (const f of [-.26, 0, .26]) { if (f && !sm.some(p => p[2] > 7)) continue; const l = sm.map(p => f && p[2] < 6 ? null : [wc(p[0] + f * Math.min(p[2], 26)), wc(p[1])]); let cur = []; for (const p of [...l, null]) { if (p) cur.push(p); else { if (cur.length > 4) out.push(cur); cur = [] } } } } return out }
  let flow = null, dirty = 9, was = false;
  return { WY, ghost, sync, hit, dirty() { dirty = 9 }, get count() { return S.size }, site,
    update(dt) {
      if (sv !== sim.spillV) { sv = sim.spillV; murk() } if ((dirty += dt) > 1.1) { dirty = 0; sync(); live() } if (want && (wait += dt) > .13) drawGhost();
      const on = !!W.shoreTool || W.layer === 'water' || W.layer === 'pollution'; if (on !== was) { was = on; if (on && !flow) W.lines.current(flow = currents()); W.lines.flowOn(on) } },
    dispose() { noGhost(); for (const e of S.values()) free(e); S.clear(); tw.dispose() } } }
