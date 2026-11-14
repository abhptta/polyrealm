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

## P1 — Close the gaps with GAME_CONCEPT.md
0. **Special units** (owner request): Spartans (shield-wall infantry, +DEF next to friends, mid/late tech) and Dragons (flying, ignores terrain, ranged fire-breath splash, per-player cap, top of the tech tree). Icons, sprites, AI use, balance tests, tutorial/codex entries. Tracked in `docs/QUALITY_REVIEW.md` and `docs/progress.md`.
1. **Tech tree** (concept: Configuration "Tech Tree", "Tech/Recruitment drawers"). Research with gold: e.g. Riding → Knights, Archery → Archers, Mining → Mine Gold, Farming → Farms, Mathematics → Siege. Knights/Archers locked until researched.
2. **Azure Imperium "boosted early research"**: cheaper first techs (needs #1).
3. **Siege engine unit** (Catapult: range 3, weak defence, bonus vs cities).
4. **Path highlighting**: show the route a unit will take, terrain movement cost (forest/mountain cost 2), roads later.
5. **Rohan riders**: +1 move on plains to make "masters of the plains" real.
6. Turn summary: "Mordor captured X, your Warrior was attacked at (x,y)".

## P2 — Polish
- "Next unit" button, unit-done indicators, undo last move.
- Animations for moves/attacks, damage numbers.
- Sound effects + haptics (Capacitor Haptics plugin) with a mute toggle.
- Settings screen (difficulty, number of rivals, map seed, sound).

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

- **Pass-and-play (hotseat)**: not done yet. Fog of war, the HUD and the selection logic assume "player 0 is the only human" in about 30 places, so it isn't a cheap change. Plan: per-player fog, a "Pass the device to <realm>" screen between human turns, human/AI toggle per realm in setup. Estimate: medium (P2).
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
