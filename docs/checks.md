# Checks: continuous-improvement run (Nov 2026)

There is one row per requirement. The verdict is pass, fail or unresolved. The evidence column points at a file, a commit or command output.

| requirement | verdict | evidence | correction |
|---|---|---|---|
| QUALITY_REVIEW.md with a scored scorecard per area and a competitive benchmark | pass | docs/QUALITY_REVIEW.md: cycles 0–3, start-to-end table | |
| Every unit is its own commit, with `npm test` passing and zero console errors | pass | git log 9bbb6cb..HEAD; docs/decisions.tsv | The tooling commit a1cf2fa first failed lint in a clean worktree. It was amended before the next unit. |
| AI difficulty Easy/Normal/Hard, default Easy | pass | 1b1c925; unit tests "difficulty…" and "new games default to Easy" | |
| Interactive first-run tutorial | pass | 7583f61; smoke "tutorial"; tests/screenshots/features/tutorial.png | |
| Tech tree (branching, cost scales with cities) | pass | 280426e; unit tests for research cost and prerequisites; features/tech-tree.png | |
| Turn summary and Next-unit button | pass | 315775c; smoke checks for summary on screen and Next unit | |
| Save versioning/migration and corrupt-save recovery | pass | a3d1d9f; unit tests for v1 migration, damaged saves and newer versions | |
| Error boundary with a friendly message | pass | a3d1d9f; audit robustness 5/5 | |
| Performance measured, big-map frame time improved | pass | 0ad5015; audit: 23.3 → 11.2 ms (iPad dpr2, 30×30) | The probe now flushes raster. The old probe under-measured. Not measured on a device. |
| Accessibility: labels, colour-blind palette, text scale | pass | 050ec04; audit a11y 5/5; smoke settings check | The board canvas is not navigable with VoiceOver (backlog). |
| Unit tests and e2e | pass | tests/unit.test.js (28); tests/smoke.js; tests/offline.js | |
| Lint/format setup | pass | eslint.config.js, .editorconfig; `npm run lint` | No Prettier, by decision |
| CI config (not pushed) | pass | .github/workflows/ci.yml; nothing pushed | |
| Versioning and CHANGELOG | pass | 7590a7b; package.json 0.2.0; CHANGELOG.md; version in Settings | |
| Privacy note | pass | docs/PRIVACY.md | |
| Release checklist (App Store/TestFlight and PWA) | pass | docs/RELEASE_CHECKLIST.md | |
| Spartans and Dragons (icons, sprites, AI, balance tests, codex) | pass | 280426e and later; unit tests for elite units and balance; features/spartan*.png, dragon*.png | |
| Re-scored scorecard after each cycle | pass | QUALITY_REVIEW cycles 1, 2 and 3; audit-cycle*.txt | |
| Synced to the Mac fast-forward only, clean tree checked | see final report | Mac `git log -1` | |
| Mac: npm install and npm test pass; npm start script | see final report | Mac command output | |
| docs/HERDR.md | pass | docs/HERDR.md | |
