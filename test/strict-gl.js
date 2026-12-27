// 把測試用的顯示晶片變嚴格：負數的次方、負數開根號、零向量取方向……在 iPhone 上都是無效值（NaN），這裡照樣給無效值，才抓得到
module.exports = `(() => { const F = \`
const highp float zNaN_=0.; highp float nan_(){ return uintBitsToFloat(0x7fc00000u); }
float sPow(float x,float y){ return x<0.||(x==0.&&y<=0.)?nan_():pow(x,y); } vec2 sPow(vec2 x,vec2 y){ return vec2(sPow(x.x,y.x),sPow(x.y,y.y)); } vec3 sPow(vec3 x,vec3 y){ return vec3(sPow(x.xy,y.xy),sPow(x.z,y.z)); } vec4 sPow(vec4 x,vec4 y){ return vec4(sPow(x.xyz,y.xyz),sPow(x.w,y.w)); }
float sSqrt(float x){ return x<0.?nan_():sqrt(x); } vec2 sSqrt(vec2 x){ return vec2(sSqrt(x.x),sSqrt(x.y)); } vec3 sSqrt(vec3 x){ return vec3(sSqrt(x.xy),sSqrt(x.z)); } vec4 sSqrt(vec4 x){ return vec4(sSqrt(x.xyz),sSqrt(x.w)); }
float sIsq(float x){ return x<=0.?nan_():inversesqrt(x); } float sLog(float x){ return x<=0.?nan_():log(x); } float sLog2(float x){ return x<=0.?nan_():log2(x); }
vec2 sNorm(vec2 v){ return dot(v,v)<=0.?vec2(nan_()):normalize(v); } vec3 sNorm(vec3 v){ return dot(v,v)<=0.?vec3(nan_()):normalize(v); } vec4 sNorm(vec4 v){ return dot(v,v)<=0.?vec4(nan_()):normalize(v); }
float sAcos(float x){ return abs(x)>1.?nan_():acos(x); } float sAsin(float x){ return abs(x)>1.?nan_():asin(x); } float sAtan2(float y,float x){ return x==0.&&y==0.?nan_():atan(y,x); }
#define pow sPow
#define sqrt sSqrt
#define inversesqrt sIsq
#define log sLog
#define log2 sLog2
#define normalize sNorm
#define acos sAcos
#define asin sAsin
\`; for (const C of [WebGL2RenderingContext]) { const o = C.prototype.shaderSource; C.prototype.shaderSource = function (s, t) { if (/#version 300 es/.test(t) && !window.__loose) { const m = /precision\\s+highp\\s+float;\\n?/.exec(t); if (m) { const i = m.index + m[0].length; t = t.slice(0, i) + (/precision\\s+highp\\s+int;/.test(t) ? '' : 'precision highp int;\\n') + F + t.slice(i) } else window.__noprec = (window.__noprec || 0) + 1 } return o.call(this, s, t) } } })()`;
