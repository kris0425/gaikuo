// 四季：現在幾月 → 春夏秋冬各佔幾成。草地、農田、樹、山、水、天光都看這一份，只影響畫面。月份 0 是一月一日、6.5 是七月中。
const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x) };
export const seaOf = m => { const a = ss(1.7, 2.3, m), b = ss(4, 4.7, m), c = ss(8.6, 9.4, m), d = ss(10.9, 11.5, m); return [a - b, b - c, c - d, 1 - a + d] };
// 天光：日光（乘）、天空的光（乘）、天頂與地平線往哪個顏色靠、靠多少、太陽高度、白天長短（大於 1 天比較早黑）、暗部與亮部染色
const M = [
  { sun: [1.02, .99, .98], sky: [1.04, 1.02, 1.03], top: '#86bdf0', hor: '#f3ecec', k: .42, el: 1, day: 1, dark: [.006, .001, .008], lite: [.014, .004, .006] }, // 春：柔、帶一點粉
  { sun: [1.10, 1.07, .98], sky: [.99, 1.02, 1.05], top: '#1f7ff0', hor: '#cdeafe', k: .48, el: 1.13, day: .955, dark: [-.006, .002, .006], lite: [.008, .010, -.010] }, // 夏：亮、天很藍
  { sun: [1.08, .98, .84], sky: [1.02, .99, .97], top: '#3c78c8', hor: '#f6e6cc', k: .40, el: .82, day: 1.03, dark: [.006, 0, -.002], lite: [.022, .006, -.020] }, // 秋：金黃、影子變長
  { sun: [.94, .97, 1.05], sky: [1.03, 1.08, 1.17], top: '#8ea9c8', hor: '#dfe7ee', k: .55, el: .76, day: 1.085, dark: [-.008, .001, .020], lite: [-.016, -.002, .026] }]; // 冬：冷、太陽低
const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }) }; for (const q of M) { q.top = rgb(q.top); q.hor = rgb(q.hor) }
export function moodOf(w) { const o = {}; for (const k in M[0]) o[k] = Array.isArray(M[0][k]) ? [0, 1, 2].map(j => M.reduce((s, q, i) => s + q[k][j] * w[i], 0)) : M.reduce((s, q, i) => s + q[k] * w[i], 0); return o }
// 草木的顏色：春天嫩、夏天濃、秋天黃、冬天乾。k 變多少，n 是 0～1 的亂數（一塊一塊、一棵一棵不一樣）。只動綠色，花和紅葉不受影響
export const TURF = /* glsl */`
uniform vec4 uSea;
vec3 turf(vec3 c,float k,float n){ float l=dot(c,vec3(.3,.6,.1)), g=smoothstep(.02,.28,(c.g-max(c.r*.84,c.b))/max(c.g,.002)); vec3 t=c*vec3(1.02,1.05,.88)*uSea.x+c*vec3(.60,.75,.66)*uSea.y+mix(c*vec3(.94,.90,.94),l*vec3(1.56,1.06,.40),.08+.74*n)*uSea.z+mix(c,l*vec3(1.38,1.14,.68),.34+.56*n)*uSea.w; return mix(c,t,g*k); }
`;
