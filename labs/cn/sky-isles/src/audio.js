// 声音：四段配乐预先合成好，按天色换曲；音效和环境声现场合成
import * as K from './level.js';
const SPB = 60 / 88, LOOP = 96 * SPB, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); }, hz = m => 440 * 2 ** ((m - 69) / 12);
const SCALE = [67, 69, 71, 74, 76, 79, 81, 83, 86, 88, 91];      // G 大调五声，和配乐同调
export class Sound {
  constructor() { this.muted = false; this.ctx = null; this.buf = {}; this.src = {}; this.st = 0; this.mode = 'menu'; this.sky = 0; this.bird = 3; this.foot = 0; }
  async load(onp) {
    try {
      const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C({ latencyHint: 'interactive' }); this.graph(); const r = await fetch('assets/day.m4a'), n = +r.headers.get('content-length') || 8.7e5, rd = r.body.getReader(), L = []; let k = 0; for (; ;) { const { done, value } = await rd.read(); if (done) break; L.push(value); k += value.length; onp?.(Math.min(1, k / n)); }
      const u = new Uint8Array(k); let o = 0; for (const x of L) { u.set(x, o); o += x.length; } this.buf.day = await this.ctx.decodeAudioData(u.buffer); this.rest();
    } catch (e) { console.warn('没有配乐也能玩：', e); }
  }
  async rest() { for (const n of ['dusk', 'night', 'win']) try { this.buf[n] = await this.ctx.decodeAudioData(await (await fetch(`assets/${n}.m4a`)).arrayBuffer()); } catch (e) { console.warn(e); } }
  graph() {
    const c = this.ctx, G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }; const lim = c.createDynamicsCompressor(); lim.threshold.value = -6; lim.ratio.value = 10; lim.attack.value = .003; lim.release.value = .15; lim.connect(c.destination); this.out = G(this.muted ? 0 : 1, lim); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.lp.connect(this.out); this.mg = G(.44, this.lp); this.sg = G(1, this.out); this.ag = G(1.9, this.lp);
    const n = c.sampleRate * 1.8, b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let l = 0; for (let i = 0; i < n; i++) { l += (Math.random() * 2 - 1 - l) * .55; d[i] = l * Math.exp(-i / n * 5.5); } } this.rv = c.createConvolver(); this.rv.buffer = b; const rg = G(.30, this.out); this.rv.connect(rg);
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; this.nz = nb;
    // 一直响着、只调音量的声音：风、水、滚动、电机、传送带、铜管
    this.am = {}; const loop = (k, type, f, q, g2) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = G(0, this.ag); s.buffer = this.nz; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; s.connect(fl).connect(g); s.start(0, Math.random()); this.am[k] = { g: g.gain, f: fl.frequency, s }; }, osc = (k, type, f, cut) => { const s = c.createOscillator(), s2 = c.createOscillator(), fl = c.createBiquadFilter(), g = G(0, this.ag); s.type = s2.type = type; s.frequency.value = f; s2.frequency.value = f * 1.007; fl.type = 'lowpass'; fl.frequency.value = cut; s.connect(fl); s2.connect(fl); fl.connect(g); s.start(); s2.start(); this.am[k] = { g: g.gain, f: s.frequency, f2: s2.frequency, c: fl.frequency }; };
    loop('wind', 'bandpass', 380, .8); loop('water', 'bandpass', 900, .7); loop('roll', 'lowpass', 320, .9); loop('door', 'lowpass', 190, 1.4); loop('belt', 'bandpass', 240, 1.6); osc('motor', 'sawtooth', 70, 420); osc('pipe', 'sine', 110, 900); osc('zap', 'sawtooth', 100, 1800);
  }
  wake() { this.ctx?.resume?.(); }
  mute(v) { this.muted = v; if (this.out) this.out.gain.setTargetAtTime(v ? 0 : 1, this.ctx.currentTime, .03); }
  set(k, v, f, tc = .08) { const a = this.am?.[k]; if (!a) return; const t = this.ctx.currentTime; a.g.setTargetAtTime(v, t, tc); if (f) { a.f.setTargetAtTime(f, t, tc); a.f2?.setTargetAtTime(f * 1.007, t, tc); } }
  // —— 配乐 ——
  play(n, fade = 1.6) { // 换曲：旧的淡出，新的从对应的拍子淡入
    if (this.cur === n || !this.ctx) return; const c = this.ctx, t = c.currentTime; if (!this.buf[n]) return; const old = this.src[this.cur]; if (old) { old.g.gain.cancelScheduledValues(t); old.g.gain.setTargetAtTime(0, t, fade * .4); old.s.stop(t + fade * 2.4); } this.cur = n;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf[n]; let off = .5; if (n !== 'win') { s.loop = true; s.loopStart = .5; s.loopEnd = .5 + LOOP; if (this.t0) off = .5 + ((t - this.t0) % LOOP); else { this.t0 = t; off = 0; } } else off = 0; g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime({ dusk: .62, win: .85 }[n] || 1, t + (n === 'win' ? .05 : fade)); s.connect(g).connect(this.mg); s.start(t, off); this.src[n] = { s, g };
  }
  start() { this.mode = 'play'; this.wake(); this.won = false; } menu() { this.mode = 'menu'; this.won = false; if (this.cur === 'win' || !this.cur) this.play('day', 1); }
  pause(v) { if (!this.ctx) return; const t = this.ctx.currentTime; this.lp.frequency.setTargetAtTime(v ? 420 : 20000, t, .08); if (v) for (const k in this.am) this.am[k].g.setTargetAtTime(0, t, .05); }
  // —— 每一帧：天色、脚步、环境声 ——
  update(dt, w, state) {
    if (!this.ctx || this.ctx.state !== 'running') return; const p = w.p, sky = w.sky || 0, play = state === 'play' || state === 'end'; if (w.won) { if (!this.won && this.buf.win) { this.won = true; this.play('win', .6); } else if (this.won && w.wonT > 43) this.play('night', 3); } else this.play(!this.buf.dusk || sky < .62 ? 'day' : !this.buf.night || sky < 1.24 ? 'dusk' : 'night', 3);
    const T = this.st += dt, gust = .5 + .5 * Math.sin(T * .31) * Math.sin(T * .17 + 1); this.set('wind', .035 + .05 * gust + (p.pipe ? .10 * clamp(-p.vy / 20) : 0) + (!p.ground && p.vy < -9 ? .12 : 0) + (w.bal && !w.bal.land && w.room === 8 ? .05 : 0), 300 + 260 * gust + clamp(-p.vy, 0, 25) * 22, .25); if (!play) { for (const k of ['water', 'roll', 'door', 'belt', 'motor', 'pipe', 'zap']) this.set(k, 0); return; }
    const pool = K.POOLS.reduce((m, q) => Math.min(m, ...q.rects.map(r => Math.hypot(Math.max(0, r[0] - p.x, p.x - r[1]), Math.max(0, r[2] - p.z, p.z - r[3])))), 99); const dL = Math.abs(w.L[0] - (this.L0 ?? w.L[0])) + Math.abs(w.L[1] - (this.L1 ?? w.L[1])); this.L0 = w.L[0]; this.L1 = w.L[1]; this.set('water', .045 * sm(9, 1, pool) * (.6 + .4 * Math.sin(T * 2.1) * Math.sin(T * .83)) + clamp(dL / dt * .25, 0, .12) * sm(12, 2, pool), 760 + 260 * Math.sin(T * 1.3), .12);
    this.set('roll', clamp(Math.abs(w.cart.v) * .07, 0, .32), 180 + Math.abs(w.cart.v) * 70); const dv = Math.abs(w.door - (this.dr ?? w.door)) / dt; this.dr = w.door; this.set('door', dv > .1 ? .55 : 0, 150);
    const bd = Math.hypot(Math.max(0, -2.9 - p.x, p.x - 3.9), Math.max(0, -91.4 - p.z, p.z + 84.6)), near = w.room >= 5 && p.y < 60 ? sm(14, 1, Math.hypot(bd, p.y - 37.4)) : 0; this.set('belt', .06 * near, 230 + 30 * Math.sin(T * 9)); const cv = w.room < 4 ? w.crane.v || 0 : 0; this.set('motor', w.room >= 5 ? clamp(Math.abs(w.lift.v) * .05, 0, .13) : clamp(cv * .035, 0, .12) * sm(26, 6, Math.hypot(p.x - w.crane.x, p.z - w.crane.z)), w.room >= 5 ? 62 + Math.abs(w.lift.v) * 16 : 88 + cv * 11);
    const m = w.items.find(o => o.k === 'mag'), vy = m.held ? p.vy : m.vy, inp = w.room >= 3 && Math.abs((m.held ? p.x : m.x) - K.PIPE.cx) < 1.2 && Math.abs((m.held ? p.z : m.z) - K.PIPE.cz) < 1.2 && p.y < K.PIPE.top && p.y > K.PIPE.bot + .1; this.set('pipe', inp ? .16 * clamp(-vy / 2.8) : 0, 98 + 30 * clamp(-vy / 4) + 5 * Math.sin(T * 5)); this.set('zap', near * .035 * clamp(w.emf), 100, .02);
    // 脚步：每迈一步响一声，声音看脚下是什么
    const step = Math.floor(p.walk * 4.5 / Math.PI); if (step !== this.foot) { this.foot = step; if (p.ground && Math.hypot(p.vx, p.vz) > 1) this.stepSnd(p); else if (p.sub > .3) this.noise(500, 900, .22, .05, 1.2); }
    if (p.rub > 1.5 && (this.cr = (this.cr || 0) - dt) < 0) { this.cr = .03 + Math.random() * .09; this.noise(5200 + Math.random() * 3000, 3000, .018, .05 + .05 * p.q, 1.4); } if (p.q > .3 && Math.random() < dt * 2.5 * p.q) this.noise(6500, 3500, .015, .035, 1.6);
    // 白天有鸟，入夜有虫
    if ((this.bird -= dt) < 0) { const day = sky < .8; this.bird = day ? 2.5 + Math.random() * 6 : 1.2 + Math.random() * 2.4; if (day) this.chirp(); else if (p.y < 52 || w.won) this.cricket(); }
  }
  stepSnd(p) { const g = p.ground, r = .85 + Math.random() * .3, h = p.hold && p.hold.k === 'iron' ? 1.7 : 1; if (g.r) { this.noise(1500 * r, 700, .085, .055 * h, .9); this.noise(4200 * r, 2600, .05, .020 * h, .8); } else if (g.mov && g.mov !== 'lift' && g.mov !== 'door') { this.tone(190 * r, 120, .07, .10 * h, 'sine', 0, .1); this.noise(700 * r, 400, .05, .05 * h, 1.4); } else if (g.belt !== undefined) this.noise(420 * r, 260, .06, .08 * h, 1); else if (g.m === 'iron' || g.item || g.mov === 'lift') { this.tone(520 * r, 380, .06, .045 * h, 'triangle', 0, .3); this.noise(2300 * r, 1500, .04, .04 * h, 2); } else { this.noise(1050 * r, 520, .055, .085 * h, 1.3); this.tone(130 * r, 80, .05, .06 * h); } }
  chirp() { const f = 2300 + Math.random() * 1700, n = 2 + Math.floor(Math.random() * 4), pan = Math.random() * 1.6 - .8, v = .008 + Math.random() * .014; for (let i = 0; i < n; i++) this.tone(f * (1 + (i % 2) * .16), f * (1.22 - (i % 3) * .22), .07 + Math.random() * .05, v, 'sine', i * (.11 + Math.random() * .03), 1, pan); }
  cricket() { const f = 4100 + Math.random() * 500, pan = Math.random() * 1.6 - .8; for (let i = 0; i < 5; i++) this.tone(f, f * 1.01, .028, .006, 'triangle', i * .052, .6, pan); }
  // —— 音效 ——
  tone(f0, f1, d, v, type = 'sine', at = 0, rv = .3, pan = 0) { const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(g); let e = g; if (pan) { e = c.createStereoPanner(); e.pan.value = pan; g.connect(e); } e.connect(this.sg); if (rv) { const r = c.createGain(); r.gain.value = rv; e.connect(r).connect(this.rv); } o.start(t); o.stop(t + d + .02); }
  noise(f0, f1, d, v, q = 1, type = 'bandpass', at = 0, rv = .2) { const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nz; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .005); g.gain.exponentialRampToValueAtTime(.0004, t + d); s.connect(f).connect(g); g.connect(this.sg); if (rv) { const r = c.createGain(); r.gain.value = rv; g.connect(r).connect(this.rv); } s.start(t, Math.random() * 1.8); s.stop(t + d + .02); }
  metal(f, d, v, at = 0) { for (const [k, a] of [[1, 1], [2.32, .6], [3.87, .42], [5.21, .26], [7.4, .14]]) this.tone(f * k, f * k * .995, d / Math.sqrt(k), v * a, 'sine', at, .5); this.noise(f * 5, f * 3, .03, v * 1.2, .8, 'bandpass', at); }
  chime(list, gap, v, d = 1.2) { list.forEach((i, k) => { const f = hz(SCALE[i]); this.tone(f, f, d, v, 'sine', k * gap, 1); this.tone(f * 2, f * 2, d * .6, v * .28, 'sine', k * gap, 1); this.tone(f * 4.02, f * 4, d * .16, v * .16, 'sine', k * gap, .6); }); }
  sfx(n, e = {}, w) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return; const it = e.o && e.o.k;
    if (n === 'jump') { this.noise(420, 1500, .16, .11, 1.1); this.tone(240, 430, .13, .10); }
    else if (n === 'land') { const v = clamp(e.v / 12); this.tone(150, 55, .10 + .08 * v, .08 + .3 * v); this.noise(900, 260, .08, .06 + .14 * v, .8, 'lowpass'); }
    else if (n === 'lift') { if (it === 'iron') { this.metal(210, .28, .07); this.tone(95, 150, .16, .16); } else { this.tone(330, 660, .16, .10, 'triangle'); this.metal(640, .3, .05); } }
    else if (n === 'drop') this.noise(700, 300, .09, .06);
    else if (n === 'thud') { const v = clamp(e.v / 9, .2, 1), wood = e.o.ground && e.o.ground.mov; if (it === 'iron') { this.tone(110, 40, .24, .55 * v); this.noise(420, 110, .20, .32 * v, .7, 'lowpass'); if (wood) this.tone(180, 95, .16, .24 * v, 'triangle'); else this.metal(165, .4, .08 * v); } else { this.tone(190, 90, .12, .26 * v); this.metal(520, .35, .07 * v); } }
    else if (n === 'splash') { const v = e.small ? .35 : clamp(.4 + (e.v || 0) * .07); this.noise(500, 2600, .16, .55 * v, .5); this.noise(2600, 500, .7, .42 * v, .6, 'bandpass', .05, .6); for (let i = 0; i < (e.small ? 2 : 6); i++) { const f = 320 + Math.random() * 700; this.tone(f, f * 1.7, .07, .05 * v, 'sine', .12 + Math.random() * .5, .5); } }
    else if (n === 'press') { this.tone(160, 90, .14, .3); this.noise(1300, 500, .07, .16, 1.2); this.chime([2, 4], .07, .06, .7); } else if (n === 'release') { this.tone(110, 170, .12, .22); this.noise(700, 1200, .07, .12, 1.2); }
    else if (n === 'lever') { for (let i = 0; i < 3; i++) this.noise(2600, 1700, .025, .22, 2, 'bandpass', i * .05); this.metal(330, .22, .07, .15); this.tone(130, 85, .12, .22, 'sine', .15); }
    else if (n === 'pulse') { this.noise(5200, 1800, .28, .10, 1.2, 'bandpass', 0, .6); this.tone(110, 220, .34, .12, 'sawtooth', 0, .4); this.tone(880, 1760, .22, .05, 'sine', 0, .8); }
    else if (n === 'clunk') { this.metal(140, .9, .15); this.metal(97, 1.1, .12, .02); this.tone(75, 34, .4, .34); }
    else if (n === 'grab') { this.metal(150, .8, .13); this.tone(80, 40, .3, .26); this.noise(4200, 1500, .22, .12, 1.2, 'bandpass', 0, .5); this.tone(98, 98, .5, .07, 'sawtooth', .02, .4); } else if (n === 'release') { this.tone(110, 170, .12, .18); this.noise(1600, 900, .07, .14, 1.4); this.metal(260, .3, .05); }
    else if (n === 'fit') this.chime([3, 5, 8], .10, .08, 1.5);
    else if (n === 'click') { this.noise(3600, 2000, .03, .30, 1.5); this.metal(720, .5, .10, .02); this.chime([5, 7, 9], .09, .09, 1.4); }
    else if (n === 'bump') { this.tone(90, 36, .3, .36); this.metal(150, .5, .09); }
    else if (n === 'zap') { const v = clamp(.4 + e.q * .6); this.noise(7000, 2400, .10, .55 * v, .6, 'bandpass', 0, .5); this.noise(3800, 900, .22, .28 * v, .8, 'bandpass', .015, .5); this.tone(1900, 160, .09, .22 * v, 'sawtooth', 0, .3); }
    else if (n === 'burn') { this.noise(620, 340, 1.7, .55, .6, 'lowpass', 0, .4); this.noise(1900, 900, 1.5, .16, .7, 'bandpass', .02, .4); }
    else if (n === 'vent') { this.noise(4200, 1700, 1.4, .20, .7, 'bandpass', 0, .5); }
    else if (n === 'touch') { this.tone(120, 46, .25, .4); this.noise(700, 200, .22, .3, .8, 'lowpass'); }
    else if (n === 'full') this.chime([4, 7], .06, .06, .8);
    else if (n === 'boing') { this.tone(110, 560, .42, .30, 'triangle', 0, .5); this.tone(220, 900, .30, .10, 'sine', .03, .5); }
    else if (n === 'room') { if (e.r) this.chime([0, 3, 5, 8], .11, .075, 2); }
    else if (n === 'win') { this.chime([0, 2, 4, 5, 7, 9, 10], .07, .11, 2.6); this.noise(400, 7000, 1.1, .16, .7, 'bandpass', 0, 1); }
    else if (n === 'nope') { this.tone(150, 130, .07, .16, 'triangle'); this.tone(135, 115, .08, .16, 'triangle', .09); }
    else if (n === 'fall' || n === 'reset') this.noise(2400, 240, .5, .16, .9, 'bandpass', 0, .7);
    else if (n === 'ui') this.tone(660, 990, .09, .10, 'sine', 0, .5);
  }
}
