// phylab.uk/labs/hammer-throw — the page: an Xbox controller (or a touchscreen) swings the hammer in a 3D stadium.
//
// The physics and the stadium are copied from vr.phylab.uk (physics.js, scene.js); only the controls are new
// (control.js, input.js). While the hammer is held the camera looks down on the circle, and the left stick says where
// the hands are on the screen, so circling the stick takes the hands, and the ball, round. On the release the ball
// keeps going the way it was moving (the tangent), and only gravity acts on it: the camera watches the flight from the
// side, then looks down from above, where the flight is a straight line going off along the tangent. Every throw's
// line stays on the field (Y or "Clear" removes them).
import * as THREE from "./vendor/three.min.js";
import * as P from "./physics.js";
import { buildStadium, makeHammer } from "./scene.js";
import { TILT, HAND_V, LIFT_V, handTarget, moveHand, swingStep } from "./control.js";
import { makeInput } from "./input.js";

const MIN_SPEED = 5;              // m/s: let go slower than this and it doesn't count as a throw
const TRAIL_S = 1.2;              // s of the ball's path shown while swinging
const KEEP = 20;                  // throws kept on the field
const VIEW_SPEED = 1.6;           // rad/s at full right stick
const FOV = 50;
const deg = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const angleTo = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };

export function start(root) {
  const canvas = root.querySelector(".stage canvas");
  const $ = (s) => root.querySelector(s);
  const speedEl = $(".speed"), tiltEl = $(".tilt"), resultEl = $(".result"), msgEl = $(".msg");
  const input = makeInput(root);

  // ---------- the 3D scene ----------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xbfd6ec);
  scene.add(new THREE.HemisphereLight(0xeaf3ff, 0x6b6a5c, 1.7));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.6); sun.position.set(-20, 80, 30); scene.add(sun);
  const stadium = buildStadium();
  scene.add(stadium.group);
  // the top edge of the net, so the net shows from above too
  {
    const span = 2 * Math.PI - 2 * P.CAGE_OPEN, pts = [];
    for (let i = 0; i <= 64; i++) { const th = Math.PI + P.CAGE_OPEN + (span * i) / 64; pts.push(new THREE.Vector3(P.CAGE_R * Math.sin(th), P.CAGE_H, P.CAGE_R * Math.cos(th))); }
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, 0.05, 6, false), new THREE.MeshLambertMaterial({ color: 0xb4b9c0 })));
  }
  const athlete = makeAthlete();
  const hammer = makeHammer();
  scene.add(athlete.group, hammer.group);
  const cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 2500);

  function layout() {
    const w = window.innerWidth || 1, h = window.innerHeight || 1;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  window.addEventListener("resize", layout); layout();

  // ---------- the lines: the ball's path while swinging, and each throw's flight ----------
  const trailMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  const flyMat = new THREE.MeshBasicMaterial({ color: 0xffd24a });
  const oldFlyMat = new THREE.MeshBasicMaterial({ color: 0xff9d3a, transparent: true, opacity: 0.55 });
  const relMat = new THREE.MeshBasicMaterial({ color: 0xe8413a });
  const tube = (pts, r, mat, radial = 6) => pts.length < 2 ? null
    : new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), Math.max(2, pts.length - 1), r, radial, false), mat);
  let trailMesh = null;
  const trail = [];                  // [t, x, y, z] while swinging
  function drawTrail(now) {
    while (trail.length && now - trail[0][0] > TRAIL_S) trail.shift();
    if (trailMesh) { scene.remove(trailMesh); trailMesh.geometry.dispose(); trailMesh = null; }
    const pts = [];
    for (let i = 0; i < trail.length; i += 2) pts.push(trail[i].slice(1));
    trailMesh = tube(pts, 0.025, trailMat, 5);
    if (trailMesh) scene.add(trailMesh);
  }
  function label(text, color = "#ffd24a") {
    const c = document.createElement("canvas"); c.width = 256; c.height = 96;
    const g = c.getContext("2d");
    g.fillStyle = "rgba(20,24,27,0.8)"; g.beginPath(); g.roundRect(4, 14, 248, 68, 14); g.fill();
    g.fillStyle = color; g.font = "bold 46px Arial, Helvetica, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(text, 128, 50);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false }));
    s.renderOrder = 10; s.userData.k = 0.045;    // height on screen: about this share of the distance to the camera
    return s;
  }
  const throws = [];                 // { group, flight, spin, labelSprite }
  function clearThrows() {
    for (const t of throws) { scene.remove(t.group); t.group.traverse((o) => { o.geometry?.dispose(); if (o.isSprite) o.material.map.dispose(); }); }
    throws.length = 0;
  }

  // ---------- the throw ----------
  let tilt = TILT.start;
  let state = "ready";               // ready (hammer on the ground) · held · flight · landed
  let s = P.restingHammer();         // the ball: p, v (and the handle where it lies)
  let hand = s.handle.slice(), heldFor = 0, rel = null, flyT = 0, lastResult = "";
  function newHammer() {
    s = P.restingHammer(); hand = s.handle.slice(); state = "ready"; rel = null; trail.length = 0; drawTrail(0);
    off.yaw = off.pitch = 0;
  }
  function release(now) {
    const p = s.p.slice(), v = s.v.slice(), speed = Math.hypot(...v);
    const fl = P.simulateFlight(p, v);
    const m = P.measure(fl.land, fl.net);
    const counts = speed >= MIN_SPEED;
    let text, color = "#ffd24a";
    if (fl.net) { text = "Net"; color = "#ff8c82"; }
    else if (Math.hypot(fl.land[0], fl.land[2]) <= P.CIRCLE_R) { text = "In the circle"; color = "#ff8c82"; }
    else if (!m.inSector) { text = `${m.distance.toFixed(1)} m · out`; color = "#ff8c82"; }
    else text = `${m.distance.toFixed(1)} m`;
    rel = { p, v, speed, path: fl.path, land: fl.land, text, color, counts, at: now };
    flyT = 0; state = "flight";
    if (!counts) return;
    // keep this throw's lines: the ball's last swing (white), the release point (red) and the flight (yellow)
    for (const t of throws) { t.flight.material = oldFlyMat; if (t.spin) { t.group.remove(t.spin); t.spin.geometry.dispose(); t.spin = null; } }
    const group = new THREE.Group();
    const spinPts = []; for (let i = 0; i < trail.length; i += 2) spinPts.push(trail[i].slice(1));
    spinPts.push(p);
    const spin = tube(spinPts, 0.025, trailMat, 5); if (spin) group.add(spin);
    const flight = tube(fl.path.filter((_, i) => i % 3 === 0).concat([fl.land]), 0.06, flyMat, 6);
    flight.geometry.setDrawRange(0, 0); group.add(flight);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 10), relMat); dot.position.set(...p); group.add(dot);
    const mark = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.04, 20), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    mark.position.set(fl.land[0], 0.03, fl.land[2]); mark.visible = false; group.add(mark);
    const tag = label(text, color); tag.position.set(fl.land[0], 1.6, fl.land[2]); tag.visible = false; group.add(tag);
    scene.add(group);
    throws.push({ group, flight, spin, mark, tag, segs: flight.geometry.parameters.tubularSegments });
    while (throws.length > KEEP) { const t = throws.shift(); scene.remove(t.group); }
  }

  // ---------- the camera ----------
  // looking at a target from yaw (0: from +z, looking towards −z, the landing sector up the screen), pitch above level
  const user = { yaw: 0, pitch: 62 * deg, zoom: 0 }, off = { yaw: 0, pitch: 0 };
  const cur = { yaw: 0, pitch: 62 * deg, dist: 11, t: new THREE.Vector3(0, 1, 0) };
  const want = { yaw: 0, pitch: 0, dist: 0, t: new THREE.Vector3() };
  const fitDist = (half) => half / (Math.tan((FOV * deg) / 2) * Math.min(1, cam.aspect));
  function aim(dt) {
    const z = Math.exp(-user.zoom);
    if (state === "flight" || state === "landed") {
      const r = rel, d = [r.v[0], r.v[2]], dl = Math.hypot(...d) || 1;
      const lx = r.land[0], lz = r.land[2], range = Math.hypot(lx - r.p[0], lz - r.p[2]);
      let top = 0; for (const q of r.path) top = Math.max(top, q[1]);
      if (state === "flight") {
        // from the side of the flight, far enough back to see the whole curve
        want.yaw = Math.atan2(-d[1] / dl, d[0] / dl) + off.yaw;
        want.pitch = clamp(12 * deg + off.pitch, 2 * deg, 89 * deg);
        want.t.set((r.p[0] + lx) / 2, top / 2, (r.p[2] + lz) / 2);
        want.dist = fitDist(Math.max(range / 2, top) + 4) * z;
      } else {
        // from above, the circle and the landing both in view
        want.yaw = user.yaw + off.yaw;
        want.pitch = clamp(80 * deg + off.pitch, 2 * deg, 89 * deg);
        want.t.set(lx / 2, 0, lz / 2);
        want.dist = fitDist(Math.hypot(lx, lz) / 2 + 6) * z;
      }
    } else {
      want.yaw = user.yaw; want.pitch = user.pitch;
      want.t.set(0, 1, 0); want.dist = 11 * z;
    }
    const k = 1 - Math.exp(-dt * (state === "held" ? 8 : 3));
    cur.yaw += angleTo(cur.yaw, want.yaw) * k;
    cur.pitch += (want.pitch - cur.pitch) * k;
    cur.dist += (want.dist - cur.dist) * k;
    cur.t.lerp(want.t, k);
    const cp = Math.cos(cur.pitch);
    cam.position.set(cur.t.x + cur.dist * Math.sin(cur.yaw) * cp, cur.t.y + cur.dist * Math.sin(cur.pitch), cur.t.z + cur.dist * Math.cos(cur.yaw) * cp);
    cam.up.set(-Math.sin(cur.yaw), 0, -Math.cos(cur.yaw)).multiplyScalar(Math.sin(cur.pitch)).add(new THREE.Vector3(0, Math.cos(cur.pitch), 0));
    cam.lookAt(cur.t);
  }

  // ---------- the loop ----------
  let last = performance.now(), source;
  const samples = [];
  function frame(nowMs) {
    const dt = Math.min(1 / 30, Math.max(0.001, (nowMs - last) / 1000)); last = nowMs;
    const now = nowMs / 1000;
    const inp = input.read(dt);
    if (inp.source !== source) { source = inp.source; root.classList.toggle("touch-on", source === "touch" || (!source && navigator.maxTouchPoints > 0)); }

    // the view: right stick (or the right on-screen stick) turns it, zoom
    const vx = inp.view[0], vy = inp.view[1], vm = Math.hypot(vx, vy);
    if (vm > 0.15) {
      const k = VIEW_SPEED * dt * Math.min(1, (vm - 0.15) / 0.85) / vm;
      if (state === "flight" || state === "landed") { off.yaw -= vx * k; off.pitch -= vy * k; off.pitch = clamp(off.pitch, -1.4, 1.4); }
      else { user.yaw -= vx * k; user.pitch = clamp(user.pitch - vy * k, 8 * deg, 89 * deg); }
    }
    user.zoom = clamp(user.zoom + inp.zoom, -1.2, 1.5);
    if (inp.tilt) tilt = clamp(tilt + inp.tilt * TILT.step, TILT.min, TILT.max);
    if (inp.clear) clearThrows();

    // the hammer
    let pull = 0;
    if (state === "ready" && inp.grip) { state = "held"; heldFor = 0; trail.length = 0; }
    else if ((state === "landed" && inp.grip && !gripWas) || ((state === "landed" || state === "flight") && inp.fresh)) newHammer();
    else if (state === "ready" && inp.fresh) newHammer();
    if (state === "held") {
      heldFor += dt;
      const target = handTarget(inp.swing, cur.yaw, tilt);
      const h1 = moveHand(hand, target, dt, heldFor < 0.6 ? LIFT_V : HAND_V);
      samples.length = 0;
      const pulled = h1.slice();
      pull = swingStep(s, hand, h1, dt, 12, samples, pulled);   // the hands end up where the pull left them
      hand = pulled;
      for (let i = 0; i < samples.length; i += 3) trail.push([now - dt + ((i / 3 + 1) / 4) * dt, samples[i], samples[i + 1], samples[i + 2]]);
      drawTrail(now);
      if (!inp.grip) release(now);
    }
    if (state === "flight") {
      flyT += dt;
      const r = rel, i = Math.min(r.path.length - 1, Math.floor(flyT * 120));
      s.p = r.path[i].slice();
      const t = r.counts ? throws[throws.length - 1] : null;
      if (t) t.flight.geometry.setDrawRange(0, Math.ceil((t.segs * i) / (r.path.length - 1)) * 6 * 6);
      if (i >= r.path.length - 1) {
        s.p = r.land.slice(); s.v = [0, 0, 0];
        if (r.counts) { t.mark.visible = t.tag.visible = true; lastResult = r.text; resultEl.textContent = r.text; resultEl.style.color = r.color; state = "landed"; }
        else { newHammer(); say("Swing faster before you let go"); }
      }
      if (trail.length) { trail.length = 0; drawTrail(now); }
    }
    gripWas = inp.grip;
    input.rumble(state === "held" ? pull / 3000 : 0, nowMs);

    // draw
    const held = state === "held";
    if (state === "ready") hammer.update(s.handle, s.p);
    else if (held) hammer.update(hand, s.p);
    else hammer.update(s.p, s.p, { showWire: false });
    hammer.group.visible = true;
    athlete.update([0, 1.65, 0], held ? null : cur.yaw, held ? hand : null);
    speedEl.textContent = (state === "flight" ? Math.hypot(...rel.v) : state === "held" ? Math.hypot(...s.v) : 0).toFixed(1);
    tiltEl.textContent = String(tilt);
    if (!held && state !== "flight") resultEl.textContent = state === "landed" ? lastResult : resultEl.textContent;
    hint();
    aim(dt);
    for (const t of throws) if (t.tag.visible) t.tag.scale.set(2.67, 1, 1).multiplyScalar(t.tag.userData.k * cam.position.distanceTo(t.tag.position));
    renderer.render(scene, cam);
    requestAnimationFrame(frame);
  }
  let gripWas = false, sayUntil = 0;
  function say(text) { msgEl.textContent = text; sayUntil = performance.now() + 3000; }
  function hint() {
    if (performance.now() < sayUntil) return;
    if (!source && !(navigator.maxTouchPoints > 0)) msgEl.textContent = "Connect an Xbox controller and press any button on it";
    else if (state === "ready") msgEl.textContent = source === "touch" ? "" : "Hold the right trigger to pick up the hammer";
    else if (state === "held") msgEl.textContent = source === "touch" ? "" : "Circle the left stick, then let go of the trigger";
    else if (state === "landed") msgEl.textContent = source === "touch" ? "Tap Hold or New for the next throw" : "Hold the right trigger for the next throw";
    else msgEl.textContent = "";
    msgEl.classList.toggle("big", state === "landed" && msgEl.textContent !== "");
  }
  requestAnimationFrame(frame);
}

// ---------- a simple athlete (copied from vr.phylab.uk's big screen) ----------
function makeAthlete() {
  const g = new THREE.Group();
  const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
  const shirt = lam(0x2f6fd6), skin = lam(0xe2b48c), dark = lam(0x2a2f3a);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.24), shirt);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), skin);
  const legs = [0, 1].map(() => new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.9, 10), dark));
  const unit = new THREE.CylinderGeometry(0.045, 0.04, 1, 10);
  const arms = [0, 1].map(() => new THREE.Mesh(unit, shirt));
  const hands = [0, 1].map(() => new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), skin));
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  g.add(torso, head, ...legs, ...arms, ...hands, shadow);
  const up = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  function limb(m, p, q) {
    a.fromArray(p); b.fromArray(q); d.subVectors(b, a); const L = Math.max(0.02, d.length());
    m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(up, d.divideScalar(L)); m.scale.set(1, L, 1);
  }
  /** e: head position, yaw: the way the body faces when the hands are empty, h: the hands (null when empty). */
  function update(e, yaw, h) {
    const fy = yaw == null ? [0, -1] : [-Math.sin(yaw), -Math.cos(yaw)];
    const body = [e[0], e[2]];
    const ty = Math.max(0.6, e[1] - 0.42);
    if (!h) h = [body[0] + fy[0] * 0.18, ty - 0.3, body[1] + fy[1] * 0.18];
    let fx = h[0] - body[0], fz = h[2] - body[1]; const fl = Math.hypot(fx, fz);
    if (fl > 0.06) { fx /= fl; fz /= fl; } else { fx = fy[0]; fz = fy[1]; }
    const side = [-fz, fx];
    torso.position.set(body[0], ty, body[1]); torso.rotation.set(0, Math.atan2(fx, fz), 0);
    head.position.set(e[0], e[1], e[2]);
    legs.forEach((m, i) => { const s = i ? 1 : -1; m.position.set(body[0] + side[0] * 0.11 * s, 0.45, body[1] + side[1] * 0.11 * s); });
    arms.forEach((m, i) => {
      const s = i ? 1 : -1, sh = [body[0] + side[0] * 0.2 * s, ty + 0.22, body[1] + side[1] * 0.2 * s];
      const hand = [h[0] + side[0] * 0.03 * s, h[1], h[2] + side[1] * 0.03 * s];
      limb(m, sh, hand); hands[i].position.fromArray(hand);
    });
    shadow.position.set(body[0], 0.02, body[1]);
  }
  return { group: g, update };
}
