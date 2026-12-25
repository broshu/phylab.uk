// 渲染管线：主画面（每帧错开不到一个像素）→ 环境遮蔽 → 体积云 → 合成+光柱 → 多帧累积、放大到屏幕分辨率 → 泛光 → 锐化+调色
import * as T from 'three';
import { U, LIB, shared, clamp } from './gfx.js';
import { cloudU, SKYFN, skyU } from './sky.js';
const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); tri.setAttribute('uv', new T.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
const cam = new T.OrthographicCamera(), scn = new T.Scene(), quad = new T.Mesh(tri); quad.frustumCulled = false; scn.add(quad);
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (fs, u, d) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, uniforms: u, depthTest: false, depthWrite: false, defines: d || {} });
const V = v => ({ value: v }), hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const erf = x => { const t = 1 / (1 + .3275911 * x); return 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x); };
export const NB = 8;        // 最多同时跟踪几件会动的大东西
export class Post {
  constructor(r) {
    this.r = r; this.scale = 1; this.cloudW = 720; this.fc = 0; this.k = 0; this.h = 0; this.jit = [0, 0]; this.pj = [0, 0]; this.fresh = 2;       // cloudW：体积云按这个宽度画，再放大合成
    // HDR 画面用 32 位格式（11+11+10），比 64 位省一半读写；设备不支持就退回 64 位
    const gl = r.getContext(), ok = !!gl.getExtension('EXT_color_buffer_float');
    this.hdr = ok ? { type: T.UnsignedInt101111Type, format: T.RGBFormat, internalFormat: 'R11F_G11F_B10F' } : { type: T.HalfFloatType };
    const M = { uIVP: V(new T.Matrix4()), uPVP: V(new T.Matrix4()), uNF: V(new T.Vector2()), tDepth: V(null), uRes: V(new T.Vector2()), uCRes: V(new T.Vector2()) }; this.M = M;
    const DEP = `uniform sampler2D tDepth;uniform mat4 uIVP;uniform vec2 uNF;vec3 wpos(vec2 uv,float z){vec4 p=uIVP*vec4(uv*2.-1.,z*2.-1.,1.);return p.xyz/p.w;}float ln(float z){return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}`;
    // —— 环境遮蔽：墙角、缝里、东西贴着地面的地方暗一点。半分辨率，每帧换一组方向 ——
    this.aoP = pass(DEP + `uniform vec2 uTan;uniform float uPx,uFr;ivec2 S;vec3 vp(ivec2 p){p=clamp(p,ivec2(0),S-1);float d=ln(texelFetch(tDepth,p,0).r);return vec3(((vec2(p)+.5)/vec2(S)*2.-1.)*uTan*d,-d);}
      float ig(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){S=textureSize(tDepth,0);ivec2 c=clamp(ivec2(gl_FragCoord.xy)*2,ivec2(1),S-2);vec3 P=vp(c);if(-P.z>70.){gl_FragColor=vec4(1.);return;}vec3 r=vp(c+ivec2(1,0))-P,l=P-vp(c-ivec2(1,0)),u=vp(c+ivec2(0,1))-P,d=P-vp(c-ivec2(0,1));vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d));
        float R=.85,pr=min(R*uPx/-P.z,120.);if(pr<2.){gl_FragColor=vec4(1.);return;}float ph=fract(ig(gl_FragCoord.xy)+uFr)*6.2832,j=fract(ig(gl_FragCoord.yx+17.)+uFr*1.618),s=0.;P+=n*.004*-P.z*.2;
        for(int i=0;i<N;i++){float a=(float(i)+j)/float(N),t=ph+a*31.416;vec3 v=vp(c+ivec2(vec2(cos(t),sin(t))*max(1.5,a*a*pr)))-P;float vv=dot(v,v);s+=max(0.,dot(v,n)/sqrt(vv+1e-5)-.10)*max(0.,1.-vv/(R*R));}
        gl_FragColor=vec4(pow(max(0.,1.-s*2.1/float(N)),1.35));}`, { ...M, uTan: V(new T.Vector2()), uFr: U.uFr, uPx: V(1) }, { N: 9 });
    // —— 体积云海 ——
    this.cloud = pass(LIB + SKYFN + DEP + /* glsl */`
      precision highp sampler3D;uniform sampler3D tVol;uniform vec3 uCLit,uCSh;uniform vec4 uCl;uniform vec2 uCRes;
      float mac(vec2 p){float a=textureLod(tFbm,p*.00042+uTime*.00012,0.).g,b=textureLod(tFbm,p*.00171+vec2(.3,.7)-uTime*.0003,0.).g,c=textureLod(tFbm,p*.00013+.21,0.).r;return uCl.x+uCl.y*((a*.72+b*.34)*1.5-.95+(c-.5)*1.3);}
      float den(vec3 p,float H,float lod){float q=(H-p.y)/uCl.z;if(q<=0.)return 0.;vec3 w=vec3(uTime*1.1,-uTime*.5,uTime*.6);float n=textureLod(tVol,(p+w)*vec3(.0088,.0105,.0088),0.).r;if(lod<1.)n=n*.68+textureLod(tVol,(p+w*1.7)*.0305,0.).r*.32;float d=min(q*1.35,1.)-(1.-n)*1.02*(1.-.45*min(q,1.));return SAT(d*2.4);}
      void sea(vec3 ro,vec3 rd,float tm,float jit,inout vec4 O,inout float OD){
        float Ht=uCl.x+uCl.y*1.25+3.,Hb=uCl.x-uCl.y-uCl.z*3.5,t0=0.,t1=min(tm,11000.);
        if(ro.y>Ht){if(rd.y>=-1e-4)return;t0=(Ht-ro.y)/rd.y;}else if(rd.y>1e-4)t1=min(t1,(Ht-ro.y)/rd.y);
        if(rd.y<-1e-4)t1=min(t1,(Hb-ro.y)/rd.y);if(t0>=t1)return;
        float mu=dot(rd,uSun),ph=.62+.9*pow(SAT(mu*.5+.5),5.)+2.1*pow(SAT(mu),26.);vec2 Lh=normalize(uSun.xz+1e-4);
        float t=t0,Tr=1.,wd=0.,ws=0.;vec3 S=vec3(0.);t+=max(2.4,t*.011)*jit;
        for(int i=0;i<STEPS;i++){
          if(t>t1||Tr<.02)break;vec3 p=ro+rd*t;float H=mac(p.xz),ab=p.y-H,dt=max(2.4,t*.0115);
          if(ab>1.5){t+=max(dt,ab/(max(-rd.y,0.)+.42));continue;}
          float d=den(p,H,t>1800.?1.:0.);
          if(d>.004){float q=(H-p.y)/uCl.z;
            float s1=den(p+uSun*7.,mac(p.xz+uSun.xz*7.),1.),s2=den(p+uSun*22.,mac(p.xz+uSun.xz*22.),1.);float hs=mac(p.xz+Lh*70.)-(p.y+uSun.y*78.);float msh=smoothstep(-10.,26.,hs);
            float tau=(s1*8.+s2*20.)*uCl.w*1.5;float li=(exp(-tau)*.8+exp(-tau*.22)*.3)*(1.-.72*msh);li*=mix(1.,1.-exp(-d*5.-q*2.),.45);
            vec3 am=mix(uCSh,mix(uAmbTop,uCSh,.35)*1.5,SAT(1.-q*.75));
            vec3 cc=uCLit*li*ph+am*(.55+.45*SAT(1.-q));
            vec3 fv=uFlashP-p;cc+=uFlashC*uFlash*9000./(4000.+dot(fv,fv))*(.35+d);
            vec3 hv=uHero-p;cc+=uHeroC*160./(400.+dot(hv,hv));
            float dT=exp(-d*uCl.w*dt);float w=Tr*(1.-dT);S+=w*cc;wd+=w*t;ws+=w;Tr*=dT;t+=dt;
          }else t+=dt*1.35;
        }
        if(ws>0.){float D=wd/ws;vec3 c=S/ws;c=aerial(c,ro+rd*D);float f=smoothstep(4500.,10500.,D);c=mix(c,skyBase(normalize(vec3(rd.x,max(rd.y,.004),rd.z))),f);Tr=Tr<.03?0.:Tr;O=vec4(c*(1.-Tr),Tr);OD=D;}
      }
      void main(){
        float z=textureLod(tDepth,vUv,0.).r;vec3 wp=wpos(vUv,z),rd=wp-uCam;float tm=length(rd);rd/=tm;if(z>=1.)tm=1e5;
        ivec2 bp=ivec2(gl_FragCoord.xy)&3;int bi=bp.x+bp.y*4;const float BY[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);float jit=fract((BY[bi]+.5)/16.+uFr);
        vec4 O=vec4(0.,0.,0.,1.);float D=1e6;sea(uCam,rd,tm,jit,O,D);gl_FragColor=O;
      }`, shared({ ...skyU, ...cloudU, ...M, tVol: U.tVol }), { STEPS: 84 });
    // —— 光柱 ——
    this.rays = pass(DEP + `uniform sampler2D tCloud;uniform vec3 uSS;uniform float uFr;void main(){vec2 d=(uSS.xy-vUv)/float(N);vec2 p=vUv;float a=0.,w=1.,k=0.;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uFr);p+=d*j;for(int i=0;i<N;i++){float s=step(1.,textureLod(tDepth,p,0.).r)*textureLod(tCloud,p,0.).a;vec2 q=p-uSS.xy;q.x*=uSS.z;s*=exp(-dot(q,q)*7.);a+=s*w;k+=w;w*=.975;p+=d;}gl_FragColor=vec4(vec3(a/k),1.);}`, { ...M, tCloud: V(null), uSS: V(new T.Vector3()), uFr: U.uFr }, { N: 40 });
    // —— 合成 ——
    this.comp = pass(LIB + DEP + `uniform sampler2D tCol,tCloud,tRays,tAO;uniform vec2 uCRes;uniform float uRay;
      void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 c0=texelFetch(tCol,p,0);vec3 c=c0.rgb;float z=ln(texelFetch(tDepth,p,0).r);vec2 g=vUv*uCRes-.5,t=fract(g);t=t*t*(3.-2.*t);ivec2 b=ivec2(floor(g)),D=textureSize(tCloud,0)-1;vec4 a=vec4(0.);float w=0.;
        for(int j=0;j<2;j++)for(int i=0;i<2;i++){ivec2 q=clamp(b+ivec2(i,j),ivec2(0),D);float zz=ln(textureLod(tDepth,(vec2(q)+.5)/uCRes,0.).r),k=((i==0?1.-t.x:t.x)*(j==0?1.-t.y:t.y)+.02)*exp(-min(abs(zz-z)/z*18.,30.))+1e-5;a+=texelFetch(tCloud,q,0)*k;w+=k;}a/=w;
        if(z<70.){vec2 h=gl_FragCoord.xy*.5-.5,f=fract(h);ivec2 o=ivec2(floor(h)),S=textureSize(tAO,0)-1;float s=0.;w=0.;for(int j=0;j<2;j++)for(int i=0;i<2;i++){ivec2 q=clamp(o+ivec2(i,j),ivec2(0),S);float zz=ln(texelFetch(tDepth,q*2,0).r),k=((i==0?1.-f.x:f.x)*(j==0?1.-f.y:f.y)+.03)*exp(-min(abs(zz-z)/z*40.,30.))+1e-5;s+=texelFetch(tAO,q,0).r*k;w+=k;}c*=mix(1.,s/w,.82*smoothstep(70.,40.,z));}
        gl_FragColor=vec4(c*a.a+a.rgb+uSunC*texture(tRays,vUv).r*uRay,c0.a);}`, shared({ ...M, tCol: V(null), tCloud: V(null), tRays: V(null), tAO: V(null), uRay: V(0) }));
    // —— 多帧累积 —— 每帧的画面都错开一点点，把前面几十帧对齐叠起来，低分辨率也能拼出屏幕分辨率的细节
    // 对齐：静止的东西按深度算上一帧的位置；小人、会动的机关按各自挪动的距离算；草叶按晃动速度算。对不上的（刚露出来的、变了颜色的）丢掉重来
    this.taa = pass(DEP + `uniform sampler2D tCol,tHist,tPD;uniform mat4 uPVP,uHm;uniform vec4 uHc;uniform vec2 uJ,uPJ,uIn,uOut;uniform float uE,uBeta,uNew,uPOk;uniform int uNB;uniform vec3 uB0[${NB}],uB1[${NB}];uniform mat4 uBm[${NB}];
      vec3 tm(vec3 c){c*=uE;return c/(1.+max(c.r,max(c.g,c.b)));}
      vec3 Y(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}vec3 iY(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
      vec2 bs(vec2 x){x=abs(x);return mix(.75-x*x,.5*(1.5-x)*(1.5-x),step(.5,x));}
      vec2 mot(float a){float s=abs(a),e=floor(log2(s)+1e-5),n=floor((s/exp2(e)-1.)*1024.+.1)+(e-1.)*1024.+(a<0.?14336.:0.),y=floor(n/169.+1e-4);vec2 k=vec2(n-169.*y,y)-84.;return sign(k)*k*k*(.008/7056.);}
      vec4 cat(vec2 uv){vec2 s=uv*uOut,c=floor(s-.5)+.5,f=s-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,a=(c-1.)/uOut,b=(c+w2/w)/uOut,d=(c+2.)/uOut;
        vec4 m=textureLod(tHist,b,0.);vec4 r=vec4(m.rgb,1.)*(w.x*w.y)+vec4(textureLod(tHist,vec2(b.x,a.y),0.).rgb,1.)*(w.x*w0.y)+vec4(textureLod(tHist,vec2(a.x,b.y),0.).rgb,1.)*(w0.x*w.y)+vec4(textureLod(tHist,vec2(d.x,b.y),0.).rgb,1.)*(w3.x*w.y)+vec4(textureLod(tHist,vec2(b.x,d.y),0.).rgb,1.)*(w.x*w3.y);return vec4(clamp(r.rgb/r.a,0.,1.),m.a);}
      void main(){
        vec2 q=vUv*uIn;ivec2 S=ivec2(uIn)-1,b=ivec2(floor(q+uJ)),bz=clamp(b,ivec2(0),S);float R=uOut.x/uIn.x,wa=0.,wb=0.,z0=2.,z1=-1.,code=0.,sw=0.;vec3 sa=vec3(0.),sb=vec3(0.),m1=vec3(0.),m2=vec3(0.),mn=vec3(9.),mx=vec3(-9.);
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ivec2 o=b+ivec2(i,j),p=clamp(o,ivec2(0),S);vec4 f=texelFetch(tCol,p,0);vec3 c=tm(f.rgb);vec2 d=vec2(o)+.5-uJ-q;float r=dot(d,d),a=exp(-2.29*r*R*R);vec2 k=bs(d);float e=k.x*k.y;sa+=c*a;wa+=a;sb+=c*e;wb+=e;sw=max(sw,abs(f.a));c=Y(c);m1+=c;m2+=c*c;mn=min(mn,c);mx=max(mx,c);
          if(((i+j)&1)==0){float z=texelFetch(tDepth,p,0).r;if(z<z0){z0=z;bz=p;code=f.a;}z1=max(z1,z);}}
        vec3 wide=sb/wb;vec2 uz=(vec2(bz)+.5)/uIn,s=vec2(0.);vec3 P=wpos(uz,z0),Q=P;
        if(abs(code)>=1.99)s=mot(code);else{vec3 h=P-uHc.xyz;if(length(h.xz)<uHc.w&&h.y>.03&&h.y<1.5)Q=(uHm*vec4(P,1.)).xyz;else for(int i=0;i<uNB;i++)if(all(greaterThan(P,uB0[i]))&&all(lessThan(P,uB1[i]))){Q=(uBm[i]*vec4(P,1.)).xyz;break;}}
        vec4 g=uPVP*vec4(Q,1.);vec2 v=uz-uJ/uIn-(g.xy/g.w*.5+.5)+s,hu=vUv-v;float sp=length(v*uOut),n=0.;vec3 o=wide;
        if(uNew<.5&&all(greaterThan(hu,vec2(0.)))&&all(lessThan(hu,vec2(1.)))){
          vec4 H=cat(hu);n=H.a;
          if(uPOk>.5){bool gs=sw>1.99;float l0=ln(z0),dz=g.w-l0,a0=1e9,a1=0.;ivec2 t=ivec2(floor(hu*uIn+uPJ-.5));for(int k=0;k<4;k++){float d=ln(texelFetch(tPD,clamp(t+ivec2(k&1,k>>1),ivec2(0),S),0).r);a0=min(a0,d);a1=max(a1,d);}float f0=l0+dz,f1=ln(z1)+dz;if(gs?a1<f0*.9-.35:a1<f0*.965-.08||a0>f1*1.035+.08)n=0.;}
          if(n>.2){
            m1/=9.;vec3 sd=sqrt(max(m2/9.-m1*m1,0.)),h=Y(H.rgb),e=sd*mix(2.2,1.15,clamp(sp*.7,0.,1.))+.002;vec3 lo=max(m1-e,mix(mn-.01,mn,clamp(sp,0.,1.))),hi=min(m1+e,mix(mx+.01,mx,clamp(sp,0.,1.)));lo=min(lo,hi);vec3 k=clamp(h,lo,hi);float dc=length(k-h);float cl=max(smoothstep(.02,.14,dc),.95*smoothstep(.12,1.1,dc/(length(hi-lo)*.5+.004))*clamp(sp*2.-.2,0.,1.));H.rgb=mix(max(iY(k),0.),wide,cl);n*=1.-cl;
            float k5=clamp(n*.2,0.,1.),wc=mix(uBeta,wa,k5);vec3 c=mix(wide,wa>1e-4?sa/wa:wide,k5);o=mix(H.rgb,c,wc/(n*uBeta+wc));n=min(n,mix(26.,12.,clamp(sp*.5,0.,1.)))+1.;
          }else n=0.;
        }
        gl_FragColor=vec4(o,max(n,.35));}`, { ...M, tCol: V(null), tHist: V(null), tPD: V(null), uHm: V(new T.Matrix4()), uHc: V(new T.Vector4(0, -999, 0, .5)), uJ: V(new T.Vector2()), uPJ: V(new T.Vector2()), uIn: V(new T.Vector2()), uOut: V(new T.Vector2()), uE: V(1), uBeta: V(.5), uNew: V(1), uPOk: V(0), uNB: V(0), uB0: V(Array.from({ length: NB }, () => new T.Vector3())), uB1: V(Array.from({ length: NB }, () => new T.Vector3())), uBm: V(Array.from({ length: NB }, () => new T.Matrix4())) });
    // —— 泛光 —— 累积的画面存的是压缩过的亮度 c/(1+c)，先还原
    this.dn = pass(`uniform sampler2D t,tLate;uniform vec2 px,uJl;uniform float first,uExp;vec3 S(float x,float y){vec2 u=vUv+px*vec2(x,y);vec3 c=textureLod(t,u,0.).rgb;if(first<.5)return c;vec4 l=textureLod(tLate,u+uJl,0.);return c/(1.-min(max(c.r,max(c.g,c.b)),.984))*(1.-l.a)+l.rgb*uExp;}float K(vec3 c){return 1./(1.+max(c.r,max(c.g,c.b))*.6);}
      void main(){vec3 a=S(-2.,2.),b=S(0.,2.),c=S(2.,2.),d=S(-2.,0.),e=S(0.,0.),f=S(2.,0.),g=S(-2.,-2.),h=S(0.,-2.),i=S(2.,-2.),j=S(-1.,1.),k=S(1.,1.),l=S(-1.,-1.),m=S(1.,-1.);
        vec3 A=(j+k+l+m)*.25,B=(a+b+d+e)*.25,C=(b+c+e+f)*.25,D=(d+e+g+h)*.25,E=(e+f+h+i)*.25;if(first>.5){float wa=K(A)*.5,wb=K(B)*.125,wc=K(C)*.125,wd=K(D)*.125,we=K(E)*.125;gl_FragColor=vec4((A*wa+B*wb+C*wc+D*wd+E*we)/(wa+wb+wc+wd+we),1.);}else gl_FragColor=vec4(A*.5+(B+C+D+E)*.125,1.);}`, { t: V(null), px: V(new T.Vector2()), first: V(0), ...(this.L = { tLate: V(null), uJl: V(new T.Vector2()), uExp: V(1) }) });
    this.up = pass(`uniform sampler2D t,tb;uniform vec2 px;uniform float k;void main(){vec3 s=vec3(0.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)s+=textureLod(t,vUv+px*vec2(i,j),0.).rgb*float((2-abs(i))*(2-abs(j)));gl_FragColor=vec4(textureLod(tb,vUv,0.).rgb+s/16.*k,1.);}`, { t: V(null), tb: V(null), px: V(new T.Vector2()), k: V(1) });
    // —— 最终：锐化、泛光、镜头光晕、色调、暗角 ——
    this.F = { tCol: V(null), tBl: V(null), ...this.L, uBloom: V(.085), uAsp: V(1.6), uFade: V(new T.Vector4(0, 0, 0, 0)), uVig: V(1), uSS: V(new T.Vector3()), uSunC: U.uSunC, uFlare: V(0), uSh: V(.8) };
    this.fin = pass(`uniform sampler2D tCol,tBl,tLate;uniform vec2 uJl;uniform float uExp,uBloom,uAsp,uVig,uFlare,uSh;uniform vec4 uFade;uniform vec3 uSS,uSunC;
      vec3 aces(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      vec3 G(ivec2 p){return texelFetch(tCol,clamp(p,ivec2(0),textureSize(tCol,0)-1),0).rgb;}
      void main(){vec2 u=vUv,d=u-.5;float r2=dot(d,d);ivec2 p=ivec2(gl_FragCoord.xy);
        // 按周围的明暗决定锐化多少，不会冒出白边黑边
        vec3 e=G(p),a=G(p+ivec2(0,1)),b=G(p-ivec2(1,0)),f=G(p+ivec2(1,0)),g=G(p-ivec2(0,1)),mn=min(min(a,b),min(f,g)),mx=max(max(a,b),max(f,g)),h0=min(mn,e)/(4.*mx+1e-3),h1=(1.-max(mx,e))/(4.*mn-4.001),l3=max(-h0,h1);float lo=clamp(max(l3.r,max(l3.g,l3.b)),-.1875,0.)*uSh;
        vec3 c=max((e+(a+b+f+g)*lo)/(1.+4.*lo),0.);c/=1.-min(max(c.r,max(c.g,c.b)),.984);vec4 lt=texture(tLate,u+uJl);c=c*(1.-lt.a)+lt.rgb*uExp;
        c=mix(c,texture(tBl,u).rgb,uBloom);
        // 镜头光晕
        if(uFlare>.001){vec2 s=uSS.xy-.5;vec3 f=vec3(0.);for(int i=0;i<5;i++){float k=float(i);vec2 p=.5-s*(.35+k*.42-.9*step(3.5,k));vec2 q=(u-p)*vec2(uAsp,1.);float R=.028+.03*mod(k*1.7,2.);float m=smoothstep(R,R*.86,length(q))*(.35+.65*smoothstep(0.,R,length(q)));f+=m*mix(vec3(1.,.55,.3),vec3(.35,.7,1.),fract(k*.37))*.012;}vec2 q=(u-uSS.xy)*vec2(uAsp,1.);f+=vec3(1.,.75,.5)*exp(-abs(q.y)*90.)*exp(-abs(q.x)*2.6)*.10;c+=f*uSunC*uFlare*uExp;}
        c*=mix(1.,1.-smoothstep(.12,.75,r2)*.75,uVig);
        c=aces(c*1.12);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.10);c=mix(c,c*c*(3.-2.*c),.22);
        c=pow(max(c,0.),vec3(1./2.2))+(h(gl_FragCoord.xy)-.5)/255.;c=mix(c,uFade.rgb,uFade.a);gl_FragColor=vec4(c,1.);}`, this.F);
    this.pvp = new T.Matrix4();
  }
  // 屏幕分辨率的图（累积、泛光）只在窗口大小变了才重建；内部分辨率变了只重建低分辨率的几张，累积的画面留着，看不出切换
  alloc() {
    const W = Math.max(16, Math.round(this.W * this.scale)), H = Math.max(16, Math.round(this.H * this.scale)), o = { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: false }, rt = (w, h, p) => new T.WebGLRenderTarget(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), { ...o, ...p }), n = { minFilter: T.NearestFilter, magFilter: T.NearestFilter };
    if (this.oW !== this.W || this.oH !== this.H) {
      this.oW = this.W; this.oH = this.H; for (const k of ['hist', 'bl', 'bu']) this[k]?.forEach(t => t.dispose()); this.hist = [0, 1].map(() => rt(this.W, this.H)); this.bl = []; this.bu = []; let x = this.W, y = this.H; for (let i = 0; i < 8; i++) { x /= 2; y /= 2; if (Math.min(x, y) < 5) break; this.bl.push(rt(x, y, this.hdr)); this.bu.push(rt(x, y, this.hdr)); } this.F.uAsp.value = this.W / this.H; this.fresh = 2;
    }
    if (this.w === W && this.hh === H && this.main) return; this.w = W; this.hh = H; this.fresh = Math.max(this.fresh, 1);
    this.main?.forEach(t => t.dispose()); for (const k of ['cl', 'ry', 'a', 'ao', 'late']) this[k]?.dispose();
    this.main = [0, 1].map(() => new T.WebGLRenderTarget(W, H, { ...o, ...n, depthTexture: new T.DepthTexture(W, H, T.UnsignedIntType), depthBuffer: true }));
    const cd = clamp(W / this.cloudW, 1.5, 6); this.cl = rt(W / cd, H / cd, n); this.ry = rt(W / 4, H / 4); this.a = rt(W, H, n); this.late = rt(W, H); this.ao = rt(Math.ceil(W / 2), Math.ceil(H / 2), { ...n, type: T.UnsignedByteType, format: T.RedFormat });
    this.M.uRes.value.set(W, H); this.M.uCRes.value.set(this.cl.width, this.cl.height); const R = this.W / W; this.len = clamp(Math.ceil(8 * R * R), 8, 40); this.taa.uniforms.uBeta.value = (erf(.5 * R * 1.5133) * 1.17135 / R) ** 2;
  }
  run(m, target) { quad.material = m; this.r.setRenderTarget(target); this.r.render(scn, cam); }
  render(scene, camera, o) {
    const r = this.r, M = this.M, W = this.w, H = this.hh, P = camera.projectionMatrix, keep = P.clone(), f = ++this.fc, i = f % this.len + 1, J = this.jit = [hal(i, 2) - .5, hal(i, 3) - .5], main = this.main[this.k], prev = this.main[1 - this.k];
    const vp = new T.Matrix4().multiplyMatrices(P, camera.matrixWorldInverse); if (this.fresh > 1 || o.cut) this.pvp.copy(vp);
    U.uFr.value = f * .61803399 % 1; P.elements[8] -= 2 * J[0] / W; P.elements[9] -= 2 * J[1] / H; camera.projectionMatrixInverse.copy(P).invert();
    r.setRenderTarget(main); r.clear(); r.render(scene, camera); M.uIVP.value.multiplyMatrices(P, camera.matrixWorldInverse).invert(); const jp = P.clone(); P.copy(keep); camera.projectionMatrixInverse.copy(P).invert();
    M.uNF.value.set(camera.near, camera.far); M.tDepth.value = main.depthTexture; M.uPVP.value.copy(this.pvp);
    const t = Math.tan(camera.fov * Math.PI / 360), A = this.aoP.uniforms; A.uTan.value.set(t * camera.aspect, t); A.uPx.value = H / 2 / t; this.run(this.aoP, this.ao);
    this.run(this.cloud, this.cl);
    const s = new T.Vector3().copy(U.uSun.value).multiplyScalar(1000).add(camera.position).project(camera), front = U.uSun.value.dot(new T.Vector3(0, 0, -1).applyQuaternion(camera.quaternion)), on = clamp((front - .15) * 2.2) * o.rays;
    this.rays.uniforms.tCloud.value = this.cl.texture; this.rays.uniforms.uSS.value.set(s.x * .5 + .5, s.y * .5 + .5, W / H); this.comp.uniforms.uRay.value = on * .022; if (on > .01) this.run(this.rays, this.ry);
    const c = this.comp.uniforms; c.tCol.value = main.texture; c.tCloud.value = this.cl.texture; c.tRays.value = this.ry.texture; c.tAO.value = this.ao.texture; this.run(this.comp, this.a);
    const q = this.taa.uniforms, out = this.hist[this.h]; q.tCol.value = this.a.texture; q.tHist.value = this.hist[1 - this.h].texture; q.tPD.value = prev.depthTexture; q.uJ.value.fromArray(J); q.uPJ.value.fromArray(this.pj); q.uIn.value.set(W, H); q.uOut.value.set(this.W, this.H); q.uE.value = o.exp; q.uNew.value = this.fresh > 1 || o.cut ? 1 : 0; q.uPOk.value = this.fresh ? 0 : 1;
    if (o.hero) { q.uHm.value.copy(o.hero.m); q.uHc.value.copy(o.hero.c); } const B = o.boxes || [], nb = q.uNB.value = Math.min(NB, B.length); for (let k = 0; k < nb; k++) { q.uB0.value[k].copy(B[k].a); q.uB1.value[k].copy(B[k].b); q.uBm.value[k].copy(B[k].m); } this.run(this.taa, out);
    // 飘的、闪的那一层，和主画面用同样的错位，靠主画面的深度挡住
    U.tZ.value = main.depthTexture; P.copy(jp); camera.projectionMatrixInverse.copy(P).invert(); const au = scene.matrixWorldAutoUpdate, ly = camera.layers.mask; scene.matrixWorldAutoUpdate = false; camera.layers.set(1); r.setRenderTarget(this.late); r.setClearColor(0, 0); r.clear(true, false, false); r.render(scene, camera); r.setClearColor(0, 1); camera.layers.mask = ly; scene.matrixWorldAutoUpdate = au; P.copy(keep); camera.projectionMatrixInverse.copy(P).invert();
    this.L.tLate.value = this.late.texture; this.L.uJl.value.set(J[0] / W, J[1] / H); this.L.uExp.value = o.exp;
    let src = out; const n = this.bl.length; for (let i = 0; i < n; i++) { const d = this.dn.uniforms; d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.first.value = i === 0 ? 1 : 0; this.run(this.dn, this.bl[i]); src = this.bl[i]; }
    let low = this.bl[n - 1]; for (let i = n - 2; i >= 0; i--) { const u = this.up.uniforms; u.t.value = low.texture; u.tb.value = this.bl[i].texture; u.px.value.set(1 / low.width, 1 / low.height); u.k.value = 1.0; this.run(this.up, this.bu[i]); low = this.bu[i]; }
    const F = this.F; F.tCol.value = out.texture; F.tBl.value = low.texture; F.uBloom.value = o.bloom / n; F.uSS.value.copy(this.rays.uniforms.uSS.value); F.uFlare.value = on * o.flare; F.uSh.value = clamp(.45 + .5 * (this.W / W - 1), .45, .92); this.run(this.fin, null);
    this.pvp.copy(vp); this.pj = J; this.k = 1 - this.k; this.h = 1 - this.h; this.fresh = 0;
  }
}
