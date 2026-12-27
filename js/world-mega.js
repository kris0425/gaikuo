// 大建設的畫面：工程從市中心一圈一圈往外推。這裡管「推到哪裡了」；路面在 world-roads.js、屋頂和燈光在 world-build.js，都來問這裡。
import * as THREE from 'three';
import { N, CELL, HALF, FLAG, ix } from './data.js';
import { materials } from './models.js';
import { createBank } from './world-bank.js';
import { roofOf } from './world-roofs.js';
import { husk } from './world-warm.js';
import { ss } from './world-util.js';
const KEYS = ['ave', 'ug', 'bank', 'roof', 'glow'], INF = 1e9;
export function createMega(W) {
  const { sim } = W, R = {}, O = {}; let far = 0, wait = 0;
  const mid = k => { const m = sim.life.mega?.[k], c = sim.map.center; return m && m.x != null ? m : c };
  const dist = (k, x, z) => { const c = O[k] || mid(k); return Math.hypot(x - c.x, z - c.z) };
  // 城市有多大：離中心最遠的那條路
  function size(k) { let f = 8; for (let z = 0, i = 0; z < N; z++) for (let x = 0; x < N; x++, i++) if (sim.road[i] && !sim.fixed[i]) { const d = dist(k, x, z); if (d > f) f = d } return f }
  // 推到離中心幾格：兩格兩格往外走，路面才不用每天重做。完工就是整張地圖
  const reach = k => { const p = sim.megaAt(k); return p >= 1 ? INF : !sim.life.mega?.[k] ? 0 : 2 + Math.floor(p * (far = size(k)) / 2) * 2 };
  for (const k of KEYS) { O[k] = mid(k); R[k] = reach(k) }
  const at = (k, x, z) => { const r = R[k]; return r > 0 && (r === INF || dist(k, x, z) < r) };
  let lamp = 0; function step() {
    for (const k of KEYS) { const c = mid(k); if (c !== O[k]) O[k] = c; const r = reach(k), o = R[k]; if (r === o) continue; R[k] = r; const a = Math.min(r, o) - 2, b = Math.max(r, o) + 5;
      if (k === 'ug' || k === 'ave') W.roads.redo((x, z) => { const d = dist(k, x, z); return d > a - 12 && d < b + 12 }); if (k === 'glow') W.roads.redo((x, z) => { const d = dist(k, x, z); if (d < a - 12 || d > b + 12) return false; for (let j = -8; j < 8; j++) for (let i = -8; i < 8; i++) if (W.bridgeAt(x + i, z + j)) return true; return false }); if (k === 'roof' || k === 'glow') lamp = 1 } if (lamp) { lamp = 0; W.build.green() } }
  // —— 燈光秀：晚上八點到九點半，最高的幾棟樓往天上打光柱，全城的燈一起變色（樓上的光在 models-mat.js） ——
  const MAX = 12, LEN = 300, g = new THREE.InstancedBufferGeometry; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const iP = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); g.setAttribute('aP', iP); g.instanceCount = 0;
  const beam = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uTime: W.u.uTime, uLayer: W.u.uLayer, uK: { value: 0 } },
    vertexShader: `attribute vec4 aP; uniform float uTime; varying vec4 v; varying vec3 vC; vec3 hue(float h){ return clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.); }
void main(){ float a=uTime*.42*(fract(aP.w*3.)<.5?1.:-1.)+aP.w*6.283, k=.16+.20*(.5+.5*sin(uTime*.37+aP.w*9.)); vec3 d=normalize(vec3(sin(a)*k,1.,cos(a)*k)); float r=position.y*${LEN}.; vec3 c=aP.xyz+d*r; float h=1.1+r*.038; vec3 q=cross(d,cameraPosition-c); vec3 w=c+q/max(length(q),.001)*h*position.x; v=vec4(position.x*h,h,position.y,0.); vC=mix(vec3(1.),hue(aP.w+uTime*.05),.62); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `uniform float uK,uLayer; varying vec4 v; varying vec3 vC; void main(){ float x=v.x/max(v.y,.001), e=max(0.,1.-x*x), t=max(0.,1.-v.z); gl_FragColor=vec4(vC*e*e*t*t*(.10+.30*t)*uK*(1.-uLayer),1.); }` });
  const beams = new THREE.Mesh(g, beam); beams.frustumCulled = false; beams.renderOrder = 7; beams.matrixAutoUpdate = false; beams.visible = false; W.scene.add(beams); let bT = 9, show = 0;
  function tallest() { const L = []; for (const o of W.build.map.values()) { const b = o.b; if (b._c?.open || b.progress < 1 || b.on === false || b.flags & (FLAG.POWER | FLAG.ABANDON | FLAG.FIRE) || o.m.h < 20) continue; L.push([o.m.h, o]) } L.sort((a, b) => b[0] - a[0]); const out = []; for (const [, o] of L) { if (out.length >= MAX) break; if (out.some(q => Math.hypot(q.c[0] - o.c[0], q.c[1] - o.c[1]) < 46)) continue; out.push(o) } out.forEach((o, i) => iP.setXYZW(i, o.c[0], roofOf(o.m).top + .5, o.c[1], (o.b.id * .618) % 1)); g.instanceCount = out.length; iP.needsUpdate = true }
  function lights(dt) { const h = W.light.hour, on = R.glow === INF && !W.layer ? W.light.fixed != null ? ss(.75, .85, W.light.night) /* 時刻固定在晚上：一直有得看 */ : ss(19.92, 20.06, h) * ss(22, 21.85, h) : 0; show += (on - show) * Math.min(1, dt * 1.6); if (show < .004) show = 0; const s = materials.uniforms.uShow?.value, c = O.glow; if (s) s.set(show, (c.x + .5) * CELL - HALF, (c.z + .5) * CELL - HALF, 0); beam.uniforms.uK.value = show; beams.visible = show > 0 && g.instanceCount > 0; if (show > 0 && (bT += dt) > 3) { bT = 0; tallest() } }
  // 挑一段看得清楚的路：順著路看過去，不在路口，前面也沒有高樓擋住。離市中心近的優先
  function street(k, d, f) {
    const ok = (x, z) => x >= 0 && z >= 0 && x < N && z < N, way = (x, z) => { if (!ok(x, z) || !sim.road[ix(x, z)]) return -1; const e = q => ok(...q) && sim.road[ix(...q)] ? 1 : 0, w = e([x - 1, z]) + e([x + 1, z]), n = e([x, z - 1]) + e([x, z + 1]); return w && !n ? 1 : n && !w ? 0 : 2 }, L = [], P = .5;
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const t = sim.road[ix(x, z)]; if (!t || t === 3 || sim.fixed[ix(x, z)] || W.bridgeAt(x, z)) continue; const m = dist(k, x, z); if (f(x, z, m, t) && way(x, z) < 2) L.push([m, x, z, way(x, z)]) } L.sort((a, b) => a[0] - b[0]);
    const high = (X, Z) => { const x = Math.floor((X + HALF) / CELL), z = Math.floor((Z + HALF) / CELL); return ok(x, z) && sim.cellB[ix(x, z)] ? W.heightOfCell(x, z) + 1 : 0 }; let best = null, m = 1e9;
    for (const [m0, x, z, a] of L.slice(0, 120)) { if (m0 * .12 > m) break; for (const s of [1, -1]) { let run = 0, back = 0; while (run < 7 && way(x + (a ? -s * run : 0), z + (a ? 0 : -s * run)) === a) run++; if (run < 3) continue; while (back < 3 && way(x + (a ? s * back : 0), z + (a ? 0 : s * back)) === a) back++;
      for (const t of [.14, -.14]) { const yaw = (a ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI) + t, tx = (x + .5) * CELL - HALF, tz = (z + .5) * CELL - HALF, ex = tx + Math.sin(yaw) * Math.cos(P) * d, ey = Math.sin(P) * d, ez = tz + Math.cos(yaw) * Math.cos(P) * d; let hit = 0, n = 0;
        for (let u = -14; u <= 70; u += 14) for (const v of [-9, 0, 9]) { const qx = tx - (a ? s * u : 0) + (a ? 0 : v), qz = tz - (a ? 0 : s * u) + (a ? v : 0), w = u < 40 ? 2 : 1; n += w; for (let i = 0; i < 14; i++) { const g = i / 14; if (high(ex + (qx - ex) * g, ez + (qz - ez) * g) > ey + (1 - ey) * g) { hit += w; break } } }
        const v = hit / n * 9 + (7 - run) * .3 + (3 - back) * .5 + m0 * .12; if (v < m) { m = v; best = { x, z, d, yaw, p: P } } } } }
    return best }
  const api = { at, R, dist, get show() { return show },
    // 這格路正在施工：電線、行道樹各有自己的工地
    work(x, z) { for (const k of ['ug', 'ave']) { const r = R[k]; if (r > 0 && r < INF) { const d = dist(k, x, z); if (d >= r && d < r + 2.8) return k } } return '' },
    // 樹種下去多久了：剛種的小一點，0..1
    grown(x, z) { return R.ave === INF ? 1 : Math.max(0, Math.min(1, (R.ave - dist('ave', x, z)) / 9)) },
    // 「去看看」要飛到哪裡：還在蓋就去工地，蓋好了就挑市中心附近一段筆直的路、一座觀景平台、一片屋頂
    spot(k) {
      const c = O[k]; if (k === 'bank') return api.bank.spot(c) || { x: c.x, z: c.z, d: 420 }; if (k === 'roof') return { x: c.x, z: c.z, d: 190, p: .74 }; if (k === 'glow') return { x: c.x, z: c.z, d: 470, p: .44 };
      const r = R[k], d0 = k === 'ave' ? 74 : 58, type = k === 'ave' ? 2 : 1; return r > 0 && r < INF && street(k, d0, (x, z, d, t) => t === 1 && d >= r + .4 && d < r + 2.4) || street(k, d0, (x, z, d, t) => d < r && t === type) || street(k, d0, (x, z, d) => d < r) || street(k, d0, () => true) || { x: c.x, z: c.z, d: 160 } },
    warm: () => [husk(beam)],
    update(dt) { if ((wait += dt) > .8) { wait = 0; step() } api.bank.update(dt); lights(dt) },
    dispose() { api.bank.dispose(); W.scene.remove(beams); g.dispose(); beam.dispose() } }; W.mega = api; api.bank = createBank(W); return api }
