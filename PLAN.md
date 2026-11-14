# PolyRealm — Roadmap

Priorities come from `REVIEW.md` and the design source of truth `docs/GAME_CONCEPT.md`.
P0 = needed to play a complete game on iPhone/iPad (done in phase C). P1 = closes the gaps with the concept. P2 = polish. P3 = later.

## P0 — Complete, playable game on iPhone/iPad (DONE)
- [x] Fix all review bugs (#1–#20).
- [x] Touch: tap select, one-finger drag pan, pinch zoom; sharp Retina canvas.
- [x] Responsive HUD, safe areas (notch, home indicator), 44px tap targets, portrait + landscape.
- [x] Auto-save after every action and when the app goes to the background; **Continue** on launcher.
- [x] Win (all rival realms eliminated) / lose (no cities) screens, elimination of realms.
- [x] Smarter, capped AI that paths around water, attacks weakest targets and harvests.
- [x] Concept faction bonuses (Gondor, Elves, Mordor), Plains Farms.
- [x] Capacitor iOS wrapper (iPhone + iPad), app icon, single-file build, "Send feedback" button.

## P1: Close the gaps with GAME_CONCEPT.md (done in v0.2.0, Nov 2026)
- [x] **Special units** (owner request):
  - Spartans: shield wall, Shield Bash, needs Phalanx.
  - Dragons: fly, fire-breath splash, one per realm, needs Dragonlore.
  - Both have their own icons, sprites and animations, AI use, balance tests and codex entries.
- [x] **Tech tree:** 4 branches and 10 techs. Cost = tier × cities + 3, and each realm starts with one tech. Units and harvests are locked until researched.
- [x] **Azure Imperium research bonus:** research costs 25% less.
- [x] Turn summary card and Next-unit button.
- [x] City level-up reward choices.
- [x] Chronicle mode: a 30-turn score game with a local best score.
- [x] AI difficulty Easy, Normal and Hard (Easy is the default).
- [x] Interactive tutorial and codex.
- [x] Ancient ruins and veterans.
- [x] Settings: colour-blind palette and text size.
- [x] Saves: versions, migration, and recovery of damaged saves.
- [x] Offline PWA.
- [x] CSP, CHANGELOG, privacy note and release checklist.

## Improvement round 2 (done in v0.3.0, Nov 2026)
- [x] **Smarter AI:** defends cities, focuses fire, retreats to heal (Hard), plans research (Hard). Measured with `tools/ai-sim.js`.
- [x] **Setup options:** 1–5 rivals, Small/Medium/Large maps, and pass-and-play for 2 or 3 people.
- [x] **Catapult** (Siegecraft) and a unit cap per city (level + 1).
- [x] Per-realm unit crests, city growth visuals, a level-up burst, and sound effects with mute and volume.
- [x] A VoiceOver-friendly units-and-cities list.
- [x] `renderSelectionPanel` split into `web/js/panel.js`.

## Next (priority order; see `docs/QUALITY_REVIEW.md` "Remaining backlog")
1. Device test on a real iPhone and iPad. Needs Xcode.
2. **Live line of sight:** hide enemy units outside current vision.
3. **Naval:** a harbour building plus embark and disembark (large change to movement and the AI).
4. **Path highlighting:** show the route and the movement cost of forests and mountains.
5. **Rohan riders:** +1 move on plains.
6. **Haptics** (Capacitor Haptics plugin) and undo last move.
7. More resources (fish, wild game), and walls that stop income when besieged.

## Deliberate differences from GAME_CONCEPT.md
- **Map size:** the concept fixes Southwest Mountains at 30×30. That stays the default (Medium), and Continental Medium stays 24×24. Small (22 / 18) and Large (36 / 32) are opt-in choices in setup.
- **Unit cap:** not in the concept. Each city supports level + 1 units, which keeps late games readable and rewards growing cities. Free units from ruins and rewards may go over the cap.

## P3 — Later
- Online multiplayer (needs a server/back-end; not started on purpose).
- Android build (Capacitor supports it with Android Studio).

## Playing with friends (players only)
Goal: friends can **play and give feedback**, nothing more. They never get the source, settings or dev tools.

How "players only" is guaranteed by design:
- Friends only ever receive the **built static game** (the `web/` files or `dist/polyrealm.html`), never the project folder. The source and git history stay on your Mac.
- Developer/cheat tools only exist when `DEV_MODE: true` in `web/js/config.js`. It is `false` by default, and `node tools/build-single-file.js` refuses to build if it is `true`.
- The game has no accounts, no server and no admin screens, so there is nothing for a friend to administer.
- Feedback goes out through the **💬 Feedback** button: set `FEEDBACK_URL` in `web/js/config.js` to `mailto:you@example.com?subject=PolyRealm%20feedback` or a Google Form link. No back-end, no secrets in the app.

Options (nothing is deployed until you decide):
| Option | Cost | How friends get it | Notes |
|---|---|---|---|
| **A. Web link / PWA** | Free | Host `web/` on a free static host (e.g. GitHub Pages, Netlify, Cloudflare Pages) and send the link. On iPhone: Safari → Share → **Add to Home Screen** → it opens full-screen like an app (manifest + icon are already in `web/`). | Saves stay on each friend's device. Anyone with the link can play, so share it privately. |
| **B. Send the single file** | Free | Send `dist/polyrealm.html`. | Fine on a computer; on iPhone, opening a local HTML file is clumsy, so A is better for phones. |
| **C. TestFlight** | Apple Developer Program (paid, yearly) | Upload the Capacitor build from Xcode to App Store Connect, invite friends by email; they install via the TestFlight app. | Real native app, up to the TestFlight tester limits; testers can send feedback/screenshots through TestFlight. |
| Free Apple ID (Personal Team) | Free | Not suitable for friends: only your own registered devices, and the app stops opening after 7 days. | Use this only for yourself (see `STEPS_TO_IPHONE.md`). |

- **Pass-and-play (hotseat)**: done in v0.3.0. Pick 2 or 3 people in setup. A full-screen card hides the board between turns, and each player keeps their own fog of war.
- **Online multiplayer**: roadmap only (P3); needs a server.

## Suggested improvements (prioritised)
Based on the concept (asymmetric factions, tech tree, tactical AI) and on what I saw playing it headless:
1. **AI difficulty levels** (Easy / Normal / Hard). In tests the AI expands very fast (10–18 AI cities by turn 13 while the test player wandered); a beginner will lose quickly. Easy = slower training, no harvesting; Hard = current AI plus focus on capitals.
2. **Tech tree** (concept core feature, see P1) — gives each turn a real decision and makes Azure's bonus meaningful.
3. **Tutorial / first-game hints**: 5 short tips ("tap your capital to train", "move onto a village, then Found City next turn", "capture next turn" rule) shown once.
4. **Turn summary & "next unit"**: knowing what happened during the AI turn is the biggest clarity gap on a small phone screen.
5. **Save slots** (3 slots + autosave) instead of one autosave.
6. **Sound and haptics** (tap, attack, capture, victory) with mute.
7. **Animations** (unit slide, attack shake, damage numbers) — cheap on canvas, big feel improvement.
8. **Balance pass**: unit costs vs income (income is only +2 early, AI out-produces the player), village density per map size, counter-attack strength.
9. **Accessibility**: colour-blind-safe faction colours/patterns (Rohan green vs Elves green are very close), bigger text option, VoiceOver labels on HUD buttons.
10. **Stats and achievements**: end-of-game stats (turns, cities, units lost), per-faction wins.
