# Progress: continuous-improvement run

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
