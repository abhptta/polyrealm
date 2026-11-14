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
