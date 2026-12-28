// 繪圖程式先在背景編好：第一張畫面要用的在開場時編，之後才會用到的（拉近的行人、圖層、選取的光圈、工具列小圖…）
// 開場後一格編一點。不然用到的那一刻才編，畫面就會頓一下。
import * as THREE from 'three';
import { materials, thumbKinds } from './models.js';
const FLIP = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide }, EMPTY = new THREE.BufferGeometry;
// 還沒出現的東西先用一個空殼代替：材質與種類對了，編出來就是同一支程式。now＝第一張畫面就會用到
export const husk = (material, o = {}) => ({ isMesh: !o.line, isLine: !!o.line, isInstancedMesh: !!o.inst, isBatchedMesh: false, instanceColor: o.color ? 1 : null, morphTexture: null, geometry: EMPTY, material, customDepthMaterial: o.depth, castShadow: !!(o.depth || o.cast), now: !!o.now });

export function createWarm(W) {
  const R = W.renderer, G = R.getContext(), hdr = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }), plain = new Map, fast = !!G.getExtension('KHR_parallel_shader_compile'); let wait = [], jobs = [], total = 0;
  const solo = o => ({ traverse(f) { f(o) }, traverseVisible() { } });
  // 編一個物件要的程式。to＝畫到哪裡（直接上螢幕的是 null）；編完標記一下，下次真的要畫時才會重新挑對的那一支
  const one = (o, scene, to = hdr, cam = W.cam.cam) => { const t = R.getRenderTarget(); R.setRenderTarget(to); try { R.compile(solo(o), cam, scene) } finally { R.setRenderTarget(t) } o.material.needsUpdate = true };
  // 影子用的程式：和 three 自己挑的方式一致（沒有霧、換一面畫）
  const shade = o => { const m = o.material, side = m.shadowSide ?? FLIP[m.side], fog = W.scene.fog; let d = o.customDepthMaterial; if (!d) { const map = m.map && m.alphaTest > 0 ? m.map : null, k = side + (map ? '|' + map.uuid : ''); d = plain.get(k); if (!d) { d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); plain.set(k, d) } }
    d.side = side; d.map = m.map || null; d.alphaMap = m.alphaMap || null; d.alphaTest = m.alphaTest; W.scene.fog = null; try { one({ isMesh: true, isInstancedMesh: !!o.isInstancedMesh, isBatchedMesh: !!o.isBatchedMesh, instanceColor: o.instanceColor ?? null, morphTexture: null, _colorsTexture: o._colorsTexture ?? null, geometry: o.geometry, material: d }, W.scene) } finally { W.scene.fog = fog } };
  const kind = o => o.material.uuid + (o.isInstancedMesh ? 'i' : '') + (o.instanceColor ? 'c' : '') + (o.isBatchedMesh ? 'b' : ''), uniq = L => [...new Map(L.map(o => [kind(o), o])).values()];
  const now = () => { const L = []; W.scene.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine) && o.material) L.push(o) }); return uniq(L) };
  const soon = () => { const L = [], T = materials; for (const k of ['people', 'lines', 'scatter', 'build', 'roads', 'sky', 'fest', 'beacon', 'mega', 'regatta', 'parade', 'ferry', 'hills', 'farm']) L.push(...W[k]?.warm?.() || []);
    L.push(husk(T.prop, { inst: 1, color: 1, depth: T.propDepth }), husk(T.prop, { inst: 1, depth: T.propDepth }), husk(T.ghost, { inst: 1 }), husk(T.tree, { inst: 1, color: 1, depth: T.treeDepth, now: W.cam.c.d < W.q.tree[1] * 1.2 }), husk(T.treeFar, { inst: 1, color: 1, depth: T.treeFarDepth, now: 1 })); return uniq(L) };
  return {
    hdr, one, get left() { return jobs.length }, get part() { return total ? 1 - wait.length / total : 1 },
    // 第一張畫面：場景裡現有的東西、它們的影子、後製。之後才用到的排進隊伍
    first() { const X = soon(), N = X.filter(o => !o.now), L = uniq([...now(), ...X.filter(o => o.now)]), old = new Set(R.info.programs); W.lux?.scan(X); for (const o of L) one(o, W.scene); for (const o of L) if (o.castShadow || o.customDepthMaterial) shade(o); const [a, b] = W.post.warm(one, hdr); a.forEach(f => f()); wait = R.info.programs.filter(p => !old.has(p)); total = wait.length;
      jobs = [...N.map(o => () => one(o, W.scene)), ...N.filter(o => o.castShadow).map(o => () => shade(o)), ...b, ...thumbKinds(one, hdr)] },
    // 還有幾支沒編好。不支援背景編譯的瀏覽器：一次等一支，把停頓攤開
    poll() { if (fast) wait = wait.filter(p => !p.isReady()); else if (wait.length) { const p = wait.pop(); if (p.program) G.getProgramParameter(p.program, G.LINK_STATUS) } return wait.length },
    tick(ms = 2) { const t = performance.now(); while (jobs.length && performance.now() - t < ms) jobs.shift()(); return jobs.length },
    // 換光影等級時要重編的：受光的材質與後製
    all: () => [...now(), ...soon()], lit: L => [...L.map(o => () => one(o, W.scene)), ...W.post.warm(one, hdr).flat()], dispose() { hdr.dispose(); plain.forEach(m => m.dispose()) } } }
