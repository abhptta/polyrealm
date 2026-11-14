# Feature parity — reference game vs PolyRealm

The owner's quality bar is *The Battle of Polytopia*. This matrix lists the reference game's public features (summarised in our own words) and PolyRealm's status. PolyRealm implements ideas in **original form only**: own names, art, numbers and text. Nothing is copied.

Sources (checked 14 Nov 2026, public community wiki, read via its API because the page blocks fetch tools): polytopia.fandom.com pages *Technology*, *Game Modes*, *City*, *Units*, *Tribes*, *Ruins*, *Stars*, *Buildings/Monuments*.

Status: **have** / **partial** / **missing**. Priority: P1 = do in this run, P2 = next, P3 = later/maybe.

| Area | Reference feature (paraphrased) | PolyRealm status | Priority | PolyRealm form (original) |
|---|---|---|---|---|
| Modes | 30-turn score mode with a difficulty multiplier | missing | P1 | "Chronicle" mode: 30 turns, score from cities, levels, units, research, kills × difficulty bonus |
| Modes | Domination: last realm standing, no turn limit | have | – | "Conquest" (current default) |
| Modes | Creative/custom: pick map, opponents, difficulty | partial | P2 | Setup already picks map + realm; add opponent count |
| Modes | Tutorial / boot camp | missing | P1 | Guided first-run tutorial |
| Modes | Pass-and-play local multiplayer | missing | P3 | Hotseat (roadmap, PLAN.md) |
| AI | Four bot levels; higher = more aggressive and more starting income | missing | P1 | Easy / Normal / Hard: income, aggression, smarter targeting, research |
| Tribes | Many tribes, each with a unique starting tech and unit | partial | P1 | 6 realms with bonuses; give each a starting tech |
| Tech | 3-tier branching tree; cost = tier × cities + base | missing | P1 | 5 branches × 3 tiers, cost grows with city count; Azure research discount |
| Tech | Techs unlock units, harvests, buildings, abilities | missing | P1 | Riding→Rider, Archery→Archer, Forestry/Farming/Mining harvests, Chivalry→Knight, Phalanx→Spartan, Dragonlore→Dragon |
| Economy | Stars per turn from city levels; capital bonus | have | – | Gold per turn |
| Economy | One-time income from harvesting | have | – | Gold ore mining |
| Cities | Level up from population; level n needs n pop | have | – | Pop bar → level |
| Cities | Level-up reward choice (two options per level) | missing | P1 | Choose: +1 gold/turn workshop or +3 gold / walls / free unit |
| Cities | Unit capacity per city | missing | P2 | City supports level+1 units |
| Cities | City walls / siege stops income | missing | P2 | Walls via reward choice |
| Units | Warrior, Rider, Archer, Knight | have | – | Same roles, own stats |
| Units | Defender (high DEF) | partial | P1 | Spartan (shield wall) fills this role, stronger |
| Units | Swordsman, Catapult (siege), Giant (super unit) | missing | P2 | Catapult; Dragon is our super unit |
| Units | Naval: ports, rafts/boats, ships | missing | P3 | Harbour + boats (large change to movement) |
| Units | Explorer (auto scouting) | missing | P3 | Scout reward |
| Units | Unit skills (dash, escape, fortify, splash, fly) | partial | P1 | Fly + splash (Dragon), shield wall (Spartan), fortify in cities |
| Units | Veteran promotion after kills | missing | P2 | Veteran +HP after 3 kills |
| Map | Villages to capture | have | – | Villages → cities |
| Map | Ruins with random rewards | missing | P2 | "Ancient ruins": gold, free tech, pop or a unit |
| Map | Fog of war, exploration | have | – | |
| Map | Resources: fruit, crops, animals, fish, metal | partial | P2 | Gold ore, forest, farms; add more |
| Map | Monuments for achievements | missing | P3 | Later |
| Map | Roads / city connections | missing | P3 | Later |
| UX | Next-unit, turn summary, clear ready markers | partial | P1 | Next-unit button, turn summary card |
| UX | Score screen, high scores | missing | P1 | Score on game-over + local best score |
| UX | Animations and juice | partial | P1 | Special attacks (shield bash, fire breath) |
| Tech | Fast turns, works offline | partial | P1 | Instant AI; PWA offline via service worker |
