// node --test tests/  — the controls drive the physics the way the page does.
import test from "node:test";
import assert from "node:assert/strict";
import * as P from "../physics.js";
import { handTarget, moveHand, swingStep, stickToGround, HAND_V, LIFT_V, HAND_R } from "../control.js";

test("stick up is up the screen: towards −z when the camera looks along −z, towards +x when turned 90°", () => {
  const [x, z] = stickToGround([0, 1], 0);
  assert.ok(Math.abs(x) < 1e-9 && z < -0.99);
  const [x2, z2] = stickToGround([0, 1], -Math.PI / 2);   // camera at −x looking towards +x
  assert.ok(x2 > 0.99 && Math.abs(z2) < 1e-9);
  assert.deepEqual(stickToGround([0.1, 0.05], 0), [0, 0]);   // dead zone
});

test("the hands' circle is tilted: high in front, low behind", () => {
  const front = handTarget([0, 1], 0, 40), back = handTarget([0, -1], 0, 40);
  assert.ok(front[1] > back[1] + 0.6);
  assert.ok(Math.abs(Math.hypot(front[0], front[2]) - HAND_R) < 1e-9);
});

// circle the stick at `rev` turns a second for `secs`, then let go at the best moment (as a player learns to)
function swing(rev, tilt, secs = 5, dir = 1) {
  const s = P.restingHammer(); let hand = s.handle.slice(), t = 0, best = null, held = 0;
  const dt = 1 / 60;
  for (let i = 0; i < secs * 60; i++) {
    const w = Math.min(rev, 0.4 + (rev * t) / 2.5) * 2 * Math.PI;   // speeding up over 2.5 s
    const a = dir * w * t;                                          // (phase is fine for a test)
    const h1 = moveHand(hand, handTarget([Math.cos(a), Math.sin(a)], 0, tilt), dt, held < 0.6 ? LIFT_V : HAND_V);
    const hh = h1.slice(); swingStep(s, hand, h1, dt, 12, null, hh); hand = hh; t += dt; held += dt;
    if (t > secs - 1.5) {
      const fl = P.simulateFlight(s.p, s.v), m = P.measure(fl.land, fl.net);
      if (m.inSector && (!best || m.distance > best.distance)) best = { ...m, speed: Math.hypot(...s.v) };
    }
  }
  return best;
}

test("circling the stick twice a second with a 40° tilt can throw 40 m or more", () => {
  const b = swing(2, 40);
  assert.ok(b && b.distance > 40, JSON.stringify(b));
});
test("faster circling throws further", () => {
  const slow = swing(1.2, 40), fast = swing(2.2, 40);
  assert.ok(fast.distance > slow.distance + 10, `${slow.distance} ${fast.distance}`);
});
test("a flat swing (tilt 0°) throws much shorter", () => {
  const flat = swing(2, 0), tilted = swing(2, 40);
  assert.ok(!flat || flat.distance < tilted.distance / 2, `${flat && flat.distance} ${tilted.distance}`);
});
test("circling the other way works too", () => {
  const b = swing(2, 40, 5, -1);
  assert.ok(b && b.distance > 40, JSON.stringify(b));
});

test("the thrower can only pull so hard: no throw goes much past the world record", () => {
  for (const rev of [2, 2.5, 3, 3.5, 4, 5]) {
    const b = swing(rev, 40);
    assert.ok(!b || b.distance < 95, `${rev} turns a second: ${b && b.distance}`);
  }
});
