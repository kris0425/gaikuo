// 範例城市加上河邊的農田、漁港和四座渡輪碼頭（在 test/demo.mjs 做好的城市上面加；重做範例城市之後要再跑一次）。node tools/demo-farm.mjs
import fs from 'fs'; import { Sim } from '../js/sim.js'; const F = new URL('../demo.json', import.meta.url), d = JSON.parse(fs.readFileSync(F)), s = Sim.load(d.sim), m0 = s.stats.money; s.stats.money = 1e7; const L = []; s.on('notice', () => { });
const put = (k, x, z, r = 7, over = false) => { const C = [], tryAt = ov => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) for (let q = 0; q < 4; q++) { const p = s.previewPlace(k, x + a, z + b, q, ov); if (p.ok) C.push([Math.hypot(a, b), x + a, z + b, q, ov]) } }; tryAt(false); if (!C.length && over) tryAt(true); C.sort((a, b) => a[0] - b[0]); if (!C.length) { console.log('✗', k, s.previewPlace(k, x, z, 0).reason); return null } const [, X, Z, q, ov] = C[0], p = s.place(k, X, Z, q, ov); console.log(p.ok ? '✓' : '✗', k, X, Z, q, ov, p.reason || ''); return p };
const road = (...a) => { const p = s.buildRoad(1, ...a); console.log('road', p.ok, p.reason || '', a.join()) }, farm = (id, ...a) => { const p = s.plantFarm(id, ...a); console.log('farm', id, p.ok, p.n, p.care, p.reason || '') };
if (s.nFarm) { console.log('範例城市已經有農田了'); process.exit() }
road(51, 36, 51, 19); road(51, 24, 70, 24);
put('fport', 48, 27, 2); put('ferry', 48, 33, 5);
put('fhouse', 53, 22, 2); put('fhouse', 61, 22, 2); put('fhouse', 58, 25, 1); put('fhouse', 65, 25, 1);
farm(1, 52, 18, 60, 23); farm(1, 61, 18, 69, 23); farm(1, 52, 25, 57, 28); farm(2, 60, 25, 63, 28); farm(1, 64, 25, 69, 28); farm(3, 57, 29, 64, 31); farm(2, 52, 30, 54, 31);
put('ferry', 48, 62, 6); put('ferry', 40, 61, 5, true); put('ferry', 49, 88, 6); put('fmarket', 52, 32, 3);
for (let i = 0; i < 90; i++) s.step(); s.stats.money = m0; console.log(s.fRep, s.stats.pop, s.stats.net, s.ferryNet().routes.map(r => r.name + ' ' + r.stops.map(q => q.name).join('-')), s.day); fs.writeFileSync(F, JSON.stringify({ v: 1, name: d.name, sim: s.serialize() })); console.log(fs.statSync(F).size);
