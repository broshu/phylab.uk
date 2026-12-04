# Dropped from a Rising Balloon (vertical projection)

Open `index.html`; no network needed.

A weight hangs from a balloon rising at a steady v₀ = 10 m/s. At h = 175 m the string breaks.
How long does the weight take to land, and how fast is it moving? (No air resistance, g = 10 m/s².)
Answer: t = 7 s, v = 60 m/s downward.

## Page

- **Initial conditions**: v₀ (0–30 m/s), h (10–300 m) and g (10 or 9.8) can be changed; "Restore example values" returns to the problem.
- **Predict, then observe**: three questions (velocity just after the break, landing time, landing speed), with hints aimed at common mistakes.
- **Motion**: the balloon lifts off from the ground; a bullet cuts the string at t = 0. Left: full view; right: close-up near the break, with velocity arrows for the balloon and the weight on the same scale. Strobe dots every 1 s.
- **v–t and y–t graphs**, including 2 s before the break; the areas on the v–t graph add up to the total displacement −h.
- **Solution**: in stages or in one go, revealed step by step; each step can jump the animation to its moment.

## Model

Upward is positive and t = 0 is the moment the string breaks:

    x = v₀t − ½gt², v = v₀ − gt
    t₁ = v₀/g, h₁ = v₀²/(2g), H = h + h₁
    t₂ = √(2H/g), T = t₁ + t₂ = [v₀ + √(v₀² + 2gh)]/g
    v_land = √(v₀² + 2gh)

Before the break (−h/v₀ ≤ t < 0): y = h + v₀t, v = v₀. After the break the balloon is drawn for reference only.

## Tests

`node tests/physics.test.js` checks the example values, that both methods agree, and that v² − v₀² = −2gx holds throughout.
