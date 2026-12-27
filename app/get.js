// 在背景下載整個遊戲（Worker），不卡畫面。清單 files.json：{ver, files: {路徑: [內容指紋, 大小]}}
// 檔案放在快取 gaikuo 的 __f/指紋；全部到齊才寫清單：第一次寫 __now，之後寫 __next（等下次打開才換上，見 sw.js）
const BOX = 'gaikuo', say = o => postMessage(o);
const hash = async b => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b), 0, 8), v => v.toString(16).padStart(2, '0')).join('');
const note = async (c, k) => { const r = await c.match('./__' + k); return r ? r.json() : null }, put = (c, k, v) => c.put('./__' + k, new Response(JSON.stringify(v), { headers: { 'content-type': 'application/json' } }));
async function grab(path, h) { // 先拿瀏覽器手上的，內容不對再跟伺服器要新的；伺服器一時忙線就隔一下再試
  let why; for (const [u, m, t] of [[path, 'default', 0], [path + '?v=' + h, 'reload', 300], [path + '?v=' + h, 'reload', 1500], [path + '?v=' + h, 'reload', 4000]]) { if (t) await new Promise(r => setTimeout(r, t)); try { const r = await fetch('./' + u, { cache: m }); if (!r.ok) { why = r.status; continue } const b = await r.arrayBuffer(); if (await hash(b) == h) return [b, r.headers.get('content-type') || 'application/octet-stream']; why = '內容不同' } catch (e) { why = e.message; if (!navigator.onLine) break } } throw Error(why + ' ' + path) }
async function pull() {
  const c = await caches.open(BOX), now = await note(c, 'now'), next = await note(c, 'next'), cur = next || now; let m;
  try { const r = await fetch('./files.json', { cache: 'no-store' }); if (!r.ok) throw 0; m = await r.json() } catch { return say({ k: now ? 'done' : 'fail', fresh: !!next, end: 1 }) }
  const have = new Set((await c.keys()).map(r => r.url.split('/__f/')[1]).filter(Boolean)), want = new Map(Object.entries(m.files).map(([p, [h, n]]) => [h, [p, n]])), need = [...want].filter(([h]) => !have.has(h));
  if (cur?.ver == m.ver && !need.length) return say({ k: 'done', fresh: !!next, end: 1 });
  const all = need.reduce((a, [, [, n]]) => a + n, 0); let got = 0, bad = null; say({ k: now ? 'more' : 'load', got, all });
  const go = async () => { for (let q; !bad && (q = need.shift());) try { const [h, [p, n]] = q, [b, type] = await grab(p, h); await c.put('./__f/' + h, new Response(b, { headers: { 'content-type': type, 'content-length': String(b.byteLength) } })); got += n; say({ got }) } catch (e) { bad = e } };
  await Promise.all([go(), go(), go(), go()]); if (bad) { console.debug('離線下載', bad.message); return say({ k: now ? 'done' : 'fail', fresh: !!next, end: 1 }) }
  const files = Object.fromEntries(Object.entries(m.files).map(([p, [h]]) => [p, h])); await put(c, now ? 'next' : 'now', { ver: m.ver, files });
  const keep = new Set([...Object.values(files), ...Object.values(now?.files || {})]); for (const r of await c.keys()) { const h = r.url.split('/__f/')[1]; if (h && !keep.has(h)) await c.delete(r) } // 舊版用過、現在沒人要的才丟
  say({ k: 'done', fresh: !!now, end: 1, news: now ? 2 : 1 }) }
pull().catch(e => { console.debug('離線', e.message); say({ k: 'fail', end: 1 }) });
