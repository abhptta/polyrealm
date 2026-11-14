# PolyRealm 2.5D

**PolyRealm 2.5D** is a single-file, browser-based 2.5D isometric turn-based strategy game inspired by classic low-poly empire builders and fantasy realms. Built with HTML5 Canvas, CSS3, and vanilla JavaScript, it requires zero external dependencies or build steps.

---

## 🎯 Project Objectives

1. **Zero-Dependency Portability**: Deliver a complete, responsive 2.5D isometric strategy experience contained within a single `.html` file that runs natively in any modern desktop or mobile browser.
2. **Asymmetric Fantasy Factions**: Offer six distinct playable realms (**Gondor**, **Rohan**, **Elves**, **Dwarves**, **Mordor**, and **Azure Imperium**), each featuring custom thematic palettes, starting bonuses, and specialized vanguard units.
3. **Custom World Generation & Lore Rules**:
   - **Landlocked Mordor Guarantee**: Whenever Mordor spawns (as player or AI), surrounding tiles are strictly converted to mainland terrain (ashlands, plains, and mountains) with zero adjacent sea tiles.
   - **Continental Landmasses**: Reduced sea-level thresholds across procedural maps to create expansive, connected continents for large-scale land warfare.
   - **Pre-Made Scenario ("Southwest Mountains")**: A dedicated 30×30 map featuring sweeping mountain ranges in the southwest where **50%** of mountain peaks contain rich gold ore deposits, and mountain terrain spawns are strictly exclusive to **Mordor** and **Dwarves**.
4. **Clean App-Card Launcher UI**: Provide an uncluttered, modern dark-mode app card entry screen (`Open`) leading into faction/map setup and an interactive isometric battlefield.

---

## 🏗️ Project Structure

Because the application adheres to a single-file architecture, all layers are cleanly modularized inside `polyrealm.html`:

```text
polyrealm.html
├── <style> (UI & Theme Layer)
│   ├── Dark App-Card Launcher Modal (#launcher-overlay)
│   ├── Faction & Map Setup Screen (#setup-overlay)
│   ├── Minimalist Top/Bottom HUD Bars (#hud-top, #hud-bottom)
│   └── Responsive Touch & Desktop Controls
├── <body> (Viewport Layer)
│   ├── Full-Screen Interactive HTML5 Canvas (#gameCanvas)
│   └── Contextual Action & Tech/Recruitment Drawers
└── <script> (Engine & Logic Layer)
    ├── 1. Configuration & Constants (Factions, Units, Terrain, Tech Tree)
    ├── 2. Procedural & Pre-Made Map Generator (30×30 Southwest Mountains, Continental Noise, Landlocked Mordor)
    ├── 3. 2.5D Isometric Renderer (Tile Depth, Elevation, Gold Ore Shimmer, Fog of War, Units & Cities)
    ├── 4. Turn Economy & Combat Engine (Gold Income, City Population/Leveling, Movement, Melee/Ranged Combat)
    ├── 5. Tactical AI Controller (Expansion, Resource Harvesting, Target Prioritization)
    └── 6. Camera & Input Handler (Pan, Pinch/Wheel Zoom, Tile Selection, Path Highlighting)
```

---

## ⚔️ Key Gameplay Mechanics

- **Factions**:
  - **Gondor**: Balanced bastion of men; strong defensive cities and heavy infantry.
  - **Rohan**: Masters of the plains; starts with swift mounted riders.
  - **Elves**: Woodland guardians; excel in forest terrain and long-range archery.
  - **Dwarves**: Mountain delvers; bonus gold extraction from mountain ore deposits.
  - **Mordor**: Industrial warmongers; strictly landlocked spawns and aggressive military output.
  - **Azure Imperium**: Arcane tacticians; boosted early research and versatile vanguard units.
- **Economy & Cities**: Capture neutral villages and enemy capitals to expand borders. Harvesting resources (Forests, Gold Ore Mountains, Plains Farms) levels up cities, increasing Stars/Gold per turn and population capacity.
- **Combat & Fog of War**: Explore shrouded tiles, utilize terrain defense bonuses (Mountains and Forests), and combine melee warriors, archers, cavalry, and siege engines to conquer the realm.

---

## 🚀 How to Run

1. Download `polyrealm.html`.
2. Double-click the file to open it in any modern web browser (Chrome, Safari, Firefox, Edge).
3. Click **Open** on the launcher card, choose your faction and map mode (**Southwest Mountains 30×30** or **Continental Standard**), and begin your campaign.
---

## Design inspiration (added by the project owner, Nov 2026)

The concept is themed on *The Battle of Polytopia* and uses it as the design north star, aiming to be competitive with it in quality:
low-poly 2.5D isometric look; a branching tech tree whose costs scale with the number of cities;
a stars/gold-per-turn economy; villages to capture; city levels with a reward choice on level-up;
short score-based games (e.g. 30 turns) as well as a domination mode; simple, readable units; fast turns.

Everything in PolyRealm stays original: own art, names, text and icons. No copied assets, names or trademarks.
Where this note and the sections above differ, the sections above (the owner's concept) win.

## Special units (requested by the owner, Nov 2026)

- **Spartans**: elite shield-wall infantry. High defence, and stronger when standing next to friendly units (shield wall). Unlocked mid-to-late in the tech tree.
- **Dragons**: rare, expensive flying unit at the top of the tech tree. Flies over any terrain (mountains and water), attacks at range with fire breath that also scorches units next to the target (splash), and each realm may field only a limited number at once.

Both use original names in-game, original SVG icons and map sprites, and the AI can build and use them.

## Exploration and veterans (added in v0.2.0)

- **Ancient ruins:** a few broken arches sit on open land, away from cities.
  - The first unit to step on them makes one find: +10 gold, a free tech, old maps that reveal the land around, or a warrior who joins you.
  - AI realms go for ruins too.
- **Veterans:** a unit that destroys 3 enemies becomes a Veteran. It gets +5 max HP, heals fully, and shows a gold star.
- Both are original takes on common 4X ideas; the names and numbers are our own.
