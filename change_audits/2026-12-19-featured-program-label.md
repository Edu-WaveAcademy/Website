# Featured program label clearance

- Request: straighten the “MOST REQUESTED” ribbon that covered the Classes 6–10 badge on the Academic growth card.
- Branch/base: `codex/unified-portal-revamp` at `38349e330d3c80aa153cbec5a195fbd3b6084db8`.
- Cause: `style.css` positioned a rotated pseudo-element across the featured card's top-right corner, independently of the class badge.
- Change: render the text as a real `index.html` badge before the card header, with a horizontal pill in normal flex flow. No absolute positioning or rotation; class and call-to-action text remain unchanged.
- Local evidence: `npm test` passed; both mocked Edge browser suites passed. Added an assertion that the label is unrotated and clears the class badge at 320, 375, 768 and 1440px. Screenshots of the featured card at 320, 375 and 768px were visually inspected: 12px vertical gap and zero page overflow; desktop screenshot also inspected.
- Boundaries: source and local browser acceptance only until a GitHub Actions release publishes and live CSS/HTML are inspected. No production user workflow or backend write was exercised.
