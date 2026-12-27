// 重做離線清單 files.json：改了任何檔案之後執行 node tools/files.mjs，手機才知道有新版要下載
import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import { fileURLToPath } from 'url';
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
export function listFiles(dir) { // 說明、授權、開啟畫面不必存進手機；sw.js 由瀏覽器自己管
  const all = []; (function walk(d) { for (const f of fs.readdirSync(dir + d)) { if (f == '.git' || f == 'tools') continue; const p = d + f; if (fs.statSync(dir + p).isDirectory()) walk(p + '/'); else all.push(p) } })('');
  return all.filter(p => !/^(sw\.js|files\.json|README\.md|\.nojekyll)$|\.txt$|^icon\/splash/.test(p)).sort() }
export function writeList(dir) { const files = {}; for (const p of listFiles(dir)) { const b = fs.readFileSync(dir + p); files[p] = [sha(b).slice(0, 16), b.length] } const ver = sha(JSON.stringify(files)).slice(0, 10); fs.writeFileSync(dir + 'files.json', JSON.stringify({ ver, files })); return { ver, n: Object.keys(files).length, size: Object.values(files).reduce((a, f) => a + f[1], 0) } }
if (process.argv[1] && path.resolve(process.argv[1]) == fileURLToPath(import.meta.url)) { const r = writeList(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..') + '/'); console.log(`清單已更新：${r.n} 個檔、${Math.round(r.size / 1048576)} MB，版本 ${r.ver}`) }
