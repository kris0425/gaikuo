// 存檔：先寫本機（localStorage），能用雲端時再同步一份到這位玩家自己的私人空間
const K = 'gaikuo.', IDX = K + 'index', CHUNK = 180000, MAX = 8;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, write = (k, v) => { try { localStorage.setItem(k, typeof v == 'string' ? v : JSON.stringify(v)); return true } catch { return false } }, del = k => { try { localStorage.removeItem(k) } catch { } };
let cloud = null; const busy = {}, mem = {}; // mem：本機儲存不能用時的備援，只活在這一頁
const limit = (p, ms = 10000) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))]);
export const cloudReady = (async () => { try { const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]); const id = db && user && await user.id(); if (id) cloud = db.collection('data/users/' + id) } catch { } return !!cloud })();
export const hasCloud = () => !!cloud;
const clean = m => ({ id: String(m.id), name: String(m.name || '未命名').slice(0, 24), day: +m.day || 0, pop: +m.pop || 0, when: +m.when || 0, map: String(m.map || ''), auto: !!m.auto });
export function saveLocal(meta, text) { // 同步，離開頁面時也來得及
  const idx = read(IDX, []).filter(s => s.id != meta.id); mem[meta.id] = { meta, text }; let ok = write(K + 's.' + meta.id, text);
  while (!ok && idx.length) { const old = idx.filter(s => !s.auto).sort((a, b) => a.when - b.when)[0]; if (!old || !cloud) break; idx.splice(idx.indexOf(old), 1); del(K + 's.' + old.id); ok = write(K + 's.' + meta.id, text) } // 空間不足時，只清掉雲端也有的最舊一份
  if (ok) { idx.push(clean(meta)); write(IDX, idx) } return ok }
async function push(meta, text) {
  if (!cloud) return false; if (busy[meta.id]) { busy[meta.id] = [meta, text]; return true } busy[meta.id] = true;
  try { const doc = cloud.doc(meta.id), prev = (await limit(doc.get())).data?.() || null, rev = meta.when.toString(36), parts = Math.ceil(text.length / CHUNK), col = doc.collection('parts');
    for (let k = 0; k < parts; k++) await limit(col.doc(rev + '-' + k).set({ t: text.slice(k * CHUNK, (k + 1) * CHUNK) }), 20000);
    await limit(doc.set({ ...clean(meta), rev, parts })); if (prev && prev.rev && prev.rev != rev) for (let k = 0; k < prev.parts; k++) col.doc(prev.rev + '-' + k).delete().catch(() => { }); return true
  } catch (e) { console.warn('雲端存檔失敗', e?.code || e?.message); return false } finally { const next = busy[meta.id]; delete busy[meta.id]; if (Array.isArray(next)) push(...next) } }
export async function save(meta, text) { const local = saveLocal(meta, text), up = cloud ? await push(meta, text) : false; return { ok: local || up, local, cloud: up } }
export async function list() {
  const by = {}; for (const s of read(IDX, [])) by[s.id] = { ...clean(s), where: 'local' }; for (const id in mem) by[id] ||= { ...clean(mem[id].meta), where: 'page' };
  if (cloud) try { for (const d of (await limit(cloud.get())).docs) { const m = d.data(); if (!m || !m.parts) continue; const c = clean({ ...m, id: d.id }), o = by[c.id]; if (!o || c.when > o.when) by[c.id] = { ...c, where: 'cloud' }; else if (c.when == o.when) o.where = 'both' } } catch { }
  return Object.values(by).sort((a, b) => b.when - a.when) }
export async function load(id) {
  const local = read(K + 's.' + id, null) || (mem[id] && JSON.parse(mem[id].text)), lw = read(IDX, []).find(s => s.id == id)?.when || mem[id]?.meta.when || 0;
  if (cloud) try { const d = await limit(cloud.doc(id).get()), m = d.data(); if (d.exists && m.parts && (!local || m.when > lw)) { const t = await Promise.all(Array.from({ length: m.parts }, (_, k) => limit(cloud.doc(id).collection('parts').doc(m.rev + '-' + k).get(), 20000))); if (t.every(p => p.exists)) return JSON.parse(t.map(p => p.data().t).join('')) } } catch { }
  return local }
// 上次玩的那一份：只看本機，馬上就有。試開前先做記號，開成功才擦掉；萬一那份會讓網頁當掉，下次就先不拿來當背景
export function recent() { if (read(K + 'try', 0)) { del(K + 'try'); return null } const m = read(IDX, []).sort((a, b) => b.when - a.when)[0], d = m && m.pop >= 200 && read(K + 's.' + m.id, null); if (!d || !write(K + 'try', '1')) return null; return { key: m.id + '@' + m.when, data: d } }
export const opened = () => del(K + 'try');
export async function remove(id) { write(IDX, read(IDX, []).filter(s => s.id != id)); del(K + 's.' + id); delete mem[id]; if (cloud) try { const d = cloud.doc(id), m = (await limit(d.get())).data?.(); await limit(d.delete()); if (m) for (let k = 0; k < m.parts; k++) d.collection('parts').doc(m.rev + '-' + k).delete().catch(() => { }) } catch { return false } return true }
// 挑戰的獎牌：雲端多放一份（沒有 parts，存檔清單會略過它），和手上的合起來取好的那一面。[第幾面, 幾天]
export async function medals(mine) {
  if (!cloud) return mine; try { const d = cloud.doc('quest'), old = (await limit(d.get())).data?.()?.m || {}, m = { ...old }; for (const k in mine) { const a = mine[k], b = m[k]; if (!b || a[0] < b[0] || a[0] == b[0] && a[1] < b[1]) m[k] = a } if (JSON.stringify(m) != JSON.stringify(old)) await limit(d.set({ m })); return m } catch { return mine } }
export const full = async () => (await list()).filter(s => !s.auto).length >= MAX;
