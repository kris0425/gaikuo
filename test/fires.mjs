// 模擬自己會不會起火、派車、滅火或燒毀（範例城市，兩年）
import fs from 'fs'; import { Sim } from '../js/sim.js'; const s = Sim.load(JSON.parse(fs.readFileSync(new URL('../demo.json', import.meta.url))).sim), c = {}; let firePath = 0;
for (const e of ['fire', 'dispatch', 'remove', 'notice', 'month', 'milestone']) s.on(e, d => { c[e] = (c[e] || 0) + 1; if (e == 'dispatch') { c['dispatch:' + d.kind] = (c['dispatch:' + d.kind] || 0) + 1; if (!d.path || d.path.length < 2) firePath++ } });
for (let i = 0; i < 720; i++) s.step(); console.log(c, '空路徑', firePath, 'pop', s.stats.pop, 'money', s.stats.money | 0, 'happy', s.stats.happy.toFixed(2)); console.log([...s.buildings.values()].filter(b => b.flags & 128).length, '廢棄');
