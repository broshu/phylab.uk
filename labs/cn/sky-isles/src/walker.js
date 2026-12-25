// 小人：前几关的黄色小圆团。走、跳、搬、游泳的动作，天线是弹簧，围巾是布料模拟
import * as T from 'three';
import { U, phys, col, lerp, clamp, sm } from './gfx.js';
const TAU6 = Math.PI / 3, V = (x, y, z) => new T.Vector3(x, y, z), cap = (r, l) => new T.CapsuleGeometry(r, l, 6, 14);
export class Walker {
  constructor(scene) {
    this.root = new T.Group(); scene.add(this.root); this.tilt = new T.Group(); this.root.add(this.tilt); this.bodyG = new T.Group(); this.tilt.add(this.bodyG);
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
    this.orbM = new T.MeshBasicMaterial({ color: col('#ffd35a', 3) }); this.orb = add(new T.SphereGeometry(.062, 20, 16), this.orbM, V(0, .275, .135), this.ant); this.orb.castShadow = false;
    // 四肢
    const limb = (m, r) => { const o = new T.Mesh(cap(r, 1), m); o.castShadow = true; this.tilt.add(o); return o; };
    this.arm = [limb(Y2, .058), limb(Y2, .058)]; this.leg = [limb(Y2, .062), limb(Y2, .062)];
    this.hand = [0, 1].map(() => { const h = add(new T.SphereGeometry(.082, 16, 12), Y, null, this.tilt); return h; });
    this.foot = [0, 1].map(() => { const g = new T.Group(); this.tilt.add(g); const a = add(new T.SphereGeometry(.1, 18, 12), NV, V(0, .03, -.03), g); a.scale.set(.85, .62, 1.32); const b = add(new T.BoxGeometry(.15, .03, .25), WH, V(0, -.028, -.03), g); b.material = M('#f3efe4', .6, {}, { key: 'hy2' }); return g; });
    this.N = 14; this.L = .085; this.pt = []; for (let i = 0; i < this.N; i++) this.pt.push({ p: V(0, 0, 0), o: V(0, 0, 0) }); this.fresh = true;
    const rg = new T.BufferGeometry(), nv = this.N * 3; rg.setAttribute('position', new T.BufferAttribute(new Float32Array(nv * 3), 3)); rg.setAttribute('normal', new T.BufferAttribute(new Float32Array(nv * 3), 3)); const uv = new Float32Array(nv * 2), id = []; for (let i = 0; i < this.N; i++) for (let j = 0; j < 3; j++) { uv.set([j / 2, i / (this.N - 1)], (i * 3 + j) * 2); if (i < this.N - 1 && j < 2) { const a = i * 3 + j; id.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } } rg.setAttribute('uv', new T.BufferAttribute(uv, 2)); rg.setAttribute('aPv', new T.BufferAttribute(new Float32Array(nv * 3), 3)); rg.setIndex(id);
    this.rib = new T.Mesh(rg, phys({ color: col('#12938b'), roughness: .8, side: T.DoubleSide, sheen: 1, sheenColor: col('#7fe8dc') }, { key: 'rib', vpars: 'attribute vec3 aPv;varying vec2 vQ;', vert: 'vQ=uv;', prev: 'pv_=aPv;', fpars: 'varying vec2 vQ;', color: 'float k=step(.80,vQ.y)*step(vQ.y,.86)+step(.91,vQ.y)*step(vQ.y,.94);diffuseColor.rgb=mix(diffuseColor.rgb*(.85+.15*sin(vQ.x*40.)),vec3(.92,.88,.74),k);', end: 'outgoingLight+=diffuseColor.rgb*uSunC*.05*SAT(dot(-N_,uSun));' })); this.rib.frustumCulled = false; this.rib.castShadow = true; scene.add(this.rib);
    this.a = { sp: 0, cr: 0, crv: 0, air: 0, hold: 0, swim: 0, cheer: 0, lean: 0, y: 0, vy: 0, q: 0 }; this.neg = [0, 1, 2, 3, 4, 5].map(i => { const m = new T.Mesh(new T.BoxGeometry(.13, .034, .034), new T.MeshBasicMaterial({ color: col('#57b4ff', 2.6) })); m.visible = false; this.root.add(m); return m; }); this.t = 0; this.pv = V(0, 0, 0); this.head = V(0, 0, 0); this.top = V(0, 0, 0);
  }
  setLimb(o, a, b, r) { const d = b.clone().sub(a), l = Math.max(.02, d.length()); o.position.copy(a).addScaledVector(d, .5); o.scale.set(1, l / (1 + 2 * r), 1); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); }
  update(w, dt, o = {}) {
    const p = w.p, A = this.a, k = r => 1 - Math.exp(-dt * r), t = this.t += dt, bv = p.ground && p.ground.belt !== undefined ? 1 : 0, sp = Math.hypot(p.vx, p.vz), wet = p.sub > .3 && !p.ground;
    A.sp += ((p.ground || wet ? Math.min(1, (o.moving ? 1 : 0) * sp / 4 + (bv && !o.moving ? 0 : 0)) : 0) - A.sp) * k(12); A.air += ((p.ground || wet ? 0 : 1) - A.air) * k(p.ground ? 18 : 10); A.hold += ((p.hold ? 1 : 0) - A.hold) * k(14); A.swim += ((wet ? 1 : 0) - A.swim) * k(8); A.cheer += ((o.cheer ? 1 : 0) - A.cheer) * k(3);
    if (o.land) A.crv += Math.min(8, o.land * .55); A.crv += (-A.cr * 230 - A.crv * 17) * dt; A.cr = clamp(A.cr + A.crv * dt, -.4, .7);
    // 画面里的高度跟着规则走，但过滤掉一格一格的跳动
    const jump = Math.abs(p.y - A.y) > 1.5; A.y = jump ? p.y : A.y + (p.y - A.y) * k(p.ground && !p.ground.mov ? 26 : 60); this.root.position.set(p.x, A.y + (wet ? Math.sin(t * 2.2) * .03 : 0), p.z); this.root.rotation.y = p.dir;
    const ph = p.walk * 4.5, am = A.sp * (1 - A.swim * .4), bob = Math.abs(Math.sin(ph)) * .05 * am, lean = am * .12 + A.swim * .35 - A.hold * .06; A.lean += (lean - A.lean) * k(10); this.tilt.rotation.set(-A.lean + clamp(p.vy, -8, 8) * .012 * A.air, 0, Math.sin(ph) * .045 * am);
    const cr = clamp(A.cr + .02 + Math.sin(t * 2.1) * .012 * (1 - am) - A.air * .07, -.2, .5), by = -.055 - cr * .30 + bob; this.bodyG.position.set(0, by, 0); this.bodyG.scale.set(1 + cr * .18, 1 - cr * .26, 1 + cr * .18); this.bodyG.rotation.y = Math.sin(ph) * .10 * am;
    // 腿：两只脚轮流迈
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, q = ph + i * Math.PI, sw = A.swim, fz = lerp(-Math.sin(q) * .24 * am, .22 + Math.sin(t * 9 + i * Math.PI) * .16, sw), fy = lerp(Math.max(0, Math.cos(q)) * .15 * am + .045 + A.air * (.10 + .05 * i), .06 + Math.cos(t * 9 + i * Math.PI) * .07, sw), f = V(s * .125, fy, fz + A.air * (i ? .10 : -.08)); this.foot[i].position.copy(f); this.foot[i].rotation.set(clamp(-Math.sin(q - .6) * .5 * am + A.air * .35 + sw * .8, -.7, 1.1), -s * .12, 0); this.setLimb(this.leg[i], V(s * .12, .27 + by, .01), f.clone().add(V(0, .05, 0)), .062); }
    // 手：走路摆动；搬东西举过头顶
    const bs = this.bodyG.scale.y; for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, q = ph + i * Math.PI, sh = V(s * .30, by + .55 * bs, 0), a = V(s * (.43 + A.air * .10), by + .36 + A.air * .30 + Math.sin(t * 2.1 + i) * .01, Math.sin(q) * .24 * am - .04), c = V(s * .36, 1.13 + by * .5, -.02), sm_ = V(s * (.42 + .1 * Math.sin(t * 4.5)), by + .52, -.22 - .14 * Math.cos(t * 4.5)), ch = V(s * .42, by + 1.0 + Math.sin(t * 9 + i * 2) * .06, -.05); const h = a.lerp(sm_, A.swim * (1 - A.hold)).lerp(c, A.hold).lerp(ch, A.cheer * (1 - A.hold)); this.hand[i].position.copy(h); this.setLimb(this.arm[i], sh, h, .058); }
    // 带电：天线立起来变蓝，身边飘着负号，围巾也飘起来
    A.q += ((p.q || 0) - A.q) * k(9); this.orbM.color.copy(col('#ffd35a', 3)).lerp(col('#57b4ff', 5 + 1.5 * Math.sin(t * 23)), Math.min(1, A.q * 1.3)); this.orb.scale.setScalar(1 + .45 * A.q); this.neg.forEach((m, i) => { const s = clamp(A.q * 6 - i); m.visible = s > .02; const a = t * (1.1 + .13 * i) + i * TAU6, r = .56 + .05 * Math.sin(t * 3 + i * 2); m.position.set(Math.cos(a) * r, .38 + .62 * ((i * .37 + .1) % 1) + Math.sin(t * 2.3 + i) * .05, Math.sin(a) * r); m.rotation.y = -a + Math.PI / 2 - p.dir * 0; m.scale.setScalar(s); });
    // 天线、眨眼、嘴
    const vx = V(p.vx, p.vy, p.vz), ac = vx.clone().sub(this.pv).divideScalar(Math.max(dt, .004)); this.pv.copy(vx); const c = Math.cos(p.dir), s = Math.sin(p.dir), fx = -(ac.x * s + ac.z * c), rx = ac.x * c - ac.z * s, tg = V(clamp(fx * .012 + sp * .03 + clamp(p.vy * .03, -.3, .3), -.8, .8), 0, clamp(rx * .012, -.8, .8)); for (const e of 'xz') { this.antV[e] += ((tg[e] - this.antA[e]) * 160 - this.antV[e] * 9) * dt; this.antA[e] += this.antV[e] * dt; } this.ant.rotation.set(this.antA.x * (1 - A.q * .7), 0, this.antA.z * (1 - A.q * .7) + Math.sin(t * 41) * .05 * A.q);
    const bl = (t % 3.9) < .12 ? .12 : 1; for (const e of this.eyes) e.scale.y = 1.32 * bl; this.mouth.scale.set(1, .55 + .8 * Math.max(A.air * .8, A.cheer), .4);
    this.root.updateMatrixWorld(true); this.head.set(0, .72, 0).applyMatrix4(this.tilt.matrixWorld); this.top.set(0, 1.17 + by * .5, 0).applyMatrix4(this.tilt.matrixWorld); U.uHero.value.copy(this.head); this.scarf(dt, p, sp);
  }
  scarf(dt, p, sp) {
    const a = V(.10, .40, .36).applyMatrix4(this.bodyG.matrixWorld), P = this.pt, L = this.L, n = 2, h = Math.min(dt, .034) / n, t = this.t; if (this.fresh || P[0].p.distanceTo(a) > 3) { for (let i = 0; i < this.N; i++) { P[i].p.copy(a).add(V(Math.sin(p.dir) * i * L * .5, -i * L * .6, Math.cos(p.dir) * i * L * .5)); P[i].o.copy(P[i].p); } this.fresh = false; }
    const bx = Math.sin(p.dir), bz = Math.cos(p.dir); for (let q = 0; q < n; q++) { for (let i = 1; i < this.N; i++) { const e = P[i], v = e.p.clone().sub(e.o).multiplyScalar(.95), f = i / this.N; e.o.copy(e.p); e.p.add(v); const wv = Math.sin(t * 5 - i * .8) * 2.2 + Math.sin(t * 8.3 - i * 1.3) * 1.2; e.p.x += (1.6 + wv * f + bx * 2) * h * h * 3; e.p.z += (1.2 + Math.cos(t * 4.3 - i * .7) * 1.6 * f + bz * 2) * h * h * 3; e.p.y += (-7 + 9.5 * this.a.q + (1.4 + Math.sin(t * 6.1 - i * .9)) * f * (2 + sp)) * h * h; if (e.p.y < p.y + .06) e.p.y = p.y + .06; const dx = e.p.x - p.x, dz = e.p.z - p.z, d = Math.hypot(dx, dz); if (d < .36 && e.p.y < p.y + 1.05) { e.p.x = p.x + dx / d * .36; e.p.z = p.z + dz / d * .36; } }
      P[0].p.copy(a); for (let it = 0; it < 6; it++) for (let i = 1; i < this.N; i++) { const d = P[i].p.clone().sub(P[i - 1].p), l = d.length() || 1e-3, c = (l - L) / l; if (i === 1) P[i].p.addScaledVector(d, -c); else { P[i].p.addScaledVector(d, -c * .5); P[i - 1].p.addScaledVector(d, c * .5); } } }
    const pa = this.rib.geometry.attributes.position, na = this.rib.geometry.attributes.normal, pv = this.rib.geometry.attributes.aPv; pv.array.set(pa.array); pv.needsUpdate = true; const d = V(0, 0, 1), sd = V(1, 0, 0), up = V(0, 1, 0); for (let i = 0; i < this.N; i++) { const e = P[i].p; d.copy(P[Math.min(i + 1, this.N - 1)].p).sub(P[Math.max(i - 1, 0)].p).normalize(); const tw = Math.sin(t * 3 - i * .5) * .5; sd.set(Math.cos(p.dir), Math.sin(tw) * .6, -Math.sin(p.dir)).addScaledVector(d, -sd.dot(d)).normalize(); up.crossVectors(d, sd).normalize(); const wd = .085 * (i < 2 ? .75 : 1); for (let j = 0; j < 3; j++) { const c = j - 1; pa.setXYZ(i * 3 + j, e.x + sd.x * c * wd, e.y + sd.y * c * wd + (c ? 0 : .012), e.z + sd.z * c * wd); na.setXYZ(i * 3 + j, up.x + sd.x * c * .4, up.y + sd.y * c * .4, up.z + sd.z * c * .4); } } pa.needsUpdate = na.needsUpdate = true;
  }
}
