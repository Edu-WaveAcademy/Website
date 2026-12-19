# Readable typography correction

- Request: apply the selected Lexend + Source Sans 3 pairing after showing ten font samples; use bold, readable text.
- Branch/base: `codex/unified-portal-revamp` / `e121e5bce1713f3f8e4378371f584cfee8320f55`.
- Cause: the previous implementation used Atkinson Hyperlegible instead of the selected pair.
- Change: `index.html` and `ui/showcase.html` load the selected fonts. `style.css` shares heading/body tokens, uses an 18px body, increases compact labels and portal controls, relaxes heading line-height/tracking and darkens muted text/coral buttons.
- Local evidence: `npm test` passed; `UI_BROWSER_CHANNEL=msedge npm run test:browser` passed with intercepted backend requests. Responsive checks cover 320, 375, 768 and 1440px, dialog focus, keyboard tabs and reduced motion. A whitespace-sensitive showcase assertion exposed formatted HTML newlines; the accompanying pipeline test update compares trimmed labels.
- Visual evidence: inspected `test-results/typography-1440.png`, `typography-375.png` and `typography-login.png`; no observed clipping/overflow. Computed styles: Lexend headings and `500 18px / 29.16px "Source Sans 3"` body; font faces reported loaded.
- Boundary: local rendered validation, not yet a verified live release. Google OTP, private data, uploads and payments were not exercised. Existing screenshots/scratch samples are not release assets.
