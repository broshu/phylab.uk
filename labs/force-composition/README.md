# Composition and Resolution of Forces

Interactive classroom demo. Open `index.html`; no network needed. Designed for a 16:9 classroom screen with no page scrolling.

## Five demos

- **Adding two forces**: drag the tips of F₁ and F₂ to see the parallelogram, the resultant F, the angle θ and the angle φ between F and F₁. Switch to the triangle rule (F₂ slides to the tip of F₁); “Sweep the angle” keeps the sizes fixed and turns θ from 0° to 180° and back while an F–θ graph is drawn. A range bar shows |F₁ − F₂| ≤ F ≤ F₁ + F₂. Presets: perpendicular 3 N and 4 N, equal at 120°, same direction, opposite.
- **Several forces**: add three forces in steps (F₁ + F₂ = F₁₂, then + F₃) or tip to tail as a polygon; shows the range of the resultant for fixed sizes.
- **Resolve by effect**: pulling at an angle, a block on a slope, a ball held by a board, a weight hung from two strings; a slider changes the angle and the components and formulas update. “Any two directions” lets you drag F and both component lines. The 20 N weight is drawn at 0.5 scale.
- **Uniqueness**: given the direction of F₁ (at α to F) and the size of F₂, draw a circle of radius F₂ about the tip of F to see no solution, one (tangent, F₂ smallest), two, or one (F₂ ≥ F).
- **Perpendicular components**: drag three forces and rotate the axes; a table lists each component and the totals, with F and φ. One click aligns the x-axis with F₁.

Snap is on by default (0.5 N, 5°). Keys: `1`–`5` switch demos, `R` resets.

## Files

`index.html` contains everything inline (styles, `js/physics.js`, `js/formulas.js`, `js/main.js`); the separate files are kept identical for the tests. Formulas are pre-typeset as SVG with MathJax.

## Tests

`node tests/physics.test.js`
