'use strict';
// Geometry for magnetic focusing and divergence. Math coordinates: field centre O at the origin, y up, field into the page.
// A positive charge turns counter-clockwise (sign = +1), a negative charge clockwise (sign = -1).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MF = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;

  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
  const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
  const len = a => Math.hypot(a.x, a.y);
  const unit = a => mul(a, 1 / len(a));
  const left = a => ({ x: -a.y, y: a.x }); // Rotate 90° counter-clockwise
  const mod = (a, m) => ((a % m) + m) % m;

  // A particle enters the field at boundary point P in direction dir with orbit radius r; returns centre, exit point, deflection, etc.
  function arcInField(P, dir, r, R, sign) {
    const u = unit(dir);
    const C = add(P, mul(left(u), sign * r)); // Centre is on the force side of the velocity
    const d = len(C);
    // The two circles meet at P and at the exit point Q
    const a = (R * R - r * r + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, R * R - a * a));
    const base = mul(C, a / d);
    const n = left(mul(C, 1 / d));
    const q1 = add(base, mul(n, h)), q2 = add(base, mul(n, -h));
    const Q = len(sub(q1, P)) > len(sub(q2, P)) ? q1 : q2;
    const phiP = Math.atan2(P.y - C.y, P.x - C.x);
    const phiQ = Math.atan2(Q.y - C.y, Q.x - C.x);
    const sweep = sign > 0 ? mod(phiQ - phiP, TAU) : mod(phiP - phiQ, TAU);
    const vOut = mul(left(mul(sub(Q, C), 1 / r)), sign);
    return { C, P, Q, phiP, sweep, vOut, r, sign };
  }

  // Focusing: a beam parallel to +x, entry height h (|h| < R).
  function focusTrack(h, r, R, sign) {
    const P = { x: -Math.sqrt(R * R - h * h), y: h };
    return arcInField(P, { x: 1, y: 0 }, r, R, sign);
  }

  // Divergence: particles enter at boundary point S with direction angle alpha (radians from +x).
  function divergeTrack(S, alpha, r, R, sign) {
    return arcInField(S, { x: Math.cos(alpha), y: Math.sin(alpha) }, r, R, sign);
  }

  // Focus (when r = R): end of the radius perpendicular to the incoming velocity, on the force side.
  function focusPoint(R, sign) { return { x: 0, y: sign * R }; }

  // Theoretical deflection (r = R, focusing): cos θ = sign·h / R
  function focusAngle(h, R, sign) { return Math.acos(sign * h / R); }

  return { TAU, DEG, sub, add, mul, len, unit, left, arcInField, focusTrack, divergeTrack, focusPoint, focusAngle };
});
