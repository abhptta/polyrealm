# Changelog

All notable changes to PolyRealm. Versions follow [Semantic Versioning](https://semver.org/):
bump `package.json`, `APP_CONFIG.VERSION` in `web/js/config.js` and `CACHE` in `web/sw.js` together.

## 1.0.0-rc1 (2026-12-06)

First shareable release candidate: accounts and a shared leaderboard, German as the default language, a decisive Dominion mode, and a ready-to-publish GitHub Pages setup. Do not push until you have followed `docs/GO_LIVE.md`.

### Added
- **Accounts and a shared leaderboard (optional).** Email magic link or one-time code (no passwords). On first sign-in you pick a unique display name. Chronicle (all-time) and Daily Realm (per day) boards show the top 50 plus your rank. Guest play stays fully playable offline; scores queue on the device until you are signed in and online. Uses the vendored supabase-js client (`web/vendor/supabase.js`, no CDN). `config.js` keeps `SUPABASE_URL` and `SUPABASE_ANON_KEY` empty by default, so the online UI stays hidden until you fill them. Never commit a service-role key.
- **Two languages.** German (Hochdeutsch with Swiss spelling, ss not ß) is the default. English is offered on first launch and in Settings, and is saved on the device. UI, Codex tips, tutorial, achievements, game-over and the share page go through `web/js/i18n.js`. Realm, unit and tech names stay in the board language (Gondor, Spartan, Forestry).
- **Dominion mode (default).** A gold Crown Stone stands mid-board (the whole pass on the Great Wall). From turn 10, hold it alone for 6 rounds to win; taking every rival city still wins. Codex, tips, HUD and the AI cover it.
- **Share page and QR.** `web/share.html` is bilingual (German first) with Add-to-Home-Screen steps. `node tools/make-qr.js [url]` writes `web/share/qr.png`, `web/share/qr-card.png`, and copies under `share/` for a print pamphlet. The committed QR uses a placeholder URL.
- **Go-live docs and a Pages workflow.** `docs/GO_LIVE.md` is the exact checklist. `.github/workflows/pages.yml` deploys `web/` and can inject the anon key from Actions secrets via `tools/apply-online.js` (the committed config stays empty). Do not push until you are ready.
- In-game feedback form (mailto to `FEEDBACK_TO`). The address is left empty on purpose; Send stays disabled until you set it. Players can copy the text.

### Changed
- **Smart AI retuned.** Retreat as a “smart” tactic was a net loss, so the smart bundle keeps retreat off (Normal already did; Hard and Extreme still use it). A 200-game no-retreat probe was 54–46 vs classic; the 400-game paired confirmation is 48–52 (smart K/L 1.04 vs classic 0.96). Wins are not yet at or above classic; further tactic work is the next balance pass.
- **Weak realms.** Elves start with 7 gold. Samurai spearmen cost 1 less. Indian AI leans on swordsmen as well as spears.
- **Seat-draw on Southwest Mountains.** The mountain seat is a coin flip between Dwarves and Mordor when the player is neither (it used to always be Mordor).
- The PWA works from a project-pages sub-path (`scope` `./`, relative `sw.js`). The offline test also runs under `/polyrealm/`.

### Fixed
- Default mode is now Dominion, so games more often end before the turn cap. (Conquest survival tests force Conquest so they still measure the old metric.)

## 0.7.0 (2026-11-22)

Improvement round 7: fair AI, a game story at the end, achievements and a Daily Realm (decisions r7u1-r7u4 in `docs/decisions.tsv`).

### Added
- **End-of-game story.** The game-over screen now shows:
  - a score breakdown bar (cities, research, land, army), with the difficulty bonus written out as raw × bonus = final
  - a score-over-time chart for every realm
  - the final ranking, with each realm's cities or the turn it fell
  - enemies defeated, units lost, units trained and cities taken
  - Stats are saved with the game.
- **Goal stated up front.** The start toast and the in-game menu say what wins: take every rival city (Conquest) or the highest score at turn 30 (Chronicle).
- **Achievements.** There are 16 badges, from Settler and Baptism of Mud to Legend (win on Extreme) and Daily Ruler.
  - Each unlocks once, with a toast and a sound, and is kept on this device.
  - You can open the list from the launcher and the in-game menu.
  - Only solo games count: never pass-and-play or AI simulations.
- **Daily Realm.** Every calendar day gives one world, the same for everyone: the date picks the map (from 8), your realm and the seed.
  - Fixed rules: 3 rivals, Normal, Chronicle.
  - The launcher shows today's world and your best score, kept locally for 60 days.
  - It works offline and needs no server.

### Changed
- **The AI no longer favours the top-left of the board.** Every choice between equal options (exploring, goals, steps, retreats, defence, escorts, ships, attack targets) used to go to whichever came first in board order. A tiny per-game, per-turn noise now breaks those ties evenly.
- **Great Wall rebalanced.** The two sites beside the pass moved out to the flanks, each with a village and a gold vein. North and south now win equally, and realms range 4-30% instead of 2-34%.

### Fixed
- How to play and Settings opened behind the launcher card, so they looked broken from the start screen.
- Saves now keep the Extreme AI start bonus flag, so reloading no longer grants it a second time.

## 0.6.0 (2026-11-22)

Round 6: map structures, the Great Wall, up to ten realms and Extreme difficulty (decisions r6u1-r6u5 in `docs/decisions.tsv`).

### Added
- **Ruined cities** (broken walls and a toppled tower). A unit that starts its turn on one can pay 5 gold to revive it as a level 3 city of its realm. There are no level-up rewards for this.
  - They exist from the start only: generated maps get max(2, size/8), and each premade map has 2. Cities taken in war are captured, never razed.
  - The AI revives a ruin before spending its gold elsewhere, and heads for known ruins. There is also a Codex entry and a tip.
- **Battlefields**: brown mud patches of 3-5 tiles, placed between capitals on generated maps and marked on premade maps.
  - When a fight involves a unit standing on mud, every unit on that patch, yours and the enemy's, becomes a Veteran (+5 max HP, fully healed). Each unit can be promoted once.
  - Promotions show gold chevrons rising with a "Veteran!" banner, staggered when several units are promoted at once.
  - Mud can't be farmed. There is a Codex entry and a tip.
  - The AI prefers fights that promote more of its own units than the enemy's, and breaks movement ties toward mud.
- **Great Wall** (premium premade map): a 4-tile-thick impassable ridge runs from edge to edge, with three capital sites on each side.
  - The only crossing is one thin pass, and the whole pass is battlefield mud. More mud lies at both ends.
  - No unit can enter the ridge, dragons included. The lakes are landlocked, so there is no sea route around it.
  - On ridge maps the AI walks by real road distance, so it finds the pass.
- **Opponents 1-9**: fight any number of rivals up to all nine other realms.
  - Generated boards keep their size up to 6 realms and grow by sqrt(realms / 6) beyond that, to a maximum of 48. For example, Continental Medium goes from 24 to 31 and Southwest Mountains Large from 36 to 47.
  - Capital spacing tightens to match, and Shattered Isles carves up to 12 island regions.
  - Premade worlds have six capital sites, so they allow 5 rivals at most. The picker disables 6-9 and a note explains why.
- **Extreme difficulty** (for pros): Hard's tactics, plus:
  - income +4 and +4 start gold
  - research at 70% cost, up to two techs a turn
  - bigger armies, and earlier growth spending
  - These bonuses go to AI realms only.

### Balance (seeded AI-vs-AI, 400 games each)
- Difficulty order, one seat each: Easy 0%, Normal 10%, Hard 30%, Extreme 60% of games won. Extreme vs Hard, 2 seats each: 67% to 33%.
- Realm win rates:
  - random maps 13-36% (fair 25%)
  - premade maps 16-33%
  - ten realms in one game 6-18% (fair 10%); 61% of realms survive to turn 60
- Battlefields cause about 7-14 promotions per game (Great Wall about 31).
- Great Wall, six realms (fair 17%): Knights 34% down to Mordor 2%. Realms fight their own half first, and about 1 unit per game crosses the pass. Open issue: the southern sites win more than the northern ones, and Mordor's dry start is always a northern site.
- Performance (`tools/audit.js`) with 10 realms on 47x47: a frame draws in 3.1 ms, 12.5 ms while pinch-zooming, and the AI turn takes 9.3 ms.

## 0.5.1 (2026-11-22)

Dragon and Spartan rework: the Dragon is the late-game top unit, the Spartan second (see `docs/ai-sim.txt`).

### Changed
- **Dragon**: 22 gold (was 14), 28 HP (was 20), attack 6 (was 4), defence 3 (was 2); still range 2, 3 moves, flying, one per realm.
  - Dragonlore is now tier 5 and needs Chivalry, Siegecraft (after Masonry) and Smithing: 7 techs in all.
  - It can only be trained in a level 4 city; the city panel says so.
- **Spartan**: 9 gold (was 7), 16 HP (was 14), attack 4 (was 3), defence 4; Phalanx is now tier 4 and needs Bronzework and Smithing.
- Combat power (health x (attack + defence)): Dragon 252, Spartan 128, then Knight 105, Swordsman 84, Berserker 72, Warship 60, Axeman 48, Catapult 40. The Dragon and Spartan are also the two most expensive units.
- Research screen and Codex list every tech a tech needs; the Codex shows the Dragon's city level and new Spartan and Dragon notes; new one-time tips for both.
- Realm balance after the change: Elves' Archers and Dwarves' Spartans cost 1 gold less (their realm perks); the Indian Empire starts with +1 gold (was +2), since it led premade maps at 37%. Azure's and Dwarves' AI research paths follow the new prerequisites.
- AI simulation reports the average first turn each elite unit is trained.

### Balance (seeded AI-vs-AI, 4 Normal AIs)
- First Dragon: turn 27.6 -> 38.2 on random maps (by turn 20 in 20% -> 4% of games, 400 games); turn 29.5 -> 39.0 on premade maps (9% -> 1%). Dragons trained per game 8.7 -> 3.3, kills per loss 4.25 -> 11.18.
- Spartan: first trained around turn 29 (unchanged, mid game); kills per loss 1.39 -> 1.95, the best of all land units after the Dragon (Catapult excepted, which strikes from range).
- Realm win rates, 400 games each (fair share 25%): random maps 17-33%, premade maps 22-34% (`docs/ai-sim-realms-400.txt`).

## 0.5.0 (2026-11-15)

Round 4: new realms, new units and premium maps (see `docs/QUALITY_REVIEW.md`, `docs/ai-sim.txt`, `docs/audit-r4.txt`).

### Added
- Four new realms, each with its own colours, crest, city style, start unit and tech, perk and AI personality:
  - **Samurai** (blossom crest, tiered keeps): start Spearman + Drill; +1 damage when attacking at full health; AI fields swordsmen and archers.
  - **Indian Empire** (lotus crest, domed palaces): start Warrior + Farming; harvests cost 1 gold less and +2 starting gold; AI grows first and guards with spearmen.
  - **Chinese Empire** (jade crest, pagodas): start Archer + Archery; the capital pays +1 extra gold; AI favours archers and siege.
  - **Knights of Elysium** (winged crest, spires): start Rider + Riding; resting units heal 3 HP instead of 2; AI favours knights.
- Every realm (old and new) now has an AI personality: preferred units and research, shown in the Codex ("As a rival: ...").
- Codex: a Realms section with each realm's crest, start, perk and AI style.
- Four new foot soldiers with their own sprites, icons, Codex notes and tips, and a new Warfare branch in the tech tree:
  - **Spearman** (Drill, 3 gold): braces, +50% against mounted units and dragons.
  - **Swordsman** (Smithing, 5 gold): sturdy all-rounder with a shield.
  - **Axeman** (Forestry, 4 gold): cleaves, +50% against shield units and ignores the shield wall.
  - **Berserker** (Battle Fury, 6 gold): attack 5, defence 1, no wound penalty.
- The AI trains counters to what it sees (spearmen against cavalry, axemen against shields).
- Four premium premade maps, hand-made fixed boards with six capital sites, marked Premium on setup:
  - **Crown of Peaks**: a ring of mountains around a golden valley of ruins, four passes.
  - **Twin Rivers**: two rivers split the land into three bands, with fords.
  - **The Inland Sea**: every realm shares one great lake with islands.
  - **Frontier Wall**: a mountain wall splits open plains from wild woods, three passes.
- AI simulation: per-realm win rates and per-unit stats, an all-realms experiment and a premade-maps experiment (`AI_SIM_EXP` picks experiments by name).

### Changed
- Large board (36x36, 6 realms) frame time back under target: the dimmed fog layer is cached with the terrain (36x36 about 8.5 ms, 30x30 about 6.5 ms per frame).
- The unit/city panel is capped at 42% of the screen height and scrolls, so it never covers the middle of the map on iPhone.
- Rival realms are now picked with a fair shuffle; the old one rarely picked realms at the end of the list.
- Hard AI research: walls when threatened and real needs beat the realm's research preference.
- Knight costs 6 gold (was 5): at 5 it out-classed the new Swordsman and the two cavalry realms led the 200-game sim (Rohan 38-41%).

### Fixed
- Flaky smoke drag test: seeded randomness, the drag starts on open map, and a lost pointer no longer leaves a stale gesture.
- Shattered Isles e2e no longer depends on one lucky seed (harbour with a shore tile, sail target in explored water, camera framing); passes on seeds 3, 5, 7, 11, 13, 17.
- Passive-survival difficulty test uses 24 seeded games instead of 12, so a small balance change cannot flip its order by chance.

## 0.4.0 (2026-11-15)

Improvement round 3 (see `docs/QUALITY_REVIEW.md`, `docs/ai-sim.txt`, `docs/audit-r3.txt`).

### Added
- Live fog of war: enemy units outside your units' and cities' sight (2 tiles, 3 from a mountain or for flyers) are hidden, not selectable and not listed. Remembered land is dimmed. Battle effects and sounds out of sight do not play. Ranged units only shoot what your realm can see.
- The AI plays by the same fog: per-realm map memory (kept in saves), scouts that explore, and it only reacts to enemies it can see.
- Naval play: Seafaring tech, harbours built on water in your borders, land units board boats there (attack 1, defence 1, 3 moves) and go ashore with their own stats, Warships (range 2, stay on water), Fish to catch. The AI builds harbours, crosses the sea on a real sea route and keeps boats away from warships and dragons.
- Shattered Isles map: every realm starts on its own island.
- AI gathers before attacking a city held by 2+ visible defenders and escorts catapults with a guard (Normal and Hard).
- Siege: an enemy unit next to a city stops that city's gold, unless it has Walls or the realm has Masonry.
- One-time contextual tips (fog, enemy in sight, Seafaring, boats, warships, catapults, army cap, pass-and-play, Shattered Isles), with a Settings switch.
- `tests/seas.js` e2e: harbour, warship, boarding, sea battle, fog and tips with real taps.

### Changed
- Faster drawing: CSS background gradient, terrain cache built at the exact zoom and copied pixel-aligned, territory drawn into the cache (30x30 board: 12.45 -> about 8.4 ms per frame).
- Tests write screenshots to the gitignored `test-output/`; `npm run shots` refreshes the committed feature screenshots.

### Known issues
- Large board (36x36, 6 realms) frame time regressed to about 14 ms (target 12 ms) after the naval and fog drawing landed; next round's first task.
- Under fog, smart AI tactics no longer win more games than the classic AI (200 games: 47% vs 54%), though they still trade units better (kills per loss 1.10 vs 0.90).
- Island games rarely end in 60 turns (86% of realms survive).

## 0.3.0 (2026-11-15)

Improvement round 2, cycles 1 to 3 (see `docs/QUALITY_REVIEW.md` and `docs/ai-sim.txt`).

### Added
- Smarter AI tactics, switched on per difficulty:
  - Normal and Hard: defend threatened empty cities, and focus fire (sure kills first, no suicidal attacks, ranged units shoot first).
  - Hard: also pulls wounded units back to heal and plans research around what it needs.
  - Measured with seeded AI-vs-AI games (`node tools/ai-sim.js`). Over 200 games, smart tactics win 54% vs 47% for the same AI without them. They also hold more cities (5.1 vs 4.1) and lose fewer units per kill (kill/loss ratio 1.09 vs 0.91). Hard wins 68%, Normal 32% and Easy 1%.
- Setup options: 1 to 5 rival realms, and Small, Medium or Large maps. Medium keeps the original sizes.
- Pass-and-play for 2 or 3 people on one device. A full-screen handoff card hides the board between turns, each player keeps their own fog of war, and saves resume on the handoff card.
- Catapult siege unit (Siegecraft tech): shoots 3 tiles away and does 50% more damage to units holding a city, but is fragile up close.
- Army cap: each city supports its level + 1 units. The panel shows "Army n/cap", and the AI follows the same cap.
- Each realm's units carry their own crest. Cities visibly grow: houses, a tower, a tree and stone walls.
- A level-up burst when a city grows.
- Sound effects, synthesised in the browser (no audio files). Settings has a sound switch and a volume slider, and sound starts only after your first tap.
- "Units and cities" list in the menu. It's a VoiceOver-friendly way to play: every unit, city, visible enemy, move and attack is a button with a description, including direction and a battle preview.
- New end-to-end suites: `tests/hotseat.js` and `tests/features.js`.
- A release-hygiene unit test that keeps the offline cache list and version numbers in step.

### Changed
- The selection panel code moved to `web/js/panel.js`, split into unit, city and tile panels.
- Turn flow (`endTurn` / `finishRound`) was rewritten to support several human players.
- The offline cache now includes every script (the new files were missing from it).

## 0.2.0 (2026-11-14)

Quality cycles 0 to 3 (see `docs/QUALITY_REVIEW.md`).

### Added
- AI difficulty Easy, Normal and Hard (Easy is the default).
- Tech tree with 4 branches and 10 techs. Costs grow with your city count, and each realm starts with one tech.
- Spartans: shield-wall infantry that gain defence next to friends and use Shield Bash to push enemies back.
- Dragons: a flying unit that breathes fire on a target and the tiles around it. Each player can have one.
- City level-up rewards: choose one of two at each city level.
- Chronicle mode: a 30-turn game for the best score. Domination is still the default.
- Interactive tutorial on the first game, with skip and replay.
- Codex: units, techs, rewards and rules.
- Turn summary card.
- Next unit button with a ready count.
- In-game menu.
- Settings: colour-blind palette and text size. Both are saved on the device.
- VoiceOver labels and live regions.
- Offline support for the home-screen web app (service worker).
- Content Security Policy.
- Version number shown in Settings.

### Changed
- Saves are now version 2. Version 1 saves are migrated automatically.
- Harvesting needs the matching tech.
- Terrain is drawn from a cache. A 30x30 board on iPad went from 23 ms to 11 ms per frame.

### Fixed
- A damaged save no longer stops the game from starting. It is moved aside and the launcher says so.
- Unexpected errors show a recovery screen instead of a frozen board.

### Developer
- ESLint and EditorConfig.
- Unit tests (`node:test`).
- End-to-end smoke and offline tests.
- Quality audit probes (`npm run audit:quality`).
- `npm start` local server.
- CI workflow (not pushed).

## 0.1.0 (2026-11-14)

- First iOS (Capacitor) and web build of PolyRealm 2.5D.
- Touch controls, saves, and the visual design passes.
