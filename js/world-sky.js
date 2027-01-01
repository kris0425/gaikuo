// 天氣的樣子：天色變暗、雨絲、閃電、路面積水、雨傘。規則（什麼時候下雨）在 sim-sky.js，這裡只負責畫。
// 所有材質共用兩組數字：uWx＝濕、雨、陰、閃光；uWind＝風向兩軸、風力、雨的時間。晴天全是 0，材質裡的判斷式直接跳過，不多花力氣。
import * as THREE from 'three';
import { clamp, lerp, ss, Geo, SIGL } from './world-util.js';
import { husk } from './world-warm.js';
import { SKY } from './sim-sky.js';
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const DROPS = { low: 1700, mid: 3400, high: 5600, ultra: 7600 }, DIR = [.95, .31], HOLD = 7;
// 陰天的天色：[白天地平線, 白天天頂, 夜裡地平線, 夜裡天頂]，暴雨再暗一級
const C = c => new THREE.Color(c), GREY = [C('#c3ccd2'), C('#8f9ca8'), C('#1b2231'), C('#0c111b')], DARK = [C('#8a959d'), C('#525e69'), C('#151a26'), C('#080b13')], AMB = [C('#c4cdd6'), C('#8f9089'), C('#46587e'), C('#2a2d3c')];

export function createSky(W) {
  const { scene, u } = W, own = [], X = u.uWx.value, V = u.uWind.value, tc = C('#000'), td = C('#000'); let mode = 'auto', kind = 'clear', held = 99, first = true, bT = 6, flash = 0, pulse = [], bolt = 0;
  const s = W.wx = { snow: 0, cover: 0, rain: 0, wet: 0, gloom: 0, gust: .1, dark: 0, get kind() { return kind }, get mode() { return mode }, get flash() { return flash } };
  /* —— 雨絲：一箱跟著鏡頭走的雨，箱子大小隨遠近調整；每一絲在螢幕上固定約一個像素寬 —— */
  const quad = () => { const g = new THREE.InstancedBufferGeometry; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g };
  const LINE = 'vec4 seg(vec3 a,vec3 b,vec2 q,float w){ vec4 A=projectionMatrix*viewMatrix*vec4(a,1.), B=projectionMatrix*viewMatrix*vec4(b,1.); if(A.w<1.||B.w<1.) return vec4(2.,2.,2.,1.); vec2 d=(B.xy/B.w-A.xy/A.w)*uRes; float l=length(d); d=l>1e-4?d/l:vec2(0.,1.); vec4 P=mix(A,B,q.y); P.xy+=vec2(-d.y,d.x)*q.x*w/uRes*2.*P.w; return P; }';
  const cap = DROPS.ultra, g = quad(), aR = new Float32Array(cap * 4); for (let i = 0; i < aR.length; i++) aR[i] = Math.random(); g.setAttribute('aR', new THREE.InstancedBufferAttribute(aR, 4)); g.instanceCount = 0;
  const box = { value: new THREE.Vector4(0, 0, 0, 100) }, fall = { value: new THREE.Vector3 }, lean = { value: new THREE.Vector3(0, -1, 0) }, res = { value: new THREE.Vector2(1, 1) }, px = { value: 1 }, tint = { value: C('#fff') };
  const rm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uBox: box, uFall: fall, uLean: lean, uRes: res, uPx: px, uTint: tint, uWx: u.uWx, uLM: u.uLM, uNight: u.uNight, uLayer: u.uLayer },
    vertexShader: `attribute vec4 aR; uniform vec4 uBox,uWx; uniform vec3 uFall,uLean,uTint; uniform vec2 uRes; uniform float uPx,uNight,uLayer; uniform sampler2D uLM; varying vec4 vC; varying vec2 vQ; ${LINE}
      void main(){ float S=uBox.w; vec3 q=fract(aR.xyz+uFall-uBox.xyz/S), p=uBox.xyz+(q-.5)*S; float len=S*(.007+.011*aR.w); vQ=position.xy; float dc=length(p-cameraPosition)/S; vec2 e=min(q.xz,1.-q.xz);
        float a=(.20+.26*aR.w)*smoothstep(.10,.34,dc)*smoothstep(0.,.08,min(e.x,e.y))*step(0.,p.y)*(1.-uLayer); vec3 l=textureLod(uLM,p.xz/2048.+.5,0.).rgb*uNight*exp(-max(p.y,0.)*.06); vC=vec4(uTint*(1.+uWx.w*.8)+l*1.1,min(1.,a*(1.+max(l.r,l.g)*1.4)));
        gl_Position=seg(p,p-uLean*len,position.xy,uPx*(.6+.55*aR.w)); if(p.y<0.) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: 'varying vec4 vC; varying vec2 vQ; void main(){ float a=vC.a*(1.-vQ.x*vQ.x)*smoothstep(0.,.35,vQ.y)*smoothstep(1.,.55,vQ.y); gl_FragColor=vec4(vC.rgb,a); }' });
  const rain = new THREE.Mesh(g, rm); rain.frustumCulled = false; rain.renderOrder = 30; rain.visible = false; scene.add(rain); own.push(g, rm);
  /* —— 飄雪：跟雨同一箱亂數，換成圓圓的雪花，邊落邊晃 —— */
  const fg = quad(), fbox = { value: new THREE.Vector4(0, 0, 0, 100) }, ffall = { value: new THREE.Vector3 }, ftint = { value: C('#fff') }; fg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); fg.setAttribute('aR', g.getAttribute('aR')); fg.instanceCount = 0;
  const fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uBox: fbox, uFall: ffall, uTint: ftint, uTime: u.uReal, uLM: u.uLM, uNight: u.uNight, uLayer: u.uLayer },
    vertexShader: `attribute vec4 aR; uniform vec4 uBox; uniform vec3 uFall,uTint; uniform float uTime,uNight,uLayer; uniform sampler2D uLM; varying vec4 vC; varying vec2 vQ;
      void main(){ float S=uBox.w, m=3.+floor(aR.w*2.99), w=aR.w*43.; vec3 q=fract(aR.xyz+vec3(uFall.x,uFall.y*m,uFall.z)-uBox.xyz/S), p=uBox.xyz+(q-.5)*S; p.xz+=vec2(sin(uTime*(.6+aR.x*.7)+w),cos(uTime*(.5+aR.z*.7)+w*1.7))*S*.007; vQ=position.xy; float dc=length(p-cameraPosition)/S; vec2 e=min(q.xz,1.-q.xz);
        float a=(.50+.45*aR.x)*smoothstep(.05,.24,dc)*smoothstep(0.,.08,min(min(e.x,e.y),min(q.y,1.-q.y)))*step(0.,p.y)*(1.-uLayer); vec3 l=textureLod(uLM,p.xz/2048.+.5,0.).rgb*uNight*exp(-max(p.y,0.)*.06); vC=vec4(uTint+l*1.2,min(1.,a));
        vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*S*(.0009+.0013*fract(aR.w*7.3)); gl_Position=projectionMatrix*v; if(p.y<0.) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: 'varying vec4 vC; varying vec2 vQ; void main(){ float r=length(vQ); if(r>1.) discard; gl_FragColor=vec4(vC.rgb,vC.a*smoothstep(1.,.3,r)); }' });
  const flakes = new THREE.Mesh(fg, fm); flakes.frustumCulled = false; flakes.renderOrder = 30; flakes.visible = false; scene.add(flakes); own.push(fg, fm);
  /* —— 閃電：從雲裡劈下來的折線，旁邊帶幾條分岔 —— */
  const BN = 96, bg = quad(), bA = new THREE.InstancedBufferAttribute(new Float32Array(BN * 4), 4), bB = new THREE.InstancedBufferAttribute(new Float32Array(BN * 3), 3); bg.setAttribute('aA', bA); bg.setAttribute('aB', bB); bg.instanceCount = 0;
  const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uRes: res, uPx: px, uA: { value: 0 } }, vertexShader: `attribute vec4 aA; attribute vec3 aB; uniform vec2 uRes; uniform float uPx; varying float vX,vW; ${LINE} void main(){ vX=position.x; vW=aA.w; gl_Position=seg(aA.xyz,aB,position.xy,uPx*(4.+14.*aA.w)); }`, fragmentShader: 'uniform float uA; varying float vX,vW; void main(){ float r=abs(vX); float k=smoothstep(.20,.04,r)*9.+exp(-r*r*7.)*.8*(1.-r); gl_FragColor=vec4(vec3(.74,.82,1.)*k*uA*(.35+.65*vW),1.); }' });
  const bmesh = new THREE.Mesh(bg, bm); bmesh.frustumCulled = false; bmesh.renderOrder = 31; bmesh.visible = false; scene.add(bmesh); own.push(bg, bm);
  function strike() {
    const c = W.cam.c, R = Math.random, cam = W.cam.cam, v = new THREE.Vector3; let n = 0, x = 0, z = 0, y0 = 0, d = 0;
    // 劈在畫面裡看得到的地方；附近有高樓就劈在樓頂的避雷針上（只是畫面，不會受損）
    const seen = (X, Y, Z) => { v.set(X, Y, Z).project(cam); return Math.abs(v.x) < .88 && v.y > -.6 && v.y < .3 && v.z < 1 };
    for (let i = 0; i < 14; i++) { const a = c.yaw + Math.PI + (R() - .5) * 1.7; d = c.d * (.9 - i * .05) * (.35 + R() * .8); x = c.x + Math.sin(a) * d; z = c.z + Math.cos(a) * d; y0 = Math.max(0, W.groundY?.(x, z) || 0); if (seen(x, y0, z)) break }
    if (R() < .7 && W.build) { let top = 26; for (const o of W.build.map.values()) { const h = o.m.h; if (h > top && o.b.progress >= 1 && Math.hypot(o.c[0] - x, o.c[1] - z) < c.d * .35 && seen(o.c[0], h, o.c[1])) { top = h; x = o.c[0]; z = o.c[1]; y0 = h + 3 } } }
    const H = clamp(c.d * .9, 320, 900);
    const path = (x, y, z, X, Y, Z, k, w, deep) => { let p = [x, y, z]; for (let i = 1; i <= k && n < BN; i++) { const t = i / k, j = (1 - t) * (y - Y) * .07 + 2, q = i == k ? [X, Y, Z] : [lerp(x, X, t) + (R() - .5) * j * 2, lerp(y, Y, t) + (R() - .5) * j * .6, lerp(z, Z, t) + (R() - .5) * j * 2]; bA.array.set([...p, w * (1 - t * .35)], n * 4); bB.array.set(q, n++ * 3); if (deep && R() < .17) { const l = (y - Y) * (.12 + R() * .2), e = R() * 6.28; path(...q, q[0] + Math.cos(e) * l, q[1] - l * .9, q[2] + Math.sin(e) * l, 7, w * .35, 0) } p = q } };
    path(x + (R() - .5) * 160, y0 + H, z + (R() - .5) * 160, x, y0, z, 30, 1, 1); bg.instanceCount = n; bA.needsUpdate = bB.needsUpdate = true; bolt = 1; pulse = [[0, 1], [.17, .55]]; W.wx.onBolt?.(clamp(d / 700, .3, 2.4), clamp(1.15 - d / 1800, .35, 1)) }
  /* —— 夜裡濕路面上的燈影：每盞路燈、號誌、車燈各一道，朝看的人這邊拉長 —— */
  const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uWx: u.uWx, uWind: u.uWind, uNight: u.uNight, uTime: u.uTime, uLayer: u.uLayer, uNoise: u.uNoise, uPw: { value: .001 } },
    vertexShader: `attribute vec4 aL,aK; uniform vec4 uWx; uniform float uNight,uTime,uLayer,uPw; varying vec2 vQ,vP; varying vec3 vC; varying float vH;
      void main(){ vec3 L=aL.xyz, col=aK.rgb; float on=uNight; if(aK.w>1.5&&aK.w<2.5){ float st=0.; ${SIGL('aK.x')} L.xz+=vec2(cos(aK.y),-sin(aK.y))*st*.6; col=st>.5?vec3(.08,.95,.40):st>-.5?vec3(1.,.60,.06):vec3(1.2,.10,.06); on=.35+.65*uNight; } if(aK.w>2.5) col*=step(.5,fract(uTime*2.2));
        float g=aL.w, h=max(L.y-g,.3), H=max(cameraPosition.y-g,1.), wt=uWx.x;
        #ifdef SEA
        wt=.95;
        #endif
         vec2 d=cameraPosition.xz-L.xz; float D=max(length(d),.01); vec2 e=d/D, n=vec2(-e.y,e.x); float s=D*h/(h+H), sa=h/sqrt(s*s+h*h), len=.8+.50*h/max(sa,.2), w=.30+.05*h;
        #ifdef SEA
        len=1.5+.8*h/max(sa,.2); w=.42+.05*h;
        #endif
         vQ=vec2(position.x,position.y*2.-1.);
        float far=length(cameraPosition-vec3(L.x,g,L.z)), w1=max(w,far*uPw*.9); float o0=-min(len,s*.9+.2), o1=len, o=vQ.y<0.?o0:o1;
         /* 靠近的那一端會跑到鏡頭後面：沿著燈影滑回鏡頭前面，整片都在後面才不畫。只丟掉後面那兩個角的話，剩下的會被扯成一片斜掛在半空的白光 */
         float z0=(viewMatrix*vec4(L.x+e.x*s,g+.06,L.z+e.y*s,1.)).z, dz=(viewMatrix*vec4(e.x,0.,e.y,0.)).z, lim=-1.-abs((viewMatrix*vec4(n.x,0.,n.y,0.)).z)*w1, zA=z0+dz*o0, zB=z0+dz*o1; bool gone=zA>lim&&zB>lim||cameraPosition.y<g+.25; /* 高架橋上的燈影：人在橋下就看不到 */ if(!gone&&z0+dz*o>lim){ o=(lim-z0)/dz; vQ.y=(o-o0)/(o1-o0)*2.-1.; }
         vP=L.xz+e*(s+o)+n*w1*vQ.x; vH=cameraPosition.y-g; float k=wt*on*(1.-uLayer)*(.32+.68*(1.-sa))*(1.-smoothstep(700.,1900.,far))*w/w1; vC=col*k;
        vec4 mv=viewMatrix*vec4(vP.x,g+.06,vP.y,1.); gl_Position=projectionMatrix*mv; vec4 q=projectionMatrix*vec4(mv.xyz*(1.-min(.5,.6/max(far,1.))),1.); gl_Position.z=q.z/max(q.w,.001)*gl_Position.w; if(k<.004||gone) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `varying vec2 vQ,vP; varying vec3 vC; varying float vH; uniform sampler2D uNoise; uniform vec4 uWind; uniform float uTime; void main(){ float n=texture2D(uNoise,vP*.13+vec2(uWind.w*.045,-uWind.w*.03)).b-.5, m=texture2D(uNoise,vP*.033).g, x=vQ.x+n*.8, a=exp(-x*x*6.)*smoothstep(1.,.6,abs(vQ.x))*smoothstep(1.,.1,abs(vQ.y))*(.45+.75*exp(-vQ.y*vQ.y*9.))*(.45+smoothstep(.36,.62,m))*smoothstep(3.,17.,length(vec3(cameraPosition.xz-vP,vH))); /* 腳邊的淡掉，不然整片路面發白 */
        #ifdef SEA
        float r1=texture2D(uNoise,vec2(vP.x*.05+vP.y*.31,vP.y*.05-vP.x*.31)+uTime*vec2(.021,.013)).b, r2=texture2D(uNoise,vP*.21-uTime*vec2(.017,.024)).g; a*=.25+1.9*smoothstep(.42,.66,r1*.6+r2*.4);
        #endif
        gl_FragColor=vec4(vC*a*1.15,1.); }` }); own.push(sm);
  const track = (cap, mt = sm) => { const g = quad(), a = ['aL', 'aK'].map(n => { const t = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, t); return t }), m = new THREE.Mesh(g, mt); g.instanceCount = 0; m.frustumCulled = false; m.renderOrder = 14; m.visible = false; scene.add(m); own.push(g); return { m, n: 0, add(x, y, z, gy, r, gg, b, k) { if (this.n >= cap) return; const i = this.n++ * 4, A = a[0].array, B = a[1].array; A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = gy; B[i] = r; B[i + 1] = gg; B[i + 2] = b; B[i + 3] = k }, end() { g.instanceCount = this.n; m.visible = this.n > 0; for (const t of a) { t.clearUpdateRanges(); t.addUpdateRange(0, this.n * 4); t.needsUpdate = true } } } };
  const post = track(7000), cars = track(3000), sw = sm.clone(); sw.uniforms = { ...sm.uniforms }; sw.defines = { SEA: 1 }; own.push(sw); const sea = track(1600, sw); /* 水邊的燈在水面上的倒影 */ let pv = -1, shine = false;
  function posts() { pv = W.roads.ver * 1e4 + W.mega.bank.ver; post.n = sea.n = 0; for (const [x, y, z, k, g] of W.mega.bank.heads) { post.add(x, y, z, g, k[0], k[1], k[2], 0); sea.add(x, y, z, W.shore.WY + .02, k[0], k[1], k[2], 0) } for (const c of W.roads.chunks.values()) { for (const [x, y, z, k, g, w] of c.heads) { post.add(x, y, z, g, k[0], k[1], k[2], 0); if (w) sea.add(x, y, z, W.shore.WY + .02, k[0], k[1], k[2], 0) } for (const [x, y, z, k] of c.leds) sea.add(x, y, z, W.shore.WY + .02, k[0], k[1], k[2], 0); if (c.sig) for (const s of c.sig) { const a = s[3] * Math.PI / 2, o = W.signalHead || [2.9, 5.68, .34]; post.add(s[0] + o[0] * Math.cos(a) + o[2] * Math.sin(a), s[1] + o[1], s[2] - o[0] * Math.sin(a) + o[2] * Math.cos(a), s[1], W.sigPhase(s[4], s[5]) + (s[3] & 1 ? 1 : 0), a, 0, 2) } } sea.end(); post.end() }
  /* —— 雨傘 —— */
  let umb = null; function umbrella() { if (umb) return umb; const G = new Geo, K = 8, R0 = .60, top = 2.17; G.color('#ffffff'); const rim = [], mid = [], apex = G.v(0, top, 0, 0, 1, 0); for (let i = 0; i < K; i++) { const a = i / K * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), e = i % 2 ? .97 : 1; mid.push(G.v(c * R0 * .6, top - .07, n * R0 * .6, c * .35, .94, n * .35)); rim.push(G.v(c * R0 * e, top - .24, n * R0 * e, c * .7, .7, n * .7)) } for (let i = 0; i < K; i++) { const j = (i + 1) % K; G.tri(apex, mid[j], mid[i]); G.tri(mid[i], mid[j], rim[j]); G.tri(mid[i], rim[j], rim[i]) } G.color('#5a5f66').cyl(0, 1.12, 0, .012, .012, 1.03, 4, false); const g = G.build(), m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); own.push(g, m); const n = 460; umb = new THREE.InstancedMesh(g, m, n); umb.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); umb.instanceMatrix.setUsage(THREE.DynamicDrawUsage); umb.instanceColor.setUsage(THREE.DynamicDrawUsage); umb.count = 0; umb.visible = false; umb.frustumCulled = false; umb.castShadow = true; umb.receiveShadow = true; scene.add(umb); own.push(umb); return umb }
  const api = {
    warm: () => { umbrella(); return [husk(rm), husk(fm), husk(bm), husk(umb.material, { inst: 1, color: 1, cast: 1 }), husk(sm), husk(sw)] }, get shine() { return shine }, cars,
    set(m) { mode = m || 'auto'; held = 99 }, get umb() { return umbrella() },
    // 天色：由光線模組在算完時刻之後呼叫
    dome(m, L) { const g = s.gloom * (1 - u.uLayer.value * .8); if (g < .004) return; const n = L.night, k = ss(.72, 1, s.gloom), mix = (i, j, out) => out.lerpColors(tc.lerpColors(GREY[i], DARK[i], k), td.lerpColors(GREY[j], DARK[j], k), n); mix(0, 2, out).multiplyScalar(1); m.uHor.value.lerp(out, g * .94); mix(1, 3, out); m.uTop.value.lerp(out, g * .96); if (flash > .01) { m.uHor.value.lerp(WHITE, flash * .28); m.uTop.value.lerp(WHITE, flash * .22) } },
    dim(L) { const g = s.gloom * (1 - u.uLayer.value * .8), n = L.night; if (g < .004) return; const { sun, hemi } = L; sun.color.lerp(NEU, g * .9 * (1 - n)); sun.intensity *= 1 - g * lerp(.82, .5, n); hemi.intensity *= (1 + g * lerp(.8, -.12, n)) * (1 - s.dark * .2 * (1 - n)); hemi.color.lerp(out.lerpColors(AMB[0], AMB[2], n), g * .8); hemi.groundColor.lerp(out.lerpColors(AMB[1], AMB[3], n), g * .7); if (flash > .01) { hemi.intensity += flash * 1.5; hemi.color.lerp(WHITE, flash * .5) } },
    glass(U, m) { const g = s.gloom; if (g < .004) return; U.uSkyTop.value.lerp(m.uTop.value, g); U.uSkyHor.value.lerp(m.uHor.value, g) },
    update(dt) {
      const sk = W.sim.sky, want = mode === 'auto' ? sk?.k || 'clear' : mode; held += dt; if (want !== kind && (held > HOLD || first)) { kind = want; held = 0 } const K = SKY[kind], p = kind === 'typhoon' && mode === 'auto' ? clamp(.35 + (sk.power || 0) * .9, 0, 1) : 1, e = (a, b, r) => first ? b : a + (b - a) * (1 - Math.exp(-dt * r));
      s.gloom = e(s.gloom, K.gloom * (kind === 'typhoon' ? lerp(.85, 1, p) : 1), .75); s.rain = e(s.rain, K.rain * p, s.gloom > K.gloom * .6 || !K.rain ? .9 : .1); s.snow = e(s.snow, K.snow || 0, .5); if (s.snow < .004) s.snow = 0; s.cover = first ? K.snow || 0 : clamp(s.cover + dt * (K.snow ? .07 : -.03), 0, 1); /* 十幾秒積滿，停了半分鐘融完 */ u.uSnow.value = ss(0, 1, s.cover); s.wet = e(s.wet, K.rain ? 1 : s.cover > .02 && !K.snow ? .7 : 0, K.rain ? .5 : .14); s.gust = e(s.gust, K.gust * p, .6); s.dark = ss(.8, 1, s.gloom); if (s.rain < .004) s.rain = 0; if (s.wet < .006) s.wet = 0; if (s.gloom < .004) s.gloom = 0; first = false;
      // 閃電：兩下柔和的亮，間隔拉長；不喜歡動畫的人不閃
      flash = Math.max(0, flash - dt * 2.6); if (K.bolt && s.rain > .3 && !calm() && !W.layer) { bT -= dt * K.bolt; if (bT < 0) { bT = 7 + Math.random() * 12; strike() } } for (const f of pulse) f[0] -= dt; for (const f of pulse) if (f[0] <= 0) flash = Math.max(flash, f[1]); pulse = pulse.filter(f => f[0] > 0); bolt = Math.max(0, bolt - dt * 3.2); bmesh.visible = bolt > .02; bm.uniforms.uA.value = bolt * bolt * 2;
      const wind = s.gust * (.82 + .18 * Math.sin(u.uReal.value * .7) * Math.sin(u.uReal.value * .23)); X.set(s.wet, s.rain, s.gloom, flash); V.set(DIR[0] * wind, DIR[1] * wind, wind, V.w + dt);
      const lit = u.uNight.value > .05 && u.uLayer.value < .9; shine = s.wet > .05 && lit; if (lit) { sm.uniforms.uPw.value = 2 * Math.tan(W.cam.cam.fov * Math.PI / 360) / W.cam.cam.zoom / W.pxH; if (pv != W.roads.ver * 1e4 + W.mega.bank.ver) posts() } post.m.visible = shine && post.n > 0; sea.m.visible = lit && sea.n > 0; if (!shine) cars.m.visible = false;
      const fn = Math.round(DROPS[W.quality] * .8 * s.snow * (calm() ? .5 : 1)); flakes.visible = fn > 20 && u.uLayer.value < .9; if (flakes.visible) { fg.instanceCount = Math.min(cap, fn); const c = W.cam.c, cam = W.cam.cam.position, S = Math.pow(1.3, Math.round(Math.log(clamp(c.d * 1.35, 60, 3200)) / Math.log(1.3))), t = .42, f = ffall.value; fbox.value.set(lerp(c.x, cam.x, t), lerp(0, cam.y, t), lerp(c.z, cam.z, t), S); f.x += dt * (.012 + .10 * V.x); f.y -= dt * .016; f.z += dt * (.004 + .10 * V.y); for (const k of ['x', 'y', 'z']) f[k] -= Math.floor(f[k]); const q = u.uNight.value; ftint.value.setRGB(lerp(1, .50, q), lerp(1, .55, q), lerp(1.02, .68, q)) }
      const n = Math.round(DROPS[W.quality] * Math.min(1, s.rain * 1.05) * (calm() ? .5 : 1)); rain.visible = n > 20 && u.uLayer.value < .9; if (!rain.visible) return; g.instanceCount = Math.min(cap, n);
      const c = W.cam.c, cam = W.cam.cam.position, S = Math.pow(1.3, Math.round(Math.log(clamp(c.d * 1.35, 60, 3200)) / Math.log(1.3))), t = .42; box.value.set(lerp(c.x, cam.x, t), lerp(0, cam.y, t), lerp(c.z, cam.z, t), S); lean.value.set(V.x * 1.05, -1, V.y * 1.05).normalize(); fall.value.addScaledVector(lean.value, dt * (.95 + .5 * s.gust)); for (const k of ['x', 'y', 'z']) fall.value[k] -= Math.floor(fall.value[k]);
      res.value.set(W.pxW, W.pxH); px.value = Math.max(1, W.pr * .92); tint.value.copy(u.uSky.value).multiplyScalar(lerp(1.15, 1.5, W.light.night)).addScalar(lerp(.16, .035, W.light.night)) },
    dispose() { scene.remove(rain, bmesh, post.m, cars.m, sea.m); if (umb) scene.remove(umb); for (const o of own) o.dispose?.(); W.wx = null } };
  const out = C('#000'); return api }
const WHITE = C('#dfe8ff'), NEU = C('#dfe6ec');
// 積水路面：濕掉變深、低處積水，映出天色與街燈。寫在受光材質裡（路面、空地共用）
export const WET = /* glsl */`
float wetK=0., wetP=0.;
// 雨滴打在水面的一圈圈漣漪
vec2 ripple(vec2 q){ vec2 s=vec2(0.); for(int i=0;i<2;i++){ vec2 c=floor(q), f=q-c; float h=h21(c+float(i)*17.), a=fract(uWind.w*(1.1+.5*h)+h*7.); vec2 o=.3+.4*vec2(h21(c+3.1),h21(c+8.7)), d=f-o; float r=length(d), w=a*.30; s+=d/max(r,.02)*(1.-a)*smoothstep(.09,0.,abs(r-w))*sin((r-w)*45.); q=q*1.37+5.3; } return s; }
// 積水的形狀：取雜訊縮小版，邊緣柔和、大片
float puddle(vec2 q){ return textureLod(uNoise,q/118.,2.6).g*.62+textureLod(uNoise,q/37.+.4,2.2).b*.38; }
`;
