// 燈塔的光束：天黑以後一直轉，掃過水面和街道。兩道方向相反的長條永遠側身對著鏡頭，加上燈本身的一團光暈，疊加在畫面上。
import * as THREE from 'three';
import { CELL, HALF, FLAG } from './data.js';
import { LAMP } from './models-mark.js';
import { husk } from './world-warm.js';
const LEN = 105;
export function createBeacon(W) {
  const { sim, scene, u } = W, L = new Map, geo = new THREE.BufferGeometry, V = [], K = [], I = [];
  for (let b = 0; b < 3; b++) { const n = V.length / 3; for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { V.push(s, t, 0); K.push(b) } I.push(n, n + 1, n + 2, n, n + 2, n + 3) } geo.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); geo.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); geo.setIndex(I);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uNight: u.uNight, uLayer: u.uLayer, uP: { value: new THREE.Vector3 }, uA: { value: 0 }, uK: { value: 1 } },
    vertexShader: `attribute float aK; uniform vec3 uP; uniform float uA; varying vec4 v; varying float vK;
void main(){ vK=aK; vec3 w; float a=uA+aK*3.14159; vec3 d=vec3(sin(a)*.999,-.04,cos(a)*.999);
 if(aK<1.5){ float r=position.y*${LEN}.; vec3 c=uP+d*(r+1.); float h=.75+r*.085; vec3 q=cross(d,cameraPosition-c); w=c+q/max(length(q),.001)*h*position.x; v=vec4(position.x*h,h,position.y,0.); }
 else { vec3 e=normalize(cameraPosition-uP); float f=abs(dot(e,vec3(sin(uA),0.,cos(uA)))); f=f*f; f=f*f; f=f*f; f=f*f; f=f*f; vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); vec2 p=vec2(position.x,position.y*2.-1.); w=uP+e*2.2+(R*p.x+U*p.y)*(3.6+f*9.); v=vec4(p,f,0.); }
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `uniform float uNight,uLayer,uK; varying vec4 v; varying float vK;
void main(){ float a; if(vK<1.5){ float x=v.x/max(v.y,.001), e=max(0.,1.-x*x), t=max(0.,1.-v.z); a=e*e*t*t*(.16+.34*t); } else { float e=max(0.,1.-dot(v.xy,v.xy)); a=e*e*e*(.34+1.5*v.z); } gl_FragColor=vec4(vec3(1.,.93,.74)*a*uNight*(1.-uLayer)*uK,1.); }` });
  const add = b => { const m = new THREE.Mesh(geo, mat), a = b.rot * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), cx = (b.x + b.w / 2) * CELL - HALF, cz = (b.z + b.d / 2) * CELL - HALF; m.frustumCulled = false; m.renderOrder = 7; m.matrixAutoUpdate = false; scene.add(m); const e = { b, m, sig: [b.x, b.z, b.rot].join() }, p = new THREE.Vector3(cx + LAMP[0] * c + LAMP[2] * s, LAMP[1], cz - LAMP[0] * s + LAMP[2] * c); m.onBeforeRender = () => { mat.uniforms.uP.value.copy(p); mat.uniforms.uA.value = (u.uTime.value * .5 + b.id) % 6.28318; mat.uniformsNeedUpdate = true }; return e };
  let wait = 9; function sync() { const keep = new Set; for (const b of sim.buildings.values()) if (b.type === 'light' && b.progress >= 1) { keep.add(b.id); const o = L.get(b.id); if (o && o.sig === [b.x, b.z, b.rot].join()) continue; if (o) scene.remove(o.m); L.set(b.id, add(b)) } for (const [id, e] of L) if (!keep.has(id)) { scene.remove(e.m); L.delete(id) } }
  return { get count() { return L.size }, warm: () => [husk(mat)],
    update(dt) { if ((wait += dt) > 1.2) { wait = 0; sync() } if (!L.size) return; mat.uniforms.uK.value = 1 + Math.min(1, W.wx?.rain || 0) * .8 + (W.wx?.gloom || 0) * .3; for (const { b, m } of L.values()) m.visible = u.uNight.value > .02 && b.on && !(b.flags & (FLAG.POWER | FLAG.ABANDON)) },
    dispose() { for (const e of L.values()) scene.remove(e.m); L.clear(); geo.dispose(); mat.dispose() } } }
