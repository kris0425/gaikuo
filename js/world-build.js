// 建築：全部放進一個 BatchedMesh（一次繪製呼叫），自己做視錐剔除與遠近模型切換。
import { husk } from './world-warm.js';
import * as THREE from 'three';
import { own as has, N, CELL, HALF, T, FLAG, CAT, ZKEY, ix, inMap, fw, fd } from './data.js';
import { getModel, variants, nameOf, getScaffold, materials, modelKey, modelState, nextModel } from './models.js';
import { clamp, lerp, ss, Geo } from './world-util.js';
import { yard } from './world-scatter.js';
import { roofOf, roofPlants } from './world-roofs.js';
const TXW = 128; // 狀態圖寬：每個建築佔兩點（狀態、著色）
export const centerOf = b => [(b.x + b.w / 2) * CELL - HALF, (b.z + b.d / 2) * CELL - HALF];

// —— 給 BatchedMesh 用的材質補丁：把 per-instance 屬性改從貼圖讀；另外讓牆腳吃到街燈的光 ——
export function adapt(m, W, st) {
  if (!m || m.userData.world) { if (m) m.userData.st.value = st; return m } const o = m.onBeforeCompile, k = m.customProgramCacheKey, ref = m.userData.st = { value: st }; m.userData.world = 1;
  m.onBeforeCompile = function (s, r) {
    o.call(this, s, r); s.uniforms.uIS = ref; s.uniforms.uLM = W.u.uLM; s.uniforms.uNightW = W.u.uNight; s.uniforms.uLayerW = W.u.uLayer; const at = c => `texelFetch(uIS,ivec2(int(getIndirectIndex(gl_DrawID))%${TXW / 2}*2+${c},int(getIndirectIndex(gl_DrawID))/${TXW / 2}),0)`;
    s.vertexShader = s.vertexShader.replace('#include <batching_pars_vertex>', '').replace('#include <common>', '#include <common>\n#include <batching_pars_vertex>').replace('modelMatrix*batchingMatrix', 'modelMatrix*getBatchingMatrix(getIndirectIndex(gl_DrawID))').replace(/attribute vec4 iState;/, `#ifdef USE_BATCHING\nuniform highp sampler2D uIS;\n#define iState ${at(0)}\n#else\nattribute vec4 iState;\n#endif`).replace(/attribute vec3 iTint;/, `#ifdef USE_BATCHING\n#define iTint ${at(1)}.xyz\n#define iFlag ${at(1)}.w\n#else\nattribute vec3 iTint;\n#endif`);
    if (!m.isMeshDepthMaterial && s.vertexShader.includes('#include <project_vertex>') && s.fragmentShader.includes('#include <emissivemap_fragment>')) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWq;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 w0=vec4(transformed,1.);\n#ifdef USE_BATCHING\nw0=batchingMatrix*w0;\n#endif\n#ifdef USE_INSTANCING\nw0=instanceMatrix*w0;\n#endif\nvWq=(modelMatrix*w0).xyz; }');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWq; uniform sampler2D uLM; uniform float uNightW,uLayerW;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef LUX\nif(uNightW>.01) totalEmissiveRadiance+=diffuseColor.rgb*luxWash(vWq,inverseTransformDirection(normal,viewMatrix));\n#else\n{ vec2 lu=vWq.xz/2048.+.5; totalEmissiveRadiance+=diffuseColor.rgb*texture2D(uLM,lu).rgb*uNightW*.85*(1.-uLayerW)*exp(-max(vWq.y-hB(vWq.xz),0.)*.16); }\n#endif\n') } };
  m.customProgramCacheKey = function () { return (k ? k.call(this) : '') + '|world' }; m.needsUpdate = true; return m }

// 這座城市會用到哪些模型：開場時先交給背景幫手做。款式還沒定的先不管，蓋到的時候再做
export const wishes = s => { const m = new Map; for (const b of s.buildings.values()) { const n = variants(b.type, fw(b), fd(b), b.level, b.cut), g = b.kind == 'grow'; let v = 0; if (g) { if (!(b.look >= 100 && (b.look / 100 | 0) == b.level && b.look % 100 < n)) continue; v = b.look % 100 } else if (n > 1) { if (b.look == null) continue; v = b.look } const o = { fw: fw(b), fd: fd(b), level: b.level, v, cut: b.cut }; m.set([b.type, o.fw, o.fd, o.level, v, b.cut || 0].join(), [b.type, o]) } return [...m.values()] };

export function createBuild(W) {
  const { sim, u, scene } = W; let cap = 1024, VC = 240000, IC = 480000;
  let sd = new Float32Array(TXW * Math.ceil(cap * 2 / TXW) * 4), st = null; const mkSt = () => { st?.dispose(); st = new THREE.DataTexture(sd, TXW, sd.length / TXW / 4, THREE.RGBAFormat, THREE.FloatType); st.needsUpdate = true }; mkSt();
  const mat = adapt(materials.building, W, st), dep = materials.depth ? adapt(materials.depth, W, st) : undefined, B = new THREE.BatchedMesh(cap, VC, IC, mat); if (dep) B.customDepthMaterial = dep; B.castShadow = B.receiveShadow = true; B.frustumCulled = false; B.perObjectFrustumCulled = false; B.sortObjects = false; B.matrixAutoUpdate = false; scene.add(B);
  // 每個實例：中心、半徑、近／遠模型的索引範圍
  const geos = new Map, S = new Map, slots = []; let near = 0, far = 0, drawn = 0; const fr = new THREE.Frustum, pm = new THREE.Matrix4, m4 = new THREE.Matrix4, qt = new THREE.Quaternion, v3 = new THREE.Vector3, sc = new THREE.Vector3, UP = new THREE.Vector3(0, 1, 0);
  const reg = geo => { let g = geos.get(geo); if (g) return g; const nv = geo.attributes.position.count, ni = geo.index.count; if (B._geometryInitialized && B.unusedVertexCount < nv || B.unusedIndexCount < ni) { VC = Math.max(VC * 1.6 | 0, B._nextVertexStart + nv + 1000); IC = Math.max(IC * 1.6 | 0, B._nextIndexStart + ni + 2000); B.setGeometrySize(VC, IC) } const id = B.addGeometry(geo), r = B.getGeometryRangeAt(id); if (!geo.boundingSphere) geo.computeBoundingSphere(); g = { id, geo, start: r.start, count: r.count, s: geo.boundingSphere }; geos.set(geo, g); return g };
  function cull(cam, shadow) {
    if (!B.geometry.index) { B._multiDrawCount = 0; return } // 還沒有任何建築
    pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); const P = fr.planes, bpe = B.geometry.index.array.BYTES_PER_ELEMENT, st = B._multiDrawStarts, ct = B._multiDrawCounts, id = B._indirectTexture.image.data, c = W.cam.cam.position, L = W.q.lod * (shadow ? .45 : 1) * (W.walk?.on ? .62 : 1); let n = 0; near = 0; const cut = !shadow && W.cam.c.d < 420 && !W.cam.free /* 拍照時鏡頭自己會躲開房子，不用藏 */, k0 = W.cam.c, S2 = cut ? [0, .1, .2, .3].map(t => [lerp(c.x, k0.x, t), c.y * (1 - t), lerp(c.z, k0.z, t)]) : null;
    for (const o of slots) { if (!o) continue; let v = 1; for (let k = 0; k < 6; k++) { const p = P[k]; if (p.normal.x * o.cx + p.normal.y * o.cy + p.normal.z * o.cz + p.constant < -o.r) { v = 0; break } } if (!v) continue; if (cut) { const h = o.m.h * clamp(o.b.progress, .1, 1); let hid = 0; if (!o.b._c?.open) for (let k = 0; k < 4; k++) { /* 露天的公園、遊樂園拉近了也不藏 */ const q = S2[k]; if (q[1] < h + 3 && Math.abs(q[0] - o.c[0]) < o.b.w * 8 + 5 && Math.abs(q[2] - o.c[1]) < o.b.d * 8 + 5) { hid = 1; break } } if (o.hid != hid) { o.hid = hid; if (o.m.trees) W.scatter.dirty = true } if (hid) continue } else if (!shadow && o.hid) { o.hid = 0; if (o.m.trees) W.scatter.dirty = true } const dx = o.cx - c.x, dy = o.cy - c.y, dz = o.cz - c.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) - o.r, g = d < L * (.6 + o.r * .02) ? o.near : o.far; if (g === o.near) near++; st[n] = g.start * bpe; ct[n] = g.count; id[n++] = o.slot }
    B._indirectTexture.needsUpdate = true; B._multiDrawCount = n; if (!shadow) drawn = n }
  B.onBeforeRender = (r, s, cam) => cull(cam, false); B.onBeforeShadow = (r, o, cam, sh) => cull(sh, true);
  // 挑款式：從自己的亂數起跳，附近同型的房子已經用過的先跳過，挑最遠才出現的那一款
  const pick = new Map, style = b => {
    const n = variants(b.type, fw(b), fd(b), b.level, b.cut), key = b.type + fw(b) + fd(b) + b.level + (b.cut ? 'c' + b.cut : ''), fam = b.type + b.level + (b.cut ? 'c' : ''), p = pick.get(b.id); if (p && p.key == key) return p.v; let v = Math.min(n - 1, b.seed * n | 0); if (b.look >= 100 && (b.look / 100 | 0) == b.level && b.look % 100 < n) v = b.look % 100; /* 讀檔帶回來的款式 */ else if (n > 1) { const far = new Float32Array(n).fill(1e6); for (const q of pick.values()) if (q.fam == fam && q.id != b.id && q.v < n) { const d = Math.hypot(q.x - b.x, q.z - b.z); if (d < far[q.v]) far[q.v] = d } let best = -1; for (let i = 0; i < n; i++) { const j = (v + i * 3 + (n % 3 ? 0 : i / (n / 3) | 0)) % n, s = Math.min(far[j], 22) - i * .05; if (s > best) { best = s; far.w = j } } v = far.w }
    b.look = b.level * 100 + v; pick.set(b.id, { id: b.id, key, fam, v, x: b.x, z: b.z }); return v };
  // 這棟屋子叫什麼（垂直森林、溫泉旅館……）。模擬的 _title 會來問，沒有特別名字就回空字串
  sim.namer = b => { const p = b.kind == 'grow' && pick.get(b.id); return p ? nameOf(b.type, fw(b), fd(b), b.level, p.v, b.cut) : '' };
  // 公共設施有好幾款的：挑附近沒出現過的那一款。只看位置，所以擺放時的殘影和蓋好的樣子一定相同
  const look = (key, x, z, id) => { const n = variants(key, 1, 1, 1); if (n < 2) return 0; const far = new Float32Array(n).fill(1e6); for (const q of pick.values()) if (q.fam == key && q.id != id && q.v < n) { const d = Math.hypot(q.x - x, q.z - z); if (d < far[q.v]) far[q.v] = d } let v = 0; for (let i = 1; i < n; i++) if (far[i] > far[v] + .5) v = i; return v };
  const skin = b => { if (variants(b.type, 1, 1, 1) < 2) return 0; b.look ??= look(b.type, b.x, b.z, b.id); pick.set(b.id, { id: b.id, fam: b.type, v: b.look, x: b.x, z: b.z }); return b.look };
  const spec = b => ({ fw: fw(b), fd: fd(b), level: b.level, v: b.kind == 'grow' ? style(b) : skin(b), cut: b.cut }), model = b => getModel(b.type, spec(b));
  const setM = (o, sy = 1, sx = 1) => { const [x, z] = o.c; m4.compose(v3.set(x, o.y0, z), qt.setFromAxisAngle(UP, o.rot * Math.PI / 2), sc.set(sx * (o.b.kind == 'grow' ? 1.002 : 1), sy * (o.q ?? 1), sx * (o.b.kind == 'grow' ? 1.002 : 1))); B.setMatrixAt(o.slot, m4) };
  const state = o => { const b = o.b, i = o.slot * 8, F = b.flags; const v0 = F & FLAG.POWER || F & FLAG.ABANDON || b.on === false ? 0 : 1, v1 = o.fl < o.n ? o.fl / o.n : 1, v2 = F & FLAG.ABANDON ? 1 : F & FLAG.FIRE ? .75 : F & (FLAG.GARBAGE | FLAG.CRIME) ? .3 : 0; if (sd[i] !== v0 || sd[i + 1] !== v1 || sd[i + 2] !== v2) { sd[i] = v0; sd[i + 1] = v1; sd[i + 2] = v2; sd[i + 3] = b.seed; st.needsUpdate = true } };
  // 牆面顏色：同一款房子每棟偏一點冷暖，街景才不會一片灰
  const HUE = [[1, 1, 1], [1.05, 1, .93], [.95, 1, 1.05], [1.07, .97, .91], [.97, 1.03, .96], [1.04, 1.02, .98], [.92, .95, .99], [1.06, .95, .94]], own = o => { const i = o.slot * 8 + 4, h = o.b.kind == 'grow' ? HUE[(o.b.id * 2654435761 >>> 8) % 8] : HUE[0]; sd[i] = h[0]; sd[i + 1] = h[1]; sd[i + 2] = h[2]; if (W.moveId == o.b.id) { sd[i] = .55; sd[i + 1] = .74; sd[i + 2] = .96 } /* 正要搬走的那一棟：變淡藍 */ };
  // 會被拆掉的建築：壓低、染紅，讓新建築的殘影露出來。marks 是目前標著的編號
  let marks = new Set; const sink = new Set, RED = [1.5, .4, .26];
  const paint = o => { if (marks.has(o.b.id)) { const i = o.slot * 8 + 4; sd[i] = RED[0]; sd[i + 1] = RED[1]; sd[i + 2] = RED[2] } else { W.layer ? tintOf(o) : own(o); if (W.layer && W.moveId == o.b.id) { const i = o.slot * 8 + 4; sd[i] = .55; sd[i + 1] = .74; sd[i + 2] = .96 } } };
  // 大建設：這棟有沒有綠屋頂、夜景燈光。跟主要屋頂的高度一起包成一個數字
  const greenOf = o => { const b = o.b; if (b._c?.open) return 0; const x = b.x + b.w / 2 - .5, z = b.z + b.d / 2 - .5, f = (W.mega.at('roof', x, z) ? 1 : 0) + (W.mega.at('glow', x, z) ? 2 : 0); return f ? Math.round(roofOf(o.m).top * 4) * 4 + f : 0 }, flag = o => { const v = greenOf(o), i = o.slot * 8 + 7; if (sd[i] === v) return false; const was = sd[i]; sd[i] = v; return ((was ^ v) & 1) == 1 }; let turn = [];
  const W1 = [.93, .93, .91], tmp = [0, 0, 0], tintOf = o => { const b = o.b, i = o.slot * 8 + 4; let r = 0, g = 0, c = 0, n = 0; for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) if (has(b, x, z)) if (W.ground.tint(ix(x, z), tmp)) { r += tmp[0]; g += tmp[1]; c += tmp[2]; n++ } const w = W.layer == 'zone' && b.kind == 'svc' ? [.75, .76, .78] : W1; sd[i] = n ? r / n : w[0]; sd[i + 1] = n ? g / n : w[1]; sd[i + 2] = n ? c / n : w[2] };
  // —— 一層一層疊上去 ——
  // 每棟分成幾層（最多十層）。fl 是已經落定的層數，fly 是正吊下來的那幾層：同一個模型多放一份，只畫那一層
  const tiersOf = h => clamp(Math.round(h / 3.4), 2, 10), want = o => o.b.progress >= 1 ? o.n : Math.min(o.n - 1, clamp(o.b.progress, 0, 1) * o.n | 0), still = matchMedia('(prefers-reduced-motion: reduce)'); let flying = 0;
  const showy = o => W.frames > 5 && !still.matches && flying < 90 && Math.hypot(o.c[0] - W.cam.cam.position.x, o.c[1] - W.cam.cam.position.z) < 1500;
  const FALL = .40, GAP = .15, fleet = new Map, flyMat = adapt(materials.fly, W, st), CAPF = 48, inst = (n, k) => new THREE.InstancedBufferAttribute(new Float32Array(n * k), k);
  // 正吊著的樓層：同一種模型共用一個 InstancedMesh，頂點直接借原本的，用完過一會兒才收掉
  function crew(geo) { let e = fleet.get(geo); if (e) return e; const g = new THREE.InstancedBufferGeometry; g.setIndex(geo.index); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setAttribute('iState', inst(CAPF, 4)); g.setAttribute('iTint', inst(CAPF, 3)); g.boundingSphere = geo.boundingSphere; const mesh = new THREE.InstancedMesh(g, flyMat, CAPF); if (dep) mesh.customDepthMaterial = dep; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh); fleet.set(geo, e = { mesh, g, list: [], idle: 0 }); return e }
  function lift(o) { const e = crew(geos.has(o.m.geo) && Math.hypot(o.c[0] - W.cam.cam.position.x, o.c[1] - W.cam.cam.position.z) < 500 ? o.m.geo : o.m.lod || o.m.geo); if (e.list.length >= CAPF) return false; const f = { o, e, k: o.fl + o.fly.length, t: 0 }; e.list.push(f); o.fly.push(f); flying++; return true }
  function land(o) { const f = o.fly.shift(); f.e.list.splice(f.e.list.indexOf(f), 1); flying-- }
  function fly(dt) { for (const [geo, e] of fleet) { const { mesh, g, list } = e, A = g.attributes.iState, C = g.attributes.iTint; mesh.count = list.length; mesh.visible = list.length > 0; if (!list.length) { if ((e.idle += dt) > 8) { scene.remove(mesh); mesh.dispose(); g.dispose(); fleet.delete(geo) } continue } e.idle = 0;
    list.forEach((f, n) => { const o = f.o, i = o.slot * 8, t = clamp(f.t / FALL, 0, 1), s = lerp(.72, 1, ss(0, .45, t)), h = Math.min(30, 9 + o.m.h / o.n * 2.4); m4.compose(v3.set(o.c[0], o.y0 + h * (1 - t * t), o.c[1]), qt.setFromAxisAngle(UP, o.rot * Math.PI / 2 + (1 - t) * (f.k & 1 ? .10 : -.10)), sc.set(s, 1, s)); mesh.setMatrixAt(n, m4); A.setXYZW(n, sd[i], -(o.n * 16 + f.k + .5), sd[i + 2], sd[i + 3]); C.setXYZ(n, sd[i + 4], sd[i + 5], sd[i + 6]) }); A.needsUpdate = C.needsUpdate = mesh.instanceMatrix.needsUpdate = true } }
  const room = () => { if (B._instanceInfo.length >= cap && !B._availableInstanceIds.length) { cap *= 2; B.setInstanceCount(cap); const d = new Float32Array(TXW * Math.ceil(cap * 2 / TXW) * 4); d.set(sd); sd = d; mkSt(); mat.userData.st && (mat.userData.st.value = st); if (dep) dep.userData.st.value = st } };
  // 疊到該有的高度；全部疊完、也真的蓋好了，回傳 true
  function stack(o, dt) {
    const to = want(o); o.gap -= dt; while (o.fly.length && o.fly[0].t >= FALL) { land(o); o.fl++; o.hit = 0; state(o); if (o.b.progress < 1 || o.fl < o.n) W.fx.burst(o.b, 0, o.m.h * o.fl / o.n) }
    for (const f of o.fly) f.t += dt;
    if (o.fl + o.fly.length < to && o.gap <= 0) { if (showy(o) && lift(o)) o.gap = GAP; else if (!o.fly.length) { o.fl = to; state(o) } }
    o.hit += dt; setM(o, 1 - Math.exp(-o.hit * 13) * Math.sin(o.hit * 26) * .035); return o.fl >= to && !o.fly.length && o.hit > .4 }
  function add(b, pop) { // pop：1 整棟彈一下（換外觀、搬家），2 從地面一層層疊起來（新蓋好、升級）
    if (S.has(b.id)) drop(b.id); const m = model(b); let nr = reg(m.geo), fa = reg(m.lod || m.geo);
    room(); const slot = B.addInstance(nr.id), c = centerOf(b), s = nr.s, a = b.rot * Math.PI / 2, y0 = W.baseY?.(b) || 0, o = { b, y0, slot, m, c, x: b.x, z: b.z, rot: b.rot, lvl: b.level, area: b._a, near: nr, far: fa, cx: c[0] + s.center.x * Math.cos(a) + s.center.z * Math.sin(a), cy: s.center.y + y0, cz: c[1] - s.center.x * Math.sin(a) + s.center.z * Math.cos(a), r: s.radius, prog: b.progress, n: tiersOf(m.h), fl: 0, fly: [], gap: 0, hit: 9 };
    slots[slot] = o; S.set(b.id, o); o.fl = pop == 2 && showy(o) ? 0 : want(o); sd[slot * 8] = -1; state(o); if (marks.has(b.id)) o.q = .24; setM(o); paint(o); sd[slot * 8 + 7] = 0; flag(o); if (o.fl < want(o)) rise.add(o); else if (pop) { o.t = 0; anim.add(o) } plant(o); emit = true; return o }
  // 庭院、陽台與屋頂上的樹：蓋好了才種
  function plant(o) { const m = o.m, ok = o.b.progress >= 1 && o.fl >= o.n && !marks.has(o.b.id), g = ok && sd[o.slot * 8 + 7] & 1; let p = m.trees && ok ? yard(o.b, m.trees, o.c[0], o.c[1], o.y0) : null; if (g) p = roofPlants(o, p || {}); W.scatter.set('b' + o.b.id, p, o.c[0], o.c[1], Math.max(o.b.w, o.b.d) * 8 + 6, o) }
  function drop(id) { const o = S.get(id); if (!o) return; while (o.fly.length) land(o); rise.delete(o); B.deleteInstance(o.slot); slots[o.slot] = null; S.delete(id); anim.delete(o); W.scatter.set('b' + id, null); emit = true }
  const anim = new Set, rise = new Set; let emit = true, poll = 0, dirty = new Set, all = true, lastN = -1;
  function reconcile() { let puff = 0; for (const id of [...S.keys()]) { const b = sim.buildings.get(id); if (!b) { const o = S.get(id); W.ground.dirtyLight(o.b.x, o.b.z); if (puff++ < 12) W.fx.burst(o.b, 0); drop(id); pick.delete(id) } } for (const b of sim.buildings.values()) { const o = S.get(b.id); if (!o) { add(b, W.frames > 5 && b.progress >= 1 ? 2 : 0); W.ground.dirtyLight(b.x, b.z); W.ground.dirtyCells() } else if (o.b !== b || o.lvl != b.level || o.rot != b.rot || o.x != b.x || o.z != b.z || o.area != b._a) { const up = o.lvl < b.level, mv = o.x != b.x || o.z != b.z; if (mv) { W.ground.dirtyLight(o.x, o.z); W.ground.dirtyCells(); const q = pick.get(b.id); if (q) { q.x = b.x; q.z = b.z } } add(b, up ? 2 : 1); if (up) W.fx.burst(b, 1); else if (mv) W.fx.burst(b, 0); W.ground.dirtyLight(b.x, b.z) } } }
  // —— 鷹架與吊車 ——
  const scaf = new Map, sGroup = new THREE.Group; scene.add(sGroup); let crane = null; {const g = new Geo; g.color('#e8b32e'); g.box(0, 0, 0, 1.1, 1, 1.1); const mast = g.build(), h = new Geo; h.color('#e8b32e').box(6, 0, 0, 22, .8, .8).box(-1, .8, 0, .7, 3, .7).color('#8d8f92').box(-4.2, -1.4, 0, 2.4, 1.8, 1.3).color('#dfe3e4').box(.9, -1.8, .9, 1.3, 1.7, 1.3).color('#333').box(12, -9, 0, .12, 9, .12).color('#c9502f').box(12, -10, 0, 1.3, 1, .9); const jib = h.build(), mt = new THREE.MeshLambertMaterial({ vertexColors: true }); crane = [new THREE.InstancedMesh(mast, mt, 24), new THREE.InstancedMesh(jib, mt, 24)]; for (const q of crane) { q.castShadow = true; q.frustumCulled = false; q.count = 0; scene.add(q) }}
  function scaffolds() { const c = W.cam.c, L = []; for (const o of S.values()) if (o.b.progress < 1) { const d = Math.hypot(o.c[0] - c.x, o.c[1] - c.z); if (d < 1500) L.push([d, o]) } L.sort((a, b) => a[0] - b[0]); L.length = Math.min(L.length, W.q.scaf); const keep = new Set; let nc = 0; 
    for (const [, o] of L) { keep.add(o.b.id); let s = scaf.get(o.b.id); if (!s || s.o !== o) { if (s) sGroup.remove(s.mesh); const k = getScaffold(fw(o.b), fd(o.b), 6, o.b.cut), mesh = new THREE.Mesh(k.geo, k.mat); mesh.castShadow = mesh.receiveShadow = true; mesh.position.set(o.c[0], o.y0, o.c[1]); mesh.rotation.y = o.rot * Math.PI / 2; sGroup.add(mesh); s = { o, mesh }; scaf.set(o.b.id, s) } /* 工地圍籬；上面露出來，才看得到一層層疊上去 */ s.mesh.scale.set(1, .36, 1); s.mesh.visible = !W.layer;
      if (o.m.h > 26 && nc < 24 && !W.layer) { const H = s.H = lerp(s.H || 12, o.m.h * (o.fl + o.fly.length) / o.n + 16, .12), x = o.c[0] + fw(o.b) * 8 - 3, z = o.c[1] - fd(o.b) * 8 + 3; crane[0].setMatrixAt(nc, m4.compose(v3.set(x, 0, z), qt.identity(), sc.set(1, H, 1))); crane[1].setMatrixAt(nc++, m4.compose(v3.set(x, H, z), qt.setFromAxisAngle(UP, Math.sin(u.uTime.value * .12 + o.b.seed * 9) * 1.6 + o.b.seed * 6), sc.set(1, 1, 1))) } }
    for (const q of crane) { q.count = nc; q.instanceMatrix.needsUpdate = true } for (const [id, s] of scaf) if (!keep.has(id)) { sGroup.remove(s.mesh); scaf.delete(id) } }
  const api = { mesh: B, map: S, get count() { return S.size }, get near() { return near }, get drawn() { return drawn }, get emit() { return emit }, set emit(v) { emit = v }, get geoms() { return geos.size }, get verts() { return B._nextVertexStart }, info: b => S.get(b.id)?.m || model(b), of: id => S.get(id), look,
    // 這棟有幾款外觀、現在是哪一款；restyle 照 b.look 重畫
    styles: b => ({ n: variants(b.type, fw(b), fd(b), b.level, b.cut), v: pick.get(b.id)?.v ?? 0 }), restyle(b) { if (!S.has(b.id)) return; pick.delete(b.id); add(b, 1); W.fx.burst(b, 0); W.ground.dirtyLight(b.x, b.z) },
    dirty(b) { dirty.add(b.id) }, tint() { for (const o of S.values()) paint(o); st.needsUpdate = true },
    // 大建設往外推了一圈：該綠的綠、該亮的亮。樹一次種幾棟
    green() { let n = 0; for (const o of S.values()) if (flag(o)) { turn.push(o); n++ } st.needsUpdate = true; return n }, get turning() { return turn.length },
    // 標出會被拆掉的建築；傳 null 就全部恢復
    mark(l) { const n = new Set(l || []); if (n.size === marks.size && [...n].every(i => marks.has(i))) return; const all = new Set([...marks, ...n]), old = marks; marks = n; for (const id of all) { const o = S.get(id); if (!o || old.has(id) === n.has(id)) continue; sink.add(o); paint(o); plant(o) } st.needsUpdate = true },
    // 開場時一次蓋完所有房子：每放一棟交出進度，外面決定要不要停下來喘口氣
    *init(wait) {
      const L = [...sim.buildings.values()], n = L.length; let i = 0; if (!wait) { for (const b of L) { add(b, false); yield ++i / n } return }
      let rest = L.map(b => [b, modelKey(b.type, spec(b))]); // 先照順序把每棟的款式挑好，再看誰的模型先好就先蓋誰
      while (rest.length) { const later = []; for (const q of rest) if (modelState(q[1]) == 'ok') { add(q[0], false); yield ++i / n } else later.push(q); if (later.length == rest.length) { const k = later.findIndex(q => modelState(q[1]) != 'busy'); if (k < 0) yield [i / n, nextModel()]; else { add(later.splice(k, 1)[0][0], false); yield ++i / n } } rest = later } },
    warm() { const n = getScaffold(1, 1, 6).mat; return [husk(materials.fly, { inst: 1, depth: dep }), husk(n, { cast: 1, now: [...sim.buildings.values()].some(b => b.progress < 1) })] },
    update(dt) {
      for (let k = 0; k < 5 && turn.length; k++) { const o = turn.pop(); if (S.get(o.b.id) === o) plant(o) }
      if (dirty.size) { let re = false; for (const id of dirty) { const b = sim.buildings.get(id), o = S.get(id); if (!b || !o || o.lvl != b.level || o.b !== b || o.rot != b.rot || o.x != b.x || o.z != b.z || o.area != b._a) re = true; else state(o) } dirty.clear(); if (re) reconcile() }
      if ((poll += dt) > .4) { poll = 0; if (sim.buildings.size != S.size) reconcile(); for (const o of S.values()) { if (o.lvl != o.b.level) { all = false } state(o); const f = o.b.flags & (FLAG.FIRE | FLAG.ABANDON); if (f != o.ff) { o.ff = f; emit = true } } if (!all) { all = true; reconcile() } }
      for (const o of S.values()) if (o.prog < 1) { if (o.b.progress != o.prog) { if (want(o) > o.fl) rise.add(o); if (o.b.progress >= 1) { W.fx.burst(o.b, 0); W.ground.dirtyLight(o.b.x, o.b.z); W.ground.dirtyCells(); emit = true } o.prog = o.b.progress } }
      for (const o of sink) { const t = marks.has(o.b.id) ? .24 : 1, d = t - (o.q ?? 1); if (S.get(o.b.id) !== o) { sink.delete(o); continue } o.q = Math.abs(d) < .01 ? t : (o.q ?? 1) + d * Math.min(1, dt * 14); setM(o); if (o.q === t) { sink.delete(o); emit = true } }
      for (const o of rise) if (stack(o, Math.min(dt, .05))) { rise.delete(o); setM(o); if (o.b.progress >= 1) { o.t = 0; anim.add(o); plant(o); emit = true } }
      if (fleet.size) fly(dt);
      for (const o of anim) { o.t += dt * 1.9; if (o.t >= 1) { setM(o); anim.delete(o); continue } const t = o.t, k = 1 + Math.exp(-t * 5.5) * Math.sin(t * 15) * Math.min(.13, 3 / o.m.h); setM(o, k, 1 + (1 - k) * .35) }
      if (W.frames % 3 == 0) scaffolds() },
    dispose() { scene.remove(B, sGroup); for (const e of fleet.values()) { scene.remove(e.mesh); e.mesh.dispose(); e.g.dispose() } B.dispose(); st.dispose(); crane?.forEach(c => { scene.remove(c); c.dispose(); c.geometry.dispose() }) } };
  W.heightOfCell = (x, z) => { const o = S.get(sim.cellB[ix(x, z)]); return o && !o.hid ? o.y0 + Math.max(3, (o.b._c?.open && o.b.w * o.b.d > 7 ? Math.min(8, o.m.h) : o.m.h) * clamp(o.b.progress, .1, 1)) : 0 }; // 大片露天的地方不能用最高的那根柱子算，不然點不到後面的房子
  return api }
