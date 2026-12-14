// phylab.uk/labs/hammer-throw — the controls: an Xbox controller, or the same controls on a touchscreen.
//
//   Xbox controller                      Touchscreen
//   left stick: swing (circle it)        left on-screen stick
//   hold right trigger: hold the hammer  hold the "Hold" button
//   let go of the right trigger: throw   let go of the "Hold" button
//   right stick: turn the view           right on-screen stick
//   LB / RB: zoom out / in               pinch with two fingers
//   D-pad up / down: swing tilt          the + / − buttons
//   A: new hammer · Y: clear the lines   the "New" and "Clear" buttons
//
// read() gives one state for both, so the rest of the page doesn't care which was used.

const BTN = { A: 0, Y: 3, LB: 4, RB: 5, RT: 7, UP: 12, DOWN: 13 };

export function makeInput(root) {
  const touch = { swing: [0, 0], view: [0, 0], hold: false, zoom: 0, tilt: 0, fresh: 0, clear: 0 };
  let padIndex = null, lastPad = {}, gripPad = false, usedTouch = false;

  // ---------- on-screen sticks and buttons ----------
  function stick(el, key) {
    const knob = el.querySelector(".knob");
    let id = null;
    const set = (e) => {
      const r = el.getBoundingClientRect(), R = r.width / 2;
      let x = (e.clientX - r.left - R) / (R * 0.72), y = -(e.clientY - r.top - R) / (R * 0.72);
      const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
      touch[key] = [x, y];
      knob.style.transform = `translate(${x * R * 0.72}px, ${-y * R * 0.72}px)`;
    };
    el.addEventListener("pointerdown", (e) => { if (id !== null) return; id = e.pointerId; usedTouch = true; el.setPointerCapture(id); set(e); e.preventDefault(); });
    el.addEventListener("pointermove", (e) => { if (e.pointerId === id) set(e); });
    const end = (e) => { if (e.pointerId !== id) return; id = null; touch[key] = [0, 0]; knob.style.transform = ""; };
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end); el.addEventListener("lostpointercapture", end);
  }
  stick(root.querySelector(".pad-swing"), "swing");
  stick(root.querySelector(".pad-view"), "view");
  const holdBtn = root.querySelector(".btn-hold");
  let holdId = null;
  holdBtn.addEventListener("pointerdown", (e) => { holdId = e.pointerId; usedTouch = true; holdBtn.setPointerCapture(holdId); touch.hold = true; holdBtn.classList.add("on"); e.preventDefault(); });
  const holdEnd = (e) => { if (e.pointerId !== holdId) return; holdId = null; touch.hold = false; holdBtn.classList.remove("on"); };
  holdBtn.addEventListener("pointerup", holdEnd); holdBtn.addEventListener("pointercancel", holdEnd); holdBtn.addEventListener("lostpointercapture", holdEnd);
  const tap = (sel, fn) => root.querySelector(sel).addEventListener("click", () => { usedTouch = true; fn(); });
  tap(".btn-tilt-up", () => touch.tilt++);
  tap(".btn-tilt-down", () => touch.tilt--);
  tap(".btn-new", () => touch.fresh++);
  tap(".btn-clear", () => touch.clear++);

  // pinch on the 3D view to zoom
  const view = root.querySelector(".stage");
  const fingers = new Map();
  let pinch0 = null;
  view.addEventListener("pointerdown", (e) => { if (e.pointerType !== "touch") return; fingers.set(e.pointerId, [e.clientX, e.clientY]); usedTouch = true; });
  view.addEventListener("pointermove", (e) => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 2) {
      const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch0) touch.zoom += Math.log(d / pinch0);
      pinch0 = d;
    }
  });
  const lift = (e) => { fingers.delete(e.pointerId); pinch0 = null; };
  view.addEventListener("pointerup", lift); view.addEventListener("pointercancel", lift);

  // ---------- the controller ----------
  window.addEventListener("gamepadconnected", (e) => { if (padIndex === null) padIndex = e.gamepad.index; });
  window.addEventListener("gamepaddisconnected", (e) => { if (e.gamepad.index === padIndex) padIndex = null; });
  function pad() {
    const all = navigator.getGamepads ? navigator.getGamepads() : [];
    if (padIndex !== null && all[padIndex]) return all[padIndex];
    for (const g of all) if (g && g.connected) { padIndex = g.index; return g; }
    return null;
  }

  /** The state now. Counts (tilt, fresh, clear) are presses since the last read; zoom is a factor change (log). */
  function read(dt) {
    const g = pad();
    const out = { source: null, swing: [0, 0], view: [0, 0], grip: false, zoom: 0, tilt: 0, fresh: 0, clear: 0, pad: g };
    if (g) {
      const b = (i) => (g.buttons[i] ? g.buttons[i].value || (g.buttons[i].pressed ? 1 : 0) : 0);
      const edge = (i) => { const now = b(i) > 0.5, was = lastPad[i]; lastPad[i] = now; return now && !was ? 1 : 0; };
      const rt = b(BTN.RT);
      gripPad = gripPad ? rt > 0.3 : rt > 0.5;            // a little hysteresis, so a half-pressed trigger doesn't flicker
      out.swing = [g.axes[0] || 0, -(g.axes[1] || 0)];
      out.view = [g.axes[2] || 0, -(g.axes[3] || 0)];
      out.grip = gripPad;
      out.zoom = (b(BTN.RB) - b(BTN.LB)) * 1.2 * dt;
      out.tilt = edge(BTN.UP) - edge(BTN.DOWN);
      out.fresh = edge(BTN.A); out.clear = edge(BTN.Y);
      const active = rt > 0.05 || Math.hypot(...out.swing) > 0.2 || Math.hypot(...out.view) > 0.2 || g.buttons.some((x) => x.pressed);
      if (active) usedTouch = false;
      out.source = "pad";
    }
    if (usedTouch || !g) {
      // the on-screen controls add to the controller (either can be used at any moment)
      const t = touch;
      if (Math.hypot(...t.swing) > Math.hypot(...out.swing)) out.swing = t.swing.slice();
      if (Math.hypot(...t.view) > Math.hypot(...out.view)) out.view = t.view.slice();
      out.grip = out.grip || t.hold;
      out.zoom += t.zoom; out.tilt += t.tilt; out.fresh += t.fresh; out.clear += t.clear;
      if (usedTouch) out.source = "touch";
    }
    touch.zoom = 0; touch.tilt = 0; touch.fresh = 0; touch.clear = 0;
    return out;
  }

  /** Vibrate the controller (0…1), where the browser allows it (Chrome and Edge do). */
  let lastRumble = 0;
  function rumble(strength, now) {
    const g = pad();
    const act = g && g.vibrationActuator;
    if (!act || now - lastRumble < 90) return;
    lastRumble = now;
    const s = Math.max(0, Math.min(1, strength));
    if (s < 0.03) return;
    try { act.playEffect("dual-rumble", { duration: 120, strongMagnitude: s, weakMagnitude: s * 0.6 }); } catch { /* not supported */ }
  }

  return { read, rumble, hasTouch: () => usedTouch };
}
