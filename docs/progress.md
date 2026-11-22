# Progress: continuous-improvement runs

## Round 6 (v0.6.0): structures, Great Wall, ten realms, Extreme

**Completed.** Units r6u1 to r6u5 (see docs/decisions.tsv).
- **r6u1:** ruined cities.
- **r6u2:** Great Wall map (impassable ridge, AI road pathing).
- **r6u3:** opponents 1-9.
- **r6u4:** Extreme difficulty.
- **r6u5:** battlefields.

All tests and the audit's performance probes pass; balance is in CHANGELOG 0.6.0.

**Open issues.** On Great Wall the AI rarely pushes across the pass (it fights its own half first); southern sites win more than northern ones (AI scan order, seen on a flipped map too), and Mordor (2%) always gets a northern dry site. No device run yet (no Xcode).

**Next action.** Item 1 of "Remaining backlog" in docs/QUALITY_REVIEW.md.

## Round 4 (v0.5.0): realms, units, premium maps

**Completed.** r4c1 to r4c4 (see docs/QUALITY_REVIEW.md "Improvement round 4").
- **Scorecard:** 66 → 68 out of 80. **Audit probes:** 31 out of 31.
- **r4c1:** Large board 2.0 ms static / 7.9 ms pinch-zoom; seeded smoke drag test.
- **r4c2:** Spearman, Swordsman, Axeman, Berserker with counters and a Warfare tech branch.
- **r4c3:** Samurai, Indian Empire, Chinese Empire, Knights of Elysium; Crown of Peaks, Twin Rivers, The Inland Sea, Frontier Wall; fair rival shuffle.
- **r4c4:** Knight 6 gold; every realm 16-35% (random maps) and 18-32% (premade) over 200 games.

**Open issues.** No device run (no Xcode). Smart AI still trails classic in wins under fog (47/54). Premade games rarely end before turn 60.

**Next action.** Item 1 of "Remaining backlog" in docs/QUALITY_REVIEW.md.

## Round 2 (v0.3.0): started 23:06 CET on Sat 14 Nov 2026, cap 3 cycles or about 2.5 h

**Completed.** All 3 cycles are done (r2c1 to r2c3; see docs/QUALITY_REVIEW.md "Improvement round 2").
- **Scorecard:** 64 → 65 out of 80.
- **Benchmark:** 45 → 51 out of 70.
- **Audit probes:** 29 out of 29 pass.
- **r2c1:** smarter AI with per-difficulty tactics, measured by `tools/ai-sim.js`; selection panel split into panel.js.
- **r2c2:** setup options (1–5 rivals, S/M/L maps); pass-and-play with a handoff screen and per-player fog.
- **r2c3:** catapult and unit cap, realm crests, city growth visuals, level-up burst, sound with mute and volume, units-and-cities list, a release-hygiene test.

**Open issues.**
- There is still no device run, because Xcode is missing.
- The Large board renders at 15.7 ms per frame, which is very little headroom.
- Fog of war has no live line of sight.
- There are no naval units.

**Next action.** Item 1 of "Remaining backlog" in docs/QUALITY_REVIEW.md (device test), then item 2 (sprite caching for Large boards).

## Round 1 (v0.2.0)


**Task.** Raise PolyRealm toward product quality, using a Polytopia-level bar and keeping everything original. The plan was up to 3 review, fix and re-score cycles, capped at about 2.5 h: started 22:11 CET on Sat 14 Nov 2026, stop by about 00:40 CET. Each unit of work is one commit, with `npm test` passing and zero console errors.

**Outputs.**
- docs/QUALITY_REVIEW.md
- docs/FEATURE_PARITY.md
- docs/checks.md
- docs/decisions.tsv
- docs/audit-cycle0 to 3.txt
- docs/HERDR.md, RELEASE_CHECKLIST.md, PRIVACY.md
- CHANGELOG.md

**Completed.** All 3 cycles are done, and the app is at version 0.2.0.
- **Scorecard:** 34 → 64 out of 80.
- **Benchmark:** 24 → 45 out of 70.
- **Audit probes:** 7 → 27 out of 27 passing.
- **Cycle 1:** saves v2, error boundary, lint, unit tests, CI file, difficulty levels.
- **Cycle 2:** tech tree, Spartans and Dragons, turn summary, Next unit, city rewards, Chronicle mode.
- **Cycle 3:**
  - tutorial and codex
  - accessibility settings
  - terrain cache (23 → 11 ms per frame)
  - offline PWA, CSP and release docs
  - ruins and veterans

**Decisions.** See docs/decisions.tsv.

**Open issues.**
- Xcode isn't installed on the Mac, so there is no device build or device measurements yet.
- The board can't be navigated with VoiceOver.
- `renderSelectionPanel` is too long.

**Next action.** Item 1 of the "Remaining backlog" in docs/QUALITY_REVIEW.md: install Xcode, then test on the device. After that, work on the AI.

## Round 3 (v0.4.0)
Fog of war, naval play, Shattered Isles, AI gather/escort and sea pathing, tips, siege income. 52 unit tests + 5 e2e suites green. Large-board frame regression (about 14 ms) open.

## Round 7 (v0.7.0)
- **AI fairness:** tie-breaks remove the AI's board scan-order bias, and Great Wall is rebalanced (realms 7-26%, was 2-34%).
- **New features:** an end-of-game story (breakdown, chart, ranking), the goal stated up front, 16 local achievements and the Daily Realm.
- **Fixed:** How to play and Settings opened behind the launcher.
- **Checks:** 67 unit tests and 5 e2e suites are green on the web and single-file builds, and the audit passes 34/34.
- **Next:** the smart-vs-classic tactics gap, then pacing on premade maps.
