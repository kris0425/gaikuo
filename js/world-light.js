// 光：太陽（月亮）、天空、霧、日夜、跟著鏡頭走的陰影；後製：HDR → 移軸 → 光暈 → 調色。
import * as THREE from 'three';
import { moodOf } from './season.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) };
// 時刻表：時, 日光色, 日光強度, 天光色, 地面反光色, 天光強度, 地平線, 天頂, 夜(0..1), 曝光, 暗部染色, 亮部染色
const DS = [-.014, -.002, .022], DH = [.020, .008, -.016], N0 = [0, 0, 0];
const H = [
  [0, '#8fb0ff', 1.15, '#4a6cb4', '#2a2b45', 1.25, '#1d2c4c', '#0a1228', 1, 1.12, N0, N0], [4.6, '#8fb0ff', 1.15, '#4a6cb4', '#2a2b45', 1.25, '#1d2c4c', '#0a1228', 1, 1.12, N0, N0],
  [5.3, '#ffae8e', .25, '#8a93cc', '#564a62', 1.4, '#d09aa6', '#46609f', .75, 1.1, [-.004, -.004, .018], [.020, .004, 0]], [6.3, '#ffbe8e', 3.4, '#bfc4f0', '#a08a86', 1.8, '#ffd6b8', '#8fb0e0', .15, 1.07, [-.010, -.002, .030], [.038, .012, -.012]], // 日出：粉金
  [7.3, '#ffd9ab', 3.5, '#bdd0f8', '#a99a7c', 1.6, '#f0e6dc', '#7cb0e6', 0, 1.03, [-.012, -.001, .026], [.026, .010, -.014]], [9, '#ffe6be', 3.8, '#b6d5fc', '#aa9c74', 1.48, '#dcebf4', '#62a2e6', 0, 1, DS, DH],
  [11, '#ffeecf', 4.0, '#b9d8ff', '#ada075', 1.5, '#d6eaf8', '#4f98ea', 0, 1, DS, DH], [14.5, '#ffe9c4', 3.95, '#b9d6fd', '#ada075', 1.48, '#d8eaf6', '#4f98ea', 0, 1, DS, DH],
  [16.3, '#ffdda4', 3.9, '#b6cdf8', '#ad9a70', 1.5, '#efe6d2', '#5f9ae2', 0, 1.02, [-.014, 0, .026], [.028, .012, -.020]], [17.5, '#ffc486', 3.5, '#b0bef6', '#a58c78', 1.8, '#ffd8a4', '#6f98da', .1, 1.05, [-.012, .002, .034], [.042, .016, -.024]], // 金色時刻
  [18.2, '#ffad7c', 2.4, '#a6a6ea', '#7c6a80', 1.85, '#ffb892', '#6076c4', .45, 1.1, [-.006, -.004, .036], [.040, .008, -.010]], [18.9, '#d889a0', .35, '#8d8cd6', '#4e4664', 1.6, '#c98aa6', '#3a4a92', .85, 1.12, [-.004, -.004, .020], [.014, 0, .004]], // 日落與餘暉
  [19.6, '#8fb0ff', 1.0, '#5272bc', '#2e2f4c', 1.3, '#2c3a62', '#101a3a', 1, 1.12, N0, N0], [24, '#8fb0ff', 1.15, '#4a6cb4', '#2a2b45', 1.25, '#1d2c4c', '#0a1228', 1, 1.12, N0, N0]
].map(r => r.map(v => typeof v == 'string' ? new THREE.Color(v) : Array.isArray(v) ? new THREE.Vector3(...v) : v));
// 陰影範圍邊緣淡出，才看不到一條硬線
{ const C = THREE.ShaderChunk; if (!C.shadowmap_pars_fragment.includes('sE')) C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace('return mix( 1.0, shadow, shadowIntensity );', 'vec2 sE = abs( shadowCoord.xy - .5 ) * 2.; return mix( 1.0, shadow, shadowIntensity * ( 1. - smoothstep( .82, .99, max( sE.x, sE.y ) ) ) );') }

export function createLight(W) {
  const { scene, u } = W, sun = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight('#fff', '#888', 1); scene.add(sun, sun.target, hemi); sun.castShadow = true; scene.fog = new THREE.Fog('#dde', 500, 5000);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false, uniforms: { uTop: { value: new THREE.Color }, uHor: { value: new THREE.Color }, uSun: { value: new THREE.Vector3 }, uSunC: { value: new THREE.Color }, uNight: u.uNight, uWx: u.uWx, uN: u.uNoise, uTm: u.uReal },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position*100.,1.); }',
    fragmentShader: `varying vec3 vD; uniform vec3 uTop,uHor,uSun,uSunC; uniform float uNight,uTm; uniform vec4 uWx; uniform sampler2D uN; float h1(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); }
    void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(uHor,uTop,pow(smoothstep(0.,.55,y),.7)); float s=max(dot(d,uSun),0.); c+=uSunC*(pow(s,6.)*.06+pow(s,900.)*4.);
      if(uNight>.4&&y>.02){ vec3 q=floor(d*220.); float r=h1(q); if(r>.9975){ vec3 f=fract(d*220.)-.5; c+=vec3(.9,.95,1.)*smoothstep(.35,.0,length(f))*(uNight-.4)*1.2*smoothstep(.02,.2,y)*(1.-uWx.z); } }
      if(y>.012){ vec2 p=d.xz/(y+.17)*.15+uTm*vec2(.0017,.0006); float n=textureLod(uN,p,1.).g*.58+textureLod(uN,p*2.3+.37,1.).r*.30+textureLod(uN,p*5.1+.11,1.).b*.12, cv=mix(.55,.28,uWx.z), a=smoothstep(cv,cv+mix(.22,.34,uWx.z),n)*smoothstep(.012,.17,y); vec3 k=mix(mix(vec3(1.02),uHor*1.12,.5)*(1.-uNight*.84),uHor*mix(1.16,.80,n),uWx.z); c=mix(c,k,a*mix(.62,.9,uWx.z)); }
      gl_FragColor=vec4(c,1.); }` })); sky.frustumCulled = false; sky.renderOrder = -100; scene.add(sky);
  let hour = 9.2, fixed = null, frame = 0, rad = 0, size = 0, eve = 0, eveOn = false, back = 0, eveH = 20.6, mo = null; const EVE = 20.6, sunH = h => { const g = fixed === null && mo ? mo.day : 1, e = (12 - 7 * g) / 5; return h < 5 ? h * e : h > 19 ? 24 - (24 - h) * e : 12 + (h - 12) * g }; /* 冬天早一點天黑，夏天晚一點 */ const dir = new THREE.Vector3, z = new THREE.Vector3, x = new THREE.Vector3, y = new THREE.Vector3, up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3;
  const L = { sun, hemi, sky, dir, table: H, dark: new THREE.Vector3, lite: new THREE.Vector3, night: 0, get hour() { return hour }, get fixed() { return fixed }, exposure: 1, sunUp: 1,
    start(h) { if (fixed === null) hour = h },
    season(w) { mo = moodOf(w); if (W.wx) L.apply() }, // 四季的比例變了
    // 節慶：天色慢慢轉到晚上，放完再轉回原本的時刻
    show(b, h = EVE) { if (b && !eveOn && !eve) back = hour; if (b) eveH = h; eveOn = !!b }, // 龍舟賽在晚上辦的話，h 給下午
    get rad() { return sun.shadow.camera.right || 300 }, axes(a, b) { a.copy(x); b.copy(y) }, again() { rad = 0 },
    set(h, from) { eve = 0; eveOn = false; if (h === 'auto' || h === null || h === undefined) { fixed = null; if (from != null) hour = from } else { fixed = ((+h % 24) + 24) % 24; hour = fixed } L.apply(); W.renderer.shadowMap.needsUpdate = true },
    fine(on) { /* 拍照的那一下，影子圖用大一點的 */ const n = on && W.q.shadow == 2048 && !W.lite && W.quality != 'low' ? 4096 : W.q.shadow; if (n != size) L.quality({ shadow: n }) },
    quality(q) { if (size != q.shadow) { size = q.shadow; sun.shadow.mapSize.set(size, size); sun.shadow.map?.dispose(); sun.shadow.map = null; rad = 0 } },
    apply() {
      const hr = sunH(hour); let i = 0; while (i < H.length - 2 && H[i + 1][0] <= hr) i++; const a = H[i], b = H[i + 1], t = clamp((hr - a[0]) / (b[0] - a[0]), 0, 1), f = ss(0, 1, t);
      sun.color.lerpColors(a[1], b[1], f); sun.intensity = lerp(a[2], b[2], f); hemi.color.lerpColors(a[3], b[3], f); hemi.groundColor.lerpColors(a[4], b[4], f); hemi.intensity = lerp(a[5], b[5], f);
      const m = sky.material.uniforms; m.uHor.value.lerpColors(a[6], b[6], f); m.uTop.value.lerpColors(a[7], b[7], f); L.night = lerp(a[8], b[8], f); L.exposure = lerp(a[9], b[9], f); L.dark.lerpVectors(a[10], b[10], f); L.lite.lerpVectors(a[11], b[11], f); if (mo) { /* 四季的光：晚上和看圖層時不變 */ const k = (1 - L.night) * (1 - u.uLayer.value), s = sun.color, h = hemi.color, q = j => 1 + (mo.sun[j] - 1) * k, g = j => 1 + (mo.sky[j] - 1) * k; s.r *= q(0); s.g *= q(1); s.b *= q(2); h.r *= g(0); h.g *= g(1); h.b *= g(2); const c = (t, v, w) => { t.r += (v[0] - t.r) * w; t.g += (v[1] - t.g) * w; t.b += (v[2] - t.b) * w }, w = mo.k * k * ss(6.6, 9, hr) * (1 - ss(15.6, 17.4, hr)); c(m.uTop.value, mo.top, w); c(m.uHor.value, mo.hor, w); for (const [v, d] of [[L.dark, mo.dark], [L.lite, mo.lite]]) { v.x += d[0] * k; v.y += d[1] * k; v.z += d[2] * k } } if (W.sky && W.wx) { L.night = Math.max(L.night, W.wx.dark * .45 * (1 - u.uLayer.value)); L.exposure *= 1 - W.wx.gloom * .05; W.sky.dome(m, L) } hemi.intensity *= 1 + .28 * (W.post?.eye || 0) * (1 - L.night); /* 站在街上：陰影裡的天光多一點 */ scene.fog.color.copy(m.uHor.value); u.uNight.value = L.night; u.uSky.value.copy(m.uTop.value).lerp(m.uHor.value, .45);
      const day = hr > 5.2 && hr < 18.95; let el, az; if (day) { const k = clamp((hr - 5.2) / 13.75, 0, 1); el = 6 + Math.sin(k * Math.PI) * 50 * (mo ? mo.el : 1); az = -52 + (k - .5) * 78 } else { el = 52; az = -38 } L.sunUp = day ? 1 : 0;
      if (u.uLayer.value > .5) el = Math.max(el, 38);
      const E = el * Math.PI / 180, A = az * Math.PI / 180; dir.set(Math.sin(A) * Math.cos(E), Math.sin(E), Math.cos(A) * Math.cos(E)); u.uSunDir.value.copy(dir); u.uSunCol.value.copy(sun.color).multiplyScalar(sun.intensity); m.uSun.value.copy(dir); m.uSunC.value.copy(sun.color).multiplyScalar((day ? sun.intensity * .3 : .12) * (1 - (W.wx?.gloom || 0)) ** 2); if (W.lux?.on) W.lux.light(L); W.sky?.dim(L); W.fest?.light(L); u.uSunCol.value.copy(sun.color).multiplyScalar(sun.intensity) },
    update(dt, speed) {
      if (eveOn || eve > 0) { eve = clamp(eve + dt * (eveOn ? .42 : -.3), 0, 1); const h = back < 4 ? back + 24 : back, d = eveH - h; hour = (h + d * ss(0, 1, eve) + 24) % 24; if (!eveOn && !eve) hour = back } else if (fixed === null && speed) { const n = W.mega?.show > .02 ? .62 /* 燈光秀：時間走慢一點 */ : hour > 20 || hour < 4.8 ? 1.7 : 1; hour = (hour + dt * .1 * (W.sun || .28) * n * (speed == 1 ? 1 : speed == 2 ? 1.5 : 2.2)) % 24 } L.apply();
      const c = W.cam.c; scene.fog.near = c.d * 1.25 + 260; scene.fog.far = c.d * 3.1 + 3600; if (u.uLayer.value > .5) scene.fog.near *= 1.3; const wet = Math.max(W.wx?.rain || 0, (W.wx?.snow || 0) * .45) * (1 - u.uLayer.value); if (wet) { scene.fog.near *= 1 - wet * .55; scene.fog.far *= 1 - wet * .46 } // 雨越大看得越近
      // 陰影：半徑分段取整、位置對齊貼圖格，移動時才不會閃
      const lx = W.lux?.on, e = W.cam.view /* 鏡頭讓路之後真正的遠近 */, near = W.cam.free && e.d < 70 && u.uLayer.value < .5 /* 貼近拍的時候，影子圖集中照顧鏡頭前面 */, want = near ? clamp(e.d * 1.6, 92, 112) : clamp(e.d * (.62 + .35 * (1 - ss(.45, 1.1, e.p))) * (lx ? 1.2 : 1), lx ? clamp((Math.sin(e.p) / Math.tan(Math.max(.07, e.p - W.cam.cam.fov * .0087)) - Math.cos(e.p)) * e.d * .95, 84, 150) /* 拉近又往下看時只照顧看得到的地方，影子才清楚 */ : 70, 1750) * clamp(W.cam.cam.aspect / 1.5, .8, 1.25), q = Math.pow(1.22, Math.ceil(Math.log(want) / Math.log(1.22))); const s = sun.shadow, k = s.camera;
      if (q != rad) { rad = q; k.left = k.bottom = -q; k.right = k.top = q; k.near = 10; k.far = 3400; k.updateProjectionMatrix(); s.bias = W.lux?.on ? -(.1 + q * .7 / size) / 3390 : -.00012 - q * 1.5e-7; s.normalBias = q * 2 / size * 1.1; s.radius = 1.6 }
      z.copy(dir); x.crossVectors(up, z).normalize(); y.crossVectors(z, x); const fw = .22 * rad; if (near) { const E = W.cam.cam.matrixWorld.elements, h = Math.hypot(E[8], E[10]) || 1, r = rad * .74 * Math.min(1, h * 1.3), P = W.cam.cam.position; p.set(P.x - E[8] / h * r, 0, P.z - E[10] / h * r) } else p.set(c.x - Math.sin(c.yaw) * fw, 0, c.z - Math.cos(c.yaw) * fw); const tx = q * 2 / size, a = Math.round(p.dot(x) / tx) * tx, b = Math.round(p.dot(y) / tx) * tx;
      p.set(0, 0, 0).addScaledVector(x, a).addScaledVector(y, b); const g = p.y / z.y; p.addScaledVector(z, -g); sun.target.position.copy(p); sun.position.copy(p).addScaledVector(z, 1700); sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
      if (frame++ % W.q.shadowEvery == 0 || W.cam.moving && frame % 2 == 0) W.renderer.shadowMap.needsUpdate = true }, dispose() { sky.geometry.dispose(); sky.material.dispose(); sun.dispose(); hemi.dispose() } };
  return L }

const EY = [.34, .05, .8, .34, 2.1, 1.7]; // 眼睛適應：想要的平均亮度（白天、晚上）、最多調暗（白天、晚上）、最多調亮（白天、晚上）
const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
export function createPost(W) {
  const R = W.renderer, q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene, qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); qs.add(q); q.frustumCulled = false; qs.matrixWorldAutoUpdate = false;
  const sm = (u, f, d) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: f, depthTest: false, depthWrite: false, defines: d || {} }), V2 = () => ({ value: new THREE.Vector2 }), T = () => ({ value: null }), hf = { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  let noDepth = false, a1 = null, a2 = null, main = null, h1 = null, h2 = null, b1 = null, b2 = null, mk = null, w = 0, h = 0, samples = -1;
  // 無效值（NaN、無限大）一律擋下：看位元判斷，手機晶片的快速運算才不會略過
  const OKC = 'bool bad(vec3 c){ uvec3 b=floatBitsToUint(c)&uvec3(0x7f800000u); return b.x==0x7f800000u||b.y==0x7f800000u||b.z==0x7f800000u; } vec3 okc(vec3 c){ return bad(c)?vec3(0.):c; } ';
  const G5 = 'c+=texture2D(t,v+o*1.3846)*.3162+texture2D(t,v-o*1.3846)*.3162+texture2D(t,v+o*3.2308)*.0703+texture2D(t,v-o*3.2308)*.0703;';
  const down = sm({ t: T(), px: V2() }, 'varying vec2 v; uniform sampler2D t; uniform vec2 px; ' + OKC + 'void main(){ vec3 c=okc(texture2D(t,v+px*vec2(-1.,-1.)).rgb)+okc(texture2D(t,v+px*vec2(1.,-1.)).rgb)+okc(texture2D(t,v+px*vec2(-1.,1.)).rgb)+okc(texture2D(t,v+px*vec2(1.,1.)).rgb); gl_FragColor=vec4(min(c*.25,vec3(30.)),1.); }');
  const bright = sm({ t: T(), px: V2(), k: { value: 1 } }, 'varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float k; ' + OKC + 'void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*px; vec3 s=min(okc(texture2D(t,v+o).rgb),vec3(8.)); float l=max(s.r,max(s.g,s.b)); c+=s*smoothstep(k,k*2.2,l); } gl_FragColor=vec4(c*.25,1.); }');
  const blur = sm({ t: T(), o: V2() }, `varying vec2 v; uniform sampler2D t; uniform vec2 o; void main(){ vec4 c=texture2D(t,v)*.2270; ${G5} gl_FragColor=c; }`);
  // 移軸：離焦點線越遠越糊
  const tilt = sm({ t: T(), o: V2(), uF: { value: .5 }, uA: { value: 1 } }, `varying vec2 v; uniform sampler2D t; uniform vec2 o; uniform float uF,uA; void main(){ float a=smoothstep(.22,.72,abs(v.y-uF))*uA*.72; vec4 c=vec4(0.); float s=0.; for(int i=-5;i<=5;i++){ float x=float(i), g=exp(-x*x*.09); c+=texture2D(t,v+o*x*a)*g; s+=g; } gl_FragColor=c/s; }`);
  // 拍照的景深：照深度決定每一點糊多少，在自己的模糊圈裡取樣；清楚的東西不會把顏色染到後面的模糊裡。uC＝對焦距離、強度、上限（半解析度像素）
  const COC = 'float coc(highp float z){ return min(abs(1.-uC.x/z)*uC.y,uC.z); }', LZ = 'highp float lz(vec2 q){ highp float z=texture2D(uD,q).x; return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); } ';
  const bokeh = sm({ t: T(), uD: T(), px: V2(), uNF: V2(), uC: { value: new THREE.Vector3 } }, `varying vec2 v; uniform sampler2D t; uniform highp sampler2D uD; uniform vec2 px,uNF; uniform vec3 uC; ${LZ}${COC}
    void main(){ highp float z=lz(v); float r=coc(z); vec3 c=texture2D(t,v).rgb; float w=1.; if(r>.35){ float a0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832; for(int i=0;i<NT;i++){ float q=sqrt((float(i)+.5)/float(NT))*r, a=float(i)*2.3999632+a0; vec2 p=v+vec2(cos(a),sin(a))*q*px; highp float zi=lz(p); float ri=coc(zi); if(zi>z) ri=min(ri,r*2.); float m=smoothstep(q-1.2,q+.6,ri); c+=texture2D(t,p).rgb*m; w+=m; } } gl_FragColor=vec4(c/w,1.); }`, { NT: 36 });
  // 環境遮蔽：從深度還原位置，周圍被擋住的地方（牆角、樹下、樓與樓之間）變暗。半解析度算，再沿深度模糊
  const ao = sm({ d: T(), px: V2(), uP: { value: new THREE.Vector4 }, uR: { value: 4 }, uNF: V2() }, `varying vec2 v; uniform highp sampler2D d; uniform vec2 px,uNF; uniform vec4 uP; uniform float uR;
    highp float lz(vec2 q){ highp float z=texture2D(d,q).x; return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); } vec3 pos(vec2 q){ /* 對準深度圖那一格的正中央：半解析度的取樣點剛好在兩格中間，不對準的話平面上會有淡淡的橫紋 */ highp vec2 n=vec2(textureSize(d,0)); q=(floor(q*n)+.5)/n; highp float z=lz(q); return vec3((q*2.-1.)*uP.xy*z,-z); }
    void main(){ highp float z=lz(v); if(z>uNF.y*.9){ gl_FragColor=vec4(1.,z,0.,1.); return; } vec3 p=pos(v); vec3 a=pos(v+vec2(px.x,0.))-p, b=p-pos(v-vec2(px.x,0.)), c=pos(v+vec2(0.,px.y))-p, e=p-pos(v-vec2(0.,px.y)); vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
      float r=clamp(uR/z*uP.z,3.*px.y,.16), h=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832, s=0.; for(int i=0;i<NS;i++){ float k=(float(i)+.5)/float(NS), t=h+k*14.4; vec2 o=vec2(cos(t)*uP.w,sin(t))*r*k; vec3 q=pos(v+o)-p; float l=dot(q,q), w=max(0.,1.-l/(uR*uR*2.2)); s+=w*max(0.,dot(q,n)-.012*z*.12-.03)/sqrt(l+.02); }
      gl_FragColor=vec4(clamp(1.-s*2.1/float(NS),0.,1.),z,0.,1.); }`, { NS: 10 });
  const aob = sm({ t: T(), o: V2() }, 'varying vec2 v; uniform highp sampler2D t; uniform vec2 o; void main(){ highp vec4 c=texture2D(t,v); float s=c.x*2., w=2.; for(int i=-3;i<=3;i++){ if(i==0) continue; highp vec4 q=texture2D(t,v+o*float(i)); float g=exp(-float(i*i)*.12)/(1.+abs(q.y-c.y)*60./c.y); s+=q.x*g; w+=g; } gl_FragColor=vec4(s/w,c.y,0.,1.); }');
  const fin = sm({ uV: T(), uAO: T(), uAk: { value: 1 }, t: T(), uH: T(), uB: T(), uM: T(), px: V2(), mpx: V2(), uTilt: { value: 0 }, uF: { value: .5 }, uBloom: { value: 0 }, uExp: { value: 1 }, uEy: T(), uEk: { value: new THREE.Vector4(0, .3, .7, 2) }, uSel: { value: 0 }, uNight: W.u.uNight, uGrade: { value: 1 }, uD: T(), uIV: { value: new THREE.Matrix4 }, uN: W.u.uNoise, uSD: W.u.uSunDir, uTime: W.u.uReal, uCl: { value: 0 }, uWx: W.u.uWx, uDk: { value: W.light.dark }, uLt: { value: W.light.lite }, uNF: V2(), uC: { value: new THREE.Vector3 }, uLa: { value: new THREE.Vector4(1, 1, 0, 0) }, uLs: { value: new THREE.Vector3 }, uLh: { value: new THREE.Vector3 }, uMV: { value: new THREE.Matrix4 }, uMC: { value: new THREE.Matrix4 }, uMB: { value: new THREE.Vector4 } }, `
    varying vec2 v; uniform sampler2D t,uH,uB,uM,uAO,uV; uniform float uAk; uniform vec3 uDk,uLt; uniform vec2 px,mpx; uniform sampler2D uEy; uniform vec4 uEk; uniform float uTilt,uF,uBloom,uExp,uSel,uNight,uGrade; ${OKC}
    uniform highp sampler2D uD; uniform highp mat4 uIV; uniform sampler2D uN; uniform vec3 uSD; uniform float uTime,uCl; uniform vec4 uWx;
    #ifdef PIC
    uniform vec2 uNF; uniform vec3 uC,uLs,uLh; uniform vec4 uLa; ${LZ}${COC}
    #endif
    #ifdef CAR
    // 開快車：路邊的東西沿著移動方向拉長。照深度算每一點上一格在哪裡；自己的車（uMC 換到車身座標，uMB 寬、高、長）不糊，也不會染到旁邊
    uniform highp mat4 uMV,uMC; uniform vec4 uMB; float mine(vec2 q){ highp vec4 p=uMC*vec4(q*2.-1.,texture2D(uD,q).x*2.-1.,1.); p.xyz/=p.w; return step(abs(p.x),uMB.x)*step(.035,p.y)*step(p.y,uMB.y)*step(abs(p.z),uMB.z); }
    vec3 sweep(vec3 c){ if(uMB.w<=0.||mine(v)>.5) return c; highp vec4 p=uMV*vec4(v*2.-1.,texture2D(uD,v).x*2.-1.,1.); if(p.w<=0.) return c; vec2 e=(v-p.xy/p.w*.5-.5)*uMB.w; float l=length(e); if(l<.0012) return c; e*=min(1.,.05/l); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), w=1.; for(int i=0;i<CAR;i++){ vec2 q=clamp(v+e*((float(i)+j)/float(CAR)-.5),vec2(.001),vec2(.999)); float m=1.-mine(q); c+=min(okc(texture2D(t,q).rgb),vec3(12.))*m; w+=m; } return c/w; }
    #endif
    vec3 tone(vec3 c){ // 中段保持原色，亮部柔順收斂
      float p=max(c.r,max(c.g,c.b)); float s=.70; if(p>s){ float d=1.-s, n=1.-d*d/(p+d-s); c*=n/p; float g=1.-1./(.18*(p-n)+1.); c=mix(c,vec3(n),g); } return c; }
    void main(){ vec3 c=texture2D(t,v).rgb; if(bad(c)){ vec3 o=texture2D(t,v+px).rgb; c=bad(o)?okc(texture2D(t,v-vec2(px.x,-px.y)).rgb):o; }
      #ifdef CAR
      c=sweep(c);
      #endif
      #ifdef AO
      float oc=texture2D(uAO,v).x; oc=mix(1.,oc,uAk); vec3 oT=mix(vec3(.10,.12,.20),vec3(1.),oc); oT=mix(oT,vec3(1.),clamp(max(c.r,max(c.g,c.b))-1.,0.,1.)); c*=oT;
      #endif
      vec3 cs=vec3(1.);
      #ifdef AO
      if(uCl>.01){ highp float dz=texture2D(uD,v).x; if(dz<.99999){ highp vec4 wp=uIV*vec4(v*2.-1.,dz*2.-1.,1.); wp.xyz/=wp.w; vec2 q=(wp.xz-uSD.xz/max(uSD.y,.2)*wp.y+vec2(uTime*5.,uTime*2.2))/1500.; float n=texture2D(uN,q).g*.62+texture2D(uN,q*2.7+.31).r*.38; cs=mix(vec3(1.),vec3(.70,.76,.87),smoothstep(.50,.64,n)*uCl); c*=cs; } }
      #endif
      #ifdef TILT
      float a=smoothstep(.24,.56,abs(v.y-uF))*uTilt; vec3 hc=texture2D(uH,v).rgb;
      #ifdef AO
      hc*=mix(vec3(1.),oT,.75)*cs;
      #endif
      c=mix(c,hc,clamp(a*1.6,0.,1.));
      #endif
      #ifdef PIC
      if(uC.y>0.){ float k=coc(lz(v)); vec3 hc=texture2D(uH,v).rgb;
      #ifdef AO
      hc*=mix(vec3(1.),oT,.75)*cs;
      #endif
      c=mix(c,hc,smoothstep(.3,1.5,k)); }
      #endif
      #ifdef VOL
      { vec4 a=texture2D(uV,v); c=c*a.a+a.rgb; }
      #endif
      #ifdef BLOOM
      c+=texture2D(uB,v).rgb*uBloom;
      #endif
      if(uEk.x>.001) c*=mix(1.,clamp(pow(uEk.y/max(texture2D(uEy,vec2(.5)).r,1e-3),.72),uEk.z,uEk.w),uEk.x)*mix(1.,smoothstep(-.02,.09,dot(c,vec3(.3,.59,.11))*uExp),uEk.x*uNight*.4*smoothstep(.03,.14,texture2D(uEy,vec2(.5)).r));
      c*=uExp; c=max(tone(c),0.); vec2 q=v-.5; c*=1.-dot(q,q)*.30*uGrade;
      #ifdef SEL
      float m0=texture2D(uM,v).r, m=0., g=0.; for(int i=0;i<12;i++){ float n=float(i)*.5236; vec2 o=vec2(cos(n),sin(n)); m=max(m,texture2D(uM,v+o*mpx*2.2).r); g+=texture2D(uM,v+o*mpx*6.).r; } g/=12.;
      c=mix(c,vec3(1.,.86,.25),clamp((m-m0)*1.2+g*(1.-m0)*.5,0.,1.)*uSel);
      #endif
      c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
      { float l=dot(c,vec3(.3,.59,.11)), sa=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)); c=mix(c,c*c*(3.-2.*c),.13*uGrade); c+=.035*c*(1.-c)*4.*(1.-l)*uGrade; c=mix(vec3(l),c,1.+uGrade*mix(.12,.34*(1.-smoothstep(.1,.75,sa)),1.-uNight*.7)); c+=(uDk*(1.-l)*(1.-l)+uLt*l)*uGrade*(1.-uWx.z); if(uWx.z>.004){ float g=uWx.z*uGrade; vec3 k=mix(vec3(l),c,1.-.34*g*(1.-.5*uNight)); c=mix(c,k*mix(vec3(1.),vec3(.955,1.,1.055),g)+vec3(-.006,.0,.012)*g,1.); } c=clamp(c,0.,1.); }
      #ifdef PIC
      { float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,uLa.x); c=(c-.5)*uLa.y+.5; c+=uLs*(1.-l)*(1.-l)+uLh*l; c=mix(c,vec3(.93,.95,.97),uLa.z*(1.-l)); c+=(fract(sin(dot(gl_FragCoord.xy+fract(uTime)*91.,vec2(27.16,91.7)))*24634.6)-.5)*uLa.w*(1.1-l); c=clamp(c,0.,1.); }
      #endif
      float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5); gl_FragColor=vec4(c+(n-.5)/255.,1.); }`);
  // 眼睛適應：在街上時，看畫面平均多亮，陰影裡調亮、路燈下調暗。平均值存在 1×1 的圖裡，慢慢跟上，不用從顯示晶片讀回來
  const eye = sm({ t: T(), o: T(), r: { value: 1 } }, `varying vec2 v; uniform sampler2D t,o; uniform float r; ${OKC}
    void main(){ float s=0., w=0.; for(int i=0;i<14;i++) for(int j=0;j<9;j++){ vec2 p=(vec2(float(i),float(j))+.5)/vec2(14.,9.); float k=(1.-.75*smoothstep(.5,.85,p.y))*(1.-.5*abs(p.x-.5)); vec3 c=min(okc(texture2D(t,p).rgb),vec3(3.)); s+=k*log(dot(c,vec3(.3,.59,.11))+.004); w+=k; }
      float a=exp(s/w), b=texture2D(o,vec2(.5)).r; gl_FragColor=vec4(b>1e-4&&b<100.?mix(b,a,r):a,0.,0.,1.); }`); let e1 = null, e2 = null, ek = 0, et = 0;
  // 開關的組合固定照同一個順序寫，同一種組合才會用到同一支程式
  const KEYS = ['AO', 'TILT', 'BLOOM', 'SEL', 'VOL', 'PIC', 'CAR'], nt = () => W.quality == 'low' ? 5 : W.quality == 'mid' ? 7 : 10, defs = (o, force) => { if (!force && KEYS.every(k => !!o[k] == !!fin.defines[k]) && (!o.CAR || fin.defines.CAR == nt())) return; const d = {}; for (const k of KEYS) if (o[k]) d[k] = k == 'CAR' ? nt() : 1; fin.defines = d; fin.needsUpdate = true };
  const pass = (m, to) => { q.material = m; R.setRenderTarget(to); R.render(qs, qc) }, free = () => { main?.depthTexture?.dispose(); for (const t of [main, h1, h2, b1, b2, mk, a1, a2, e1, e2]) t?.dispose(); e1 = e2 = a1 = a2 = main = h1 = h2 = b1 = b2 = mk = null };
  const vp = new THREE.Matrix4, vp0 = new THREE.Matrix4; let t0 = 0; // 上一格的鏡頭和時間
  const mask = new THREE.MeshBasicMaterial({ color: '#fff', fog: false, side: THREE.DoubleSide }), ms = new THREE.Scene; mask.toneMapped = false;
  return { ey: EY, get eye() { return ek }, sel: null, tilt: true, mask, ms, pic: null, // pic：拍照時的 { z 對焦距離, a 模糊半徑占畫面高的比例, la, ls, lh 濾鏡, fine }
    // 要先編好的程式：[第一張畫面就要的, 選房子與開圖層才要的]
    warm(one, hdr) { const on = !!W.lux?.on, ok = !!W.q.ao && !noDepth, go = (m, to = hdr) => { q.material = m; one(q, qs, to, qc) }, A = [], mix = (TILT, SEL, CAR) => () => { const old = fin.defines; defs({ AO: ok, TILT, BLOOM: W.q.bloom, SEL, VOL: !!W.lux?.on, CAR }, 1); go(fin, null); fin.defines = old };
      if (ok) A.push(() => { ao.defines.NS = W.q.ao; go(ao) }, () => go(aob)); A.push(() => go(eye)); if (W.q.tilt) A.push(() => go(tilt)); if (W.q.tilt && !on) A.push(() => go(down)); if (W.q.bloom && !on) A.push(() => go(bright), () => go(blur)); A.push(mix(W.q.tilt && this.tilt, 0));
      return [A, [mix(W.q.tilt && this.tilt, 1), ...W.q.tilt ? [mix(!this.tilt, 0), mix(!this.tilt, 1)] : [], ...noDepth ? [] : [mix(false, 0, 1)], () => one({ isMesh: true, geometry: q.geometry, material: mask }, ms)]] },
    resize(W2, H2, s) { if (W2 == w && H2 == h && s == samples) return; w = W2; h = H2; samples = s; free(); main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: s, generateMipmaps: false }); if (noDepth) return; const dt = main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter; const gl = R.getContext(); R.setRenderTarget(main); const bad = gl.checkFramebufferStatus(gl.FRAMEBUFFER) != gl.FRAMEBUFFER_COMPLETE; R.setRenderTarget(null); if (bad && !gl.isContextLost()) { noDepth = true; w = 0; this.resize(W2, H2, s) } }, // 有些顯示晶片不支援可讀的深度圖：退回沒有角落陰影的畫法,
    render(scene, cam) {
      const pic = this.pic && main.depthTexture ? this.pic : null, p = !pic && this.tilt && W.q.tilt, b = W.q.bloom, ok = W.q.ao && !W.noAO && !!main.depthTexture, lx = W.lux?.on && main.depthTexture ? W.lux : null, U0 = W.u.uCar.value, car = !pic && U0.x > .02 && !!main.depthTexture && !W.noAO && (!lx || lx.cut < 2) && !W.walk.calm ? W.walk.my : null; defs({ AO: ok, TILT: p, BLOOM: b, SEL: this.sel, VOL: lx && lx.cut < 2, PIC: pic, CAR: car });
      lx?.before(cam); R.setRenderTarget(main); R.clear(); R.render(scene, cam); const au = R.autoClear, sa = R.shadowMap.needsUpdate; R.autoClear = false; R.shadowMap.needsUpdate = false; const f = fin.uniforms, z = W.cam.c.d; if (lx) { lx.after(main, cam); f.uV.value = lx.vol }
      if (ok) { const aw = Math.max(8, w >> 1), ah = Math.max(8, h >> 1); if (!a1) { a1 = new THREE.WebGLRenderTarget(aw, ah, hf); a2 = new THREE.WebGLRenderTarget(aw, ah, hf) } const U = ao.uniforms, ty = Math.tan(cam.fov * Math.PI / 360) / cam.zoom; if (ao.defines.NS != W.q.ao) { ao.defines.NS = W.q.ao; ao.needsUpdate = true } U.d.value = main.depthTexture; U.px.value.set(1 / aw, 1 / ah); U.uNF.value.set(cam.near, cam.far); U.uP.value.set(ty * w / h, ty, .5 / ty, h / w); U.uR.value = clamp(z * .032, 1.7, 24); pass(ao, a1);
        for (const [s, o, x, y] of [[a1, a2, 1 / aw, 0], [a2, a1, 0, 1 / ah]]) { aob.uniforms.t.value = s.texture; aob.uniforms.o.value.set(x, y); pass(aob, o) } f.uAO.value = a1.texture; f.uAk.value = lerp(1, .7, W.light.night) * (1 - W.u.uLayer.value * .35) }
      { const on = (W.walk?.live || W.cam.free && z < 70) && W.u.uLayer.value < .5, dt = clamp(W.u.uReal.value - et, 0, .2), n = W.light.night; et = W.u.uReal.value; ek = clamp(ek + (on ? 1 : -1) * dt * 1.5, 0, 1); if (ek) { const first = !e1; if (first) { const o = { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }; e1 = new THREE.WebGLRenderTarget(1, 1, o); e2 = new THREE.WebGLRenderTarget(1, 1, o) } const U = eye.uniforms; U.t.value = main.texture; U.o.value = e2.texture; U.r.value = first || ek < .1 ? 1 : 1 - Math.exp(-dt * 2.2); pass(eye, e1); [e1, e2] = [e2, e1]; f.uEy.value = e2.texture } f.uEk.value.set(ek * ek * (3 - 2 * ek), lerp(EY[0], EY[1], n), lerp(EY[2], EY[3], n), lerp(EY[4], EY[5], n)) }
      if (p) { const hw = w >> 1, hh = h >> 1; if (!h1) { h1 = new THREE.WebGLRenderTarget(hw, hh, hf); h2 = new THREE.WebGLRenderTarget(hw, hh, hf) } const a = clamp(1.2 - Math.log(z / 60) / Math.log(18), .06, 1); if (!lx) { down.uniforms.t.value = main.texture; down.uniforms.px.value.set(.5 / w, .5 / h); pass(down, h1) }
        const r = hh / 400 * .8 * a; tilt.uniforms.uF.value = f.uF.value = .47; tilt.uniforms.t.value = lx ? lx.half : h1.texture; tilt.uniforms.o.value.set(r / hw, 0); pass(tilt, h2); tilt.uniforms.t.value = h2.texture; tilt.uniforms.o.value.set(0, r / hh); pass(tilt, h1); f.uH.value = h1.texture; f.uTilt.value = Math.min(1, a * 1.5) }
      if (pic) { const hw = w >> 1, hh = h >> 1, A = pic.a * hh; f.uNF.value.set(cam.near, cam.far); f.uC.value.set(pic.z, A, Math.min(A * 1.4, hh * .045)); f.uLa.value.set(...pic.la); f.uLs.value.set(...pic.ls); f.uLh.value.set(...pic.lh); if (A > 0) { if (!h1) { h1 = new THREE.WebGLRenderTarget(hw, hh, hf); h2 = new THREE.WebGLRenderTarget(hw, hh, hf) } if (!lx) { down.uniforms.t.value = main.texture; down.uniforms.px.value.set(.5 / w, .5 / h); pass(down, h1) } const U = bokeh.uniforms, n = pic.fine ? 140 : W.q.tilt ? 48 : 28; if (bokeh.defines.NT != n) { bokeh.defines.NT = n; bokeh.needsUpdate = true } U.t.value = lx ? lx.half : h1.texture; U.uD.value = main.depthTexture; U.px.value.set(1 / hw, 1 / hh); U.uNF.value.copy(f.uNF.value); U.uC.value.copy(f.uC.value); pass(bokeh, h2); f.uH.value = h2.texture } }
      if (b && lx) { f.uB.value = lx.bloom; f.uBloom.value = lx.glow } else if (b) { const bw = Math.max(8, w >> 2), bh = Math.max(8, h >> 2); if (!b1) { b1 = new THREE.WebGLRenderTarget(bw, bh, hf); b2 = new THREE.WebGLRenderTarget(bw, bh, hf) } bright.uniforms.t.value = main.texture; bright.uniforms.px.value.set(1 / w, 1 / h); bright.uniforms.k.value = lerp(1.25, .62, W.light.night); pass(bright, b1);
        for (const s of [1, 2]) { blur.uniforms.t.value = b1.texture; blur.uniforms.o.value.set(s / bw, 0); pass(blur, b2); blur.uniforms.t.value = b2.texture; blur.uniforms.o.value.set(0, s / bh); pass(blur, b1) } f.uB.value = b1.texture; f.uBloom.value = lerp(.22, .85, W.light.night) * (1 - W.u.uLayer.value * .7) }
      if (this.sel) { const mw = w >> 1, mh = h >> 1; if (!mk) mk = new THREE.WebGLRenderTarget(mw, mh, { depthBuffer: false }); R.setRenderTarget(mk); R.setClearColor(0, 1); R.clear(); if (ms.children.length) R.render(ms, cam); R.setClearColor(0, 0); f.uM.value = mk.texture; f.mpx.value.set(.5 / mw, .5 / mh); f.uSel.value = .8 + .2 * Math.sin(W.u.uTime.value * 4) }
      { const t = W.u.uReal.value, dt = t - t0; t0 = t; vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); if (car) { f.uIV.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); f.uMV.value.multiplyMatrices(vp0, f.uIV.value); f.uMC.value.copy(car.M).invert().multiply(f.uIV.value); const b = car.box; f.uMB.value.set(b[0], b[1], b[2], dt > .001 && dt < .2 ? Math.min(1, .013 / dt) * U0.x * clamp((Math.abs(car.pv) - 4) / 9, 0, 1) : 0) } vp0.copy(vp) }
      f.uD.value = ok || pic || car ? main.depthTexture : null; f.uIV.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); f.uCl.value = lx ? 0 : (1 - (W.wx?.gloom || 0)) * (1 - W.light.night) * (1 - W.u.uLayer.value) * W.light.sunUp * .62; f.t.value = main.texture; f.px.value.set(1.5 / w, 1.5 / h); f.uExp.value = W.light.exposure * (1 - .10 * U0.x * W.light.night); pass(fin, null); R.autoClear = au; R.shadowMap.needsUpdate = sa },
    dispose() { free(); for (const m of [down, bright, blur, tilt, bokeh, fin, mask, ao, aob, eye]) m.dispose(); q.geometry.dispose() } } }
