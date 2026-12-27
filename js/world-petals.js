// 落花：開著花的樹底下有花瓣慢慢飄落，在地上躺一會兒才不見；轉紅的楓香、落羽松落的是葉子。
// 飄、翻、落地全在頂點程式算；鏡頭動過以後才重挑一次最近的樹，平常不花力氣。
import * as THREE from 'three';
import { hash } from './world-util.js';
const FAR = 170, EACH = 26, MAX = 3200;

export function createPetals(W, uL) {
  const { scene, u } = W, g = new THREE.InstancedBufferGeometry; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0;
  const [O, P, C] = ['aO', 'aP', 'aC'].map(n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a });
  // aO 樹根的位置與樹冠中心高；aP 冠幅、亂數、一生幾秒、大小；aC 顏色與另一個亂數
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: u.uTime, uWind: u.uWind, uLayer: u.uLayer, uL },
    vertexShader: `attribute vec4 aO,aP,aC; uniform float uTime,uLayer; uniform vec4 uWind; uniform vec3 uL; varying vec2 vU; varying vec3 vC;
    void main(){ float q=uTime/aP.z+aP.y*17., k=floor(q), t=q-k; vec3 h=fract(sin(vec3(k*1.7+aP.y*91.3,k*2.3+aC.w*57.9,k*3.1+aP.y*23.1))*vec3(437.5,623.1,811.7));
      /* 一生的前四成在落下，後六成躺在地上 */
      float f=min(t/.42,1.), T=f*.42*aP.z, a=h.x*6.2832, w=T*1.9+h.x*20., b=T*(2.2+h.y*1.6)+h.z*40., g=smoothstep(.92,1.,f); vec3 p=aO.xyz; p.y+=mix(aO.w*(.78+.5*h.z),.07,f);
      p.xz+=vec2(cos(a),sin(a))*sqrt(h.y)*aP.x+vec2(sin(w),cos(w*.83))*.42*min(T,1.)+(vec2(.26,.09)+uWind.xy*2.6)*T;
      vec3 n=normalize(mix(vec3(.7*sin(b),.5+.5*cos(b*.8),.7*cos(b)),vec3(.03,1.,.02),g)), e=normalize(vec3(n.y,-n.x,.001)), v=cross(n,e);
      float d=-(viewMatrix*vec4(p,1.)).z, s=aP.w*smoothstep(0.,.03,t)*(1.-smoothstep(.9,1.,t))*(1.-smoothstep(${(FAR * .7).toFixed(1)},${FAR.toFixed(1)},d))*(1.-uLayer);
      vU=position.xy; vC=aC.rgb*uL*(.74+.34*abs(n.y)); gl_Position=projectionMatrix*viewMatrix*vec4(p+(e*position.x+v*position.y*.72)*s,1.); }`,
    fragmentShader: 'varying vec2 vU; varying vec3 vC; void main(){ if(dot(vU,vU)>1.) discard; gl_FragColor=vec4(vC*(1.04-.16*vU.y),1.); }' }), mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 19; mesh.visible = false; scene.add(mesh);
  return {
    get count() { return mesh.visible ? g.instanceCount : 0 },
    // near：這一次要細畫的樹，每棵五個數字 [距離, 種類, 那一組, 第幾棵, 有沒有影子]
    pick(near, d) {
      let n = 0; const L = [], lim = Math.min(MAX, W.q.fall || 700); if (d < 460) for (let i = 0; i < near.length; i += 5) if (near[i + 1].tree.fall && near[i] < FAR) L.push(i); L.sort((a, b) => near[a] - near[b]);
      for (const i of L) { const t = near[i + 1].tree, F = t.fall, A = near[i + 2].mt, b = near[i + 3] * 16, s = Math.hypot(A[b], A[b + 1], A[b + 2]), x = A[b + 12], z = A[b + 14], X = Math.round(x * 9), Z = Math.round(z * 9), k = Math.round(EACH * F[3]); if (n + k > lim) break;
        for (let j = 0; j < k; j++, n++) { const r = hash(X, Z, j), q = hash(X, Z, j + 91), o = n * 4; O.array.set([x, A[b + 13], z, t.far.Y * s], o); P.array.set([t.far.R * s * .92, r, 11 + 6 * q, .085 + .05 * q], o); C.array.set([F[0], F[1], F[2], q], o) } }
      g.instanceCount = n; mesh.visible = n > 0; if (n) for (const a of [O, P, C]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true } },
    dispose() { scene.remove(mesh); g.dispose(); m.dispose() } } }
