# Hammer Throw (Xbox controller and touchscreen)

A test of whether a hammer throw can be played well with an Xbox controller (and the same controls on a touchscreen),
next to the VR version at https://vr.phylab.uk/hammer/ (which is left as it is; this page shares no code or server
with it at run time).

- `physics.js` and `scene.js` are copied from vr.phylab.uk (`hammer-physics.js`, `hammer-scene.js`); the scene uses
  only the small pictures in `textures/` and a painted sky, to stay light on a slow school network.
- `control.js`: the stick → the hands (a tilted circle, 0.45 m at full stick), and `swingStep`, the swing with a limit
  on how hard the thrower can pull (2800 N), so the best throws come out at about 80 m.
- `input.js`: the controller and the on-screen controls give one state.
- `app.js`: the page.
- `screenshot.png`: the VR version's cover for now.

Tests: `node --test tests/control.test.mjs`
