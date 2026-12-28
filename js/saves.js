// 存檔：先寫本機（localStorage），能用雲端時再同步一份到這位玩家自己的私人空間
// 接著玩：每種裝置的自動存檔各放一格（auto-phone、auto-pc…），不會互相蓋掉；雲端一有變動就會通知，news() 說別台有沒有比較新的進度
const NAV = globalThis.navigator || {}, UA = NAV.userAgent || '';
export const KIND = /iPad|Tablet/.test(UA) || /Macintosh/.test(UA) && NAV.maxTouchPoints > 1 || /Android/.test(UA) && !/Mobile/.test(UA) ? 'pad' : /Mobi|iPhone|Android/.test(UA) ? 'phone' : 'pc';
const K = 'gaikuo.', IDX = K + 'index', CHUNK = 180000, MAX = 8;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, write = (k, v) => { try { localStorage.setItem(k, typeof v == 'string' ? v : JSON.stringify(v)); return true } catch { return false } }, del = k => { try { localStorage.removeItem(k) } catch { } };
let cloud = null; const busy = {}, mem = {}; // mem：本機儲存不能用時的備援，只活在這一頁
let live = null, heard = false, since = Infinity, caught = false, tries = 0, got = 0, tell; const mine = new Set, subs = new Set, slots = {}, first = new Promise(r => tell = r); // live：雲端現在有哪些存檔；heard：雲端親口說過（不是舊的暫存）；since：這次從什麼時候開始玩；mine：這一頁自己寫的
const limit = (p, ms = 10000) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))]);
export const cloudReady = (async () => { try { const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]); const id = db && user && await user.id(); if (id) { cloud = db.collection('data/users/' + id); listen() } } catch { } return !!cloud })();
export const hasCloud = () => !!cloud;
const clean = m => ({ id: String(m.id), name: String(m.name || '未命名').slice(0, 24), day: +m.day || 0, pop: +m.pop || 0, when: +m.when || 0, map: String(m.map || ''), auto: !!m.auto, by: String(m.by || '') });
function listen() {
  const hear = s => { live = {}; for (const d of s.docs) { const m = d.data(); if (m?.parts) live[d.id] = { ...m, id: d.id } } if (!s.metadata?.fromCache) { heard = true; tell(); catchUp() } for (const f of subs) f() };
  if (!cloud.onSnapshot) return void cloud.get().then(hear, () => { }); cloud.onSnapshot(hear, e => { console.warn('雲端斷線', e?.code); if (tries++ < 5) setTimeout(listen, 60000) }) }
let waited = null; const settle = ms => waited ||= Promise.race([cloudReady.then(ok => ok && first), new Promise(r => setTimeout(r, ms))]); // 只等一次，之後雲端一有消息會自己通知
const mark = (id, when) => { const x = read(IDX, []), s = x.find(s => s.id == id && s.when == when); if (s) { s.up = when; write(IDX, x) } }; // up：這一份已經送上雲端
// 補送：上次離開得太快、或當時沒有網路，雲端還沒有的那幾份。舊的共用格（auto）順便搬到這種裝置自己的格子
function catchUp() {
  if (caught) return; caught = true; const x = read(IDX, []);
  for (const a of ['auto', 'autoq']) { const s = x.find(s => s.id == a), k = a + '-' + KIND, d = s && !x.some(s => s.id == k) && read(K + 's.' + a, null); if (!d) continue; del(K + 's.' + a); if (write(K + 's.' + k, JSON.stringify(d))) { s.id = k; s.by = KIND } else write(K + 's.' + a, JSON.stringify(d)) } write(IDX, x);
  for (const s of x) { if (s.up === s.when || live[s.id]?.when >= s.when) continue; const d = read(K + 's.' + s.id, null); if (d) push(clean(s), JSON.stringify(d)) } }
globalThis.addEventListener?.('online', () => { if (heard) { caught = false; catchUp() } });
export const watch = f => { subs.add(f); return () => subs.delete(f) };
// 這台的自動存檔放哪一格。同一種裝置有兩台、另一台剛存過，就換一格
export function autoId(quest) { const a = quest ? 'autoq' : 'auto'; if (!cloud) return a; const k = a + '-' + KIND, c = live?.[k]; return slots[a] ||= c && !mine.has(c.rev) && c.when > since ? k + '2' : k }
// 開始玩：之前的都算看過了。雲端還沒回話時，只算看過手上這一份
export const begin = when => { since = heard ? Date.now() : Math.min(when || Date.now(), Date.now()); for (const k in slots) delete slots[k] };
export const hush = () => { since = Date.now() }; // 問過了，說要留在這份
export function news() { let b = null; if (heard) for (const k in live) { const c = live[k]; if (!mine.has(c.rev) && c.when > since && (!b || c.when > b.when)) b = c } return b && clean(b) }
export const other = id => { const c = live?.[id]; return c && !mine.has(c.rev) ? c.when : 0 }; // 這一格是別台最後存的：什麼時候
export const loaded = () => got;
export function saveLocal(meta, text) { // 同步，離開頁面時也來得及
  const idx = read(IDX, []).filter(s => s.id != meta.id); mem[meta.id] = { meta, text }; let ok = write(K + 's.' + meta.id, text);
  while (!ok && idx.length) { const old = idx.filter(s => !s.auto && s.up === s.when).sort((a, b) => a.when - b.when)[0]; if (!old || !cloud) break; idx.splice(idx.indexOf(old), 1); del(K + 's.' + old.id); ok = write(K + 's.' + meta.id, text) } // 空間不足時，只清掉雲端也有的最舊一份
  if (ok) { idx.push(clean(meta)); write(IDX, idx) } return ok }
async function push(meta, text) {
  if (!cloud) return false; if (busy[meta.id]) { busy[meta.id] = [meta, text]; return true } busy[meta.id] = true;
  try { const doc = cloud.doc(meta.id), prev = live ? live[meta.id] : (await limit(doc.get())).data?.() || null, rev = meta.when.toString(36), parts = Math.ceil(text.length / CHUNK), col = doc.collection('parts'), m = { ...clean(meta), rev, parts }; mine.add(rev);
    await Promise.all(Array.from({ length: parts }, (_, k) => limit(col.doc(rev + '-' + k).set({ t: text.slice(k * CHUNK, (k + 1) * CHUNK) }), 20000)));
    await limit(doc.set(m)); if (live) live[meta.id] = m; mark(meta.id, meta.when); if (prev && prev.rev && prev.rev != rev) for (let k = 0; k < prev.parts; k++) col.doc(prev.rev + '-' + k).delete().catch(() => { }); return true
  } catch (e) { console.warn('雲端存檔失敗', e?.code || e?.message); return false } finally { const next = busy[meta.id]; delete busy[meta.id]; if (Array.isArray(next)) push(...next) } }
export async function save(meta, text) { const local = saveLocal(meta, text), up = cloud ? await push(meta, text) : false; return { ok: local || up, local, cloud: up } }
export async function list(wait = 4000) { // wait：最多等雲端多久；0 是只看現在知道的
  if (wait) await settle(wait);
  const by = {}; for (const s of read(IDX, [])) by[s.id] = { ...clean(s), where: 'local' }; for (const id in mem) by[id] ||= { ...clean(mem[id].meta), where: 'page' };
  for (const k in live) { const c = clean(live[k]), o = by[k]; if (!o || c.when > o.when) by[k] = { ...c, where: 'cloud' }; else if (c.when == o.when) o.where = 'both' }
  const all = Object.values(by).sort((a, b) => b.when - a.when || !!b.by - !!a.by); return all.filter((s, i) => !s.auto || !all.slice(0, i).some(o => o.auto && o.when == s.when)) } // 搬過格子的同一份只列一次
export async function load(id) {
  const local = read(K + 's.' + id, null) || (mem[id] && JSON.parse(mem[id].text)), lw = read(IDX, []).find(s => s.id == id)?.when || mem[id]?.meta.when || 0;
  for (let n = 0; cloud && n < 2; n++) try { // 讀到一半那台剛好又存了一次：再試一次新的
    const m = live ? live[id] : (await limit(cloud.doc(id).get())).data(); if (!m?.parts || local && m.when <= lw) break; const t = await Promise.all(Array.from({ length: m.parts }, (_, k) => limit(cloud.doc(id).collection('parts').doc(m.rev + '-' + k).get(), 20000))); if (t.every(p => p.exists)) { got = m.when; return JSON.parse(t.map(p => p.data().t).join('')) } await new Promise(r => setTimeout(r, 900)) } catch { }
  got = lw; return local }
// 上次玩的那一份：只看本機，馬上就有。試開前先做記號，開成功才擦掉；萬一那份會讓網頁當掉，下次就先不拿來當背景
export function recent() { if (read(K + 'try', 0)) { del(K + 'try'); return null } const m = read(IDX, []).sort((a, b) => b.when - a.when)[0], d = m && m.pop >= 200 && read(K + 's.' + m.id, null); if (!d || !write(K + 'try', '1')) return null; return { key: m.when, data: d } }
export const opened = () => del(K + 'try');
export async function remove(id) { write(IDX, read(IDX, []).filter(s => s.id != id)); del(K + 's.' + id); delete mem[id]; if (cloud) try { const d = cloud.doc(id), m = live ? live[id] : (await limit(d.get())).data?.(); await limit(d.delete()); if (live) delete live[id]; if (m) for (let k = 0; k < m.parts; k++) d.collection('parts').doc(m.rev + '-' + k).delete().catch(() => { }) } catch { return false } return true }
// 挑戰的獎牌：雲端多放一份（沒有 parts，存檔清單會略過它），和手上的合起來取好的那一面。[第幾面, 幾天]
export async function medals(mine) {
  if (!cloud) return mine; try { const d = cloud.doc('quest'), old = (await limit(d.get())).data?.()?.m || {}, m = { ...old }; for (const k in mine) { const a = mine[k], b = m[k]; if (!b || a[0] < b[0] || a[0] == b[0] && a[1] < b[1]) m[k] = a } if (JSON.stringify(m) != JSON.stringify(old)) await limit(d.set({ m })); return m } catch { return mine } }
export const full = async () => (await list()).filter(s => !s.auto).length >= MAX;
