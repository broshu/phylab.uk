// Composition and resolution of forces: pure calculation, no DOM. Forces are {x, y} in N; angles are in degrees, 0° along +x, counter-clockwise positive.
(function (root) {
  'use strict';

  const RAD = Math.PI / 180;
  const EPS = 1e-9;

  function polar(mag, deg) {
    return { x: mag * Math.cos(deg * RAD), y: mag * Math.sin(deg * RAD) };
  }
  function add(a, b) { return { x: a.x + b.x, y: a.y + b.y }; }
  function sub(a, b) { return { x: a.x - b.x, y: a.y - b.y }; }
  function scale(a, k) { return { x: a.x * k, y: a.y * k }; }
  function mag(a) { return Math.hypot(a.x, a.y); }
  function angle(a) { return Math.atan2(a.y, a.x) / RAD; }
  function dot(a, b) { return a.x * b.x + a.y * b.y; }

  // Normalise an angle to (-180, 180].
  function wrap(deg) {
    let d = ((deg % 360) + 360) % 360;
    if (d > 180) d -= 360;
    return d;
  }

  // Angle between two forces, 0° to 180°.
  function between(a, b) {
    const ma = mag(a), mb = mag(b);
    if (ma < EPS || mb < EPS) return 0;
    const c = Math.max(-1, Math.min(1, dot(a, b) / (ma * mb)));
    return Math.acos(c) / RAD;
  }

  function resultant(forces) {
    return forces.reduce((s, f) => add(s, f), { x: 0, y: 0 });
  }

  // Cosine rule: F = √(F₁² + F₂² + 2F₁F₂cosθ)
  function resultantMagnitude(f1, f2, thetaDeg) {
    return Math.sqrt(Math.max(0, f1 * f1 + f2 * f2 + 2 * f1 * f2 * Math.cos(thetaDeg * RAD)));
  }

  function range2(f1, f2) {
    return { min: Math.abs(f1 - f2), max: f1 + f2 };
  }

  // Range of the resultant of three forces: the maximum is their sum; the minimum is 0 if the largest does not exceed the sum of the other two, otherwise the largest minus the other two.
  function range3(a, b, c) {
    const s = [a, b, c].sort((p, q) => q - p);
    return { min: Math.max(0, s[0] - s[1] - s[2]), max: a + b + c };
  }

  // Resolve F along two given directions: F = k₁·u₁ + k₂·u₂. k are signed components (negative means opposite to the given direction). Returns null if the directions are collinear.
  function decompose(F, dir1, dir2) {
    const u1 = polar(1, dir1), u2 = polar(1, dir2);
    const det = u1.x * u2.y - u1.y * u2.x;
    if (Math.abs(det) < 1e-6) return null;
    const k1 = (F.x * u2.y - F.y * u2.x) / det;
    const k2 = (u1.x * F.y - u1.y * F.x) / det;
    return { k1, k2, f1: scale(u1, k1), f2: scale(u2, k2) };
  }

  // Given |F|, the direction of F₁ (at α to F, 0 < α < 90°) and |F₂|, find |F₁| (only solutions with F₁ > 0).
  // Cosine rule: F₂² = F² + F₁² − 2FF₁cosα  ⇒  F₁ = F cosα ± √(F₂² − F²sin²α)
  function uniqueness(F, alphaDeg, F2) {
    const s = F * Math.sin(alphaDeg * RAD);
    const c = F * Math.cos(alphaDeg * RAD);
    const tol = 1e-6 * Math.max(1, F);
    let roots = [];
    let kase;
    if (F2 < s - tol) {
      kase = 'none';
    } else if (Math.abs(F2 - s) <= tol) {
      kase = 'tangent';
      roots = [c];
    } else {
      const d = Math.sqrt(F2 * F2 - s * s);
      roots = [c - d, c + d].filter((r) => r > tol);
      kase = roots.length === 2 ? 'two' : 'one';
    }
    return { kase, roots, Fsin: s, count: roots.length };
  }

  // Perpendicular components: each force’s components on the x′, y′ axes after rotating the axes by axisDeg.
  function components(forces, axisDeg) {
    const ux = polar(1, axisDeg), uy = polar(1, axisDeg + 90);
    const list = forces.map((f) => ({ x: dot(f, ux), y: dot(f, uy) }));
    const Fx = list.reduce((s, c) => s + c.x, 0);
    const Fy = list.reduce((s, c) => s + c.y, 0);
    return { list, Fx, Fy, F: Math.hypot(Fx, Fy), phi: Math.atan2(Fy, Fx) / RAD };
  }

  // The four classic resolve-by-effect situations; returns the sizes of the two components.
  const scenarios = {
    // Pulling a block upward at an angle: F at θ to the horizontal
    pull(F, theta) { return { a: F * Math.cos(theta * RAD), b: F * Math.sin(theta * RAD) }; },
    // Block on a slope: angle α
    incline(G, alpha) { return { a: G * Math.sin(alpha * RAD), b: G * Math.cos(alpha * RAD) }; },
    // Ball on a smooth slope held by a vertical board: presses the board with mg·tanα and the slope with mg/cosα
    ball(G, alpha) { return { a: G * Math.tan(alpha * RAD), b: G / Math.cos(alpha * RAD) }; },
    // Hung from two strings: OA at θ to the vertical, OB horizontal; component along OA G/cosθ, along OB G·tanθ
    hang(G, theta) { return { a: G / Math.cos(theta * RAD), b: G * Math.tan(theta * RAD) }; }
  };

  const api = { RAD, polar, add, sub, scale, mag, angle, dot, wrap, between, resultant, resultantMagnitude, range2, range3, decompose, uniqueness, components, scenarios };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FC = api;
})(typeof window !== 'undefined' ? window : globalThis);
