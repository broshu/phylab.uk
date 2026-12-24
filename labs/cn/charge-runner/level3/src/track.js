// 赛道和机关：发光路面、能量门、弹射板、栏、晶刺、走廊障碍、火花、圆环
import * as T from 'three';
import { U, std, phys, raw, merge, col, qcol, RED, BLUE, AMBER, GOLD, ADDP, ADD, rng, clamp } from './gfx.js';
import { frame, sAt, beatAt, world } from './path.js';
import { HC } from './sim.js';
import { Lod } from './lod.js';
const V = (x, y, z) => new T.Vector3(x, y, z);
export function basis(b, x = 0, h = 0, flip = 1, out = new T.Matrix4(), sc = 1) { // 赛道坐标处的摆放矩阵；flip=-1 是倒影
  const f = frame(sAt(b)), p = f.p, r = f.r, u = f.u, w = f.f; return out.set(r[0] * sc, u[0] * flip * sc, -w[0] * sc, p[0] + r[0] * x + u[0] * h * flip, r[1] * sc, u[1] * flip * sc, -w[1] * sc, p[1] + r[1] * x + u[1] * h * flip, r[2] * sc, u[2] * flip * sc, -w[2] * sc, p[2] + r[2] * x + u[2] * h * flip, 0, 0, 0, 1);
}
// 沿折线扫出管子。pts: Vector3[]，g: 发光标记
export function tube(pts, r, n = 6, g = 0, closed = false, twist = 0) {
  const P = [], N = [], G = [], I = [], m = pts.length, up = V(0, 0, 1); for (let i = 0; i < m; i++) { const a = pts[closed ? (i - 1 + m) % m : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % m : Math.min(m - 1, i + 1)], d = b.clone().sub(a).normalize(), s = V().crossVectors(d, up).normalize(), u = V().crossVectors(s, d), R = typeof r === 'function' ? r(i / (m - 1)) : r; for (let k = 0; k <= n; k++) { const t = k / n * Math.PI * 2 + twist, c = Math.cos(t), q = Math.sin(t); const nx = s.clone().multiplyScalar(c).addScaledVector(u, q); P.push(pts[i].x + nx.x * R, pts[i].y + nx.y * R, pts[i].z + nx.z * R); N.push(nx.x, nx.y, nx.z); G.push(g); } }
  const w = n + 1; for (let i = 0; i < (closed ? m : m - 1); i++) for (let k = 0; k < n; k++) { const a = i * w + k, b = ((i + 1) % m) * w + k; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); o.setAttribute('aG', new T.Float32BufferAttribute(G, 1)); o.setIndex(I); return o;
}
export const tag = (g, v) => { g.setAttribute('aG', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1)); g.deleteAttribute('uv'); return g; };
const inst = (g, m, n, at) => { const o = new T.InstancedMesh(g, m, n); for (const k in at) g.setAttribute(k, new T.InstancedBufferAttribute(at[k], at[k].length / n)); o.frustumCulled = false; return o; };
const roundRect = (hw, y0, y1, R, n = 7) => { const p = [V(-hw, y0, 0), V(-hw, (y0 + y1) / 2, 0)]; for (let i = 0; i <= n; i++) { const a = Math.PI - i / n * Math.PI / 2; p.push(V(-hw + R + Math.cos(a) * R, y1 - R + Math.sin(a) * R, 0)); } for (let i = 0; i <= n; i++) { const a = Math.PI / 2 - i / n * Math.PI / 2; p.push(V(hw - R + Math.cos(a) * R, y1 - R + Math.sin(a) * R, 0)); } p.push(V(hw, (y0 + y1) / 2, 0), V(hw, y0, 0)); return p; };
const LN = `float ln_(float d,float w){float f=fwidth(d)+1e-5;return (1.-smoothstep(w,w+f*1.5,abs(d)))*min(1.,(w*2.+f*.5)/f);}`;

export class Track {
  constructor(scene, course) {
    this.g = new T.Group(); scene.add(this.g); this.c = course; this.up = [];
    this.deck(); this.gates(); this.bars(); this.spikes(); this.blocks(); this.pads(); this.sparks(); this.rings(); this.strikes();
  }
  deck() {
    const c = this.c, spans = [], raws = [[8.7, 158.9], [223.4, 304.35]]; for (const [a, b] of raws) { let q = a; for (const g of [...c.gaps].sort((x, y) => x.b0 - y.b0)) if (g.b0 > a && g.b1 < b) { spans.push([q, g.b0, 0]); q = g.b1; } spans.push([q, b, 0]); }
    for (const m of c.modes) if (m.t === 'cap') spans.push([m.b0 - .8, m.b1 + .5, 1, m]);
    const pf = [[-7.05, -.10], [-6.8, .34], [-6.42, .36], [-6.24, .03], [-5.6, 0], [-3, 0], [0, 0], [3, 0], [5.6, 0], [6.24, .03], [6.42, .36], [6.8, .34], [7.05, -.10], [6.3, -.62], [3.4, -1.0], [0, -1.12], [-3.4, -1.0], [-6.3, -.62], [-7.05, -.10]];
    const mat = phys({ color: col('#20242e'), roughness: .42, metalness: .5, clearcoat: .45, clearcoatRoughness: .22, envMapIntensity: 1 }, {
      key: 'deck', vpars: 'attribute vec4 aT;attribute vec3 aLN;varying vec4 vT;', vnor: 'vON=aLN;', vert: 'vT=aT;', fpars: 'varying vec4 vT;' + LN,
      color: /* glsl */`float x=vT.x,b=vT.y,q=vT.z,ax=abs(x),m=vT.w;vec3 qc=q>0.?vec3(1.,.03,.02):vec3(.012,.2,1.);float aq=abs(q);vec3 ac=mix(uAcc,qc*1.5,aq);
        float top=step(ax,6.15)*step(.5,vON.y*sign(vON.y+.001))*step(0.,vON.y);
        vec2 pu=vec2(x/2.05,m/4.1);vec2 pi_=floor(pu),pf_=abs(fract(pu)-.5);float seam=max(ln_(.5-pf_.x,.012),ln_(.5-pf_.y,.007));float pn=h21(pi_+floor(b/16.)*3.);
        vec3 stone=mix(vec3(.040,.046,.062),vec3(.075,.080,.10),pn);float wear=texture(tFbm,vec2(x*.05,m*.05)).r;stone*=.7+.75*wear;
        vec3 inl=vec3(.78,.50,.17);float gl=ln_(ax-5.55,.045)+ln_(ax-5.28,.016)+ln_(ax-1.02,.018);
        vec3 side=vec3(.09,.095,.12)*(.8+.4*texture(tFbm,vec2(m*.03,x*.1)).b);
        diffuseColor.rgb=mix(side,mix(stone,inl,SAT(gl)),top);diffuseColor.rgb*=1.-seam*top*.65;xR=mix(1.35,mix(.62+.75*wear,.55,SAT(gl)),top);
        // 每一拍从脚下往前跑的光
        float dd=b-uBeat;float wv=fract(dd/7.-uBeat);float pul=exp(-wv*9.)*step(0.,dd)*exp(-dd*.10);float bl=ln_(fract(b+.5)-.5,.012);
        float edge=step(6.4,ax)*step(ax,6.83)*step(.2,vON.y);
        xE+=ac*edge*(1.5+4.5*pul+.5*uPulse);
        // 路面中间的箭头和拍线
        float cv=fract(b*2.+ax*.045);float chev=smoothstep(.10,.0,abs(cv-.5)-.03)*step(ax,.92)*step(.10,ax);
        xE+=ac*top*(bl*step(ax,5.2)*(.20+1.6*pul)+chev*(.10+1.5*pul)+ln_(ax-5.42,.03)*(.35+2.2*pul));
        // 带电的极板：六边形电网
        if(aq>.01){vec2 h=vec2(x,m)*.62;vec2 r_=vec2(1.,1.732);vec2 a_=mod(h,r_)-r_*.5,b_=mod(h-r_*.5,r_)-r_*.5;vec2 gv=dot(a_,a_)<dot(b_,b_)?a_:b_;vec2 ag=abs(gv);float hd=max(dot(ag,normalize(r_)),ag.x);float hx=ln_(.5-hd,.022);vec2 id=h-gv;float tw=.5+.5*sin(uTime*2.+h21(floor(id*3.+.5))*40.);xE+=qc*top*aq*(hx*(.55+.9*uPulse+2.*pul)+.05+.10*tw*step(.8,h21(floor(id*3.+.5)+9.)));}
        // 雨水：积水更光滑
        float pd=smoothstep(.50,.66,texture(tFbm,vec2(x*.021+.3,m*.021)).a)*uWet*top;xR=mix(xR,.12,pd);`,
      normal: `if(uWet>.01&&vON.y>.5){vec2 g=vWP.xz*1.6;float r=0.;vec2 o=vec2(0.);for(int i=0;i<2;i++){vec2 c_=floor(g)+float(i)*.37,f_=fract(g+float(i)*.37)-.5;float h_=h21(c_),t_=fract(uTime*1.7+h_*7.);vec2 e_=f_-(vec2(h_,h21(c_+3.))-.5)*.5;float l_=length(e_);o+=e_/max(l_,.01)*sin((l_-t_*.55)*48.)*exp(-pow((l_-t_*.55)*12.,2.))*(1.-t_);}normal=normalize(normal+(viewMatrix*vec4(o.x,0.,o.y,0.)).xyz*.22*uWet);}`,
      end: 'outgoingLight*=mix(1.,.82,0.);'
    });
    this.deckM = mat; const cut = 14;
    for (const [a, b, ce, md] of spans) for (let q = a; q < b - .01; q += cut) {
      const e = Math.min(b, q + cut), s0 = sAt(q), s1 = sAt(e), n = Math.max(2, Math.ceil((s1 - s0) / 1.8)), P = [], TT = [], I = [], w = pf.length;
      for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n, bb = beatAt(s); let h0 = 0, k = 1; if (ce) { const u = Math.min((bb - a) / .9, (b - bb) / .7); h0 = HC + 9 * (1 - clamp(u)) ** 2; k = -1; } const cap = c.modes.find(m => m.t === 'cap' && bb > m.b0 - .8 && bb < m.b1 + .5), pq = cap ? (ce ? -cap.floor : cap.floor) * clamp(Math.min((bb - cap.b0 + .8) / .8, (cap.b1 + .5 - bb) / .5)) : 0; const taper = Math.min(1, .35 + Math.min(bb - a, b - bb) * 5); for (const [x, y] of pf) { P.push(...world(s, x * (Math.abs(x) > 5 ? .86 + .14 * taper : 1), h0 + y * k)); TT.push(x, bb, pq, s); } }
      for (let i = 0; i < n; i++) for (let j = 0; j < w - 1; j++) { const A = i * w + j, B = A + w; ce ? I.push(A, B, A + 1, A + 1, B, B + 1) : I.push(A, A + 1, B, A + 1, B + 1, B); }
      let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aT', new T.Float32BufferAttribute(TT, 4)); g.setIndex(I); g = g.toNonIndexed(); g.computeVertexNormals();
      // 法线里存“相对路面”的朝向：y 分量用来区分顶面和侧面
      const m = new T.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; m.renderOrder = -10; m.userData.b = [q, e]; this.localN(g, ce); this.g.add(m); (this.decks ||= []).push(m);
    }
  }
  localN(g, ce) { // vON 需要赛道局部的法线；另存一份，渲染时替换
    const n = g.attributes.normal, t = g.attributes.aT, o = new Float32Array(n.count * 3), f = frame(0); for (let i = 0; i < n.count; i++) { frame(t.getW(i), f); const a = [n.getX(i), n.getY(i), n.getZ(i)], d = v => a[0] * v[0] + a[1] * v[1] + a[2] * v[2]; o[i * 3] = d(f.r); o[i * 3 + 1] = d(f.u) * (ce ? -1 : 1); o[i * 3 + 2] = -d(f.f); } g.setAttribute('aLN', new T.BufferAttribute(o, 3));
  }
  gates() {
    const G = this.c.obj.filter(o => o.t === 'gate'), n = G.length, hw = 6.98;
    const path = roundRect(hw, -1.3, 7.6, 2.2), inner = roundRect(hw - .34, -.2, 7.25, 1.95), parts = [tube(path, .36, 6, 0, false, .52), tube(inner, .085, 6, 1)];
    for (const s of [-1, 1]) for (const y of [1.1, 3.6]) { const c = tag(new T.CylinderGeometry(.62, .62, .5, 8), 0); c.rotateZ(Math.PI / 2); c.translate(s * (hw + .05), y, 0); parts.push(c); const d = tag(new T.TorusGeometry(.64, .06, 6, 20), 1); d.rotateY(Math.PI / 2); d.translate(s * (hw + .05), y, 0); parts.push(d); }
    const top = tag(new T.OctahedronGeometry(.62, 0), 1); top.scale(1, 1.25, .5); top.translate(0, 7.75, 0); parts.push(top);
    const fg = merge(parts.map(p => p.index ? p : p)), iC = new Float32Array(n * 3), iB = new Float32Array(n * 2); G.forEach((o, i) => { const c = qcol(o.q); iC.set([c.r, c.g, c.b], i * 3); iB.set([o.b, o.x1 - o.x0 < 9 ? 1 : 0], i * 2); });
    const on = 'float on=smoothstep(iB.x-13.,iB.x-11.5,uBeat);';
    const fm = std({ color: col('#2a2f3a'), roughness: .35, metalness: .9 }, { key: 'gf', vpars: 'attribute vec3 iC;attribute vec2 iB;attribute float aG;varying vec3 vC;varying float vG,vK;', vert: on + 'transformed.y=mix(-2.2,transformed.y,on);vC=iC;vG=aG;vK=exp(-max(uBeat-iB.x,0.)*4.)*step(iB.x,uBeat)*5.;', fpars: 'varying vec3 vC;varying float vG,vK;', color: 'xE=vC*vG*(3.6+1.6*uPulse+vK*3.);diffuseColor.rgb*=1.-.9*vG;' });
    const M = G.map(o => { const w = (o.x1 - o.x0) / 12, m = basis(o.b, (o.x0 + o.x1) / 2, 0); return m.multiply(new T.Matrix4().makeScale(w, 1, 1)); }), M2 = G.map(o => { const w = (o.x1 - o.x0) / 12, m = basis(o.b, (o.x0 + o.x1) / 2, 0, -1); return m.multiply(new T.Matrix4().makeScale(w, 1, 1)); });
    const f = inst(fg, fm, n, { iC, iB }); M.forEach((m, i) => f.setMatrixAt(i, m)); f.castShadow = true; this.g.add(f); new Lod(f, { keep: 40, far: 900 });
    // 能量幕
    const vs = `attribute vec3 iC;attribute vec2 iB;varying vec3 vC,vWP;varying vec2 vU;varying float vO,vD,vH;void main(){vU=uv;vC=iC;vH=iB.y;vO=smoothstep(iB.x-12.,iB.x-10.6,uBeat);vD=max(uBeat-iB.x,0.);vec3 p=position;p.y*=vO;vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
    const fs = m => `varying vec3 vC,vWP;varying vec2 vU;varying float vO,vD,vH;
      void main(){float W=mix(13.2,6.4,vH);vec2 p=vec2((vU.x-.5)*W,vU.y*7.2);vec2 q=vec2(W*.5-.05,0.);float cr=1.9;vec2 e=abs(vec2(p.x,max(p.y-3.6,0.)))-vec2(W*.5-cr,3.6-cr);float sd=length(max(e,0.))+min(max(e.x,e.y),0.)-cr;if(sd>0.)discard;
        float n1=texture(tFbm,p*vec2(.055,.03)+vec2(0.,-uTime*.10)).r,n2=texture(tFbm,p*vec2(.16,.035)+vec2(n1*.25,-uTime*.32)).b;
        float str=smoothstep(.45,.95,n2)*.75;float edge=exp(sd*2.4);float scan=.5+.5*sin(p.y*9.-uTime*6.);
        vec2 s=p-vec2(0.,3.45);float big=1.;float arm=mix(1.55,1.25,vH),th=.27;float pl=step(.5,vC.r);float bar=max(abs(s.x)-arm,abs(s.y)-th),bv=max(abs(s.x)-th,abs(s.y)-arm);float g=mix(bar,min(bar,bv),pl);float sym=1.-smoothstep(-.02,.05,g);float halo=exp(-max(g,0.)*2.1);
        float ring=exp(-pow((length(s)-2.35)*5.,2.));
        float a=.13+str*.55+edge*.75+scan*.03+halo*.40+ring*.5;a*=1.+uPulse*.35;vec3 c=vC*a*2.1+mix(vC*2.,vec3(1.6),.35)*sym*2.0;
        float hd=length(vWP-uHero);float open=smoothstep(vD*26.,vD*26.+2.5,hd+.01);c*=vD>0.?open*exp(-vD*3.2)*2.2:1.;
        float far=smoothstep(520.,240.,length(vWP-uCam));gl_FragColor=vec4(c*vO*far${m ? '*.40*exp(-vU.y*2.6)' : ''},0.);}`;
    const pg = () => new T.PlaneGeometry(13.2, 7.2).translate(0, 3.6, 0), cm = raw(vs, fs(0), {}, { ...ADDP, side: T.DoubleSide }), cu = inst(pg(), cm, n, { iC, iB }); M.forEach((m, i) => cu.setMatrixAt(i, m)); cu.renderOrder = 5; this.g.add(cu);
    const mm = raw(vs, fs(1), {}, { blending: T.AdditiveBlending, transparent: false, depthWrite: false, depthFunc: T.GreaterDepth, side: T.DoubleSide }), mu = inst(pg(), mm, n, { iC, iB }); M2.forEach((m, i) => mu.setMatrixAt(i, m)); mu.renderOrder = -9; this.g.add(mu);
  }
  bars() {
    const B = this.c.obj.filter(o => o.t === 'bar'), n = B.length, parts = []; for (const s of [-1, 1]) { const p = tag(new T.CylinderGeometry(.16, .3, 1.9, 8), 0); p.translate(s * 6.05, .75, 0); parts.push(p); const c = tag(new T.SphereGeometry(.24, 12, 8), 1); c.translate(s * 6.05, 1.78, 0); parts.push(c); } for (const y of [.42, .98]) { const l = tag(new T.CylinderGeometry(.052, .052, 12, 6, 24), 2); l.rotateZ(Math.PI / 2); l.translate(0, y, 0); parts.push(l); }
    const g = merge(parts), iB = new Float32Array(B.map(o => o.b));
    const mk = mir => mir ? raw('attribute float iB,aG;varying float vG;void main(){vG=aG;float on=smoothstep(iB-10.,iB-9.,uBeat);vec3 p=position;p.y*=on;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(p,1.);}', 'varying float vG;void main(){if(vG<.5)discard;gl_FragColor=vec4(vec3(1.,.36,.03)*1.3,0.);}', {}, { blending: T.AdditiveBlending, transparent: false, depthWrite: false, depthFunc: T.GreaterDepth, side: T.DoubleSide }) :
      std({ color: col('#2a2f3a'), roughness: .4, metalness: .8 }, { key: 'bar', vpars: 'attribute float iB,aG;varying float vG;', vert: 'vG=aG;float on=smoothstep(iB-10.,iB-9.,uBeat);if(aG>1.5){float a=fract(sin(floor(position.x*2.)+floor(uTime*30.))*43758.5)-.5;transformed.y+=a*.16;transformed.z+=a*.12;}transformed.y*=on;', fpars: 'varying float vG;', color: 'xE=vec3(1.,.36,.03)*step(.5,vG)*(5.+3.*uPulse+2.5*step(1.5,vG));' });
    for (const k of [0, 1]) { const o = inst(k ? g.clone() : g, mk(k), n, { iB }); B.forEach((q, i) => o.setMatrixAt(i, basis(q.b, 0, 0, k ? -1 : 1))); o.renderOrder = k ? -9 : 0; o.castShadow = !k; this.g.add(o); }
  }
  spikes() {
    const L = this.c.obj.filter(o => o.t === 'spike'), r = rng(5), parts = []; for (let i = 0; i < 11; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * .95, h = (1 - d * .55) * (2.2 + r() * 1.4), g = tag(new T.ConeGeometry(.24 + r() * .16, h, 5, 1), 0); g.translate(0, h / 2, 0); g.rotateZ(-Math.cos(a) * d * .38); g.rotateX(Math.sin(a) * d * .38); g.translate(Math.cos(a) * d, -.1, Math.sin(a) * d); parts.push(g); }
    const g = merge(parts); { const p = g.toNonIndexed(); p.computeVertexNormals(); this.spG = p; } const iB = new Float32Array(L.map(o => o.b));
    const m = phys({ color: col('#20140f'), roughness: .2, clearcoat: 1 }, { key: 'spk', vpars: 'attribute float iB;varying float vY;', vert: 'vY=position.y;float on=smoothstep(iB-9.,iB-8.,uBeat);transformed.y=mix(-4.,transformed.y,on);', fpars: 'varying float vY;', color: 'float e=smoothstep(.2,3.2,vY);float f=pow(1.-SAT(dot(normalize(vNormal),normalize(vViewPosition))),2.);xE=vec3(1.,.30,.03)*(e*e*2.6+f*1.4)*(1.+.5*uPulse);' });
    const o = inst(this.spG, m, L.length, { iB }); L.forEach((q, i) => o.setMatrixAt(i, basis(q.b, q.x, 0, 1, new T.Matrix4(), q.r / 1.15))); o.castShadow = true; this.g.add(o);
  }
  blocks() { // 走廊障碍：绝缘墙，横在地板或天花板那一侧
    const L = this.c.obj.filter(o => o.t === 'block'), parts = [], mb = (w, h, d, x, y, z, g) => { const b = tag(new T.BoxGeometry(w, h, d), g); b.translate(x, y, z); parts.push(b); }; for (let i = -2; i <= 2; i++) { mb(2.42, 3.9 - Math.abs(i) * .22, .9, i * 2.5, 1.95 - Math.abs(i) * .11, 0, 0); mb(2.2, .10, .98, i * 2.5, 3.78 - Math.abs(i) * .22, 0, 1); mb(.10, 3.2, .98, i * 2.5 - 1.18, 1.75, 0, 1); } mb(12.8, .42, 1.3, 0, .2, 0, 0);
    const g = merge(parts), iB = new Float32Array(L.length * 2); L.forEach((o, i) => iB.set([o.b, sAt(o.b1) - sAt(o.b)], i * 2));
    const m = std({ color: col('#262019'), roughness: .5, metalness: .6 }, { key: 'blk', vpars: 'attribute vec2 iB;attribute float aG;varying float vG;varying vec3 vP;', vert: 'vG=aG;transformed.z=(transformed.z-.45)/.9*max(iB.y,1.2);float on=smoothstep(iB.x-9.5,iB.x-8.4,uBeat);transformed.y=mix(-1.6,transformed.y,on);vP=vec3(position.xy,transformed.z);', fpars: 'varying float vG;varying vec3 vP;', color: 'float d=fract((vP.x+vP.y)*.42);float st=smoothstep(.02,.05,abs(d-.5)-.22)*step(.5,abs(vON.z));vec3 A=vec3(1.,.40,.03);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9,.42,.05),st*step(vG,.5));xE=A*(vG*(4.5+2.*uPulse)+st*step(vG,.5)*.55);' });
    const o = inst(g, m, L.length, { iB }); L.forEach((q, i) => { const M = basis(q.b, 0, q.side ? HC : 0); if (q.side) M.multiply(new T.Matrix4().makeRotationZ(Math.PI)); o.setMatrixAt(i, M); }); o.castShadow = true; o.receiveShadow = true; this.g.add(o);
  }
  pads() {
    const L = this.c.obj.filter(o => o.t === 'pad'), n = L.length, iC = new Float32Array(n * 3), iB = new Float32Array(L.map(o => o.b)); L.forEach((o, i) => { const c = qcol(o.q); iC.set([c.r, c.g, c.b], i * 3); });
    const LEN = 13, W = 11.6; this.padG = new T.PlaneGeometry(W, LEN).rotateX(-Math.PI / 2).translate(0, .05, LEN / 2 - 3);
    const m = raw('attribute vec3 iC;attribute float iB;varying vec2 vU;varying vec3 vC;varying float vO,vK;void main(){vU=uv;vC=iC;vO=smoothstep(iB-11.,iB-10.,uBeat);vK=max(uBeat-iB,0.);gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}', `varying vec2 vU;varying vec3 vC;varying float vO,vK;void main(){vec2 p=vec2((vU.x-.5)*${W.toFixed(2)},vU.y*${LEN.toFixed(1)});float cv=fract((p.y-abs(p.x)*.62)*.30-uTime*1.8);float ch=smoothstep(.0,.08,cv)*smoothstep(.52,.44,cv);float e=min(min(vU.x,1.-vU.x)*${W.toFixed(2)},min(vU.y,1.-vU.y)*${LEN.toFixed(1)});float fr=exp(-pow((e-.16)*7.,2.));vec2 s=p-vec2(0.,3.4);float pl=step(.5,vC.r);float bar=max(abs(s.x)-1.35,abs(s.y)-.30),bv=max(abs(s.x)-.30,abs(s.y)-1.35);float g=mix(bar,min(bar,bv),pl);float sy=1.-smoothstep(0.,.06,g);float dk=smoothstep(.0,.9,g);vec3 c=vC*(ch*1.5*dk+fr*3.+.30)*(1.+uPulse*.5)+mix(vC*3.,vec3(3.),.5)*sy;c*=1.+6.*exp(-vK*5.)*step(1e-4,vK);gl_FragColor=vec4(c*vO,0.);}`, {}, { ...ADDP, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const o = inst(this.padG, m, n, { iC, iB }); L.forEach((q, i) => o.setMatrixAt(i, basis(q.b))); o.renderOrder = 2; this.g.add(o);
    // 弹射板上方的光柱
    const m2 = raw('attribute vec3 iC;attribute float iB;varying vec2 vU;varying vec3 vC;varying float vO;void main(){vU=uv;vC=iC;vO=smoothstep(iB-11.,iB-10.,uBeat)*(1.-smoothstep(iB+.5,iB+2.,uBeat));gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}', 'varying vec2 vU;varying vec3 vC;varying float vO;void main(){float f=pow(1.-vU.y,2.);float n=texture(tFbm,vec2(vU.x*3.,vU.y*.5-uTime*.5)).b;gl_FragColor=vec4(vC*f*(.25+n*.9)*vO*1.3,0.);}', {}, { ...ADDP, side: T.DoubleSide });
    const w = []; for (const s of [-1, 1]) { const p = new T.PlaneGeometry(LEN, 6); p.rotateY(Math.PI / 2); p.translate(s * W / 2, 3, LEN / 2 - 3); w.push(p); } const o2 = inst(merge(w), m2, n, { iC, iB }); L.forEach((q, i) => o2.setMatrixAt(i, basis(q.b))); o2.renderOrder = 6; this.g.add(o2);
  }
  sparks() {
    this.sp = this.c.obj.filter(o => o.t === 'spark').map(o => { const f = frame(sAt(o.b)), h = o.h + 1.0; return { o, p: V(f.p[0] + f.r[0] * o.x + f.u[0] * h, f.p[1] + f.r[1] * o.x + f.u[1] * h, f.p[2] + f.r[2] * o.x + f.u[2] * h), c: qcol(o.q), at: 0 }; });
    const n = 120, g = new T.PlaneGeometry(2, 2); this.spP = new Float32Array(n * 4); this.spC = new Float32Array(n * 4); const m = raw('attribute vec4 iP,iQ;varying vec2 vU;varying vec4 vQ;void main(){vU=position.xy;vQ=iQ;vec4 p=viewMatrix*vec4(iP.xyz,1.);float d=-p.z;p.xy+=position.xy*(iP.w+d*.0016);gl_Position=projectionMatrix*p;}', 'varying vec2 vU;varying vec4 vQ;void main(){float r=length(vU);if(r>1.)discard;float a=atan(vU.y,vU.x)+uTime*1.4;float core=smoothstep(.30,.20,r);float rg=exp(-pow((r-.42)*13.,2.))*.8;float st=pow(abs(cos(a*2.)),22.)*exp(-r*4.2)*1.4;float hl=exp(-r*r*7.)*.6*(1.-r);vec3 c=vQ.rgb*(rg*3.+hl*2.2+st*2.5+core*3.)+vec3(1.)*core*1.8;gl_FragColor=vec4(c*vQ.a,0.);}', {}, ADDP);
    this.spM = new T.InstancedMesh(g, m, n); g.setAttribute('iP', new T.InstancedBufferAttribute(this.spP, 4)); g.setAttribute('iQ', new T.InstancedBufferAttribute(this.spC, 4)); this.spM.frustumCulled = false; this.spM.renderOrder = 8; this.g.add(this.spM); this.spI = 0;
  }
  rings() {
    const L = this.c.obj.filter(o => o.t === 'ring'), n = L.length; this.rg = L; const g = merge([tag(new T.TorusGeometry(3.5, .15, 10, 64), 1), tag(new T.TorusGeometry(4.0, .06, 8, 64), .5), ...[0, 1, 2, 3, 4, 5].map(i => { const o = tag(new T.OctahedronGeometry(.34), 1); o.translate(4.0, 0, 0); o.rotateZ(i * Math.PI / 3); return o; })]), iB = new Float32Array(L.map(o => o.b));
    const m = raw('attribute float iB,aG;varying float vG,vK;varying vec3 vN,vV;void main(){vG=aG;float d=uBeat-iB;vK=step(0.,d)*exp(-d*3.);float on=smoothstep(-9.,-7.6,d);vec3 p=position;float a=uTime*(aG<.75?-.9:.5);p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;p*=on*(1.+max(d,0.)*1.6);vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);vN=normal;vV=normalize(uCam-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}', 'varying float vG,vK;varying vec3 vN,vV;void main(){gl_FragColor=vec4(vec3(1.,.56,.16)*(.55+vG*1.15)*(1.+uPulse*.6)*(vK>0.?vK*2.:1.)*smoothstep(3.,14.,1./gl_FragCoord.w),1.);}', {}, { ...ADDP, side: T.DoubleSide });
    const o = inst(g, m, n, { iB }); L.forEach((q, i) => o.setMatrixAt(i, basis(q.b, q.x, q.h + 1.2))); o.renderOrder = 7; this.g.add(o);
  }
  strikes() { // 落雷预警圈
    const L = this.c.obj.filter(o => o.t === 'strike'), n = L.length, iB = new Float32Array(L.map(o => o.b)); this.st = L;
    const m = raw('attribute float iB;varying vec2 vU;varying float vD;void main(){vU=position.xz/2.3;vD=uBeat-iB;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}', 'varying vec2 vU;varying float vD;void main(){float r=length(vU);if(r>1.||vD<-4.5||vD>.6)discard;float k=SAT(1.+vD/4.);float ring=exp(-pow((r-.94)*22.,2.));float in_=exp(-pow((r-(1.-k)*.94)*16.,2.));float fill=k*k*.35*(1.-r*.4);float a=ring+in_+fill;a*=.6+.4*sin(uTime*(10.+30.*k));a*=vD>0.?exp(-vD*9.)*4.:1.;gl_FragColor=vec4(mix(vec3(1.,.42,.05),vec3(.6,.75,1.),step(0.,vD))*a*2.6,0.);}', {}, { ...ADDP, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
    const o = inst(new T.PlaneGeometry(4.6, 4.6).rotateX(-Math.PI / 2).translate(0, .07, 0), m, n, { iB }); L.forEach((q, i) => o.setMatrixAt(i, basis(q.b, q.x))); o.renderOrder = 3; this.g.add(o);
  }
  update(b, g, hero) {
    for (const d of this.decks) d.visible = d.userData.b[1] > b - 3 && d.userData.b[0] < b + 34;
    // 火花：只处理附近的
    const S = this.sp; while (this.spI > 0 && S[this.spI - 1].o.b > b - 2) this.spI--; while (this.spI < S.length && S[this.spI].o.b < b - 2) this.spI++; let k = 0; const p = V();
    for (let i = this.spI; i < S.length && S[i].o.b < b + 15 && k < 120; i++) { const e = S[i], st = g ? g.state[e.o.i] : 0; let a = clamp((b + 15 - e.o.b) / 3), sz = .62; p.copy(e.p); if (st === 1) { const u = clamp((b - e.at) / .55); if (!e.at || b < e.at) { e.at = b; continue; } if (u >= 1) continue; p.lerp(hero, u * u * (3 - 2 * u)); sz *= 1 - u * .6; a *= 1 + 2 * u; } else { e.at = 0; if (st === 2) { const u = clamp((b - e.o.b) / 1.2); a *= 1 - u; } } this.spP.set([p.x, p.y, p.z, sz], k * 4); this.spC.set([e.c.r, e.c.g, e.c.b, a], k * 4); k++; }
    this.spM.count = k; this.spM.geometry.attributes.iP.needsUpdate = this.spM.geometry.attributes.iQ.needsUpdate = true;
  }
}
