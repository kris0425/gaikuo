// 離線用：開遊戲時先看手機裡有沒有整套檔案，有就從手機拿，沒有才上網。
// 清單 __now 是正在用的一版，__next 是下載好、等下次打開才換上的一版；每個檔案用內容的指紋存放。
const BOX = 'gaikuo', BASE = self.registration.scope; let now = null;
const read = async k => { const r = await (await caches.open(BOX)).match(BASE + '__' + k); return r ? r.json() : null };
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request, u = r.url.split(/[?#]/)[0]; if (r.method != 'GET' || !u.startsWith(BASE) || r.headers.has('range')) return;
  let p; try { p = decodeURIComponent(u.slice(BASE.length)) || 'index.html' } catch { return } if (p.startsWith('__') || p == 'sw.js' || p == 'files.json' || r.cache == 'reload') return;
  e.respondWith(serve(r, p, r.mode == 'navigate')) });
async function serve(r, p, open) {
  try {
    if (open) { const c = await caches.open(BOX), n = await c.match(BASE + '__next'); if (n) { await c.put(BASE + '__now', n); await c.delete(BASE + '__next') } now = null } // 打開遊戲的那一刻才換版本，玩到一半不會混到兩版
    now ||= await read('now'); const h = now?.files[p]; if (h) { const hit = await (await caches.open(BOX)).match(BASE + '__f/' + h); if (hit) return hit }
  } catch (e) { console.debug('離線', e) }
  return fetch(r) }
