// Falling-body animations shown inside chat messages.
// Each scene draws on a 320 × 240 logical canvas with its own fixed palette
// (like the site's other figures), so it reads the same in light and dark mode.
// Real-world scenes use g = 9.8 m/s² and air drag, slowed down so the eye can follow.

const W = 320;
const H = 240;
const G = 9.8;

const C = {
  skyTop: '#e7f0f7',
  skyBottom: '#f8fbfd',
  ground: '#9c8462',
  groundTop: '#7e9a52',
  ink: '#1d2620',
  muted: '#5d665f',
  heavy: '#5b6168',
  light: '#b9bec4',
  rope: '#8a6a3c',
  blue: '#0072B2',
  orange: '#D55E00',
  red: '#b7354a',
  glass: 'rgba(120, 170, 210, 0.9)',
  glassFill: 'rgba(200, 225, 245, 0.35)',
  coin: '#d9a520',
  coinEdge: '#9c7414',
};

/* ---------------- drawing helpers ---------------- */

function sky(ctx, groundY) {
  const g = ctx.createLinearGradient(0, 0, 0, groundY);
  g.addColorStop(0, C.skyTop);
  g.addColorStop(1, C.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, groundY);
  ctx.fillStyle = C.ground;
  ctx.fillRect(0, groundY, W, H - groundY);
  ctx.fillStyle = C.groundTop;
  ctx.fillRect(0, groundY, W, 4);
}

function stone(ctx, x, y, r, seed = 1, heavy = r > 14) {
  ctx.save();
  ctx.beginPath();
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + 0.13 * Math.sin(i * 2.3 + seed) + 0.06 * Math.cos(i * 4.1 + seed * 2);
    const px = x + Math.cos(a) * r * k;
    const py = y + Math.sin(a) * r * k * 0.82;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.2);
  const base = heavy ? C.heavy : C.light;
  g.addColorStop(0, heavy ? '#8b9198' : '#dfe2e5');
  g.addColorStop(1, base);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(29, 38, 32, 0.55)';
  ctx.stroke();
  ctx.restore();
}

function feather(ctx, x, y, angle, len = 46) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // vane
  ctx.beginPath();
  ctx.moveTo(-len / 2, 0);
  ctx.bezierCurveTo(-len * 0.2, -len * 0.26, len * 0.3, -len * 0.2, len / 2, -1);
  ctx.bezierCurveTo(len * 0.3, len * 0.16, -len * 0.2, len * 0.2, -len / 2 + 6, 1);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -len * 0.25, 0, len * 0.2);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#d9d4c7');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 80, 60, 0.45)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // barbs
  ctx.strokeStyle = 'rgba(120, 110, 90, 0.35)';
  for (let i = -3; i <= 3; i++) {
    const bx = i * len * 0.11;
    ctx.beginPath();
    ctx.moveTo(bx, 0);
    ctx.lineTo(bx + len * 0.08, -len * 0.14);
    ctx.moveTo(bx, 0);
    ctx.lineTo(bx + len * 0.07, len * 0.12);
    ctx.stroke();
  }
  // quill
  ctx.beginPath();
  ctx.moveTo(-len / 2 - 7, 1);
  ctx.lineTo(len / 2, -1);
  ctx.strokeStyle = '#8c7a5a';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

function coin(ctx, x, y, r = 9) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fillStyle = C.coinEdge;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, y - 1.5, r, r * 0.42, 0, 0, Math.PI * 2);
  const g = ctx.createLinearGradient(x - r, y, x + r, y);
  g.addColorStop(0, '#f3cf5a');
  g.addColorStop(1, C.coin);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
}

function text(ctx, s, x, y, { size = 11, color = C.ink, weight = 500, align = 'center' } = {}) {
  ctx.font = `${weight} ${size}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function tag(ctx, s, x, y) {
  ctx.font = '600 10px Inter, system-ui, sans-serif';
  const w = ctx.measureText(s).width + 12;
  ctx.fillStyle = 'rgba(29, 38, 32, 0.72)';
  roundRect(ctx, x - w, y - 12, w, 16, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.fillText(s, x - w / 2, y);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Precompute a fall with quadratic air drag: dv/dt = g (1 - (v / vt)²). */
function dragFall(height, vt) {
  const dt = 1 / 600;
  const pts = [0];
  let v = 0;
  let y = 0;
  while (y < height) {
    v += G * (1 - (v / vt) ** 2) * dt;
    y += v * dt;
    pts.push(Math.min(y, height));
  }
  return { at: (t) => pts[Math.min(pts.length - 1, Math.max(0, Math.round(t / dt)))], land: (pts.length - 1) * dt };
}

const freeFall = (height) => ({
  at: (t) => Math.min(height, 0.5 * G * t * t),
  land: Math.sqrt((2 * height) / G),
});

function clock(ctx, t, x = W - 10, y = 20) {
  text(ctx, `t = ${t.toFixed(2)} s`, x, y, { size: 11, color: C.muted, weight: 600, align: 'right' });
}

function landedNote(ctx, s, x, y, color) {
  text(ctx, s, x, y, { size: 10.5, color, weight: 600 });
}

/* ---------------- scenes ---------------- */

/** A feather-and-coin tube, with air and with the air pumped out. */
function tube() {
  const top = 46;
  const bottom = 214;
  const metres = 1.2;
  const pxm = (bottom - top - 22) / metres;
  const slow = 0.35;
  const c = freeFall(metres);
  const fa = dragFall(metres, 1.0);
  const tubes = [
    { x: 95, air: true, label: 'With air' },
    { x: 225, air: false, label: 'Air pumped out' },
  ];
  return {
    label: 'A coin and a feather in a tube with air, and in a tube with no air',
    duration: fa.land / slow + 1.4,
    draw(ctx, t) {
      const tp = t * slow;
      ctx.fillStyle = '#f4f6f8';
      ctx.fillRect(0, 0, W, H);
      clock(ctx, Math.min(tp, fa.land), W - 10, 18);
      tag(ctx, 'slow motion', 96, H - 8);
      for (const tb of tubes) {
        text(ctx, tb.label, tb.x, top - 12, { size: 11.5, weight: 700, color: tb.air ? C.ink : C.blue });
        // glass
        roundRect(ctx, tb.x - 30, top, 60, bottom - top, 14);
        ctx.fillStyle = tb.air ? 'rgba(200, 225, 245, 0.45)' : 'rgba(235, 242, 248, 0.25)';
        ctx.fill();
        ctx.strokeStyle = C.glass;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(tb.x - 22, top + 14);
        ctx.lineTo(tb.x - 22, bottom - 14);
        ctx.stroke();
        // objects
        const cy = top + 14 + c.at(tp) * pxm;
        coin(ctx, tb.x + 12, Math.min(cy, bottom - 10));
        const fall = tb.air ? fa : c;
        const fy = top + 14 + fall.at(tp) * pxm;
        const sway = tb.air ? Math.min(1, tp * 2) * 5 * Math.sin(tp * 9) : 0;
        const ang = tb.air ? -1.25 + 0.25 * Math.sin(tp * 9) : -1.45;
        feather(ctx, tb.x - 8 + sway, Math.min(fy, bottom - 22), ang, 34);
      }
    },
  };
}

/** Galileo's tower drop (the Pisa story): a heavy and a light iron ball from 56 m. */
function pisa() {
  const top = 40;
  const groundY = 206;
  const metres = 56;
  const pxm = (groundY - top - 12) / metres;
  const slow = 0.55;
  // Iron balls in air: terminal speed grows with the radius (about 191 and 105 m/s).
  const heavy = dragFall(metres, 191);
  const light = dragFall(metres, 105);
  const end = Math.max(heavy.land, light.land);
  return {
    label: 'A heavy and a light iron ball dropped from the Leaning Tower of Pisa land almost together',
    duration: end / slow + 1.6,
    draw(ctx, t) {
      const tp = t * slow;
      sky(ctx, groundY);
      // the leaning tower
      ctx.save();
      ctx.translate(78, groundY);
      ctx.rotate(0.07);
      ctx.fillStyle = '#efe9da';
      ctx.strokeStyle = 'rgba(29,38,32,0.35)';
      ctx.lineWidth = 1;
      const tw = 44;
      const th = groundY - top + 6;
      ctx.fillRect(-tw / 2, -th, tw, th);
      ctx.strokeRect(-tw / 2, -th, tw, th);
      for (let k = 1; k < 7; k++) {
        const y = -k * (th / 7);
        ctx.beginPath();
        ctx.moveTo(-tw / 2 - 3, y);
        ctx.lineTo(tw / 2 + 3, y);
        ctx.stroke();
        for (let c = -1; c <= 1; c++) {
          ctx.beginPath();
          ctx.arc(c * 13, y + th / 14, 3.2, Math.PI, 0);
          ctx.stroke();
        }
      }
      ctx.restore();
      text(ctx, 'Pisa, as the story goes', 12, 20, { align: 'left', weight: 700, size: 12 });
      clock(ctx, Math.min(tp, end));
      tag(ctx, 'slow motion', W - 10, 40);
      const lanes = [
        { x: 170, fall: heavy, r: 13, name: 'heavy ball' },
        { x: 232, fall: light, r: 6, name: 'light ball' },
      ];
      for (const lane of lanes) {
        const y = Math.min(top + lane.fall.at(tp) * pxm, groundY - lane.r);
        const g = ctx.createRadialGradient(lane.x - lane.r * 0.4, y - lane.r * 0.4, 1, lane.x, y, lane.r);
        g.addColorStop(0, '#9aa1a8');
        g.addColorStop(1, '#3d4248');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lane.x, y, lane.r, 0, Math.PI * 2);
        ctx.fill();
        if (tp >= lane.fall.land) landedNote(ctx, `${lane.name}: ${lane.fall.land.toFixed(2)} s`, lane.x, groundY + 24, '#fff');
      }
    },
  };
}

const SCENES = { pisa, tube };

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Build an animation card. It plays once when it scrolls into view and has a
 * Replay button. With reduced motion it waits for the button.
 */
export function animationCard(id) {
  const scene = SCENES[id]();
  const card = document.createElement('div');
  card.className = 'picture anim';
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', scene.label);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'replay';
  button.textContent = reduceMotion ? '▶ Play' : '↻ Replay';
  const bar = document.createElement('div');
  bar.className = 'anim-bar';
  bar.append(button);
  card.append(canvas, bar);

  const ctx = canvas.getContext('2d');
  let raf = 0;
  let started = false;

  function size() {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function frame(t) {
    ctx.clearRect(0, 0, W, H);
    scene.draw(ctx, t);
  }

  function play() {
    cancelAnimationFrame(raf);
    started = true;
    const t0 = performance.now();
    const tick = (now) => {
      // The first frame's time stamp can lie just before t0.
      const t = Math.max(0, now - t0) / 1000;
      frame(Math.min(t, scene.duration));
      if (t < scene.duration) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  size();
  frame(0);
  button.addEventListener('click', () => {
    button.textContent = '↻ Replay';
    play();
  });

  if (!reduceMotion && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !started) {
          io.disconnect();
          play();
        }
      },
      { threshold: 0.6 },
    );
    // Observe once the card is in the document.
    requestAnimationFrame(() => io.observe(card));
  }
  return card;
}
