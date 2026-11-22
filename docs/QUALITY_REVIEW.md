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
|---|---|---|---|---|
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
|---|---|---|---|---|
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
|---|---|---|---|---|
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

## Improvement round 2: AI, modes, siege, juice, accessibility (commits 42142ff to a9326c7, v0.3.0)

The priorities came from the cycle-3 backlog and the owner's list: AI quality (5/10), game modes (5/10), depth, juice, accessibility and code. Three cycles:

| Cycle | Work | Commits |
|---|---|---|
| r2c1 | Smarter AI with per-difficulty tactics, AI-vs-AI simulator; selection panel split into `panel.js` | 42142ff, 8cbd4a6 |
| r2c2 | Setup options (1–5 rivals, S/M/L maps); pass-and-play with handoff screen and per-player fog | 37f9cd8, 5ec569c |
| r2c3 | Catapult, unit cap, realm crests, city growth, level-up burst, sound with mute/volume, units-and-cities list | a9326c7 |

**AI measured, not guessed.** `node tools/ai-sim.js 200` runs seeded 4-realm games, 60-turn limit (`docs/ai-sim.txt`, chart in `docs/ai-sim.html`):

| Matchup (200 games) | Wins | Survived | Cities at end | Kills per loss |
|---|---|---|---|---|
| Smart tactics | 54% | 76% | 5.1 | 1.09 |
| Classic (same economy, no tactics) | 47% | 71% | 4.1 | 0.91 |
| Easy / Normal / Hard | 1% / 32% / 68% | 12% / 59% / 91% | 0.4 / 3.5 / 11.0 | 0.36 / 0.92 / 1.40 |

Ablation over 60 games, one tactic switched on at a time against classic (wins): focus fire 60/40, planned research 58/42, retreat 52/48, defend 50/50. Defend matters less in AI-vs-AI because AIs rarely leave cities empty, but it is what stops a human sniping an empty capital, so it stays on.

**Proven findings this round.**
1. The offline cache (`web/sw.js` SHELL) was missing `panel.js` and `hotseat.js` after r2c1 and r2c2. An offline install of those builds would have broken. Fixed in a9326c7, and a unit test now fails if any script in `index.html` is missing from SHELL or if the version numbers disagree.
2. At ATK 4 the catapult one-shot a full-HP warrior in a walled city (13 damage). It is now ATK 3: 9 damage there, 6 in the field. The e2e test asserts there is no one-shot.
3. With 40 seeds, the smart-vs-classic unit test flipped (16–24) after the catapult landed, while the 200-game simulation still favoured smart. The test had not pinned setup settings and faction the way the tool does. Now it does, and it compares cities held, which is the steadier signal.
4. Performance got slightly worse: city growth details and realm crests cost about 1.2 ms per frame on the 30×30 board (11.2 → 12.45 ms). The new Large board (36×36, 6 realms) is at 15.68 ms, just inside 16 ms. That is the first thing to optimise (cache city sprites per level and realm).

| Area | Cycle 3 | Round 2 | Evidence |
|---|---|---|---|---|
| Gameplay | 9 | 9 | Setup options, pass-and-play, catapult and unit cap. Still no naval play or live line of sight. |
| Code quality | 7 | 8 | 119-line `renderSelectionPanel` split into unit, city and tile panels. AI tactics are data flags per difficulty. Turn flow handles several humans through `me()` and `isHuman()`. Classic globals remain, by design. |
| Tests | 9 | 9 | 40 unit tests. 4 e2e suites (smoke, hotseat, features, offline), all passing on the web build and on the single-file build. Seeded AI-vs-AI simulator. Still no device run. |
| Performance | 8 | 7 | 30×30: 12.45 ms per frame; 36×36 with 6 realms: 15.68 ms; AI turn with 5 rivals: 4.0 ms (`docs/audit-r2.txt`). There is very little headroom on the Large board. |
| Accessibility | 7 | 8 | Units-and-cities list: every unit, city, visible enemy, move and attack is a real button with a description (direction on the drawn map, HP, battle preview), so the game can be played without the canvas. Sound has a mute switch and volume. Not yet tried with VoiceOver on a device. |
| Robustness | 8 | 8 | The new save fields (`current`, `handoff`, `fog`, `goldMark`) are optional. `validateSave` rejects a `current` that isn't a human. A saved game resumes on the handoff card, never on another player's board. |
| Security | 9 | 9 | Unchanged: strict CSP, no remote URLs, DEV_MODE false. Sound is synthesised, so there are no media files. |
| Release | 7 | 7 | 0.3.0 everywhere, with a test that checks the version numbers agree. CHANGELOG updated. No TestFlight yet (needs Xcode). |
| **Total** | **64** | **65/80** | `docs/audit-r2.txt`: 29/29 probes pass (2 new: Large-board frame time, 5-rival AI turn) |

| Benchmark | C3 | Round 2 | Why |
|---|---|---|---|
| Visual polish | 7 | 8 | Realm crests on every unit token. Cities gain houses, a tower, a tree and walls as they grow. Catapult sprite. |
| AI quality | 5 | 7 | Defends, focuses fire, retreats, plans research, and is measured. It doesn't coordinate attacks or use terrain on purpose. |
| Depth | 7 | 8 | Catapult siege role, unit cap. No naval play. |
| Game modes | 5 | 7 | Custom setup and pass-and-play. No online play (by design: no server). |
| Onboarding | 6 | 6 | The codex now explains the army cap, pass-and-play and the units list, and has a catapult entry. The interactive tutorial is unchanged. |
| Performance | 8 | 7 | See above. |
| Juice & feedback | 7 | 8 | Synthesised sound for every action, catapult stone arc and dust, city level-up burst. |
| **Total** | **45** | **51/70** | |

## Improvement round 3: performance, fog, naval, AI, tips (commits after 364f9ec to v0.4.0)

| Cycle | Work |
|---|---|
| r3c1 | Frame-time work; live fog of war with fair AI (memory + scouts); naval play (Seafaring, harbour, boats, warships, fish) and the Shattered Isles map; tests write screenshots outside committed paths |
| r3c2 | AI gather/escort; contextual tips; naval AI sea-route pathing and threat avoidance; siege income rule; codex entries |
| r3c3 | Release 0.4.0: docs, sim, audit, single-file and e2e runs, Mac sync |

**AI under fog, 200 seeded games (`docs/ai-sim.txt`).**

| Matchup | Wins | Survived | Cities | Kills per loss |
|---|---|---|---|---|
| Smart / classic | 47% / 54% | 72% / 73% | 4.5 / 4.7 | 1.10 / 0.90 |
| Easy / Normal / Hard | 1% / 35% / 65% | 18% / 55% / 84% | 0.5 / 3.9 / 10.1 | 0.33 / 0.90 / 1.51 |
| Shattered Isles: Normal / Hard | 45% / 55% | 87% / 86% | 2.0 / 2.1 | 0.89 / 1.08 |

Naval per isles game: 3.6 harbours, 37.7 boardings, 13.2 landings abroad, 5.2 back home, 15.4 boats sunk, 2.3 warships.

**Proven findings.**
1. Large-board frame was 15.5 ms: gradient fill 4.6 ms and rescaled cache copy 5.4 ms. Fixed mid-round (4.2 ms), but by release the Large board is back at 14.0-14.8 ms (3 audit runs) after naval/fog drawing; 30x30 stays at 8.3-8.5 ms. Not fixed in this round: first backlog item.
2. Under fog the smart AI lost its win edge (it still wins trades). Gather-before-attack as first written made it worse (38/63); waiting only against 2+ visible defenders for one turn is neutral (54/46 alone).
3. Boats were not "bobbing": half were sunk, 44% of them by dragons, and greedy steps landed them back on home headlands. Fixed with a sea-route distance field and threat avoidance (sunk 19.5 -> 15.4 per game); unit test fails on the old code.
4. Fog leaks: enemy battle effects showed over unexplored land in a smoke screenshot. Effects and sounds are now gated by what the viewer sees, with a unit test.

| Area | Round 2 | Round 3 | Evidence |
|---|---|---|---|---|
| Gameplay | 9 | 10 | Live fog, naval play, Shattered Isles, siege income |
| Code quality | 8 | 8 | `vision.js`, `naval.js`, `tips.js` as small modules; AI tactics still data flags |
| Tests | 9 | 9 | 52 unit tests, 5 e2e suites (new `seas.js`), green on web and single-file builds; no device run |
| Performance | 7 | 7 | 30x30 8.4 ms (was 12.45); Large board 14.0-14.8 ms fails the 12 ms target (`docs/audit-r3.txt`) |
| Accessibility | 8 | 8 | Tips are a live region with keyboard buttons; hidden enemies are also hidden from the units list |
| Robustness | 8 | 8 | AI memory and boat state survive saves |
| Security | 9 | 9 | Unchanged |
| Release | 7 | 7 | 0.4.0 everywhere; tests leave the tree clean |
| **Total** | **65** | **66/80** | audit: 27/29 probes (2 Large-board frame probes fail) |

| Benchmark | Round 2 | Round 3 |
|---|---|---|
| Visual polish | 8 | 8 |
| AI quality | 7 | 8 (fair fog, scouts, naval, gather/escort; win edge lost) |
| Depth | 8 | 9 |
| Game modes | 7 | 8 |
| Onboarding | 6 | 7 |
| Performance | 7 | 7 |
| Juice & feedback | 8 | 8 |
| **Total** | **51** | **55/70** |

## Improvement round 4: realms, units, premium maps (commits 858631b to v0.5.0)

| Cycle | Work |
|---|---|
| r4c1 | Large board under 12 ms (dim layer composited into the terrain cache); seeded smoke test, drag starts on open map, stale-pointer fix |
| r4c2 | Spearman, Swordsman, Axeman, Berserker: counters, Warfare branch, sprites, icons, AI counter-picks, codex, tips |
| r4c3 | Samurai, Indian Empire, Chinese Empire, Knights of Elysium with perks and AI personalities; four premium premade maps; fair rival shuffle; realm/unit sim stats |
| r4c4 | Balance (Knight 6 gold), v0.5.0 release, docs, audit, sims |

**Realm win rates, 200 seeded games each, 4 Normal AIs (`docs/ai-sim.txt`; fair share 25%).**

| Realm | Random maps | Premade maps |
|---|---|---|
| Knights of Elysium | 35% | 29% |
| Rohan | 31% | 18% |
| Azure Imperium | 30% | 25% |
| Samurai | 27% | 26% |
| Chinese Empire | 26% | 31% |
| Mordor | 25% | 26% |
| Gondor | 22% | 23% |
| Dwarves | 21% | 18% |
| Indian Empire | 17% | 32% |
| Elves | 16% | 24% |

Units, random maps (trained per game, kills per loss): warrior 36.2/0.48, archer 20.1/1.11, rider 20.1/0.30, knight 19.6/1.44, spearman 15.2/0.46, swordsman 14.9/0.91, spartan 11.1/1.38, dragon 8.8/4.24, axeman 8.1/0.65, berserker 6.3/1.50, catapult 1.8/6.69. No unit is both common and efficient; dragon and catapult trade well but are rare and expensive.

**Proven findings.**
1. Rival picks used `sort(() => random - 0.5)`, which is biased: the realms at the end of `FACTIONS` (the four new ones) got 24-40 seats in 200 games against 144 for Rohan. Replaced with Fisher-Yates; seats are now 64-106.
2. An Indian perk that adds farm population won 51-59% of premade games even at a higher farm price: premade games end on score (93-99% of realms survive), and population per tile snowballs into city levels. A gold perk (harvests 1 cheaper, +2 start gold) gives 17%/32%.
3. Rohan's 38-41% was the Knight, not Rohan's AI (cutting its rider lean made it worse). Knight 5 -> 6 gold brings Rohan to 31% and keeps every realm within 16-35%.
4. The seas e2e only passed on its one seed; three hidden assumptions (shore tile, explored target, camera framing) broke when randomness shifted. Now passes on 6 seeds.

| Area | Round 3 | Round 4 | Evidence |
|---|---|---|---|
| Gameplay | 10 | 10 | 10 realms, 11 land units with counters, 7 maps |
| Code quality | 8 | 8 | `maps.js` and `soldiers.js` as small modules; realm perks are one rule each |
| Tests | 9 | 9 | 56 unit tests, 5 e2e suites, green on web and single-file builds; seas test seed-robust |
| Performance | 7 | 9 | Large board 2.02 ms static, 7.88 ms pinch-zoom (`docs/audit-r4.txt`) |
| Accessibility | 8 | 8 | Realm cards keep text labels; colour-blind palette covers the new realms |
| Robustness | 8 | 8 | Premade boards and realm AI survive saves |
| Security | 9 | 9 | Unchanged |
| Release | 7 | 7 | 0.5.0 everywhere |
| **Total** | **66** | **68/80** | audit: 31/31 probes |

## Improvement round 7: fair AI, end-of-game story, achievements, Daily Realm (commit 8d11577 to v0.7.0)

| Unit | Work |
|---|---|
| r7u1 | AI tie-breaks: equal choices no longer go to the first tile in board order. Great Wall pass sites moved to the flanks with a village and a gold vein each |
| r7u2 | Goal stated at start and in the menu. End screen: score breakdown (raw × bonus), score-over-time chart, ranking, battle stats. Saves keep stats and the Extreme start-bonus flag |
| r7u3 | 16 local achievements with toasts and a screen. Fixed How to play and Settings opening behind the launcher |
| r7u4 | Daily Realm: date-seeded world, realm and seed; fixed Chronicle rules; local best per day |

**Balance, 400 games each (`docs/ai-sim.txt`).**

| Check | v0.6.0 | v0.7.0 | Fair share |
|---|---|---|---|
| Realms, random maps, 4 seats | 13-36% | 18-33% | 25% |
| Realms, premade maps, 4 seats | 16-33% | 15-32% | 25% |
| Ten realms in one game | 6-18% | 5-19% | 10% |
| Great Wall, six realms | 2-34% | 7-26% | 17% |
| Difficulty: Easy / Normal / Hard / Extreme | 0 / 10 / 30 / 60 | 0 / 10 / 32 / 59 | ordered |
| Extreme vs Hard | 67 / 33 | 68 / 32 | Extreme ahead |

**Proven findings.**
1. On Great Wall the southern sites won more. A vertical flip showed that part of the edge followed the AI's board scan order and part followed the map. With the tie-breaks in, 80 salts pick equally near frontier tiles in all four quadrants (unit test). The map change then evened the north and south sites (22-23% each in 200 games).
2. The launcher's How to play and Settings had opened behind the launcher since they were added: z-index 96 and 92, under the launcher's 100. No test clicked them from the start screen; one does now, and it failed before the fix.
3. Reloading an Extreme game re-granted the AI's one-off start gold, because the flag wasn't saved. Fixed and tested.
4. Smart tactics now lose to classic tactics on the same economy (40/60, was 45/55 in v0.6.0). The gap was already there before this round; see the backlog.

| Area | Round 4 | Round 7 | Evidence |
|---|---|---|---|
| Gameplay | 10 | 10 | Achievements and Daily Realm add goals between games |
| Code quality | 8 | 8 | `stats.js`, `achievements.js` and `daily.js` are small modules; one tie-break helper |
| Tests | 9 | 9 | 67 unit tests, 5 e2e suites, green on web and single-file builds |
| Performance | 9 | 9 | 47×47 board with 10 realms: 2.73 ms static, 10.06 ms pinch-zoom (`docs/audit-r7.txt`) |
| Accessibility | 8 | 8 | Achievements and stats are text with live toasts; chart has text ranking beside it |
| Robustness | 8 | 8 | Stats validated on load; two real bugs found and fixed this round |
| Security | 9 | 9 | No network, no backend; Daily seed is local |
| Release | 7 | 7 | 0.7.0 everywhere; still no device build |
| **Total** | **68/80** | **68/80** | audit: 34/34 probes |

**Benchmark against the reference game (70).**

| Axis | v0.6.0 | v0.7.0 | Why |
|---|---|---|---|
| Visual | 8 | 8 | Unchanged board art; new screens match the style |
| AI | 8 | 8 | Fairer (no scan-order bias), not stronger |
| Depth | 10 | 10 | Unchanged |
| Modes | 8 | 9 | Daily Realm: one shared seeded world per day |
| Onboarding | 7 | 8 | Goal stated at start and in the menu; the launcher's How to play now actually opens |
| Performance | 9 | 9 | Unchanged |
| Juice and meta | 8 | 9 | End-of-game story (chart, ranking, breakdown), achievement toasts |
| **Total** | **58/70** | **61/70** | |

## Scorecard: start to end

| Area | Cycle 0 (f7dc03f) | Cycle 3 (v0.2.0) | Round 2 (v0.3.0) | Round 3 (v0.4.0) | Round 4 (v0.5.0) | Round 7 (v0.7.0) |
|---|---|---|---|---|---|---|
| Gameplay | 4 | 9 | 9 | 10 | 10 | 10 |
| Code quality | 6 | 7 | 8 | 8 | 8 | 8 |
| Tests | 5 | 9 | 9 | 9 | 9 | 9 |
| Performance | 4 | 8 | 7 | 7 | 9 | 9 |
| Accessibility | 3 | 7 | 8 | 8 | 8 | 8 |
| Robustness | 3 | 8 | 8 | 8 | 8 | 8 |
| Security | 7 | 9 | 9 | 9 | 9 | 9 |
| Release | 2 | 7 | 7 | 7 | 7 | 7 |
| **Total** | **34/80** | **64/80** | **65/80** | **66/80** | **68/80** | **68/80** |
| Benchmark | 24/70 | 45/70 | 51/70 | 55/70 | 57/70 | 61/70 |
| Audit probes passing | 7/27 | 27/27 | 29/29 | 27/29 | 31/31 | 34/34 |

## Remaining backlog (priority order, after round 7)
1. **Smart tactics lose to classic** on the same economy (40/60 in 400 games). Find which tactic (focus fire, retreat, defend, battlefield bias) costs the most by switching each off in sims, then fix or tune it.
2. **Pacing on premade and Great Wall maps:** 93% of realms survive to turn 60 on premade maps, and on Great Wall no city is ever held across the wall. A map goal (hold the pass for N turns) or late-game pressure would make games end.
3. **Weak realms in big games:** Samurai, Elves and Indian Empire win 5-7% with ten realms (fair 10%), and Elves and Dwarves 7-8% on Great Wall (fair 17%). Mordor also gets more seats than the others on random maps (223 against about 150), so its seat draw needs checking.
4. **Device test on a real iPhone and iPad** (needs Xcode on the Mac).
5. **AI under fog:** target memory and finishing island games (92% survival on Shattered Isles).
6. **More resources** (wild game) and roads.
