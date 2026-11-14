# Working on PolyRealm with Herdr

[Herdr](https://herdr.dev) keeps several coding agents and terminals side by side in one window. This page sets up a **PolyRealm** workspace next to your other workspaces (such as Testappp). It doesn't change those.

Checked with herdr 0.9.5 and its default keys. The prefix is **Ctrl+B**: press it, let go, then press the next key.

## 1. One-time setup (Terminal)
```bash
cd ~/Projects/PolyRealm
npm install        # tools for tests and the local server
npm test           # should end with ALL CHECKS PASSED and OFFLINE CHECKS PASSED
```

## 2. Create the PolyRealm workspace
Use either way.

**A. With the keyboard (inside Herdr)**
1. Run `herdr` in Terminal. It opens your existing session with all your workspaces.
2. Press `Ctrl+B`, then `Shift+N` to make a new workspace. Its first shell starts in the folder you were in, so run `cd ~/Projects/PolyRealm` in it.
3. Press `Ctrl+B`, then `Shift+W`, and name the workspace **PolyRealm**.
4. Make three more tabs with `Ctrl+B`, then `C`. In each one, run `cd ~/Projects/PolyRealm`.
5. Name each tab with `Ctrl+B`, then `Shift+T`.
6. To move between workspaces, press `Ctrl+B`, then `W`.

**B. From any Terminal (does not change focus)**
```bash
herdr workspace create --cwd ~/Projects/PolyRealm --label PolyRealm --no-focus
herdr workspace list                  # note the PolyRealm workspace_id, e.g. w4
herdr tab create --workspace w4 --cwd ~/Projects/PolyRealm --label "features (claude)" --no-focus
herdr tab create --workspace w4 --cwd ~/Projects/PolyRealm --label "review (codex)" --no-focus
herdr tab create --workspace w4 --cwd ~/Projects/PolyRealm --label "server" --no-focus
```

## 3. What runs in each tab

| Tab | Start with | Job |
|---|---|---|
| 1 `shell` | nothing | git, `npm test`, `npx cap sync ios` |
| 2 `features (claude)` | `claude` | builds features from `PLAN.md` |
| 3 `review (codex)` | `codex` | reviews each change and runs the tests. It doesn't write features. |
| 4 `server` | `npm start` | serves the game at http://localhost:8080. Open it in Chrome or Safari on the Mac. Stop it with Ctrl+C. |

Note: `npm start` only listens on your Mac (127.0.0.1). To test on the phone, use the Xcode build or the single file `dist/polyrealm.html`.

## 4. First prompts (paste into each agent)

**claude (features):**
> Read AGENTS.md, then PLAN.md, then docs/progress.md and docs/QUALITY_REVIEW.md (the "Remaining backlog" section). Pick the top unfinished item, say in two sentences what you'll change, then build it in small commits. Each commit must pass `npm test` with zero console errors. Add a unit or smoke test for what you change, look at the screenshots in tests/screenshots/, update docs/progress.md, and add a row with tools/log-decision.sh. Keep everything original: no copied art, names or text. Don't deploy anything.

**codex (review):**
> Read AGENTS.md, PLAN.md and docs/progress.md. You are the reviewer: don't write features. For the latest commits (`git log -5`), check them against the rules in AGENTS.md and run `npm test` and `npm run audit:quality`. List concrete problems with file:line and a suggested fix, most serious first. Look hardest at save compatibility, the AI using the same rules as the player, touch targets, and DEV_MODE staying false.

**shell (tab 1), when you come back after a break:**
```bash
git log --oneline -10 && cat docs/progress.md
```

## 5. Daily loop
1. In the server tab, run `npm start` and play a few turns at http://localhost:8080.
2. Tell claude what felt wrong. Let it fix it in a small commit.
3. Ask codex to review that commit.
4. Once both are happy, run `npm test` in tab 1. Then for the phone: `npx cap sync ios`, then `npx cap open ios`, then press Run in Xcode.
