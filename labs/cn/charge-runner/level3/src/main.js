import * as T from 'three';
import { U, makeNoise, clamp, lerp, sm, qcol, col } from './gfx.js';
import { SPB, END, sAt, frame, safeFrame, world, mpb, CORE, P as PATH } from './path.js';
import { build, pilot, ACTS, CHECK, HINTS } from './course.js';
import { create, resume, step, advance, flip, jump, modeAt, holeAt, mult, HP, TOP } from './sim.js';
import { makeSky, setSky, exposure } from './sky.js';
import { Post } from './post.js';
import { Hero } from './hero.js';
import { Track } from './track.js';
import { Props } from './props.js';
import { Storm } from './storm.js';
import { Whale } from './whale.js';
import { Fx } from './fx.js';
import { Sound } from './audio.js';
import { pickAll } from './lod.js';

const $ = s => document.querySelector(s), qs = new URLSearchParams(location.search), TEST = qs.has('test'), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), D = Math.PI / 180;
const canvas = $('#c'); if (!window.WebGL2RenderingContext) $('#load p').textContent = '这台设备打不开第三关';
const R = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
R.toneMapping = T.NoToneMapping; R.outputColorSpace = T.LinearSRGBColorSpace; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.autoClear = false; R.setPixelRatio(1);
const scene = new T.Scene(), cam = new T.PerspectiveCamera(70, 1.6, .25, 15000), post = new Post(R), snd = new Sound();
const sun = new T.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0007; sun.shadow.normalBias = .09; const sc = sun.shadow.camera; sc.left = -46; sc.right = 46; sc.top = 46; sc.bottom = -46; sc.near = 10; sc.far = 420; scene.add(sun, sun.target);
const course = build(); let sky, hero, track, fx, g, b = 0, mods = [], auto = false, bot = null;
const fA = frame(0), fB = frame(0), fC = frame(0), cp = V(), ct = V(), cu = V(0, 1, 0), C = { n: 0, init: false, fov: 70, shake: 0, hit: 0, glitch: 0, fade: 0, fadeC: V(0, 0, 0), t: 0, end: 0 };
const vec = (f, x, h, d = 0) => V(f.p[0] + f.r[0] * x + f.u[0] * h + f.f[0] * d, f.p[1] + f.r[1] * x + f.u[1] * h + f.f[1] * d, f.p[2] + f.r[2] * x + f.u[2] * h + f.f[2] * d);

export async function load(tick) {
  await makeNoise(p => tick(p * .30)); sky = makeSky(R); scene.add(sky.mesh); await tick(.36);
  track = new Track(scene, course); await tick(.42); hero = new Hero(scene); await tick(.46);
  let k = .46; for (const M of [Props, Storm, Whale, Fx]) { const m = new M(scene, course, R, post); if (M === Props) scene.userData.props = m; if (M === Fx) fx = m; mods.push(m); await tick(k += .07); }
}
async function warm(tick) { // 把所有东西画一遍，提前编译着色器、上传模型，正式玩的时候才不会卡
  const vis = []; g = create(course, 0); b = 0; tickWorld(.016, { cut: true }); scene.traverse(o => { if (!o.visible) { vis.push(o); o.visible = true; } }); const cull = []; scene.traverse(o => { if (o.frustumCulled) { cull.push(o); o.frustumCulled = false; } });
  try { await Promise.race([R.compileAsync(scene, cam), new Promise(r => setTimeout(r, 25000))]); } catch (e) { console.warn(e); } await tick(.84); const s = post.scale; post.scale = .12; post.alloc(); draw(true); await tick(.87); draw(true); done(); post.scale = s; post.alloc(); vis.forEach(o => o.visible = false); cull.forEach(o => o.frustumCulled = true); await tick(.9);
}
// 围着主角转的镜头：th=0 在正后方，90° 在右侧，180° 在正前方
const orbit = (th, ph, r, x = 0, y = 1.0, hh = 0) => { const s = sAt(b); safeFrame(s, b, fC); const H = vec(fC, g.x, g.h + .9), Fw = V(...fC.f), Rt = V(...fC.r), Up = V(...fC.u); const c = Math.cos(ph * D) * r, pos = H.clone().addScaledVector(Rt, Math.sin(th * D) * c).addScaledVector(Fw, -Math.cos(th * D) * c).addScaledVector(Up, Math.sin(ph * D) * r); const side = V().crossVectors(H.clone().sub(pos), Up).normalize(); return { pos, tgt: H.clone().addScaledVector(side, x).addScaledVector(Up, y - 1 + hh), up: Up }; };
function cine() { // 剧情镜头：返回 {镜头, 混合比例, 视角}
  const t = C.t; if (state === 'menu') { C.m = [7 + Math.sin(t * .17) * 3.2, 3 + Math.sin(t * .11) * .9, 8.2, -3.3, 1.75]; return { ...orbit(...C.m), w: 1, fov: 49 }; }
  if (b < 9) { const u = sm(.5, 8.5, b); const m = C.m || [7, 3, 8.2, -3.3, 1.75]; return { ...orbit(lerp(m[0], 0, u), lerp(m[1], 17, u), lerp(m[2], 6.6, u), lerp(m[3], 0, u), lerp(m[4], 1.2, u)), w: 1 - sm(5.5, 9, b), fov: lerp(49, 66, u) }; }
  if (b > 303.4 && b < 312) { const u = sm(303.4, 306, b), v = sm(306, 311.5, b); return { ...orbit(lerp(0, -16, u) + 16 * v, lerp(14, 4, u), lerp(6.5, 4.6, u) - v * .6, lerp(0, -.9, u) * (1 - v), 1.05), w: u, fov: lerp(80, 52, v) }; }
  if (b >= 312) { const k = b - 312, th = k < 12 ? lerp(8, -58, sm(0, 12, k)) : lerp(-58, -207, sm(12, 30, k)) - 6 * Math.sin(Math.max(0, k - 30) * .07), r = k < 12 ? lerp(5.2, 7.5, sm(0, 6, k)) : lerp(7.5, 6.0, sm(14, 28, k)); return { ...orbit(th, lerp(12, 5, sm(0, 14, k)), r, lerp(0, -1.2, sm(20, 29, k)) - C.end * 1.0, 1.2), w: 1, fov: lerp(74, 50, sm(0, 24, k)) }; }
  return null;
}
function camera(dt, cut) {
  const m = modeAt(course, b), s = sAt(b), v = mpb(b) / SPB, hp = Math.max(0, g.h); safeFrame(s - 5.9, b, fA); safeFrame(s + 15, b, fB); safeFrame(s, b, fC); const cap = m.t === 'cap', top = cap ? sm(0, TOP, g.h) : 0;
  const P = vec(fA, g.x * .70, cap ? lerp(3.3, 4.9, top) : 3.05 + hp * .82), L = vec(fB, g.x * .58, cap ? lerp(2.0, 6.2, top) : 1.3 + hp * .84), up = V(...fA.u), now = vec(fC, 0, 0);
  if (cut || !C.init || (C.pf && now.distanceTo(C.pf) > 60)) { cp.copy(P); ct.copy(L); cu.copy(up); C.init = true; C.pf = now.clone(); }
  // 先跟着赛道整体平移，剩下的差再做平滑
  const k = 1 - Math.exp(-dt * 13), d = now.clone().sub(C.pf); cp.add(d); ct.add(d); C.pf = now; cp.lerp(P, k); ct.lerp(L, k); cu.lerp(up, k).normalize();
  C.fov += (clamp(60 + v * .36, 62, 96) - C.fov) * (1 - Math.exp(-dt * 3)); let fov = C.fov; const p = cp.clone(), q = ct.clone(), u = cu.clone(), c = cine(); if (c && c.w > 0) { p.lerp(c.pos, c.w); q.lerp(c.tgt, c.w); u.lerp(c.up, c.w).normalize(); fov = lerp(fov, c.fov, c.w); }
  C.shake = Math.max(0, C.shake - dt * 1.9); const a = C.shake * C.shake * .55 + (b > 300 && b < 312 ? .02 + .05 * sm(300, 312, b) : 0) + (b > 156.8 && b < 160 ? .10 : 0), t = C.t * 31; p.x += Math.sin(t * 1.1) * a; p.y += Math.sin(t * 1.37 + 1) * a; q.x += Math.sin(t * .93 + 2) * a * 1.6; q.y += Math.sin(t * 1.21 + 3) * a * 1.6;
  C.kick = Math.max(0, (C.kick || 0) - dt * 1.5); fov += 16 * C.kick * C.kick;
  cam.fov = fov / (cam.aspect < 1.5 ? lerp(1, .86, clamp((1.5 - cam.aspect) * 2)) : 1); cam.position.copy(p); cam.up.copy(u); cam.lookAt(q); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
}
let evL = {};
export function tickWorld(dt, o = {}) { // 根据 b 和 g 更新画面里的一切
  const m = modeAt(course, b); C.t += dt; C.dt = dt; U.uTime.value = o.time ?? U.uTime.value + dt; U.uBeat.value = b; U.uPulse.value = b < 0 || state === 'menu' ? 0 : Math.exp(-(b - Math.floor(b)) * 4.2); U.uS.value = sAt(b); setSky(b); U.uWet.value = sm(80, 88, b) * (1 - sm(156, 160, b)) + .55 * sm(224, 228, b) * (1 - sm(311, 312, b));
  U.uCoreP.value.set(...CORE); const env = sky.env(b); if (scene.environment !== env) scene.environment = env; scene.environmentIntensity = .55;
  hero.update(g, b, dt, m.t, { floor: m.floor, land: evL.land || 0, launch: evL.launch, sign: b < 8 || b > 312 ? 0 : 1, cheer: b > 313 ? sm(313, 315, b) * (.4 + .6 * Math.max(0, Math.sin(C.t * 1.2))) : 0, wind: b < 6 ? .35 + .1 * b : b > 312 ? .7 : 1.1, deck: b > 8.6 && !holeAt(course, b), yaw: b > 312 ? -.5 * sm(320, 330, b) : 0 }); evL = {}; camera(dt, o.cut); U.uCam.value.copy(cam.position);
  sun.color.copy(U.uSunC.value); sun.intensity = 1.05; const c = vec(fC, 0, 0, 22); sun.target.position.copy(c); sun.position.copy(c).addScaledVector(U.uSun.value, 210); sun.target.updateMatrixWorld();
  track.update(b, g, hero.head); for (const q of mods) q.update(b, dt, g, cam); if (o.cut || ++C.n % 2 === 0) pickAll(cam);
  const F = post.F; C.hit = Math.max(0, C.hit - dt * 2.4); C.glitch = Math.max(0, C.glitch - dt * 1.6); F.uHit.value = C.hit; F.uGlitch.value = C.glitch; const v = mpb(b) / SPB; F.uCA.value = .0035 + .006 * sm(45, 80, v); F.uRad.value = .9 * sm(48, 82, v) + (b > 306 && b < 312 ? 1.6 * sm(308, 312, b) : 0); F.uSat.value = state === 'dead' ? .25 : 1.0;
  const w = b < 312 ? sm(310.4, 311.95, b) : 1 - sm(312.2, 315, b); C.white = b > 300 ? w * w : 0; F.uFade.value.set(lerp(C.fadeC.x, 1, C.white), lerp(C.fadeC.y, .97, C.white), lerp(C.fadeC.z, .88, C.white), Math.max(C.white, C.fade));
}
export const draw = (cut = false) => post.render(scene, cam, { rays: 1, blur: (b < 1 || b > 312 ? .35 : .8) * clamp(.0167 / (C.dt || .0167), .15, 1.8), heroDist: cam.position.distanceTo(hero.head), bloom: .30, exp: exposure * .92, flare: 1, cut });

// ———————————— 游戏流程 ————————————
let state = 'load', inp = { left: false, right: false, ax: 0 }, last = 0, touch = false, deadT = 0, ck = 0, hud = {}, shown = {}, paused = false, ended = false;
const store = { get() { try { return JSON.parse(localStorage.getItem('charge-runner-3')) || {}; } catch { return {}; } }, set(v) { try { localStorage.setItem('charge-runner-3', JSON.stringify(v)); } catch { } } };
function onEvents() {
  if (!g.ev.length) return; safeFrame(sAt(b), b, fC); const v = mpb(b) / SPB, cv = V(...fC.f).multiplyScalar(v);
  for (const e of g.ev) {
    fx.event(e, g, hero, cv);
    if (e.t === 'land') { evL.land = e.v; if (e.v > 9) C.shake = Math.max(C.shake, Math.min(.5, e.v * .016)); } if (e.t === 'launch') { evL.launch = true; C.shake = .7; C.kick = 1; rumble(.7, 260); }
    if (e.t === 'dash') { evL.launch = true; C.shake = 1; C.kick = 1.25; rumble(1, 600); if (!e.late) pop('＋1000'); }
    if (e.t === 'gate') { C.shake = Math.max(C.shake, .26); rumble(.35, 90); if (e.p) pop('完美'); } if (e.t === 'flip') rumble(.15, 50); if (e.t === 'ring') pop('＋' + 150 * mult(g));
    if (e.t === 'hit') { C.shake = 1; C.hit = 1; C.glitch = .7; hero.a.hurt = 1; rumble(1, 320); }
    if (e.t === 'dead') die(); snd.sfx(e.t, { ...e, combo: g.sparks });
  }
  g.ev.length = 0;
}
let popT = 0; const pop = s => { const e = $('#pop'); e.textContent = s; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); };
function hudUp() {
  const cn = b < 7 || b > 303.6; if (hud.cn !== cn) document.body.classList.toggle('cin', hud.cn = cn);
  const s = String(g.score).replace(/\B(?=(\d{3})+$)/g, ','); if (hud.s !== s) $('#score').textContent = hud.s = s; const m = mult(g); if (hud.m !== m) { $('#mult').textContent = '×' + m; $('#mult').classList.toggle('hot', m > 3); hud.m = m; } const c = g.combo; if (hud.c !== c) { $('#combo').textContent = c > 4 ? c : ''; hud.c = c; }
  if (hud.h !== g.hp) { [...$('#hp').children].forEach((e, i) => e.classList.toggle('off', i >= g.hp)); $('#hp').classList.toggle('low', g.hp === 1); hud.h = g.hp; } if (hud.q !== g.q) { $('#hud').dataset.q = g.q; $('#tFlip').dataset.q = g.q; hud.q = g.q; } $('#bar i').style.transform = `scaleX(${clamp(b / 312)})`;
  const act = ACTS.find(a => b >= a.b && b < a.b + 9), an = act ? act.n : ''; if (hud.a !== an) { const e = $('#act'); e.classList.remove('go'); if (act) { e.innerHTML = `<b>${act.n}</b><span>${act.t}</span>`; void e.offsetWidth; e.classList.add('go'); } hud.a = an; }
  const h = HINTS.find(h => b >= h[0] && b < h[1]), hk = h ? h[0] : 0; if (hud.k !== hk) { const e = $('#hint'); e.classList.toggle('on', !!h); if (h) { const key = touch ? ({ '← →': '◀ ▶', '↑': '跳', '空格': '换极' })[h[2]] : h[2]; e.innerHTML = (key ? `<kbd>${key}</kbd>` : '') + `<span>${h[3]}</span>`; } hud.k = hk; }
}
function start(at = 0, demo = false) {
  auto = demo; document.body.classList.toggle('demo', demo); g = resume(course, at); if (at) g.inv = 2.2; b = at; ck = at; ended = false; C.init = false; C.end = 0; C.fade = 0; bot = pilot(course); bot.seek(at); inp.left = inp.right = false; inp.ax = 0; state = 'play'; paused = false; document.body.dataset.s = 'play'; hud = {}; hero.his.length = 0; snd.play(at, at ? .1 : .12); hudUp();
}
function die() { state = 'dead'; deadT = 0; snd.slow(1.0); C.glitch = 1.2; rumble(1, 700); }
function rewind() { const keep = { score: Math.floor(g.score * .8), best: g.best, sparks: g.sparks, gates: g.gates, perfect: g.perfect, hits: g.hits, deaths: (g.deaths || 0) + 1 }; let c = CHECK[0]; for (const k of CHECK) if (g.b >= k + 1) c = k; const at = Math.max(0, c - 4), d = auto; start(at, d); const seen = course.obj.filter(o => o.b >= at && o.t === 'spark').length; Object.assign(g, keep); g.sparks = Math.min(g.sparks, course.total - seen); g.inv = 4 * SPB + .3; C.glitch = 1; }
function finish() {
  ended = true; const s = g, p = Math.round(s.sparks / course.total * 100), hit = s.hits, rank = hit === 0 && p >= 95 ? 'S' : hit <= 3 && p >= 80 ? 'A' : hit <= 9 && p >= 55 ? 'B' : 'C'; $('#rank').textContent = rank; $('#rank').dataset.r = rank; $('#rs').textContent = String(s.score).replace(/\B(?=(\d{3})+$)/g, ','); $('#r1').textContent = p + '%'; $('#r2').textContent = s.best; $('#r3').textContent = s.perfect; $('#r4').textContent = hit; const o = store.get(); if (!auto && (!o.score || s.score > o.score)) { store.set({ score: s.score, rank }); $('#rb').textContent = '新纪录'; } else $('#rb').textContent = o.score && !auto ? '最高 ' + String(o.score).replace(/\B(?=(\d{3})+$)/g, ',') : ''; document.body.dataset.s = 'end'; focus('#again');
}
const focus = s => setTimeout(() => $(s)?.focus({ preventScroll: true }), 50);
function pause(v) { if (state !== 'play' || ended || paused === v) return; paused = v; document.body.classList.toggle('paused', v); if (v) { snd.pause(); inp.left = inp.right = false; focus('#resume'); } else { g.inv = Math.max(g.inv, 2); snd.resume(); document.activeElement?.blur(); } }
function menu() { snd.stop(.2); state = 'menu'; g = create(course, 0); b = 0; C.init = false; C.end = 0; paused = false; document.body.classList.remove('paused', 'demo'); document.body.dataset.s = 'menu'; const o = store.get(); $('#best').textContent = o.score ? `最高 ${o.rank}　${String(o.score).replace(/\B(?=(\d{3})+$)/g, ',')}` : ''; focus('#go'); }
function press(k) {
  if (state !== 'play' || paused || auto || ended) return; const m = modeAt(course, b).t;
  if (k === 'left' || k === 'right') { inp[k] = true; if (m === 'fly') flip(g, k === 'right' ? 1 : -1); } else if (k === 'jump') { if (!jump(g)) g.jq = b; } else if (k === 'act') flip(g);
}
// 键盘
const KEY = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', KeyA: 'left', KeyD: 'right', KeyW: 'jump', Space: 'act', KeyJ: 'act', KeyK: 'jump' };
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') { e.preventDefault(); auto ? menu() : pause(!paused); } return; } if (e.code === 'KeyM') return mute(); if (e.code === 'KeyF') return full(); if ((state === 'menu' || ended) && (e.code === 'Enter' || e.code === 'Space') && !e.repeat && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); return begin(); }
  if (state !== 'play' || paused || ended) return; const k = KEY[e.code]; if (k) { e.preventDefault(); if (!e.repeat) press(k); } if (e.code === 'KeyR' && !e.repeat && !auto) { g.dead = true; die(); } });
addEventListener('keyup', e => { const k = KEY[e.code]; if (k in inp) inp[k] = false; if (k && state === 'play' && !paused) e.preventDefault(); });
addEventListener('blur', () => { inp.left = inp.right = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); }); addEventListener('contextmenu', e => e.preventDefault());
// 触屏
const useTouch = () => { if (touch) return; touch = true; document.body.classList.add('touch'); resize(); }; if (matchMedia('(hover:none) and (pointer:coarse)').matches) setTimeout(useTouch); addEventListener('touchstart', useTouch, { once: true, passive: true });
for (const e of document.querySelectorAll('#touch button')) { const k = e.dataset.k; e.addEventListener('pointerdown', v => { v.preventDefault(); try { e.setPointerCapture(v.pointerId); } catch { } e.classList.add('on'); press(k); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(n, () => { e.classList.remove('on'); if (k in inp) inp[k] = false; }); }
// 手柄：左摇杆，A 跳，X / B / 肩键换电荷
let pad = null, pb = []; const rumble = (k, ms) => { try { pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: k, weakMagnitude: k * .7 }); } catch { } if (touch && k > .5) navigator.vibrate?.(ms * .25); };
function gamepad() { pad = [...(navigator.getGamepads?.() || [])].find(p => p && p.connected); if (!pad) return; const B = pad.buttons.map(x => x.pressed), dn = i => B[i] && !pb[i], ax = Math.abs(pad.axes[0]) > .16 ? pad.axes[0] : 0, m = state === 'play' ? modeAt(course, b).t : ''; if (state === 'play' && !auto) { inp.ax = ax || (B[14] ? -1 : B[15] ? 1 : 0); if (m === 'fly' && Math.abs(inp.ax) > .5) flip(g, Math.sign(inp.ax)); if (dn(0)) press('jump'); if (dn(1) || dn(2) || dn(4) || dn(5) || dn(7)) press('act'); if (dn(9)) pause(!paused); } else if (dn(0) || dn(9)) { if (state === 'menu') begin(); else if (ended) begin(); } pb = B; }
function mute() { snd.mute(!snd.muted); $('#bSnd').setAttribute('aria-pressed', !snd.muted); $('#bSnd').textContent = snd.muted ? '声音 关' : '声音 开'; }
// 画质档：s 最大比例，d 像素密度上限，ms 每帧预算（毫秒），c 体积云的宽度
const Q = { 极致: { s: 1, d: 2, ms: 12.5, c: 680 }, 高: { s: .85, d: 1.5, ms: 9, c: 540 }, 流畅: { s: .7, d: 1.25, ms: 6, c: 400 } }; let qn = Object.keys(Q)[+qs.get('q') || 0] || '极致';
function quality(n) { qn = n; post.cloudW = Q[n].c; perf.k = 1; perf.back = 3; perf.lat = []; $('#bQ').textContent = '画质 ' + n; resize(); }
const begin = async () => { snd.ctx?.resume?.(); snd.sfx('ui'); start(0); };
$('#go').onclick = begin; $('#again').onclick = begin; $('#demo').onclick = () => { snd.ctx?.resume?.(); start(0, true); }; $('#resume').onclick = () => pause(false); $('#restart').onclick = () => { paused = false; document.body.classList.remove('paused'); begin(); }; for (const e of document.querySelectorAll('.home')) e.onclick = () => ended || paused ? menu() : location.assign('../'); $('#bSnd').onclick = e => { mute(); e.currentTarget.blur(); }; $('#bQ').onclick = e => { const k = Object.keys(Q); quality(k[(k.indexOf(qn) + 1) % 3]); e.currentTarget.blur(); }; const full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => { }); if (!document.documentElement.requestFullscreen) $('#bFull').hidden = true; $('#bFull').onclick = e => { full(); e.currentTarget.blur(); }; document.addEventListener('fullscreenchange', () => { $('#bFull').textContent = document.fullscreenElement ? '退出全屏' : '全屏'; });
$('#bPause').onclick = e => { e.currentTarget.blur(); auto ? menu() : pause(true); };
function resize() {
  const W = innerWidth, H = innerHeight, rot = touch && H > W, w = rot ? H : W, h = rot ? W : H, a = $('#app').style; a.width = w + 'px'; a.height = h + 'px'; a.setProperty('--short', W + 'px'); document.body.classList.toggle('rot', rot); document.body.classList.toggle('low', h <= 460); const d = Math.min(devicePixelRatio || 1, Q[qn].d, Math.sqrt(5.6e6 / (w * h))); R.setSize(Math.round(w * d), Math.round(h * d), false); cam.aspect = w / h; post.samples = d >= 1.4 ? 2 : 4; post.W = canvas.width; post.H = canvas.height; post.dirty = true; fit();
}
addEventListener('resize', resize);
// —— 画质 ——
// 载入时在各幕最重的场面实测画一帧要多久，算出这台设备画得起多少像素；玩的时候再按显卡真正画完一帧的时间微调。
// 不看浏览器的帧间隔：省电模式、窗口被挡住时帧间隔会变长，但显卡并不忙，降画质没有用
const gl = R.getContext(), px4 = new Uint8Array(4), done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px4), FIX = +qs.get('scale') || 0;
const perf = { a: 3, c: 5, k: 1, lat: [], n: 0, hold: 0, back: 3, up: false };      // 一帧 ≈ a + c × 百万像素（毫秒）；k 是运行中的修正
const mpx = () => canvas.width * canvas.height / 1e6, model = () => Math.max(.25, Q[qn].ms - perf.a) / perf.c;      // 画面总像素；按实测画得起的像素（百万）
function fit() { const q = Q[qn], s = FIX || clamp(Math.sqrt(perf.k * model() / mpx()), .38, q.s); if (Math.abs(s - post.scale) > .015 || post.dirty) { post.scale = s; post.dirty = false; post.alloc(); } }
async function calibrate(tick) {
  if (FIX) return; const full = mpx(), t0 = performance.now(), B = [1, 30, 60, 100, 186, 262, 318]; let worst = 0, at = 1, n = 0; const set = s => { post.scale = s; post.alloc(); return full * s * s; };
  const cost = q => { g = resume(course, q); b = q; C.init = false; tickWorld(.016, { cut: true }); draw(true); done(); let m = 1e9; for (let i = 0; i < 4; i++) { const t = performance.now(); draw(false); done(); m = Math.min(m, performance.now() - t); } return m; };
  const s0 = Math.min(.5, Math.sqrt(1 / full)), p0 = set(s0); for (const q of B) { const m = cost(q); if (m > worst) { worst = m; at = q; } await tick(.9 + .1 * ++n / (B.length + 1)); if (m > 120 || performance.now() - t0 > 8000) break; }
  if (worst < 70) { const p1 = set(Math.min(1, s0 * 1.7)), m1 = cost(at); perf.c = Math.max(.4, (m1 - worst) / (p1 - p0)); perf.a = Math.max(.5, worst - perf.c * p0); } else { perf.a = 0; perf.c = worst / p0; } perf.t = Math.round(performance.now() - t0); post.dirty = true; fit(); await tick(1);
}
function probe() { // 从提交到画完要多久
  const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return; gl.flush(); const t0 = performance.now(), poll = () => { const d = performance.now() - t0; if (gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.SIGNALED || d > 400) { gl.deleteSync(s); perf.lat.push(d); } else setTimeout(poll, 1); }; setTimeout(poll, 1);
}
function adapt() {
  if (FIX || document.hidden) return; if (++perf.n % 12 === 0) probe(); if (perf.lat.length < 5) return; const L = perf.ms = perf.lat.sort((x, y) => x - y)[2], q = Q[qn], by = f => { perf.k = post.scale ** 2 * mpx() / model() * f; fit(); }; perf.lat = []; perf.hold--;
  if (L > 18) { if (perf.up) perf.back = Math.min(40, perf.back * 2); perf.up = false; if (post.scale > .39) { by(clamp(14 / L, .7, .92)); perf.hold = perf.back; } }
  else if (L < 10 && post.scale < q.s - .02 && perf.hold <= 0) { by(L < 5 ? 1.35 : 1.15); perf.up = true; perf.hold = 2; } else if (perf.hold <= 0) perf.up = false;
}
function loop(now) {
  requestAnimationFrame(loop); const ms = now - last, dt = Math.min(.05, ms / 1000); last = now; if (paused) return; gamepad();
  if (state === 'play') { let nb = snd.beat(); if (nb > b + 1) nb = b + 1; if (ended && nb > 512) { snd.running = false; } b = Math.max(b, nb); if (g.b < b) { if (auto) { while (g.b + .009 < b && !g.dead) { bot.drive(g, inp); step(g, inp); } } else { if (g.jq !== undefined && b - g.jq < .28 && jump(g)) g.jq = undefined; advance(g, b, inp); } } onEvents(); if (state === 'play') { hudUp(); if (b > 335 && !ended) finish(); if (ended) C.end = Math.min(1, C.end + dt * .5); } }
  else if (state === 'dead') { deadT += dt; b += dt / SPB * Math.max(.04, .5 - deadT * .5); C.fade = sm(.7, 1.15, deadT); if (deadT > 1.2) { snd.sfx('rewind'); rewind(); } }
  tickWorld(dt); if (state !== 'dead') C.fade = Math.max(0, C.fade - dt * 2.5); draw(); adapt();
}
// 显卡撑不住、画面被系统收回时，自动降一档画质重新载入
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); const k = Object.keys(Q).indexOf(qn) + 1; if (k < 3) location.replace('?q=' + k); else { document.body.dataset.s = 'load'; $('#load p').textContent = '这台设备打不开第三关'; } });
async function boot() {
  quality(qn); const bar = $('#load i'), pc = $('#load b'), prog = [0, 0], show = () => { const p = prog[0] * .72 + prog[1] * .28; bar.style.transform = `scaleX(${p})`; pc.textContent = Math.round(p * 100); }, tick = async p => { prog[0] = p; show(); await new Promise(r => setTimeout(r)); }; const mus = snd.load(p => { prog[1] = p; show(); });
  await tick(.01); await load(tick); await warm(tick); await calibrate(tick); await mus; prog[1] = 1; show(); last = performance.now(); menu(); requestAnimationFrame(loop); if (qs.has('auto')) start(+qs.get('auto') || 0, true);
}
const line = q => course.line[clamp(Math.round(q / .125), 0, course.line.length - 1)];
if (TEST) window.L3 = { T, U, R, C, post, scene, cam, course, hero, orbit, V, async load() { resize(); await load(async () => { }); }, set state(v) { state = v; }, info: () => R.info.render, shot(q, o = {}) { // 直接跳到某一拍画一张
  state = o.menu ? 'menu' : 'play'; document.body.dataset.s = o.ui || 'shot'; $('#load')?.remove(); g = create(course, q); post.first = true; C.init = false; C.fade = 0; const n = 26, dt = 1 / 30; for (let i = n; i >= 0; i--) { b = Math.max(0, q - i * dt / SPB); const e = line(b), e0 = line(b - .125); g.x = e.x; g.vx = (e.x - e0.x) / (.125 * SPB); g.h = e.h; g.vh = (e.h - e0.h) / (.125 * SPB); g.q = e.q; g.side = e.side; g.ground = e.h < .01 || e.h >= TOP - .01; g.b = b; tickWorld(dt, { cut: i === n, time: b * SPB + 20 }); if (i === 1) { cam.updateMatrixWorld(); post.pvp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); post.first = false; } }
  if (o.cam) { const c = orbit(...o.cam); cam.fov = o.fov || 56; cam.position.copy(c.pos); cam.up.copy(c.up); cam.lookAt(c.tgt); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); U.uCam.value.copy(cam.position); post.first = true; } if (o.ui === 'play') { hud = {}; if (o.touch) useTouch(); hudUp(); } const t = performance.now(); draw(!!o.cam); return Math.round(performance.now() - t); } };
else { window.L3 = { snapshot: () => draw(), get g() { return g; }, get b() { return b; }, get state() { return state; }, get ended() { return ended; }, post, perf, start, press, inp, snd, course }; boot().catch(e => { console.error(e); $('#load p').textContent = '这台设备打不开第三关'; }); }
