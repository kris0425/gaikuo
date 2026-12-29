// node test/pics.mjs：每一座大建設、每一個任務都要有封面圖，畫面上才不會出現死圖
import { existsSync, readFileSync, statSync, readdirSync } from 'node:fs';
import { MEGA, GRAND, CENT } from '../js/sim-mega.js';
const root = new URL('../', import.meta.url).pathname, bad = [];
const size = f => { const b = readFileSync(f); for (let i = 2; i < b.length;) { if (b[i] != 0xff) return null; const m = b[i + 1], n = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + n } return null };
const want = [...MEGA, ...GRAND, ...CENT].map(m => ['mega-' + m.key, m.name]);
for (const [k, name] of want) { const f = `${root}img/${k}.jpg`; if (!existsSync(f)) { bad.push(`少一張封面：${name}（img/${k}.jpg）`); continue } const s = size(f); if (!s || s[0] != 1040 || s[1] != 456) bad.push(`${k} 大小不對：${s}`); if (statSync(f).size > 260e3) bad.push(`${k} 太大`) }
/* 程式裡直接寫到的圖也要在 */
for (const f of readdirSync(root + 'js')) for (const m of readFileSync(root + 'js/' + f, 'utf8').matchAll(/img\/[\w-]+\.(?:jpg|png|webp|svg)/g)) if (!existsSync(root + m[0])) bad.push(`${f} 用到不存在的 ${m[0]}`);
console.log(`封面 ${want.length} 張`, bad.length ? bad.join('\n') : '都在'); process.exit(bad.length ? 1 : 0);
