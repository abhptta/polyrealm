# Quality review — PolyRealm

Adversarial review against product quality for a personal iPhone/iPad game that friends may play. Every finding comes from a run: `node tools/audit.js` (scripted probes) and `npm test`. Raw output per cycle: `docs/audit-cycle*.txt`. Decisions: `docs/decisions.tsv`.

Method note: the `interrogate` skill fans out to parallel adversaries. This run had no subagent tool, so the review is one adversarial pass whose findings had to be proven by a probe in `tools/audit.js`. Timings come from headless Chrome with software rendering, slower than an iPhone GPU: compare before/after, don't read them as device numbers.

Score: 0–10 per area. 10 = nothing left a careful reviewer would flag.

## Cycle 0 — baseline (commit f7dc03f)

| Area | Score | Evidence (probe → observed) |
|---|---|---|
| Gameplay | 4 | Full loop works. No difficulty levels; a passive player loses on every seed (12 games: defeat at turns 12–50). No tech tree although the concept lists one. No onboarding, turn summary or "next unit". No score mode. |
| Code quality / architecture | 6 | Small classic-script modules; human and AI share rule functions. No lint/format, magic numbers in combat, rules mixed with DOM in `renderSelectionPanel`. |
| Tests | 5 | Strong e2e smoke (4 device/map runs, real touch). No unit tests of rules, no CI. |
| Performance | 4 | `drawFrame` 8.97 ms at dpr1 and ~40 ms at dpr2 with the whole map explored and zoomed out (≈25 fps). AI turn 1.3 ms. |
| Accessibility | 3 | Icon buttons labelled. Canvas has no role/label, toasts not announced (no `aria-live`), no colour-blind option, no text scale. |
| Robustness / saves | 3 | Corrupt saves crash: empty players → `reading 'factionId'`; missing map → `reading 'filter'`; unknown faction → crash on end turn. No error boundary, no migration path. |
| Security of player build | 7 | DEV_MODE false and gated, no remote URLs, no secrets. No Content-Security-Policy. |
| Release readiness (iOS + PWA) | 2 | No CHANGELOG/versioning, privacy note, release checklist, CI or lint. PWA has no service worker, so the free link doesn't work offline. Xcode missing on the Mac. |
| **Total** | **34/80** | |

### Proven findings
1. Corrupt/partial saves crash the launcher or the game (3 probes).
2. Uncaught errors leave a frozen screen (no error boundary).
3. Beginners can't survive: the only AI level wins every passive game by turn 50.
4. The concept's tech tree is missing; Azure's "boosted early research" has nothing to boost.
5. Render ≈40 ms/frame at Retina scale with the whole map visible.
6. No screen-reader announcements; the canvas is invisible to VoiceOver.
7. The PWA isn't usable offline.

## Competitive benchmark (vs. Polytopia-level standards)

The owner's bar: competitive in quality with *The Battle of Polytopia*. Scored 0–10 where 10 = on par with that bar. PolyRealm stays original (own art, names, text).

| Dimension | Score | Gap |
|---|---|---|
| Visual polish | 6 | Coherent low-poly look and icon set after the design pass. Missing: unit variety per realm, terrain resources (fruit/animals/fish), richer city growth visuals. |
| AI quality | 3 | One level, greedy nearest-target, random training. No difficulty, no defence of own cities, no tech use. |
| Depth (tech + units) | 2 | 4 units, no tech tree, no unit abilities, no city reward choices. Core of the reference's replay value. |
| Game modes | 2 | Domination only. No score mode with a turn limit. |
| Onboarding | 1 | None. A new player isn't told how to capture a village or why gold matters. |
| Performance | 5 | AI turns instant; render too slow at Retina with the full map. |
| Juice & feedback | 5 | Move/attack/capture/turn animations. No turn summary, no "next unit", no level-up moment. |
| **Total** | **24/70** | |

Biggest gaps, which set the cycle priorities: depth (tech tree), onboarding, AI quality (difficulty), game modes, juice (turn summary/next unit).

## Backlog priority
1. Save versioning/migration + corrupt-save recovery, error boundary (protects players' games; small).
2. Unit tests of rules, lint/format, CI file (makes every later unit cheaper to verify).
3. AI difficulty Easy/Normal/Hard, default Easy.
4. Tech tree: branching, cost scales with city count, gates Archer/Rider/Knight and harvests; Azure cheaper research.
5. Turn summary + "next unit" button.
6. First-run interactive tutorial.
7. Performance: cache static terrain.
8. Accessibility: aria-live, canvas label, colour-blind palette, text scale.
9. Release: CHANGELOG, version, privacy note, App Store/TestFlight + PWA checklist, service worker, CSP.
10. Polytopia-style depth, later: city level-up reward choices, 30-turn score mode next to domination, siege unit, unit abilities.

## Cycle 1 — robustness, tooling, difficulty (commits a3d1d9f … 1b1c925)

Gate fix in this cycle: the performance probe now measures a mid-game board (15 AI turns) on the 30×30 map at dpr2, median of 5 batches. The first version used an empty 24×24 board at dpr1 and passed or failed on noise (7.96–8.97 ms).

| Area | Before | After | Evidence |
|---|---|---|---|
| Gameplay | 4 | 5 | Easy/Normal/Hard, default Easy. Passive-player median survival: Easy 38, Normal 21, Hard 14 turns (seeded balance test). |
| Code quality | 6 | 7 | ESLint with shared-globals detection, EditorConfig; `npm run lint` clean. |
| Tests | 5 | 7 | 10 unit tests of rules, saves and balance (mutation check: removing the capital bonus fails a test); e2e unchanged and green; CI workflow file. |
| Performance | 4 | 4 | Re-measured with the stricter probe: 25.9 ms/frame (30×30, dpr2). Not fixed yet. |
| Accessibility | 3 | 3 | – |
| Robustness | 3 | 8 | 4/4 corrupt-save probes handled; damaged saves kept aside; error boundary; v1→v2 migration test. |
| Security | 7 | 7 | – |
| Release | 2 | 3 | CI file, `npm start`, lint. Docs still missing. |
| **Total** | **34** | **44/80** | `docs/audit-cycle1.txt` |

Benchmark change: AI quality 3 → 4 (difficulty levels). Total 25/70.

## Cycle 2 — depth and game feel (commits 280426e … current)

Re-review of cycle 1 state found the depth gap was still the biggest (benchmark 2/10), so this cycle went to the tech tree, the owner's special units, city rewards, a second mode, and turn feedback.

| Area | Cycle 1 | Cycle 2 | Evidence |
|---|---|---|---|
| Gameplay | 5 | 8 | Tech tree (10 techs, 4 branches, cost = tier × cities + 3), Spartans and Dragons, city level-up rewards, Chronicle 30-turn score mode, turn summary, Next unit. Seeded sims: passive median survival Easy 45, Normal 31, Hard 18; AI researches 6–8 techs and fields Spartans/Dragons on Normal/Hard. |
| Code quality | 7 | 7 | New rules in their own files (`tech.js`, `rewards.js`); `renderSelectionPanel` keeps growing (backlog). |
| Tests | 7 | 8 | 25 unit tests (research, elite units, balance duels, rewards, Chronicle) + new e2e checks (research screen, next unit, summary on-screen, reward pick). |
| Performance | 4 | 4 | Unchanged (25.9 ms/frame probe). |
| Accessibility | 3 | 4 | Research nodes and Next button have spoken labels; summary is a live region. |
| Robustness | 8 | 8 | Validation extended to techs, rewards, mode. |
| Security | 7 | 7 | – |
| Release | 3 | 3 | – |
| **Total** | **44** | **49/80** | `docs/audit-cycle2.txt` |

| Benchmark | C0 | C2 |
|---|---|---|
| Visual polish | 6 | 7 (elite sprites, fire/bash effects) |
| AI quality | 3 | 5 (difficulty, research, elite use, splash targeting) |
| Depth | 2 | 6 |
| Game modes | 2 | 5 |
| Onboarding | 1 | 1 |
| Performance | 5 | 5 |
| Juice & feedback | 5 | 7 |
| **Total** | **24** | **36/70** |

Biggest remaining gaps: onboarding (1/10), performance, accessibility, release readiness.

## Cycle 3: onboarding, accessibility, performance, release (commits 7583f61 to c4e0ef0)

The re-review after cycle 2 put onboarding (1/10) and three weak areas first: performance, accessibility and release readiness.

**Gate fix in this cycle.** The performance probe used to time only the `drawFrame()` calls, so the GPU raster work they queued was never counted. Each frame is now followed by a pixel readback, which forces the raster, so the probe measures real paint time. Measured that way, the old build takes 23.3 ms per frame, not 25.9.

| Area | Cycle 2 | Cycle 3 | Evidence |
|---|---|---|---|
| Gameplay | 8 | 9 | Interactive 7-step tutorial on the first game, with skip and replay. Codex. Ancient ruins (gold, free tech, maps or a recruit; the AI seeks them too). Veterans (3 kills: +5 max HP). |
| Code quality | 7 | 7 | Terrain cache is keyed on a tile signature, so there are no invalidation calls to forget. `renderSelectionPanel` is still too long (backlog). |
| Tests | 8 | 9 | 28 unit tests. Smoke checks for settings, the tutorial and the menu. New offline e2e test: the service worker installs, a game starts with the network off, and there are no CSP errors. Single-file e2e passes. |
| Performance | 4 | 8 | iPad dpr2, 30×30 board mid-game: 23.3 → 11.2 ms per frame (median of 3 audit runs). Not yet measured on a real device. |
| Accessibility | 4 | 7 | Colour-blind realm palette and text size (100/115/130%), saved. Live regions on the toast, the panel and the summary. Labelled canvas, stats and End Turn. No overflow at 130% on iPhone. The board itself can't be navigated with VoiceOver (backlog). |
| Robustness | 8 | 8 | Unchanged. New fields (`ruins`, `kills`, `veteran`) are optional, so old saves still load. |
| Security | 7 | 9 | Strict CSP: only the app's own scripts, no remote connections, no objects or forms. The single-file build allows inline scripts only. No remote URLs. DEV_MODE is false. |
| Release | 3 | 7 | Version 0.2.0 shown in Settings. CHANGELOG, PRIVACY, RELEASE_CHECKLIST. Service worker for offline PWA. CI file. Still missing: signing, and a TestFlight build (Xcode isn't installed on the Mac). |
| **Total** | **49** | **64/80** | `docs/audit-cycle3.txt`: 27/27 probes pass |

| Benchmark | C0 | C2 | C3 |
|---|---|---|---|
| Visual polish | 6 | 7 | 7 |
| AI quality | 3 | 5 | 5 |
| Depth | 2 | 6 | 7 (ruins, veterans) |
| Game modes | 2 | 5 | 5 |
| Onboarding | 1 | 1 | 6 (tutorial, codex, research hints) |
| Performance | 5 | 5 | 8 |
| Juice & feedback | 5 | 7 | 7 |
| **Total** | **24** | **36** | **45/70** |

## Scorecard: start to end of this run

| Area | Cycle 0 (f7dc03f) | Cycle 3 (v0.2.0) |
|---|---|---|
| Gameplay | 4 | 9 |
| Code quality | 6 | 7 |
| Tests | 5 | 9 |
| Performance | 4 | 8 |
| Accessibility | 3 | 7 |
| Robustness | 3 | 8 |
| Security | 7 | 9 |
| Release | 2 | 7 |
| **Total** | **34/80** | **64/80** |
| Benchmark | 24/70 | 45/70 |
| Audit probes passing | 7/27 | 27/27 |

## Remaining backlog (priority order)
1. **Device test on a real iPhone and iPad** (needs Xcode on the Mac). Checks: frame time, VoiceOver pass, safe areas.
2. **AI quality (5/10):** defend threatened cities, gang up on weak units, retreat damaged units to heal.
3. **Game modes (5/10):** set the number of opponents and map size; local pass-and-play (hotseat).
4. **Depth:** a siege unit, a unit cap per city (level + 1), fish and wild game resources, and walls that stop income when besieged.
5. **Visual and juice:** a different look per realm for basic units, city growth visuals, a level-up celebration, and sound (with a mute setting).
6. **Accessibility:** a VoiceOver-friendly list of units and cities as an alternative to the canvas; larger hit targets at minimum zoom.
7. **Code:** split `renderSelectionPanel` (unit, city and tile panels). Consider ES modules with a build step once a bundler is acceptable; the no-build, file:// requirement is why plain scripts are used now.
8. **Release:** TestFlight internal testing, following `docs/RELEASE_CHECKLIST.md`.
