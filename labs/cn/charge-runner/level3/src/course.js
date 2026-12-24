// 关卡编排：按音乐的拍子排。正电 = 红(+1)，负电 = 蓝(−1)。能量门要带相反的电荷才能过。
import { create, step, flip, jump, modeAt, TOP } from './sim.js';
const R = 1, B = -1;
export const ACTS = [
  { b: 4, n: '壹', t: '云海' }, { b: 80, n: '贰', t: '雷暴' }, { b: 160, n: '叁', t: '巨鲸' }, { b: 224, n: '肆', t: '风眼' }, { b: 314, n: '终', t: '破晓' }];
export const CHECK = [8, 34, 56, 80, 95, 112, 128, 144, 160, 176, 192, 208, 224, 248, 264, 284];   // 失败后倒回最近的一个（再往前 4 拍）
export const HINTS = [
  [16.5, 21, '← →', '滑行'], [24.5, 28.2, '↑', '跳'], [29.5, 34, '', '异性相吸'], [36.6, 40.2, '空格', '换电荷'], [61.2, 64.2, '', '同性相斥'],
  [93.5, 100, '空格', '贴着天花板跑'], [162, 170, '空格', '磁场里　正电向右　负电向左'], [304.8, 309.6, '空格', '变成负电，飞向它']];

export function build() {
  const obj = [], gaps = [], modes = [], need = [], xs = [[0, 0]], jumps = [];
  const add = (t, b, o = {}) => (obj.push({ t, b, ...o }), obj.at(-1));
  const want = (b, q, end = b) => need.push({ b, q, end });
  const gate = (b, q) => { add('gate', b, { q, x0: -6, x1: 6 }); want(b, -q); };
  // 左右两扇不同色的门：side 指最佳路线走哪边
  const half = (b, ql, qr, side) => { add('gate', b, { q: ql, x0: -6, x1: 0 }); add('gate', b, { q: qr, x0: 0, x1: 6 }); want(b, -(side < 0 ? ql : qr)); xs.push([b, side * 3]); };
  const bar = (b, x0 = -6, x1 = 6) => { add('bar', b, { x0, x1 }); if (x1 - x0 > 9) jumps.push(b - .74); };
  const spike = (b, x, r = 1.25) => add('spike', b, { x, r });
  const strike = (b, x) => add('strike', b, { x });
  const pad = (b, q, len = 2.5, k = 1) => { add('pad', b, { q, x0: -5, x1: 5, k }); want(b, q); gaps.push({ b0: b + .35, b1: b + len }); };
  const gap = (b0, b1) => { gaps.push({ b0, b1 }); jumps.push(b0 - .14); };
  const x = (...a) => { for (let i = 0; i < a.length; i += 2) xs.push([a[i], a[i + 1]]); };
  const cap = (b0, b1, floor, pat) => { // pat: [[拍, 侧, 长度]...]，侧 0 = 地板有障碍，1 = 天花板有障碍
    modes.push({ t: 'cap', b0, b1, floor });
    for (const [b, side, len = .3] of pat) { add('block', b, { side, b1: b + len }); want(b, side ? -floor : floor, b + len); }
  };

  // —— 壹 云海：学会滑、跳、换电荷、弹射 ——
  x(12, 0, 17, -3.4, 20, 3.4, 23, -3, 26, 0);
  bar(28); gate(32, B); gate(36, B); gate(40, R); gate(44, B); gate(48, R);
  x(48, 0, 50, 3, 51.5, 0); bar(52); half(54, R, B, -1); gate(56, B); gate(58, R); x(58, 0); bar(60); gate(62, B);
  pad(64, R, 2.55); gate(69, R); pad(70, B, 2.55); x(73.4, 0, 75, 3.2); spike(75, 0); spike(75, -3.4); x(76.5, -3); spike(76.5, 2.6); spike(76.5, -.4, .9); x(78, 0); gate(78, B);
  // —— 贰 雷暴 ——
  x(81, 0, 82, 3.2, 83, -3.2, 84, 0, 85, 3.2, 86, -3.2, 87.4, 0);
  strike(82, -1.5); strike(82, -4.6); strike(83, 1.5); strike(83, 4.6); strike(84, -3.4); strike(84, 3.4); strike(85, -1.5); strike(85, -4.6); strike(86, 1.5); strike(86, 4.6);
  gate(89, R); gate(91, B); gate(93, R);
  cap(95, 128, B, [[100, 0, .5], [104, 1, .5], [107, 0], [109, 1], [111, 0], [113, 1], [115, 0], [116.5, 1], [118, 0], [119.5, 1], [121, 0], [122, 1], [123, 0], [124.5, 1], [126, 0]]);
  gate(130, B); gate(132, R); gate(133, B); gate(134, R); half(136, B, R, 1); gate(137.5, B); half(139, R, B, -1); gate(140.5, R); x(141, 0); bar(142); 
  cap(144, 157, R, [[146, 1], [147, 0], [148, 1], [149, 0], [150.5, 1, .8], [152, 0], [153, 1], [154, 0], [155, 1]]);
  // —— 叁 巨鲸：没有赛道，在磁场里滑翔 ——
  modes.push({ t: 'fly', b0: 159, b1: 223 });
  const swing = [165.5, 169, 173, 177, 181, 184.5, 187.5, 190.5, 193.5, 197, 200.5, 203, 205, 207.5, 210, 212, 214, 216.5, 220];
  // —— 肆 风眼 ——
  gate(226, B); gate(228, R); gate(230, R); gate(231, B); gate(232, R); gate(234, B); x(224, 0, 235, 0);
  x(238, 3); spike(238, -3.2, 1.6); spike(238, 0); gate(239, R); x(240, -3); spike(240, 3.2, 1.6); spike(240, 0); gate(241, B); x(242, 0); bar(243); gate(244, R); gate(246, B); gate(247, R); 
  pad(248, B, 2.5); gate(252, B); gate(253, R); half(254, R, B, 1); half(255, B, R, 1); half(256, R, B, -1); x(257.5, 0); bar(258); gate(259, R); bar(260); gate(261, B); gate(262, R); gate(263, B);
  x(265, -3.2, 266, 3.2, 267, 0, 268, 3.2, 269, -3.2, 270, 0);
  strike(265, 1.4); strike(265, 4.6); strike(266, -1.4); strike(266, -4.6); strike(267, 3.6); strike(267, -3.6); strike(268, -1.4); strike(268, -4.6); strike(269, 1.4); strike(269, 4.6);
  gate(271, R); gate(272, B); gate(273, B); gate(274, R); gate(275, B); pad(276, R, 2.4); gate(279, B); pad(280, B, 2.4); gate(283, R);
  half(284, B, R, -1); half(285, B, R, 1); half(286, R, B, 1); half(287, R, B, -1); x(288.4, 0); bar(289); gate(290, B); bar(291); gate(292, R);
  gate(293, B); gate(294, R); gate(295, R); gate(296, B); gate(297, R); gate(298, B); gate(299, R); gate(300, B); gate(301, R); gate(302, B); x(303, 0); want(308, B);      // 出赛道时是正电，被同号的风暴中心推着，换成负电才能冲进去
  modes.push({ t: 'final', b0: 304, b1: 999 });

  // 最佳路线：每次换电荷放在两个要求中间（走廊里要早一点，给飞过去留时间）
  need.sort((a, b) => a.b - b.b);
  const flips = []; let q = 1, last = 0;
  for (const n of need) {
    if (n.q !== q) { const cp = modes.find(m => m.t === 'cap' && n.b >= m.b0 && n.b < m.b1), lead = cp ? .6 : Math.min(1, (n.b - last) * .5); flips.push(Math.max(n.b - lead, last + .02)); q = n.q; }
    last = n.end;
  }
  // 进入磁场时固定为正电，之后按 swing 摆动，出来时回到第一扇门需要的电荷
  const fl = flips.filter(b => b < 159 || b > 223); const at159 = fl.filter(b => b < 159).length % 2 ? -1 : 1;
  const mid = (at159 < 0 ? [161] : []).concat(swing); let e = mid.length % 2 ? -at159 : at159;
  const first = need.find(n => n.b > 223).q; const tail = fl.filter(b => b > 223); const planned = first * (tail.length && tail[0] < need.find(n => n.b > 223).b ? -1 : 1);
  if (e !== planned) mid.push(222);
  const F = [...fl.filter(b => b < 159), ...mid, ...tail].sort((a, b) => a - b);
  xs.sort((a, b) => a[0] - b[0]); jumps.sort((a, b) => a - b);

  const course = { obj, gaps, modes, road: { t: 'road' }, safe: b => b < 8 || b > 303.6, flips: F, xs, jumps };
  const finish = () => { obj.sort((a, b) => a.b - b.b); obj.forEach((o, i) => o.i = i); };
  finish();
  // 先让机器人跑一遍，把它的轨迹记下来，火花和圆环就放在这条线上
  const line = ride(course, .125);
  const busy = b => obj.some(o => o.t !== 'pad' && o.t !== 'ring' && Math.abs(o.b - b) < .3 && o.t !== 'block');
  for (let b = 10; b < 303; b += .5) {
    const p = line[Math.round(b / .125)]; if (!p || busy(b)) continue;
    if (b > 159 && b < 165) continue;
    const m = modeAt(course, b), step = b < 80 || m.t === 'fly' ? 1 : .5; if (b % step) continue;
    if (m.t === 'fly' && b % 4 === 0) { add('ring', b, { x: p.x, h: p.h, r: 3.4 }); continue; }
    add('spark', b, { x: p.x, h: Math.max(0, p.h), q: b < 29 ? 0 : -p.q });
  }
  finish();
  course.line = line; course.total = obj.filter(o => o.t === 'spark').length; course.rings = obj.filter(o => o.t === 'ring').length; course.gates = need.length;
  return course;
}
// 机器人：照最佳路线操作。err 是操作误差（拍），用来检验容错
export function pilot(course, err = 0, rnd = Math.random) {
  let fi = 0, ji = 0; const j = () => (rnd() - .5) * 2 * err, ft = course.flips.map(b => b + j()), jt = course.jumps.map(b => b + j());
  return {
    seek(b) { fi = ft.findIndex(v => v >= b); if (fi < 0) fi = ft.length; ji = jt.findIndex(v => v >= b); if (ji < 0) ji = jt.length; },
    drive(g, inp) {
      while (fi < ft.length && ft[fi] <= g.b) { flip(g); fi++; }
      while (ji < jt.length && jt[ji] <= g.b) { jump(g); ji++; }
      const X = course.xs; let k = 1; while (k < X.length && X[k][0] < g.b + .55) k++;
      const a = X[k - 1], c = X[Math.min(k, X.length - 1)], u = c[0] > a[0] ? Math.min(1, Math.max(0, (g.b + .55 - a[0]) / (c[0] - a[0]))) : 1, tx = a[1] + (c[1] - a[1]) * u;
      const d = tx - g.x - g.vx * .05; inp.left = inp.right = false; inp.ax = Math.abs(d) < .06 ? 0 : Math.max(-1, Math.min(1, d * .9));
    }
  };
}
function ride(course, res) {
  const g = create(course, 0), bot = pilot(course), inp = {}, out = []; let k = 0;
  while (g.b < 344) { bot.drive(g, inp); step(g, inp); g.dead = false; g.hp = 5; while (g.b >= k * res) { out[k] = { x: g.x, h: g.h, q: g.q, side: g.side }; k++; } g.ev.length = 0; }
  return out;
}
