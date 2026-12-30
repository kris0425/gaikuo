// 世界模組共用：雜湊、可重複貼的雜訊圖、材質注入、簡單幾何產生器。
import * as THREE from 'three';
import { TURF } from './season.js';
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) };
import { hash } from './data.js'; export { hash };
export const lin = c => { const k = new THREE.Color(c); return [k.r, k.g, k.b] }, glc = c => `vec3(${lin(c).map(v => v.toFixed(4)).join(',')})`;
// 四個頻道各一張可重複的碎形雜訊
export function noiseTex(size = 256) {
  const d = new Uint8Array(size * size * 4), val = (per, k, x, z) => { const a = Math.floor(x), b = Math.floor(z), u = x - a, v = z - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), m = q => ((q % per) + per) % per; return lerp(lerp(hash(m(a), m(b), k), hash(m(a + 1), m(b), k), s), lerp(hash(m(a), m(b + 1), k), hash(m(a + 1), m(b + 1), k), s), t) };
  for (let c = 0; c < 4; c++) { const f0 = [4, 8, 16, 32][c]; let lo = 9, hi = -9; const t = new Float32Array(size * size); for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) { let s = 0, a = 1, f = f0; for (let o = 0; o < 4 && f < size; o++) { s += val(f, c * 9 + o, x / size * f, z / size * f) * a; a *= .52; f *= 2 } t[z * size + x] = s; if (s < lo) lo = s; if (s > hi) hi = s } for (let i = 0; i < t.length; i++) d[i * 4 + c] = (t[i] - lo) / (hi - lo) * 255 }
  const T = new THREE.DataTexture(d, size, size, THREE.RGBAFormat); T.wrapS = T.wrapT = THREE.RepeatWrapping; T.minFilter = THREE.LinearMipmapLinearFilter; T.magFilter = THREE.LinearFilter; T.generateMipmaps = true; T.anisotropy = 4; T.needsUpdate = true; return T }
export function waveTex(noise) { // 由雜訊求斜率，當水面法線
  const s = noise.image.width, n = noise.image.data, d = new Uint8Array(s * s * 4), h = (x, z) => { const i = (((z + s) % s) * s + (x + s) % s) * 4; return n[i + 1] * .7 + n[i + 2] * .5 };
  for (let z = 0; z < s; z++) for (let x = 0; x < s; x++) { const i = (z * s + x) * 4; d[i] = clamp(128 + (h(x + 1, z) - h(x - 1, z)) * 2.4, 0, 255); d[i + 1] = clamp(128 + (h(x, z + 1) - h(x, z - 1)) * 2.4, 0, 255); d[i + 2] = h(x, z) / 1.2; d[i + 3] = 255 }
  const T = new THREE.DataTexture(d, s, s, THREE.RGBAFormat); T.wrapS = T.wrapT = THREE.RepeatWrapping; T.minFilter = THREE.LinearMipmapLinearFilter; T.magFilter = THREE.LinearFilter; T.generateMipmaps = true; T.anisotropy = 4; T.needsUpdate = true; return T }
// 地圖共用的 GLSL：夜光、接觸陰影、圖層色
export const GLSL = `
uniform float uSnow,uTime,uNight,uLayer,uPlots,uBound,uReach,uTiles; uniform vec4 uWx,uWind,uCar; uniform float uMon; uniform vec3 uSunDir,uSunCol,uSky; uniform sampler2D uNoise,uCtlA,uCtlB,uLM,uLayerTex,uReachTex,uTileTex;
${TURF}const float MAP=2048.; vec2 mapUv(vec3 p){ return p.xz/MAP+.5; }
float snowK(vec2 p,float up){ float n=texture2D(uNoise,p/43.).g*.55+texture2D(uNoise,p/7.3).a*.45, s=uSnow*(1.-uLayer); return smoothstep(1.05-s*1.3,1.30-s*1.3,n+.12)*smoothstep(.30,.72,up); } // 積雪：先一塊一塊，再連成一片
vec3 snowC(vec2 p){ return vec3(.78,.83,.90)*(.93+.12*texture2D(uNoise,p/5.).a); }
#ifdef LUX
vec3 lampOn(vec3 c){ float l=dot(c,vec3(.3,.59,.11)); return mix(vec3(l),c,.62); } // 路燈下的草皮不要像螢光
#else
#define lampOn(c) (c)
#endif
vec4 lightMap(vec2 u){ vec2 e=smoothstep(vec2(-.002),vec2(.0),u)*smoothstep(vec2(1.002),vec2(1.),u); vec4 t=texture2D(uLM,u); float k=e.x*e.y;
#ifdef LUX
 t.rgb*=1.12*pow(min(max(t.r,max(t.g,t.b))/.75,1.),.8); // 燈下亮、兩盞燈之間暗，光圈才有層次
#endif
 return vec4(t.rgb*k*(1.-.42*uCar.x),mix(1.,t.a,k)); } // 附身開車時貼著地面看，路燈下的地面收暗一點，才不會整片白
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
`;
// 在內建材質裡插入程式：vWp＝世界座標
export function patch(mat, W, { pars = '', vert = '', vpars = '', diffuse = '', emissive = '', normal = '', key, uniforms }) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, W.u, uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;\n${vpars}`).replace('#include <project_vertex>', `${vert}\n#include <project_vertex>\n{ vec4 wq=vec4(transformed,1.);\n#ifdef USE_BATCHING\nwq=batchingMatrix*wq;\n#endif\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvWp=(modelMatrix*wq).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;\n${GLSL}\n${pars}`).replace('#include <color_fragment>', `#include <color_fragment>\n${diffuse}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${emissive}`) };
  mat.customProgramCacheKey = () => key; return mat }
// 累加三角形的小工具（位置、法線、顏色、額外 vec4）
export class Geo {
  constructor(extra = 0) { this.p = []; this.n = []; this.c = []; this.i = []; this.e = extra ? [] : null; this.es = extra; this.col = [1, 1, 1]; this.ex = new Array(extra).fill(0); this.X = null }
  color(c) { this.col = Array.isArray(c) ? c : lin(c); return this }
  v(x, y, z, nx, ny, nz) { if (this.X) { const m = this.X, a = x * m.c + z * m.s + m.x, b = -x * m.s + z * m.c + m.z, h = m.h ? m.h(a, b) : 0; const na = nx * m.c + nz * m.s, nb = -nx * m.s + nz * m.c; x = a; z = b; y += (m.y || 0) + h; nx = na; nz = nb } const c = this.col; this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2]); if (this.e) for (let i = 0; i < this.ex.length; i++) this.e.push(this.ex[i]); return this.p.length / 3 - 1 }
  at(x, z, rot = 0, y = 0, h = null) { this.X = { x, z, y, h, c: Math.cos(rot), s: Math.sin(rot) }; return this }
  tri(a, b, c) { this.i.push(a, b, c) }
  quad(a, b, c, d, n) { const [x, y, z] = n, i = this.v(a[0], a[1], a[2], x, y, z), j = this.v(b[0], b[1], b[2], x, y, z), k = this.v(c[0], c[1], c[2], x, y, z), l = this.v(d[0], d[1], d[2], x, y, z); this.i.push(i, j, k, i, k, l) }
  box(x, y, z, w, h, d, o = {}) { const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, t = y + h; // y 為底
    this.quad([a, t, f], [b, t, f], [b, t, e], [a, t, e], [0, 1, 0]); if (o.bottom) this.quad([a, y, e], [b, y, e], [b, y, f], [a, y, f], [0, -1, 0]);
    this.quad([a, y, f], [b, y, f], [b, t, f], [a, t, f], [0, 0, 1]); this.quad([b, y, e], [a, y, e], [a, t, e], [b, t, e], [0, 0, -1]); this.quad([b, y, f], [b, y, e], [b, t, e], [b, t, f], [1, 0, 0]); this.quad([a, y, e], [a, y, f], [a, t, f], [a, t, e], [-1, 0, 0]); return this }
  cyl(x, y, z, r0, r1, h, k = 8, cap = true) { const s = []; for (let q = 0; q <= k; q++) { const a = q / k * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), ny = (r0 - r1) / h; s.push([this.v(x + c * r0, y, z + n * r0, c, ny, n), this.v(x + c * r1, y + h, z + n * r1, c, ny, n)]) } for (let q = 0; q < k; q++) { const [a, b] = s[q], [c, d] = s[q + 1]; this.i.push(a, b, d, a, d, c) } if (cap && r1 > .01) { const m = this.v(x, y + h, z, 0, 1, 0), e = []; for (let q = 0; q <= k; q++) { const a = q / k * Math.PI * 2; e.push(this.v(x + Math.cos(a) * r1, y + h, z + Math.sin(a) * r1, 0, 1, 0)) } for (let q = 0; q < k; q++) this.i.push(m, e[q + 1], e[q]) } return this }
  ball(x, y, z, rx, ry, rz, d = 1, wob = 0, sd = 0) { const g = new THREE.IcosahedronGeometry(1, d), p = g.attributes.position, m = new Map; for (let q = 0; q < p.count; q += 3) { const f = []; for (let w = 0; w < 3; w++) { const a = p.getX(q + w), b = p.getY(q + w), c = p.getZ(q + w), k = Math.round(a * 99) + ',' + Math.round(b * 99) + ',' + Math.round(c * 99); if (!m.has(k)) { const o = 1 + (hash(Math.round(a * 50), Math.round(b * 50 + c * 350), sd) - .5) * wob; m.set(k, this.v(x + a * rx * o, y + b * ry * o, z + c * rz * o, a, b, c)) } f.push(m.get(k)) } this.i.push(...f) } g.dispose(); return this }
  build() { const g = new THREE.BufferGeometry, n = this.p.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); if (this.e) g.setAttribute('aX', new THREE.Float32BufferAttribute(this.e, this.es)); g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); return g } }
// 紅綠燈：一輪幾秒、綠燈到第幾秒、黃燈到第幾秒（車、行人、燈光、地上的燈影都用這一份）
export const SIG = { T: 24, G: 10, Y: 12 }, SIGL = w => `float t=mod(uTime+floor(${w})*${SIG.T / 2}.+fract(${w})*${SIG.T}.,${SIG.T}.); st=t<${SIG.G}.?1.:t<${SIG.Y}.?0.:-1.;`;
export const canvas2d = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })] };
