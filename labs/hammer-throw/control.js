// phylab.uk/labs/hammer-throw — from the controls to the hand (no three.js, so it can be tested on its own:
// node --test tests/).
//
// The thrower stands in the middle of the circle. The left stick (or the left on-screen stick) says where the hands
// are: pushed all the way, the hands are HAND_R from the middle of the body, in the direction the stick points on the
// screen. Circling the stick takes the hands round in a small circle, and the wire pulls the ball round in a big one;
// circling faster makes the ball go faster.
//
// The circle of the hands is tilted, low behind the thrower (+z) and high in front (−z), as real throwers swing. Then
// the ball goes up at about the tilt angle when it passes the side of the circle, which is what makes a long throw.
// A flat swing (tilt 0°) sends the ball off nearly level, so it lands after 10 to 20 m.

export const HAND_R = 0.45;        // m, the hands' circle at full stick
export const HAND_Y = 1.2;         // m, the middle of the hands' circle above the ground
import { G, MASS, WIRE, BALL_R } from "./physics.js";

export const TILT = { min: 0, max: 50, step: 5, start: 40 };   // degrees
export const DEAD = 0.18;          // stick dead zone
export const HAND_V = 12;          // m/s, the fastest the hands may move (a stick that jumps doesn't fling the ball)
export const LIFT_V = 3;           // m/s, while lifting the hammer off the ground

/** Stick [x right, y up] (each −1…1) → a point on the ground plane, for a camera turned `yaw` (0: looking towards −z). */
export function stickToGround([sx, sy], yaw) {
  let m = Math.hypot(sx, sy);
  if (m < DEAD) return [0, 0];
  const k = Math.min(1, (m - DEAD) / (1 - DEAD)) / m;
  sx *= k; sy *= k;
  // screen right = (cos yaw, −sin yaw), screen up = (−sin yaw, −cos yaw), both on the ground (x, z)
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [sx * c - sy * s, -sx * s - sy * c];
}

/** Where the hands should be for this stick: [x, y, z]. */
export function handTarget(stick, yaw, tiltDeg) {
  const [gx, gz] = stickToGround(stick, yaw);
  const x = gx * HAND_R, z = gz * HAND_R;
  // on the tilted circle: higher in front (−z), lower behind (+z)
  return [x, HAND_Y - Math.tan((tiltDeg * Math.PI) / 180) * z, z];
}

/** Move the hands from `h` towards `target`, at most `vmax` m/s for `dt` seconds. A new array. */
export function moveHand(h, target, dt, vmax = HAND_V) {
  const d = [target[0] - h[0], target[1] - h[1], target[2] - h[2]], L = Math.hypot(...d), max = vmax * dt;
  if (L <= max) return target.slice();
  return h.map((v, i) => v + (d[i] * max) / L);
}

/**
 * Like stepSwing in physics.js (the same steps), but the thrower can only pull so hard: when holding the ball on its
 * circle would need more than PULL_MAX, the hands are pulled out towards the ball instead (as a real thrower is),
 * and only PULL_MAX acts on the ball. Without this, circling the stick fast could throw far past the world record
 * (86.74 m), because the hands could pump in as much speed as they liked. Moves `hand` (an array) in place.
 * Returns the mean pull in newtons.
 */
export const PULL_MAX = 2800;    // N: with this, the best throws come out at about 80 m, near the world record
export function swingStep(s, h0, h1, dt, n = 12, out = null, hand = null) {
  const ds = dt / n;
  let pull = 0, drag = [0, 0, 0];
  for (let i = 1; i <= n; i++) {
    const f = i / n;
    const h = [0, 1, 2].map((k) => h0[k] + (h1[k] - h0[k]) * f + drag[k]);
    const prev = s.p.slice();
    s.v[1] -= G * ds;
    for (let k = 0; k < 3; k++) s.p[k] += s.v[k] * ds;
    const d = [s.p[0] - h[0], s.p[1] - h[1], s.p[2] - h[2]], L = Math.hypot(...d);
    if (L > WIRE) {
      let T = (MASS * (L - WIRE)) / (ds * ds);
      if (T > PULL_MAX) {
        // the ball moves in only as far as PULL_MAX allows; the hands are pulled out by the rest
        const inBall = (PULL_MAX * ds * ds) / MASS, outHand = L - WIRE - inBall;
        for (let k = 0; k < 3; k++) { drag[k] += (d[k] * outHand) / L; h[k] += (d[k] * outHand) / L; }
        T = PULL_MAX;
      }
      const d2 = [s.p[0] - h[0], s.p[1] - h[1], s.p[2] - h[2]], L2 = Math.hypot(...d2);
      for (let k = 0; k < 3; k++) s.p[k] = h[k] + (d2[k] * WIRE) / L2;
      pull += T;
    }
    let ground = false;
    if (s.p[1] < BALL_R) { s.p[1] = BALL_R; ground = true; }
    for (let k = 0; k < 3; k++) s.v[k] = (s.p[k] - prev[k]) / ds;
    if (ground) { const fr = Math.max(0, 1 - 0.8 * ds); s.v[0] *= fr; s.v[2] *= fr; }
    if (out && i % 3 === 0) out.push(s.p[0], s.p[1], s.p[2]);
  }
  if (hand) for (let k = 0; k < 3; k++) hand[k] = h1[k] + drag[k];
  return pull / n;
}
