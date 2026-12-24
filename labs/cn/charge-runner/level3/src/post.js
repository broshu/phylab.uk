// 渲染管线：主画面(HDR) → 体积云 → 合成+光柱 → 运动模糊 → 泛光 → 调色
import * as T from 'three';
import { U, LIB, shared, clamp } from './gfx.js';
import { cloudU, SKYFN, skyU } from './sky.js';
const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); tri.setAttribute('uv', new T.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
const cam = new T.OrthographicCamera(), scn = new T.Scene(), quad = new T.Mesh(tri); quad.frustumCulled = false; scn.add(quad);
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (fs, u, d) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, uniforms: u, depthTest: false, depthWrite: false, defines: d || {} });
const V = v => ({ value: v });
export class Post {
  constructor(r) {
    this.r = r; this.scale = 1; this.cloudW = 680; this.samples = 4;       // cloudW：体积云按这个宽度画，再放大合成
    // HDR 画面用 32 位格式（11+11+10），比 64 位省一半读写；设备不支持就退回 64 位
    const gl = r.getContext(); let ok = !!gl.getExtension('EXT_color_buffer_float'); if (ok) { const s = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES); ok = !!s && s.length > 0 && s[0] >= 2; }
    this.hdr = ok ? { type: T.UnsignedInt101111Type, format: T.RGBFormat, internalFormat: 'R11F_G11F_B10F' } : { type: T.HalfFloatType };
    const M = { uIVP: V(new T.Matrix4()), uPVP: V(new T.Matrix4()), uNF: V(new T.Vector2()), tDepth: V(null), uRes: V(new T.Vector2()), uCRes: V(new T.Vector2()) }; this.M = M;
    const DEP = `uniform sampler2D tDepth;uniform mat4 uIVP;uniform vec2 uNF;vec3 wpos(vec2 uv,float z){vec4 p=uIVP*vec4(uv*2.-1.,z*2.-1.,1.);return p.xyz/p.w;}`;
    // —— 体积云海 ——
    this.cloud = pass(LIB + SKYFN + DEP + /* glsl */`
      precision highp sampler3D;uniform sampler3D tVol;uniform vec3 uCLit,uCSh;uniform vec4 uCl;uniform vec2 uCRes;uniform vec4 uWake;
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
          vec2 wk=p.xz-uWake.xy;H-=uWake.w*exp(-dot(wk,wk)/(uWake.z*uWake.z));ab=p.y-H;
          if(ab>1.5){t+=max(dt,ab/(max(-rd.y,0.)+.42));continue;}
          float d=den(p,H,t>1800.?1.:0.);
          if(d>.004){float q=(H-p.y)/uCl.z;
            float s1=den(p+uSun*7.,mac(p.xz+uSun.xz*7.),1.),s2=den(p+uSun*22.,mac(p.xz+uSun.xz*22.),1.);float hs=mac(p.xz+Lh*70.)-(p.y+uSun.y*78.);float msh=smoothstep(-10.,26.,hs);
            float tau=(s1*8.+s2*20.)*uCl.w*1.5;float li=(exp(-tau)*.8+exp(-tau*.22)*.3)*(1.-.72*msh);li*=mix(1.,1.-exp(-d*5.-q*2.),.45);
            vec3 am=mix(uCSh,mix(uAmbTop,uCSh,.35)*1.5,SAT(1.-q*.75));
            vec3 cc=uCLit*li*ph+am*(.55+.45*SAT(1.-q));
            vec3 fv=uFlashP-p;cc+=uFlashC*uFlash*9000./(4000.+dot(fv,fv))*(.35+d);vec3 cv=uCoreP-p;cc+=uCoreC*.42*exp(-(s1*1.2+s2*.8))/(1.+dot(cv,cv)*.000012)*(.25+.75*SAT(1.-q));
            vec3 hv=uHero-p;cc+=uHeroC*160./(400.+dot(hv,hv));
            float dT=exp(-d*uCl.w*dt);float w=Tr*(1.-dT);S+=w*cc;wd+=w*t;ws+=w;Tr*=dT;t+=dt;
          }else t+=dt*1.35;
        }
        if(ws>0.){float D=wd/ws;vec3 c=S/ws;c=aerial(c,ro+rd*D);float f=smoothstep(4500.,10500.,D);c=mix(c,skyBase(normalize(vec3(rd.x,max(rd.y,.004),rd.z))),f);Tr=Tr<.03?0.:Tr;O=vec4(c*(1.-Tr),Tr);OD=D;}
      }
      uniform vec4 uWall;
      float wR(float y){return 452.+70.*smoothstep(110.,-60.,y)+pow(smoothstep(330.,1150.,y),1.7)*620.;}
      float wE;float wD(vec3 p,float side,out float dep){vec2 q=p.xz-uWall.xy;float r=length(q),a=atan(q.y,q.x)*.15915494;float sd=(r-wR(p.y))*side;dep=-sd;if(dep<-34.)return 0.;
        float v=p.y*.0031+a*2.-uTime*.012;vec3 c=vec3(a*5.+uTime*.010,v,r*.0032);float n=textureLod(tVol,c,0.).r,n2=textureLod(tVol,vec3(a*14.+uTime*.017,p.y*.0088+a*4.,r*.0085)+n*.10,0.).r,n3=textureLod(tVol,vec3(a*39.,p.y*.026+a*9.,r*.026)+n2*.15,0.).r;
        float e=n*.56+n2*.34+n3*.16;e=smoothstep(.20,.80,e);wE=e;float d=SAT((dep+34.)/96.)*1.42-(1.-e)*1.22;if(uWall.w>0.)d*=1.-uWall.w*(1.-smoothstep(45.,110.,length(p-uCam)));d*=1.-smoothstep(760.,1120.,p.y+n*160.);return SAT(d*2.6);}
      vec4 wall(vec3 ro,vec3 rd,float tm,float jit,out float D){
        D=1e5;vec2 q0=ro.xz-uWall.xy;float side=length(q0)>wR(ro.y)?1.:-1.;float t=2.,Tr=1.,wd=0.,ws=0.;vec3 S=vec3(0.);tm=min(tm,7500.);
        // 从外面看：先跳到圆柱附近，没碰到就算了
        if(side>0.){float b=dot(q0,rd.xz),a=dot(rd.xz,rd.xz),R=1150.,c=dot(q0,q0)-R*R,h=b*b-a*c;if(c>0.){if(h<0.||b>0.)return vec4(0.,0.,0.,1.);t=max(t,(-b-sqrt(h))/a);}}
        float ph=.65+1.1*pow(SAT(dot(rd,uSun)*.5+.5),6.);t+=jit*9.;
        for(int i=0;i<WSTEPS;i++){if(t>tm||Tr<.02)break;vec3 p=ro+rd*t;if(p.y>1200.&&rd.y>0.)break;if(p.y<-90.&&rd.y<0.)break;float dep;float d=wD(p,side,dep);
          if(dep<-34.){t+=max(9.,(-dep-30.)*.72);continue;}
          float dt=8.5+t*.0045;if(dep>150.)d=1.;
          if(d>.004){float cav=wE;vec3 cc;float dm;float up_=exp(-(wD(p+vec3(0.,20.,0.),side,dm)*1.1+wD(p+vec3(0.,58.,0.),side,dm)*1.2));cav=.34+1.05*cav*cav;if(side>0.){float s1=wD(p+uSun*16.,side,dm),s2=wD(p+uSun*46.,side,dm);float li=exp(-(s1*1.5+s2*1.9));vec3 N_=vec3((p.xz-uWall.xy)/length(p.xz-uWall.xy),0.).xzy;float nl=SAT(dot(N_,uSun)*.65+.35);cc=uCLit*2.1*li*nl*ph+(uCSh*.45+uAmbTop*1.55*up_)*cav+uAmbTop*.25*SAT(-dep/34.);}
            else{vec3 L=uCoreP-p;float l=length(L);L/=l;float s1=wD(p+L*15.,side,dm),s2=wD(p+L*42.,side,dm);float li=exp(-(s1*1.5+s2*1.7));float ny=(p.y-uCoreP.y)/150.;float fall=exp(-ny*ny*.6)*.94+.06;float an=atan(p.z-uWall.y,p.x-uWall.x);vec3 hu=mix(vec3(1.25,.92,.70),vec3(.26,.42,1.75),smoothstep(-.55,.65,sin(an*2.+.5+wE*1.2)));cc=uCoreC*.21*hu*li*fall*cav+(uCSh*.55+uAmbTop*.62*up_)*cav;}
            // 云里的闪电
            float a=atan(p.z-uWall.y,p.x-uWall.x);float fl=0.;for(int k=0;k<3;k++){float fk=float(k),tt=uTime*(1.05+.33*fk)+fk*5.;float kk=floor(tt),f=fract(tt);float a0=h11(kk*1.3+fk*7.)*6.283-3.1416,y0=mix(-20.,560.,h11(kk*2.1+fk*3.));float da=abs(a-a0);da=min(da,6.2832-da)*450.;float e=(da*da+(p.y-y0)*(p.y-y0))/12000.;fl+=step(.3,h11(kk+fk*11.))*exp(-f*7.)*(.55+.45*sin(f*85.))*exp(-e);}
            cc+=mix(vec3(.50,.55,1.),vec3(.42,.62,1.),side*-.5+.5)*fl*2.6*(1.15-d)*cav+uFlashC*uFlash*.34*(1.-.6*d)*cav;
            float dT=exp(-d*.085*dt),w=Tr*(1.-dT);S+=w*cc;wd+=w*t;ws+=w;Tr*=dT;}
          t+=dt;if(dep>170.){Tr=0.;break;}}
        if(ws<=0.)return vec4(0.,0.,0.,1.);D=wd/ws;vec3 c=S/ws;c=mix(aerial(c,ro+rd*D),c,side<0.?.7:.15);Tr=Tr<.04?0.:Tr;return vec4(c*(1.-Tr),Tr);}
      void main(){
        float z=textureLod(tDepth,vUv,0.).r;vec3 wp=wpos(vUv,z),rd=wp-uCam;float tm=length(rd);rd/=tm;if(z>=1.)tm=1e5;vec3 ro=uCam;
        ivec2 bp=ivec2(gl_FragCoord.xy)&3;int bi=bp.x+bp.y*4;const float BY[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);float jit=(BY[bi]+.5)/16.;
        vec4 W=vec4(0.,0.,0.,1.);float WD=1e5;if(uWall.z>.5)W=wall(ro,rd,tm,jit,WD);vec4 SE=vec4(0.,0.,0.,1.);float SD=1e6;
        sea(ro,rd,tm,jit,SE,SD);
        gl_FragColor=SD<WD?vec4(SE.rgb+SE.a*W.rgb,SE.a*W.a):vec4(W.rgb+W.a*SE.rgb,SE.a*W.a);
      }`, shared({ ...skyU, ...cloudU, ...M, tVol: U.tVol, uWake: V(new T.Vector4(0, 0, 60, 0)), uWall: V(new T.Vector4(0, 0, 0, 0)) }), { STEPS: 84, WSTEPS: 52 });
    // —— 光柱 ——
    this.rays = pass(DEP + `uniform sampler2D tCloud;uniform vec3 uSS;void main(){vec2 d=(uSS.xy-vUv)/float(N);vec2 p=vUv;float a=0.,w=1.,k=0.;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));p+=d*j;for(int i=0;i<N;i++){float s=step(1.,textureLod(tDepth,p,0.).r)*textureLod(tCloud,p,0.).a;vec2 q=p-uSS.xy;q.x*=uSS.z;s*=exp(-dot(q,q)*7.);a+=s*w;k+=w;w*=.975;p+=d;}gl_FragColor=vec4(vec3(a/k),1.);}`, { ...M, tCloud: V(null), uSS: V(new T.Vector3()) }, { N: 40 });
    // —— 合成 ——
    this.comp = pass(LIB + DEP + `uniform sampler2D tCol,tCloud,tRays;uniform vec2 uCRes;uniform float uRay;
      float ln(float z){return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}
      void main(){vec4 c=texture(tCol,vUv);float z=ln(texture(tDepth,vUv).r);vec2 g=vUv*uCRes-.5;vec2 b=floor(g)-1.;vec4 a=vec4(0.);float w=0.;
        for(int j=0;j<4;j++)for(int i=0;i<4;i++){vec2 q=(b+vec2(i,j)+.5)/uCRes;float zz=ln(textureLod(tDepth,q,0.).r);vec2 e=abs(g-(b+vec2(i,j)));float k=max(0.,1.-e.x*.42)*max(0.,1.-e.y*.42)*exp(-min(abs(zz-z)/z*18.,30.))+1e-5;a+=textureLod(tCloud,q,0.)*k;w+=k;}
        a/=w;vec3 o=c.rgb*a.a+a.rgb;o+=uSunC*texture(tRays,vUv).r*uRay;gl_FragColor=vec4(o,1.);}`, shared({ ...M, tCol: V(null), tCloud: V(null), tRays: V(null), uRay: V(0) }));
    // —— 运动模糊（只糊远处，主角保持清楚）——
    this.mb = pass(DEP + `uniform sampler2D tCol;uniform mat4 uPVP;uniform float uK,uHD;float ln(float z){return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}
      void main(){float z=texture(tDepth,vUv).r;vec3 p=wpos(vUv,min(z,.99995));vec4 q=uPVP*vec4(p,1.);vec2 v=vUv-(q.xy/q.w*.5+.5);float L=length(v);v*=min(1.,.045/max(L,1e-5))*uK*smoothstep(uHD+1.,uHD+9.,ln(z));vec3 a=texture(tCol,vUv).rgb;if(length(v*vec2(textureSize(tCol,0)))<.7){gl_FragColor=vec4(a,1.);return;}float w=1.;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
        for(int i=-5;i<=5;i++){if(i==0)continue;vec2 u=vUv+v*(float(i)+j)/10.;float zz=ln(textureLod(tDepth,u,0.).r);float k=smoothstep(uHD+.5,uHD+4.,zz);a+=min(textureLod(tCol,u,0.).rgb,vec3(40.))*k;w+=k;}gl_FragColor=vec4(a/w,1.);}`, { ...M, tCol: V(null), uK: V(1), uHD: V(8) });
    // —— 泛光 ——
    this.dn = pass(`uniform sampler2D t;uniform vec2 px;uniform float first;vec3 S(float x,float y){vec3 c=min(textureLod(t,vUv+px*vec2(x,y),0.).rgb,vec3(60.));return c;}float K(vec3 c){return 1./(1.+max(c.r,max(c.g,c.b))*.6);}
      void main(){vec3 a=S(-2.,2.),b=S(0.,2.),c=S(2.,2.),d=S(-2.,0.),e=S(0.,0.),f=S(2.,0.),g=S(-2.,-2.),h=S(0.,-2.),i=S(2.,-2.),j=S(-1.,1.),k=S(1.,1.),l=S(-1.,-1.),m=S(1.,-1.);
        vec3 A=(j+k+l+m)*.25,B=(a+b+d+e)*.25,C=(b+c+e+f)*.25,D=(d+e+g+h)*.25,E=(e+f+h+i)*.25;if(first>.5){float wa=K(A)*.5,wb=K(B)*.125,wc=K(C)*.125,wd=K(D)*.125,we=K(E)*.125;gl_FragColor=vec4((A*wa+B*wb+C*wc+D*wd+E*we)/(wa+wb+wc+wd+we),1.);}else gl_FragColor=vec4(A*.5+(B+C+D+E)*.125,1.);}`, { t: V(null), px: V(new T.Vector2()), first: V(0) });
    this.up = pass(`uniform sampler2D t,tb;uniform vec2 px;uniform float k;void main(){vec3 s=vec3(0.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)s+=textureLod(t,vUv+px*vec2(i,j),0.).rgb*float((2-abs(i))*(2-abs(j)));gl_FragColor=vec4(textureLod(tb,vUv,0.).rgb+s/16.*k,1.);}`, { t: V(null), tb: V(null), px: V(new T.Vector2()), k: V(1) });
    // —— 最终：色差、冲击波、色调、暗角、颗粒 ——
    this.F = { tCol: V(null), tBl: V(null), uExp: V(1), uBloom: V(.085), uCA: V(0), uTime: U.uTime, uAsp: V(1.6), uW0: V(new T.Vector4(0, 0, 0, 0)), uW1: V(new T.Vector4(0, 0, 0, 0)), uW2: V(new T.Vector4(0, 0, 0, 0)), uFade: V(new T.Vector4(0, 0, 0, 0)), uSat: V(1), uVig: V(1), uHit: V(0), uGlitch: V(0), uRad: V(0), uTint: V(new T.Color(1, 1, 1)), uSS: V(new T.Vector3()), uSunC: U.uSunC, uFlare: V(0) };
    this.fin = pass(`uniform sampler2D tCol,tBl;uniform float uExp,uBloom,uCA,uTime,uAsp,uSat,uVig,uHit,uGlitch,uRad,uFlare;uniform vec4 uW0,uW1,uW2,uFade;uniform vec3 uTint,uSS,uSunC;
      vec3 aces(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
      vec2 wav(vec2 u,vec4 w){vec2 d=(u-w.xy)*vec2(uAsp,1.);float r=length(d);float k=exp(-pow((r-w.z)*14.,2.))*w.w;return -d/max(r,1e-3)*k*vec2(1./uAsp,1.);}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 u=vUv;u+=wav(u,uW0)+wav(u,uW1)+wav(u,uW2);
        if(uGlitch>.001){float b=floor(u.y*26.),n=h(vec2(b,floor(uTime*24.)));u.x+=(n-.5)*.09*uGlitch*step(.62,n);}
        vec2 d=u-.5;float r2=dot(d,d);float ca=(uCA+uHit*.012+uGlitch*.01)*(.25+r2*3.);vec3 c;
        c.r=texture(tCol,u-d*ca).r;c.g=texture(tCol,u).g;c.b=texture(tCol,u+d*ca).b;
        if(uRad>.001){vec3 a=vec3(0.);float j=h(gl_FragCoord.xy);for(int i=0;i<10;i++){a+=texture(tCol,.5+d*(1.-uRad*r2*.5*(float(i)+j)/10.)).rgb;}c=mix(c,a/10.,smoothstep(.02,.16,r2));}
        vec3 bl=texture(tBl,u).rgb;c=mix(c,bl,uBloom);
        // 镜头光晕
        if(uFlare>.001){vec2 s=uSS.xy-.5;vec3 f=vec3(0.);for(int i=0;i<5;i++){float k=float(i);vec2 p=.5-s*(.35+k*.42-.9*step(3.5,k));vec2 q=(u-p)*vec2(uAsp,1.);float R=.028+.03*mod(k*1.7,2.);float m=smoothstep(R,R*.86,length(q))*(.35+.65*smoothstep(0.,R,length(q)));f+=m*mix(vec3(1.,.55,.3),vec3(.35,.7,1.),fract(k*.37))*.012;}vec2 q=(u-uSS.xy)*vec2(uAsp,1.);f+=vec3(1.,.75,.5)*exp(-abs(q.y)*90.)*exp(-abs(q.x)*2.6)*.10;c+=f*uSunC*uFlare;}
        c*=uExp*uTint;c*=mix(1.,1.-smoothstep(.12,.75,r2)*.75,uVig);
        c=aces(c*1.12);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,uSat*1.10);c=mix(c,c*c*(3.-2.*c),.22);
        c+=vec3(1.,.08,.05)*uHit*smoothstep(.10,.55,r2)*.75;
        c=pow(max(c,0.),vec3(1./2.2));c+=(h(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.014;c=mix(c,uFade.rgb,uFade.a);gl_FragColor=vec4(c,1.);}`, this.F);
    // —— 边缘抗锯齿（FXAA），平坦处稍微锐化 ——
    this.fx = pass(`uniform sampler2D t;uniform vec2 px;uniform float uS;float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
      void main(){vec2 u=vUv;vec3 m=texture(t,u).rgb;float lm=L(m),nw=L(texture(t,u-px).rgb),ne=L(texture(t,u+vec2(px.x,-px.y)).rgb),sw=L(texture(t,u+vec2(-px.x,px.y)).rgb),se=L(texture(t,u+px).rgb);
        float mn=min(lm,min(min(nw,ne),min(sw,se))),mx=max(lm,max(max(nw,ne),max(sw,se)));vec3 c;
        if(mx-mn>max(.045,mx*.11)){vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));float r=max((nw+ne+sw+se)*.03125,.0078125);d=clamp(d/(min(abs(d.x),abs(d.y))+r),-8.,8.)*px;
          vec3 A=.5*(texture(t,u-d/6.).rgb+texture(t,u+d/6.).rgb),B=A*.5+.25*(texture(t,u-d*.5).rgb+texture(t,u+d*.5).rgb);float l=L(B);c=l<mn||l>mx?A:B;}
        else{vec3 n=texture(t,u+vec2(0.,px.y)).rgb,s=texture(t,u-vec2(0.,px.y)).rgb,e=texture(t,u+vec2(px.x,0.)).rgb,w=texture(t,u-vec2(px.x,0.)).rgb;c=clamp(m+(m-(n+s+e+w)*.25)*uS,min(m,min(min(n,s),min(e,w))),max(m,max(max(n,s),max(e,w))));}
        gl_FragColor=vec4(c,1.);}`, { t: V(null), px: V(new T.Vector2()), uS: V(.55) });
    this.pvp = new T.Matrix4(); this.first = true;
  }
  size(w, h) { this.W = w; this.H = h; this.alloc(); }
  alloc() {
    const W = Math.max(16, Math.round(this.W * this.scale)), H = Math.max(16, Math.round(this.H * this.scale)); this.w = W; this.h = H;
    for (const k of ['main', 'cl', 'ry', 'a', 'b', 'ld']) this[k]?.dispose(); this.bl?.forEach(t => t.dispose()); this.bu?.forEach(t => t.dispose());
    const o = { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: false }, rt = (w, h, p) => new T.WebGLRenderTarget(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), { ...o, ...p });
    const dt = new T.DepthTexture(W, H, T.UnsignedIntType); this.main = new T.WebGLRenderTarget(W, H, { ...this.hdr, samples: this.samples, depthTexture: dt, depthBuffer: true });
    const n = { minFilter: T.NearestFilter, magFilter: T.NearestFilter }; const cd = clamp(W / this.cloudW, 1.5, 6); this.cl = rt(W / cd, H / cd, n); this.ry = rt(W / 4, H / 4); this.a = rt(W, H, this.hdr); this.b = rt(W, H, this.hdr); this.ld = rt(W, H, { type: T.UnsignedByteType });
    this.bl = []; this.bu = []; let x = W, y = H; for (let i = 0; i < 7; i++) { x /= 2; y /= 2; if (Math.min(x, y) < 4) break; this.bl.push(rt(x, y, this.hdr)); this.bu.push(rt(x, y, this.hdr)); }
    this.M.uRes.value.set(W, H); this.M.uCRes.value.set(this.cl.width, this.cl.height); this.F.uAsp.value = W / H;
  }
  run(m, target) { quad.material = m; this.r.setRenderTarget(target); this.r.render(scn, cam); }
  render(scene, camera, o) {
    const r = this.r, M = this.M; r.setRenderTarget(this.main); r.clear(); r.render(scene, camera);
    const vp = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); M.uIVP.value.copy(vp).invert(); M.uNF.value.set(camera.near, camera.far); M.tDepth.value = this.main.depthTexture; if (this.first || o.cut) { this.pvp.copy(vp); this.first = false; } M.uPVP.value.copy(this.pvp); this.mb.uniforms.uPVP.value.copy(this.pvp);
    this.run(this.cloud, this.cl);
    const s = new T.Vector3().copy(U.uSun.value).multiplyScalar(1000).add(camera.position).project(camera), front = U.uSun.value.dot(new T.Vector3(0, 0, -1).applyQuaternion(camera.quaternion)), on = clamp((front - .15) * 2.2) * o.rays;
    this.rays.uniforms.tCloud.value = this.cl.texture; this.rays.uniforms.uSS.value.set(s.x * .5 + .5, s.y * .5 + .5, this.w / this.h); this.comp.uniforms.uRay.value = on * .022; if (on > .01) this.run(this.rays, this.ry);
    const c = this.comp.uniforms; c.tCol.value = this.main.texture; c.tCloud.value = this.cl.texture; c.tRays.value = this.ry.texture; this.run(this.comp, this.a);
    const q = this.mb.uniforms; q.tCol.value = this.a.texture; q.uK.value = o.blur; q.uHD.value = o.heroDist; this.run(this.mb, this.b);
    let src = this.b; const n = this.bl.length; for (let i = 0; i < n; i++) { const d = this.dn.uniforms; d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.first.value = i === 0 ? 1 : 0; this.run(this.dn, this.bl[i]); src = this.bl[i]; }
    let low = this.bl[n - 1]; for (let i = n - 2; i >= 0; i--) { const u = this.up.uniforms; u.t.value = low.texture; u.tb.value = this.bl[i].texture; u.px.value.set(1 / low.width, 1 / low.height); u.k.value = 1.0; this.run(this.up, this.bu[i]); low = this.bu[i]; }
    const f = this.F; f.tCol.value = this.b.texture; f.tBl.value = low.texture; f.uBloom.value = o.bloom / n; f.uExp.value = o.exp; f.uSS.value.copy(this.rays.uniforms.uSS.value); f.uFlare.value = on * o.flare; this.run(this.fin, this.ld); this.fx.uniforms.t.value = this.ld.texture; this.fx.uniforms.px.value.set(1 / this.w, 1 / this.h); this.run(this.fx, null);
    this.pvp.copy(vp);
  }
}
