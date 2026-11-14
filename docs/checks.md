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

## Round 2 (v0.3.0)

| requirement | verdict | evidence | correction |
|---|---|---|---|
| Smarter AI: defends cities, focuses fire, retreats to heal, uses tech sensibly by difficulty | pass | 42142ff; 4 unit tests; docs/ai-sim.txt (200 games: smart 54% vs classic 47%, Hard 68% / Normal 32% / Easy 1%) | The win gap is noisy between seed sets, so the unit test checks cities held (5.1 vs 4.1). |
| Measured with AI-vs-AI simulations | pass | tools/ai-sim.js, docs/ai-sim.json, docs/ai-sim.html, tests/screenshots/features/ai-vs-ai.png | |
| Setup: 1–5 opponents, map size S/M/L | pass | 37f9cd8; unit test for sizes 30/24/22/32/18 with 2–6 realms; features/setup-options.png | Medium keeps the concept sizes (PLAN.md "Deliberate differences"). |
| Pass-and-play with a handoff screen that hides the board | pass | 5ec569c; tests/hotseat.js; 2 unit tests; features/pass-and-play-handoff.png | Setup offers up to 3 humans. |
| Catapult siege unit | pass | a9326c7; unit test for the siege bonus; tests/features.js; features/catapult.png | ATK lowered from 4 to 3 after a measured one-shot. |
| Unit cap per city | pass | a9326c7; unit test: training disabled at the cap, AI stays within it; smoke "AI army stays capped" | |
| Per-realm unit looks, city growth visuals, level-up moment | pass | a9326c7; features/catapult.png (Mordor crest, walls), features/city-levelup.png | Looks are crests on the shared token, not new sprites per realm. |
| Sound effects (original), mute and volume | pass | a9326c7; web/js/sound.js is synthesised WebAudio; tests/features.js checks the setting is saved and applied | |
| VoiceOver-friendly list of units and cities | pass | a9326c7; web/js/realmlist.js; unit test; e2e moves a unit from the list; features/units-list.png | Not tried with real VoiceOver (no device). |
| Refactor the long selection-panel function | pass | 8cbd4a6; web/js/panel.js | |
| Naval / fog-of-war parity | unresolved | FEATURE_PARITY.md "Next" | Not started: the 3-cycle cap was reached. |
| All tests green, zero console errors | pass | npm test: 40 unit tests and 4 e2e suites; single-file build passes smoke, hotseat and features | |
| QUALITY_REVIEW re-scored, CHANGELOG v0.3.0 | pass | docs/QUALITY_REVIEW.md; CHANGELOG.md; versions checked by a unit test | |
| Mac synced fast-forward only, npm install and npm test there | see final report | Mac `git log -1` | |

