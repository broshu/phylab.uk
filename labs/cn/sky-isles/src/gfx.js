// 画面公用部分：噪声纹理、全局参数、空气透视、材质加工
import * as T from 'three';
export const col = (h, k = 1) => new T.Color(h).multiplyScalar(k);
export const RED = col('#ff2d24'), BLUE = col('#1e7bff'), AMBER = col('#ffa21a'), GOLD = col('#ffc94d');
export const qcol = q => q > 0 ? RED : q < 0 ? BLUE : GOLD;
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const v3 = () => ({ value: new T.Vector3() }), cl = () => ({ value: new T.Color() }), f = (v = 0) => ({ value: v });
export const U = {
  uTime: f(), uBeat: f(), uPulse: f(), uS: f(), uCam: v3(), uSun: v3(), uSunC: cl(), uZen: cl(), uMid: cl(), uHor: cl(), uGnd: cl(), uFogA: cl(), uFogB: cl(), uFog: { value: new T.Vector4(.0006, .012, 0, 1) },
  uFlash: f(), uFlashP: v3(), uFlashC: { value: col('#9db8ff') }, uAcc: cl(), uAmbTop: cl(), uAmbBot: cl(), uHero: v3(), uHeroC: cl(), uCoreP: v3(), uCoreC: cl(), uWet: f(), tFbm: { value: null }, tGrd: { value: null }, tZ: { value: null }, uFr: f(), uDt: f(.0167), tVol: { value: null }, uSky: { value: new T.Vector4(0, 0, 0, 1) },
  uPool: { value: [new T.Vector4(), new T.Vector4()] }, uLv: { value: new T.Vector2(-99, -99) }, uCut: f(1), uHk: f(0), uBt: { value: [new T.Vector4(), new T.Vector4()] }, uBy: { value: new T.Vector2() }
};
export const LIB = /* glsl */`
uniform float uTime,uBeat,uPulse,uS,uFlash,uWet; uniform vec3 uCam,uSun,uSunC,uFogA,uFogB,uFlashP,uFlashC,uAcc,uAmbTop,uAmbBot,uHero,uHeroC,uCoreP,uCoreC; uniform vec4 uFog,uPool[2],uBt[2]; uniform vec2 uLv,uBy; uniform float uCut,uHk,uDt,uFr; uniform sampler2D tFbm,tGrd;
#define SAT(x) clamp(x,0.,1.)
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 aerial(vec3 c,vec3 wp){vec3 d=wp-uCam;float L=length(d);vec3 v=d/max(L,1e-3);float k=uFog.y,y=v.y*k,e=exp(-max(uCam.y-uFog.z,-40.)*k);
  float a=uFog.x*e*(abs(y*L)<1e-3?L:(1.-exp(-clamp(y*L,-30.,30.)))/y);float F=1.-exp(-min(a,20.));float s=pow(SAT(dot(v,uSun)),5.);return mix(c,mix(uFogA,uFogB,s)+uFlashC*uFlash*.18,F*uFog.w);}
// 挡在镜头和小人之间的东西，挖一个洞
float dth_(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))+uFr);}
bool hid_(vec3 p,vec2 fc){float n=length(p-uCam);if(p.y<uHero.y-.42)return n<.5;float q=dth_(fc);if(smoothstep(1.75,1.15,n)*uCut>q)return true;vec3 d=uHero-uCam;float L=length(d);d/=L;float t=dot(p-uCam,d);L-=uHk;if(t<=0.||t>L-1.)return false;float r=length(p-uCam-d*t);return smoothstep(1.05,1.05-.18*t/L,r)*smoothstep(L-1.,L-1.7,t)*uCut>q;}
// 自己会动的东西（草叶、围巾、旗）这一帧在屏幕上挪了多少，编成一个数写进画面的第四个通道；多帧累积时照着它找上一帧的位置
float mot_(vec2 v){vec2 k=sign(v)*floor(84.*sqrt(min(abs(v)/.008,1.))+.5)+84.;float n=k.x+169.*k.y,s=n<14336.?1.:-1.;n-=n<14336.?0.:14336.;float e=floor(n/1024.);return s*exp2(1.+e)*(1.+(n-e*1024.+.25)/1024.);}
// 船舱里面没有水。uBt：船的中心和半长、半宽；uBy：船底高度。船壳形状要和 view.js 的 HULL 一致
bool dry_(vec3 p,float m){for(int i=0;i<2;i++){vec4 b=uBt[i];float s=abs(p.x-b.x)/b.z;if(s>=1.)continue;float v=(p.y-uBy[i])/1.95,f=.80+.20*sin(SAT(v)*1.5708);if(v>.12&&abs(p.z-b.y)<b.w*1.06*(1.-pow(s,5.))*f-m)return true;}return false;}
// 水面以下：颜色变青，底上有晃动的光纹
vec3 wet_(vec3 c,vec3 p){for(int i=0;i<2;i++){vec4 q=uPool[i];float d=uLv[i]-p.y;if(d<=0.||p.y<(i==0?56.15:53.45)||p.x<q.x-.02||p.x>q.y+.02||p.z<q.z-.02||p.z>q.w+.02||dry_(p,.07))continue;vec3 v=normalize(p-uCam);float L=d/max(abs(v.y),.28)+d*.5;vec2 k=p.xz*.23;float a=texture(tFbm,k+uTime*.021).g,b=texture(tFbm,k*1.35-uTime*.017+.4).g;float ca=pow(SAT(1.-abs(a-b)*3.2),7.);c+=c*uSunC*ca*.22*exp(-d*.55);c=c*exp(-L*vec3(.46,.11,.09))+vec3(.012,.105,.12)*(uAmbTop*1.4+uSunC*.09)*(1.-exp(-L*.42));}return c;}
`;
const SHARE = ['uTime', 'uBeat', 'uPulse', 'uS', 'uFlash', 'uWet', 'uCam', 'uSun', 'uSunC', 'uFogA', 'uFogB', 'uFlashP', 'uFlashC', 'uAcc', 'uAmbTop', 'uAmbBot', 'uHero', 'uHeroC', 'uCoreP', 'uCoreC', 'uFog', 'tFbm', 'uPool', 'uLv', 'uCut', 'uHk', 'uBt', 'uBy', 'uDt', 'uFr', 'tGrd'];
export const shared = extra => { const o = {}; for (const k of SHARE) o[k] = U[k]; return Object.assign(o, extra); };

// 给内置 PBR 材质加上：世界坐标、空气透视、自定义颜色/发光/粗糙度/凹凸/顶点变形
let uid = 0; const SHPARS = T.ShaderChunk.shadowmap_pars_fragment.replace('interleavedGradientNoise( gl_FragCoord.xy )', 'interleavedGradientNoise( gl_FragCoord.xy ) + uFr');       // 阴影边缘的采样角度每帧换一次
export function enh(m, o = {}) {
  const id = 'e' + (o.key || uid++);
  m.fog = false; m.customProgramCacheKey = () => id;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared(o.uniforms));
    const mv = o.prev ? 'varying vec2 vSw;' : '';      // prev：给出 pv_，这个顶点上一帧的位置
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + LIB + mv + 'varying vec3 vWP,vON;' + (o.vpars || ''))
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvON=objectNormal;' + (o.vnor || ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.vert || ''))
      .replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvWP=(modelMatrix*q).xyz;}' + (o.prev ? `{vec3 pv_;${o.prev}vec4 b_=vec4(pv_,1.);\n#ifdef USE_INSTANCING\nb_=instanceMatrix*b_;\n#endif\nb_=projectionMatrix*viewMatrix*modelMatrix*b_;vSw=(gl_Position.xy/gl_Position.w-b_.xy/b_.w)*.5;}` : '') + (o.vend || ''));
    let F = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', SHPARS).replace('#include <common>', '#include <common>\n' + LIB + mv + 'varying vec3 vWP,vON;' + (o.fpars || ''))
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat xR=1.,xAO=1.;vec3 xE=vec3(0.);\n' + (o.cut ? 'if(hid_(vWP,gl_FragCoord.xy))discard;\n' : '') + (o.color || ''))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor*=xR;' + (o.rough || ''))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (o.normal || ''))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=xE;' + (o.emis || ''))
      .replace('#include <opaque_fragment>', `{vec3 N_=normalize((vec4(normal,0.)*viewMatrix).xyz);float w=N_.y*.5+.5;
        outgoingLight=(outgoingLight-totalEmissiveRadiance)*xAO+totalEmissiveRadiance;
        outgoingLight+=diffuseColor.rgb*xAO*(mix(uAmbBot,uAmbTop,w)+uFlashC*uFlash*(.25+.75*SAT(dot(N_,normalize(uFlashP-vWP)))));
        vec3 hc=uHero-vWP;float hd=dot(hc,hc);outgoingLight+=diffuseColor.rgb*uHeroC*SAT(dot(N_,normalize(hc))*.7+.3)*6./(1.+hd*.6);
        vec3 cc=uCoreP-vWP;float cd=dot(cc,cc);outgoingLight+=diffuseColor.rgb*uCoreC*SAT(dot(N_,normalize(cc))*.8+.2)/(1.+cd*.16);
        ${o.end || ''}}\n#include <opaque_fragment>\ngl_FragColor.rgb=aerial(wet_(gl_FragColor.rgb,vWP),vWP);${o.prev ? 'gl_FragColor.a=mot_(vSw);' : ''}${o.last || ''}`);
    s.fragmentShader = F;
    if (o.done) o.done(s);
  };
  return m;
}
export const std = (p, o) => enh(new T.MeshStandardMaterial(p), o);
export const phys = (p, o) => enh(new T.MeshPhysicalMaterial(p), o);
// 自定义着色器（发光体、能量幕等）
export const raw = (vert, frag, uniforms = {}, p = {}) => new T.ShaderMaterial({ uniforms: shared(uniforms), vertexShader: LIB + vert, fragmentShader: LIB + frag, ...p });
// 半透明的东西：第四个通道保留底下的值
const B = (a, b, c, d) => ({ blending: T.CustomBlending, blendSrc: a, blendDst: b, blendSrcAlpha: c, blendDstAlpha: d, transparent: true, depthWrite: false }), O = T.OneFactor, Z = T.ZeroFactor, I = T.OneMinusSrcAlphaFactor;
export const MIX = B(T.SrcAlphaFactor, I, Z, O), PRE = B(O, I, Z, O);      // PRE：颜色已乘过透明度
// 飘的、闪的、发光的小东西（花瓣、火花、风线、光束）：不参加多帧累积，单独画一层，最后叠上去，这样飞得再快也不拖影
export const LPRE = B(O, I, O, I), LADD = B(O, O, Z, O);
export const late = (vert, frag, uniforms = {}, p = {}) => { const m = raw(vert, 'uniform highp sampler2D tZ;' + frag.replace('void main(){', 'void main(){if(texelFetch(tZ,ivec2(gl_FragCoord.xy),0).r<gl_FragCoord.z)discard;'), { ...uniforms, tZ: U.tZ }, { ...p, depthTest: false }); m.late = true; return m; };

// —— 噪声纹理 ——  全部可平铺
export async function makeNoise(tick) {
  const G = 256, perm = new Uint16Array(G * 2), r = rng(7); for (let i = 0; i < G; i++) perm[i] = i; for (let i = G - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1));[perm[i], perm[j]] = [perm[j], perm[i]]; } for (let i = 0; i < G; i++) perm[i + G] = perm[i];
  const gx = [], gy = [], gz = []; for (let i = 0; i < G; i++) { const a = r() * 6.2832, z = r() * 2 - 1, q = Math.sqrt(1 - z * z); gx[i] = q * Math.cos(a); gy[i] = q * Math.sin(a); gz[i] = z; }
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10), rnd = new Float32Array(G * 3); for (let i = 0; i < G * 3; i++) rnd[i] = r();
  const perlin = (x, y, z, P) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z, u = fade(fx), v = fade(fy), w = fade(fz), m = (a) => ((a % P) + P) % P; let s = 0;
    for (let k = 0; k < 8; k++) { const i = k & 1, j = k >> 1 & 1, l = k >> 2, g = perm[perm[perm[m(X + i)] + m(Y + j)] + (P > 90 ? Z + l : m(Z + l)) & 255] & 255; s += (gx[g] * (fx - i) + gy[g] * (fy - j) + gz[g] * (fz - l)) * (i ? u : 1 - u) * (j ? v : 1 - v) * (l ? w : 1 - w); }
    return s * 1.5;
  };
  const worley = (x, y, z, P, three) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), m = a => ((a % P) + P) % P; let d = 9;
    for (let l = three ? -1 : 0; l <= (three ? 1 : 0); l++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const g = perm[perm[perm[m(X + i)] + m(Y + j)] + (three ? m(Z + l) : Z)] & 255, a = X + i + rnd[g] - x, b = Y + j + rnd[g + 256] - y, c = three ? Z + l + rnd[g + 512] - z : 0, e = a * a + b * b + c * c; if (e < d) d = e; }
    return 1 - Math.min(1, Math.sqrt(d));
  };
  const n = 512, A = new Uint8Array(n * n * 4), hB = new Float32Array(n * n), hG = new Float32Array(n * n), b8 = v => Math.max(0, Math.min(255, v * 255));
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const u = i / n, v = j / n; let a = 0, b = 0, c = 0, am = .5, p = 4, d = 0;
      for (let o = 0; o < 6; o++) { const q = perlin(u * p, v * p, 3 + o, p); a += q * am; const h = 1 - Math.abs(perlin(u * p + .37, v * p + .11, 40 + o, p) * 1.6); c += h * h * am; am *= .5; p *= 2; }
      b = worley(u * 5, v * 5, 9, 5) * .56 + worley(u * 11, v * 11, 19, 11) * .28 + worley(u * 23, v * 23, 29, 23) * .16; am = .5; p = 7; for (let o = 0; o < 5; o++) { d += perlin(u * p, v * p, 80 + o, p) * am; am *= .5; p *= 2; }
      const k = (j * n + i) * 4; A[k] = b8(a * .75 + .5); A[k + 1] = b8((b - .3) * 1.75); A[k + 2] = b8(c * .85); A[k + 3] = b8(d * .8 + .5); hG[j * n + i] = clamp((b - .3) * 1.75); hB[j * n + i] = clamp(c * .85);
    }
    if (j % 64 === 0) await tick(.45 * j / n);
  }
  const t2 = new T.DataTexture(A, n, n, T.RGBAFormat); t2.wrapS = t2.wrapT = T.RepeatWrapping; t2.magFilter = T.LinearFilter; t2.minFilter = T.LinearMipmapLinearFilter; t2.generateMipmaps = true; t2.anisotropy = 8; t2.needsUpdate = true; U.tFbm.value = t2;
  // 上面两种花纹的坡度：给表面做凹凸用，比在屏幕上逐点相减细腻得多
  { const G = new Uint8Array(n * n * 4), e = v => Math.max(0, Math.min(255, Math.round(v * 254) + 128)), w = n - 1; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const L = j * n + (i - 1 & w), R = j * n + (i + 1 & w), D = (j - 1 & w) * n + i, P = (j + 1 & w) * n + i, k = (j * n + i) * 4; G[k] = e(hB[R] - hB[L]); G[k + 1] = e(hB[P] - hB[D]); G[k + 2] = e(hG[R] - hG[L]); G[k + 3] = e(hG[P] - hG[D]); }
    const t = new T.DataTexture(G, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; U.tGrd.value = t; }
  const m = 64, V = new Uint8Array(m * m * m);
  for (let k = 0; k < m; k++) {
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      const x = i / m, y = j / m, z = k / m, w = worley(x * 4, y * 4, z * 4, 4, 1) * .55 + worley(x * 9, y * 9, z * 9, 9, 1) * .29 + worley(x * 18, y * 18, z * 18, 18, 1) * .16;
      const q = perlin(x * 4, y * 4, z * 4, 4) * .6 + perlin(x * 8, y * 8, z * 8, 8) * .3 + perlin(x * 16, y * 16, z * 16, 16) * .15; V[(k * m + j) * m + i] = b8((w - .28) * 1.55 * .78 + (q * .5 + .5) * .3 - .06);
    }
    if (k % 8 === 0) await tick(.45 + .55 * k / m);
  }
  const t3 = new T.Data3DTexture(V, m, m, m); t3.format = T.RedFormat; t3.wrapS = t3.wrapT = t3.wrapR = T.RepeatWrapping; t3.magFilter = T.LinearFilter; t3.minFilter = T.LinearFilter; t3.unpackAlignment = 1; t3.needsUpdate = true; U.tVol.value = t3;
  return { perlin, worley };
}
// JS 里给建模用的噪声（不平铺）
export function noise3(seed = 1) {
  const r = rng(seed), p = new Uint8Array(512), g = []; for (let i = 0; i < 256; i++) p[i] = i; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1));[p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 256; i++) { p[i + 256] = p[i]; const a = r() * 6.2832, z = r() * 2 - 1, q = Math.sqrt(1 - z * z); g.push([q * Math.cos(a), q * Math.sin(a), z]); }
  const fd = t => t * t * t * (t * (t * 6 - 15) + 10);
  const n = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = x - X, b = y - Y, c = z - Z, u = fd(a), v = fd(b), w = fd(c); let s = 0; for (let k = 0; k < 8; k++) { const i = k & 1, j = k >> 1 & 1, l = k >> 2, q = g[p[p[p[X + i & 255] + (Y + j & 255) & 255] + (Z + l & 255) & 255]]; s += (q[0] * (a - i) + q[1] * (b - j) + q[2] * (c - l)) * (i ? u : 1 - u) * (j ? v : 1 - v) * (l ? w : 1 - w); } return s * 1.5; };
  n.fbm = (x, y, z, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += n(x, y, z) * a; a *= .5; x *= 2.03; y *= 2.03; z *= 2.03; } return s; };
  n.ridge = (x, y, z, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { const h = 1 - Math.abs(n(x, y, z) * 1.5); s += h * h * a; a *= .5; x *= 2.1; y *= 2.1; z *= 2.1; } return s; };
  return n;
}
// 合并几何体（属性要一致）
export function merge(list) {
  const out = new T.BufferGeometry(), names = Object.keys(list[0].attributes); let vc = 0, ic = 0; for (const g of list) { vc += g.attributes.position.count; ic += g.index ? g.index.count : g.attributes.position.count; }
  for (const k of names) { const s = list[0].attributes[k].itemSize, a = new Float32Array(vc * s); let o = 0; for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new T.BufferAttribute(a, s)); }
  const I = new Uint32Array(ic); let o = 0, b = 0; for (const g of list) { const n = g.attributes.position.count; if (g.index) for (let i = 0; i < g.index.count; i++) I[o++] = g.index.array[i] + b; else for (let i = 0; i < n; i++) I[o++] = i + b; b += n; }
  out.setIndex(new T.BufferAttribute(I, 1)); return out;
}
