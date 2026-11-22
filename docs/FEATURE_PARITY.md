# Feature parity — reference game vs PolyRealm

The owner's quality bar is *The Battle of Polytopia*. This matrix lists the reference game's public features (summarised in our own words) and PolyRealm's status. PolyRealm implements ideas in **original form only**: own names, art, numbers and text. Nothing is copied.

Sources (checked 14 Nov 2026, public community wiki, read via its API because the page blocks fetch tools): polytopia.fandom.com pages *Technology*, *Game Modes*, *City*, *Units*, *Tribes*, *Ruins*, *Stars*, *Buildings/Monuments*.

Status as of improvement round 2 (v0.3.0). Status: **have** / **partial** / **missing**. Priority: P1 = do in this run, P2 = next, P3 = later/maybe.

| Area | Reference feature (paraphrased) | PolyRealm status | Priority | PolyRealm form (original) |
|---|---|---|---|---|
| Modes | 30-turn score mode with a difficulty multiplier | have | P1 | "Chronicle" mode: 30 turns, score from cities, levels, units, research, kills × difficulty bonus |
| Modes | Domination: last realm standing, no turn limit | have | – | "Conquest" (current default) |
| Modes | Creative/custom: pick map, opponents, difficulty | have | – | Setup picks map, realm, 1–5 rivals, Small/Medium/Large board, difficulty, mode |
| Modes | Tutorial / boot camp | have | P1 | Guided first-run tutorial |
| Modes | Pass-and-play local multiplayer | have | – | 2 or 3 humans on one device, full-screen handoff card, separate fog per player |
| AI | Four bot levels; higher = more aggressive and more starting income | have | – | Easy / Normal / Hard: income, aggression, and tactics (defend, focus fire, retreat, planned research), measured by AI-vs-AI sims |
| Tribes | Many tribes, each with a unique starting tech and unit | have | – | 10 realms, each with its own colours, crest, city style, start unit, start tech, perk and AI personality |
| Tech | 3-tier branching tree; cost = tier × cities + base | have | P1 | 4 branches, 10 techs (tiers 1–4), cost = tier × cities + 3; Azure pays 25% less |
| Tech | Techs unlock units, harvests, buildings, abilities | have | P1 | Riding→Rider, Archery→Archer, Forestry/Farming/Mining harvests, Chivalry→Knight, Phalanx→Spartan, Dragonlore→Dragon |
| Economy | Stars per turn from city levels; capital bonus | have | – | Gold per turn |
| Economy | One-time income from harvesting | have | – | Gold ore mining |
| Cities | Level up from population; level n needs n pop | have | – | Pop bar → level |
| Cities | Level-up reward choice (two options per level) | have | P1 | Choose: +1 gold/turn workshop or +3 gold / walls / free unit |
| Cities | Unit capacity per city | have | – | Each city supports level + 1 units; AI obeys it too |
| Cities | City walls / siege stops income | have | – | An enemy next to a city stops its gold; Walls reward or Masonry keep it paid |
| Units | Warrior, Rider, Archer, Knight | have | – | Same roles, own stats |
| Units | Defender (high DEF) | have | P1 | Spartan (shield wall) fills this role, stronger |
| Units | Swordsman, Catapult (siege), Giant (super unit) | have | – | Swordsman (Smithing), Spearman (Drill, braces vs mounted), Axeman (Forestry, cleaves shields), Berserker (Battle Fury); Catapult (Siegecraft); Dragon is our super unit |
| Units | Naval: ports, rafts/boats, ships | have | – | Seafaring: harbour, boats on boarding, Warships; Shattered Isles map; AI uses the sea |
| Units | Explorer (auto scouting) | missing | P3 | Scout reward |
| Units | Unit skills (dash, escape, fortify, splash, fly) | have | P1 | Fly + splash (Dragon), shield wall (Spartan), fortify in cities |
| Units | Veteran promotion after kills | have | P2 | Veteran +HP after 3 kills |
| Map | Villages to capture | have | – | Villages → cities |
| Map | Ruins with random rewards | have | P2 | "Ancient ruins": gold, free tech, pop or a unit |
| Map | Fog of war, exploration | have | – | Live sight (2 tiles, 3 from mountains/flyers); remembered land dimmed; AI plays by the same fog |
| Map | Resources: fruit, crops, animals, fish, metal | partial | P2 | Gold ore, forest, farms, fish; no wild game yet |
| Map | Monuments for achievements | partial | P3 | 16 local achievements with an achievements screen; no on-map monuments |
| Map | Roads / city connections | missing | P3 | Later |
| UX | Next-unit, turn summary, clear ready markers | have | P1 | Next-unit button, turn summary card |
| UX | Score screen, high scores | have | P1 | Score breakdown, score-over-time chart, ranking, battle stats, local best and daily best |
| UX | Animations and juice | have | – | Special attacks (shield bash, fire breath, catapult stone), city level-up burst, synthesised sound with mute/volume |
| UX | Accessibility | have | – | Colour-blind palette, text size, live regions, units-and-cities list for VoiceOver play |
| Tech | Fast turns, works offline | have | P1 | Instant AI; PWA offline via service worker |

## Status after this run (v0.2.0)

16 rows moved to **have**:
- **Modes and AI:** Chronicle, the tutorial, three AI levels, and a start tech for each realm.
- **Tech and cities:** the tech tree and what it unlocks, city rewards, and walls (partial: walls come from a reward and do not stop income).
- **Units:** the Spartan defender, unit skills, and veterans.
- **Map:** ancient ruins.
- **UX:** Next unit and turn summary, a score screen with a local best score, special-attack animations, and offline play.

Next, in priority order (all P2, in original form):
1. A siege unit (Catapult).
2. A city unit cap (level + 1).
3. More resources: fish and wild game.
4. Opponent count in setup.
5. Walls that stop income when besieged.

## Status after improvement round 2 (v0.3.0)

Moved to **have**: custom setup (rivals and map size), pass-and-play, unit capacity per city, accessibility list, sound and level-up juice. Catapult added (Units row now partial). Fog of war was re-rated as partial after a closer look: the reference hides enemy units outside current sight, PolyRealm does not yet.

Next, in priority order (original form):
1. Live line of sight: hide enemy units outside your units' and cities' vision.
2. Naval: a harbour building and embark/disembark onto water (large change to movement and the AI).
3. More resources: fish and wild game.
4. Walls that stop income when besieged.

## Status after improvement round 3 (v0.4.0)

Moved to **have**: live fog of war, naval play (with the Shattered Isles map), siege stopping income. Fish added to resources. Deliberate difference: on Shattered Isles, Mordor's landlocked start is re-carved by channels so its dry land never bridges the sea.

Next: wild game and roads (P3), monuments (P3).

## Round 4 (v0.5.0)

Moved to **have**: tribes (ten realms with their own start, perk and AI personality) and the swordsman row (four new foot soldiers with counters). New beyond the reference: four hand-made premium maps (Crown of Peaks, Twin Rivers, The Inland Sea, Frontier Wall), each a fixed board with six capital sites.

## Round 6 (v0.6.0)

New beyond the reference:
- **Map structures:** ruined cities, revived for 5 gold as level 3 cities; battlefields, brown mud where a fight promotes every unit on the patch to Veteran.
- **Great Wall premade map:** an impassable ridge with one pass, and no sea route around it.
- **Opponents 1-9:** up to all ten realms, with boards that grow past 6 realms.
- **Extreme difficulty.**

## Round 7 (v0.7.0)

- **UX: score screen** goes beyond the reference's score list. It shows a score breakdown with the difficulty bonus written out, a score-over-time chart for every realm, the final ranking and battle stats.
- **Map: monuments for achievements**: partial, in original form. There are 16 achievements kept on the device, but no on-map monuments.
- **Modes: daily challenge**: new, and offline. One date-seeded world per day, the same for everyone.
- **AI**: choices between equal options are now broken evenly. Before, the first tile in board order won.
