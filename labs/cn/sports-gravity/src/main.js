import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {clone as skClone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import PLAYS from './plays.json';

/* 坐标：x 向右，y 向上，z 朝镜头；进攻方向是 -z。篮球场 1 单位 = 1 英尺，足球场 1 单位 = 1 米（人和球放大显示）。
   势能面：U = -Σ K m_i / sqrt(r_i² + ε²)，着色器和 JS 用同一公式。 */
const $=s=>document.querySelector(s), MAXS=20;
const SC={
  B:{name:'詹姆斯突破分球',court:'bb'}, C:{name:'詹姆斯被四人包夹',court:'bb'}, D:{name:'库里三分线外被包夹',court:'bb'},
  A:{name:'库里、汤普森无球跑动',court:'bb'}, E:{name:'萨拉赫带球',court:'fb'}, O:{name:'从球星到太阳',court:'sp'}};
const ORDER=['B','C','D','A','E','O'];
const CFG={bb:{eps:4.6,K:14.5,h:6.7,ball:.42,S:1}, fb:{eps:4.2,K:10.5,h:3.1,ball:.26,S:1/.75}, sp:{eps:1,K:20,h:1,ball:1,S:1}};
const st={scene:'B',t:0,play:true,speed:1,depth:0,depthT:0,arrows:true,lines:false,mass:3,cam:null,follow:false,hold:0,done:new Set()};

const canvas=$('#c'), R=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:/shot/.test(location.hash)});
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.02;
let ratio=Math.min(devicePixelRatio||1,1.75);
const scene=new THREE.Scene(), cam=new THREE.PerspectiveCamera(36,16/9,.5,900), ctl=new OrbitControls(cam,canvas);
ctl.enableDamping=true;ctl.dampingFactor=.08;ctl.maxPolarAngle=1.5;ctl.minDistance=8;ctl.maxDistance=170;
const pm=new THREE.PMREMGenerator(R);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.42;
const sun=new THREE.DirectionalLight(0xfff4e2,2.5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.05;scene.add(sun,sun.target);
const fill=new THREE.DirectionalLight(0xbcd3ff,.55);fill.position.set(-50,40,60);scene.add(fill);
const tl=new THREE.TextureLoader(), load=(u,srgb)=>{const t=tl.load(u);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t};

/* ---------- 地面：跟着势能下陷 ---------- */
const U={uSrc:{value:Array.from({length:MAXS},()=>new THREE.Vector3())},uN:{value:0},uK:{value:11},uE2:{value:21},uDep:{value:0},uRs:{value:0},uIso:{value:0},uGrid:{value:.5},uTint:{value:1}};
const GL=`uniform vec3 uSrc[${MAXS}];uniform int uN;uniform float uK,uE2,uDep,uRs;
float potU(vec2 p){float u=0.;for(int i=0;i<${MAXS};i++){if(i>=uN)break;vec2 d=p-uSrc[i].xy;float r2=dot(d,d);
 if(uRs>0.){float r=sqrt(r2);u-=uSrc[i].z*uK*(r>uRs?1./r:(3.*uRs*uRs-r2)/(2.*uRs*uRs*uRs));}else u-=uSrc[i].z*uK/sqrt(r2+uE2);}return u*uDep;}`;
function wellMat(m){
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+GL+'\nvarying float vH;varying vec2 vP;')
     .replace('#include <beginnormal_vertex>','float e_=.12;vec2 p_=position.xz;float h_=potU(p_);vec3 objectNormal=normalize(vec3(h_-potU(p_+vec2(e_,0.)),e_,h_-potU(p_+vec2(0.,e_))));')
     .replace('#include <begin_vertex>','vec3 transformed=vec3(position.x,position.y+h_,position.z);vH=h_;vP=p_;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vH;varying vec2 vP;uniform float uDep,uIso,uGrid,uTint;\nfloat ln(float v,float w){float f=fwidth(v);return 1.-smoothstep(w*f,(w+1.)*f,abs(fract(v-.5)-.5));}')
     .replace('#include <color_fragment>',`#include <color_fragment>
      float q_=clamp(-vH/20.,0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.09,.46,.62),vec3(.01,.03,.12),smoothstep(.15,.85,q_)),uTint*smoothstep(.06,.62,q_)*.93);
      float g_=max(ln(vP.x/5.,.6),ln(vP.y/5.,.6))*uGrid*uDep;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),g_*.55);
      float c_=ln(vH/1.5,.8)*uIso*uDep;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.82,.25),c_*.9);`);
  };return m}
const srcs=[];
function pot(x,z){let u=0;for(const s of srcs){const dx=x-s[0],dz=z-s[1],r2=dx*dx+dz*dz;if(U.uRs.value>0){const a=U.uRs.value,r=Math.sqrt(r2);u-=s[2]*U.uK.value*(r>a?1/r:(3*a*a-r2)/(2*a*a*a))}else u-=s[2]*U.uK.value/Math.sqrt(r2+U.uE2.value)}return u}
const hgt=(x,z)=>pot(x,z)*U.uDep.value;

function paintBB(wood){ // 整块球场贴图：木板 + 油漆
  const W=2048,H=3584,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),s=W/64; // 64×112 英尺
  const P=(x,z)=>[(x+32)*s,(z+56)*s];g.drawImage(wood,0,0,wood.width,wood.height,0,0,1,1);
  const tw=10*s,th=tw*wood.height/wood.width;for(let x=0;x<W;x+=tw)for(let y=0;y<H;y+=th)g.drawImage(wood,x,y,tw+1,th+1);
  g.fillStyle='rgba(255,214,150,.16)';g.fillRect(0,0,W,H);
  g.fillStyle='#16365f';g.beginPath();g.rect(0,0,W,H);let[a,b]=P(-25,-47),[a2,b2]=P(25,47);g.rect(a,b,a2-a,b2-b);g.globalAlpha=.93;g.fill('evenodd');g.globalAlpha=1;
  const lw=.24*s;g.lineWidth=lw;g.strokeStyle='#fff';
  const rect=(x,z,x2,z2,f)=>{const[u,v]=P(x,z),[u2,v2]=P(x2,z2);if(f){g.fillStyle=f;g.fillRect(u,v,u2-u,v2-v)}g.strokeRect(u,v,u2-u,v2-v)};
  const arc=(x,z,r,a0=0,a1=7,f)=>{const[u,v]=P(x,z);g.beginPath();g.arc(u,v,r*s,a0,Math.min(a1,a0+Math.PI*2));if(f){g.fillStyle=f;g.fill()}g.stroke()};
  const line=(...p)=>{g.beginPath();p.forEach(([x,z],i)=>g[i?'lineTo':'moveTo'](...P(x,z)));g.stroke()};
  for(const k of[-1,1]){rect(-8,k*47,8,k*28,'rgba(22,54,95,.90)');arc(0,k*28,6);arc(0,k*41.75,4,k<0?0:Math.PI,k<0?Math.PI:2*Math.PI);
    const t=Math.acos(22/23.75);line([-22,k*47],[-22,k*(41.75-23.75*Math.sin(t))]);line([22,k*47],[22,k*(41.75-23.75*Math.sin(t))]);
    if(k<0)arc(0,-41.75,23.75,t,Math.PI-t);else arc(0,41.75,23.75,Math.PI+t,2*Math.PI-t);}
  rect(-25,-47,25,47);line([-25,0],[25,0]);arc(0,0,6,0,7,'rgba(22,54,95,.90)');arc(0,0,2);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=16;return t}
function paintFB(gr){const W=2048,H=2944,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),s=W/80; // 80×115 米
  const P=(x,z)=>[(x+40)*s,(z+57.5)*s];for(let x=0;x<W;x+=256)for(let y=0;y<H;y+=256)g.drawImage(gr,x,y,256,256);
  for(let i=0;i<21;i++){g.fillStyle=i%2?'rgba(26,96,28,.42)':'rgba(70,150,50,.36)';const[,v]=P(0,-57.5+i*5.5);g.fillRect(0,v,W,5.5*s)}
  g.lineWidth=.22*s;g.strokeStyle='#f4fff0';const rc=(x,z,x2,z2)=>{const[u,v]=P(x,z),[u2,v2]=P(x2,z2);g.strokeRect(u,v,u2-u,v2-v)},arc=(x,z,r,a,b)=>{g.beginPath();g.arc(...P(x,z),r*s,a,b);g.stroke()};
  rc(-34,-52.5,34,52.5);g.beginPath();g.moveTo(...P(-34,0));g.lineTo(...P(34,0));g.stroke();arc(0,0,9.15,0,6.2832);const t=Math.asin(5.5/9.15);
  for(const k of[-1,1]){rc(-20.16,k*52.5,20.16,k*36);rc(-9.16,k*52.5,9.16,k*47);k<0?arc(0,-41.5,9.15,t,Math.PI-t):arc(0,41.5,9.15,Math.PI+t,2*Math.PI-t)}
  const x=new THREE.CanvasTexture(c);x.colorSpace=THREE.SRGBColorSpace;x.anisotropy=16;return x}
const plane=(w,h,nx,nz)=>{const g=new THREE.PlaneGeometry(w,h,nx,nz);g.rotateX(-Math.PI/2);return g};
const world={bb:new THREE.Group(),fb:new THREE.Group(),sp:new THREE.Group()};Object.values(world).forEach(g=>scene.add(g));
const addFloor=(k,g,m)=>{const f=new THREE.Mesh(g,wellMat(m));f.receiveShadow=true;f.frustumCulled=false;world[k].add(f);return f};

/* ---------- 看台、篮架、球门 ---------- */
function crowd(k,rx,rz,y0,seed){ // 远处看台：一圈台阶 + 虚化的观众
  const c=document.createElement('canvas');c.width=2048;c.height=512;const g=c.getContext('2d');g.fillStyle='#0a0f1a';g.fillRect(0,0,2048,512);let r=seed;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;
  for(let row=0;row<22;row++){const y=506-row*22;g.fillStyle='rgba(120,140,170,.12)';g.fillRect(0,y,2048,2);for(let x=0;x<2048;x+=12){if(rnd()<.1)continue;const X=x+rnd()*4,l=.35+.4*(1-row/22);
    g.fillStyle=`hsla(${[212,212,355,40,0,45][rnd()*6|0]},${10+rnd()*28}%,${(16+rnd()*40)*l+5}%,1)`;g.fillRect(X,y-13,9,13);g.fillStyle=`hsl(${18+rnd()*14},${32}%,${(28+rnd()*36)*l+5}%)`;g.beginPath();g.arc(X+4.5,y-17,4,0,7);g.fill()}}
  const c2=document.createElement('canvas');c2.width=640;c2.height=160;const g2=c2.getContext('2d');g2.imageSmoothingQuality='high';g2.drawImage(c,0,0,640,160);const t=new THREE.CanvasTexture(c2);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.repeat.x=3;
  const geo=new THREE.CylinderGeometry(1.55,1,.52,72,1,true);const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:t,side:THREE.BackSide,color:0xa8b0be}));m.scale.set(rx,rx*.75,rz);m.position.y=y0+rx*.75*.26;world[k].add(m);
  const b=new THREE.Mesh(plane(700,700,1,1),new THREE.MeshStandardMaterial({color:k==='bb'?0x10151f:0x17351c,roughness:.95}));b.position.y=y0-.05;world[k].add(b)}
function hoop(){const G=new THREE.Group(),met=new THREE.MeshStandardMaterial({color:0x2b3442,metalness:.6,roughness:.4}),add=(g,m,x,y,z,rx=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.rotation.x=rx;o.castShadow=true;G.add(o);return o};
  add(new THREE.BoxGeometry(3.4,3.2,5),new THREE.MeshStandardMaterial({color:0x16365f,roughness:.6}),0,1.6,-54.5);add(new THREE.BoxGeometry(.8,12,.8),met,0,6.4,-53);add(new THREE.BoxGeometry(.6,.6,10),met,0,11.4,-48.2);
  const gl=add(new THREE.BoxGeometry(6,3.5,.12),new THREE.MeshPhysicalMaterial({color:0xdfefff,transparent:true,opacity:.32,roughness:.05}),0,11.2,-43);gl.castShadow=false;
  const e=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(6,3.5,.14)),new THREE.LineBasicMaterial({color:0xffffff}));e.position.copy(gl.position);G.add(e);
  const e2=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(2,1.5)),new THREE.LineBasicMaterial({color:0xffffff}));e2.position.set(0,11,-42.92);G.add(e2);
  add(new THREE.TorusGeometry(.75,.07,10,32),new THREE.MeshStandardMaterial({color:0xe2531c,roughness:.4}),0,10,-41.75,Math.PI/2);
  const n=add(new THREE.CylinderGeometry(.75,.42,1.5,14,4,true),new THREE.MeshBasicMaterial({color:0xffffff,wireframe:true,transparent:true,opacity:.65}),0,9.25,-41.75);n.castShadow=false;return G}
function goal(){const G=new THREE.Group(),w=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.35});const b=(sx,sy,sz,x,y,z)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),w);o.position.set(x,y,z);o.castShadow=true;G.add(o)};
  b(.2,3.4,.2,-3.66,1.7,-52.5);b(.2,3.4,.2,3.66,1.7,-52.5);b(7.5,.2,.2,0,3.4,-52.5);const nt=new THREE.Mesh(new THREE.PlaneGeometry(7.3,3.8,24,12),new THREE.MeshBasicMaterial({color:0xffffff,wireframe:true,transparent:true,opacity:.35,side:2}));nt.position.set(0,1.7,-53.8);nt.rotation.x=.55;G.add(nt);return G}

/* ---------- 太阳场景 ---------- */
let sunBall,earth,orbLine;
function buildSpace(){
  const f=addFloor('sp',plane(90,90,220,220),new THREE.MeshStandardMaterial({color:0x0d1a36,roughness:.55,metalness:.1,transparent:true,opacity:.96}));f.receiveShadow=false;
  const n=2600,p=new Float32Array(n*3),c=new Float32Array(n*3);for(let i=0;i<n;i++){const v=new THREE.Vector3().randomDirection().multiplyScalar(380+Math.random()*60);p.set(v.toArray(),i*3);const k=.35+Math.random()*.65;c.set([k,k*(.88+Math.random()*.12),k],i*3)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('color',new THREE.BufferAttribute(c,3));world.sp.add(new THREE.Points(g,new THREE.PointsMaterial({size:2,sizeAttenuation:false,vertexColors:true})));
  sunBall=new THREE.Mesh(new THREE.SphereGeometry(4,64,48),new THREE.ShaderMaterial({uniforms:{t:{value:0}},vertexShader:'varying vec3 p;varying float f;void main(){p=position;vec3 n=normalize(normalMatrix*normal);f=n.z;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`uniform float t;varying vec3 p;varying float f;float h(vec3 q){return fract(sin(dot(q,vec3(12.9,78.2,37.7)))*43758.5);}float n(vec3 q){vec3 i=floor(q),u=fract(q);u=u*u*(3.-2.*u);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),u.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),u.x),u.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),u.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),u.x),u.y),u.z);}
   void main(){float a=0.,w=.5;vec3 q=p*.9+t*.12;for(int i=0;i<5;i++){a+=w*n(q);q=q*2.1+3.;w*=.5;}vec3 c=mix(vec3(.93,.27,.02),vec3(1.,.86,.36),smoothstep(.25,.72,a));c=mix(c*.55,c,smoothstep(0.,.6,f));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}`}));world.sp.add(sunBall);
  const hc=document.createElement('canvas');hc.width=hc.height=256;const hg=hc.getContext('2d'),gr=hg.createRadialGradient(128,128,30,128,128,128);gr.addColorStop(0,'rgba(255,190,80,.75)');gr.addColorStop(.4,'rgba(255,130,30,.22)');gr.addColorStop(1,'rgba(255,100,0,0)');hg.fillStyle=gr;hg.fillRect(0,0,256,256);
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(hc),blending:THREE.AdditiveBlending,depthWrite:false}));s.scale.setScalar(20);sunBall.add(s);
  earth=new THREE.Mesh(new THREE.SphereGeometry(1.25,40,30),new THREE.MeshStandardMaterial({map:load('assets/earth.jpg',true),roughness:.7,emissive:0xffffff,emissiveIntensity:.35,emissiveMap:load('assets/earth.jpg',true)}));world.sp.add(earth);
  const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(181*3),3));orbLine=new THREE.Line(lg,new THREE.LineBasicMaterial({color:0xffd34d}));orbLine.frustumCulled=false;world.sp.add(orbLine);
  const pl=new THREE.PointLight(0xffd9a0,300,120,1.6);sunBall.add(pl)}
const ORB={a:15.5,e:.4,T:6};
function kep(t,T){const M=2*Math.PI*t/T+Math.PI;let E=M;for(let i=0;i<12;i++)E-=(E-ORB.e*Math.sin(E)-M)/(1-ORB.e*Math.cos(E));return[ORB.a*(Math.cos(E)-ORB.e),ORB.a*Math.sqrt(1-ORB.e**2)*Math.sin(E)]}

/* ---------- 球员：带骨骼的人体模型，按身体部位上球衣颜色 ---------- */
let gltf;const TEAM={GSW:{j:0x1d4fae,s:0x1d4fae,n:'#ffc72c',shoe:0xf5f5f5},CLE:{j:0x8a1538,s:0x8a1538,n:'#ffcf4a',shoe:0x20242c},att:{j:0xd01c2b,s:0xd01c2b,n:'#fff',shoe:0xffffff},def:{j:0xf3f3f3,s:0x1b1b1f,n:'#c8102e',shoe:0x2a2a2a}};
const SKIN=[0x8d5a3a,0x6b4128,0xb98561,0x7a4a2e,0xd3a07b];
function bodyGeo(geo,T,skin){const g=geo.clone(),p=g.attributes.position,nr=g.attributes.normal,c=new Float32Array(p.count*3),col=new THREE.Color(),P=p.array.slice();
  const cs={j:new THREE.Color(T.j),s:new THREE.Color(T.s).multiplyScalar(.93),k:new THREE.Color(skin),h:new THREE.Color(0x17110e),f:new THREE.Color(T.shoe),w:new THREE.Color(0xffffff),q:new THREE.Color(0xf2f2f2)};
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),ax=Math.abs(x);let q='k',inf=0;
    if(y<.085)q='f';else if(y<.2)q='q';else if(y>1.715&&z<.1||y>1.655&&z<-.02)q='h';
    else if(ax<.215&&y>.98&&y<1.49&&!(y>1.45&&ax<.075)){q=(y<1.0)?'w':'j';inf=.012}else if(y>.56&&y<=.98&&ax<.3){q=(y<.585)?'w':'s';inf=.02+.028*(.98-y)/.42}
    col.copy(cs[q]);c.set([col.r,col.g,col.b],i*3);const X=i*3,Z=i*3+2,zc=.005;
    if(q==='k'){const th=y>1.5?0:ax>.25?.012:.009;P[X]+=nr.getX(i)*th;P[i*3+1]+=nr.getY(i)*th;P[Z]+=nr.getZ(i)*th}
    else if((q==='j'||q==='w')&&y>.98){const u=Math.min(Math.max((y-.98)/.4,0),1),rx=.165+.035*u,rz=.118+.018*u,a=Math.atan2((z-zc)/rz,x/rx),f=y>1.36?Math.max(0,1-(y-1.36)/.09):1;const w=.9*f*(ax>.19?Math.max(0,1-(ax-.19)/.03):1);P[X]+=(Math.cos(a)*rx-x)*w;P[Z]+=(Math.sin(a)*rz+zc-z)*w;inf*=.4}
    else if((q==='s'||q==='w')&&y<=.98){const top=Math.min(Math.max((y-.84)/.1,0),1),lx=.088*Math.sign(x||1),a1=Math.atan2(z-zc,x-lx),R1=.098+.022*(.98-y)/.42,ax1=lx+Math.cos(a1)*R1,az1=zc+Math.sin(a1)*R1*1.08,a2=Math.atan2((z-zc)/.122,x/.168);P[X]=ax1*(1-top)+Math.cos(a2)*.168*top;P[Z]=az1*(1-top)+(Math.sin(a2)*.122+zc)*top;inf=0}
    if(inf){P[i*3]+=nr.getX(i)*inf;P[i*3+1]+=nr.getY(i)*inf*.2;P[i*3+2]+=nr.getZ(i)*inf}}
  g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('color',new THREE.BufferAttribute(c,3));return g}
function txt(s,o={}){const c=document.createElement('canvas'),g=c.getContext('2d'),f=`800 ${o.px||84}px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC","Noto Sans SC",sans-serif`;g.font=f;c.width=g.measureText(s).width+(o.bg?64:16);c.height=(o.px||84)*1.45;g.font=f;if(o.bg){g.fillStyle=o.bg;g.beginPath();g.roundRect(0,0,c.width,c.height,26);g.fill()}g.fillStyle=o.color||'#fff';g.textAlign='center';g.textBaseline='middle';g.fillText(s,c.width/2,c.height/2+4);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return[t,c.width/c.height]}
function tag(s,h){const[t,a]=txt(s,{bg:'rgba(12,20,36,.86)'});const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,transparent:true,toneMapped:false,fog:false}));sp.renderOrder=20;sp.userData={a,h};return sp}
const gcache={};
class Man{
  constructor(d,i,court){this.d=d;const team=d.team||(d.off?'att':'def'),T=TEAM[team],skin=SKIN[(i*7+(d.num|0))%5],H=CFG[court].h;
    this.g=new THREE.Group();this.m=skClone(gltf.scene);this.m.scale.set(H/1.8*1.09,H/1.8,H/1.8*1.09);this.g.add(this.m);
    this.m.traverse(o=>{if(o.isMesh){const k=[o.name,team,skin].join();o.geometry=gcache[k]||(gcache[k]=bodyGeo(o.geometry,T,skin));o.material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:0});o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false}});
    this.b={};this.m.traverse(o=>{if(o.isBone)this.b[o.name.replace(/^mixamorig:?/,'')]=o});
    if(d.num){for(const s of[1,-1]){const[t,a]=txt(d.num,{color:T.n,px:120});const q=new THREE.Mesh(new THREE.PlaneGeometry(.2*a,.2),new THREE.MeshStandardMaterial({map:t,transparent:true,roughness:.7,polygonOffset:true,polygonOffsetFactor:-2}));this.b.Spine2&&this.b.Spine2.add(q);q.userData.s=s;(this.nums||(this.nums=[])).push(q)}}
    this.mix=new THREE.AnimationMixer(this.m);this.a={};for(const n of['idle','walk','run']){const c=this.mix.clipAction(THREE.AnimationClip.findByName(gltf.animations,n));c.play();c.time=(i*.37)%1;this.a[n]=c}
    if(d.name){this.tag=tag(d.name,H);scene.add(this.tag)}
    const rg=new THREE.RingGeometry(.82,1,48);rg.rotateX(-Math.PI/2);this.ring=new THREE.Mesh(rg,new THREE.MeshBasicMaterial({color:d.off?(d.m>=2?0xffc42e:0xff5a4d):0x4db1ff,transparent:true,opacity:.95,depthWrite:false,toneMapped:false}));this.ring.scale.setScalar(H*(d.m>=2?.33:.25));this.g.add(this.ring);
    this.arr=null;if(!d.off){const mt=new THREE.MeshBasicMaterial({color:0xffb400,toneMapped:false});this.arr=new THREE.Group();const s=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,1,12),mt),h=new THREE.Mesh(new THREE.ConeGeometry(.15,1,16),mt);this.arr.add(s,h);this.arr.userData={s,h};scene.add(this.arr)}
    this.yaw=d.off?Math.PI:0;this.v=0;this.reach=0;scene.add(this.g)}
  kill(){scene.remove(this.g);this.tag&&scene.remove(this.tag);this.arr&&scene.remove(this.arr)}
}
const V=(x,y,z)=>new THREE.Vector3(x,y,z),_q=new THREE.Quaternion(),_p=new THREE.Quaternion(),_a=V(),_b=V(),_c=V();
function aim(bone,child,dir,w){bone.getWorldPosition(_a);child.getWorldPosition(_b);_b.sub(_a).normalize();_q.setFromUnitVectors(_b,dir);bone.parent.getWorldQuaternion(_p);const wq=bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(_q);const lq=_p.invert().multiply(wq);bone.quaternion.slerp(lq,w);bone.updateWorldMatrix(false,true)}

/* ---------- 回合切换与逐帧更新 ---------- */
let men=[],ball,cur;const smp=(a,t,dt)=>{const f=Math.min(Math.max(t/dt,0),a.length-1.0001),i=f|0;return a[i]+(a[i+1]-a[i])*(f-i)};
function ballMesh(court){const c=document.createElement('canvas');c.width=512;c.height=256;const g=c.getContext('2d');
  if(court==='bb'){g.fillStyle='#d9702a';g.fillRect(0,0,512,256);for(let i=0;i<5000;i++){g.fillStyle=`rgba(${i%2?'90,40,10':'255,170,110'},.12)`;g.fillRect(Math.random()*512,Math.random()*256,2,2)}g.strokeStyle='#1a120d';g.lineWidth=6;g.beginPath();g.moveTo(0,128);g.lineTo(512,128);for(const x of[0,128,256,384,512]){g.moveTo(x,0);g.lineTo(x,256)}g.stroke()}
  else{g.fillStyle='#fff';g.fillRect(0,0,512,256);g.fillStyle='#16181d';for(let r=0;r<4;r++)for(let k=0;k<7;k++){g.beginPath();g.arc(k*73+(r%2)*36,32+r*64,15,0,7);g.fill()}}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const m=new THREE.Mesh(new THREE.SphereGeometry(1,32,24),new THREE.MeshStandardMaterial({map:t,roughness:.6}));m.castShadow=true;m.scale.setScalar(CFG[court].ball*1.35);return m}
const VIEW={bb:{main:[[0,38,47],[0,-3,-21]],top:[[0,92,-19.9],[0,0,-20]],low:[[34,13,14],[0,-1,-22]],side:[[62,24,-20],[0,-2,-21]]},fb:{main:[[0,44,40],[0,-3,-20]],top:[[0,108,-23.9],[0,0,-24]],low:[[26,9,8],[0,-1,-20]],side:[[70,30,-18],[0,-2,-20]]},sp:{main:[[0,34,50],[0,-4,0]],top:[[0,72,.1],[0,0,0]],low:[[34,3.5,26],[0,-3,0]],side:[[56,20,0],[0,-4,0]]}};
let fly=null;function view(n,snap){const v=VIEW[SC[st.scene].court][n];st.follow=false;$('#v-follow').setAttribute('aria-pressed',false);const k=Math.max(1,1.55/cam.aspect),tg=V(...v[1]),ps=V(...v[0]).sub(tg).multiplyScalar(k).add(tg);if(snap){cam.position.copy(ps);ctl.target.copy(tg);fly=null}else fly={t:0,a:cam.position.clone(),b:ps,c:ctl.target.clone(),d:tg}}
function setScene(k,keepView){const old=cur&&SC[st.scene].court;st.scene=k;cur=PLAYS[k]||null;const ct=SC[k].court,c=CFG[ct];men.forEach(m=>m.kill());men=[];if(ball){scene.remove(ball);ball=null}
  for(const n in world)world[n].visible=n===ct;scene.background=new THREE.Color(ct==='sp'?0x03060f:ct==='bb'?0x080c15:0x0d1a26);scene.fog=ct==='sp'?null:new THREE.Fog(scene.background,130,420);
  U.uK.value=c.K;U.uE2.value=c.eps**2;U.uRs.value=ct==='sp'?5:0;U.uTint.value=ct==='sp'?.55:1;U.uGrid.value=ct==='sp'?1:.62;
  sun.intensity=ct==='sp'?.25:ct==='fb'?3.1:2.5;fill.intensity=ct==='sp'?.35:.55;scene.environmentIntensity=ct==='sp'?.75:.42;
  sun.position.set(ct==='fb'?46:22,78,ct==='fb'?-2:10);sun.target.position.set(0,0,-20);const s=sun.shadow.camera;s.left=-48;s.right=48;s.top=48;s.bottom=-48;s.near=10;s.far=190;s.updateProjectionMatrix();
  if(cur){men=cur.players.map((d,i)=>new Man(d,i,ct));ball=ballMesh(ct);scene.add(ball)}
  st.t=0;st.hold=0;st.done.clear();st.play=true;if(ct==='sp')setDepth(1);
  if(old!==ct||!keepView)view('main',true);
  document.querySelectorAll('#plays button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===k));$('#keymark').style.display=cur?'':'none';if(cur)$('#keymark').style.left=cur.key/cur.dur*100+'%';$('#masslab').textContent=ct==='sp'?'太阳质量':'球星质量';ui()}
function setDepth(v){st.depthT=v;$('#surf').setAttribute('aria-pressed',v>0)}
function ui(){$('#play').textContent=st.play?'暂停':'播放';$('#mv').textContent=st.mass.toFixed(1)}
let spT=0,tNow=0;
function update(dt){
  U.uDep.value+=(st.depthT-U.uDep.value)*(1-Math.exp(-dt*3.2));if(Math.abs(st.depthT-U.uDep.value)<.002)U.uDep.value=st.depthT;U.uIso.value+=((st.lines?1:0)-U.uIso.value)*Math.min(1,dt*6);
  const ct=SC[st.scene].court,c=CFG[ct];srcs.length=0;
  if(ct==='sp'){const M=st.mass/3;srcs.push([0,0,M*2.6]);push();const T=ORB.T/Math.sqrt(M);if(st.play)spT+=dt*st.speed/T;const[x,z]=kep(spT,1);sunBall.material.uniforms.t.value+=dt;sunBall.position.set(0,hgt(0,0)+3.4,0);sunBall.scale.setScalar(.8+.2*Math.cbrt(M));
    earth.position.set(x,hgt(x,z)+1.25,z);earth.rotation.y+=dt*1.5;const p=orbLine.geometry.attributes.position;for(let i=0;i<=180;i++){const[a,b]=kep(i/180,1);p.setXYZ(i,a,hgt(a,b)+.15,b)}p.needsUpdate=true;$('#seek').value=(spT%1)*1000;return}
  let adv=0;if(st.play){if(st.hold>0){st.hold-=dt}else{adv=dt*st.speed;const nt=st.t+adv;if(st.t<cur.key&&nt>=cur.key&&st.depthT>0&&!st.done.has('k')){st.done.add('k');adv=cur.key-st.t;st.hold=3.2}st.t+=adv;if(st.t>=cur.dur){st.t=cur.dur;st.end=(st.end||0)+dt;if(st.end>1.6){st.end=0;st.t=0;st.done.clear()}}}}
  const t=st.t,S=c.S,bx=smp(cur.ball[0],t,cur.bdt)*S,bz=-smp(cur.ball[1],t,cur.bdt)*S*1+(ct==='fb'?47*S-52.5:0),by=smp(cur.ball[2],t,cur.bdt)*S;
  srcs.push([bx,bz,1.5]);const pos=men.map(m=>{const f=u=>[smp(m.d.x,u,cur.dt)*S,-smp(m.d.y,u,cur.dt)*S+(ct==='fb'?47*S-52.5:0)],a=f(t),p0=f(Math.max(t-.14,0)),p1=f(Math.min(t+.14,cur.dur-.001)),w=Math.min(t+.14,cur.dur-.001)-Math.max(t-.14,0);m.vx=(p1[0]-p0[0])/w;m.vz=(p1[1]-p0[1])/w;if(m.d.off)srcs.push([a[0],a[1],m.d.m>=2?st.mass:m.d.m]);return a});push();
  const gy=hgt(bx,bz);ball.position.set(bx,gy+Math.max(by,c.ball*1.35),bz);if(adv){ball.rotation.x-=adv*6;ball.rotation.z+=adv*2}
  let hi=-1,hd=1e9;men.forEach((m,i)=>{const d=Math.hypot(pos[i][0]-bx,pos[i][1]-bz);if(d<hd&&m.d.off){hd=d;hi=i}});
  men.forEach((m,i)=>{const[x,z]=pos[i],y=hgt(x,z),sp=Math.hypot(m.vx,m.vz),unit=c.h/1.8,ms=sp/unit;m.g.position.set(x,y,z);
    let want=Math.atan2(bx-x,bz-z);const run=Math.atan2(m.vx,m.vz);if(ms>1.6)want=run;let dy=want-m.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));m.yaw+=dy*Math.min(1,(st.play?dt:0)*st.speed*9+(m.fresh?0:1));m.fresh=1;m.m.rotation.y=m.yaw;
    const r=Math.min(Math.max((ms-1.6)/1.8,0),1),wk=Math.min(ms/1.0,1)*(1-r),id=Math.max(0,1-wk-r);m.a.idle.weight=id;m.a.walk.weight=wk;m.a.run.weight=r;m.a.walk.timeScale=Math.min(Math.max(ms/1.5,.5),1.6);m.a.run.timeScale=Math.min(Math.max(ms/4.2,.65),1.5);m.mix.update(adv);
    m.g.updateWorldMatrix(true,true);
    if(m.nums&&!m.numOK){m.numOK=1;for(const q of m.nums){const s=q.userData.s,w=V(0,0,0);const fw=V(Math.sin(m.yaw),0,Math.cos(m.yaw));m.b.Spine2.getWorldPosition(w);w.addScaledVector(fw,s*(s>0?.155:.165)*unit);w.y+=.01*unit;m.b.Spine2.worldToLocal(w);q.position.copy(w);const wq=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,m.yaw+(s<0?Math.PI:0),0));m.b.Spine2.getWorldQuaternion(_p);q.quaternion.copy(_p.invert().multiply(wq));const ws=m.b.Spine2.getWorldScale(V());q.scale.setScalar(unit/ws.x)}}
    if(ct==='bb'){const near=i===hi&&hd<3.4&&by<11;m.reach+=((near?1:0)-m.reach)*Math.min(1,dt*10);if(m.reach>.02){const bp=ball.position;for(const s of(by>5.5?['Right','Left']:[Math.sin(m.yaw)*(bz-z)-Math.cos(m.yaw)*(bx-x)>0?'Right':'Left'])){const A=m.b[s+'Arm'],F=m.b[s+'ForeArm'],Hn=m.b[s+'Hand'];if(!A||!F||!Hn)continue;A.getWorldPosition(_c);const d=bp.clone().sub(_c),L=d.length();d.normalize();const el=d.clone().add(V(0,by>5.5?-.1:-.55,0)).normalize();aim(A,F,L<2.4?el:d,m.reach);F.getWorldPosition(_c);aim(F,Hn,bp.clone().sub(_c).normalize(),m.reach)}}}
    {const q=m.ring.scale.x;m.ring.position.y=.1+Math.max(0,(hgt(x+q,z)+hgt(x-q,z)+hgt(x,z+q)+hgt(x,z-q))/4-y)}const g1=(hgt(x+.1,z)-hgt(x-.1,z))/.2,g2=(hgt(x,z+.1)-hgt(x,z-.1))/.2;m.ring.quaternion.setFromUnitVectors(V(0,1,0),V(-g1,1,-g2).normalize());
    if(m.tag){const D=cam.position.distanceTo(m.g.position),hh=D*.034;m.tag.scale.set(hh*m.tag.userData.a,hh,1);let ty=y+c.h*1.12+hh*.6;for(const o of men){if(o===m)break;if(o.tag&&_c.copy(o.tag.position).project(cam)&&_b.set(x,ty,z).project(cam)&&Math.abs(_b.x-_c.x)*cam.aspect<.24&&Math.abs(_b.y-_c.y)<.1)ty=Math.max(ty,o.tag.position.y+hh*1.25)}m.tag.position.set(x,ty,z)}
    if(m.arr){const f=Math.hypot(g1,g2),on=st.arrows&&U.uDep.value>.5&&f>.05;m.arr.visible=on;if(on){const ux=-g1/f,uz=-g2/f,len=c.h*(.35+1.05*Math.min(f,1)),w=c.h*.6,{s,h}=m.arr.userData,hl=c.h*.2,y0=y+c.h*.5,ex=x+ux*len,ez=z+uz*len,d=V(ex-x,hgt(ex,ez)-y,ez-z).normalize();m.arr.position.set(x,y0,z);m.arr.quaternion.setFromUnitVectors(V(0,1,0),d);s.scale.set(w,len-hl,w);s.position.y=(len-hl)/2;h.scale.set(w,hl*1.3,w);h.position.y=len-hl/2}}
  });
  if(st.follow){const k=men.findIndex(m=>m.d.m>=2);if(k>=0){const m=men[k],T=V(m.g.position.x,m.g.position.y+c.h*.6,m.g.position.z),d=T.sub(ctl.target).multiplyScalar(1-Math.exp(-dt*5));ctl.target.add(d);cam.position.add(d)}}
  if(!seeking)$('#seek').value=t/cur.dur*1000}
function push(){U.uN.value=Math.min(srcs.length,MAXS);for(let i=0;i<U.uN.value;i++)U.uSrc.value[i].set(...srcs[i])}
let seeking=false,last=0,slow=0,frames=0;
function size(){const w=innerWidth,h=innerHeight;R.setPixelRatio(ratio);R.setSize(w,h,false);cam.aspect=w/h;const bare=document.body.classList.contains('bare'),pb=bare?0:$('#panel').offsetHeight,tb=bare?0:$('#plays').offsetHeight;cam.setViewOffset(w,h,0,pb*.5-tb*1.1,w,h);cam.updateProjectionMatrix()}
function loop(now){requestAnimationFrame(loop);const raw=(now-last)/1000;last=now;if(raw>0&&raw<1){frames++;slow=slow*.95+raw*.05;if(frames>50&&slow>1/26&&ratio>.7){ratio=Math.max(.7,ratio*.8);size();frames=0;if(ratio<.9){sun.shadow.mapSize.set(1024,1024);sun.shadow.map&&(sun.shadow.map.dispose(),sun.shadow.map=null)}}}
  step(Math.min(raw,.05))}
function step(dt){if(fly){fly.t+=dt/1.1;const u=Math.min(fly.t,1),e=u*u*(3-2*u);cam.position.lerpVectors(fly.a,fly.b,e);ctl.target.lerpVectors(fly.c,fly.d,e);if(u>=1)fly=null}update(dt);ctl.update();
  const fl=SC[st.scene].court==='sp'?-1e9:hgt(cam.position.x,cam.position.z)+1.2;if(cam.position.y<fl)cam.position.y=fl;R.render(scene,cam)}

/* ---------- 界面 ---------- */
ORDER.forEach((k,i)=>{const b=document.createElement('button');b.dataset.k=k;b.textContent=SC[k].name;b.onclick=()=>setScene(k,true);$('#plays').append(b)});
const press=(el,v)=>el.setAttribute('aria-pressed',v);
$('#play').onclick=()=>{st.play=!st.play;ui()};$('#again').onclick=()=>{st.t=0;st.done.clear();st.hold=0;st.play=true;ui()};
$('#surf').onclick=()=>setDepth(st.depthT>0?0:1);$('#arrows').onclick=e=>{st.arrows=!st.arrows;press(e.target,st.arrows)};$('#iso').onclick=e=>{st.lines=!st.lines;press(e.target,st.lines)};
document.querySelectorAll('#speed button').forEach(b=>b.onclick=()=>{st.speed=+b.dataset.v;document.querySelectorAll('#speed button').forEach(x=>press(x,x===b))});
document.querySelectorAll('#views button[data-v]').forEach(b=>b.onclick=()=>view(b.dataset.v));
$('#v-follow').onclick=()=>{if(!cur)return;st.follow=!st.follow;press($('#v-follow'),st.follow);if(st.follow){const m=men.find(m=>m.d.m>=2),h=CFG[SC[st.scene].court].h,T=m.g.position.clone().add(V(0,h*.6,0));fly={t:0,a:cam.position.clone(),b:T.clone().add(V(0,h*3.3,h*3.6)),c:ctl.target.clone(),d:T}}};
$('#mass').oninput=e=>{st.mass=+e.target.value;ui()};
$('#seek').oninput=e=>{seeking=true;st.play=false;ui();if(cur){st.t=e.target.value/1000*cur.dur;st.done.clear()}else spT=e.target.value/1000};$('#seek').onchange=()=>seeking=false;
$('#hide').onclick=()=>{document.body.classList.toggle('bare');size()};$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
canvas.addEventListener('pointerdown',()=>fly=null);
addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();document.activeElement?.blur?.();$('#play').click()}else if(e.key>='1'&&e.key<='6')setScene(ORDER[e.key-1],true);else if(e.key==='h')$('#hide').click();else if(e.key==='s')$('#surf').click()});
addEventListener('resize',size);
const img=u=>new Promise((r,j)=>{const i=new Image;i.onload=()=>r(i);i.onerror=j;i.src=u});
(async()=>{try{
  const [w,g,m]=await Promise.all([img('assets/wood.jpg'),img('assets/grass.jpg'),new GLTFLoader().loadAsync('assets/player.glb')]);gltf=m;
  const rough=load('assets/wood_rough.jpg');rough.repeat.set(6.4,5);
  addFloor('bb',plane(64,112,190,330),new THREE.MeshPhysicalMaterial({map:paintBB(w),roughnessMap:rough,roughness:.85,clearcoat:.12,clearcoatRoughness:.35}));
  addFloor('fb',plane(80,115,200,290),new THREE.MeshStandardMaterial({map:paintFB(g),roughness:.95}));
  world.bb.add(hoop());world.fb.add(goal());crowd('bb',92,118,-21,77);crowd('fb',112,128,-21,991);buildSpace();
  size();setScene('B');$('#load').remove();window.__app={st,upd:update,setScene,setDepth,view,step,cam,ctl,U,men:()=>men,THREE};
  if(!/shot/.test(location.hash))requestAnimationFrame(n=>{last=n;loop(n)})
}catch(e){$('#load').textContent='没有加载成功，请刷新页面。（'+e.message+'）';console.error(e)}})();
