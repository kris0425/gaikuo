// 世界：把地面、道路、建築、車流、特效、光線與鏡頭組起來。接口見 DESIGN.md 第五節。
import * as THREE from 'three';
import { N, CELL, HALF, T, ZONES, FARMS, ix } from './data.js';
import * as models from './models.js';
import { noiseTex, waveTex, clamp, lin, canvas2d } from './world-util.js';
import { createCam } from './world-cam.js';
import { createLight, createPost } from './world-light.js';
import { createGround } from './world-ground.js';
import { createRoads } from './world-roads.js';
import { createLots } from './world-lots.js';
import { createBuild, adapt } from './world-build.js';
import { createScatter, createTrees } from './world-scatter.js';
import { season } from './models-tree.js';
import { seaOf } from './season.js';
import { createFx } from './world-fx.js';
import { createTraffic } from './world-traffic.js';
import { createStops } from './world-stops.js';
import { createPeople } from './world-people.js';
import { createPreview } from './world-preview.js';
import { createLines } from './world-lines.js';
import { createShore } from './world-shore.js';
import { createRides } from './world-rides.js';
import { createGrand } from './world-grand.js';
import { createBeacon } from './world-beacon.js';
import { createWarm } from './world-warm.js';
import { createSky } from './world-sky.js';
import { createFest } from './world-fest.js';
import { createDeco } from './world-deco.js';
import { createRegatta } from './world-boats.js';
import { createShot } from './world-shot.js';
import { createMega } from './world-mega.js';
import { createWalk } from './world-walk.js';
import { createFarm } from './world-farm.js';
// 畫質：pr 像素比上限、shadow 陰影邊長、lod 近模型距離、prop 物件近模型距離、far 物件可見倍率
const QUAL = {
  low: { pr: 1.6, ao: 7, shadow: 2048, shadowEvery: 3, samples: 2, lod: 190, prop: 110, tree: [70, 210], trees: 150000, far: .6, cars: 150, peds: 60, fall: 700, pnear: 110, vnear: 90, bloom: true, tilt: false, aniso: 4, roadTex: 128, scaf: 12 },
  mid: { pr: 1.75, ao: 10, shadow: 2048, shadowEvery: 2, samples: 4, lod: 330, prop: 210, tree: [130, 380], trees: 320000, far: 1, cars: 450, peds: 170, fall: 1400, pnear: 190, vnear: 170, bloom: true, tilt: true, aniso: 8, roadTex: 256, scaf: 24 },
  high: { pr: 2, ao: 16, shadow: 4096, shadowEvery: 1, samples: 4, lod: 620, prop: 380, tree: [230, 680], trees: 620000, far: 1.3, cars: 900, peds: 280, fall: 2400, pnear: 280, vnear: 300, bloom: true, tilt: true, aniso: 16, roadTex: 256, scaf: 40 },
  ultra: { pr: 2, ss: 1.5, ao: 16, shadow: 4096, shadowEvery: 1, samples: 4, lod: 900, prop: 540, tree: [320, 920], trees: 900000, far: 1.6, cars: 1200, peds: 420, fall: 3200, pnear: 380, vnear: 420, bloom: true, tilt: true, aniso: 16, roadTex: 256, scaf: 40 } }; // ss：一般螢幕也用幾倍解析度算圖
// step(文字, 進度 0..1)：開場分成很多小段做，每段之間讓開場畫面動一下；sim 可以是還在下載的 Promise
export async function createWorld({ canvas, sim, quality = 'mid', lux = null, light = true, step = async () => { } }) {
  if (!QUAL[quality]) quality = 'mid'; const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false }); renderer.setClearColor(0, 0); renderer.shadowMap.enabled = true; renderer.shadowMap.type = quality == 'low' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false; renderer.toneMapping = THREE.NoToneMapping;
  await models.initModels(THREE, renderer, { quality: quality == 'ultra' ? 'high' : quality, pause: p => step('畫牆面和招牌', p * .2) }); sim = await sim; const noise = noiseTex(), wave = waveTex(noise), v = x => ({ value: x }), scene = new THREE.Scene;
  const u = { uTime: v(0), uReal: v(0), uNight: v(0), uLayer: v(0), uPlots: v(0), uBound: v(0), uReach: v(0), uTiles: v(0), uSunDir: v(new THREE.Vector3(0, 1, 0)), uSunCol: v(new THREE.Color), uSky: v(new THREE.Color), uNoise: v(noise), uWave: v(wave), uCtlA: v(null), uCtlB: v(null), uLM: v(null), uLayerTex: v(null), uReachTex: v(null), uTileTex: v(null), uWpol: v(null), uMurk: v(0), uZC: v([]), uWx: models.materials.uniforms.uWx, uSnow: models.materials.uniforms.uSnow, uSea: models.materials.uniforms.uSea, uMon: v(5.5), uWind: models.materials.uniforms.uWind };
  const on = { boat: null, hover: null, click: null, down: null, move: null, up: null, cancel: null, thunder: null, boom: null, ride: null, grand: null }, hold = new URLSearchParams(location.search).has('hold'), W = { THREE, renderer, scene, u, sim, quality, q: { ...QUAL[quality] }, materials: models.materials, layer: null, frames: 0, uiScale: 1, uiK: 1, pr: 1, pxW: 1, pxH: 1 };
  const inner = { ...on, hover: c => { W.preview?.hover(c); on.hover?.(c) } }; for (const k of ['click', 'down', 'move', 'up', 'cancel']) inner[k] = a => on[k]?.(a); for (const k of ['drag', 'drop']) inner[k] = a => on[k]?.(a); for (const k of ['grab', 'hold', 'lift', 'menu']) inner[k] = (...a) => on[k]?.(...a);
  W.cam = createCam({ canvas, on: inner, W }); W.light = createLight(W); W.post = createPost(W); W.lux = lux ? lux(W) : null; W.warm = createWarm(W); W.shot = createShot(W); W.walk = createWalk(W); scene.matrixWorldAutoUpdate = true;
  const parts = ['farm', 'sky', 'fest', 'regatta', 'deco', 'preview', 'shore', 'mega', 'rides', 'grand', 'beacon', 'lines', 'people', 'stops', 'traffic', 'fx', 'build', 'trees', 'roads', 'scatter', 'ground']; let deco = 'auto', off = [], tilt = true, layerWant = 0, plot = 0, bound = 0, tool = false, selected = null, lost = false, drops = 1, slow = 0, good = 0, lastT = 0, fps = 60, cpu = 0, mini = null, miniT = -9, W0 = 0, H0 = 0;
  // 開場鏡頭：有城市就對準房子最密的地方，空地圖就對準聯外道路的盡頭
  function home(s) {
    const p = 42 * Math.PI / 180, B = [...s.buildings.values()].filter(b => !(b.kind == 'svc' && /pump|tower|wind|solar|gas|treat/.test(b.type))); if (B.length < 6) { const e = s.map.entry; let q = s.map.center || { x: N / 2, z: N / 2 }, bd = -1; if (e) for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (s.road[ix(x, z)]) { const d = Math.hypot(x - e.x, z - e.z); if (d > bd) { bd = d; q = { x, z } } } return { x: q.x, z: q.z, d: 430, yaw: -.5, p: 47 * Math.PI / 180 } }
    const w = B.map(b => b.w * b.d * Math.min(60, W.build.info(b)?.h || 6) ** 1.25), at = (fx, fz, r) => { let X = 0, Z = 0, S = 0; B.forEach((b, i) => { const x = b.x + b.w / 2, z = b.z + b.d / 2, k = w[i] * Math.exp(-((x - fx) ** 2 + (z - fz) ** 2) / r / r); X += x * k; Z += z * k; S += k }); return [X / S, Z / S] }; let [x, z] = at(N / 2, N / 2, 90); for (let k = 0; k < 8; k++)[x, z] = at(x, z, 26); const d = 560; let yaw = -.5, best = 1e9; for (const y of [-.5, .5, -1.05, 1.05, .75]) { let c = Math.abs(y + .5) * 4; for (let q = .25; q < .8; q += .06) c += Math.max(0, W.groundY((x + .5) * CELL - HALF + Math.sin(y) * d * q, (z + .5) * CELL - HALF + Math.cos(y) * d * q) - 3); if (c < best) { best = c; yaw = y } } return { x, z, d, yaw, p } }
  let busy = false, skyMode = ''; function* make(s) {
    for (const b of s.buildings.values()) if (b._c?.shore) b.rot = s.shoreRot(b.x, b.z, b.w, b.d, b.rot); // 舊存檔的抽水站：背面轉向水邊，只影響外觀
    W.shot.end(); for (const p of parts) W[p]?.dispose?.(), W[p] = null; off = []; W.sim = sim = s; W.frames = 0; W.layer = null; layerWant = 0; u.uReach.value = u.uTiles.value = 0; mini = null; selected = null; W.moveId = 0; W.shoreTool = null;
    W.month = null; mNow = monthOf(); season(mNow); seas(1); W.scatter = createScatter(W); W.lots = createLots(W); W.sky = createSky(W); W.wx.onBolt = (d, p) => on.thunder?.(d, p); W.onDrop = (x, z) => on.ride?.(x, z); W.onGrand = (k, r, p) => on.grand?.(k, ...r.out(p.x, p.z)); if (skyMode) W.sky.set(skyMode); W.cityName = () => on.name?.() || ''; W.fest = createFest(W); W.festSound = (d, p, k) => on.boom?.(d, p, k); W.regatta = createRegatta(W); W.onBoat = k => on.boat?.(k); { const m = W.deco?.mode || deco; W.deco = createDeco(W); W.deco.set(m); W.onDeco = (k, p) => on.deco?.(k, p); W.onTrain = (k, x, z) => on.grand?.(k ? 'train' : 'metro', x, z) } yield ['攤開地形', 0]; W.ground = createGround(W); W.mega = createMega(W); yield ['種樹', .1]; W.trees = createTrees(W); W.farm = createFarm(W); yield ['鋪路', .2]; W.stops = createStops(W); W.roads = createRoads(W); yield ['車子進場', .28]; W.build = createBuild(W);
    W.fx = createFx(W); W.traffic = createTraffic(W); yield; W.people = createPeople(W); W.lines = createLines(W); W.shore = createShore(W); W.rides = createRides(W); W.grand = createGrand(W); W.beacon = createBeacon(W); W.preview = createPreview(W); yield; W.warm.first(); yield; for (const p of W.build.init()) yield ['蓋房子', .34 + p * .6]; W.ground.bakeAll(); W.linkLM?.(); W.preview.tool(tool); yield ['蓋房子', 1];
    // 事件只當提示；真正的差異由各模組自己比對，漏了事件也不會壞
    const ear = (e, f) => s.on?.(e, a => W.sim === s && f(a)); ear('change', e => e?.b && W.build.dirty(e.b)); ear('add', e => e?.b && W.build.dirty(e.b)); ear('remove', e => { e?.b && W.build.dirty(e.b); W.ground.dirtyCells(); sync = 9 }); for (const e of ['road', 'zone', 'trees', 'land', 'line']) ear(e, () => { sync = 9 }); for (const e of ['add', 'remove', 'move', 'road']) ear(e, () => W.shore.dirty()); ear('move', e => { if (e?.b) { W.build.dirty(e.b); W.ground.dirtyCells(); sync = 9 } }); ear('look', e => e?.b && W.build.restyle(e.b)); ear('plant', e => { if (e?.id) W.scatter.planted(e.cells); sync = 9 }); ear('farm', () => { W.farm.sync(); sync = 9 }); ear('dispatch', e => e && W.traffic.dispatch(e)); ear('fire', () => { W.build.emit = true });
    const c = home(s); W.cam.jump(c.x, c.z, c.d, c.yaw, c.p); W.light.start(10.4); W.light.apply(); renderer.shadowMap.needsUpdate = true }
  function open(s) { for (const _ of make(s)); } // 一口氣做完
  let luxOn = true, cuts = 0; const luxDo = () => { W.light.again(); W.light.apply(); renderer.shadowMap.needsUpdate = true }, luxGo = (off, c) => { if (!W.lux) return; const o = W.lux.on; W.lux.set(luxOn && !off ? W.quality : null, hold, c); if (o != W.lux.on) luxDo() };
  // 畫面太慢持續 3 秒：先減少進階光影，再降解析度，再降陰影頻率。手機的省電模式會把畫面鎖在每秒 30 張，那不是跑不動：減了也不會更快，就把光影還回去
  let jit = 9, lock = false, probe = null; const steady = () => fps > 28 && fps < 33 && jit < 3;
  function pace(d) {
    const lx = W.lux?.on ? W.lux : null, can = lx && lx.cut < 2; fps += (1000 / d - fps) * .06; jit += (Math.min(20, Math.abs(d - 33.3)) - jit) * .06; if (fps > 45) lock = false;
    if (fps < (can && !lock ? 42 : 27)) { slow += d; good = 0 } else { slow = Math.max(0, slow - d * 2); good += d }
    if (probe) { if ((probe.t += d) > 2500) { if (lx && steady() && fps < probe.f * 1.12) { lx.cut = probe.c; lock = true } probe = null; slow = 0 } return }
    if (slow > 3000) { slow = 0; if (can) { if (!lock && steady()) { probe = { f: fps, c: lx.cut, t: 0 }; lx.cut = 2 } else { lx.cut++; cuts++ } } else if (drops <= .83 && W.q.ao && !W.noAO) W.noAO = true; else if (drops > .55) drops = Math.max(.55, drops * .82); else if (W.q.shadowEvery < 4) { W.q.shadowEvery++; W.q.cars = Math.min(W.q.cars, 200) } }
    if (good > 25000 && fps > 57) { if (drops < 1) { good = 0; W.noAO = false; drops = Math.min(1, drops / .88) } else if (lx?.cut && cuts < 5) { good = 0; lx.cut-- } } }
  let sync = 9; function size() { const r = canvas.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)) || 1, h = Math.max(1, Math.round(r.height)) || 1, pr = Math.max(.5, Math.min(Math.max(devicePixelRatio || 1, W.q.ss || 1), W.q.pr) * drops), pw = Math.max(2, Math.round(w * pr)), ph = Math.max(2, Math.round(h * pr)); if (pw != W.pxW || ph != W.pxH || w != W0 || h != H0) { W0 = w; H0 = h; W.pxW = pw; W.pxH = ph; W.pr = ph / h; renderer.setPixelRatio(1); renderer.setSize(pw, ph, false); W.cam.resize(w, h); W.uiScale = clamp(Math.min(w, h) / 620, .82, 1.1) * W.uiK } W.post.resize(pw, ph, W.q.samples) }
  const mu = models.materials.uniforms || {}; if (mu.uSunDir) { mu.uSunDir.value = u.uSunDir.value; mu.uSunCol.value = u.uSunCol.value; mu.uLM && (W.linkLM = () => { mu.uLM.value = u.uLM.value }) }
  // 樹跟著月份換樣子：每三天看一次；拍照時可以指定月份
  let mNow = -9; const monthOf = () => W.month ?? sim.day % 360 / 30, bloom = f => { const m = monthOf(); if (!f && Math.abs(m - mNow) < .095) return; mNow = m; W.scatter.season(m) };
  // 四季的比例：慢慢靠過去，不會一天跳一格
  const seas = k => { const m = monthOf(), t = seaOf(m), s = W.sea ||= [...t]; let d = 0; for (let j = 0; j < 4; j++) { d = Math.max(d, Math.abs(t[j] - s[j])); s[j] += (t[j] - s[j]) * k } const q = u.uMon.value, e = ((m - q + 18) % 12) - 6; u.uMon.value = (q + e * k + 12) % 12; if (d < .0004 && k < 1) return; u.uSea.value.set(...s); W.light.season(s) };
  const world = {
    on, W, renderer, scene, get camera() { return W.cam.cam }, get hour() { return W.light.hour }, get quality() { return W.quality }, get layer() { return W.layer },
    update(dt, speed = 1) {
      if (lost || busy) return; if (W.frames > 3 && W.warm.left) W.warm.tick(); if (W.lux) { if (W.lux.bad && W.lux.on) luxGo(true); const p = W.lux.poll(dt); if (p == 1) { if (!hold && steady()) lock = true; else if (!hold && (drops < 1 || fps < 40)) W.lux.cut = 2; /* 本來就跑不順：只用最省的那一級 */ luxDo() } else if (p) W.light.apply() } const t0 = performance.now(), sp = +speed || 0; dt = Math.min(.1, Math.max(0, dt)); size(); W.frames++; u.uReal.value += dt; if (sp) u.uTime.value += dt * (sp == 1 ? 1 : sp == 2 ? 1.2 : 1.5); renderer.info.reset();
      if (!hold && document.visibilityState == 'visible') { const d = t0 - lastT; if (d > 0 && d < 900) pace(d) } lastT = t0;
      const k = 1 - Math.exp(-dt * 7), wantP = W.layer == 'zone' ? 0 : tool && (W.toolKind == 'zone' || W.toolKind == 'road') ? 1 : 0; plot += (wantP - plot) * k; bound += ((tool ? 1 : 0) - bound) * k; u.uPlots.value = plot < .004 ? 0 : plot; u.uBound.value = bound < .004 ? 0 : bound; const l = u.uLayer.value + (layerWant - u.uLayer.value) * k; u.uLayer.value = l < .004 ? 0 : l > .996 ? 1 : l; if (mu.uLayer) mu.uLayer.value = u.uLayer.value;
      W.cam.update(dt); W.walk.update(dt); W.sky.update(dt); W.light.update(dt, sp); models.setNight?.(W.light.night); if (W.lux?.on !== true) W.sky.glass(mu, W.light.sky.material.uniforms); models.setTime?.(u.uTime.value); models.setHour?.(W.light.hour);
      seas(Math.min(1, dt * 1.6)); if ((sync += dt) > 1.2) { sync = 0; const ch = W.roads.sync(); if (ch) { W.ground.dirtyCells(); W.traffic.roadsChanged() } if (W.trees.sync()) W.ground.dirtyCells(); if (zd()) W.ground.dirtyCells(); bloom() }
      W.roads.flush(3); W.ground.update(dt, sp); W.roads.update(); W.build.update(dt); W.fx.update(dt); W.stops.update(dt, sp ? Math.min(.1, dt) * (sp > 2 ? 1.7 : sp == 2 ? 1.3 : 1) : 0); W.traffic.update(dt, sp); W.rail.update(dt, sp); W.people.update(dt, sp); W.rides.update(dt, sp); W.grand.update(dt, sp); W.shot.update(dt); W.lines.update(dt); W.shore.update(dt); W.beacon.update(dt); W.mega.update(dt); W.farm.update(dt); W.preview.update(dt); W.scatter.update(); W.fest.update(dt); W.regatta.update(dt, sp); W.deco.update(dt); cpu += (performance.now() - t0 - cpu) * .1; W.post.tilt = tilt && !W.layer && !W.walk.on; if (!world.noRender) W.post.render(scene, W.cam.cam) },
    setSim(s) { open(s); sync = 9 },
    async load(s, step) { busy = true; try { for (const p of make(s)) await step(p?.[0], p ? p[1] : null) } finally { busy = false } sync = 9 }, // 分段做的版本
    look(v) { if (v) { W.cam.jump(...v.cam); if (v.hour != null) W.light.start(v.hour); W.light.apply(); renderer.shadowMap.needsUpdate = true } }, // 回到上次看的地方
    pick: (x, y, flat) => W.cam.pick(x, y, flat), pan: (x, y) => W.cam.pan(x, y), showPreview: (r, info) => W.preview.show(r, info), setSpots(l) { W.preview.spots(l) }, setMoving(id) { if (W.moveId === id) return; W.moveId = id; W.build.tint() }, setTool(b) { tool = !!b; W.cam.setTool(tool); W.preview.tool(tool); if (!tool) { W.pickTall = false; W.preview.show(null) } },
    styles: b => W.build.styles(b), styleN: k => models.variants(k, 1, 1, 1), styleAt: (k, x, z) => W.build.look(k, x, z), // 外觀：這棟有幾款；某種設施有幾款、擺在這裡會是哪一款
    setLayer(k) { W.layer = k || null; layerWant = k ? 1 : 0; if (k) { W.ground.setLayer(k); W.build.tint() } else { W.ground.setLayer(null); W.build.tint() } if (mu.uLayer) mu.uLayer.value = u.uLayer.value },
    focus: (x, z, d, yaw, p) => W.cam.focus(x, z, d, yaw, p), megaSpot: k => W.grand.spot(k) || W.mega.spot(k), jump: (x, z, d, yaw, p) => W.cam.jump(x, z, d, yaw, p), intro: s => W.cam.sweep(s), rotate: (y, p = 0) => W.cam.rotate(y, p), zoom: f => W.cam.zoom(f), setTime: (h, from) => W.light.set(h, from), setSky(m) { skyMode = m || ''; W.sky.set(m) }, setDeco(m) { deco = m || 'auto'; W.deco?.set(deco) }, get deco() { return W.deco?.kind || '' }, get month() { return monthOf() }, setMonth(m) { W.month = m ?? null; bloom(true); seas(1) }, get sky() { return W.wx }, fireMode: b => W.fest.hold(b), fire: (k, x, z) => W.fest.fire(k, x, z), fest: f => { const p = f.k == 'boat' ? W.regatta.start() : W.fest.start(f.k, f.size); return p && { d: p.d, x: (p.x + HALF) / CELL - .5, z: (p.z + HALF) / CELL - .5 } }, watchBoats: () => W.regatta.watch(),
    setQuality(q) { if (!QUAL[q]) return; const old = W.q; W.quality = q; W.q = { ...QUAL[q], roadTex: old.roadTex }; drops = 1; slow = 0; probe = null; W.noAO = false; W.light.quality(W.q); luxGo(); W.traffic.quality(); W.scatter.dirty = true; W0 = 0; renderer.shadowMap.type = q == 'low' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap },
    setTilt(b) { tilt = !!b }, get lux() { return !!W.lux?.on }, get luxCan() { return !!W.lux && !W.lux.bad }, setLux(b, cut) { luxOn = !!b; luxGo(false, cut); if (cut && W.lux) W.lux.cut = cut }, setUiScale(k) { W.uiK = k; W0 = 0 }, edge: (f, s) => W.cam.edge(f, s), select(b) { selected = b || null; W.preview.select(selected) },
    stats: () => ({ fps: Math.round(fps), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, cpu: +cpu.toFixed(2), cars: W.traffic.V.length, pr: W.pr, geoms: W.build.geoms, cut: W.lux?.on ? W.lux.cut : 0 }),
    project(x, y, z) { const p = new THREE.Vector3(x, y, z).project(W.cam.cam), r = canvas.getBoundingClientRect(); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height, visible: p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1 } }, camInfo: () => W.cam.info(), minimap,
    // 拍照：shot 是鏡頭（跟拍、一鍵角度、自動運鏡）；setPic 是景深與濾鏡；photo 用高解析度重畫取景框裡的部分，回傳 2D 畫布
    get shot() { return W.shot }, get walk() { return W.walk }, setPic(p) { W.post.pic = p },
    photo({ fw, fh, long = 2400 }) {
      const r = canvas.getBoundingClientRect(), C = W.cam.cam, k = Math.min(long / Math.max(fw, fh), 4096 / Math.max(fw, fh)), pw = Math.round(fw * k / 2) * 2, ph = Math.round(fh * k / 2) * 2, a0 = C.aspect, f0 = C.fov, pic = W.post.pic, noAO = W.noAO, cut = W.lux?.cut; if (lost) return null;
      renderer.setSize(pw, ph, false); W.post.resize(pw, ph, W.q.samples); C.aspect = fw / fh; C.fov = Math.atan(Math.tan(f0 * Math.PI / 360) * fh / r.height) * 360 / Math.PI; C.updateProjectionMatrix(); if (pic) { pic.fine = true; pic.a *= r.height / fh } W.noAO = false; W.light.fine(true); W.light.update(0, 0); renderer.shadowMap.needsUpdate = true;
      let out = null; try { for (let i = 0; i < 3; i++) W.post.render(scene, C); /* 倒影要用到上一格，多畫兩次才會對 */ const [q, g] = canvas2d(pw, ph); g.drawImage(canvas, 0, 0); out = q } catch (e) { console.error(e) }
      if (pic) { pic.fine = false; pic.a *= fh / r.height } W.noAO = noAO; if (W.lux?.on) W.lux.cut = cut; C.aspect = a0; C.fov = f0; C.updateProjectionMatrix(); W.light.fine(false); W.light.update(0, 0); W0 = 0; size(); renderer.shadowMap.needsUpdate = true; W.post.render(scene, C); return out },
    // 耳朵：鏡頭與注視點之間；rx、rz 是畫面的右邊
    hear() { const i = W.cam.info(), e = W.cam.cam.position, m = W.cam.cam.matrixWorld.elements, x = (i.x + .5) * CELL - HALF, z = (i.z + .5) * CELL - HALF, k = W.walk.on ? .1 : .45; return { cars: W.traffic.V, x: x + (e.x - x) * k, y: e.y * k, z: z + (e.z - z) * k, rx: m[0], rz: m[2], walk: W.walk.on } },
    dispose() { for (const p of parts) W[p]?.dispose?.(); W.cam.dispose(); W.lux?.dispose(); W.light.dispose(); W.post.dispose(); renderer.dispose() } };
  W.project = world.project; const zOld = new Uint8Array(N * N); let oOld = ''; const zd = () => { let c = false; for (let i = 0; i < N * N; i++) if (zOld[i] != sim.zone[i]) { zOld[i] = sim.zone[i]; c = true } const o = sim.owned.join(''); if (o != oOld) { oOld = o; c = true } return c };
  // —— 小地圖：底圖 1 秒最多重畫一次，視野框每次畫 ——
  const RC = ['', '#f3efe4', '#ffe9a8', '#ffb868', '#ff8a66'], hex = c => { const k = parseInt(c.slice(1), 16); return [k >> 16, k >> 8 & 255, k & 255] };
  function minimap(ctx, sz) {
    if (!mini) { const [c, g] = canvas2d(N, N); mini = { c, g, im: g.createImageData(N, N) }; miniT = -9 } if (u.uReal.value - miniT > 1) { miniT = u.uReal.value; const d = mini.im.data, L = W.layer && W.layer != 'zone' ? W.ground.lay : null; for (let i = 0; i < N * N; i++) { const x = i % N, z = i / N | 0, t = sim.terrain[i]; let c = t == T.WATER ? [108, 165, 190] : t == T.HILL ? [104 + Math.min(60, W.groundY((x + .5) * CELL - HALF, (z + .5) * CELL - HALF) * .7), 138, 96] : sim.trees[i] ? [137, 168, 96] : [172, 192, 128]; const b = sim.cellB[i], q = sim.zone[i]; if (q) { const k = hex(ZONES[q].color), f = b ? .95 : .5; c = c.map((v, j) => v + (k[j] - v) * f) } else if (b) c = [232, 226, 214]; else if (sim.farm[i]) c = hex(FARMS[sim.farm[i]].color); if (sim.road[i]) c = hex(RC[sim.road[i]]); if (sim.elev?.[i]) c = hex(RC[4]); if (sim.rl?.[i]) c = hex(W.rail.hue(i)); if (L && L[i * 4 + 3]) { const a = L[i * 4 + 3]; c = [0, 1, 2].map(j => c[j] + (Math.sqrt(L[i * 4 + j] / a) * 255 - c[j]) * a / 255) } if (W.layer == 'water' ? sim.pipe[i] : W.layer == 'power' ? sim.wire[i] : 0) c = W.layer == 'water' ? [20, 92, 190] : [214, 128, 10]; else if (sim.wire[i] == 2 && !W.layer) c = [96, 104, 112]; if (!sim.owned[(z >> 5) * 4 + (x >> 5)]) c = c.map(v => v * .72 + 34); d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255 } mini.g.putImageData(mini.im, 0, 0) }
    ctx.save(); ctx.imageSmoothingEnabled = sz > N * 2 ? false : true; ctx.drawImage(mini.c, 0, 0, sz, sz); const k = sz / N / CELL, p = W.cam.corners().map(q => [clamp((q.x + HALF) * k, -sz, sz * 2), clamp((q.z + HALF) * k, -sz, sz * 2)]); ctx.beginPath(); ctx.rect(0, 0, sz, sz); ctx.clip(); ctx.beginPath(); p.forEach((q, i) => i ? ctx.lineTo(...q) : ctx.moveTo(...q)); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fill(); ctx.lineWidth = Math.max(1.5, sz / 110); ctx.strokeStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 3; ctx.stroke(); ctx.restore() }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; console.warn('繪圖裝置中斷，正在嘗試恢復') }); canvas.addEventListener('webglcontextrestored', () => { console.warn('繪圖裝置已恢復'); lost = false; W0 = 0; W.lux?.lost(); renderer.shadowMap.needsUpdate = true; W.scatter.dirty = true; W.ground.bakeAll() });
  document.addEventListener('visibilitychange', () => { lastT = performance.now(); slow = 0 });
  W.light.quality(W.q); size(); luxOn = light; W.lux?.set(luxOn ? quality : null, hold); for (const s of make(sim)) await step(s?.[0], s && .2 + s[1] * .7); zd();
  for (const t0 = performance.now(); W.warm.poll() && performance.now() - t0 < 2500;) await step('把燈光接好', .9 + .1 * W.warm.part, 12); return world }
