// 背景幫手：在另一條執行緒做房子的模型，做好把數字交回去。由 models.js 的 ask() 叫出來，這裡不碰畫面。
// 模型程式只用到 three.js 的幾個「裝資料的盒子」，所以給它幾個空盒子就能跑，不用載入 three.js。
import { roofOf } from './world-roofs.js';
import { forge, loadVehicles } from './models.js';
class Attr { constructor(a, n, norm) { this.array = a; this.itemSize = n; this.normalized = !!norm; this.count = a.length / n } getX(i) { return this.array[i * this.itemSize] } }
class Geom { constructor() { this.attributes = {}; this.index = null } setAttribute(k, v) { this.attributes[k] = v; return this } setIndex(v) { this.index = v; return this } }
class V3 { constructor(x, y, z) { this.x = x; this.y = y; this.z = z } }
const T = { BufferAttribute: Attr, BufferGeometry: Geom, Vector3: V3, Box3: class { constructor(a, b) { this.min = a; this.max = b } }, Sphere: class { constructor(c, r) { this.center = c; this.radius = r } } };
await loadVehicles();
onmessage = e => {
  const { q, list } = e.data, out = [], send = [];
  for (const [key, spec] of list) { try { const m = forge(T, q, spec); m.roof = roofOf(m); for (const g of [m.geo, m.lod]) for (const a of [...Object.values(g.attributes), g.index]) send.push(a.array.buffer); out.push([key, m]) } catch (x) { out.push([key, null]) } }
  postMessage(out, send) };
postMessage('ready');
