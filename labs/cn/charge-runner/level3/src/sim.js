// 规则模拟：只算玩法，不碰画面。时间单位是拍（b），位置用赛道坐标（x 横向，h 高度，单位米）。
import { SPB } from './path.js';
export const HC = 9.2, TOP = HC - 1.7;        // 电容走廊：两块极板的距离；小人贴着天花板时脚下的高度
const G = 52, JUMP = 18.3, LAUNCH = 36.6, PULL = 175, XM = 5, VX = 21;
export const HP = 5, FLYX = 24, FA = 50, FC = 1.9;   // 磁场里的横向加速度和阻力
const STEP = 1 / 240 / SPB;                    // 每步 1/240 秒

export function create(course, from = 0) {
  const g = { c: course, b: from, x: 0, vx: 0, h: 0, vh: 0, q: 1, hp: HP, inv: 0, combo: 0, best: 0, score: 0, sparks: 0, gates: 0, hits: 0, perfect: 0, ground: true, side: 0, dead: false, fin: false, dash: 0,
    ev: [], hist: [], wait: [], i: 0, flipAt: -9, res: null, landV: 0 };
  g.i = course.obj.findIndex(o => o.b >= from - .01); if (g.i < 0) g.i = course.obj.length;
  g.state = new Uint8Array(course.obj.length);   // 0 未到 1 通过/收集 2 撞上/错过
  return g;
}
// 从中途开始：按最佳路线的状态放好
export function resume(course, at) {
  const g = create(course, at), p = course.line[Math.round(at / .125)]; if (!at || !p) return g;
  const m = modeAt(course, at); g.q = p.q; g.x = p.x; g.side = p.side; if (m.t !== 'road') g.h = p.h; if (m.t === 'cap') g.ground = p.h < .01 || p.h >= TOP - .01; return g;
}
const emit = (g, t, o) => g.ev.push({ t, b: g.b, ...o });
export function modeAt(c, b) { for (const m of c.modes) if (b >= m.b0 && b < m.b1) return m; return c.road; }
export const holeAt = (c, b) => { for (const p of c.gaps) if (b > p.b0 && b < p.b1) return p; return null; };

export function flip(g, to) {
  if (g.dead || g.dash || (to && to === g.q)) return;
  g.q = -g.q; g.flipAt = g.b; emit(g, 'flip', { q: g.q });
}
export function jump(g) {
  const m = modeAt(g.c, g.b);
  if (g.dead || !g.ground || m.t !== 'road' || g.res) return false;
  g.vh = JUMP; g.ground = false; emit(g, 'jump'); return true;
}
function hit(g, o, why) {
  if (g.inv > 0 || g.dead || g.c.safe(g.b)) return;
  g.hp--; g.hits++; g.combo = 0; g.inv = 1.15; emit(g, 'hit', { o, why });
  if (g.hp <= 0) { g.dead = true; emit(g, 'dead'); }
}
function good(g, n) { g.combo += n; g.best = Math.max(g.best, g.combo); if (Math.floor(g.combo / 40) > Math.floor((g.combo - n) / 40) && g.hp < HP) { g.hp++; emit(g, 'heal'); } }
export const mult = g => Math.min(8, 1 + Math.floor(g.combo / 20));

// 判定：给前后各一点宽容，窗口里只要有一刻满足就算过
const WIN = { gate: .16, bar: .11, spike: .06, strike: .06, pad: 0, block: 0, spark: 0, ring: .05 };
const OK = {
  gate: (o, q) => q.x < o.x0 - .1 || q.x > o.x1 + .1 || q.q === -o.q,
  bar: (o, q) => q.x < o.x0 - .5 || q.x > o.x1 + .5 || q.h > 1.0,
  spike: (o, q) => Math.abs(q.x - o.x) > o.r + .35 || q.h > 3.2,
  strike: (o, q) => Math.abs(q.x - o.x) > 1.9 || q.h > 5,
  ring: (o, q) => Math.hypot(q.x - o.x, (q.h - o.h) * .6) < o.r + 1
};
function settle(g, o, ok) {
  g.state[o.i] = ok ? 1 : 2;
  if (o.t === 'ring') { if (ok) { g.score += 150 * mult(g); good(g, 5); } emit(g, ok ? 'ring' : 'ringmiss', { o }); return; }
  if (!ok) return hit(g, o, o.t);
  if (o.t === 'gate') {
    if (g.x < o.x0 || g.x > o.x1) return;
    const d = (o.b - g.flipAt), p = d > -.05 && d < .4; if (p) { g.perfect++; g.score += 100; }
    g.gates++; g.score += 100 * mult(g); good(g, 3); emit(g, 'gate', { o, p });
  } else { g.score += 20 * mult(g); emit(g, 'dodge', { o }); }
}
export function step(g, inp) {
  const c = g.c, h = STEP, dt = h * SPB, m = modeAt(c, g.b);
  g.b += h; g.inv = Math.max(0, g.inv - dt);
  const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0) || (inp.ax || 0);
  // 横向
  if (m.t === 'fly' && g.b < m.b0 + 5) {            // 掉进云里、被磁场接住的那几拍，还不能控制
    g.x += (0 - g.x) * Math.min(1, dt * 2.5); g.vx = 0; g.h += (0 - g.h) * Math.min(1, dt * 3); g.vh = 0; g.ground = false;
  } else if (m.t === 'fly') {
    const wall = Math.abs(g.x) > FLYX ? (Math.abs(g.x) - FLYX) * 14 * Math.sign(g.x) : 0;
    g.vx += (g.q * FA - g.vx * FC - wall) * dt; g.x += g.vx * dt; g.h += (0 - g.h) * Math.min(1, dt * 3); g.vh = 0; g.ground = false;
  } else if (m.t === 'final') {
    if (!g.fin) { g.fin = true; if (g.q < 0) flip(g, 1); }
    if (!g.dash && g.b > 309.4 && g.q > 0) { g.late = true; flip(g, -1); }
    if (!g.dash && g.q < 0) { g.dash = g.b; if (!g.late) g.score += 1000; emit(g, 'dash', { late: !!g.late }); }
    const k = g.dash ? 5 : 2.2, tx = g.dash ? 0 : .8 * Math.sin(g.b * 1.9), th = g.dash ? 0 : .8 * Math.sin(g.b * Math.PI);   // 没换电荷之前被推得晃来晃去
    g.x += (tx - g.x) * Math.min(1, dt * k); g.vx = 0; g.h += (th - g.h) * Math.min(1, dt * k); g.vh = 0; g.ground = false;
  } else {
    if (dir) g.vx += Math.max(-1, Math.min(1, dir)) * 190 * dt; else g.vx *= Math.exp(-15 * dt);
    if (dir && Math.sign(dir) !== Math.sign(g.vx)) g.vx *= Math.exp(-12 * dt);
    g.vx = Math.max(-VX, Math.min(VX, g.vx)); g.x += g.vx * dt;
    if (Math.abs(g.x) > XM) { g.x = Math.sign(g.x) * XM; g.vx = 0; }
    // 竖向
    const was = g.ground;
    if (g.res) { const r = g.res, u = (g.b - r.b0) / (r.b1 - r.b0); g.h = r.h * (1 - u) + 14 * u * (1 - u) + 0; g.ground = false; g.vh = 0; if (u >= 1) { g.res = null; g.h = Math.max(0, g.h); } }
    else if (m.t === 'cap') {
      const up = g.q === m.floor;                      // 和地板同号 → 被推上天花板
      g.vh += (up ? PULL : -PULL) * dt; g.h += g.vh * dt; g.ground = false;
      if (g.h <= 0) { g.h = 0; g.landV = -g.vh; g.vh = 0; g.ground = true; g.side = 0; } else if (g.h >= TOP) { g.h = TOP; g.landV = g.vh; g.vh = 0; g.ground = true; g.side = 1; }
    } else {
      const hole = holeAt(c, g.b);
      if (g.ground && (hole || g.h > .01)) g.ground = false;      // 走廊结束时人在天花板上，也要落下来
      if (!g.ground) {
        g.vh -= G * dt; g.h += g.vh * dt;
        if (g.h <= 0 && !hole && g.h > -1.2) { g.h = 0; g.landV = -g.vh; g.vh = 0; g.ground = true; }
        else if (g.h < -2.5) { const e = hole || { b1: g.b + .4 }; g.inv = 0; hit(g, hole, 'fall'); g.inv = 1.6; g.res = { b0: g.b, b1: Math.max(e.b1 + .45, g.b + 1), h: g.h }; emit(g, 'rescue'); }
      }
      g.side = 0;
    }
    if (g.ground && !was) emit(g, 'land', { v: g.landV, side: g.side });
  }
  g.hist.push({ b: g.b, x: g.x, h: g.h, q: g.q }); if (g.hist.length > 60) g.hist.shift();
  // 到点的物体
  while (g.i < c.obj.length && c.obj[g.i].b <= g.b) {
    const o = c.obj[g.i++];
    if (g.dead) continue;
    if (o.t === 'spark') g.wait.push({ o, to: o.b + .12 });
    else if (o.t === 'pad') {
      if (g.ground && g.x > o.x0 - .4 && g.x < o.x1 + .4 && !g.res) {
        if (g.q === o.q) { g.vh = LAUNCH * (o.k || 1); g.ground = false; g.state[o.i] = 1; g.score += 100 * mult(g); good(g, 3); emit(g, 'launch', { o }); } else { g.state[o.i] = 2; emit(g, 'stick', { o }); }
      }
    } else if (o.t === 'block') g.wait.push({ o, to: o.b1, in: 0 });
    else if (o.t === 'star') g.wait.push({ o, to: o.b });
    else g.wait.push({ o, to: o.b + WIN[o.t] });
  }
  for (let k = g.wait.length - 1; k >= 0; k--) {
    const w = g.wait[k], o = w.o; let fin = false;
    if (g.dead) break;
    if (o.t === 'spark') {
      const near = Math.abs(g.x - o.x) < 3.4 && Math.abs(g.h - o.h) < 3.6;
      if (near && (o.q === 0 || g.q === -o.q)) { g.sparks++; g.score += 10 * mult(g); good(g, 1); g.state[o.i] = 1; emit(g, 'spark', { o }); fin = true; }
      else if (g.b >= w.to) { g.state[o.i] = 2; if (near) emit(g, 'repel', { o }); fin = true; }
    } else if (o.t === 'block') {
      const inside = o.side ? g.h > TOP - 3.2 : g.h < 3.2; if (inside && g.b > o.b + .04 && g.b < o.b1 - .04) w.in += dt;
      if (w.in > .035) { g.state[o.i] = 2; hit(g, o, 'block'); fin = true; } else if (g.b >= w.to) { settle(g, o, true); fin = true; }
    } else {
      const ok = OK[o.t]; let y = false; for (const q of g.hist) if (q.b >= o.b - WIN[o.t] && ok(o, q)) { y = true; break; }
      if (y) { settle(g, o, true); fin = true; } else if (g.b >= w.to) { settle(g, o, false); fin = true; }
    }
    if (fin) g.wait.splice(k, 1);
  }
}
export function advance(g, b, inp) { let n = 0; while (g.b + STEP <= b && !g.dead && n++ < 4000) step(g, inp); }
