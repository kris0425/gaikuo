// 聲音：第一次點按後才啟動。配樂、操作音效與環境音都是真實錄音（sfx/，來源見 sfx/README.txt）；環境音依鏡頭高度、天氣與附近的樹、車、水混合（ui-amb.js）
import { N, ix } from './data.js';
import { SEA } from './map.js';
import { createMusic } from './ui-music.js';
import { createCars } from './ui-cars.js';
import { createAmb } from './ui-amb.js';
import { createSpots } from './ui-spots.js';
import { keep } from './ui-kit.js';

// 操作音效：[幾個版本, 音量, 音高飄移]。同一個動作輪流播不同版本，才不會像機器
const SFX = {
  tick: [4, .63, .03], tock: [4, .56, .03], open: [2, .22, .03], page: [3, .22, .03], whoosh: [0, .22, .05], no: [2, .22, .02], ask: [0, .32, 0], undo: [2, .32, .04],
  road: [3, .32, .04], zone: [3, .32, .04], build: [3, .47, .03], doze: [3, .48, .04], coin: [2, .5, .03], alert: [0, .32, 0], done: [0, .4, 0], fanfare: [0, .32, 0], shot: [0, .5, .02], wind: [0, .34, .03] };

export function createAudio(settings) {
  const spots = createSpots(); let ac = null, out, fx, amb, beds = null, ear = null, dead = false, tune = null, vans = null, duckT = 0; const last = {}, mood = { hour: -1, pop: 0, rain: 0, known: false };
  const now = () => ac.currentTime, vol = () => settings.mute ? 0 : settings.vol * .9, live = () => ac && !dead && ac.state == 'running';
  function wake() { if (dead || live()) return; load(); try { if (!ac) build(); ac?.resume?.().catch?.(() => { }) } catch { dead = true } }
  let last0 = null; const tap = () => { if (!ac?.createMediaStreamDestination || !last0) return null; const d = ac.createMediaStreamDestination(); last0.connect(d); return { stream: d.stream, end() { last0.disconnect(d) } } }; // 錄影時把聲音也接出去一份
  function build() {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) { dead = true; return }
    ac = new C({ latencyHint: 'interactive' }); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; last0 = lim;
    out = ac.createGain(); out.gain.value = vol(); out.connect(lim).connect(ac.destination); fx = ac.createGain(); fx.gain.value = 1.45; fx.connect(out); amb = ac.createGain(); amb.gain.value = settings.amb * 1.1; amb.connect(out); beds = createAmb(ac, amb);
    try { tune = createMusic(ac, out, { heard: settings.heard, save: l => { settings.heard = l; keep() } }); tune.level(settings.music); setInterval(() => { if (mood.known && live() && !settings.mute && settings.music > 0 && settings.vol > 0) try { tune?.tick(mood) } catch (e) { console.warn('配樂停止', e); tune = null } }, 200) } catch { tune = null } }
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume().catch(() => { }) });

  // 錄音檔：開頁後先抓好、解好，第一次點按就有聲音。at 是跳過 MP3 開頭空白的秒數（有些瀏覽器不會自己跳過）
  const clips = {}, prev = {}; let loading = null;
  const names = k => SFX[k][0] ? Array.from({ length: SFX[k][0] }, (_, i) => `${k}-${i + 1}`) : [k];
  function load() {
    const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!O || !window.fetch) return Promise.resolve();
    return loading ||= Promise.all(Object.keys(SFX).flatMap(k => names(k).map(async (n, i) => { try {
      const r = await fetch(`./sfx/${n}.mp3`); if (!r.ok) throw Error(r.status); const raw = await r.arrayBuffer(), b = await new Promise((y, x) => new O(1, 1, 44100).decodeAudioData(raw, y, x)?.catch?.(x)), d = b.getChannelData(0);
      let m = 0, at = 0; for (const v of d) m = Math.max(m, Math.abs(v)); while (at < d.length && Math.abs(d[at]) < m * .02) at++; (clips[k] ||= [])[i] = { b, at: Math.max(0, at / b.sampleRate - .002) } } catch (e) { console.debug('音效沒載到', n, e) } }))) }
  setTimeout(load, 300);
  function shot(k) {
    const L = clips[k]?.filter(Boolean); if (!L?.length) return; const [, g, drift] = SFX[k]; let i = Math.random() * L.length | 0; if (L.length > 1 && i == prev[k]) i = (i + 1) % L.length; prev[k] = i;
    const s = ac.createBufferSource(), a = ac.createGain(); s.buffer = L[i].b; s.playbackRate.value = 1 + (Math.random() * 2 - 1) * drift; a.gain.value = g * (drift ? .9 + Math.random() * .2 : 1); s.connect(a).connect(fx); s.start(0, L[i].at); if (k == 'fanfare') tune?.duck(3.6, .2) }
  function play(k, at = 0) { if (!SFX[k] || !live() || settings.mute) return; const t = performance.now(); if (t - (last[k] || -99) < 45) return; last[k] = t; if (at) setTimeout(() => shot(k), at * 1000); else shot(k) }

  /* ---- 環境音：看鏡頭附近有多少樹、車、水、房子，加上時刻、月份與天氣 ---- */
  function env(sim, world, dt, speed) {
    if (!live() || !beds) return; mood.hour = world.hour ?? -1; mood.pop = sim.stats?.pop || 0; mood.rain = world.sky?.rain || 0; if (settings.mute || !(settings.vol > 0) || !(settings.amb > 0)) { beds.quiet(); mood.known = true; return }
    const c = world.camInfo?.() || { x: 64, z: 64, dist: 500 }, near = Math.max(0, Math.min(1, 1 - (c.dist - 60) / 900)), h = world.hour, night = h >= 0 && (h < 5.5 || h > 18.8), R = 14, cx = Math.round(c.x), cz = Math.round(c.z); mood.known = true; let tree = 0, water = 0, car = 0, bld = 0, n = 0, paddy = 0, grove = 0; const fm = sim.nFarm ? sim.farm : null;
    for (let z = cz - R; z <= cz + R; z += 2) for (let x = cx - R; x <= cx + R; x += 2) { if (x < 0 || z < 0 || x >= N || z >= N) continue; const i = ix(x, z); n++; if (sim.trees[i]) tree++; if (sim.terrain[i] == 1) water++; if (sim.road[i]) car += Math.min(1.2, sim.flow[i]); if (sim.cellB[i]) bld++; if (fm && fm[i]) fm[i] == 1 || fm[i] == 5 ? paddy++ : grove++ }
    n ||= 1; beds.mix({ near, tree: tree / n, water: water / n, car: car / n, bld: bld / n, paddy: paddy / n, grove: grove / n, night, hour: h, month: sim.sky?.month ?? 5, speed, river: !SEA.has(sim.mapKind), wx: world.sky });
    if (ear = world.hear?.()) beds.spots(spots.hear(sim, { ear, h, wx: world.sky, speed, dt, rural: Math.max(0, Math.min(1, (tree + paddy + grove) / n * 5 - bld / n * .8)), shore: SEA.has(sim.mapKind) ? water / n * near : 0 })) }
  // 某個地方剛好發生一聲：雲霄飛車、飛機、貨輪、高鐵、火箭（ui-spots 的 NOW）、球場慶祝（cheer）
  function once(k, x, z) { if (!live() || !beds || settings.mute || !ear) return; const q = k == 'cheer' ? ['cheer', .42, 0, 9000, 1] : spots.once(k, ear, x, z); if (q) beds.shot(q[0], q[1], 0, q[2], q[3], q[4]) }

  /* ---- 救護車、消防車、警車、垃圾車：跟著畫面上的車走（ui-cars.js） ---- */
  function cars(h, dt, speed) {
    if (!live() || vans === false) return; try { vans ||= createCars(ac, out); const d = vans.update(settings.mute || !(settings.vol > 0) ? null : h, dt, speed, !(settings.music > 0)); if ((duckT -= dt) <= 0 && d > .06) { duckT = .5; tune?.duck(1.3, 1 - d) } } catch (e) { console.warn('車輛聲音停止', e); vans = false } }
  return { wake, tap, play, env, load, thunder(d, p) { if (live() && !settings.mute) beds?.thunder(d, p) }, boom(d, p, k) { if (live() && !settings.mute) beds?.boom(d, p, k) }, once, spots, get beds() { return beds }, get clips() { return clips }, cars, get vans() { return vans }, volume() { if (!ac) return; out.gain.setTargetAtTime(vol(), now(), .05); amb.gain.setTargetAtTime(settings.amb * 1.1, now(), .1); tune?.level(settings.music); if (settings.mute || !(settings.music > 0)) tune?.stop() }, skip() { wake(); tune?.skip() }, fest(k) { if (live() && !settings.mute && settings.music > 0) tune?.cue(k) }, get tune() { return tune }, get song() { return settings.mute || !(settings.music > 0) ? '' : tune?.name || (tune?.waiting ? '…' : '') }, get state() { return dead ? 'off' : ac ? ac.state : 'idle' } } }
