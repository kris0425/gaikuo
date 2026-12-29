// 共用材質：Lambert＋自訂著色（圖集、窗燈、施工切面、破敗、資料圖層、玻璃反射、風機旋轉、旗與樹的擺動）
import { META } from './models-kit.js';
import { TURF } from './season.js';
export const U = {}; // 共用 uniform，所有材質同一份
export const materials = { uniforms: U };
const VPARS = /* glsl */`
attribute vec2 aUv; attribute vec4 aCol; attribute vec4 aMat; uniform float uTime; uniform vec4 uWind;
#ifdef M_STATE
#if defined(USE_INSTANCING) || defined(USE_BATCHING)
attribute vec4 iState;
attribute vec3 iTint;
#define HAS_STATE
#endif
#else
attribute vec3 aRoll; // 車輪：滾動角、前輪方向、模糊程度
#endif
vec4 mState; mat4 mObj; float mCut, mOy, mLid;
void mInit(){ mState = vec4(1.,1.,0.,.37);
#ifdef HAS_STATE
 vec4 q = iState; if(!(q.x==0.&&q.y==0.&&q.z==0.&&q.w==1.)) mState = q;
#endif
 mObj = modelMatrix;
#ifdef USE_INSTANCING
 mObj = modelMatrix*instanceMatrix;
#endif
#ifdef USE_BATCHING
 mObj = modelMatrix*batchingMatrix;
#endif
}
vec3 mSpin(vec3 p, bool dir){ float k = aMat.y;
 if(k==3.){ vec3 c=vec3(dir?0.:aUv.x,dir?0.:aUv.y,0.); float a=uTime*1.7+mObj[3].x*.37+mObj[3].z*.21, s=sin(a), o=cos(a); vec2 d=p.xy-c.xy; return vec3(c.xy+vec2(d.x*o-d.y*s,d.x*s+d.y*o),p.z); }
 if(k==25.){ vec2 c=dir?vec2(0.):aUv; float a=uTime*19.+mObj[3].x*.1, s=sin(a), o=cos(a); vec2 d=p.xy-c; return vec3(c+vec2(d.x*o-d.y*s,d.x*s+d.y*o),p.z); }
 if(k==26.){ vec2 c=dir?vec2(0.):aUv; float a=uTime*23.*sign(aUv.x*aUv.y+.001), s=sin(a), o=cos(a); vec2 d=p.xz-c; return vec3(c.x+d.x*o+d.y*s,p.y,c.y-d.x*s+d.y*o); }
 if(k==18.){ vec2 c=dir?vec2(0.):aUv, d=p.xy-c; float a=sin(uTime*1.25)*(.34+.38*sin(uTime*.19+1.)), s=sin(a), o=cos(a); return vec3(c+vec2(d.x*o-d.y*s,d.x*s+d.y*o),p.z); }
 if(k==20.){ float a=uTime*1.3+aUv.y, s=sin(a), o=cos(a); vec2 c=dir?vec2(0.):vec2(aUv.x,aMat.z*.4), d=p.xy-c; return vec3(c+vec2(d.x*o-d.y*s,d.x*s+d.y*o),p.z); }
 if(k==23.){ vec2 c=dir?vec2(0.):aUv; float f=aUv.x*1.7+aUv.y*.9, a=.6*smoothstep(-.4,.4,sin(uTime*.31+f))-.3+.1*sin(uTime*.83+f*2.), s=sin(a), o=cos(a); vec2 d=p.xz-c; return vec3(c.x+d.x*o+d.y*s,p.y,c.y-d.x*s+d.y*o); }
 if(k==6.){ vec2 c=dir?vec2(0.):aUv; float a=uTime*.35, s=sin(a), o=cos(a); vec2 d=p.xz-c; return vec3(c.x+d.x*o+d.y*s,p.y,c.y-d.x*s+d.y*o); }
#ifdef M_STATE
 if(k>=10.&&k<14.){ float a=uTime*.12+mObj[3].x*.03, s=sin(a), o=cos(a), cy=aMat.z*.4; if(k==10.||k==12.){ vec2 w=vec2(aUv.x,cy), d=dir?p.xy:p.xy-w; d=vec2(d.x*o-d.y*s,d.x*s+d.y*o); return vec3(dir?d:d+w,p.z); } if(dir) return p; vec2 u=vec2(sin(aUv.y),cos(aUv.y))*aUv.x; return vec3(p.xy+vec2(u.x*o-u.y*s,u.x*s+u.y*o)-u,p.z); }
#else
 if(k>=10.&&k<14.){ float q=abs(aUv.y), r=fract(q), sd=sign(aUv.y); vec3 c=dir?vec3(0.):vec3(sd*floor(q)*.01,r,aUv.x), d=p-c; float s=sin(aRoll.x), o=cos(aRoll.x); d.yz=vec2(d.y*o-d.z*s,d.y*s+d.z*o);
  if(mod(k,2.)==1.){ s=sin(aRoll.y); o=cos(aRoll.y); d.xz=vec2(d.x*o+d.z*s,d.z*o-d.x*s); if(!dir&&q>9.) d.x+=sd*abs(s)*r*.3; } return c+d; }
#endif
 return p; }
vec3 mPos(vec3 p){ float k=aMat.y; p=mSpin(p,false);
 if(k==16.){ float t=uTime*.9, h=.34+.66*pow(max(0.,.5+.5*sin(t*1.7-aUv.x)),1.4)*(.72+.28*sin(t*.41+aUv.x*2.)); p.y=aUv.y+(p.y-aUv.y)*h; }
 if(k==17.){ float u=fract(uTime/16.)*16., q=min((u-9.5)/1.7,1.); p.y+=aUv.x*(u<9.5?smoothstep(0.,7.,u):max(1.-q*q*1.1,.1*(1.-smoothstep(1.7,3.4,u-9.5)))); }
 if(k==19.){ float h=aUv.x; p+=vec3(sin(uTime*.17+h*1.7)*aUv.y,sin(uTime*1.5+h)*.07+sin(uTime*.83+h*2.3)*.05,cos(uTime*.13+h*2.9)*aUv.y); }
 if(k==22.){ float h=aUv.y<0.?max(0.,-aUv.y-p.y):max(0.,p.y-aUv.y); p.x+=(sin(uTime*.62+aUv.x)*.65+sin(uTime*.23+aUv.x*2.1)*.5)*h*h*.045; p.z+=sin(uTime*.47+aUv.x*1.3)*h*h*.03; }
 if(k==4.){ float w=fract(aUv.x*4.)*1.5; p.z+=sin(uTime*5.-w*3.+mObj[3].x)*(.28+.3*uWind.z)*min(1.,w); }
 if(k==5.){ vec3 o=mObj[3].xyz; p.xz+=vec2(sin(uTime*1.1+o.x*.13+p.x*.4),cos(uTime*.9+o.z*.17+p.z*.4))*.012*(1.+4.*uWind.z)*p.y+uWind.xy*.02*p.y; }
 mCut = 1e4; mLid = 0.; mOy=p.y; if(mState.y>=.999) return p;
 // 施工中：y 的 0～.5 是結構蓋到多高，.5～1 是外牆往下完成到哪裡。庭院、車子、矮牆等完工才放
 mCut=.14+min(1.,mState.y*2.)*aMat.w; if(!(aMat.z>0.&&aMat.y<2.)&&p.y<2.3) p.y=min(p.y,.02);
 if(aMat.x==V_LEAF) p.y=min(p.y,.02); if(normal.y>.05&&p.y>mCut) mLid=1.; p.y=min(p.y,mCut); return p; }
`;
const L3 = h => { const n = parseInt(h.slice(1), 16); return 'vec3(' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { v /= 255; return (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).toFixed(4) }).join() + ')' };
const FPARS = /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uAtlas; uniform float uNight,uLayer,uLit,uGlow,uShop,uTime,uSnow; uniform vec4 uWx; uniform vec3 uSkyTop,uSkyHor,uSunDir,uSunCol;
varying vec2 vTuv; varying vec4 vCl; flat varying vec4 vMt; varying vec4 vSt; varying vec4 vTi; varying vec3 vWp; varying vec3 vWn; varying vec3 vLy; varying float vOy;
${TURF}
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+1.),f.x),f.y); }
#ifdef M_STATE
uniform vec4 uShow; // 燈光秀：強度、市中心 x z、每棟樓的位相
vec3 mHue(float h){ return clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.); }
// 綠屋頂：一塊一塊的花台，草、多肉、花、菜圃、木平台，中間留走道
vec3 mGreen(vec2 q,float rn,out float lamp){ vec2 cs=vec2(4.4,3.6); q+=floor(rn*97.)*.37; vec2 id=floor(q/cs), r=q-id*cs; float aa=max(fwidth(q.x)+fwidth(q.y),.02), h=h21(id+floor(rn*61.)), n=vn(q*1.15), n2=vn(q*3.7+9.); vec2 m2=min(r,cs-r); float m=min(m2.x,m2.y);
 vec3 c; if(h<.36) c=mix(${L3('#5d8c3a')},${L3('#8fb552')},n)*(.86+.28*n2); else if(h<.58) c=mix(${L3('#8f9c4a')},${L3('#a9624a')},smoothstep(.35,.7,n))*(.86+.28*n2); else if(h<.82){ vec2 g=floor(q*2.6); float k=h21(g+5.), f=fract(h*7.3); vec3 fc=f<.3?${L3('#fff3d6')}:f<.55?${L3('#ffd04a')}:f<.8?${L3('#f28ab2')}:${L3('#b08ae6')}; float dt=step(.52,k)*(1.-smoothstep(.16,.16+aa*2.,length(fract(q*2.6)-.5))); c=mix(${L3('#5f9440')}*(.8+.4*n2),fc,mix(dt,.26,smoothstep(.3,1.2,aa))); } else if(h<.92){ float w=abs(fract(r.y/.9)-.5)*2.; c=mix(${L3('#6b4e34')},${L3('#5c9438')}*(.8+.5*n2),mix(smoothstep(.35,.55,w),.6,smoothstep(.2,.7,aa))); } else { float w=fract(q.x/.32); c=${L3('#b98f62')}*(.88+.2*h21(vec2(floor(q.x/.32),id.y)))*(1.-.4*(1.-smoothstep(.03,.03+aa*2.,min(w,1.-w)*.32))*(1.-smoothstep(.1,.4,aa))); }
 float ed=smoothstep(.24-aa*.5,.24+aa*.5,m), cb=ed*(1.-smoothstep(.34-aa*.5,.34+aa*.5,m)); vec3 pt=${L3('#cdc3ae')}*(.92+.12*n2); lamp=(1.-smoothstep(.05,.13+aa,length(m2)))*(1.-smoothstep(.15,.8,aa)); return mix(pt,mix(c,${L3('#8d8272')},cb),mix(ed,.88,smoothstep(.5,2.,aa))); }
#endif
// 玻璃映出的景：天空、雲、對街的樓影
vec3 mRef(vec3 d, vec3 wp, float fl){ float a=atan(d.z,d.x), y=d.y; vec3 s=mix(uSkyHor,uSkyTop,smoothstep(0.,.62,y)); vec2 cp=d.xz/max(.12,y+.18)*1.3; float cl=smoothstep(.48,.78,vn(cp)*.62+vn(cp*2.3+4.)*.38)*smoothstep(.02,.2,y); s=mix(s,uSkyHor*1.28,cl*.72*(1.-uNight)); float wn=0.;
#ifdef M_STATE
 { float fx=fract((a*9.+floor(wp.x*.02)*.7+floor(wp.z*.02)*.9))*5.; wn=step(.35,fract(fx))*step(.4,fract(y*46.)); }
#endif
 float bx=a*9.+floor(wp.x*.02)*.7+floor(wp.z*.02)*.9, bi=floor(bx), bh=.05+.30*h21(vec2(bi,3.7))*step(.22,h21(vec2(bi,9.1))); /* 水面朝上：映的是天空和遠遠的樹影，不要一格一格的假大樓 */ bh=mix(bh,.05+.07*vn(vec2(a*7.,3.)),fl); wn*=1.-fl; vec3 bc=uSkyHor*(.34+.22*h21(vec2(bi,1.3)))*(1.-.25*wn); s=mix(mix(bc,uSkyHor*vec3(.42,.50,.44),fl),s,smoothstep(-.004-.05*fl,.006+.05*fl,y-bh)); return mix(uSkyHor*.30,s,smoothstep(-.10,.0,y)); }
uniform sampler2D uRel; float hB(vec2 p){ return texture2D(uRel,(p/2048.+.5)*(256./257.)+.5/257.).r*127.5; } // 這裡的地面多高
#ifndef M_STATE
uniform sampler2D uLM; uniform vec4 uCar;
#endif
`;
const FMAP = /* glsl */`
 vec3 lfE=vec3(0.); float mFx=vMt.y; vec2 tuv=vTuv; if(mFx==14.) tuv.y-=fract(uTime*.05)*4.; if(vMt.z>0.) tuv.y+=(vWp.y-vLy.y)/(vMt.z*.1)*vLy.z;
 vec3 fN=abs(cross(dFdx(vWp),dFdy(vWp))); if(vMt.x==M_LEAF) tuv=(fN.y>fN.x&&fN.y>fN.z?vWp.xz:fN.x>fN.z?vWp.zy:vWp.xy)*.36; // 葉子依每片面的實際朝向投影，才不會拉長
 float tFw=max(fwidth(tuv.x),fwidth(tuv.y));

 vec4 tx=texture(uAtlas,vec3(tuv,vMt.x)); float rec=0.;
 #ifdef M_DEEP
 if(vMt.y==0.&&vMt.z>0.){ vec3 nn=normalize(vWn), tt=normalize(vec3(nn.z,0.,-nn.x)+1e-5); vec2 gx=dFdx(tuv), gy=dFdy(tuv); float s=dot(vWp,tt), a=dFdx(s), b=dFdy(s); float um=abs(a)>abs(b)?gx.x/a:gy.x/(abs(b)<1e-6?1e-6:b), vm=1./(vMt.z*.1*max(vLy.z>0.?1./vLy.z:1.,.01)); um=clamp(um,-1.,1.); float ds=max(abs(gx.x)+abs(gy.x),abs(gx.y)+abs(gy.y)), nr=(1.-smoothstep(.010,.030,ds)); if(tx.a>.35&&nr>.01&&abs(nn.y)<.3){ float dp=.26*nr; vec3 v=normalize(cameraPosition-vWp-vec3(0.,vOy,0.)); float vnn=max(.22,dot(v,nn)); vec2 o=-vec2(dot(v,tt)*um,v.y*vm)/vnn*dp; vec4 t2=textureGrad(uAtlas,vec3(tuv+o,vMt.x),gx,gy); float in2=smoothstep(.04,.96,t2.a), pw=smoothstep(.35,.97,tx.a); vec3 side=vec3(.50,.49,.47); tx.rgb=mix(tx.rgb,mix(side,t2.rgb,in2),pw); tx.a=mix(tx.a,t2.a*in2,pw); float sn=dot(uSunDir,nn); if(sn>.04){ vec2 q=vec2(dot(uSunDir,tt)*um,uSunDir.y*vm)/max(sn,.16)*dp; rec=pw*in2*(1.-smoothstep(.15,.5,textureGrad(uAtlas,vec3(tuv+o+q,vMt.x),gx,gy).a))*(1.-uNight); } } }
 #endif
 vec3 ti=vCl.rgb*vCl.rgb; float pane=tx.a; if(mFx==3.||mFx==6.||(mFx>15.5&&mFx<20.5)||(mFx>21.5&&mFx<23.5)) tx=vec4(1.,1.,1.,0.); if(mFx==16.){ float q=vn(vec2(dot(vWp.xz,vec2(2.3,1.9)),vWp.y*1.3-uTime*5.)); ti=mix(vec3(.80,.90,.95),vec3(1.),smoothstep(.3,.6,q))*mix(vec3(1.),ti,uNight*.85); }
 vec3 mN=normalize(vWn); bool isW=mFx==0.||mFx==7.; float built=vSt.y>=.999||vSt.y>.5&&vWp.y>=vMt.w*(2.-vSt.y*2.)?1.:0.;
 vec3 al=tx.rgb*(mFx==0.?mix(ti,vec3(1.),pane):ti);
 float rn=vSt.w; al*=1.+(fract(rn*7.31)-.5)*.10; al*=mix(vec3(1.),vec3(1.035,1.,.955),fract(rn*3.7)*step(mFx,.5)*(1.-pane));
 if(mN.y<.6&&mFx==0.&&(vMt.x>=M_H0&&vMt.x<=M_H1||vMt.x==M_CONC||vMt.x==M_TILEW)){ float pt=floor(fract(rn*5.13)*10.); vec3 pc=pt<1.?vec3(1.12,1.12,1.12):pt<2.?vec3(1.08,1.,.86):pt<3.?vec3(1.12,.93,.86):pt<4.?vec3(.90,1.05,.95):pt<5.?vec3(.88,.98,1.10):pt<6.?vec3(.82,.81,.80):pt<7.?vec3(1.12,1.04,.80):pt<8.?vec3(1.06,.95,1.02):vec3(1.); al*=mix(pc,vec3(1.),pane); }
 if(vMt.x>=M_G0&&vMt.x<=M_G1){ float gt=floor(fract(rn*3.31)*6.); vec3 gc=gt<1.?vec3(1.):gt<2.?vec3(.80,.97,1.18):gt<3.?vec3(1.18,1.02,.82):gt<4.?vec3(.86,1.12,.98):gt<5.?vec3(1.08,.94,1.04):vec3(.78,.84,.92); al*=mix(mix(vec3(1.),gc,.35),gc,pane); }
 if(vMt.x==M_PADDY) al=turf(al,1.,.9)*mix(vec3(1.),vec3(1.16,1.03,.66),uSea.z); else if(vMt.x==M_LEAF||vMt.x==M_GRASS) al=turf(al,vMt.x==M_LEAF?.85:1.,vMt.x==M_LEAF?fract(rn*13.7+floor(vWp.x*.2)*.37+floor(vWp.z*.2)*.61):vn(vWp.xz*.13)*.65+vn(vWp.xz*.9)*.35);
 float gfl=0., gtop=0., glamp=0.;
 #ifdef M_STATE
 gfl=mod(floor(vTi.w+.5),4.); gtop=floor((vTi.w+.5)/4.)*.25; if(mod(gfl,2.)>.5&&mN.y>.95&&vWp.y>3.&&(vMt.x==M_ROOFC||vMt.x==M_PU)&&(mFx==0.||mFx==7.)){ al=turf(mGreen(vWp.xz,rn,glamp),.8,vn(vWp.xz*.2)); pane=0.; }
 #endif
 // 溫泉的水：乳白帶藍綠，池邊淺得看得到石頭。aUv＝離池心的位置（池邊是 1），aCol＝[池子半徑÷8, 泡湯的人數÷8, 有沒有竹管出水, 第一個人坐在哪]
 vec3 spN=vec3(0.,1.,0.); float spE=0., spS=0.; vec2 spA=dFdx(vTuv), spB=dFdx(vWp.xz); float spL=log2(max(max(length(spB),length(dFdy(vWp.xz)))/.024,1.));
 if(mFx==27.){ float ri=vCl.r*8., nb=floor(vCl.g*8.+.5), t=uTime; vec2 m=vTuv*ri, g=vec2(0.); float fm=0.;
  if(nb>.5){ float a=(floor(atan(vTuv.x,vTuv.y)/6.28318*nb-vCl.a+.5)+vCl.a)/nb*6.28318; vec2 d=m-vec2(sin(a),cos(a))*(ri-.42); float l=length(d)+.001; g+=d/l*cos(l*7.5-t*2.1+a*3.)*exp(-l*1.25); }
  if(vCl.b>.5){ vec2 d=m-vec2(-1.55,-2.); float l=length(d)+.001; g+=d/l*cos(l*9.-t*6.5)*exp(-l*.95)*1.9; fm=smoothstep(.62,.12,l+.35*vn(d*6.+vec2(t*1.7,-t*2.3))); }
  vec2 R=vec2(dot(spA,spB),spA.x*spB.y-spA.y*spB.x); R/=max(length(R),1e-6); g=vec2(g.x*R.x-g.y*R.y,g.x*R.y+g.y*R.x);
  vec2 q=vWp.xz, w1=q*1.5+vec2(t*.23,t*.15), w2=q.yx*3.3-vec2(t*.31,t*.19); vec2 wv=vec2(vn(w1)+.55*vn(w2)-.775,vn(w1+31.)+.55*vn(w2+17.)-.775); spN=normalize(vec3(wv.x*.15+g.x*.13,1.,wv.y*.15+g.y*.13));
  spE=max(0.,(1.-length(vTuv))*ri+(vn(q*1.6)-.5)*.3); float dp=smoothstep(0.,.75,spE)*.5+smoothstep(.85,1.7,spE)*.5; vec2 b=q+spN.xz*(.5+dp);
  vec3 bed=mix(${L3('#8d8a78')},${L3('#c3bda6')},vn(b*2.6)*.6+vn(b*6.1)*.4), mk=mix(mix(${L3('#cbe2d8')},${L3('#a2cdc5')},smoothstep(0.,.55,dp)),${L3('#7bb4b3')},smoothstep(.45,1.,dp)); mk*=.94+.12*vn(q*.5+t*.03);
  float c1=textureLod(uAtlas,vec3(b*.17+vec2(t*.013,t*.009),M_WATER),spL).r, c2=textureLod(uAtlas,vec3(b.yx*.21-vec2(t*.011,t*.015),M_WATER),spL).r, ca=smoothstep(.16,.42,min(c1,c2));
  al=mix(bed*vec3(.72,.88,.84),mk,.42+.58*smoothstep(0.,.5,dp)); al*=1.+ca*(.55-.42*dp)*(1.-uNight); al*=1.+clamp(dot(spN.xz,vec2(-.6,.8))*1.5,-.16,.30); /* 波紋迎光的一面亮、背光的一面暗 */
  al=mix(al,${L3('#efe8d4')},smoothstep(.17,.03,spE+(vn(q*7.)-.5)*.16)*.62); al=mix(al,vec3(.93,.97,.96),fm*.8); // 池邊一圈白白的湯花、出水口的泡沫
  { vec2 h=q+vec2(vn(q*.7+t*.07),vn(q.yx*.7-t*.06))*1.6; spS=smoothstep(.50,.92,vn(h*.9+vec2(t*.13,-t*.08))*.5+vn(h*2.1-vec2(t*.17,t*.07))*.32+vn(h*4.7+t*.11)*.18); } al=mix(al,vec3(.88,.94,.93),spS*.30); pane=0.; }
 float wallAO=(1.-abs(mN.y))*step(.5,vMt.z); al*=1.-.30*wallAO*(1.-smoothstep(0.,7.,vWp.y));
 if(built<.999){ float cc=.62+.10*h21(floor(vWp.xz*1.3)+floor(vWp.y*1.3)); vec3 cn=vec3(cc,cc*.985,cc*.95); float hs=vMt.w/max(1.,floor(vMt.w/3.4+.5)), tp=min(1.,vSt.y*2.)*vMt.w;
  if(vMt.z>0.){ vec2 w=fract(tuv*2.); float ho=step(.16,w.x)*step(w.x,.84)*step(.22,w.y)*step(w.y,.86); cn*=1.-.62*ho;
   if(tp-vWp.y<min(hs*3.,(vMt.w-tp)*2.)){ float s=dot(vWp.xz,normalize(vec2(mN.z,-mN.x)+1e-5)), y=fract((vWp.y-.14)/hs)*hs; float fr=max(step(abs(fract(s/5.2)-.5)*5.2,.42),max(step(y,.18),step(hs-.42,y))); cn=mix(vec3(.10,.095,.09)*(.7+.5*y/hs),vec3(cc),fr); } } // 最上面三層還沒砌牆，看得到柱子和樓板
  float cap=step(.001,vLy.y-vWp.y)*step(.6,mN.y); if(cap>.5&&vSt.z<0.){ float q=-vSt.z-300.-vLy.x; vec2 g=abs(fract(vWp.xz/vec2(1.2,2.4))-.5); float aa=1.-smoothstep(.15,.6,fwidth(vWp.x)+fwidth(vWp.z)), ln=max(step(.46,g.x),step(.48,g.y))*aa; vec3 ply=vec3(.62,.27,.075)*(.88+.2*h21(floor(vWp.xz/vec2(1.2,2.4))))*(1.-.35*ln); cn=q>0.?mix(vec3(.36,.355,.34),vec3(.62,.60,.57),smoothstep(0.,16.,q)):ply; } // 模板；澆置過的地方是還沒乾的混凝土
  al=mix(cn,al,step(vWp.y,.4)*step(vMt.z,0.)); pane=0.; }
 float dk=vSt.z; if(dk>0.){ float l=dot(al,vec3(.3,.59,.11)); float st=.5+.5*sin(vWp.x*1.7+vWp.z*1.3)*sin(vWp.y*.8+vWp.x*.6+rn*20.); vec3 g=vec3(l)*vec3(.80,.76,.68)*(.62+.3*st); al=mix(al,g,dk*.9); pane*=1.-dk*.75; }
 al=mix(al,vec3(.90)*vTi.rgb*(.62+.38*clamp(dot(al,vec3(.34,.5,.16))*1.6,0.,1.)),uLayer);
 al*=1.-rec*.62;
 float wetR=0.; if(uWx.x>.005){ float up=smoothstep(.55,.9,mN.y), w=uWx.x*(1.-uLayer); wetR=vMt.x==M_LEAF?0.:w*up*step(.999,built)*(.3+.7*smoothstep(.42,.60,vn(vWp.xz*.31))); al*=1.-w*(.09+.21*up+.12*wetR); }
 float snowA=0.; if(uSnow>.004&&vMt.x!=M_WATER){ float s=uSnow*(1.-uLayer)*step(.999,built), lf=vMt.x==M_LEAF?1.:0., n=vn(vWp.xz*.42)*.62+vn(vWp.xz*1.7)*.38; snowA=mix(smoothstep(.42,.85,mN.y)*smoothstep(1.04-s*1.24,1.24-s*1.24,n+.1),smoothstep(-.25,.6,mN.y+(tx.g-.4)*.6)*s*.9,lf);
 #ifndef M_STATE
 snowA*=.8; if(vCl.a>.25&&uCar.x>.003) snowA*=1.-uCar.x*(pane>.5&&mFx==7.?.94:.6); // 附身時：車窗擦乾淨，車身只剩薄薄一層雪
 #endif
 al=mix(al,vec3(.80,.845,.91)*(.95+.08*n),snowA*.95); pane*=1.-snowA; wetR*=1.-snowA; }
 if(vMt.x==M_LEAF){ float ba=max(0.,dot(-mN,uSunDir)*.5+.5); al*=1.+.10*(1.-uNight); lfE=al*(.05+.13*ba*ba)*(1.-.7*snowA)*uSunCol*(1.-uLayer)*(1.-uNight*.9); }
 diffuseColor.rgb=al;
`;
const FEMI = /* glsl */`#include <emissivemap_fragment>
 { float day=1.-uNight, live=(1.-uLayer)*step(.999,built); vec3 vd=normalize(vWp-cameraPosition); vec3 rfN=mN; float gl=mFx==27.?0.:vCl.a; bool shopW=mFx==1.&&vMt.z>0.; float pr=isW?pane:shopW?pane*.6:0.; pr=max(max(pr,gl),wetR*.62)*(1.-snowA);
 if(pr>.01){ vec2 cc=floor(tuv*(vMt.z>0.?4.:1.)); bool wtr=vMt.x==M_WATER&&mN.y>.9; if(wtr){ /* 池水：細細的波紋，整池是連續的 */ vec2 wq=vWp.xz*1.1+vec2(uTime*.35,uTime*.22), wr=vWp.zx*2.3-vec2(uTime*.4,uTime*.18); rfN=normalize(mN+vec3(vn(wq)+vn(wr)*.6-.8,0.,vn(wq+31.)+vn(wr+17.)*.6-.8)*.075); } else if(isW&&gl==0.){ rfN=normalize(mN+(vec3(h21(cc+1.7),h21(cc+9.1),h21(cc+4.4))-.5)*.07); } vec3 rd=reflect(vd,rfN); bool cw=isW&&vMt.x>=M_G0&&vMt.x<=M_G1; float fz=pow(1.-clamp(dot(-vd,rfN),0.,1.),3.), fr=cw?.34+.60*fz:isW?.20+.62*fz:.14+.62*fz; vec3 sk=mRef(rd,isW?vWp:vWp*0.,wtr||!isW&&mN.y>.9?1.:0.);
 #ifdef LUX
 if(vMt.z>0.) sk=luxGlass(sk,rd,vWp+vec3(0.,vOy,0.));
 #endif
 float gn=pow(max(0.,dot(rd,uSunDir)),isW?420.:90.)*(1.-rec); sk+=uSunCol*gn*(isW?2.6:.55)*(1.-uNight); float k=pr*fr*(1.-uLayer)*(1.-max(vSt.z,0.)*.7)*(1.-rec*.5); diffuseColor.rgb*=1.-k*.8; totalEmissiveRadiance+=sk*k*(isW?vec3(1.):diffuseColor.rgb*1.5); }
 if(mFx==27.){ vec3 rd=reflect(vd,spN); float k=(.05+.58*pow(1.-clamp(dot(-vd,spN),0.,1.),3.6))*(1.-uLayer)*(1.-spS*.5)*(1.-max(vSt.z,0.)*.7); vec3 sk=mRef(rd,vWp,1.)+uSunCol*pow(max(0.,dot(rd,uSunDir)),300.)*1.5*(1.-uNight); diffuseColor.rgb*=1.-k*.8; totalEmissiveRadiance+=sk*k+al*vec3(1.,.93,.80)*.17*(1.-uNight); /* 乳白的水會把光散開，陰影裡也不會變成深藍 */ }
 totalEmissiveRadiance+=lfE;
 #ifndef M_STATE
 if(uCar.x>.003&&gl>.25&&uLayer<.5){ // 附身時路上的車：車窗是深色玻璃，烤漆外面一層亮光漆，映出天空、街景和頭上的路燈
  bool gs=isW&&pane>.5; vec3 cr=reflect(vd,mN); float fz=pow(1.-clamp(dot(-vd,mN),0.,1.),4.), F=((gs?.13:.045)+(gs?.62:.50)*fz)*uCar.x*(1.-snowA)*(1.-uLayer); vec3 cs=mRef(cr,vec3(0.),0.)*.9;
  #ifdef LUX_GLASS
  vec4 h=lxC.w>0.&&length(vViewPosition)<45.?luxTrace(-vViewPosition,(viewMatrix*vec4(cr,0.)).xyz,70.):vec4(0.); if(h.a>0.) cs=mix(cs,min(textureLod(lxH,h.xy,0.).rgb,vec3(3.)),h.a);
  #endif
  if(uNight>.02&&cr.y>.05){ vec3 l=texture2D(uLM,(vWp.xz+cr.xz*min((8.5-vWp.y)/cr.y,70.))/2048.+.5).rgb; cs+=l*smoothstep(gs?.72:.55,gs?1.:.9,max(l.r,max(l.g,l.b)))*uNight*(gs?1.7:2.4); }
  cs+=uSunCol*pow(max(0.,dot(cr,uSunDir)),gs?700.:260.)*(gs?5.:2.2)*(1.-uNight);
  if(gs) diffuseColor.rgb*=mix(1.,mix(.42,.12,uNight),uCar.x); diffuseColor.rgb*=1.-F; totalEmissiveRadiance+=cs*F; }
 if(uNight>.02){ vec3 lm=texture2D(uLM,vWp.xz/2048.+.5).rgb; totalEmissiveRadiance+=diffuseColor.rgb*lm*uNight*(1.-.38*uCar.x)*(1.-uLayer)*(.62+.38*mN.y)*exp(-max(vWp.y-hB(vWp.xz),0.)*.10)+al*.018*uNight; }
 #endif
 float pw=vSt.x*(1.-step(.5,vSt.z))*live*uGlow;
 #ifdef M_STATE
 if(gfl>1.5&&uNight>.02&&mFx!=2.){ // 城市夜景：屋頂輪廓的光帶、由上往下洗的燈，高樓多幾道腰帶；燈光秀時全城一起變色
  float t=gtop-vWp.y, wl=1.-abs(mN.y), big=smoothstep(15.,34.,gtop), sd=fract(rn*17.3), kk=mix(.42,1.,big); vec3 gc=sd<.40?vec3(1.,.78,.48):sd<.54?vec3(1.,.50,.20):sd<.72?vec3(.26,.62,1.):sd<.86?vec3(.70,.38,1.):vec3(.22,.95,.78); gc=mix(vec3(1.,.76,.46),gc,big); gc=mix(gc,mHue(fract(rn*5.3)+uTime*.02),step(.80,fract(rn*9.7))*big);
  if(uShow.x>.001){ float d=length(vWp.xz-uShow.yz); gc=mix(gc,mHue(d*.0026-uTime*.10+vWp.y*.0035)*.85+.15,uShow.x); kk*=mix(1.,.30+1.25*smoothstep(-.35,1.,sin(d*.020-uTime*2.4+vWp.y*.05)),uShow.x); }
  float wash=exp(-max(t,0.)*mix(.42,.125,big))*wl*(t<0.?exp(t*.5):1.), ln=smoothstep(.30,.16,abs(t-.42))*wl, bq=abs(fract((t-.42)/14.4+.5)-.5)*14.4, bd=big*wl*step(4.,t)*step(4.,vWp.y)*smoothstep(.22,.10,bq)*(.35+.65*smoothstep(-.2,1.,sin(uTime*.9-t*.12+rn*40.)));
  totalEmissiveRadiance+=(al*(.12+wash*1.5)*step(.001,wash)*wash*1.1+vec3(ln*.95+bd*.55))*gc*uNight*kk*pw; }
 totalEmissiveRadiance+=vec3(1.,.74,.40)*glamp*uNight*1.6*pw;
 #endif
 if(mFx==0.&&pane>.02&&uNight>.01){ vec2 cc=floor(tuv*2.); float sd=floor(rn*251.)+dot(floor(mN.xz*2.+.5),vec2(13.,29.)); float h=h21(cc+vec2(sd,sd*1.7)), h2=h21(cc*1.3+sd+31.); float wd=tFw*2.; float on=mix(step(h,uLit),uLit,smoothstep(.5,1.2,wd)); vec3 wc=mix(vec3(1.,.72,.36),h2>.72?vec3(.80,.92,1.):vec3(1.,.84,.55),step(.45,h2)); totalEmissiveRadiance+=wc*pane*mix(.12,1.,smoothstep(.4,.7,pane))*on*(.35+.65*h2)*(.45+.75*dot(tx.rgb,vec3(.33)))*uNight*1.5*pw; }
 else if(mFx==1.||mFx==24.) totalEmissiveRadiance+=al*pane*(uNight*1.15*mix(1.,uShop,.85)+.10*day)*pw;
 else if(mFx==16.) totalEmissiveRadiance+=al*(.42*day+1.05*uNight)*(1.-uLayer);
 else if(mFx==15.) totalEmissiveRadiance+=vec3(1.,.85,.6)*pane*(.24+.9*dot(tx.rgb,vec3(.33)))*uNight*pw;
 else if(mFx==8.) totalEmissiveRadiance+=al*(vMt.x==M_WATER?.62:pane)*uNight*1.5*pw;
 else if(mFx==27.) totalEmissiveRadiance+=al*mix(vec3(.80,1.,.90),vec3(1.,.80,.52),exp(-spE*1.3)*.85)*(.10+.42*exp(-spE*.9))*uNight*pw; // 晚上池邊的燈從水裡透出來
 else if(mFx==21.) totalEmissiveRadiance+=al*vec3(1.,.92,.80)*uNight*.62*exp(-max(vWp.y-hB(vWp.xz),0.)*.028)*pw;
 else if(mFx==9.) totalEmissiveRadiance+=al*(.25+uNight*1.6)*(1.-uLayer);
 else if(mFx==2.) totalEmissiveRadiance+=al*(.2+1.6*step(.5,fract(uTime*1.6)))*(.35+.65*uNight)*pw; }
`;
function patch(m, state, depth) {
  m.onBeforeCompile = s => {
    for (const k in U) s.uniforms[k] = U[k]; if (m.userData.own) Object.assign(s.uniforms, m.userData.own);
    const def = (state ? '#define M_STATE\n' : '') + (state && !m.userData.flat ? '#define M_DEEP\n' : '') + `#define V_LEAF ${META.leaf.i}.\n#define V_PLAIN ${META.plain.i}.\n`; s.vertexShader = def + s.vertexShader.replace('#include <common>', '#include <common>\n' + VPARS + (depth ? '' : '\nvarying vec2 vTuv; varying vec4 vCl; flat varying vec4 vMt; varying vec4 vSt; varying vec4 vTi; varying vec3 vWp; varying vec3 vWn; varying vec3 vLy; varying float vOy;\n'));
    if (depth) { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'mInit(); vec3 transformed = mPos(position);'); return }
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'mInit(); vec3 objectNormal = mSpin(normal,true);').replace('#include <begin_vertex>', `vec3 transformed = mPos(position); vTuv=aUv; vCl=aCol; vMt=aMat; vSt=mState; vTi=vec4(1.,1.,1.,0.);
 if(mLid>.5){ vMt=vec4(V_PLAIN,7.,0.,aMat.w); vCl=vec4(.74,.73,.70,0.); }
#ifndef M_STATE
 if(aMat.y>=10.&&aMat.y<14.){ vTuv=vec2(0.); vMt.y=7.; if(aMat.y>=12.) vCl.rgb=mix(vCl.rgb,vec3(.62,.64,.66),aRoll.z*step(.3,vCl.r)); }
#else
 if(aMat.y>=10.&&aMat.y<14.){ vTuv=vec2(0.); vMt.z=0.; vMt.y=aMat.y<12.?7.:8.; }
#endif
#ifdef HAS_STATE
 vTi.rgb=iTint; if(vTi.rgb==vec3(0.)) vTi.rgb=vec3(1.);
#endif
#ifdef iFlag
 vTi.w=iFlag;
#endif
 { vec4 w=mObj*vec4(transformed,1.); vWp=w.xyz; vOy=mObj[3].y; float sy=length(mObj[1].xyz); vWp.y-=mObj[3].y; vLy=vec3(transformed.x,mOy*sy,abs(objectNormal.y)<.5?1./sy:0.); vWn=mat3(mObj)*objectNormal; }`);
    s.fragmentShader = def + `#define M_LEAF ${META.leaf.i}.\n#define M_GRASS ${META.grass.i}.\n#define M_PADDY ${META.paddy.i}.\n#define M_H0 ${META.hA.i}.\n#define M_H1 ${META.tC.i}.\n#define M_G0 ${META.gB.i}.\n#define M_G1 ${META.gW.i}.\n#define M_CONC ${META.conc.i}.\n#define M_ROOFC ${META.roofc.i}.\n#define M_PU ${META.pu.i}.\n#define M_WATER ${META.water.i}.\n#define M_TILEW ${META.tileW.i}.\n` + s.fragmentShader.replace('#include <common>', '#include <common>\n' + FPARS + (m.userData.ghost ? 'uniform vec3 uGhost;' : '')).replace('#include <map_fragment>', FMAP).replace('#include <color_fragment>', '#ifdef USE_COLOR\n if(mFx!=7.&&mFx!=9.&&mFx!=15.&&mFx!=24.&&mFx!=27.) diffuseColor.rgb*=vColor;\n#endif').replace('#include <emissivemap_fragment>', FEMI).replace('#include <opaque_fragment>', (m.userData.ghost ? 'outgoingLight=mix(outgoingLight,uGhost*(.35+.65*dot(outgoingLight,vec3(.33))*1.6),.55);' : '') + '\n#include <opaque_fragment>');
  }; m.customProgramCacheKey = () => 'city' + (state ? 1 : 0) + (depth ? 'd' : '') + (m.userData.ghost ? 'g' : ''); return m
}
export function makeMaterials(T, atlas) {
  Object.assign(U, { uAtlas: { value: atlas }, uNight: { value: 0 }, uTime: { value: 0 }, uLayer: { value: 0 }, uLit: { value: .62 }, uGlow: { value: 1 }, uShop: { value: 1 }, uSkyTop: { value: new T.Color('#5b9bd6') }, uSkyHor: { value: new T.Color('#dcebf2') }, uLM: { value: null }, uRel: { value: null }, uShow: { value: new T.Vector4(0, 0, 0, 0) }, uSunDir: { value: new T.Vector3(-.42, .68, .6) }, uSunCol: { value: new T.Color(3.6, 3.4, 3) }, uWx: { value: new T.Vector4 }, uSnow: { value: 0 }, uSea: { value: new T.Vector4(0, 1, 0, 0) }, uWind: { value: new T.Vector4(.1, .03, .1, 0) }, uCar: { value: new T.Vector4 } });
  materials.building = patch(new T.MeshLambertMaterial(), 1); materials.vehicle = patch(new T.MeshLambertMaterial(), 0); materials.prop = materials.vehicle;
  materials.depth = patch(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), 1, 1); materials.propDepth = patch(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), 0, 1);
  const g = new T.MeshLambertMaterial({ transparent: true, opacity: .78, depthWrite: true }); g.userData = { ghost: 1, own: { uGhost: { value: new T.Color('#7fe0a8') } } }; g.uniforms = g.userData.own; materials.ghost = patch(g, 0); return materials
}
let SKY; export function setSky(T, n) { SKY ||= { t0: new T.Color('#5b9bd6'), t1: new T.Color('#0a1530'), h0: new T.Color('#dcebf2'), h1: new T.Color('#2a3350') }; U.uSkyTop.value.copy(SKY.t0).lerp(SKY.t1, n); U.uSkyHor.value.copy(SKY.h0).lerp(SKY.h1, n) }
