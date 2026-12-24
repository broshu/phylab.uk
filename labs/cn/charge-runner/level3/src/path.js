// 赛道：全关和音乐锁在一起，时间用“拍”计。s 是沿赛道的米数，每拍走多少米由 MPB 决定。
export const BPM = 128, SPB = 60 / BPM, END = 344, TAIL = 520;   // END：音乐结束；TAIL：结算画面后面继续慢慢飞
export const JUMPCUT = 312;              // 冲进风暴中心、白光之后，换到日出的场景
const MPB = [[0, 3], [4, 7], [10, 15], [16, 20], [76, 21], [84, 24], [156, 25], [160, 15], [166, 19], [216, 20], [226, 27], [256, 30], [290, 34], [303, 37], [304.6, 10], [306, 6], [311, 6], [312, 13], [320, 17], [336, 15], [344, 13], [372, 5], [520, 3]];
export const mpb = b => {
  if (b <= MPB[0][0]) return MPB[0][1];
  for (let i = 1; i < MPB.length; i++) if (b < MPB[i][0]) { const [a, u] = MPB[i - 1], [c, v] = MPB[i]; return u + (v - u) * (b - a) / (c - a); }
  return MPB.at(-1)[1];
};
const RES = 32, S = new Float64Array(TAIL * RES + 1);
for (let i = 1; i < S.length; i++) S[i] = S[i - 1] + mpb((i - .5) / RES) / RES;
export const sAt = b => { const q = Math.min(Math.max(b * RES, 0), S.length - 1.0001), i = Math.floor(q); return S[i] + (S[i + 1] - S[i]) * (q - i) + (b < 0 ? b * 3 : 0); };
export const beatAt = s => { let a = 0, c = S.length - 1; if (s <= 0) return s / 3; if (s >= S[c]) return TAIL; while (c - a > 1) { const m = (a + c) >> 1; S[m] <= s ? a = m : c = m; } return (a + (s - S[a]) / (S[a + 1] - S[a])) / RES; };
export const LEN = S.at(-1);

// 转弯表：[起拍, 止拍, 左转°, 抬头°, 翻滚°, 匀速?]
const TURN = [
  [2, 9, 0, -7, 0], [9, 16, 0, 9, 0], [14, 30, -22, 0, 0], [18, 27, 0, 7, 0], [27, 38, 0, -13, 0], [30, 50, 46, 0, 0], [38, 48, 0, 8, 0], [50, 66, -44, 0, 0],
  [50, 58, 0, 6, 0], [58, 64, 0, -4, 0], [64, 74, 0, -5, 0], [66, 80, 26, 0, 0], [74, 80, 0, 1, 0],
  [80, 85, 0, -13, 0], [84, 88, 0, 13, 0], [88, 94, -9, 360, 0, 1], [94, 110, 34, 0, 0], [98, 106, 0, 5, 0], [106, 118, 0, -9, 0], [110, 128, -46, 0, 0], [118, 127, 0, 6, 0],
  [128, 135, 0, 0, 360, 1], [128, 140, 24, 0, 0], [136, 143, 0, 0, -360, 1], [130, 138, 0, 5, 0], [138, 146, 0, -7, 0], [143, 157, 30, 0, 0], [146, 156, 0, 4, 0],
  [156.5, 159.5, 0, -30, 0], [160, 166, 0, 34, 0], [160, 176, -18, 0, 0], [166, 176, 0, -4, 0], [176, 196, 30, 0, 0], [180, 190, 0, 5, 0], [192, 204, 0, -6, 0], [196, 214, -24, 0, 0], [206, 216, 0, 9, 0], [214, 224, 6, 0, 0], [216, 226, 0, -9, 0],
  [312, 312.01, 0, 0, 0], [316, 330, -14, 0, 0], [318, 326, 0, 3, 0], [326, 334, 0, -3, 0], [330, 344, 10, 0, 0]
];
const ORBIT = { b0: 236, b1: 304.4, R: 372, in0: 290 };   // 绕风暴中心盘旋上升，最后转向正中心
const D = Math.PI / 180, sm = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u), ln = u => u <= 0 ? 0 : u >= 1 ? 1 : u;
const ang = (b, k) => { let v = 0; for (const t of TURN) if (t[k]) v += t[k] * (t[5] ? ln : sm)((b - t[0]) / (t[1] - t[0])); return v * D; };

// 大致的飞行高度：赛道会被轻轻拉回这条线
const YT = [[0, 62], [30, 74], [60, 96], [80, 92], [110, 118], [140, 128], [157, 122], [166, 58], [186, 76], [206, 104], [224, 96], [236, 104]];
const yt = b => { if (b <= 0) return YT[0][1]; for (let i = 1; i < YT.length; i++) if (b < YT[i][0]) { const [a, u] = YT[i - 1], [c, v] = YT[i]; return u + (v - u) * sm((b - a) / (c - a)); } return YT.at(-1)[1]; };
const N = Math.ceil(LEN) + 60;
export const P = new Float32Array(N * 3), Q = new Float32Array(N * 9);   // 每米一个点：位置 + (右, 上, 前)
export const CORE = [0, 0, 0];
export const SUNRISE = [9000, 70, 0];
(() => {
  let x = 0, y = 62, z = 0, cut = false, orb = null, lastYaw = 0, bank = 0, base = 0;
  for (let i = 0; i < N; i++) {
    const b = beatAt(i);
    if (!cut && b >= JUMPCUT) { cut = true;[x, y, z] = SUNRISE; bank = 0; base = -ang(b, 2); lastYaw = 0; }
    let yaw = ang(b, 2) + base, pit = ang(b, 3), roll = ang(b, 4);
    if (b < ORBIT.b0 && (b < 85 || b > 96) && !(b > 156 && b < 163)) pit += Math.max(-.11, Math.min(.11, (yt(b) - y) * .0022));
    if (b >= ORBIT.b0 && b < JUMPCUT) {
      if (!orb) orb = { x: x - Math.cos(yaw) * ORBIT.R, z: z + Math.sin(yaw) * ORBIT.R };
      const rx = x - orb.x, rz = z - orb.z, r = Math.hypot(rx, rz) || 1, ps = sm((b - ORBIT.in0) / (ORBIT.b1 - ORBIT.in0)) * Math.PI / 2;
      const tx = rz / r, tz = -rx / r;                    // 逆时针（向左绕）
      const dx = tx * Math.cos(ps) - rx / r * Math.sin(ps), dz = tz * Math.cos(ps) - rz / r * Math.sin(ps);
      if (b < 305) yaw = Math.atan2(-dx, -dz); else yaw = lastYaw;
      pit = (sm((b - 236) / 8) * 6.5 + sm((b - 296) / 8) * 9 - sm((b - 304) / 3) * 11) * D; orb.r = r;
    }
    let dy = yaw - lastYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); if (i === 0) dy = 0; lastYaw = yaw;
    const loop = b > 87.5 && b < 94.5;
    bank += ((loop ? 0 : Math.max(-.62, Math.min(.62, dy * 125))) - bank) * .035;
    roll += bank;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit), cr = Math.cos(roll), sr = Math.sin(roll);
    const F = [-sy * cp, sp, -cy * cp], R0 = [cy, 0, -sy], U0 = [sy * sp, cp, cy * sp];
    const R = R0.map((v, k) => v * cr + U0[k] * sr), U = U0.map((v, k) => v * cr - R0[k] * sr);
    P.set([x, y, z], i * 3); Q.set([...R, ...U, ...F], i * 9);
    x += F[0]; y += F[1]; z += F[2];
    if (b < 311.6) { CORE[0] = x; CORE[1] = y; CORE[2] = z; }
  }
  for (let k = 0; k < 3; k++) CORE[k] += Q[Math.round(sAt(311.6)) * 9 + 6 + k] * 14.5;      // 到第 312 拍重音时，正好碰到星星表面
  if (orb) P.orbit = orb;
})();
export const ORB = P.orbit;
// 取 s 处的位置和坐标架，写进 o.p / o.r / o.u / o.f（普通数组）
export function frame(s, o = { p: [0, 0, 0], r: [0, 0, 0], u: [0, 0, 0], f: [0, 0, 0] }) {
  let q = s, ext = 0; if (q < 0) { ext = q; q = 0; }
  q = Math.min(q, N - 1.001); const i = Math.floor(q), t = q - i;
  for (let k = 0; k < 3; k++) {
    o.p[k] = P[i * 3 + k] * (1 - t) + P[i * 3 + 3 + k] * t;
    o.r[k] = Q[i * 9 + k] * (1 - t) + Q[i * 9 + 9 + k] * t; o.u[k] = Q[i * 9 + 3 + k] * (1 - t) + Q[i * 9 + 12 + k] * t; o.f[k] = Q[i * 9 + 6 + k] * (1 - t) + Q[i * 9 + 15 + k] * t;
  }
  for (const v of [o.r, o.u, o.f]) { const l = 1 / Math.hypot(v[0], v[1], v[2]); v[0] *= l; v[1] *= l; v[2] *= l; }
  if (ext) for (let k = 0; k < 3; k++) o.p[k] += o.f[k] * ext;
  return o;
}
// 镜头用：不会跨过“换场景”的断点，越界部分沿当前方向直着延伸
const CUT = sAt(JUMPCUT); export function safeFrame(s, b, o) { let q = s, e = 0; if (b < JUMPCUT && s > CUT - 2) { q = CUT - 2; e = s - q; } else if (b >= JUMPCUT && s < CUT + 2) { q = CUT + 2; e = s - q; } o = frame(q, o); if (e) for (let k = 0; k < 3; k++) o.p[k] += o.f[k] * e; return o; }
// 赛道坐标 (s, x, h) → 世界坐标
const _f = { p: [0, 0, 0], r: [0, 0, 0], u: [0, 0, 0], f: [0, 0, 0] };
export function world(s, x, h, out = [0, 0, 0]) { frame(s, _f); for (let k = 0; k < 3; k++) out[k] = _f.p[k] + _f.r[k] * x + _f.u[k] * h; return out; }
