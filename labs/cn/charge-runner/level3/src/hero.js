// 主角：前两关的黄色小圆团，做成 3D。冲浪站姿、弹簧天线、围巾（布料模拟）、悬浮滑板
import * as T from 'three';
import { U, phys, std, raw, merge, col, qcol, lerp, clamp, sm, ADDP } from './gfx.js';
import { frame, sAt, world } from './path.js';
const V = (x, y, z) => new T.Vector3(x, y, z), S = 1.5;
const cap = (r, l) => new T.CapsuleGeometry(r, l, 6, 14);
export class Hero {
  constructor(scene) {
    this.base = new T.Group(); scene.add(this.base);            // 赛道坐标架
    this.root = new T.Group(); this.base.add(this.root); this.root.scale.setScalar(S);
    this.tilt = new T.Group(); this.root.add(this.tilt); this.bodyG = new T.Group(); this.tilt.add(this.bodyG);
    const rim = 'float nv_=SAT(dot(normal,normalize(vViewPosition)));float fr=pow(1.-nv_,3.);outgoingLight+=diffuseColor.rgb*((uSunC*.06+uAmbTop*1.1)*fr*(.4+.6*w)+(vec3(.10,.095,.09)+uAmbTop*.5+uSunC*.012)*(.25+.75*nv_));';
    const M = (c, r = .5, p = {}, o = {}) => phys({ color: col(c), roughness: r, ...p }, { end: rim, ...o });
    const Y = M('#ffc02e', .42, { clearcoat: .35, clearcoatRoughness: .35, sheen: .5, sheenColor: col('#fff0b0'), sheenRoughness: .5 }, { key: 'hy' }), Y2 = M('#e8a21f', .5, {}, { key: 'hy2' }), NV = M('#1b2d40', .45, {}, { key: 'hy2' }), TE = M('#12938b', .8, { sheen: 1, sheenColor: col('#7fe8dc'), sheenRoughness: .6 }, { key: 'hs' });
    this.mats = [Y, Y2, NV, TE];
    const add = (g, m, p, par = this.bodyG) => { const o = new T.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; if (p) o.position.copy(p); par.add(o); return o; };
    // 身体
    const bg = new T.SphereGeometry(1, 56, 44), P = bg.attributes.position; for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const e = v => Math.sign(v) * Math.pow(Math.abs(v), .86); const w = 1.02 - .07 * y - .05 * y * y; P.setXYZ(i, e(x) * .345 * w, e(y) * .47, e(z) * .325 * w); } bg.computeVertexNormals();
    this.body = add(bg, Y, V(0, .64, 0));
    // 脸
    const EY = phys({ color: col('#0c141c'), roughness: .08, clearcoat: 1 }, { key: 'eye' }), WH = new T.MeshBasicMaterial({ color: col('#ffffff', 1.6) }), CH = M('#ff8a5c', .7, {}, { key: 'hy2' });
    this.eyes = []; for (const s of [-1, 1]) {
      const e = add(new T.SphereGeometry(.052, 20, 16), EY, V(s * .112, .735, -.292)); e.scale.set(.82, 1.32, .55); this.eyes.push(e); const h = add(new T.SphereGeometry(.016, 8, 8), WH, V(s * .112 + .016, .762, -.323)); h.castShadow = false;
      const c = add(new T.SphereGeometry(.05, 14, 10), CH, V(s * .205, .645, -.262)); c.scale.set(1.1, .62, .4);
    }
    this.mouth = add(new T.SphereGeometry(.045, 16, 12), M('#8a2a22', .5, {}, { key: 'hy2' }), V(0, .635, -.318)); this.mouth.scale.set(1, .8, .4);
    // 护目镜（推到额头上）
    const LE = M('#5a3b26', .6, {}, { key: 'hy2' }), BR = phys({ color: col('#c98f3f'), roughness: .28, metalness: 1 }, { key: 'eye' }), GL = phys({ color: col('#0f3b4a'), roughness: .05, metalness: .2, clearcoat: 1 }, { key: 'eye' });
    const st = add(new T.TorusGeometry(.291, .026, 10, 48), LE, V(0, .885, .012)); st.rotation.x = Math.PI / 2 + .12; st.scale.set(1.0, .95, 1.4);
    for (const s of [-1, 1]) { const g = new T.Group(); g.position.set(s * .098, .915, -.262); g.rotation.set(.62, -s * .3, 0); this.bodyG.add(g); add(new T.TorusGeometry(.078, .021, 10, 28), BR, V(0, 0, -.02), g); const l = add(new T.SphereGeometry(.075, 20, 12), GL, V(0, 0, -.012), g); l.scale.z = .32; }
    // 围巾圈
    const sc = add(new T.TorusGeometry(.325, .072, 14, 44), TE, V(0, .425, 0)); sc.rotation.x = Math.PI / 2; sc.scale.set(1.02, .97, 1.15); add(new T.SphereGeometry(.085, 14, 12), TE, V(.10, .42, .33)).scale.set(1, .9, .8);
    // 天线
    this.ant = new T.Group(); this.ant.position.set(0, 1.08, .02); this.bodyG.add(this.ant); this.antA = V(0, 0, 0); this.antV = V(0, 0, 0);
    const wire = new T.TubeGeometry(new T.CatmullRomCurve3([V(0, -.02, 0), V(0, .09, .01), V(0, .19, .05), V(0, .26, .12)]), 12, .013, 8); add(wire, NV, null, this.ant);
    this.orbM = new T.MeshBasicMaterial({ color: 0xffffff }); this.orb = add(new T.SphereGeometry(.062, 20, 16), this.orbM, V(0, .275, .135), this.ant); this.orb.castShadow = false;
    // 四肢
    const limb = (m, r) => { const o = new T.Mesh(cap(r, 1), m); o.castShadow = true; this.tilt.add(o); return o; };
    this.arm = [limb(Y2, .058), limb(Y2, .058)]; this.leg = [limb(Y2, .062), limb(Y2, .062)];
    this.hand = [0, 1].map(() => { const h = add(new T.SphereGeometry(.082, 16, 12), Y, null, this.tilt); return h; });
    this.foot = [0, 1].map(() => { const g = new T.Group(); this.tilt.add(g); const a = add(new T.SphereGeometry(.1, 18, 12), NV, V(0, .03, -.03), g); a.scale.set(.85, .62, 1.32); const b = add(new T.BoxGeometry(.15, .03, .25), WH, V(0, -.028, -.03), g); b.material = M('#f3efe4', .6, {}, { key: 'hy2' }); return g; });
    // 滑板
    this.bd = new T.Group(); this.tilt.add(this.bd);
    const L = .72, sh = new T.Shape(); for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = .55; const x = Math.sign(c) * Math.pow(Math.abs(c), e) * .205, y = Math.sign(s) * Math.pow(Math.abs(s), .72) * L; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
    const dg = new T.ExtrudeGeometry(sh, { depth: .03, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2, curveSegments: 4 }); dg.rotateX(Math.PI / 2); const dp = dg.attributes.position; for (let i = 0; i < dp.count; i++) { const z = Math.abs(dp.getZ(i)); dp.setY(i, dp.getY(i) + Math.max(0, z - .46) ** 2 * 1.5 + .012 * (dp.getX(i) / .2) ** 2); } dg.computeVertexNormals();
    this.deckU = { uQC: { value: new T.Color() } };
    add(dg, phys({ color: 0xffffff, roughness: .55, clearcoat: .5 }, { key: 'bd', uniforms: this.deckU, vpars: 'varying vec3 vP;', vert: 'vP=position;', fpars: 'varying vec3 vP;uniform vec3 uQC;', color: `float top=step(.5,vON.y);vec3 c=vec3(.86,.11,.03);float g=h21(floor(vP.xz*230.));vec3 grip=vec3(.022,.024,.03)*(.7+.6*g);vec2 q=vP.xz;float bolt=step(abs(q.x-(.045*sign(sin(q.y*13.))*(1.-abs(fract(q.y*2.07)*2.-1.)))),.028)*step(abs(q.y),.40);diffuseColor.rgb=mix(c,grip,top);xE+=uQC*bolt*top*1.6;xR=mix(1.,1.7,top);`, end: rim }), V(0, .165, 0), this.bd);
    const TM = phys({ color: col('#aeb8c4'), roughness: .3, metalness: 1 }, { key: 'eye' }); this.wm = new T.MeshBasicMaterial();
    for (const z of [-.43, .43]) { add(new T.BoxGeometry(.24, .035, .07), TM, V(0, .105, z), this.bd); for (const x of [-.155, .155]) { const w = add(new T.CylinderGeometry(.062, .062, .062, 20), this.wm, V(x, .068, z), this.bd); w.rotation.z = Math.PI / 2; w.castShadow = false; } }
    // 滑板下的光
    this.gl = { uC: { value: new T.Color() } }; const gm = raw('varying vec2 vU;varying vec3 vWP;void main(){vU=uv*2.-1.;vec4 w=modelMatrix*vec4(position,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', 'varying vec2 vU;varying vec3 vWP;uniform vec3 uC;void main(){float r=length(vU*vec2(1.,1.));float a=pow(SAT(1.-r),2.2);gl_FragColor=vec4(uC*a*(1.+.35*uPulse),0.);}', this.gl, { ...ADDP, side: T.DoubleSide });
    this.glow = new T.Mesh(new T.PlaneGeometry(1.9, 3.1).rotateX(-Math.PI / 2), gm); this.glow.position.y = .03; this.bd.add(this.glow);
    // 头顶的 ＋ / －
    this.sg = { uC: { value: new T.Color() }, uQ: { value: 1 }, uA: { value: 1 } };
    this.sign = new T.Mesh(new T.PlaneGeometry(1, 1), raw('varying vec2 vU;void main(){vU=uv*2.-1.;vec4 p=viewMatrix*vec4(modelMatrix[3].xyz,1.);p.xy+=position.xy*.62;gl_Position=projectionMatrix*p;}', 'varying vec2 vU;uniform vec3 uC;uniform float uQ,uA;void main(){float r=length(vU);float b=max(step(abs(vU.y),.13)*step(abs(vU.x),.46),uQ*step(abs(vU.x),.13)*step(abs(vU.y),.46));float ring=smoothstep(.09,.02,abs(r-.82));float a=max(b,ring);vec3 c=mix(uC*3.4,vec3(4.),b*.55);gl_FragColor=vec4(c*a*uA+uC*.5*exp(-r*r*2.5)*uA*step(r,1.),SAT(a*uA*.9));}', this.sg, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, transparent: true, depthWrite: false })); this.sign.renderOrder = 20; this.root.add(this.sign); this.sign.position.set(0, 1.78, 0);
    // 围巾飘带（在赛道坐标系里做 Verlet）
    this.N = 16; this.pt = []; for (let i = 0; i < this.N; i++) this.pt.push({ p: V(0, .7, i * .13), o: V(0, .7, i * .13) });
    const rg = new T.BufferGeometry(), nv = this.N * 3; rg.setAttribute('position', new T.BufferAttribute(new Float32Array(nv * 3), 3)); rg.setAttribute('normal', new T.BufferAttribute(new Float32Array(nv * 3), 3)); const uv = new Float32Array(nv * 2), id = []; for (let i = 0; i < this.N; i++) for (let j = 0; j < 3; j++) { uv.set([j / 2, i / (this.N - 1)], (i * 3 + j) * 2); if (i < this.N - 1 && j < 2) { const a = i * 3 + j; id.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } } rg.setAttribute('uv', new T.BufferAttribute(uv, 2)); rg.setIndex(id);
    this.rib = new T.Mesh(rg, phys({ color: col('#12938b'), roughness: .8, side: T.DoubleSide, sheen: 1, sheenColor: col('#7fe8dc') }, { key: 'rib', vpars: 'varying vec2 vQ;', vert: 'vQ=uv;', fpars: 'varying vec2 vQ;', color: 'float k=step(.80,vQ.y)*step(vQ.y,.86)+step(.91,vQ.y)*step(vQ.y,.94);diffuseColor.rgb=mix(diffuseColor.rgb*(.85+.15*sin(vQ.x*40.)),vec3(.92,.88,.74),k);', end: 'outgoingLight+=diffuseColor.rgb*uSunC*.05*SAT(dot(-N_,uSun));' })); this.rib.frustumCulled = false; this.rib.castShadow = true; this.base.add(this.rib);
    // 电荷尾迹
    this.TN = 44; const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.BufferAttribute(new Float32Array(this.TN * 2 * 2 * 3), 3)); const tu = new Float32Array(this.TN * 4 * 3), ti = []; for (let k = 0; k < 2; k++) for (let i = 0; i < this.TN; i++) for (let j = 0; j < 2; j++) { const a = k * this.TN * 2 + i * 2 + j; tu.set([j * 2 - 1, i / (this.TN - 1), 0], a * 3); if (i < this.TN - 1 && j === 0) ti.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } tg.setAttribute('aT', new T.BufferAttribute(tu, 3)); tg.setAttribute('aC', new T.BufferAttribute(new Float32Array(this.TN * 4 * 3), 3)); tg.setIndex(ti);
    this.trail = new T.Mesh(tg, raw('attribute vec3 aT,aC;varying vec3 vT,vC;void main(){vT=aT;vC=aC;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', 'varying vec3 vT,vC;void main(){float e=SAT(1.-abs(vT.x));float f=pow(SAT(1.-vT.y),1.6);gl_FragColor=vec4((vC*pow(e+1e-4,1.5)*.9+vec3(.5)*pow(e+1e-4,8.)*.3)*f*smoothstep(0.,.05,vT.y),0.);}', {}, { ...ADDP, side: T.DoubleSide })); this.trail.frustumCulled = false; scene.add(this.trail); this.his = [];
    // 换电荷时炸开的电弧球
    this.sh = { uC: { value: new T.Color() }, uK: { value: 1 } }; this.shell = new T.Mesh(new T.IcosahedronGeometry(1, 5), raw('varying vec3 vN,vV,vP;void main(){vP=position;vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vV=normalize(uCam-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}', 'varying vec3 vN,vV,vP;uniform vec3 uC;uniform float uK;void main(){float f=pow(1.-abs(dot(vN,vV)),2.);float a=texture(tFbm,vP.xy*.6+uK*.8+vP.z*.3).b;float arc=smoothstep(.70,.80,a)*smoothstep(.95,.80,a);gl_FragColor=vec4(uC*(f*1.3+arc*5.)*pow(1.-uK,1.5),0.);}', this.sh, { ...ADDP, side: T.DoubleSide })); this.shell.position.y = .6; this.root.add(this.shell);
    this.a = { lean: 0, cr: 0, crv: 0, air: 0, spin: 0, spinT: 0, yaw: -.95, up: 0, pitch: 0, fly: 0, hurt: 0 }; this.t = 0; this.lastSide = 0; this.px = 0; this.ph = 0; this.flipK = 1; this.mir = null; this.mirror();
    this._f = frame(0); this.m4 = new T.Matrix4(); this.pos = V(0, 0, 0); this.head = V(0, 0, 0);
  }
  mirror() { // 倒影：把主角复制一份，沿赛道面翻过去，只画在赛道的反光里
    this.mbase = new T.Group(); this.base.parent.add(this.mbase); this.pairs = []; const mats = new Map();
    const mk = m => { if (!mats.has(m)) mats.set(m, new T.MeshBasicMaterial({ color: (m.color || col('#fff')).clone().multiplyScalar(m.isMeshBasicMaterial ? .5 : .16), blending: T.AdditiveBlending, depthWrite: false, depthFunc: T.GreaterDepth, side: T.BackSide, fog: false })); return mats.get(m); };
    this.base.traverse(o => { if (o.isMesh && !o.material.isShaderMaterial && o !== this.rib) { const q = new T.Mesh(o.geometry, mk(o.material)); q.matrixAutoUpdate = false; q.renderOrder = -9; q.frustumCulled = false; this.mbase.add(q); this.pairs.push([o, q]); } });
    this.mmats = mats;
  }
  setLimb(o, a, b, r) { const d = b.clone().sub(a), l = d.length(); o.position.copy(a).addScaledVector(d, .5); o.scale.set(1, l / (1 + 2 * r) * 1.0, 1); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); }
  onFlip() { this.flipK = 0; }
  // g：玩法状态；b：当前拍；dt：秒
  update(g, b, dt, mode, o = {}) {
    const A = this.a, k = (r) => 1 - Math.exp(-dt * r); this.t += dt; const s = sAt(b), f = frame(s, this._f), t = this.t;
    this.m4.set(f.r[0], f.u[0], -f.f[0], f.p[0], f.r[1], f.u[1], -f.f[1], f.p[1], f.r[2], f.u[2], -f.f[2], f.p[2], 0, 0, 0, 1); this.base.matrixAutoUpdate = false; this.base.matrix.copy(this.m4); this.base.matrixWorldNeedsUpdate = true;
    const q = g.q, C = qcol(q), top = g.side === 1 && mode === 'cap', fly = mode === 'fly' || mode === 'final';
    // 姿态弹簧
    A.lean += (clamp(-g.vx * (fly ? .030 : .021), -.62, .62) - A.lean) * k(10); A.fly += ((fly ? 1 : 0) - A.fly) * k(4); const ga = g.ground ? 0 : 1; A.air += (ga - A.air) * k(g.ground ? 16 : 9);
    A.crv += (-A.cr * 210 - A.crv * 17) * dt; A.cr += A.crv * dt; A.cr = clamp(A.cr, -.4, .8); if (o.land) { A.crv += Math.min(7, o.land * .24); } A.hurt = Math.max(0, A.hurt - dt * 1.6);
    // 在走廊里从地板翻到天花板：身体翻转
    const want = mode === 'cap' && ((g.q > 0) === (o.floor > 0)) ? 1 : 0; A.spin += (want - A.spin) * k(11); const roll = A.spin * Math.PI;
    if (o.launch) A.tumble = 1; if (A.tumble > 0) { A.tumble -= dt / 1.25; if (A.tumble <= 0) A.tumble = 0; } const tu = A.tumble > 0 ? -Math.PI * 2 * sm(0, 1, 1 - A.tumble) : 0;
    const hov = (fly ? .5 + Math.sin(t * 1.7) * .22 : .07 + Math.sin(t * 5.1) * .018);
    this.root.position.set(g.x, g.h + hov * (1 - 2 * A.spin) + A.spin * 1.7, 0); this.root.rotation.set(0, 0, 0);
    this.tilt.rotation.set((g.vh || 0) * .012 * (1 - A.spin) + tu + A.fly * (.10 + .1 * Math.sin(t * 1.3)), clamp(-g.vx * .012, -.3, .3), A.lean + roll + Math.sin(t * 30) * A.hurt * .12, 'YXZ');
    this.tilt.position.y = tu ? .5 * Math.sin((1 - A.tumble) * Math.PI) : 0;
    const yaw = lerp(A.yaw, -.35, A.fly) + (o.yaw || 0); this.bodyG.rotation.y = yaw; const cr = clamp(A.cr + .10 + Math.abs(A.lean) * .16 + U.uPulse.value * .035 * (1 - A.fly) - A.air * .06, -.05, .5), by = .16 - cr * .36; this.bodyG.position.set(A.lean * -.10, by, 0); this.bodyG.scale.set(1 + cr * .16, 1 - cr * .24, 1 + cr * .16); this.bodyG.rotation.z = -A.lean * .25; this.bodyG.rotation.x = -.05 - A.air * .08;
    // 手脚
    const cy = Math.cos(yaw), sy = Math.sin(yaw), loc = (x, y, z) => V(x * cy + z * sy, y, -x * sy + z * cy);
    const ft = [V(.02, .235 + A.air * 0, -.36), V(-.02, .235, .36)]; for (let i = 0; i < 2; i++) { this.foot[i].position.copy(ft[i]); this.foot[i].rotation.y = -1.25 + i * .15; const hip = loc((i ? 1 : -1) * -.13, by + .30, (i ? .05 : -.05)); this.setLimb(this.leg[i], hip, ft[i].clone().add(V(0, .05, 0)), .062); }
    const sw = Math.sin(t * 2.3) * .05, up = Math.max(A.air * .28, (o.cheer || 0) * .30) + A.fly * .06; for (let i = 0; i < 2; i++) { const sd = i ? 1 : -1, sh = loc(sd * .30, by + .53 * this.bodyG.scale.y, .0), hd = loc(sd * (.60 + A.fly * .08 - (o.cheer || 0) * .10), by + .50 + sw * sd + up - A.lean * sd * -.55 + (o.cheer || 0) * .16, -.10 + A.fly * .22 + (i ? .04 : 0)); this.hand[i].position.copy(hd); this.setLimb(this.arm[i], sh, hd, .058); }
    // 天线弹簧
    const ax = clamp((g.x - this.px) / Math.max(dt, .004) * -.03, -.9, .9), ay = clamp((g.h - this.ph) / Math.max(dt, .004) * .02, -.7, .7); this.px = g.x; this.ph = g.h; const tg = V(.35 + ay + .10 * Math.sin(t * 9), 0, ax + .06 * Math.sin(t * 7)); for (const c of 'xz') { this.antV[c] += ((tg[c] - this.antA[c]) * 160 - this.antV[c] * 9) * dt; this.antA[c] += this.antV[c] * dt; } this.ant.rotation.set(this.antA.x * cy + this.antA.z * sy, 0, this.antA.z * cy - this.antA.x * sy);
    // 眨眼、嘴
    const bl = (t % 3.7) < .12 ? .12 : 1; for (const e of this.eyes) e.scale.y = 1.32 * bl; this.mouth.scale.set(1, .55 + .75 * Math.max(A.air, A.fly * .6, o.cheer ? 1 : 0), .4);
    // 颜色
    this.flipK = Math.min(1, this.flipK + dt / .42); const fk = 1 - this.flipK, bright = 1 + fk * 3 + U.uPulse.value * .35; this.orbM.color.copy(C).multiplyScalar(5.5 * bright); this.wm.color.copy(C).multiplyScalar(3.2 * bright); this.deckU.uQC.value.copy(C); this.gl.uC.value.copy(C).multiplyScalar((1.5 + fk * 2) * (1 - A.spin * 0)); this.sg.uC.value.copy(C); this.sg.uQ.value = q > 0 ? 1 : 0; this.sg.uA.value = (o.sign ?? 1) * (.55 + fk * 1.2); this.sh.uC.value.copy(C); this.sh.uK.value = this.flipK; this.shell.visible = this.flipK < 1; this.shell.scale.setScalar(.5 + this.flipK * 1.5);
    this.sign.position.y = A.spin > .5 ? -1.05 : 1.72 + by * .3;
    const blink = g.inv > 0 && g.hits && !fly && Math.sin(t * 38) > .2; this.root.visible = !(blink && !o.solid);
    this.root.updateMatrix(); this.base.updateMatrixWorld(true);
    this.pos.setFromMatrixPosition(this.root.matrixWorld); this.head.set(0, .62, 0).applyMatrix4(this.tilt.matrixWorld); U.uHero.value.copy(this.head); U.uHeroC.value.copy(C).multiplyScalar(.42 * bright + .05);
    this.scarf(g, dt, fly, o.wind ?? 1); this.trailUp(g, b, C);
    // 倒影
    const show = g.h < 6 && (mode === 'road' || mode === 'cap') && o.deck !== false; this.mbase.visible = show && this.root.visible; if (show) { const m = new T.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1), inv = this.m4.clone().invert(), W = this.m4.clone().multiply(m).multiply(inv), fd = clamp(1 - g.h * .22); for (const [o2, q2] of this.pairs) { q2.matrix.multiplyMatrices(W, o2.matrixWorld); q2.matrixWorldNeedsUpdate = true; } for (const [m0, mm] of this.mmats) mm.color.copy(m0.color || C).multiplyScalar((m0.isMeshBasicMaterial ? .30 : .05 + .008 * U.uSunC.value.r) * fd); }
  }
  scarf(g, dt, fly, wind) {
    const a = V(-.06, .44, .30).applyMatrix4(this.bodyG.matrix).applyMatrix4(this.tilt.matrix).applyMatrix4(this.root.matrix), P = this.pt, L = .135, n = 2, h = Math.min(dt, .034) / n, t = this.t; if (P[0].p.distanceTo(a) > 6) for (let i = 0; i < this.N; i++) { P[i].p.copy(a).add(V(0, 0, i * L)); P[i].o.copy(P[i].p); }
    for (let q = 0; q < n; q++) { for (let i = 1; i < this.N; i++) { const p = P[i], v = p.p.clone().sub(p.o).multiplyScalar(.965), e = i / this.N, W = (30 + 26 * wind); p.o.copy(p.p); p.p.add(v); const w = Math.sin(t * 11 - i * .85) * 13 + Math.sin(t * 17.3 - i * 1.4) * 7, u = Math.sin(t * 9.1 - i * .72 + 1.3) * 16 + Math.sin(t * 21 - i * 1.1) * 6; p.p.x += (w * e * wind) * h * h * 3.2; p.p.y += (u * e * wind - 5) * h * h * 3.2; p.p.z += W * h * h * 3.4; }
      P[0].p.copy(a); for (let it = 0; it < 6; it++) for (let i = 1; i < this.N; i++) { const d = P[i].p.clone().sub(P[i - 1].p), l = d.length() || 1e-3, c = (l - L) / l; if (i === 1) P[i].p.addScaledVector(d, -c); else { P[i].p.addScaledVector(d, -c * .5); P[i - 1].p.addScaledVector(d, c * .5); } } }
    const pa = this.rib.geometry.attributes.position, na = this.rib.geometry.attributes.normal, up = V(0, 1, 0), sd = V(1, 0, 0), d = V(0, 0, 1); for (let i = 0; i < this.N; i++) { const p = P[i].p; d.copy(P[Math.min(i + 1, this.N - 1)].p).sub(P[Math.max(i - 1, 0)].p).normalize(); const tw = Math.sin(t * 5 - i * .5) * .55; sd.set(Math.cos(tw), Math.sin(tw), 0); sd.addScaledVector(d, -sd.dot(d)).normalize(); up.crossVectors(d, sd).normalize(); const w = .115 * S * (i < 2 ? .75 : 1) * .72; for (let j = 0; j < 3; j++) { const c = j - 1; pa.setXYZ(i * 3 + j, p.x + sd.x * c * w + up.x * (c ? 0 : .02), p.y + sd.y * c * w + up.y * (c ? 0 : .02), p.z + sd.z * c * w); na.setXYZ(i * 3 + j, up.x + sd.x * c * .4, up.y + sd.y * c * .4, up.z + sd.z * c * .4); } } pa.needsUpdate = na.needsUpdate = true;
  }
  trailUp(g, b, C) {
    const H = this.his; const sp = this.a.spin; if (!H.length || b > H[0].b + .02 || b < H[0].b) { if (H.length && (b < H[0].b || b > H[0].b + 2 || (b >= 312 && H[0].b < 312))) H.length = 0; H.unshift({ b, x: g.x, h: this.root.position.y + .09 * S * (1 - 2 * sp), c: C.clone() }); if (H.length > this.TN) H.pop(); }
    const p = this.trail.geometry.attributes.position, c = this.trail.geometry.attributes.aC, o = [0, 0, 0]; for (let k = 0; k < 2; k++) for (let i = 0; i < this.TN; i++) { const e = H[Math.min(i, H.length - 1)], s = i === 0 ? sAt(b) : sAt(e.b), w = .075 + i * .0022; for (let j = 0; j < 2; j++) { const a = k * this.TN * 2 + i * 2 + j; world(s - .62, e.x + (k ? .23 : -.23) + (j * 2 - 1) * w, e.h, o); p.setXYZ(a, o[0], o[1], o[2]); c.setXYZ(a, e.c.r, e.c.g, e.c.b); } } p.needsUpdate = c.needsUpdate = true;
  }
}
