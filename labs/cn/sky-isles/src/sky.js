// 天空：渐变、太阳/月亮、星星、卷云、远处的积雨云、风暴顶盖、极光。每一幕一套颜色，按拍子过渡
import * as T from 'three';
import { U, LIB, shared, col, lerp, sm } from './gfx.js';
const D = Math.PI / 180, dir = (az, el) => new T.Vector3(Math.sin(az * D) * Math.cos(el * D), Math.sin(el * D), -Math.cos(az * D) * Math.cos(el * D));
//           天顶       中段       地平线     下方        太阳方向       阳光            雾          向阳雾      [雾密度,衰减,基准高,上限]  环境上/下         云亮面     云暗面       [云顶高,起伏,厚,浓]    强调色     sky:[星,极光,风暴,卷云]  曝光
const P = {
  dusk: ['#17367c', '#7a7fc4', '#ff9f5e', '#a8627f', dir(-58, 13), ['#ffbf78', 6.5], '#c97f86', '#ffb877', [.00040, .013, 0, .93], ['#6f86d8', .62], ['#d98f86', .34], ['#ffd2a0', 1.75], ['#5661a6', .62], [-6, 30, 24, .075], ['#ffb45a', 1], [.25, 0, 0, .75], 1.0],
  night: ['#050a20', '#0e2258', '#2766a0', '#0e2350', dir(-48, 34), ['#c4dcff', 3.6], '#123060', '#3a78b0', [.00042, .012, 0, .9], ['#4f7ad0', .42], ['#1f5a80', .32], ['#9cc8ff', .62], ['#0b1a44', .62], [-14, 34, 24, .075], ['#5fe0ff', 1.2], [1, 1, 0, .15], 1.12],
  gold: ['#2f6cc8', '#8db8ea', '#ffe2ad', '#f3cfae', dir(-76, 30), ['#ffdba0', 7.0], '#d9cdc6', '#ffdfa6', [.00034, .013, 0, .93], ['#8fb2f4', .62], ['#e6c79a', .38], ['#ffe9c4', 1.8], ['#6f84cf', .62], [-11, 37, 27, .080], ['#ffd27a', 1], [0, 0, 0, .8], 1.0],
  day: ['#1c5fcd', '#6aaef2', '#cfe6fa', '#c3dcf4', dir(128, 40), ['#fff1d6', 6.6], '#b4d0ee', '#fff0d2', [.00030, .013, 0, .93], ['#8fbcff', .66], ['#cfe0c0', .36], ['#fff4e2', 1.75], ['#5e8fdc', .66], [-14, 38, 27, .080], ['#ffe08a', 1.1], [0, 0, 0, .8], .92]
};
const KEY = [[0, 'day'], [.55, 'gold'], [1.1, 'dusk'], [2, 'night'], [99, 'night']];       // 0 上午，.55 下午，1.1 黄昏，2 夜晚
const ENV = Object.keys(P);
for (const k of ENV) { const p = P[k]; for (const i of [0, 1, 2, 3, 6, 7]) p[i] = col(p[i]); for (const i of [5, 9, 10, 11, 12, 14]) p[i] = col(p[i][0], p[i][1]); }
export const cloudU = { uCLit: { value: new T.Color() }, uCSh: { value: new T.Color() }, uCl: { value: new T.Vector4() } };
export let exposure = 1;
const near = b => { let i = 1; while (KEY[i][0] < b) i++; const a = KEY[i - 1], c = KEY[i]; return [P[a[1]], P[c[1]], a[0] === c[0] ? 1 : sm(a[0], c[0], b), a[1], c[1]]; };
export function setSky(b) {
  const [p, q, t] = near(b), C = (u, i) => u.value.copy(p[i]).lerp(q[i], t);
  C(U.uZen, 0); C(U.uMid, 1); C(U.uHor, 2); C(U.uGnd, 3); U.uSun.value.copy(p[4]).lerp(q[4], t).normalize(); C(U.uSunC, 5); C(U.uFogA, 6); C(U.uFogB, 7); C(U.uAmbTop, 9); C(U.uAmbBot, 10); C(cloudU.uCLit, 11); C(cloudU.uCSh, 12); C(U.uAcc, 14);
  const v = (i, k) => lerp(p[i][k], q[i][k], t); U.uFog.value.set(v(8, 0), v(8, 1), v(8, 2), v(8, 3)); cloudU.uCl.value.set(v(13, 0), v(13, 1), v(13, 2), v(13, 3)); U.uSky.value.set(v(15, 0), v(15, 1), v(15, 2), v(15, 3)); exposure = lerp(p[16], q[16], t);
}
export const SKYFN = /* glsl */`
uniform vec3 uZen,uMid,uHor,uGnd; uniform vec4 uSky;
float F2(vec2 p,float l){return textureLod(tFbm,p,l).r;}
vec3 skyBase(vec3 d){float h=d.y;vec3 c=h>0.?mix(uHor,mix(uMid,uZen,smoothstep(.12,.85,h)),1.-exp(-h*7.5)):mix(uHor,uGnd,1.-exp(h*9.));
  float s=SAT(dot(d,uSun));c+=uSunC*(pow(s,6.)*.022+pow(s,48.)*.06+pow(s,420.)*.30)*(1.-uSky.z*.85);return c;}
vec4 ck_(float az,float y,float sc,float fi,float sg,float fa,float fy){return vec4(textureGrad(tFbm,vec2(az*sc*.16+fi*.37+uTime*.0004*(3.-fi),fi*.31),vec2(fa*sc*.16,0.),vec2(0.)).r,textureGrad(tFbm,vec2(az*sc*.42+fi,y*sc*.9),vec2(fa*sc*.42,0.),vec2(0.,fy*sc*.9)).g,textureGrad(tFbm,vec2(az*sc*1.2,y*sc*2.6)+fi*.3,vec2(fa*sc*1.2,0.),vec2(0.,fy*sc*2.6)).g,textureGrad(tFbm,vec2(az*sc*.42+fi+.012*sg,y*sc*.9+.012),vec2(fa*sc*.42,0.),vec2(0.,fy*sc*.9)).g);}
vec3 sky(vec3 d,float hq){
  vec3 c=skyBase(d);float up=max(d.y,0.);
  // 星星
  if(uSky.x>.01&&hq>.5){vec3 a=abs(d);vec2 q=a.y>max(a.x,a.z)?d.xz/a.y:a.x>a.z?d.zy/a.x+7.:d.xy/a.z+13.;for(int i=0;i<2;i++){vec2 g=q*(i==0?95.:210.);vec2 id=floor(g),f=fract(g)-.5;float r=h21(id+float(i)*17.);vec2 o=vec2(h21(id+3.1),h21(id+9.7))-.5;float m=length(f-o*.7);float b=smoothstep(i==0?.10:.13,0.,m)*step(i==0?.86:.8,r)*(.35+.65*h21(id+5.))*(.75+.25*sin(uTime*(1.+r*4.)+r*40.));c+=mix(vec3(.7,.82,1.),vec3(1.,.88,.7),h21(id+1.7))*b*uSky.x*smoothstep(.02,.35,d.y)*(i==0?2.4:1.);}
    // 银河
    vec3 ax=normalize(vec3(.55,.35,.76));float mw=dot(d,ax);float band=exp(-mw*mw*14.);vec2 mp=vec2(dot(d,normalize(vec3(.81,0.,-.586)))*1.5,mw*1.4);float n=F2(mp*1.1,1.)*.7+F2(mp*3.7+.3,0.)*.5;c+=mix(vec3(.22,.32,.75),vec3(.75,.5,.8),n)*band*smoothstep(.45,1.05,n)*uSky.x*.24*smoothstep(0.,.4,d.y);}
  // 太阳 / 月亮
  float s=dot(d,uSun);
  if(uSky.y>.02){float r=acos(clamp(s,-1.,1.))/.052;if(r<1.){vec3 t=normalize(cross(uSun,vec3(0,1,0))),b2=cross(t,uSun);vec2 m=vec2(dot(d,t),dot(d,b2))/.052;float cr=textureLod(tFbm,m*.16+.2,0.).b*.6+textureLod(tFbm,m*.5+.6,0.).g*.4;c=mix(c,vec3(.93,.96,1.)*(1.35-.75*smoothstep(.35,.8,cr))*(1.-.35*r*r),uSky.y*smoothstep(1.,.96,r));}c+=vec3(.45,.62,1.)*(exp(-max(r-1.,0.)*.55)*.28+exp(-max(r-1.,0.)*.12)*.10)*uSky.y*step(1.,r);}
  else c+=uSunC*smoothstep(.99955,.99985,s)*6.*(1.-uSky.z);
  // 卷云
  if(uSky.w>.01&&d.y>.015){vec2 q=d.xz/(d.y+.12);float a=F2(q*vec2(.055,.11)+uTime*.0012,0.),b=F2(q*vec2(.21,.37)+a*.25,0.);float m=smoothstep(.5,.86,a*.62+b*.42)*smoothstep(.015,.16,d.y);vec3 lit=mix(uHor*1.15,uSunC*.16+uMid*.5,smoothstep(.0,.6,d.y))+uSunC*pow(SAT(s),9.)*.13;c=mix(c,lit,m*uSky.w*.8);}
  // 地平线上的积云剪影：三层
  if(d.y>-.05&&d.y<.5&&uSky.z<.98){float az=atan(d.x,-d.z),fa=min(fwidth(az),fwidth(az<0.?az+6.2831853:az)),fy=fwidth(d.y),kw=smoothstep(2.35,3.14159,abs(az))*.5,sg=sign(uSun.x*d.z*-1.-uSun.z*d.x*-1.);for(int i=0;i<3;i++){float fi=float(i),sc=1.6+fi*1.1;vec4 kk=ck_(az,d.y,sc,fi,sg,fa,fy);if(kw>0.)kk=mix(kk,ck_(az-sign(az)*6.2831853,d.y,sc,fi,sg,fa,fy),kw);float H=(.05+.115*(2.-fi)*.5)*(.25+1.25*smoothstep(.38,.72,kk.x));float bl=kk.y,b2=kk.z;float e=H+(bl-.5)*.06*(H/.08)+(b2-.5)*.018;float m=smoothstep(0.,.006,e-d.y)*smoothstep(-.05,.0,d.y);
      vec2 g=vec2(kk.w-bl,0.);float li=SAT(.5-g.x*3.2+(bl-.45)*.9)*smoothstep(-.2,1.2,(d.y/max(e,.01)));vec3 cl=mix(mix(uFogA,uMid,.45)*.62,uSunC*.115+uHor*.55,li)+uSunC*pow(SAT(s),12.)*.10*li;cl=mix(cl,mix(uFogA,uFogB,pow(SAT(s),5.)),.38+.16*fi);c=mix(c,cl,m*(1.-uSky.z)*(1.-uSky.y*.45));}}
  // 风暴：旋转的云顶，中心有风眼
  if(uSky.z>.01&&d.y>-.02){vec3 e=normalize(vec3(uCoreP.x-uCam.x,max(uCoreP.y-uCam.y,0.)+900.,uCoreP.z-uCam.z));vec2 q=d.xz/(d.y+.16),o=e.xz/(e.y+.16);vec2 r=q-o;float R=length(r),A=atan(r.y,r.x);float sw=A+1.9*log(R+.12)-uTime*.045;
      vec2 w=vec2(cos(sw),sin(sw))*(.35+R*.12);float n1=F2(w*.33+.1,0.),n2=F2(w*.9+n1*.3,0.),n3=texture(tFbm,q*.16+uTime*.004).g;float den=smoothstep(.22,.78,n1*.6+n2*.32+n3*.2);float lit=smoothstep(.35,.9,F2(w*.33+.115,0.)*.6+n3*.45);
      vec3 cl=mix(uZen*.6,mix(uHor,uFogB,.4)*1.15,lit*.75)*(0.55+.6*den);float fl=0.;for(int i=0;i<3;i++){float fi=float(i),tt=uTime*(.7+.23*fi)+fi*7.;float k=floor(tt),ph=fract(tt);vec2 c0=(vec2(h11(k+fi*31.),h11(k*1.7+fi*13.))-.5)*7.;fl+=step(.45,h11(k*3.1+fi))*exp(-ph*9.)*(.6+.4*sin(ph*70.))*exp(-dot(q-c0,q-c0)*.9);}
      cl+=(uFlashC*(fl*1.5+uFlash*.7)+uAcc*.05)*(.25+den*.9)*(.4+.8*n2);cl+=uCoreC*.05*exp(-R*1.3)*(1.4-den);c=mix(c,cl,uSky.z*smoothstep(-.02,.16,d.y));}
  // 极光
  if(uSky.y>.01&&d.y>.04){vec3 A=vec3(0.);float j_=dth_(gl_FragCoord.xy);for(int i=0;i<14;i++){float fi=(float(i)+j_)/14.,h=1.1+fi*1.5;vec2 q=d.xz/d.y*h;float w=F2(q*.028+vec2(uTime*.0022,0.),1.),l=F2(vec2(q.x*.045+w*.55,q.y*.02+w*.3+uTime*.0011),0.);float rb=smoothstep(.055,0.,abs(l-.52))*smoothstep(.32,.62,F2(q*.017+.4,2.));float ray=.55+.75*F2(vec2(q.x*.34+w*2.,q.y*.10),0.);A+=mix(vec3(.12,1.,.55),vec3(.45,.25,1.),smoothstep(.12,.85,fi))*rb*ray*exp(-fi*2.1);}c+=A*.19*uSky.y*smoothstep(.04,.3,d.y)*(1.-smoothstep(.75,1.,d.y)*.4);}
  return c;}
`;
export const skyU = { uZen: U.uZen, uMid: U.uMid, uHor: U.uHor, uGnd: U.uGnd, uSky: U.uSky };
export function makeSky(renderer) {
  const mk = hq => new T.ShaderMaterial({ uniforms: shared(skyU), side: T.BackSide, depthWrite: false, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*(position*50.),1.);gl_Position=vec4(p.xy,p.w*.999999,p.w);}', fragmentShader: LIB + SKYFN + `varying vec3 vD;void main(){gl_FragColor=vec4(sky(normalize(vD),${hq ? '1.' : '0.'}),1.);}` });
  const mesh = new T.Mesh(new T.BoxGeometry(2, 2, 2), mk(true)); mesh.frustumCulled = false; mesh.renderOrder = 900;
  // 每一幕各烘焙一张环境反射
  const pm = new T.PMREMGenerator(renderer), sc = new T.Scene(), m2 = new T.Mesh(mesh.geometry, mk(false)); m2.frustumCulled = false; sc.add(m2); const maps = {};
  const NE = 8; for (let i = 0; i <= NE; i++) { setSky(i / NE * 2); maps[i] = pm.fromScene(sc, 0, .1, 100).texture; }
  pm.dispose();
  return { mesh, env: b => maps[Math.max(0, Math.min(NE, Math.round(b / 2 * NE)))] };
}
