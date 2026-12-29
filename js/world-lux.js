// 電腦版的進階光照。手機與「低」畫質不載入也不編譯這裡的任何東西；關掉時材質退回原本的寫法。
//   影子　離擋光的東西越遠越柔；雲影在地上飄
//   反光　被陽光或招牌照亮的面，把光彈到旁邊的牆與路上（取上一格畫面來算）
//   倒影　玻璃映出街景，水面映出對岸、橋燈與天色
//   空氣　陽光穿過樓縫的光束、街燈下的光錐
//   牆面　街燈由下往上把立面打亮
//   光暈　五層由小到大，亮處才會自然散開
import * as THREE from 'three';
import { clamp, lerp, ss } from './world-util.js';
import { around, materials } from './models.js';
// nb 找遮擋、nf 柔邊、ss 倒影步數、ns 反光取樣、vs 光束步數、ls 燈霧步數、vd 光束緩衝縮幾倍、glass 玻璃倒影
const PHONE = { nb: 5, nf: 8, ss: 10, ns: 6, vs: 8, ls: 3, vd: 4, glass: 0 }; // 手機的「低」畫質用這一級
const LVS = {
  mid: { nb: 8, nf: 12, ss: 16, ns: 8, vs: 10, ls: 4, vd: 4, glass: 0 },
  high: { nb: 10, nf: 20, ss: 26, ns: 14, vs: 18, ls: 6, vd: 2, glass: 1 },
  ultra: { nb: 14, nf: 32, ss: 36, ns: 20, vs: 26, ls: 8, vd: 2, glass: 1 } };
const IGN = 'float lxI(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }';
const CLOUD = 'float lxCloud(vec3 w){ if(lxC.z<.01) return 1.; vec2 q=(w.xz-lxD.xz/max(lxD.y,.25)*w.y+lxC.xy)/1900.; float n=textureLod(lxF,q,0.).g*.62+textureLod(lxF,q*2.7+.31,0.).r*.38; return 1.-smoothstep(.52,.67,n)*lxC.z; }';

// —— 接在每個受光材質裡的程式 ——
const PARS = /* glsl */`
uniform vec4 lxS,lxK,lxC; uniform vec3 lxX,lxY,lxZ,lxD,lxT,lxO,lxQ; uniform mat4 lxP,lxW; uniform highp sampler2D lxN; uniform sampler2D lxG,lxH,lxF,lxL;
${IGN}
${CLOUD}
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
// 先找附近有沒有擋光的東西、離多遠，再決定影子邊緣要多柔。沿受光面的斜度修正，大範圍取樣才不會自己遮到自己
// 每一格都用「受光面在那一格的深度」去比（sl＝一格的深度差），斜照也不用多讓，影子才會貼著腳
float lxTap(sampler2D m,vec2 u,float z,vec2 size,vec2 sl){ vec2 p=u*size-.5, f=fract(p), a=(floor(p)+.5)/size; vec3 e=vec3(1./size,0.); float z0=z-dot(f,sl); vec4 d=step(vec4(z0,z0+sl.x,z0+sl.y,z0+sl.x+sl.y),vec4(unpackRGBAToDepth(textureLod(m,a,0.)),unpackRGBAToDepth(textureLod(m,a+e.xz,0.)),unpackRGBAToDepth(textureLod(m,a+e.zy,0.)),unpackRGBAToDepth(textureLod(m,a+e.xy,0.)))); return mix(mix(d.x,d.y,f.x),mix(d.z,d.w,f.x),f.y); }
float luxShadow(sampler2D map,vec2 size,float bias,vec4 sc,vec3 n,vec3 vp){
  float cl=lxCloud((lxW*vec4(vp,1.)).xyz); if(lxS.w<=0.) return getShadow(map,size,1.,bias,1.,sc)*cl;
  vec3 c=sc.xyz/sc.w; vec2 e=abs(c.xy-.5)*2.; float ed=1.-smoothstep(.82,.99,max(e.x,e.y)); if(ed<=0.||c.z>1.) return cl;
  // 圓柱其實是一片片平面：快要背光的那幾片先淡掉，明暗交界才不會冒出網點（樹葉的法線是另外給的，不動）
  vec3 gx=cross(dFdx(vp),dFdy(vp)); float g2=dot(gx,gx); if(g2>1e-14){ gx*=inversesqrt(g2); cl*=mix(1.,smoothstep(.03,.2,min(dot(gx,lxZ),dot(n,lxZ))),smoothstep(.90,.96,dot(gx,n))*ed); if(cl<=.001) return 0.; }
  float R2=lxS.x*2., tx=R2*lxS.y, ep=(.05+tx*.5)/lxS.z, w=max(min(2.4,tx*13.),tx*2.5); /* 影子圖變細時，暈開的範圍也跟著縮，取樣才不會稀疏到冒點 */
  vec3 pn=g2>1e-14&&dot(gx,n)>.8?gx:n; vec2 sl=vec2(dot(pn,lxX),dot(pn,lxY))/max(dot(pn,lxZ),.15); sl*=min(1.,6./max(length(sl),1e-3))/lxS.z; vec2 st=sl*tx;
  float a0=(lxI(gl_FragCoord.xy)-.5)*.5, av=0., nb=0.;
  for(int i=0;i<LX_NB;i++){ float f=float(i), t=f*2.3999632+a0; vec2 o=vec2(cos(t),sin(t))*sqrt((f+.5)/float(LX_NB))*w; float d=unpackRGBAToDepth(textureLod(map,c.xy+o/R2,0.)); if(d<c.z+dot(o,sl)-ep){ av+=d; nb+=1.; } }
  float k0=smoothstep(.05,.45,nb/float(LX_NB)), s=k0<1.?lxTap(map,c.xy,c.z-ep,size,st):0.; // 桿子這種細東西，周圍取樣常常碰不到：直接看正中央那一點
  if(nb<.5) return mix(1.,s,ed)*cl;
  float pen=min((c.z-av/nb)*lxS.z*lxS.w,w), s0=s; s=0.;
  if(pen<tx*1.5){ for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-.64:.64,i%2==0?-.64:.64)*tx; s+=lxTap(map,c.xy+o/R2,c.z+dot(o,sl)-ep,size,st); } s*=.25; }
  else if(nb<float(LX_NB)-.5){ for(int i=0;i<LX_NF;i++){ float f=float(i), t=f*2.3999632+a0; vec2 o=vec2(cos(t),sin(t))*sqrt((f+.5)/float(LX_NF))*pen; s+=lxTap(map,c.xy+o/R2,c.z+dot(o,sl)-ep,size,st); } s=mix(s0,s/float(LX_NF),k0)*(1.-smoothstep(.6,1.,nb/float(LX_NB))); /* 四周幾乎都擋住時慢慢收暗，兩片影子中間的細縫才不會冒網點 */ }
  return mix(1.,s,ed)*cl; }
#endif
// 旁邊彈過來的光：讀上一格算好的圖，依鏡頭移動換算位置
vec3 luxBounce(vec3 vp){ if(lxK.x<=0.) return vec3(0.); vec4 q=lxP*vec4(vp,1.); vec2 u=q.xy/q.w*.5+.5, e=smoothstep(vec2(0.),vec2(.03),u)*smoothstep(vec2(0.),vec2(.03),1.-u); return textureLod(lxG,u,0.).rgb*e.x*e.y*lxK.x; }
vec3 luxSky(vec3 d){ float s=max(dot(d,lxD),0.); return mix(lxO,lxT,pow(smoothstep(0.,.55,max(d.y,0.)),.7))+lxQ*(pow(s,5.)*.05+pow(s,48.)*.22); }
// 沿反射方向在上一格畫面裡找碰到什麼：回傳畫面位置、距離、可信度
vec4 luxTrace(vec3 p,vec3 d,float far){
  if(lxK.y<=0.) return vec4(0.); vec4 A=lxP*vec4(p,1.), B=lxP*vec4(d,0.); float t0=.3, t1=0.; vec2 u=vec2(0.); bool h=false;
  for(int i=0;i<LX_SS;i++){ float k=(float(i)+.9)/float(LX_SS); t1=.4+far*k*sqrt(k); vec4 q=A+B*t1; u=q.xy/q.w*.5+.5; if(q.w<1.||u.x<0.||u.y<0.||u.x>1.||u.y>1.) break; float z=textureLod(lxN,u,0.).z, g=q.w-z; if(g>0.&&g<1.5+(t1-t0)*1.4+z*.003){ h=true; break; } t0=t1; }
  if(!h) return vec4(0.);
    float g=0.; for(int i=0;i<5;i++){ float tm=(t0+t1)*.5; vec4 q=A+B*tm; vec2 m=q.xy/q.w*.5+.5; float z=textureLod(lxN,m,0.).z; if(q.w>z){ t1=tm; u=m; g=q.w-z; } else t0=tm; }
  vec2 e=smoothstep(vec2(0.),vec2(.08),u)*smoothstep(vec2(0.),vec2(.08),1.-u); vec2 m=textureLod(lxN,u,0.).xy; float fc=dot(vec3(m,sqrt(max(0.,1.-dot(m,m)))),d); return vec4(u,t1,e.x*e.y*(1.-smoothstep(.7,1.,t1/far))*(1.-smoothstep(1.2,3.2,g))*(1.-smoothstep(-.12,.02,fc))*(1.-smoothstep(.25,.6,d.z))*lxK.y); }
// 玻璃：由上往下看，映出來的是樓下的街道
vec3 luxGlass(vec3 sk,vec3 d,vec3 w){
  if(d.y<-.03){ float t=max(w.y,0.)/-d.y; vec4 l=textureLod(lxL,(w.xz+d.xz*t)/2048.+.5,0.); sk=mix(sk,lxO*(.10+.26*l.a*l.a)+l.rgb*lxK.w*.62,smoothstep(-.03,-.12,d.y)*(1.-smoothstep(400.,900.,t))); }
  #ifdef LUX_GLASS
  vec4 h=lxC.w>0.?luxTrace(-vViewPosition,(viewMatrix*vec4(d,0.)).xyz,130.):vec4(0.); if(h.a>0.) sk=mix(sk,textureLod(lxH,h.xy,0.).rgb,h.a);
  #endif
  return sk; }
// 水面的燈影：燈高九公尺左右，沿視線方向試幾種波面斜度，拉成一條長光
vec3 luxLamp(vec3 w,vec3 V,vec3 n){ vec3 c=vec3(0.); vec2 f=normalize(V.xz+1e-4); for(int i=-3;i<=3;i++){ vec3 r=reflect(-V,normalize(n+vec3(f.x,0.,f.y)*float(i)*.07)); r.y=max(r.y,.1); vec3 l=textureLod(lxL,(w.xz+r.xz*(9./r.y))/2048.+.5,0.).rgb; c+=l*smoothstep(.56,.76,max(l.r,max(l.g,l.b)))*(1.-.09*float(i*i)); } return c*.2; }
// 水：波紋把倒影上下拉長，所以沿著畫面直向多取幾點，亮的留下來
vec3 luxWater(vec3 sk,vec3 d){
  vec4 h=luxTrace(-vViewPosition,(viewMatrix*vec4(d,0.)).xyz,420.); if(h.a<=0.) return sk;
  float L=clamp(h.z*.00028,.006,.05); vec3 c=vec3(0.); float s=0.; for(int i=-3;i<=3;i++){ float f=float(i)/3., w=1.-.7*f*f; vec3 q=min(textureLod(lxH,h.xy+vec2(0.,f*L),0.).rgb,vec3(5.)); c+=q*q*w; s+=w; }
  return mix(sk,sqrt(c/s),h.a); }
// 街燈打在牆上：取牆前面幾公尺的地面燈光，越高越弱
vec3 luxWash(vec3 w,vec3 n){ float y=max(w.y,0.); vec2 u=w.xz/2048.+.5, o=n.xz/2048.; vec3 a=textureLod(lxL,u+o*4.5,0.).rgb, b=textureLod(lxL,u+o*12.,0.).rgb; return mix(textureLod(lxL,u,0.).rgb*exp(-y*.16),a*exp(-y*.075*LX_WY)*1.05+b*exp(-y*.032*LX_WY)*.6,1.-abs(n.y))*lxK.z; }
`;
const GET = 'getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] )';
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(GET, 'luxShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, vDirectionalShadowCoord[ i ], normal, - vViewPosition )') + '\n#if defined( RE_IndirectDiffuse )\nirradiance += luxBounce( - vViewPosition );\n#endif\n';

// 影子貼圖沒有縮小版，指定讀第 0 層結果一樣；很多 Windows 顯示晶片在判斷式裡只吃這種寫法
const SHADOW = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/texture2D\( depths, uv \)/g, 'textureLod( depths, uv, 0. )') + '\n';

const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
const OKC = 'bool bad(vec3 c){ uvec3 b=floatBitsToUint(c)&uvec3(0x7f800000u); return b.x==0x7f800000u||b.y==0x7f800000u||b.z==0x7f800000u; } vec3 okc(vec3 c){ return bad(c)?vec3(0.):c; } ';
export function createLux(W, phone) {
  const LV = phone ? { ...LVS, low: PHONE } : LVS;
  // 可調的比例。D 白天、L 太陽低的時候、N 夜晚；pen 影子每公尺變柔多少（太大會糊成一片）、gi 彈射光、wash 路燈打牆、air* 光束、lamp 燈霧、glow* 光暈
  const P = { pen: .012, sunD: 1.28, sunL: 1.75, sunN: .72, hemiD: .72, hemiL: .6, hemiN: .66, cloud: .24, warm: .05, cool: .7, gi: 1.5, wash: .58, airD: .00012, airL: .0014, airN: .0004, airH: 52, amb: .05, ext: .45, near: .9, lamp: .012, g: .76, glowD: .16, glowN: .36, ...(phone ? { wash: .5, lamp: .008, glowN: .3 } : {}) }; // 手機常拉得很近，燈霧和牆面燈光收一點
  const R = W.renderer, v = x => ({ value: x }), V2 = THREE.Vector2, V3 = THREE.Vector3, V4 = THREE.Vector4, M4 = THREE.Matrix4, black = new THREE.DataTexture(new Uint8Array(4), 1, 1); black.needsUpdate = true;
  // lxS 陰影半徑、貼圖一格、深度全長、每公尺柔化；lxK 反光、倒影、牆面燈光、夜；lxC 雲的位移與濃度
  const U = { lxS: v(new V4(1, 1, 1, 0)), lxK: v(new V4), lxC: v(new V4), lxX: v(new V3), lxY: v(new V3), lxZ: v(new V3), lxD: v(new V3(0, 1, 0)), lxT: v(new THREE.Color), lxO: v(new THREE.Color), lxQ: v(new THREE.Color), lxP: v(new M4), lxW: v(new M4), lxN: v(black), lxG: v(black), lxH: v(black), lxF: W.u.uNoise, lxL: W.u.uLM };
  let lv = null, key = '', has = false, w = 0, h = 0, B = {}, cut = 0, tick = 0, bad = false, want = null, wq = '', from = 0, arm = null, fade = 1, small = false; const pvp = new M4, hooked = new Set;

  // —— 材質：關著時原封不動，開著時才加上面那段 ——
  const defs = () => `#define LUX\n#define LX_WY ${phone ? '1.6' : '1.'}\n${lv.glass ? '#define LUX_GLASS\n' : ''}#define LX_NB ${lv.nb}\n#define LX_NF ${lv.nf}\n#define LX_SS ${lv.ss}\n`;
  function hook(m) {
    if (m.userData.lx) return; m.userData.lx = 1; hooked.add(m); const f = m.onBeforeCompile, k = m.customProgramCacheKey, plain = k === THREE.Material.prototype.customProgramCacheKey ? f.toString() : null; m.addEventListener('dispose', () => hooked.delete(m));
    m.onBeforeCompile = function (s, r) { f.call(this, s, r); Object.assign(s.uniforms, U); /* 關著也要帶著：同一個材質的各種程式共用一份參數 */ if (!lv || small) return; s.fragmentShader = defs() + s.fragmentShader.replace('#include <shadowmap_pars_fragment>', SHADOW + PARS).replace('#include <lights_fragment_begin>', LIGHTS) };
    m.customProgramCacheKey = function () { return (plain ?? k.call(this)) + (lv && !small ? '|lx' + key : '') }; m.needsUpdate = true }
  const one = o => { const m = o.material; if (m && m.isMeshLambertMaterial && !m.userData.lx) hook(m) }, scan = L => { W.scene.traverse(one); L?.forEach(one) };
  // 工具列的小圖一律用原本的畫法：長得一樣，也不用多編一份程式
  around.before = () => { small = true }; around.after = () => { small = false };

  // —— 全螢幕的計算 ——
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene, qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); qs.add(q); q.frustumCulled = false; qs.matrixWorldAutoUpdate = false; const mats = [];
  const sm = (u, f, d) => { const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: 'varying vec2 v; ' + f, depthTest: false, depthWrite: false, defines: d || {} }); mats.push(m); return m }, pass = (m, to) => { q.material = m; R.setRenderTarget(to); R.render(qs, qc) }, def = (m, k, x) => { if (m.defines[k] !== x) { m.defines[k] = x; m.needsUpdate = true } };
  const uP = v(new V4), uNF = v(new V2);
  // 深度 → 法線與距離
  const nz = sm({ d: v(null), px: v(new V2), uP, uNF }, `uniform highp sampler2D d; uniform vec2 px,uNF; uniform vec4 uP; highp float lz(vec2 q){ highp float z=textureLod(d,q,0.).x; return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); } vec3 pos(vec2 q){ /* 對準深度圖那一格的正中央，平面上才不會有橫紋（world-light.js 的 ao 也是） */ highp vec2 n=vec2(textureSize(d,0)); q=(floor(q*n)+.5)/n; highp float z=lz(q); return vec3((q*2.-1.)*uP.xy*z,-z); }
    void main(){ highp float z=lz(v); if(z>uNF.y*.9){ z=min(min(lz(v+vec2(px.x,0.)),lz(v-vec2(px.x,0.))),min(lz(v+vec2(0.,px.y)),lz(v-vec2(0.,px.y)))); gl_FragColor=z>uNF.y*.9?vec4(0.,0.,6e4,1.):vec4(0.,.5,z,1.); return; } /* 地形接縫的針孔：用旁邊的距離補 */ vec3 p=pos(v), a=pos(v+vec2(px.x,0.))-p, b=p-pos(v-vec2(px.x,0.)), c=pos(v+vec2(0.,px.y))-p, e=p-pos(v-vec2(0.,px.y)); vec3 n=cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e); float l=dot(n,n); n=l>0.?n*inversesqrt(l):vec3(0.,0.,1.); gl_FragColor=vec4(n.xy,z,1.); }`);
  // 半解析度的畫面：反光、倒影、景深與光暈都從這裡取，無效值在這裡擋掉
  const half = sm({ t: v(null), px: v(new V2) }, `uniform sampler2D t; uniform vec2 px; ${OKC} void main(){ vec3 c=okc(texture2D(t,v+px*vec2(-1.,-1.)).rgb)+okc(texture2D(t,v+px*vec2(1.,-1.)).rgb)+okc(texture2D(t,v+px*vec2(-1.,1.)).rgb)+okc(texture2D(t,v+px*vec2(1.,1.)).rgb); gl_FragColor=vec4(clamp(c*.25,vec3(0.),vec3(30.)),1.); }`);
  // 反光：繞著每一點取樣，看得到彼此的面才算，依距離與夾角加總
  const gi = sm({ tN: v(null), tH: v(null), uP, uNF, uR: v(30) }, `uniform highp sampler2D tN; uniform sampler2D tH; uniform vec4 uP; uniform vec2 uNF; uniform float uR; ${IGN} vec3 nn(vec2 a){ return vec3(a,sqrt(max(0.,1.-dot(a,a)))); }
    void main(){ vec4 g=textureLod(tN,v,0.); float z=g.z; if(z>uNF.y*.9){ gl_FragColor=vec4(0.,0.,0.,z); return; } vec3 n=nn(g.xy), p=vec3((v*2.-1.)*uP.xy*z,-z), E=vec3(0.); float R=clamp(uR/z*uP.z,.03,.34), h=lxI(gl_FragCoord.xy), a0=h*6.2831853;
      for(int i=0;i<NS;i++){ float k=(float(i)+.35+.6*fract(h*7.31))/float(NS), t=a0+float(i)*2.3999632; vec2 u=v+vec2(cos(t)*uP.w,sin(t))*k*R; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) continue; vec4 q=textureLod(tN,u,0.); if(q.z>uNF.y*.9) continue; vec3 m=nn(q.xy), s=vec3((u*2.-1.)*uP.xy*q.z,-q.z), e=normalize(-s); s-=p; float d=dot(s,s)+.4; s*=inversesqrt(d);
        float A=6.2831853*k*R*R/float(NS)*q.z*q.z*4.*uP.y*uP.y/max(.2,dot(m,e)); E+=min(textureLod(tH,u,0.).rgb,vec3(6.))*min(max(0.,dot(n,s)-.04)*max(0.,dot(m,-s)-.04)*A/d,.6); }
      gl_FragColor=vec4(min(E,vec3(6.)),z); }`, { NS: 14 });
  const soft = sm({ t: v(null), tN: v(null), o: v(new V2) }, 'uniform sampler2D t; uniform highp sampler2D tN; uniform vec2 o; void main(){ float z=textureLod(tN,v,0.).z; vec4 c=textureLod(t,v,0.)*1.4; float s=1.4; for(int i=-4;i<=4;i++){ if(i==0) continue; vec2 u=v+o*float(i); float g=exp(-float(i*i)*.09)/(1.+abs(textureLod(tN,u,0.).z-z)*50./z); c+=textureLod(t,u,0.)*g; s+=g; } gl_FragColor=c/s; }');
  // 空氣：視線在薄霧裡一步一步走，問陰影圖「這裡照得到太陽嗎」；貼近地面再走一次，撿街燈的光
  const air = sm({ tN: v(null), tS: v(null), lxL: W.u.uLM, lxF: W.u.uNoise, uP, uM: v(new M4), uW: v(new M4), lxC: U.lxC, lxD: U.lxD, uQ: v(new THREE.Color), uA: v(new THREE.Color), uR: v(new V4), uZ: v(1), uG: v(.7) }, `
    #include <common>
    #include <packing>
    uniform highp sampler2D tN; uniform sampler2D tS,lxL,lxF; uniform vec4 uP,uR,lxC; uniform mat4 uM,uW; uniform vec3 lxD,uQ,uA; uniform float uZ,uG; ${IGN} ${CLOUD}
    void main(){ float z=min(textureLod(tN,v,0.).z,5000.), j=lxI(gl_FragCoord.xy), T=1.; vec3 o=uW[3].xyz, d=mat3(uW)*vec3((v*2.-1.)*uP.xy,-1.), S=vec3(0.); float L=length(d), H=uR.y, a=d.y<0.?max(0.,(H*3.4-o.y)/d.y):0.;
      if(z>a){ float ds=(z-a)*L/float(NV), sm=0., am=0.; for(int i=0;i<NV;i++){ vec3 p=o+d*(a+(z-a)*(float(i)+j)/float(NV)); float den=exp(-max(p.y,0.)/H), s=1.; vec4 c=uM*vec4(p,1.); if(max(abs(c.x-.5),abs(c.y-.5))<.495&&c.z<1.) s=step(c.z-uZ,unpackRGBAToDepth(textureLod(tS,c.xy,0.))); sm+=den*s*lxCloud(p); am+=den; }
        float g=uG, ph=(1.-g*g)/pow(1.+g*g-2.*g*dot(d/L,lxD),1.5)*.25+.012; T=exp(-am*ds*uR.x*uR.w); S=(uQ*ph*sm+uA*am)*ds*uR.x; }
      if(uR.z>0.){ float b=d.y<0.?max(0.,(11.-o.y)/d.y):0.; b=max(b,z-90./L); if(z>b){ float ds=(z-b)*L/float(NL); for(int i=0;i<NL;i++){ vec3 p=o+d*(b+(z-b)*(float(i)+j)/float(NL)); float y=max(p.y,0.); vec3 l=textureLod(lxL,p.xz/2048.+.5,0.).rgb; float m=max(l.r,max(l.g,l.b)); S+=l*smoothstep(.18+y*.075,.55+y*.085,m)*(.45+.13*y)*(1.-smoothstep(8.,9.6,y))*ds*uR.z; } } }
      gl_FragColor=vec4(min(S,vec3(6.)),T); }`, { NV: 18, NL: 6 });
  // 光暈：取亮部 → 一路縮小 → 一路放大疊回來
  const pick = sm({ t: v(null), px: v(new V2), k: v(1) }, 'uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c=vec3(0.); float s=0.; for(int i=0;i<4;i++){ vec3 a=min(textureLod(t,v+vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*px,0.).rgb,vec3(10.)); float l=max(a.r,max(a.g,a.b)), g=1./(1.+l*.5); c+=a*smoothstep(k,k*2.4,l)*g; s+=g; } gl_FragColor=vec4(c/s,1.); }');
  const down = sm({ t: v(null), px: v(new V2) }, 'uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=texture2D(t,v).rgb*4.; c+=texture2D(t,v-px).rgb+texture2D(t,v+px).rgb+texture2D(t,v+vec2(px.x,-px.y)).rgb+texture2D(t,v-vec2(px.x,-px.y)).rgb; gl_FragColor=vec4(c*.125,1.); }');
  const up = sm({ t: v(null), a: v(null), px: v(new V2), k: v(1) }, 'uniform sampler2D t,a; uniform vec2 px; uniform float k; void main(){ vec3 c=texture2D(t,v+vec2(-2.*px.x,0.)).rgb+texture2D(t,v+vec2(2.*px.x,0.)).rgb+texture2D(t,v+vec2(0.,2.*px.y)).rgb+texture2D(t,v-vec2(0.,2.*px.y)).rgb; c+=2.*(texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+vec2(px.x,-px.y)).rgb+texture2D(t,v+vec2(-px.x,px.y)).rgb); gl_FragColor=vec4(c/12.*k+texture2D(a,v).rgb,1.); }');
  const free = () => { for (const k in B) for (const t of [B[k]].flat()) t.dispose(); B = {}; has = false; U.lxN.value = U.lxG.value = U.lxH.value = black };
  const rt = (d, near) => new THREE.WebGLRenderTarget(Math.max(4, w / d | 0), Math.max(4, h / d | 0), { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: near ? THREE.NearestFilter : THREE.LinearFilter, magFilter: near ? THREE.NearestFilter : THREE.LinearFilter });
  function size(a, b) { if (a == w && b == h && B.n) return; free(); w = a; h = b; B = { n: rt(2, 1), h: rt(2), g: [rt(4), rt(4)], v: [rt(lv.vd), rt(lv.vd)], b: [4, 8, 16, 32, 64].map(d => rt(d)), u: [4, 8, 16, 32].map(d => rt(d)) } }
  const px = (u, t, k = 1) => u.value.set(k / t.width, k / t.height), tc = new THREE.Color;

  // —— 開關 ——　先用一般光照開場，新的程式在背景編譯，全部好了才換上去並慢慢亮起來，畫面不會停住
  const bump = () => { for (const m of hooked) m.needsUpdate = true }, tune = n => { def(gi, 'NS', n.ns); def(air, 'NV', n.vs); def(air, 'NL', n.ls) };
  function go(n, name) { arm = null; queue = []; if (n === lv) return false; tick = 0; lv = n; key = n ? name : ''; cut = from; fade = 1; free(); bump(); if (n) tune(n); return true }
  const as = (n, name, f) => { const o = lv, k = key; lv = n; key = name; tune(n); try { f() } finally { lv = o; key = k; if (o) tune(o) } }; let queue = [], old = null; // 暫時換成另一級，編一支，再換回來
  function warm(n, name) { const L = W.warm.all(); scan(L); old = new Set(R.info.programs); arm = []; queue = [...W.warm.lit(L), ...mats.map(m => () => { q.material = m; W.warm.one(q, qs, W.warm.hdr, qc) })].map(f => () => as(n, name, f)) }
  const setup = () => {
    if (queue.length) { const t = performance.now(); while (queue.length && performance.now() - t < 2.5) queue.shift()(); if (queue.length) return 0; arm = R.info.programs.filter(p => !old.has(p)); if (!arm.length) { if (!go(want, wq)) return 0; fade = 0; return 1 } } // 沒有新的要編：全部備妥，換上去
    const gl = R.getContext(); arm = arm.filter(p => R.info.programs.includes(p));
    if (gl.getExtension('KHR_parallel_shader_compile')) { if (!arm.every(p => p.isReady())) return 0 } else if (arm.length) { const p = arm.pop(); if (gl.getProgramParameter(p.program, gl.LINK_STATUS)) return 0; arm.push(p) } // 沒有背景編譯的瀏覽器：一格等一個，把停頓攤開
    if (arm.some(p => !gl.getProgramParameter(p.program, gl.LINK_STATUS))) { console.warn('這張顯示卡不支援進階光影，維持一般光照'); bad = true; want = lv; arm = null; return 0 }
    warm(want, wq); return 0 }; // 等的時候可能又冒出新的材質（救護車、行人）：再編一輪，直到沒有新的

  // 有的顯示晶片編譯不過：馬上退回原本的畫法，不讓東西消失
  const fail = R.debug.onShaderError; R.debug.onShaderError = (gl, prog, vs, fs) => { const lux = /#define LUX\n/.test(gl.getShaderSource(fs) || ''); console.warn('著色器編譯失敗' + (lux ? '，改用一般光照' : ''), gl.getProgramInfoLog(prog), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs)); if (lux) bad = true };
  const api = { P, scan, get buf() { return B }, get bad() { return bad },
    get on() { return !!lv }, get cut() { return cut }, set cut(n) { cut = clamp(n | 0, 0, 2) }, // 跑不動時減量：1 關玻璃倒影與彈射光，2 再關光束、水面倒影與柔影
    get half() { return B.h.texture }, get bloom() { return B.u[0].texture }, get vol() { return cut < 2 ? B.v[0].texture : null }, glow: 0, info: U,
    // 換等級或開關：name 是畫質名稱，null 就關。now＝馬上換（測試用），不然交給 poll 等背景編好；c＝一開始就減幾級
    set(name, now, c) { const n = !bad && name && LV[name] || null; want = n; wq = n ? name : ''; arm = null; if (c != null) from = c; if (!n || now) go(n, wq) },
    // 每格問一次：1＝剛換上去，2＝還在慢慢亮起來，0＝沒事
    poll(dt) { if (want !== lv) { if (arm) return setup(); if (W.frames > 6 && !W.warm.left) warm(want, wq); return 0 } if (!lv || fade >= 1) return 0; fade = Math.min(1, fade + dt / 1.2); return 2 },
    // 光線時刻表算完之後：夜裡把底光壓低一點，燈才跳得出來；玻璃映的天空跟著真正的天色走
    light(L) { const n = L.night, s = L.sky.material.uniforms, k = (1 - W.u.uLayer.value) * fade, low = k * L.sunUp * (1 - ss(.22, .62, L.dir.y)); L.sun.intensity *= lerp(1, lerp(lerp(P.sunD, P.sunL, low), P.sunN, n), k); L.hemi.intensity *= lerp(1, lerp(lerp(P.hemiD, P.hemiL, low), P.hemiN, n), k); if (low > 0) { L.hemi.color.lerp(tc.set('#9dbbe6'), low * P.cool).lerp(s.uHor.value, low * P.warm); L.hemi.groundColor.lerp(tc.set('#d08a58'), low * P.warm) } }, // 陰雨天接著由 world-sky.js 壓暗
    before(cam) {
      if (tick++ % 20 == 0) scan(); cam.updateMatrixWorld(); const L = W.light, S = L.sun.shadow, sz = S.mapSize.x, ly = (1 - W.u.uLayer.value) * fade, n = L.night, t = W.u.uReal.value, ok = has && cut < 2;
      U.lxS.value.set(L.rad, 1 / sz, S.camera.far - S.camera.near, cut < 2 ? P.pen * Math.max(fade, .05) : 0); U.lxK.value.set(ok && cut < 1 ? ly * P.gi : 0, ok ? ly : 0, n * ly * P.wash * (1 - .3 * W.u.uCar.value.x), n * ly); U.lxC.value.set(t * 5, t * 2.2, (1 - n) * ly * L.sunUp * P.cloud * (1 - (W.wx?.gloom || 0)), cut < 1 ? 1 : 0);
      U.lxD.value.copy(L.dir); L.axes(U.lxX.value, U.lxY.value); for (const [a, b] of [[U.lxX, U.lxX.value], [U.lxY, U.lxY.value], [U.lxZ, L.dir]]) a.value.copy(b).transformDirection(cam.matrixWorldInverse);
      const s = L.sky.material.uniforms, M = materials.uniforms; U.lxT.value.copy(s.uTop.value); U.lxO.value.copy(s.uHor.value); U.lxQ.value.copy(W.u.uSunCol.value); M.uSkyTop.value.copy(s.uTop.value); M.uSkyHor.value.copy(s.uHor.value); U.lxW.value.copy(cam.matrixWorld); U.lxP.value.multiplyMatrices(pvp, cam.matrixWorld) },
    after(main, cam) {
      size(main.width, main.height); const L = W.light, n = L.night, ly = (1 - W.u.uLayer.value) * fade, d = W.cam.c.d, ty = Math.tan(cam.fov * Math.PI / 360) / cam.zoom, el = Math.asin(clamp(L.dir.y, 0, 1)) * 57.3;
      uP.value.set(ty * w / h, ty, .5 / ty, h / w); uNF.value.set(cam.near, cam.far); nz.uniforms.d.value = main.depthTexture; px(nz.uniforms.px, B.n); pass(nz, B.n); half.uniforms.t.value = main.texture; px(half.uniforms.px, main, .5); pass(half, B.h); const N = B.n.texture;
      const blur = (a, b) => { soft.uniforms.tN.value = N; for (const [s, o, x, y] of [[a, b, 1, 0], [b, a, 0, 1]]) { soft.uniforms.t.value = s.texture; soft.uniforms.o.value.set(x / a.width, y / a.height); pass(soft, o) } };
      if (cut < 1 && ly > .01) { const u = gi.uniforms; u.tN.value = N; u.tH.value = B.h.texture; u.uR.value = clamp(d * .09, 14, 60); pass(gi, B.g[0]); blur(B.g[0], B.g[1]) }
      if (cut < 2) { // 越接近日出日落，空氣裡的光越濃
        const u = air.uniforms, low = L.sunUp * (1 - ss(14, 42, el)), S = L.sun.shadow; u.tN.value = N; u.tS.value = S.map?.texture || null; u.uM.value.copy(S.matrix); u.uW.value.copy(cam.matrixWorld); u.uZ.value = .6 / (S.camera.far - S.camera.near); u.uG.value = P.g;
        u.uQ.value.copy(W.u.uSunCol.value); u.uA.value.copy(L.sky.material.uniforms.uHor.value).multiplyScalar(P.amb); u.uR.value.set(lerp(lerp(P.airD, P.airL, low), P.airN, n) * clamp(Math.pow(520 / d, P.near), .7, 3) * ly * (1 + (W.wx?.rain || 0) * 1.2), P.airH, n * P.lamp * clamp(1.25 - d / 480, .22, 1) * ly * (1 - .72 * W.u.uCar.value.x), P.ext); pass(air, B.v[0]); blur(B.v[0], B.v[1]) }
      const b = B.b, g = B.u; pick.uniforms.t.value = B.h.texture; px(pick.uniforms.px, B.h); pick.uniforms.k.value = lerp(1.2, .70, n); pass(pick, b[0]);
      for (let i = 1; i < 5; i++) { down.uniforms.t.value = b[i - 1].texture; px(down.uniforms.px, b[i - 1]); pass(down, b[i]) }
      for (let i = 3; i >= 0; i--) { const s = i == 3 ? b[4] : g[i + 1]; up.uniforms.t.value = s.texture; up.uniforms.a.value = b[i].texture; up.uniforms.k.value = .82; px(up.uniforms.px, s, .5); pass(up, g[i]) }
      api.glow = lerp(P.glowD, P.glowN, n) * lerp(.35, 1, ly) * (1 - .3 * n * W.u.uCar.value.x);
      pvp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); U.lxN.value = N; U.lxG.value = B.g[0].texture; U.lxH.value = B.h.texture; has = true },
    lost() { has = false; arm = null }, dispose() { free(); black.dispose(); q.geometry.dispose(); mats.forEach(m => m.dispose()); around.before = around.after = null; R.debug.onShaderError = fail } };
  return api }
