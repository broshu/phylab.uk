// 《浮岛机关》：镜头、操作、流程
import * as T from 'three';
import { U, makeNoise, clamp, lerp, sm, col } from './gfx.js';
import * as K from './level.js';
import { create, enter, step, spot, land as fall, sunk, solids, inBasket } from './world.js';
import { makeSky, setSky, exposure } from './sky.js';
import { Post } from './post.js';
import { Land } from './isle.js';
import { Walker } from './walker.js';
import { View } from './view.js';
import { Sound } from './audio.js';
import { pickAll } from './lod.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], qs = new URLSearchParams(location.search), TEST = qs.has('test'), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), D = Math.PI / 180, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (dt, r) => 1 - Math.exp(-dt * r);
const canvas = $('#c'), sorry = () => { document.body.dataset.s = 'load'; $('#load p').textContent = '这台设备打不开这个游戏'; };
let R; try { R = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); } catch (e) { sorry(); throw e; }
R.toneMapping = T.NoToneMapping; R.outputColorSpace = T.LinearSRGBColorSpace; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.autoClear = false; R.setPixelRatio(1);
const scene = new T.Scene(), cam = new T.PerspectiveCamera(52, 1.6, .12, 9000), post = new Post(R), snd = new Sound();
const SH = 27, sun = new T.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005; sun.shadow.normalBias = .045; sun.shadow.radius = 1.6; { const c = sun.shadow.camera; c.left = c.bottom = -SH; c.right = c.top = SH; c.near = 5; c.far = 260; } scene.add(sun, sun.target);
let sky, land, view, hero, w = create(0), skyT = 0, state = 'load', paused = false, touch = false;

// 不长草的地方：[岛, x0, x1, z0, z1]
const AV = [[0, -1.7, 1.7, -17, -12.6], [0, 4.4, 6.6, -5.1, -2.9], [0, 8.3, 10.9, -10.4, -8.4], [0, 10.6, 11.9, -7.8, -6.6], [0, -12.4, -11.2, -2.6, -1.4], [0, -11.8, -10.2, -.4, .8], [0, -9.9, -8.5, 2.8, 4.2], [1, -3, 4, -91.5, -84.5], [1, -4.4, -3.8, -87.7, -87.1], [1, 4.8, 5.4, -88.9, -88.3], [1, .3, 3.7, -77.4, -73.6], [1, 9.1, 12.9, -89.9, -86.1], [1, 7.8, 9.6, -91.5, -89.7], [1, 12.9, 14.7, -91.5, -89.7], [1, 7.8, 9.6, -100.2, -98.4], [1, 12.9, 14.7, -100.2, -98.4], [1, -10.4, -8.6, -91.8, -87.6], [1, 6.2, 8.6, -79, -77.8], [1, -2.7, -2.1, -93.5, -92.9], [2, 9.2, 13.4, -112.6, -108.5], [2, 9.5, 13.1, -118.4, -114.8], [2, 7, 15.6, -129.3, -119.7], [2, 14.1, 14.9, -115.8, -115], [2, 3, 4.2, -127.2, -126], [3, 55, 59.8, -185.8, -181], [3, 53, 54.2, -179.8, -178.6]];
const avoid = (i, x, z, m) => AV.some(a => a[0] === i && x > a[1] - m && x < a[2] + m && z > a[3] - m && z < a[4] + m) || (i === 0 && Math.abs(x + Math.sin(z * .5) * .5) < .55 + m && z < 9.5 && z > -13 && Math.sin(z * 2.3 + x * 5) > -.55);
export async function load(tick) {
  await makeNoise(p => tick(p * .40)); sky = makeSky(R); scene.add(sky.mesh); await tick(.46); land = new Land(scene, avoid); land.gd = Q[qn].gd; await tick(.64); view = new View(scene); await tick(.76); hero = new Walker(scene); await tick(.80);
}

// ———————————— 镜头 ————————————
const C = { yaw: 0, pitch: .4, dist: 7, zoom: 1, man: 9, zk: '', ease: 0, t: 0, dt: .016, tg: V(), cut: true, fade: 0, fc: [0, 0, 0], shake: 0, mix: 0, from: null, moving: false, lat: 0 };
function zone() { // 每个地方合适的镜头：名字、俯角、距离
  const p = w.p, P = K.PIPE; if (Math.abs(p.x - P.cx) < 1.3 && Math.abs(p.z - P.cz) < 1.3 && p.y < P.top - .3 && p.y > P.bot + 1.6) return ['pipe', 79, 4.6];
  if (w.room === 0) return p.z < -11 ? ['gate', 16, 5.8] : ['isle', 17, 6.4]; if (w.room === 1) return p.z < (C.zk === 'pool' ? -27 : -28) && !(p.x > .1 && p.y < 59.6) ? ['pool', 56, 9.2] : ['dock', 37, 7.8]; if (w.room === 2) return p.z > -44.4 ? ['well', p.y < 59.5 ? 56 : 46, 7.6] : ['tun', 34, 5.8]; if (w.room === 3) return ['cart', 17, 7]; if (w.room === 4) return p.y < 41 ? ['foot', 22, 5.6] : ['pipet', 25, 6.6];
  if (w.room === 8) return inBasket(w, p) ? ['bal', 9, 15.5] : p.z < -160 ? ['isle4', 13, 7.6] : ['top', 9, 8];
  if (w.room === 7) return p.lift > 0 || p.y > 49 && p.z > -119.5 ? ['float', 9, 8.4] : p.y > 51 ? ['top', 11, 7] : p.z < -111 ? ['isle3', 17, 7.2] : p.z < -99.4 ? ['bridge', 24, 7.4] : ['rug', 22, p.z > -93.4 ? 5 : 7.2];
  if (p.x > 8.6 && p.z < -85.8 && p.z > -90 && p.x < 13) return ['lift', 12, 7.2, 0]; if (p.y > 46) return ['top', 11, 7]; return p.z > -82 ? ['isle2', 16, 6.8] : ['belts', 32, 9.4];
}
const orbit = (t, yaw, pitch, d) => V(t.x + d * Math.sin(yaw) * Math.cos(pitch), t.y + d * Math.sin(pitch), t.z + d * Math.cos(yaw) * Math.cos(pitch));
const MENU = t => ({ p: V(-2.4 + Math.sin(t * .13) * .5, 61.75 + Math.sin(t * .17) * .12, 13.9), t: V(-2.9, 61.35, -8), fov: 48 });
const PEEK = { 8: { p: [8, 56.5, -105], t: [6.6, 65, -127], f: 62, d: 4.4 } }; let peek = null;
const FIN = [{ p: [48.4, 55.7, -171.6], t: [57, 59.6, -183], f: 58 }, { p: [71, 64, -164], t: [56.6, 62.6, -182], f: 56 }, { p: [90, 82, -212], t: [40, 60, -140], f: 52 }];
function cine() { // 剧情镜头：{ p 位置, t 看向, fov, w 占多少 }
  if (state === 'menu') return { ...MENU(C.t), w: 1 };
  if (state === 'end' || w.won) { const t = w.wonT, a = sm(1.1, 5.2, t), b = sm(6.5, 15, t), L = (k, i) => lerp(lerp(FIN[0][k][i], FIN[1][k][i], a), FIN[2][k][i], b), q = Math.sin(t * .05) * 5 * b; return { p: V(L('p', 0) + q, L('p', 1), L('p', 2)), t: V(L('t', 0), L('t', 1), L('t', 2)), fov: lerp(lerp(FIN[0].f, FIN[1].f, a), FIN[2].f, b), w: sm(.15, 1.7, t) }; }
  if (peek) { const q = PEEK[peek.r]; peek.t += C.dt; if (C.moving && peek.t > .9 && peek.t < q.d - .9) peek.t = q.d - .9; const k = sm(0, .9, peek.t) * (1 - sm(q.d - .9, q.d, peek.t)); if (peek.t > q.d) peek = null; return { p: V(...q.p), t: V(...q.t), fov: q.f, w: k, soft: 1 }; }
  return null;
}
function camera(dt) {
  const p = w.p, z = zone(), cut = C.cut; C.cut = false; if (cut) C.snap = true;
  if (z[0] !== C.zk || cut) { C.zk = z[0]; C.ease = 1.5; if (cut) { C.pitch = z[1] * D; C.dist = z[2] * C.zoom; C.yaw = p.dir; C.man = 9; } }
  C.man += dt; const pipe = C.zk === 'pipe'; if (C.ease > 0 && C.man > .25 || pipe) { C.ease -= dt; C.pitch += (z[1] * D - C.pitch) * ease(dt, pipe ? 5 : 3.2); }
  if (z[3] !== undefined && !C.moving && C.man > 1.2) C.yaw += wrap(z[3] - C.yaw) * ease(dt, 1.5);      // 升降机里站定后，镜头转到看得见表盘的一面
  C.dist += (z[2] * C.zoom - C.dist) * ease(dt, 2.6);
  // 走起来以后，镜头慢慢转到身后；自己转过镜头就先不管
  if (C.moving && C.man > .9 && !pipe) C.yaw += Math.sin(wrap(p.dir - C.yaw)) * 1.25 * sm(.9, 1.9, C.man) * dt;
  C.yaw = wrap(C.yaw); C.pitch = clamp(C.pitch, -.16, 1.42);
  C.up = (C.up || 0) + ((C.zk === 'bal' ? 2.6 : 0) - (C.up || 0)) * ease(dt, 1.6); { const c = w.crane, on = w.room === 1 && c.mode !== 'idle' && C.zk === 'pool'; C.ox = (C.ox || 0) + ((on ? clamp((c.x - p.x) * .5, -3, 3) : 0) - (C.ox || 0)) * (cut ? 1 : ease(dt, 1.8)); } const H = V(p.x + C.ox, hero.a.y + .98 - .15 * sm(.9, 1.4, C.pitch) + C.up, p.z); if (cut) C.tg.copy(H); else { C.tg.x += (H.x - C.tg.x) * ease(dt, 15); C.tg.z += (H.z - C.tg.z) * ease(dt, 15); const dy = H.y - C.tg.y; C.tg.y += dy * ease(dt, 5 + Math.min(22, Math.abs(dy) * 7)); }
  let P = orbit(C.tg, C.yaw, C.pitch, C.dist); if (pipe) { P.x = clamp(P.x, K.PIPE.cx - .95, K.PIPE.cx + .95); P.z = clamp(P.z, K.PIPE.cz - .95, K.PIPE.cz + .95); }
  for (const i of K.ISLES) { const r = Math.hypot(P.x - i.x, P.z - i.z); if (r < i.r + 2 && C.tg.y > i.y) P.y = Math.max(P.y, i.y + .42 * sm(i.r + 2, i.r - 1, r)); }      // 镜头不钻到地下
  const L = C.tg.clone(); let fov = 52; const c = cine(); if (c) { C.mix = c.w; P.lerp(c.p, c.w); L.lerp(c.t, c.w); fov = lerp(fov, c.fov, c.w); } else if (C.from) { C.from.k += dt / 2.1; const k = 1 - sm(0, 1, C.from.k), m = MENU(C.from.t); P.lerp(m.p, k); L.lerp(m.t, k); fov = lerp(fov, m.fov, k); if (C.from.k >= 1) C.from = null; }
  C.shake = Math.max(0, C.shake - dt * 2.2); const a = C.shake * C.shake * .22, t = C.t * 33; P.x += Math.sin(t * 1.1) * a; P.y += Math.sin(t * 1.37 + 1) * a; L.x += Math.sin(t * .93 + 2) * a;
  cam.fov = cam.aspect < 1.5 ? fov / lerp(1, .84, clamp((1.5 - cam.aspect) * 2)) : fov; cam.position.copy(P); cam.lookAt(L); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); U.uCam.value.copy(cam.position);
  U.uHk.value += ((p.hold ? .5 : 0) - U.uHk.value) * (cut ? 1 : ease(dt, 9)); U.uCut.value += ((pipe || c && c.w > .5 && !c.soft ? 0 : 1) - U.uCut.value) * (cut ? 1 : ease(dt, 7));
}
const SKY = [0, .08, .18, .45, .68, 1.06, 1.3, 1.46, 1.62]; const skyTo = () => w.won ? 1.62 + .38 * sm(0, 5, w.wonT) : state === 'menu' ? .08 : SKY[w.room];
const lx = V(), ly = V(), lz = V();
function light() { // 影子跟着小人走；按影子贴图的格子对齐，走动时边缘不抖
  sun.color.copy(U.uSunC.value); sun.intensity = 1.05; const c = C.tg.clone().addScaledVector(V(-Math.sin(C.yaw), 0, -Math.cos(C.yaw)), 7), d = U.uSun.value; if (state === 'menu') c.set(2, 60, -4); if (w.won && w.wonT > 3) c.set(55, 58, -176); lz.copy(d); lx.set(0, 1, 0).cross(lz).normalize(); ly.crossVectors(lz, lx); const q = SH * 2 / sun.shadow.mapSize.x, x = Math.round(c.dot(lx) / q) * q, y = Math.round(c.dot(ly) / q) * q, z = c.dot(lz);
  sun.target.position.set(0, 0, 0).addScaledVector(lx, x).addScaledVector(ly, y).addScaledVector(lz, z); sun.position.copy(sun.target.position).addScaledVector(d, 130); sun.target.updateMatrixWorld();
}
let ld = 0, mark = null, flash = 0;
export function tickWorld(dt, o = {}) { // 根据 w 更新画面里的一切
  C.t += dt; C.dt = dt; { const t = o.time ?? U.uTime.value + dt; U.uDt.value = clamp(t - U.uTime.value, 0, .05); U.uTime.value = t; } const to = skyTo(); skyT = o.cut ? to : skyT + clamp(to - skyT, -dt * .3, dt * (w.won ? .3 : .045)); setSky(skyT); w.sky = skyT; { const q = w.p.q || 0; flash = Math.max(0, flash - dt * 5); U.uHeroC.value.setRGB(1, .80, .48).multiplyScalar(.10 * sm(.7, 2, skyT) * (1 - q)); U.uHeroC.value.r += .10 * q + flash * 1.6; U.uHeroC.value.g += .22 * q + flash * 2.2; U.uHeroC.value.b += .42 * q + flash * 3; if (w.p.rub > 1.5 && state === 'play' && Math.random() < dt * 26) view.burst(V(w.p.x + (Math.random() - .5) * .4, w.p.y + .08, w.p.z + (Math.random() - .5) * .4), 2, col('#9fd4ff', 1.6), 1.6, { up: 1, life: .3, size: .05 }); else if (q > .3 && Math.random() < dt * 5 * q) view.burst(V(w.p.x + (Math.random() - .5) * .7, w.p.y + .3 + Math.random() * .8, w.p.z + (Math.random() - .5) * .7), 3, col('#9fd4ff', 1.5), .9, { life: .25, size: .045 }); } const env = sky.env(skyT); if (scene.environment !== env) scene.environment = env; scene.environmentIntensity = .55;
  mark = null; if (w.p.hold && (state === 'play')) { const S = solids(w), s = spot(w, S); if (s) mark = fall(w, S, s) || { ...s, gy: under(s, S) }; }
  hero.update(w, dt, { land: ld, moving: C.moving, cheer: w.won && w.wonT > .6 }); ld = 0; camera(dt); view.update(w, dt, hero, mark); land.update(w, cam.position); light(); if (o.cut || ++C.n % 2 === 0 || !C.n) pickAll(cam);
  track(o.cut || C.snap); const F = post.F; F.uVig.value = .5; C.fade = Math.max(0, C.fade - dt * 1.9); F.uFade.value.set(...C.fc, sm(0, 1, C.fade));
}
C.n = 0;
const under = (b, S) => { let y = -99; for (const L of [K.STATIC, S]) for (const s of L) if (s.item !== w.p.hold && b.x + b.w > s.x0 && b.x - b.w < s.x1 && b.z + b.w > s.z0 && b.z - b.w < s.z1 && s.y1 < b.y + .02 && s.y1 > y) y = s.y1; for (const i of K.ISLES) if (K.onIsle(i, b.x, b.z) && i.y < b.y + .02 && i.y > y) y = i.y; K.POOLS.forEach((p, i) => { if (p.rects.some(r => b.x > r[0] && b.x < r[1] && b.z > r[2] && b.z < r[3]) && w.L[i] > y && w.L[i] < b.y + .3) y = w.L[i]; }); return y; };
// 会动的大件这一帧各挪了多少：画面是前面几十帧叠起来的，叠的时候要跟着它们走，才不会拖影
const HP = new T.Matrix4(), HM = { m: new T.Matrix4(), c: new T.Vector4() }, BX = new Map(); let boxes = [];
function track(cut) {
  const M = hero.bodyG.matrixWorld; HM.m.copy(M).invert().premultiply(HP); if (cut) HM.m.identity(); HP.copy(M); HM.c.set(w.p.x, hero.a.y, w.p.z, .56); boxes = [];
  const q = (k, g, x, y0, y1, z) => { g.updateMatrixWorld(); const m = g.matrixWorld, p = g.position; let b = BX.get(k); if (!b) BX.set(k, b = { a: V(), b: V(), m: new T.Matrix4(), p: m.clone() }); const go = !cut && g.visible && !b.p.equals(m); if (go) { b.m.copy(m).invert().premultiply(b.p); b.a.set(p.x - x, p.y + y0, p.z - z); b.b.set(p.x + x, p.y + y1, p.z + z); boxes.push(b); } b.p.copy(m); };
  for (const [id, g] of view.it) q('i' + id, g, .46, -.46, .62, .46); const D = K.DOOR0; view.barge.forEach((g, i) => { const B = K.BARGES[i]; q('b' + i, g, (B.x1 - B.x0) / 2 + .32, -.1, 4.4, (B.z1 - B.z0) / 2 + .32); }); q('raft', view.raft, 1.25, -.1, .7, 1.2); q('door', view.door, (D.x1 - D.x0) / 2, 0, D.h, .34); q('cart', view.cart, 1.34, K.CART.y - .75, K.CART.y + .03, 1.34); q('lift', view.lf, 1.56, -.36, 2.5, 1.56); view.hd.forEach((g, i) => q('hd' + i, g, .76, -.16, .16, 1.5)); q('mill', view.mill, 3.7, -3.7, 3.7, .32); q('mgn', view.mgn, .62, -.03, 1.15, .62); q('cab', view.mgn, .16, 1.15, 12.6, .16); q('jib', view.jib, K.CRANE.len + .6, -1, 2, K.CRANE.len + .6); q('bal', view.bal, 4.7, -.1, 14.8, 4.7);
}
export const draw = (cut = false) => { post.render(scene, cam, { rays: 1, bloom: .19, exp: exposure * .88, flare: .7, cut: cut || C.snap, hero: HM, boxes }); C.snap = false; };
const still = () => { if (state === 'load' || !view) return; U.uDt.value = 0; C.snap = true; for (let i = 0; i < 12; i++) draw(); };      // 暂停时改画质、改窗口：画一张清楚的停在那里

// ———————————— 流程 ————————————
const store = { get() { try { return JSON.parse(localStorage.getItem('sky-isles')) || {}; } catch { return {}; } }, set(v) { try { localStorage.setItem('sky-isles', JSON.stringify({ ...store.get(), ...v })); } catch { } } };
const keys = {}, inp = { jump: false, act: false }, joy = { x: 0, y: 0 }, stick = { x: 0, y: 0 }; let drops = 0, tosses = 0, tipK = '';
function events() {
  const p = w.p, H = V(p.x, p.y, p.z), foot = V(p.x, p.y + .05, p.z), B = (...a) => view.burst(...a), dust = col('#ffe9cc', .10), drop = col('#cfefff', .34), P = o => V(o.x, o.y, o.z);
  for (const e of w.ev) {
    if (e.t === 'land') { ld = e.v; if (e.v > 5) B(foot, Math.min(16, e.v * 1.2 | 0), dust, 1.5, { up: 1, flat: 1.6, life: .7, size: .3 }); if (e.v > 13) C.shake = Math.max(C.shake, .5); }
    if (e.t === 'thud') { B(P(e.o).setY(e.o.y + .05), 14, dust, 1.7, { up: 1, flat: 1.6, life: .7, size: .34, w: .7 }); C.shake = Math.max(C.shake, Math.min(.5, e.v * .035)); }
    if (e.t === 'splash') { const o = e.o || p, i = K.POOLS.findIndex(q => q.rects.some(r => o.x > r[0] && o.x < r[1] && o.z > r[2] && o.z < r[3])); if (i >= 0) { const v = e.small ? 2.4 : Math.min(7, 2.5 + (e.v || 0) * .45), q = V(o.x, w.L[i] + .04, o.z); B(q, e.small ? 14 : 54, drop, v, { up: 1, flat: .55, life: .8, size: .10, heavy: 1, w: .6 }); view.ripple(o.x, o.z, e.small ? .22 : .5); } }
    if (e.t === 'boing') { C.shake = .5; B(foot, 24, col('#ffd98a', .6), 3, { up: 1, life: .6, size: .12 }); }
    if (e.t === 'pulse') { const q = V(K.COIL.x, K.COIL.y, K.COIL.z); B(q, 46, col('#7fd6ff', 1.5), 3.4, { life: .5, size: .075, w: .7 }); view.cablePulse('c1'); view.cablePulse('c2'); }
    if (e.t === 'clunk') { C.shake = .6; B(V(11, K.LIFT.hatch, -88), 30, col('#ffd08a', 1), 2.6, { life: .5, size: .07, w: 2.4 }); }
    if (e.t === 'click') { view.cablePulse('c3'); C.shake = .3; }
    if (e.t === 'bump') { C.shake = .55; }
    if (e.t === 'grab') { const c = w.crane; B(V(c.x, c.y, c.z), e.n ? 44 : 18, col('#8fdcff', 1.7), 2.6, { life: .45, size: .07, w: .9 }); view.cablePulse('c5'); view.ripple(c.x, c.z, .5); if (e.n) C.shake = Math.max(C.shake, .22); }
    if (e.t === 'zap') { B(V(p.x, p.y + .25, p.z), 30 + e.q * 40 | 0, col('#8fd0ff', 2.2), 4.5, { life: .35, size: .07, w: .5 }); B(V(p.x, p.y + .7, p.z), 16, col('#ffffff', 2), 2.5, { life: .25, size: .10, w: .4 }); C.shake = Math.max(C.shake, .25 + .35 * e.q); flash = .5 + .5 * e.q; }
    if (e.t === 'burn') { const b = w.bal; B(V(b.x, b.y + 3.4, b.z), 26, col('#ffb15a', 1.6), 2.2, { up: 1, life: .7, size: .09, w: .3 }); }
    if (e.t === 'vent') { const b = w.bal; B(V(b.x, b.y + 14.6, b.z), 44, col('#ffffff', .22), 3.4, { up: 1, flat: 1.4, life: 1.4, size: .9, w: 1 }); }
    if (e.t === 'touch') { const b = w.bal; B(V(b.x, b.y + .1, b.z), 26, dust, 2.4, { up: 1, flat: 1.8, life: .8, size: .36, w: 2.4 }); C.shake = Math.max(C.shake, .3); }
    if (e.t === 'full') B(V(p.x, p.y + .9, p.z), 34, col('#7cc4ff', 1.6), 2.2, { life: .7, size: .07, w: .5 });
    if (e.t === 'win') { view.cablePulse('c4'); B(V(K.CRYSTAL.x, K.CRYSTAL.y + 1.2, K.CRYSTAL.z), 90, col('#a8ecff', 1.7), 4, { life: 1.1, size: .1 }); unlock(); setTimeout(() => { if (w.won && state === 'play') { state = 'end'; document.body.dataset.s = 'end'; focus('#again'); } }, 11500); store.set({ won: 1 }); }
    if (e.t === 'fall') { C.cut = true; C.fade = 1; C.fc = [.93, .90, .88]; }
    if (e.t === 'room') { chapter(e.r); stay = 0; if (PEEK[e.r] && !peek) peek = { r: e.r, t: 0 }; store.set({ room: e.r, max: Math.max(store.get().max || 0, e.r) }); }
    if (e.t === 'drop') { if (e.toss) tosses++; else drops++; } if (e.t === 'nope') { const q = $('#tip'); q.classList.remove('no'); void q.offsetWidth; q.classList.add('no'); }
    snd.sfx(e.t, e, w);
  }
  w.ev.length = 0;
}
// 一段里待了很久还没过去，就让关键的东西闪一下，不说话
let stay = 0, wink = 0; const HINT = [w => [w.items[0]], w => w.under ? [{ x: K.CRANE.lever[0], y: 60.1, z: K.CRANE.lever[2] }] : [{ x: -5, y: w.fl.barge0.y + 1.3, z: -31.85 }, ...w.items.filter(o => o.room === 1 && o.z > -30)], w => w.items.filter(o => o.room === 2), w => [w.items.find(o => o.k === 'mag')], () => K.DEMO.map(([x, z]) => ({ x, y: 60, z })), () => K.LEVERS, w => [{ x: K.LIFT.lever[0], y: w.lift.y, z: K.LIFT.lever[1] }, { x: K.LIFT.plate[0], y: w.lift.y, z: K.LIFT.plate[1] }], w => [{ x: 9.8, y: 47.2, z: -94.6 }, ...w.items.filter(o => o.k === 'wood')], w => [{ x: w.bal.x + .85, y: w.bal.y + .6, z: w.bal.z - .3 }, { x: w.bal.x - .85, y: w.bal.y + .6, z: w.bal.z - .3 }]];
// 沉在水里的铁块上方，水面不停地冒小气泡：看得出底下有东西
let bub = 0; function bubbles(dt) { if (!w.under || w.room > 1 || (bub -= dt) > 0) return; const L = sunk(w), o = L[Math.floor(Math.random() * L.length)], x = o.x + (Math.random() - .5) * .5, z = o.z + (Math.random() - .5) * .5; bub = .8 / L.length + .15; view.ripple(x, z, .13); view.burst(V(x, w.L[0] + .03, z), 4, col('#dff6ff', .5), .7, { up: 1, flat: .5, life: .5, size: .06, heavy: 1, w: .2 }); }
function nudge(dt) { if (state !== 'play' || w.won) return; bubbles(dt); stay += dt; if (stay > 180 && (wink -= dt) < 0) { wink = 3.2; for (const o of HINT[w.room](w)) if (o && !o.held) view.burst(V(o.x, o.y + .9, o.z), 16, col('#ffe9a8', 1.5), 1.1, { life: .9, size: .075, w: .7 }); } }
const NUM = '一二三四五六七八九'; let chT = 0; function chapter(r) { const e = $('#chap'); e.classList.remove('go'); e.innerHTML = `<b>${NUM[r]}</b><span>${K.ROOMS[r].name}</span>`; void e.offsetWidth; e.classList.add('go'); }
const VERB = { lift: '搬', drop: '放', lever: '拉', down: '拉', light: '点亮', sign: '拉', burn: '点火', vent: '放气', fish: '捞' }, verb = n => n.t === 'drop' && mark && mark.toss ? '丢' : VERB[n.t], q3 = V();
function tip() { // 能做什么，就在东西旁边显示一个按键
  const n = state === 'play' && !w.won && !C.from ? w.near : null, e = $('#tip'), k = n && (n.t !== 'drop' || mark && (mark.toss ? tosses : drops) < 3) ? n.t : '', kt = k && k + verb(n); if (kt !== tipK) { tipK = kt; if (k) e.querySelector('span').textContent = verb(n); e.classList.toggle('on', !!k); } const a = $('#tAct'), v = n ? verb(n) : ''; if (a.dataset.v !== v) { a.dataset.v = v; a.textContent = v || '搬'; a.classList.toggle('dim', !v); }
  if (!k) return; if (k === 'drop') q3.set(mark.x, mark.gy + .25, mark.z); else if (k === 'lift') q3.set(n.o.x, n.o.y + n.o.h + .42, n.o.z); else q3.set(n.x, n.y + (k === 'light' ? 2.0 : 1.55), n.z); q3.project(cam); e.style.left = clamp((q3.x * .5 + .5) * 100, 6, 94) + '%'; e.style.top = clamp((.5 - q3.y * .5) * 100, 8, 90) + '%';
}
const focus = s => setTimeout(() => $(s)?.focus({ preventScroll: true }), 60);
// 刚按过 Esc 时浏览器要等一秒多才肯再锁鼠标，失败了就稍后再试
function lock(n = 3) { if (touch || !canvas.requestPointerLock || document.pointerLockElement === canvas) return; const again_ = () => { if (n > 0) setTimeout(() => { if (state === 'play' && !paused && !w.won && document.hasFocus()) lock(n - 1); }, 650); }; try { const r = canvas.requestPointerLock(); r?.catch?.(again_); } catch { again_(); } }
const unlock = () => { if (document.pointerLockElement) document.exitPointerLock(); };
function start(room = 0) {
  const menu = state === 'menu' && room === 0; w = create(room); stay = 0; peek = PEEK[room] ? { r: room, t: 0 } : null; C.from = null; if (menu) { C.from = { k: 0, t: C.t }; C.cut = true; } else { C.cut = true; C.fade = 1; C.fc = [0, 0, 0]; if (state !== 'play') skyT = SKY[room]; } state = 'play'; paused = false; tipK = ''; document.body.classList.remove('paused'); document.body.dataset.s = 'play'; for (const k in keys) keys[k] = false; hero.fresh = true; store.set({ room, max: Math.max(store.get().max || 0, room) }); chapter(room); snd.start(room); document.activeElement?.blur(); lock();
}
function again() { if (state !== 'play' || w.won) return; enter(w, w.room, false); C.cut = true; C.fade = 1; C.fc = [0, 0, 0]; hero.fresh = true; snd.sfx('reset'); }
function pause(v) { if (state !== 'play' || w.won || paused === v) return; paused = v; document.body.classList.toggle('paused', v); if (v) { for (const k in keys) keys[k] = false; joy.x = joy.y = 0; unlock(); snd.pause(true); focus('#resume'); } else { snd.pause(false); document.activeElement?.blur(); lock(); } }
function menu() { unlock(); state = 'menu'; paused = false; peek = null; w = create(0); C.cut = true; C.from = null; C.fade = 1; C.fc = [0, 0, 0]; skyT = .08; hero.fresh = true; document.body.classList.remove('paused'); document.body.dataset.s = 'menu'; snd.pause(false); snd.menu(); const s = store.get(), r = s.room || 0; $('#go').textContent = r ? '继续' : '开始'; $$('#rooms button').forEach((e, i) => { e.classList.toggle('on', i === r); e.classList.toggle('seen', i <= (s.max || 0) || !!s.won); }); focus('#go'); }

// —— 键盘和鼠标 ——
const KEY = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump', KeyK: 'jump', KeyE: 'act', KeyJ: 'act', Enter: 'act' };
const press = k => { if (state !== 'play' || paused || w.won) return; if (k === 'jump') inp.jump = true; else if (k === 'act') inp.act = true; };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; snd.wake(); if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') { e.preventDefault(); pause(!paused); } return; } if (e.code === 'KeyM') return mute();
  if (state !== 'play' || paused) return; const k = KEY[e.code]; if (k) { e.preventDefault(); if (!e.repeat) { keys[k] = true; press(k); } } else if (e.code === 'KeyR' && !e.repeat) again();
});
addEventListener('keyup', e => { const k = KEY[e.code]; if (k) keys[k] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); }); addEventListener('contextmenu', e => e.preventDefault());
const turn = (dx, dy, k = 1) => { if (state !== 'play' || paused || w.won) return; C.yaw -= dx * .0031 * k; C.pitch += dy * .0026 * k; C.man = 0; };
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && state === 'play' && !paused && !w.won && !touch) pause(true); });
addEventListener('mousemove', e => { if (document.pointerLockElement === canvas) turn(clamp(e.movementX, -140, 140), clamp(e.movementY, -140, 140)); });
let drag = null; canvas.addEventListener('mousedown', e => { if (state !== 'play' || paused || touch) return; if (document.pointerLockElement === canvas) { if (e.button === 0) press('act'); } else { drag = [e.clientX, e.clientY]; lock(); } }); addEventListener('mousemove', e => { if (drag && document.pointerLockElement !== canvas) { turn(e.clientX - drag[0], e.clientY - drag[1], 1.4); drag = [e.clientX, e.clientY]; } }); addEventListener('mouseup', () => drag = null);
addEventListener('wheel', e => { if (state === 'play' && !paused) C.zoom = clamp(C.zoom * Math.exp(e.deltaY * .0009), .6, 1.7); }, { passive: true });
// —— 触屏 ——  左半边是摇杆，右半边拖动转镜头
const useTouch = () => { if (touch) return; touch = true; document.body.classList.add('touch'); resize(); }; if (matchMedia('(hover:none) and (pointer:coarse)').matches) setTimeout(useTouch); addEventListener('touchstart', useTouch, { once: true, passive: true });
let rot = false; const pt = e => rot ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY], tp = { mv: null, lk: null }, sk = $('#stick');
$('#pad').addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || state !== 'play') return; e.preventDefault(); const [x, y] = pt(e), L = x < (rot ? innerHeight : innerWidth) * .45; try { $('#pad').setPointerCapture(e.pointerId); } catch { } if (L && !tp.mv) { tp.mv = { id: e.pointerId, x, y }; sk.style.left = x + 'px'; sk.style.top = y + 'px'; sk.classList.add('on'); sk.firstElementChild.style.transform = ''; } else if (!tp.lk) tp.lk = { id: e.pointerId, x, y }; });
$('#pad').addEventListener('pointermove', e => { const [x, y] = pt(e); if (tp.mv?.id === e.pointerId) { const M = 52; let dx = x - tp.mv.x, dy = y - tp.mv.y; const d = Math.hypot(dx, dy); if (d > M) { dx *= M / d; dy *= M / d; } sk.firstElementChild.style.transform = `translate(${dx}px,${dy}px)`; const k = d < 7 ? 0 : 1; joy.x = dx / M * k; joy.y = -dy / M * k; } else if (tp.lk?.id === e.pointerId) { turn(x - tp.lk.x, y - tp.lk.y, 1.9); tp.lk.x = x; tp.lk.y = y; } });
const lift = e => { if (tp.mv?.id === e.pointerId) { tp.mv = null; joy.x = joy.y = 0; sk.classList.remove('on'); } if (tp.lk?.id === e.pointerId) tp.lk = null; }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) $('#pad').addEventListener(n, lift);
for (const e of $$('#touch button')) { const k = e.dataset.k; e.addEventListener('pointerdown', v => { v.preventDefault(); e.classList.add('on'); press(k); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) e.addEventListener(n, () => e.classList.remove('on')); }
// —— 手柄 ——  左摇杆走，右摇杆看，A 跳，X 或 B 搬放拉，Y 重来这一段
let pb = []; function gamepad(dt) {
  const g = [...(navigator.getGamepads?.() || [])].find(p => p && p.connected); stick.x = stick.y = 0; if (!g) return; const B = g.buttons.map(x => x.pressed), dn = i => B[i] && !pb[i], ax = i => { const v = g.axes[i] || 0; return Math.abs(v) > .16 ? v : 0; };
  if (state === 'play' && !paused) { stick.x = ax(0) + (B[15] ? 1 : 0) - (B[14] ? 1 : 0); stick.y = -ax(1) + (B[12] ? 1 : 0) - (B[13] ? 1 : 0); const x = ax(2), y = ax(3); if (x || y) turn(x * dt * 900, y * dt * 620); if (dn(0)) press('jump'); if (dn(1) || dn(2) || dn(7)) press('act'); if (dn(3)) again(); if (dn(9)) pause(true); } else if (dn(0) || dn(9)) { if (paused) pause(false); else if (state === 'menu') $('#go').click(); else if (state === 'end') menu(); } pb = B;
}
function moveIn() { let x = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + joy.x + stick.x, y = (keys.up ? 1 : 0) - (keys.down ? 1 : 0) + joy.y + stick.y; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (w.won || C.from && C.from.k < .3) x = y = 0; C.moving = l > .12 && !w.won; const s = Math.sin(C.yaw), c = Math.cos(C.yaw); return [x * c - y * s, -x * s - y * c]; }

// —— 按钮 ——
function mute() { snd.mute(!snd.muted); for (const e of $$('.bSnd')) e.textContent = snd.muted ? '声音 关' : '声音 开'; }
// lo：清晰度尽量不低于这个比例，宁可帧数低一点；ms：显卡有余力时按每帧这么多毫秒挑清晰度；slow：为了保住 lo，每帧最多放宽到这么久；min：再慢也不低于；d：最大像素比；c：云的宽度；sh：影子贴图；gd：草的密度
const Q = { 极致: { lo: .67, ms: 14, slow: 28, min: .5, d: 2, c: 720, sh: 3072, gd: 1 }, 高: { lo: .6, ms: 13, slow: 20, min: .42, d: 1.6, c: 600, sh: 2048, gd: .7 }, 流畅: { lo: .5, ms: 11, slow: 15, min: .36, d: 1.3, c: 480, sh: 2048, gd: .4 } }; let qn = Object.keys(Q)[+qs.get('q') || 0] || '极致';
function quality(n) { qn = n; const q = Q[n]; if (land) land.gd = q.gd; post.cloudW = q.c; const S = sun.shadow; if (S.mapSize.x !== q.sh) { S.mapSize.set(q.sh, q.sh); S.map?.dispose(); S.map = null; } perf.hold = 2; perf.lat = []; perf.fi = []; for (const e of $$('.bQ')) e.textContent = '画质 ' + n; resize(); }
const full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => { });
$('#rooms').innerHTML = K.ROOMS.map((r, i) => `<button data-r="${i}"><b>${NUM[i]}</b>${r.name}</button>`).join(''); for (const e of $$('#rooms button')) e.onclick = () => { snd.wake(); snd.sfx('ui'); start(+e.dataset.r); };
$('#go').onclick = () => { snd.wake(); snd.sfx('ui'); start(store.get().room || 0); }; $('#again').onclick = () => { snd.sfx('ui'); store.set({ room: 0 }); start(0); }; $('#resume').onclick = () => pause(false); $('#redo').onclick = () => { pause(false); again(); }; for (const e of $$('.home')) e.onclick = menu; $('#bPause').onclick = e => { e.currentTarget.blur(); pause(true); };
for (const e of $$('.bSnd')) e.onclick = () => { snd.wake(); mute(); }; for (const e of $$('.bQ')) e.onclick = () => { const k = Object.keys(Q); quality(k[(k.indexOf(qn) + 1) % 3]); }; for (const e of $$('.bFull')) { if (!document.documentElement.requestFullscreen) e.hidden = true; e.onclick = full; } document.addEventListener('fullscreenchange', () => { for (const e of $$('.bFull')) e.textContent = document.fullscreenElement ? '退出全屏' : '全屏'; });

// ———————————— 画质 ————————————
function resize() {
  const W = innerWidth, H = innerHeight; rot = touch && H > W; const x = rot ? H : W, y = rot ? W : H, a = $('#app').style; a.width = x + 'px'; a.height = y + 'px'; a.setProperty('--short', W + 'px'); document.body.classList.toggle('rot', rot); document.body.classList.toggle('low', y <= 460); const d = Math.min(devicePixelRatio || 1, Q[qn].d, Math.sqrt(5.6e6 / (x * y))); R.setSize(Math.round(x * d), Math.round(y * d), false); cam.aspect = x / y; post.W = canvas.width; post.H = canvas.height; post.dirty = true; fit(); if (paused) still();
}
addEventListener('resize', resize);
// 载入时在最重的场面实测画一帧要多久，算出这台设备画得起多少像素；玩的时候再按显卡真正画完一帧的时间微调
const gl = R.getContext(), px4 = new Uint8Array(4), done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px4), FIX = +qs.get('scale') || 0;
const perf = { a: 5, c: 5, lat: [], fi: [], n: 0, hold: 0 };      // 一帧 ≈ a + c × 内部画面的百万像素（毫秒）
const mpx = () => canvas.width * canvas.height / 1e6, want = ms => Math.sqrt(Math.max(.02, (ms - perf.a) / perf.c) / mpx());
const pick = () => { const q = Q[qn], a = want(q.ms); return clamp(a >= q.lo ? a : Math.max(Math.min(q.lo, want(q.slow)), Math.min(q.min, want(q.slow * 1.5))), .34, 1); };
function fit() { const s = FIX || pick(); if (post.dirty || Math.abs(s - post.scale) > .02) { post.scale = s; post.dirty = false; post.alloc(); } }
async function warm(tick) { // 把所有东西画一遍，提前编译着色器、上传模型，正式玩的时候才不会卡
  const vis = [], cull = []; tickWorld(.016, { cut: true }); scene.traverse(o => { if (!o.visible) { vis.push(o); o.visible = true; } if (o.frustumCulled) { cull.push(o); o.frustumCulled = false; } });
  try { await Promise.race([R.compileAsync(scene, cam), new Promise(r => setTimeout(r, 25000))]); } catch (e) { console.warn(e); } await tick(.86); const s = post.scale; post.scale = .12; post.alloc(); draw(true); await tick(.89); draw(true); done(); post.scale = s; post.alloc(); vis.forEach(o => o.visible = false); cull.forEach(o => o.frustumCulled = true); await tick(.91);
}
async function calibrate(tick) {
  if (FIX) return; const mp = mpx(), t0 = performance.now(), B = [0, 1, 2, 5, 6]; let worst = 0, at = 1, n = 0; const set = s => { post.scale = s; post.alloc(); return mp * s * s; };
  const cost = q => { w = create(q); C.cut = true; tickWorld(.016, { cut: true }); draw(true); done(); let m = 1e9; for (let i = 0; i < 4; i++) { const t = performance.now(); draw(false); done(); m = Math.min(m, performance.now() - t); } return m; };
  const s0 = Math.min(.5, Math.sqrt(1 / mp)), p0 = set(s0); for (const q of B) { const m = cost(q); if (m > worst) { worst = m; at = q; } await tick(.91 + .09 * ++n / (B.length + 1)); if (m > 120 || performance.now() - t0 > 8000) break; }
  if (worst < 70) { const p1 = set(Math.min(1, s0 * 1.7)), m1 = cost(at); perf.c = Math.max(.4, (m1 - worst) / (p1 - p0)); perf.a = Math.max(.5, worst - perf.c * p0); } else { perf.a = 0; perf.c = worst / p0; } perf.a = Math.min(perf.a, 12); perf.t = Math.round(performance.now() - t0); post.dirty = true; fit(); await tick(1);
}
function probe() { // 从提交到画完要多久
  const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return; gl.flush(); const t0 = performance.now(), poll = () => { const d = performance.now() - t0; if (gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.SIGNALED || d > 400) { gl.deleteSync(s); perf.lat.push(d); } else setTimeout(poll, 1); }; setTimeout(poll, 1);
}
function adapt(dt) { // 按实际花的时间修正估计，再决定清晰度要不要动；内部清晰度变了，累积的画面还在，看不出切换
  if (FIX || document.hidden) return; perf.fi.push(dt * 1000); if (++perf.n % 12 === 0) probe(); if (perf.lat.length < 5) return; const mid = L => L.sort((a, b) => a - b)[L.length >> 1], ms = perf.ms = Math.min(mid(perf.lat) - 1.5, mid(perf.fi)); perf.lat = []; perf.fi = []; perf.hold--;
  const c = clamp((ms - perf.a) / (mpx() * post.scale ** 2), .1, 80); perf.c += (c - perf.c) * (c > perf.c ? .5 : .25); const k = pick() / post.scale, set = s => { post.scale = clamp(s, .34, 1); post.alloc(); };
  if (k < .94) { set(post.scale * Math.max(k, .85)); perf.hold = 4; } else if (k > 1.06 && perf.hold <= 0) { set(post.scale * Math.min(k, 1.12)); perf.hold = 3; }
}
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); const k = Object.keys(Q).indexOf(qn) + 1; if (k < 3) location.replace('?q=' + k); else sorry(); });

// ———————————— 主循环 ————————————
export function sim(dt) { const [mx, mz] = moveIn(), n = Math.max(1, Math.ceil(dt * 118)), h = dt / n; for (let i = 0; i < n; i++) { step(w, { mx, mz, jump: inp.jump, act: inp.act }, h); inp.jump = inp.act = false; } events(); }
let last = 0; function loop(now) { requestAnimationFrame(loop); const dt = clamp((now - last) / 1000, .001, .05); last = now; gamepad(dt); if (paused) return; sim(dt); tickWorld(dt); nudge(dt); tip(); if (!window.NODRAW) draw(); snd.update(dt, w, state); adapt(dt); }
async function boot() {
  quality(qn); const bar = $('#load i'), pc = $('#load b'), prog = [0, 0], show = () => { const p = prog[0] * .8 + prog[1] * .2; bar.style.transform = `scaleX(${p})`; pc.textContent = Math.round(p * 100); }, tick = async p => { prog[0] = p; show(); await new Promise(r => setTimeout(r)); }; const mus = snd.load(p => { prog[1] = p; show(); });
  await tick(.01); await load(tick); await warm(tick); await calibrate(tick); await mus; prog[1] = 1; show(); last = performance.now(); menu(); if (qs.has('room')) start(clamp(+qs.get('room') - 1 || 0, 0, 8)); requestAnimationFrame(loop);
}
const API = { T, U, R, C, V, K, post, scene, cam, perf, keys, inp, joy, store, load, sim, tickWorld, nudge, draw, start, again, pause, menu, press, turn, tip, resize, snd, get w() { return w; }, set w(v) { w = v; }, get hero() { return hero; }, get view() { return view; }, get state() { return state; }, set state(v) { state = v; }, get paused() { return paused; }, get peek() { return peek; }, set stay(v) { stay = v; }, set sky(v) { skyT = v; }, step, create, enter, zone, setTouch: useTouch };
window.G3 = API; if (!TEST) boot().catch(e => { console.error(e); sorry(); });
