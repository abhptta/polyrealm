# Changelog

All notable changes to PolyRealm. Versions follow [Semantic Versioning](https://semver.org/):
bump `package.json`, `APP_CONFIG.VERSION` in `web/js/config.js` and `CACHE` in `web/sw.js` together.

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
