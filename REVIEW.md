# PolyRealm 2.5D — Code Review

Reviewed file: `reference/PolyRealm-original.html` (1,643 lines, single HTML file). Line numbers below refer to that file.
Tested headless in Chrome 156 (Playwright) at desktop 1280×800 and iPhone 390×844 (touch, 3× pixel ratio), on both maps, 8 turns each. Screenshots: `reference/review-shots/`.

## What works
- Launcher → Campaign Setup → game flow, 6 realms, 2 maps (30×30 Southwest Mountains, 24×24 Continental Pangaea).
- No console errors or page errors in any run (4 runs × 8 turns).
- Procedural terrain (water, plains, forest, mountain, ashland), gold ore, villages, Mordor landlocked rule, Dwarves/Mordor mountain spawns.
- Capitals spaced apart: 300 generated games, zero overlapping or adjacent capitals.
- Unit selection, move/attack highlights, combat with terrain defence and counter-attack, city founding on villages, city capture, timber/gold harvesting, city levels, income, fog of war, 3 AI opponents that train, move, attack and capture.
- 2.5D isometric renderer looks clean; mouse drag-pan and wheel zoom work.

## Bugs
| # | Severity | Where | Problem (verified unless marked "by reading") |
|---|---|---|---|
| 1 | High | `runAITurn` L1285-1289 | When the AI captures your city it never calls `checkVictory()`. Verified: AI took the human's only city → no defeat message, End Turn keeps working (turn 2 started). You can never lose. |
| 2 | High | `checkVictory` L1321-1329 | Victory/defeat is only a toast; the game carries on. No game-over state, no "new game". |
| 3 | High | L1285-1289, L1275-1283 | AI city capture changes `city.owner` but not the tile/territory owner (verified: city owner 1, tile owner still 0). AI-founded cities claim no 3×3 territory either, so AI income/healing/borders are wrong. |
| 4 | High | whole file | No save. Closing the app (iOS kills web views in the background) loses the game. |
| 5 | High | `btn-menu` L633-641 | "⚙️ Setup" opens the setup screen with no Cancel; the only way out is "Launch Campaign", which silently wipes the current game. |
| 6 | Medium | `computeUnitActions` L998-1013 | Moves are "teleports" within a square radius: riders jump over water and through enemy units. No pathing. |
| 7 | Medium | `runAITurn` L1272-1318 | AI ignores the `moved`/`attacked` flags and AI units never rest; AI trains a unit every turn with no cap (≈20 AI units by turn 9 vs 1 human unit in tests). Melee AI moves straight-line and gets stuck on water/units. |
| 8 | Medium | L1233-1242 | Healing applies to every unit in friendly territory, even ones that moved/attacked (comment says "stationary"). |
| 9 | Medium | `players[].alive` L694 | Never updated: eliminated realms keep frozen units on the map forever (`runAITurn` returns early with no cities). |
| 10 | Medium | `resizeCanvas` L1363-1366 | Canvas ignores `devicePixelRatio`: on iPhone (3×) the map is drawn at 390×844 and upscaled → blurry. |
| 11 | Medium | input L1611-1633 | No pinch zoom. Two fingers share one `dragStart`, so the map jumps. No `pointercancel`/pointer capture (by reading: a cancelled touch can leave `isDragging` stuck). |
| 12 | Low | `screenToGrid` L1344 | Tap mapping ignores the per-terrain vertical offset (`yOff`), so taps near tile edges on mountains/water can pick the neighbour (by reading). |
| 13 | Low | L417 | Launcher shows a hard-coded timestamp "14 Nov, 14:18". |
| 14 | Low | L891 | `substr` is deprecated. |
| 15 | Low | Gondor (L496) | Bonus "fortified capital & sturdy infantry" is not implemented anywhere. |
| 16 | Low | `findSpawnTile` L816 | If all 300 attempts fail, falls back to the map centre without checking water/other capitals (not observed in 300 games; by reading). |
| 17 | Low | renderLoop L1407 | Redraws the whole map 60×/s even when nothing changes, and calls `getUnitAt`/`getCityAt`/`validMoves.some` for every tile every frame → battery drain on phones. |

**Status (phase C):** all 17 fixed and covered by `npm test` where testable. Three more bugs were found while testing and fixed:
- #18: founding a city next to another city stole that city's own tile (territory claim overwrote it), so a city could sit on enemy ground.
- #19: "city upgraded" toasts fired for AI cities too, leaking AI information and spamming the screen.
- #20: on iPhone portrait the Campaign Setup screen was taller than the screen and its top (title) was cut off and unreachable (`justify-content:center` + scrolling, L120-131). Fixed.

## Missing for a "full" game
- Win/lose screen with stats and "Play again"; player elimination.
- Save / continue (auto-save).
- Smarter AI (respect move rules, defend, don't spam units).
- Movement rules: pathing, terrain cost, units can't act on the turn they're trained (Polytopia rule — design choice).
- Tech tree / research, roads, ports/boats, more unit types, city upgrades with choices.
- Turn summary (what the AI did), unit list / "next unit" button.
- Difficulty, number of opponents, map seed, settings, sound/haptics, tutorial.

## iPhone / iPad issues
- **Tap targets**: action buttons are ~28px high (`.act-btn` 7px padding, 12px font); Apple recommends at least 44×44 pt.
- **Layout (iPhone portrait)**: the top HUD wraps onto two rows and the "Turn N" toast overlaps the Setup button (`review-shots/iphone-*-turn9.png`). The selection panel's `min-width:240px` plus End Turn nearly fills 390px.
- **Safe areas**: no `viewport-fit=cover` and no `env(safe-area-inset-*)`; the HUD will sit under the notch/Dynamic Island and the home indicator.
- **Height**: `100vh` (L22) is taller than the visible area in iOS Safari when browser bars show.
- **Gestures**: no pinch zoom (see #11); `user-scalable=no` disables browser zoom too, so pinch must be built in.
- **Orientation**: works in both, nothing orientation-specific breaks, but the canvas isn't re-rendered at the right pixel ratio.
- **Performance**: see #10 and #17.

## Gaps against the game concept (`docs/GAME_CONCEPT.md`)
The concept document is the design source of truth. Where the original game differed:

| Concept says | Original game | Status after phase C |
|---|---|---|
| Single `.html` file, zero dependencies, double-click to run | Yes | Source is now split into `web/` (still zero-dependency, still opens by double-click). `node tools/build-single-file.js` rebuilds the single file `dist/polyrealm.html`. |
| Launcher card with **Open** | Yes (hard-coded timestamp) | Kept **Open**, added **Continue** for saved games. |
| Gondor: strong defensive cities, heavy infantry | Not implemented | Done: +50% defence in own cities, +1 DEF Warriors/Knights. |
| Rohan: swift mounted riders | Start unit only | Unchanged (start Rider). |
| Elves: excel in forests, long-range archery | Start Archer only | Done: +50% defence in forests (was +25%). |
| Dwarves: bonus gold from ore | Yes | Unchanged. |
| Mordor: landlocked, aggressive military output | Landlocked only | Done: Warriors/Knights cost 1 less. |
| Azure Imperium: boosted early research | +3 gold (no research exists) | Gap: needs the tech tree. |
| Tech tree (Configuration section, "Tech/Recruitment drawers") | Missing | Gap → PLAN P1. |
| Harvest Forests, Gold Ore, **Plains Farms** | No farms | Done: Build Farm on plains (+1 pop). |
| Siege engines | Missing | Gap → PLAN P1. |
| AI: expansion, resource harvesting, target prioritisation | Expansion only, straight-line moves | Done: path-aware moves, attacks weakest target, harvests, capped army. |
| Input: pan, **pinch**/wheel zoom, tile selection, path highlighting | No pinch | Done: pinch + drag + tap; reachable tiles highlighted (true path arrows still a gap). |
| Map name "Continental Standard" | "Continental Pangaea" | Kept the in-game name; the concept's "How to run" mentions "Continental Standard". |
