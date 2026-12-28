// 整合：模擬、世界、介面、存檔接在一起
import { SPEEDS } from './data.js';
import * as saves from './saves.js';
import { createWorld } from './world.js';
import { createUI } from './ui.js';
import { settings } from './ui-kit.js';
import { QUEST } from './sim-quest.js';
const mouse = matchMedia('(hover:hover) and (pointer:fine)').matches, lux = import('./world-lux.js').then(m => W => m.createLux(W, !mouse)).catch(() => null); // 進階光影：電腦和手機各有份量
const Q = new URLSearchParams(location.search), { Sim } = await import(Q.has('mock') ? './mock.js' : './sim.js');
const canvas = document.getElementById('view'), hot = window.claude?.hot, demo = () => fetch('./demo.json').then(r => r.ok ? r.json() : null).catch(() => null);
// 開場分成很多小段做，每段之間把主控權還給瀏覽器，開場畫面才會動
let beat = performance.now(); const chan = new MessageChannel, turn = []; chan.port1.onmessage = () => turn.shift()?.();
let from = .36; async function step(text, p, wait) { if (p != null) window.cityBoot?.(from + p * (.98 - from), text); if (document.hidden || !wait && performance.now() - beat < 24) return; await new Promise(r => { wait ? setTimeout(r, wait) : (turn.push(r), chan.port2.postMessage(0)) }); beat = performance.now() }
let speed = 1, acc = 0, last = 0, cityName = '新城市', slot = null, sim, world, ui, playing = false, lastAuto = 0, lastSim = '', slotAt = 0, moving = false, fresh = null, view = null; // slotAt：手動存的那一格，這一份是接著什麼時候的；lastSim：上次自動存的內容；fresh：背景裡那座還沒動過的城市是哪一份；view：上次看到哪裡
// 存檔內容：{v, name, slot, at 接著那一格什麼時候的, sim, cam 上次看到的地方, hour}
let film = null; // 時光回放：畫面換成另一份假的城市，真的這一份停著不動
const head = () => ({ v: 1, name: cityName, slot, at: slotAt, demo: api.isDemo, ...where() }), pack = () => ({ ...head(), sim: sim.serialize() }), where = () => { if (film) return film.view; try { const c = world.camInfo(); return { cam: [c.x, c.z, c.dist, c.yaw, c.pitch].map(v => Math.round(v * 1e3) / 1e3), hour: Math.round(world.hour * 100) / 100 } } catch { return {} } }, eye = d => Array.isArray(d?.cam) && d.cam.length == 5 && d.cam.every(Number.isFinite) ? { cam: d.cam, hour: Number.isFinite(d.hour) ? d.hour : null } : null,
  meta = (id, auto) => ({ id, name: cityName, day: sim.day, pop: sim.stats.pop, when: Date.now(), map: sim.map.kind, auto, by: saves.KIND });
const newId = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const title = v => String(v || '新城市').slice(0, 24);
function open(d) { try { const s = Sim.load(d.sim); cityName = title(d.name); slot = d.slot || null; slotAt = d.at || Date.now(); api.isDemo = !!d.demo; swap(s); world.look?.(eye(d)); return true } catch (e) { console.warn('讀檔失敗', e); return false } }
// 換城市：蓋上開場那塊布，一段一段做，畫面不會整個停住
async function change(s, v) {
  if (Q.has('hold') || !world.load) { swap(s); world.look?.(v); return true } moving = true; sim = s; acc = 0; hook(s); window.city.sim = s; from = 0; window.cityVeil?.(true);
  try { await new Promise(r => { requestAnimationFrame(() => requestAnimationFrame(r)); setTimeout(r, 120) }); beat = performance.now(); await world.load(s, step); world.look(v); ui.setSim(s); return true } finally { moving = false; fresh = null; last = performance.now(); window.cityVeil?.(false) } }
async function enter(d, demo) { if (moving) return false; try { const s = Sim.load(d.sim); cityName = title(d.name); slot = d.slot || null; slotAt = d.at || Date.now(); api.isDemo = !!demo; lastSim = JSON.stringify(s.serialize()); lastAuto = performance.now(); saves.begin(saves.loaded()); await change(s, eye(d)); return playing = true } catch (e) { console.warn('讀檔失敗', e); return false } }
export const api = {
  isDemo: false, pace: 'mid', get playing() { return playing }, start() { playing = true }, pauseGame(v) { playing = !v },
  get speed() { return speed }, set speed(v) { speed = Math.max(0, Math.min(3, v | 0)) }, get cityName() { return cityName }, set cityName(v) { cityName = String(v).trim().slice(0, 24) || '新城市' },
  async newGame(o = {}) { if (moving) return; saves.begin(); cityName = title(o.name); slot = null; api.isDemo = false; const p = change(new Sim({ map: o.map || 'river', mapNo: o.mapNo, level: o.level, seed: o.seed ?? Math.random(), sandbox: !!o.sandbox, own: o.own ?? true })); if (!moving) playing = true; await p; playing = true; speed = 1; world.intro?.() },
  // 挑戰：先把手上的城市存好，再載入那一關的起始城市。挑戰自動存在另一份（autoq），不會蓋掉自己的城市
  async startQuest(id) {
    const Q = QUEST[id]; if (!Q || moving) return false; let s; try { s = Q.file ? Sim.load(await fetch(`./quest/${id}.json`).then(r => r.ok ? r.json() : Promise.reject(r.status))) : new Sim({ own: true, ...Q.new }) } catch (e) { console.warn('關卡讀不到', e); return false }
    auto(); saves.begin(); s.beginQuest(id); cityName = title(Q.town); slot = null; api.isDemo = false; const p = change(s, Q.cam ? { cam: Q.cam, hour: 8.5 } : null); if (!moving) playing = true; await p; playing = true; speed = Q.file ? 0 : 1; world.intro?.(); return true },
  medals: m => saves.medals(m),
  async save(asNew) { const split = !asNew && !!slot && saves.other(slot) > slotAt; /* 別台後來也存過同一格：不蓋掉它，另外存一份 */ if (!slot || asNew || split) { if (await saves.full()) return { ok: false, reason: '最多 8 份存檔，請先刪掉一份。' }; slot = newId() } const m = meta(slot); slotAt = m.when; const r = await saves.save(m, JSON.stringify(pack())); return { ...r, split, reason: r.ok ? '' : '這個瀏覽器不讓網頁存檔。' } },
  // 開始畫面背後已經是這一份：直接開始，不用再蓋一次
  async load(id, when) { if (fresh && fresh === when) { saves.begin(when); world.look(view); return playing = true } const d = await saves.load(id); return !!d && enter(d, d.demo) }, listSaves: w => saves.list(w), deleteSave: id => { if (slot == id) slot = null; return saves.remove(id) }, get cloud() { return saves.hasCloud() },
  // 手機、電腦接著玩：別台有比較新的進度就說一聲。換過去之前，這台的進度會不見的話就先另存一份
  watch: f => saves.watch(f), news: () => { const m = playing && !moving && !film ? saves.news() : null; return m && !(m.name == cityName && m.day <= sim.day) ? m : null }, /* 同一座城市、日期還比這台舊，就不用問 */ hush: saves.hush, kind: saves.KIND, wouldLose: m => !api.isDemo && !sim.quest && sim.stats.pop > 0 && (cityName != m.name || sim.day > m.day),
  async join(m) { if (moving) return { ok: false }; auto(); if (api.wouldLose(m)) { const r = await api.save(true); if (!r.ok) return r } return { ok: await api.load(m.id, m.when) } },
  async loadDemo() { if (fresh == 'demo') return playing = true; const d = await demo(); return !!d && enter({ ...d, slot: null }, true) },
  // 匯出成檔案、從檔案讀入（換手機、換版本時用）：先試著開開看，開得起來才收成新的一份
  async exportSave(id) { const d = await saves.load(id); return d?.sim ? { name: title(d.name), text: JSON.stringify({ app: '街廓', ...d, slot: null }) } : null },
  async importSave(text) { let d, s; try { d = JSON.parse(text); s = Sim.load(d.sim); if (!(s.day >= 0) || !s.map?.kind) throw 0 } catch { return { ok: false, reason: '這個檔案不是街廓的存檔。' } } if (await saves.full()) return { ok: false, reason: '最多 8 份存檔，請先刪掉一份。' };
    const id = newId(), name = title(d.name), r = await saves.save({ id, name, day: s.day, pop: s.stats.pop, when: Date.now(), map: s.map.kind, by: saves.KIND }, JSON.stringify({ ...d, name, slot: id, at: 0, demo: false })); return { ...r, id, name, reason: r.ok ? '' : '這個瀏覽器不讓網頁存檔。' } },
  async last() { return (await saves.list())[0] || null } };
api.film = {
  // g：假的城市；list：會用到的房子模型，先做好，演的時候才不會頓
  async begin(g, list) { if (moving) return false; const v = where(); moving = true; film = { view: v }; from = 0; window.cityVeil?.(true); try { await blink(); await world.load(g, step); await world.ready(list, step); return true } catch (e) { console.error(e); moving = false; await api.film.end(); return false } finally { moving = false; last = performance.now(); window.cityVeil?.(false) } },
  after(f) { if (film) film.after = f }, // 每格畫完之後要做的事（錄影）
  async end() { if (!film) return; const v = film.view; moving = true; from = 0; window.cityVeil?.(true); try { await blink(); world.setMonth(null); await world.load(sim, step); world.look(eye(v)) } finally { film = null; moving = false; last = performance.now(); window.cityVeil?.(false) } } };
async function blink() { await new Promise(r => { requestAnimationFrame(() => requestAnimationFrame(r)); setTimeout(r, 120) }); beat = performance.now() } // 讓開場那塊布先蓋上
function auto() { if (!sim || !playing || moving || api.isDemo || sim.stats.pop < 1 && sim.day < 5) return; lastAuto = performance.now(); const s = JSON.stringify(sim.serialize()); if (s === lastSim) return; lastSim = s; saves.save(meta(saves.autoId(!!sim.quest), true), JSON.stringify(head()).slice(0, -1) + ',"sim":' + s + '}') } // 先寫這台（當下就寫完），再送雲端
function hook(s) { s.on('month', () => { if (performance.now() - lastAuto > 60000) auto() }) }
function swap(s) { sim = s; acc = 0; fresh = null; hook(s); world.setSim(s); ui.setSim(s); window.city.sim = s }
function guess() {
  if (matchMedia('(pointer:coarse)').matches) return 'low'; let n = ''; try { const g = document.createElement('canvas').getContext('webgl2'), x = g.getExtension('WEBGL_debug_renderer_info'); n = api.gpu = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext() } catch { }
  return /swiftshader|llvmpipe|software|basic render/i.test(n) ? 'low' : /RTX|GTX 1[06]\d\d|Radeon (RX|Pro) ?[5-9]|Arc.{0,8}[AB]\d{3}|Apple M\d+ (Pro|Max|Ultra)/i.test(n) ? 'high' : 'mid' }
const failed = {}; // 三段各自隔開：一段出錯只記一次，其他照跑
function guard(k, f) { try { f(); failed[k] = 0 } catch (e) { if (!failed[k]) console.error('[' + k + ']', e); failed[k] = (failed[k] || 0) + 1; if (failed[k] == 1) window.cityFrameError?.(k, e) } }
function frame(now) {
  if (moving) { last = now; return } if (playing) fresh = null; if (film) { const dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now; guard('ui', () => ui.update(dt)); if (!moving) guard('world', () => { world.update(dt, 1); film?.after?.() }); return }
  const dt = Math.min(.1, Math.max(0, (now - last) / 1000)), v = playing ? speed : 0; last = now; acc += dt * (SPEEDS[api.pace] || SPEEDS.mid)[v];
  guard('sim', () => { if (!sim.slice) { let n = 0; while (acc >= 1 && n++ < 3) { acc--; sim.step() } return }
    const t0 = performance.now(); do { if (!sim.busy) { if (acc < 1) break; acc-- } sim.slice() } while (performance.now() - t0 < (acc >= 1 ? 7 : 1.5)) }); if (acc > 2) acc = 0; /* 一天分好幾格算；進度落後時每格多算一點 */
  guard('world', () => world.update(dt, playing ? speed : 1)); guard('ui', () => ui.update(dt)) }
async function boot(state) {
  // 城市檔一邊下載，牆面貼圖一邊畫
  const start = (async () => { let s = null; if (state?.sim) try { s = Sim.load(state.sim); cityName = state.name; slot = state.slot; slotAt = state.at || Date.now(); saves.begin(); api.isDemo = !!state.demo; view = eye(state); playing = true } catch { }
    if (!s && !Q.has('mock') && !Q.has('new')) { const r = Q.has('hold') ? null : saves.recent(); if (r) try { s = Sim.load(r.data.sim); cityName = title(r.data.name); slot = r.data.slot || null; slotAt = r.data.at || Date.now(); api.isDemo = !!r.data.demo; view = eye(r.data); fresh = r.key } catch (e) { console.warn(e) } // 開始畫面背後是上次玩的城市
      if (!s) { const d = await demo(); if (d) try { s = Sim.load(d.sim); api.isDemo = true; cityName = d.name; fresh = 'demo' } catch (e) { console.warn(e) } } } // 沒有就用範例城市
    return s || new Sim({ map: Q.get('map') || 'river', mapNo: +Q.get('no') || 0, level: Q.get('level'), sandbox: Q.has('sandbox'), own: Q.has('own') }) })();
  api.defaultQuality = guess(); if (Q.has('q')) settings.quality = Q.get('q');
  world = await createWorld({ canvas, sim: start, quality: settings.quality || api.defaultQuality, lux: await lux, light: settings.lux, step }); sim = await start; hook(sim); if (playing) world.look?.(view); if (/Intel.{0,24}\bU?HD\b/i.test(api.gpu)) world.setLux(true, 1); /* 較弱的內建顯示晶片從少一點開始 */ if (Q.has('mock') || Q.has('new')) playing = true;
  ui = createUI({ sim, world, api }); window.city = { sim, world, ui, api, swap, frame, pack, open, auto }; last = performance.now();
  hot?.snapshot?.(() => playing ? pack() : null); addEventListener('pagehide', auto); document.addEventListener('visibilitychange', () => document.hidden && auto()); setInterval(() => { if (!document.hidden && !film && performance.now() - lastAuto > 60000) auto() }, 10000); /* 暫停著蓋東西也要存 */
  if (!Q.has('hold')) (function loop(t) { requestAnimationFrame(loop); frame(t); if (!seen && world.W?.frames > 20) { seen = true; saves.opened() } })(last); window.city.ready = true }
let seen = false, begun = false; const begin = d => { if (!begun) { begun = true; boot(d).catch(e => { console.error(e); window.cityFail?.(e) }) } }; hot?.ready ? (hot.ready(begin), setTimeout(begin, 4000)) : begin(hot?.data);
