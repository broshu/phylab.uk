// 规则：走、跳、搬、浮力、传送带、磁铁、升降机。只算，不碰画面
import * as K from './level.js';
export const G = 22, DT = 1 / 120, PW = .3, PH = 1.15, SUB = .7;      // SUB：小人漂着时脚在水面下多深
const JUMP = 7.42, REACH = 1.35, EPS = 1e-4, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ap = (v, to, d) => v < to ? Math.min(to, v + d) : Math.max(to, v - d);
const inR = (r, x, z) => x > r[0] && x < r[1] && z > r[2] && z < r[3], poolOf = (x, z) => K.POOLS.findIndex(p => p.rects.some(r => inR(r, x, z)));
const inPipe = (x, z) => x > K.PIPE.x0 && x < K.PIPE.x1 && z > K.PIPE.z0 && z < K.PIPE.z1;
const hit = (b, s) => b.x + b.w > s.x0 && b.x - b.w < s.x1 && b.z + b.w > s.z0 && b.z - b.w < s.z1 && b.y + b.h > s.y0 && b.y < s.y1;

export function create(room = 0) {
  const w = { t: 0, ev: [], room, p: null, items: [], L: K.POOLS.map(p => p.y), mov: {}, plate: 0, door: 0, cart: { z: K.CART.near, v: 0 }, lev: [false, false], emf: 0, phi: 0, cool: 0, power: 0, lift: { y: K.LIFT.bot, v: 0, a: 0, mode: 'idle', t: 0, idle: 0 }, gauge: 0, hatch: 0, open: false, sign: 1, won: false, wonT: 0, fade: 0, near: null, crane: null };
  const M = w.mov, mk = (n, boxes) => M[n] = { n, boxes: boxes.map(b => ({ ...b, mov: n })), x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0 };
  // 船：中间是舱（舱底加四面舱壁），两头是窄一些的甲板
  const B = K.BARGE; K.BARGES.forEach((q, i) => { const c = (q.x0 + q.x1) / 2, m = (q.z0 + q.z1) / 2, a = c - B.hold, b = c + B.hold, f = { x0: a - .12, x1: b + .12, z0: q.z0, z1: q.z1, y0: 0, y1: B.h, m: 'none', climb: 1 }, e = { ...f, z0: m - B.end, z1: m + B.end, y1: B.h - .06 };
    mk('barge' + i, [{ ...f, y1: B.deck, climb: 0 }, { ...f, x1: a }, { ...f, x0: b }, { ...f, z1: q.z0 + .12 }, { ...f, z0: q.z1 - .12 }, { ...e, x0: q.x0 + .12, x1: a - .12 }, { ...e, x0: b + .12, x1: q.x1 - .12 }]); });
  mk('raft', [{ ...K.RAFT0, y0: 0, y1: K.RAFT.h, m: 'none', climb: 1 }]); mk('door', [{ ...K.DOOR0, y0: 0, y1: K.DOOR0.h, m: 'none' }]);
  mk('cart', [{ x0: K.CART.x0, x1: K.CART.x1, y0: K.CART.y - K.CART.h, y1: K.CART.y, z0: -K.CART.len / 2, z1: K.CART.len / 2, m: 'none' }]);
  const E = K.LIFT; mk('lift', [{ x0: E.x0, x1: E.x1, y0: -.25, y1: 0, z0: E.z0, z1: E.z1, m: 'none' }]); mk('basket', (() => { const r = K.BAL.r, h = K.BAL.rail, F = { x0: -r, x1: r, z0: -r, z1: r, y0: 0 }; return [{ ...F, y1: .15, m: 'none' }, { ...F, x1: -r + .12, y1: h, m: 'none', climb: 1 }, { ...F, x0: r - .12, y1: h, m: 'none', climb: 1 }, { ...F, z1: -r + .12, y1: h, m: 'none', climb: 1 }, { ...F, z0: r - .12, y1: h, m: 'none', climb: 1 }]; })()); mk('hatch', [{ x0: E.x0, x1: E.x1, y0: E.hatch, y1: E.hatch + .2, z0: E.z0, z1: E.z1, m: 'none' }]);
  for (const m of Object.values(M)) m.rel = m.boxes.map(b => ({ ...b }));
  w.fl = { barge0: { y: 0, v: 0 }, barge1: { y: 0, v: 0 }, raft: { y: 0, v: 0 } };
  enter(w, room, true); return w;
}
// 从某一段开始，或者重来这一段
const dock = w => { w.bal = { x: K.BAL.x, y: K.BAL.y, z: K.BAL.z, vx: 0, vy: 0, vz: 0, lv: 0, land: true, away: 0, fire: 0, vent: 0, cool: 0 }; };
export function enter(w, room, all) {
  dock(w); if (all || room <= 2) { w.crane = { x: K.CRANE.home[0], y: K.CRANE.home[1], z: K.CRANE.home[2], mode: 'idle', t: 0, dur: 1, path: null, on: 0, got: [], v: 0 }; for (const o of w.items) o.crane = false; }
  const R = K.ROOMS[room]; w.room = room; w.near = null; if (all) { w.door = room > 0 ? 1 : 0; w.lev = [room > 5, room > 5]; w.lift = { y: K.LIFT.bot, v: 0, a: 0, mode: 'idle', t: 0, idle: 0 }; w.open = false; w.hatch = 0; w.won = false; w.wonT = 0; w.gauge = 0; w.sign = 1; }
  if (all || !w.items.length) w.items = K.START.iron.map(([x, y, z, r], i) => ({ id: i, k: 'iron', x, y, z, vx: 0, vy: 0, vz: 0, w: K.IRON.s, h: K.IRON.h, room: r, home: [x, y, z] })).concat([{ id: 99, k: 'mag', x: K.START.mag[0], y: K.START.mag[1], z: K.START.mag[2], vx: 0, vy: 0, vz: 0, w: K.MAG.s, h: K.MAG.h, room: 3, home: [...K.START.mag] }], K.START.wood.map(([x, y, z], i) => ({ id: 20 + i, k: 'wood', x, y, z, vx: 0, vy: 0, vz: 0, w: K.WOOD.s, h: K.WOOD.h, room: 7, home: [x, y, z] })));
  if (!all && room === 7) w.sign = 1; if (room >= 7) { w.lift = { y: K.LIFT.top, v: 0, a: 0, mode: 'idle', t: 0, idle: 0 }; w.open = true; w.hatch = 1; w.lev = [true, true]; }
  if (!all) { if (room === 5) w.lev = [false, false]; if (room === 5 || room === 6) { w.lift = { y: K.LIFT.bot, v: 0, a: 0, mode: 'idle', t: 0, idle: 0 }; w.open = false; w.hatch = 0; w.gauge = 0; } }
  for (const o of w.items) if (o.room === room || all) { [o.x, o.y, o.z] = o.home; o.vx = o.vy = o.vz = 0; o.held = false; o.ground = null; }
  if (room <= 3) w.cart = { z: K.CART.near, v: 0 }; if (room === 4 && all) w.cart = { z: K.CART.far, v: 0 };
  const mag = w.items.find(o => o.k === 'mag'); w.p = { x: R.at[0], y: R.at[1], z: R.at[2], vx: 0, vy: 0, vz: 0, w: PW, h: PH, dir: 0, ground: null, air: 0, jb: 9, sub: 0, hold: null, safe: [...R.at], walk: 0, q: 0 };
  if (R.hold) { mag.held = true; mag.vx = mag.vy = mag.vz = 0; w.p.hold = mag; } else if (room >= 6) { mag.held = false; mag.x = -1; mag.y = K.PIPE.bot + .4; mag.z = -90.4; }
  // 水和船先静下来
  if (all || room === 1 || room === 2) { for (const o of w.items) if (o.room === 2 && !o.held && room <= 2) { o.y = 90; o.set = true; } settle(w); for (const o of w.items) if (o.set) { o.set = false; o.y = w.fl.barge1.y + K.BARGE.deck; } }
  place(w, true);
}
const load = (w, n) => { let m = 0; for (const o of w.items) if (!o.held && onTop(w, o, n)) m += MASS[o.k]; const p = w.p; if (p && onTop(w, p, n)) m += .08 + (p.hold ? MASS[p.hold.k] : 0); return m; };
const MASS = { iron: K.IRON.m, mag: K.MAG.m, wood: K.WOOD.m };
const onTop = (w, b, n) => { if (b.set && n === 'barge1') return true; let g = b.ground, k = 0; while (g && k++ < 6) { if (g.mov === n) return true; g = g.item ? g.item.ground : null; } return false; };
function water(w, dt) { // 水位：排开多少水，就升多少
  const V = [0, 0], F = w.fl, B = K.BARGE, R = K.RAFT;
  const m0 = load(w, 'barge0'), m1 = load(w, 'barge1'), mr = load(w, 'raft'), over = R.m + mr > R.a * R.h;
  V[0] = B.m + m0 + Math.min(R.a * R.h, R.m + mr); V[1] = B.m + m1; const all = w.items.concat(w.p ? [w.p] : []);
  for (const o of all) { if (o.held || o.set) continue; const i = poolOf(o.x, o.z); if (i < 0 || onTop(w, o, 'barge0') || onTop(w, o, 'barge1') || onTop(w, o, 'raft') && !over) continue; const d = clamp((w.L[i] - o.y) / o.h, 0, 1); V[i] += o === w.p ? .08 * Math.min(1, d / .6) + (o.hold && d > .9 && o.hold.k === 'iron' ? K.IRON.v : 0) : (o.k === 'iron' ? K.IRON.v : .3) * d; }
  const V0 = [B.m + R.m, B.m + 3 * K.IRON.m]; for (let i = 0; i < 2; i++) { const to = K.POOLS[i].y + (V[i] - V0[i]) / K.POOLS[i].area; w.L[i] += (to - w.L[i]) * (1 - Math.exp(-dt * 2.6)); }
  const fl = (n, to) => { const f = F[n]; f.v += ((to - f.y) * 40 - f.v * 7) * dt; f.y += f.v * dt; };
  fl('barge0', w.L[0] - Math.min((B.m + m0) / B.a, B.h - .14)); fl('barge1', w.L[1] - (B.m + m1) / B.a); fl('raft', over ? K.POOLS[0].floor : w.L[0] - (R.m + mr) / R.a); if (F.raft.y < K.POOLS[0].floor) { F.raft.y = K.POOLS[0].floor; F.raft.v = Math.max(0, F.raft.v); }
}
function settle(w) { w.L = K.POOLS.map(p => p.y); const B = K.BARGE, R = K.RAFT; w.fl.barge0 = { y: w.L[0] - B.m / B.a, v: 0 }; w.fl.barge1 = { y: w.L[1] - (B.m + 3 * K.IRON.m) / B.a, v: 0 }; w.fl.raft = { y: w.L[0] - R.m / R.a, v: 0 }; }
function place(w, snap) { // 把会动的东西放到新位置，记下这一步移动了多少
  const M = w.mov, put = (n, y = 0, z = 0, x = 0) => { const m = M[n]; m.dx = snap ? 0 : x - m.x; m.dy = snap ? 0 : y - m.y; m.dz = snap ? 0 : z - m.z; m.x = x; m.y = y; m.z = z; m.boxes.forEach((b, i) => { const r = m.rel[i]; b.x0 = r.x0 + x; b.x1 = r.x1 + x; b.y0 = r.y0 + y; b.y1 = r.y1 + y; b.z0 = r.z0 + z; b.z1 = r.z1 + z; }); }; put('basket', w.bal.y, w.bal.z, w.bal.x);
  put('barge0', w.fl.barge0.y); put('barge1', w.fl.barge1.y); put('raft', w.fl.raft.y); put('door', K.DOOR0.y - w.door * (K.DOOR0.h + .05)); put('cart', 0, w.cart.z); put('lift', w.lift.y); put('hatch', w.hatch > .5 ? 200 : 0);
}
export const solids = w => { const S = []; for (const m of Object.values(w.mov)) for (const b of m.boxes) S.push(b); for (const o of w.items) if (!o.held && !o.crane) S.push(o.box = { x0: o.x - o.w, x1: o.x + o.w, y0: o.y, y1: o.y + o.h, z0: o.z - o.w, z1: o.z + o.w, item: o }); return S; };
const each = function* (S) { yield* K.STATIC; yield* S; };
const free = (w, b, S, me) => { for (const s of each(S)) if (s.item !== me && hit(b, s)) return false; return true; };

function move(w, b, S, dt, me) { // 分轴移动，撞到就停；矮台阶直接走上去
  for (const [a, lo, hi] of [['x', 'x0', 'x1'], ['z', 'z0', 'z1']]) {
    const v = b['v' + a], a0 = b[a]; if (!v) continue; b[a] += v * dt;
    for (const s of each(S)) if (s.item !== me && hit(b, s)) {
      if (me === b && s.y1 - b.y <= .42 && (b.ground || b.sub > .2) && b.vy < 3) { const y = b.y; b.y = s.y1 + EPS; if (free(w, b, S, me)) continue; b.y = y; }
      { const a1 = b[a]; b[a] = a0; const was = hit(b, s); b[a] = a1; if (was) continue; }      // 本来就叠着一点（船一沉一浮会这样）：不往旁边推，等落下来自己对齐
      b[a] = v > 0 ? s[lo] - b.w - EPS : s[hi] + b.w + EPS; b['v' + a] = 0;
    }
  }
  const dy = b.vy * dt; b.y += dy; b.ground = null; let top = -1e9;
  for (const s of each(S)) if (s.item !== me && hit(b, s)) {
    if (dy <= 0 && s.y1 - b.y < Math.max(.3, -dy + .05)) { if (s.y1 > top) { top = s.y1; b.ground = s; } } else if (dy > 0) { b.y = s.y0 - b.h - EPS; b.vy = 0; }
  }
  if (b.ground) { b.landV = -b.vy; b.y = top; b.vy = 0; }
  if (b.vy <= 0) for (const i of K.ISLES) if (b.y <= i.y + EPS && b.y > i.y - 1.2 && K.onIsle(i, b.x, b.z) && b.y >= top) { b.landV = b.ground ? b.landV : -b.vy; b.y = i.y; b.vy = 0; b.ground = b.ground || i; }
}
// 热气球：一层一层升降，被那个高度的风带着走；碰到岩岛就停，落地就稳住
export const inBasket = (w, b) => { const B = w.bal, r = K.BAL.r; return Math.abs(b.x - B.x) < r && Math.abs(b.z - B.z) < r && b.y > B.y - .1 && b.y < B.y + 3; };
function balloon(w, dt) {
  const B = w.bal, p = w.p, r = K.BAL.r, on = inBasket(w, p); B.fire = Math.max(0, B.fire - dt); B.vent = Math.max(0, B.vent - dt); B.cool -= dt;
  if (!on && !B.land && (B.away += dt) > 2.5) { dock(w); return true; } if (on || B.land) B.away = 0;
  const want = clamp((K.HL[B.lv] - B.y) * .55, -2.2, 2.2); B.vy = ap(B.vy, want, 1.5 * dt); let g = -99; for (const s of K.STATIC) if (s.y1 <= B.y + .5 && s.y1 > g && B.x + r > s.x0 && B.x - r < s.x1 && B.z + r > s.z0 && B.z - r < s.z1) g = s.y1; for (const i of K.ISLES) if (i.y <= B.y + .5 && i.y > g && [[0, 0], [r, r], [-r, r], [r, -r], [-r, -r]].some(([a, c]) => K.onIsle(i, B.x + a, B.z + c))) g = i.y;
  B.y += B.vy * dt; if (B.y <= g + .001 && B.vy <= 0) { if (!B.land) emit(w, 'touch', { v: -B.vy }); B.y = g; B.vy = 0; B.land = true; } else B.land = B.y <= g + .02 && B.vy < .05;
  const [wx, wz] = B.land ? [0, 0] : K.windAt(B.y), k = 1 - Math.exp(-dt * (B.land ? 8 : .7)); B.vx += (wx * K.WV - B.vx) * k; B.vz += (wz * K.WV - B.vz) * k; B.x += B.vx * dt; B.z += B.vz * dt;
  const push = (x, z, R) => { const dx = B.x - x, dz = B.z - z, d = Math.hypot(dx, dz); if (d < R && d > .01) { const nx = dx / d, nz = dz / d, v = B.vx * nx + B.vz * nz; B.x = x + nx * R; B.z = z + nz * R; if (v < 0) { if (v < -.9 && B.cool <= 0) { emit(w, 'bump'); B.cool = 3; } B.vx -= v * nx; B.vz -= v * nz; } } };
  for (const i of K.ISLES) if (i.y > B.y + .5 && i.y < B.y + 14) push(i.x, i.z, i.r * .97 + r); if (B.y < K.TOWER.y + 14) push(K.TOWER.x, K.TOWER.z, K.TOWER.r + 3.3);
  if (B.x < -45 || B.x > 110 || B.z < -245 || B.z > -50) { emit(w, 'fall'); [p.x, p.y, p.z] = K.ROOMS[8].at; p.vx = p.vy = p.vz = 0; p.ground = null; dock(w); return true; }
  return false;
}
const beltUnder = (w, b) => { if (!b.ground || b.ground.belt === undefined) return null; const i = K.BELTS.findIndex(q => b.x >= q.x0 && b.x < q.x1 && b.z >= q.z0 && b.z < q.z1), q = K.BELTS[i < 0 ? b.ground.belt : i], s = q.lever < 0 || w.lev[q.lever] ? 1 : -1; return [q.d[0] * s * K.BV, q.d[1] * s * K.BV]; };
const emit = (w, t, o = {}) => w.ev.push({ t, ...o });
// 打捞吊车：沉在水里的铁块（连同压沉木筏的那块）。够得着的一起吸上来
export const sunk = w => w.items.filter(o => o.k === 'iron' && !o.held && !o.crane && poolOf(o.x, o.z) === 0 && o.y + o.h * .5 < w.L[0] && !onTop(w, o, 'barge0'));
const SLOT = [[], [[0, 0]], [[-.41, 0], [.41, 0]], [[-.41, .41], [0, -.41], [.41, .41]], [[-.41, -.41], [-.41, .41], [.41, -.41], [.41, .41]]];
function aim(w, L) { // 电磁铁从哪里下水：避开木筏、船和岸边
  const c = w.crane, o = L.reduce((a, b) => Math.hypot(b.x - c.x, b.z - c.z) < Math.hypot(a.x - c.x, a.z - c.z) ? b : a), top = o.y + o.h; if (o.x < .2) { const N = L.filter(q => q.x < .2), m = k => N.reduce((s, q) => s + q[k], 0) / N.length; return [clamp(m('x'), -1.9, -.55), top, clamp(m('z'), -32.8, -30.9)]; }
  const R = K.RAFT0, under = o.x > R.x0 - .2 && o.x < R.x1 + .2 && o.z > R.z0 && o.z < R.z1, low = w.fl.raft.y < K.POOLS[0].floor + .3; return under && low ? [clamp(o.x, 1, 2), top, clamp(o.z, -33.6, -32.4)] : o.z < R.z0 + .3 ? [clamp(o.x, .8, 2.2), top, -34.9] : [2.2, top, -31.25];
}
const clash = (w, x, z, r) => w.items.some(o => !o.held && !o.crane && o.y > 59.5 && Math.abs(o.x - x) < r + o.w + .05 && Math.abs(o.z - z) < r + o.w + .05);
function crane(w, dt) {
  const c = w.crane, C = K.CRANE, H = C.top; if (c.mode === 'idle') { c.on = ap(c.on, 0, dt * 3); c.v = 0; return; } c.t += dt; const x0 = c.x, y0 = c.y, z0 = c.z;
  const go = (mode, ...P) => { c.mode = mode; c.t = 0; c.path = [[c.x, c.y, c.z], ...P]; c.cum = [0]; for (let i = 1; i < c.path.length; i++) c.cum.push(c.cum[i - 1] + Math.hypot(...c.path[i].map((v, k) => v - c.path[i - 1][k]))); c.dur = Math.max(.3, c.cum.at(-1) / C.v * 1.25 + .2); }, wait = m => { c.mode = m; c.t = 0; c.path = null; };
  const rise = () => c.y < H - .05 ? [[c.x, H, c.z]] : [], next = () => { const L = sunk(w); if (!L.length) return go('rest', ...rise(), C.home); const [x, y, z] = aim(w, L); c.to = [x, y, z]; go('go', ...rise(), [x, H, z]); };
  if (c.mode === 'start') { c.miss = 0; if (sunk(w).length) next(); else { c.to = [C.home[0], w.L[0] - .9, C.home[2]]; go('go', [c.to[0], H, c.to[2]]); } }      // 水里没有铁：空着下去蘸一下水再上来，让人看懂它是干什么的
  else if (c.path) { const u = clamp(c.t / c.dur, 0, 1), s = u * u * (3 - 2 * u) * c.cum.at(-1); let i = 1; while (i < c.cum.length - 1 && c.cum[i] < s) i++; const k = clamp((s - c.cum[i - 1]) / Math.max(1e-6, c.cum[i] - c.cum[i - 1]), 0, 1), a = c.path[i - 1], b = c.path[i]; c.x = a[0] + (b[0] - a[0]) * k; c.y = a[1] + (b[1] - a[1]) * k; c.z = a[2] + (b[2] - a[2]) * k;
    if (u >= 1) { const m = c.mode; if (m === 'go') go('down', c.to); else if (m === 'down') { wait('grab'); const G_ = sunk(w).filter(o => Math.hypot(o.x - c.x, o.z - c.z) < C.R && Math.abs(o.y + o.h - c.y) < 1.8).sort((p, q) => Math.hypot(p.x - c.x, p.z - c.z) - Math.hypot(q.x - c.x, q.z - c.z)).slice(0, 4).sort((p, q) => p.x - q.x || p.z - q.z); c.got = G_.map((o, i) => ({ o, s: SLOT[G_.length][i], f: [o.x, o.y, o.z] })); for (const g of c.got) { g.o.crane = true; g.o.ground = null; g.o.vx = g.o.vy = g.o.vz = 0; } emit(w, 'grab', { n: c.got.length }); }
      else if (m === 'up') { if (c.got.length) { const r = c.got.length > 1 ? .81 : .4; c.r = r; c.site = C.sites.find(q => !clash(w, q[0], q[1], r)) || C.sites[0]; go('back', ...(c.site[0] > 1.9 && c.z < -29.4 ? [[Math.min(c.x, 1.6), H, -28.4]] : []), [c.site[0], H, c.site[1]]); } else if (++c.miss > 1) go('rest', C.home); else next(); } else if (m === 'back') wait('hold'); else if (m === 'low') wait('off'); else if (m === 'rest') { c.mode = 'idle'; c.path = null; } }
  } else if (c.mode === 'grab') { if (c.t >= .55) go('up', [c.x, H, c.z]); }
  else if (c.mode === 'hold') { const p = w.p, [x, z] = c.site; if (!(Math.abs(p.x - x) < c.r + PW + .2 && Math.abs(p.z - z) < c.r + PW + .2 && p.y > 59)) { let t = 60; for (const o of w.items) if (!o.held && !o.crane && Math.abs(o.x - x) < c.r + o.w && Math.abs(o.z - z) < c.r + o.w) t = Math.max(t, o.y + o.h); go('low', [x, t + K.IRON.h + .16, z]); } }      // 底下有人就先等着
  else if (c.mode === 'off') { if (c.got.length) { for (const g of c.got) { g.o.crane = false; g.o.vx = g.o.vy = g.o.vz = 0; } c.got = []; emit(w, 'release'); } if (c.t > .35) next(); }
  const lit = ['grab', 'up', 'back', 'hold', 'low'].includes(c.mode); c.on = ap(c.on, lit ? 1 : 0, dt * 6); c.v = Math.hypot(c.x - x0, c.y - y0, c.z - z0) / dt;
  for (const g of c.got) { const k = c.mode === 'grab' ? clamp(c.t / .5, 0, 1) ** 2 : 1, q = [c.x + g.s[0], c.y - g.o.h - .005, c.z + g.s[1]]; g.o.x = g.f[0] + (q[0] - g.f[0]) * k; g.o.y = g.f[1] + (q[1] - g.f[1]) * k; g.o.z = g.f[2] + (q[2] - g.f[2]) * k; }
}

// 面前能做什么：搬、放、拉
export function look(w) {
  const p = w.p, fx = -Math.sin(p.dir), fz = -Math.cos(p.dir); let best = null, bd = 9;
  const lv = K.LEVERS.map((l, i) => ({ t: 'lever', i, x: l.x, y: l.y, z: l.z })).concat([{ t: 'down', x: K.LIFT.lever[0], y: w.lift.y, z: K.LIFT.lever[1] }, { t: 'light', x: K.CRYSTAL.x, y: K.CRYSTAL.y, z: K.CRYSTAL.z }, { t: 'sign', x: K.SIGN.x, y: K.SIGN.y, z: K.SIGN.z }, { t: 'fish', x: K.CRANE.lever[0], y: K.CRANE.lever[1], z: K.CRANE.lever[2] }]); if (inBasket(w, p)) lv.push({ t: 'burn', x: w.bal.x + .85, y: w.bal.y, z: w.bal.z - .3 }, { t: 'vent', x: w.bal.x - .85, y: w.bal.y, z: w.bal.z - .3 });
  for (const l of lv) { const dx = l.x - p.x, dz = l.z - p.z, d = Math.hypot(dx, dz); if (d < (l.t === 'light' ? 1.7 : 1.45) && Math.abs(l.y - p.y) < 1.2 && (l.t === 'down' || l.t === 'burn' || l.t === 'vent' || dx * fx + dz * fz > (l.t === 'fish' && p.hold ? .6 : -.2) * d) && d < bd && !(l.t === 'light' && w.won) && !(l.t === 'down' && w.lift.y < K.LIFT.bot + .3) && !(l.t === 'fish' && w.crane.mode !== 'idle')) { bd = d; best = l; } }
  if (best) return best; if (p.hold) return { t: 'drop' };
  for (const o of w.items) { if (o.crane) continue; const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(Math.max(0, Math.abs(dx) - o.w), Math.max(0, Math.abs(dz) - o.w)), dd = Math.hypot(dx, dz), i = poolOf(o.x, o.z), wet = i >= 0 && o.y < w.L[i]; if (d > REACH - .3 || o.y > p.y + 1.7 || o.y < p.y - (wet ? 5.2 : 1.1)) continue; const s = dd - (dx * fx + dz * fz) / Math.max(dd, .01) * .8 - (o.y - p.y) * .15; if (dx * fx + dz * fz > -.35 * dd && s < bd) { bd = s; best = { t: 'lift', o, x: o.x, y: o.y, z: o.z }; } }
  return best;
}
// 放下的位置：面前一步，从胸口高度往下找第一个空位
export function spot(w, S) { const p = w.p, o = p.hold; if (!o) return null; const fx = -Math.sin(p.dir), fz = -Math.cos(p.dir), d = PW + o.w + .25; for (const k of [1, 1.12, .86]) for (const y of [.95, .6, .3, .05]) { const b = { x: p.x + fx * d * k, y: p.y + y, z: p.z + fz * d * k, w: o.w - .01, h: o.h }; if (free(w, b, S, o) && !(Math.abs(b.x - p.x) < b.w + PW && Math.abs(b.z - p.z) < b.w + PW)) return b; } return null; }
// 站在岸边往池子里放铁块，是往前抛出去的：落到池子中间，看得见是进了水还是进了船
export const toss = (w, s) => { const p = w.p; return w.room === 1 && p.hold && p.hold.k === 'iron' && p.y > 59.5 && poolOf(s.x, s.z) === 0 ? [-Math.sin(p.dir) * 2.2, 1.5, -Math.cos(p.dir) * 2.2] : null; };
export function land(w, S, s) { const v = toss(w, s), o = w.p.hold, h = 1 / 60; if (!v) return null; const b = { ...s, vx: v[0], vy: v[1], vz: v[2] }; for (let k = 0; k < 90; k++) { b.vy -= G * h; move(w, b, S, h, o); const i = poolOf(b.x, b.z); if (b.ground || i >= 0 && b.y + b.h * .5 < w.L[i]) return { x: b.x, z: b.z, w: b.w, gy: b.ground ? b.y : w.L[i], toss: 1 }; } return null; }
// 池底往中间、往里低：沉下去的铁都滑到敞开的那块，靠着里面的墙排开。从岸上看得见，吊车也够得着
function settleIn(w, o) {
  const x0 = -2.35, x1 = -.35, zw = K.POOLS[0].rects[0][2] + .45; if (o.x > x1 && o.z < K.POOLS[0].rects[0][2] + .3) return; let vx = o.x < x0 ? 1.5 : o.x > x1 ? -1.5 : 0, vz = o.x > -3.6 && o.z > zw ? -1.2 : 0;
  if (!vx && vz) for (const q of w.items) if (q !== o && q.k === 'iron' && !q.held && !q.crane && Math.abs(q.y - o.y) < .3 && q.z < o.z - .5 && o.z - q.z < .86 && Math.abs(q.x - o.x) < .83) { const L = q.x - .84 >= x0, R = q.x + .84 <= x1; o.go = o.go || (o.x < q.x ? L ? -1 : 1 : R ? 1 : -1); if (o.go < 0 ? L : R) vx = o.go; break; }      // 前面有一块挡着，就往旁边让
  if (!vz) o.go = 0; if (vx) o.vx = vx; if (vz) o.vz = vz;
}
const zap = w => { const p = w.p; if (p.q > .12) emit(w, 'zap', { q: p.q }); p.q = 0; };
function act(w, S) {
  const p = w.p, a = look(w); if (!a) return emit(w, 'nope');
  if (a.t === 'lever') { w.lev[a.i] = !w.lev[a.i]; return emit(w, 'lever', { i: a.i }); }
  if (a.t === 'down') { const l = w.lift; if (l.mode === 'lower') { l.mode = 'brake'; l.t = 0; } else if (l.mode === 'idle') { l.mode = 'lower'; l.t = 0; } return emit(w, 'lever', { i: 2 }); }
  if (a.t === 'burn' || a.t === 'vent') { const B = w.bal, up = a.t === 'burn'; if (up ? B.lv > 3 : B.lv < 1) return emit(w, 'nope'); B.lv += up ? 1 : -1; B[up ? 'fire' : 'vent'] = 1.6; return emit(w, a.t); }
  if (a.t === 'sign') { zap(w); w.sign = -w.sign; return emit(w, 'lever', { i: 3 }); }
  if (a.t === 'fish') { w.crane.mode = 'start'; return emit(w, 'lever', { i: 4 }); }
  if (a.t === 'light') { w.won = true; w.wonT = 0; return emit(w, 'win'); }
  if (a.t === 'drop') { const s = spot(w, S), o = p.hold; if (!s) return emit(w, 'nope'); const t = toss(w, s), v = t || [p.vx * .3, 0, p.vz * .3]; Object.assign(o, { x: s.x, y: s.y, z: s.z, vx: v[0], vy: v[1], vz: v[2], held: false, ground: null }); p.hold = null; return emit(w, 'drop', { o, toss: !!t }); }
  a.o.held = true; a.o.ground = null; p.hold = a.o; emit(w, 'lift', { o: a.o });
}

export function step(w, inp, dt = DT) {
  const p = w.p; w.t += dt; if (w.won) w.wonT += dt;
  // —— 机关 ——
  const on = K.PLATE0, over = [p, ...w.items].some(o => !o.held && Math.abs(o.x - on.x) < on.r + o.w * .5 && Math.abs(o.z - on.z) < on.r + o.w * .5 && o.y < on.y + .3 && o.y > on.y - .3); if (over !== !!w.press) { w.press = over; emit(w, over ? 'press' : 'release'); } w.plate = ap(w.plate, over ? 1 : 0, dt * 6); w.door = ap(w.door, over || w.room > 0 ? 1 : 0, dt * .9);
  crane(w, dt); water(w, dt); w.under = w.room < 3 ? sunk(w).length : 0; { const fit = w.room === 1 && w.L[0] > K.NEED[1] - .004; if (fit !== !!w.fit) { w.fit = fit; if (fit) emit(w, 'fit'); } }      // 水涨过红线
  const mag = w.items.find(o => o.k === 'mag'), mp = p.hold === mag ? { x: p.x, y: p.y + .6, z: p.z } : { x: mag.x, y: mag.y + .35, z: mag.z };
  { // 小车：磁铁在车上，就被对面的铁柱拉过去
    const c = w.cart, C = K.CART, onC = p.hold === mag ? onTop(w, p, 'cart') : onTop(w, mag, 'cart'); if (onC) c.v = Math.max(-5, c.v - (1.1 + 12 / (1 + c.z - C.far)) * dt); else c.v = ap(c.v, c.z < C.near ? 1.3 : 0, dt * 3); c.z += c.v * dt; if (c.z <= C.far) { if (c.v < -.5) emit(w, 'bump'); c.z = C.far; c.v = Math.max(0, c.v); } if (c.z >= C.near) { c.z = C.near; c.v = Math.min(0, c.v); }
  }
  { // 线圈：磁铁穿过时才有电，动得越快电越强
    const C = K.COIL, near = Math.abs(mp.z - C.z) < .85 && Math.abs(mp.y - C.y) < 1.3, phi = near ? Math.exp(-(((mp.x - C.x) / .9) ** 2)) : 0; const e = Math.min(2, Math.abs(phi - w.phi) / dt / 3.4); w.phi = phi; w.emf += (e - w.emf) * (1 - Math.exp(-dt * 40)); w.cool -= dt; w.power += (w.emf - w.power) * (1 - Math.exp(-dt * (w.emf > w.power ? 30 : 2.2)));
    if (w.emf > .3 && w.cool <= 0) { w.cool = .9; emit(w, 'pulse'); const l = w.lift; if (l.mode === 'idle' || l.mode === 'lower') { l.mode = 'pulse'; l.t = 0; } }
  }
  { // 升降机：有人踩着时，每来一次电往上顶一格，停住；没人踩只抖一下，慢慢降下来
    const l = w.lift, E = K.LIFT, occ = onTop(w, p, 'lift'), max = w.open ? E.top : E.hatch - 2.2, v0 = l.v; l.t += dt;
    if (l.mode === 'pulse') { if (l.t < (occ ? .3 : .11)) l.v = Math.min(4.8, Math.max(0, l.v) + 16 * dt); else l.v = Math.max(0, l.v - 9.6 * dt); if (l.t > .11 && l.v <= 0) l.mode = 'idle'; if (l.y >= max - EPS) { if (l.v > .5 && !w.stuck) { emit(w, 'clunk'); w.stuck = true; } l.v = 0; l.mode = 'idle'; } }
    else if (l.mode === 'lower') l.v = Math.max(-2.6, l.v - 7 * dt); else if (l.mode === 'brake') { l.v = Math.min(0, l.v + 17 * dt); if (l.v >= 0) l.mode = 'idle'; }
    else { l.idle = occ ? 0 : l.idle + dt; l.v = !occ && l.idle > .5 && l.y > E.bot && (l.y < E.top - .1 || p.y < l.y - 4) ? Math.max(-1.8, l.v - 4 * dt) : occ ? 0 : Math.min(0, l.v); }
    if (l.y + l.v * dt <= E.bot) { l.v = l.y > E.bot + .001 && l.v < -1.2 ? Math.min(0, l.v + 17 * dt) : 0; if (!l.v) { if (l.mode !== 'pulse') l.mode = 'idle'; } l.y = Math.max(E.bot, l.y); }
    // 快到底时提前刹车，刹车时人会变重
    if ((l.mode === 'lower' || l.mode === 'idle') && l.v < -.6 && l.y - E.bot < l.v * l.v / 34 + .02) l.v = Math.min(-.5, l.v + 17 * dt + 7 * dt * (l.mode === 'lower'));
    const under = p.x > E.x0 - .3 && p.x < E.x1 + .3 && p.z > E.z0 - .3 && p.z < E.z1 + .3 && p.y + PH > l.y - .3 && p.y < l.y - .2; if (l.v < 0 && under) l.v = 0;
    l.y = Math.min(max, l.y + l.v * dt); if (l.y < max - .3) w.stuck = false; l.a = (l.v - v0) / dt;
    // 硬弹簧开关：只有体重不够；加速上升的那一下会变重
    const [px, pz, pr] = E.plate, st = occ && Math.abs(p.x - px) < pr + .1 && Math.abs(p.z - pz) < pr + .1; if (st && !w.onP) w.thud = clamp(p.landV * .012, 0, .06); w.onP = st; w.thud = Math.max(0, (w.thud || 0) - dt);
    const to = st ? w.thud > 0 ? 1 : (.62 + (p.hold ? .08 : 0)) * (1 + clamp(l.a, -G, 40) / G) : 0; w.gauge += (to - w.gauge) * (1 - Math.exp(-dt / .06)); if (w.gauge >= 1 && !w.open) { w.open = true; emit(w, 'click'); } w.hatch = ap(w.hatch, w.open ? 1 : 0, dt * 1.6);
  }
  const back = balloon(w, dt), ride = !back && inBasket(w, p); place(w, back); let S = solids(w);
  // 站在会动的东西上，跟着动
  for (const b of [p, ...w.items]) { if (b.held || b.crane) continue; const m = b.ground && b.ground.mov ? w.mov[b.ground.mov] : null; if (m) { b.x += m.dx; b.y += m.dy; b.z += m.dz; } else if (b === p && ride && !b.ground) { const q = w.mov.basket; b.x += q.dx; b.y += q.dy; b.z += q.dz; } else if (b.ground && b.ground.item && !b.ground.item.held) { let g = b.ground, k = 0; while (g && g.item && k++ < 5) g = g.item.ground; if (g && g.mov) { b.x += w.mov[g.mov].dx; b.y += w.mov[g.mov].dy; b.z += w.mov[g.mov].dz; } } }
  for (const m of Object.values(w.mov)) for (const s of m.boxes) for (const b of [p, ...w.items]) if (!b.held && !b.crane && hit(b, s) && s.y1 - b.y < .6) { b.y = s.y1 + EPS; b.vy = Math.max(b.vy, 0); }
  S = solids(w);
  // —— 小人 ——
  if (inp.act) act(w, S), S = solids(w);
  const hk = p.hold ? p.hold.k : '', pi = poolOf(p.x, p.z); p.sub = pi >= 0 ? clamp((w.L[pi] - p.y) / PH, 0, 1) : 0; const wet = p.sub > .3, heavy = hk === 'iron';
  const sp = (wet ? heavy ? 1.9 : 3.1 : heavy ? 3.5 : hk ? 4.6 : 5) * (p.lift < 0 ? 1 - .72 * p.q : 1), ml = Math.hypot(inp.mx || 0, inp.mz || 0), mx = ml > 1 ? inp.mx / ml : inp.mx || 0, mz = ml > 1 ? inp.mz / ml : inp.mz || 0, bv = beltUnder(w, p) || [0, 0], acc = (p.ground ? 38 : wet ? 14 : 17) * dt;
  p.vx = ap(p.vx, mx * sp + bv[0], acc); p.vz = ap(p.vz, mz * sp + bv[1], acc); if (ml > .1) { const to = Math.atan2(-mx, -mz); let d = to - p.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); p.dir += d * (1 - Math.exp(-dt * 14)); }
  p.air = p.ground ? 0 : p.air + dt; p.jb = inp.jump ? 0 : p.jb + dt;
  if (p.jb < .13 && (p.air < .1 || wet)) {
    if (wet && !p.ground) { // 从水里爬上去：面前有不太高的边，就够得到
      let up = 0; const fx = -Math.sin(p.dir), fz = -Math.cos(p.dir); for (const s of each(S)) for (const r of [.3, .6, .95]) { const x = p.x + fx * r, z = p.z + fz * r; if (x > s.x0 - .15 && x < s.x1 + .15 && z > s.z0 - .15 && z < s.z1 + .15 && s.y1 > p.y && s.y1 <= w.L[pi] + (s.climb ? 2 : .8)) up = Math.max(up, s.y1 - p.y); }
      p.vy = heavy ? 2 : Math.sqrt(2 * G * Math.max(up + .38, .75)); p.boost = up > 0 ? .5 : 0; emit(w, 'splash', { small: 1 });
    } else { p.vy = heavy ? 4.7 : hk ? 6.6 : JUMP; emit(w, 'jump'); } p.jb = 9; p.air = 1; p.ground = null;
  }
  p.boost = Math.max(0, (p.boost || 0) - dt); const pipe = inPipe(p.x, p.z) && p.y < K.PIPE.top - .4 && p.y > K.PIPE.bot - .1;
  if (wet && !(p.boost > 0 && p.vy > 0)) { p.vy += (heavy ? -G * .45 : G * (p.sub * PH / SUB - 1)) * dt; p.vy *= Math.exp(-dt * (heavy ? 4 : 5)); } else p.vy -= G * dt;
  if (pipe && hk === 'mag' && p.vy < -1) p.vy += -p.vy * G / 2.8 * dt;         // 铜管里的磁铁：涡流把它拖住
  { // 电荷板：同性往上推，离板越近推得越狠；异性往下吸
    const D = K.PAD, h = p.y - D.y; p.lift = 0; if (p.q > .05 && Math.hypot(p.x - D.x, p.z - D.z) < D.r + .2 && h > -.2 && h < 12) {
      if (w.sign < 0) { p.lift = 1; const a = Math.min(2.1, p.q * (7.3 / (h + 1.6)) ** 2); p.vy += G * a * dt; p.vy *= Math.exp(-dt * 2.1); if (p.ground && a > 1) { p.ground = null; p.y += .02; } } else if (h < 2.6) { p.lift = -1; p.vy -= G * 2 * p.q * dt; }
    }
  }
  p.vy = Math.max(p.vy, -34); const air = !p.ground, vy = p.vy; p.landV = 0; move(w, p, S, dt, p);
  if (pi >= 0 && !heavy && !p.ground && p.y < w.L[pi] - SUB - .04 && poolOf(p.x, p.z) === pi) { const y = p.y; p.y = w.L[pi] - SUB - .04; if (free(w, p, S, p)) { if (vy < 0) p.vy = 0; } else p.y = y; }      // 不抱重物就沉不下去
  if (p.ground && p.ground.m === 'tramp' && vy < -7) { p.vy = 31.3; p.ground = null; p.air = 1; emit(w, 'boing'); } else if (p.ground && air && vy < -2) emit(w, 'land', { v: -vy });
  if (wet !== !!p.was) { p.was = wet; if (wet) emit(w, 'splash', { v: -vy }); }
  p.walk += Math.hypot(p.vx - bv[0], p.vz - bv[1]) * dt; p.pipe = pipe;
  { const g = p.ground, r = K.RUG; p.rub = 0; if (g && g.gnd) zap(w); else if (g && !g.item && Math.abs(p.y - r.y) < .05 && inR([r.x0, r.x1, r.z0, r.z1], p.x, p.z)) { p.rub = Math.hypot(p.vx, p.vz); const q = p.q; p.q = Math.min(1, p.q + p.rub * dt / 11); if (p.q >= 1 && q < 1) emit(w, 'full'); } if (p.sub > .3) p.q = 0; }
  // —— 东西 ——
  for (const o of w.items) {
    if (o.held) { o.x = p.x; o.y = p.y + .6; o.z = p.z; continue; } if (o.crane) continue; const i = poolOf(o.x, o.z), deep = i >= 0 && o.y + o.h * .5 < w.L[i]; const v = beltUnder(w, o) || [0, 0], f = (o.ground ? 14 : .4) * dt; o.vx = ap(o.vx, v[0], f); o.vz = ap(o.vz, v[1], f);
    const g = o.ground, q = o.sup; if (g && q && g.x0 !== undefined && g.belt === undefined) { const ex = o.x < q[0] ? -1 : o.x > q[1] ? 1 : 0, ez = o.z < q[2] ? -1 : o.z > q[3] ? 1 : 0;      // 重心悬在外面就滑下去；搭在两样东西中间就稳住
    if (ex) o.vx = ex * 1.3; if (ez) o.vz = ez * 1.3; }
    if (deep && i === 0 && g && g.y1 === K.POOLS[0].floor) settleIn(w, o);
    o.vy -= G * (deep ? .8 : 1) * dt; if (deep) { o.vy *= Math.exp(-dt * 4.5); if (!o.wet) emit(w, 'splash', { o, v: 6 }); } o.wet = deep; if (o.k === 'mag' && inPipe(o.x, o.z) && o.y < K.PIPE.top - .4 && o.vy < 0) o.vy += -o.vy * G / 2.8 * dt;
    const a = !o.ground, vy = o.vy; move(w, o, S, dt, o); if (o.ground && o.ground.x0 !== undefined) { const W = o.w + .03, u = o.sup = [1e9, -1e9, 1e9, -1e9]; for (const s of each(S)) if (s.item !== o && s.y1 <= o.y + .06 && s.y1 > o.y - .14 && o.x + W > s.x0 && o.x - W < s.x1 && o.z + W > s.z0 && o.z - W < s.z1) { u[0] = Math.min(u[0], s.x0); u[1] = Math.max(u[1], s.x1); u[2] = Math.min(u[2], s.z0); u[3] = Math.max(u[3], s.z1); } } else o.sup = null; if (o.ground && a && vy < -1.5) emit(w, 'thud', { o, v: -vy }); if (o.box) Object.assign(o.box, { x0: o.x - o.w, x1: o.x + o.w, y0: o.y, y1: o.y + o.h, z0: o.z - o.w, z1: o.z + o.w });
    const lim = o.room === 7 ? 44 : o.room < 3 ? 50 : w.room < 5 && !inPipe(o.x, o.z) ? 50 : 30; if (o.y < lim) { [o.x, o.y, o.z] = o.k === 'mag' && w.room >= 5 ? [2, 37.6, -78.6] : o.room === 2 ? [1.5, w.fl.barge1.y + 2.6, -40.6] : o.home; o.vx = o.vy = o.vz = 0; }
  }
  // —— 走到哪一段了；掉下去就回到刚才站稳的地方 ——
  const r = w.room, Z = p.z; if (r === 0 && Z < -23.6) w.room = 1; if (r === 1 && Z < -35.9 && p.x > .2) w.room = 2; if (r === 2 && Z < -49.6) w.room = 3; if (r === 3 && Z < -70.2 && p.y > 57) w.room = 4; if (r === 4 && p.y < 40 && Z < -77.1) w.room = 5; if (r === 5 && onTop(w, p, 'lift') && w.lift.y > K.LIFT.bot + .5) w.room = 6; if (r === 6 && Z < -90.4 && p.y > 46.8) w.room = 7; if (r === 7 && w.lift.y < 45 && onTop(w, p, 'lift')) w.room = 6; if (r === 7 && p.y > 51.3 && Z < -120.1 && p.ground) w.room = 8; if (w.room !== r) emit(w, 'room', { r: w.room });
  const bad = w.room >= 7 ? p.y < 43.5 : w.room >= 5 ? p.y < 34 : pi < 0 && !pipe && !(w.room === 4 && p.y < 40) && p.y < (w.room === 0 ? 57 : w.room < 3 ? 56.5 : 55.5);
  if (bad) { [p.x, p.y, p.z] = p.safe; p.vx = p.vy = p.vz = 0; p.ground = null; p.q = 0; if (w.room === 8 && p.z > -150) dock(w), place(w, true); emit(w, 'fall'); }
  else if (p.ground && !p.ground.mov && !p.ground.item && p.ground.belt === undefined && p.ground.m !== 'tramp' && !p.ground.gnd && !p.ground.g60) { p.st = (p.st || 0) + dt; if (p.st > .35) { p.st = 0; const g = p.ground, ok = g.r ? K.onIsle(g, p.x * 1, p.z) && Math.hypot(p.x - g.x, p.z - g.z) < K.rimOf(g, Math.atan2(p.z - g.z, p.x - g.x)) - 1 : p.x > g.x0 + .5 && p.x < g.x1 - .5 && p.z > g.z0 + .5 && p.z < g.z1 - .5; if (ok) p.safe = [p.x, p.y, p.z]; } }
  w.near = look(w);
}
