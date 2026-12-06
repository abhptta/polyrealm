# Go live — PolyRealm 1.0 on GitHub Pages + Supabase

Do not push or publish until you have chosen a public repository name and are ready for friends to play. This file is the exact checklist.

Placeholder URL used in `share/qr.png` and `web/share/qr.png`:

`https://YOUR-GITHUB-USER.github.io/polyrealm/`

Replace `YOUR-GITHUB-USER` with your GitHub username (and `polyrealm` with the repo name if it differs).

## 1. Create the GitHub repository

1. On GitHub, create a public repository (for example `polyrealm`).
2. On your machine, add it as `origin` if it is not already:

   `git remote add origin git@github.com:YOUR-GITHUB-USER/polyrealm.git`

3. You decide when to push `main`. This repo already contains `.github/workflows/pages.yml`; pushing `main` will try to deploy `web/` once Pages is enabled.

## 2. Enable GitHub Pages

1. Repo **Settings → Pages**.
2. **Source:** GitHub Actions (not “Deploy from a branch”).
3. After the first successful workflow run, the site is at:

   `https://YOUR-GITHUB-USER.github.io/polyrealm/`

   If the repo is named `YOUR-GITHUB-USER.github.io`, the site is the domain root and you should set the public URL accordingly (no `/polyrealm/` suffix).

4. The app uses relative paths (`./`, `sw.js`, `manifest.json` with `"scope": "./"`), so a project-pages sub-path works.

## 3. Create the Supabase project (optional, for accounts and the shared leaderboard)

Guest play and offline play work with empty keys. Skip this section if you only want a local game.

1. Open [https://supabase.com](https://supabase.com), sign in, and create a free-tier project.
2. In the SQL editor, paste and run `supabase/schema.sql` (in this repo). That creates `profiles`, `scores`, RLS (signed-in users can read; insert only your own rows; no update or delete), and the `leaderboard` RPC.
3. In **Project Settings → API**, copy:
   - the **Project URL**
   - the **anon public** key
   - Never copy or commit the **service_role** key. It bypasses RLS.
4. Auth: **Authentication → Providers → Email** on. Disable password sign-in if the dashboard offers it; PolyRealm uses magic links / one-time codes only (`signInWithOtp`).
5. Under **Authentication → URL Configuration**:
   - **Site URL:** `https://YOUR-GITHUB-USER.github.io/polyrealm/`
   - **Redirect URLs:** the same address, plus `http://localhost:8080/` for local tests.

## 4. Give Pages the anon key (do not commit it)

The workflow reads GitHub Actions secrets and runs `node tools/apply-online.js` before uploading `web/`. That writes `SUPABASE_URL` and `SUPABASE_ANON_KEY` into `web/js/config.js` and adds the project origin (and `wss://…`) to `connect-src` in `web/index.html`. The committed files stay empty.

1. Repo **Settings → Secrets and variables → Actions**.
2. Add `SUPABASE_URL` (the project URL) and `SUPABASE_ANON_KEY` (the anon key only).
3. Re-run the **Deploy to GitHub Pages** workflow (or push a commit).

To try online features locally without committing keys:

```
SUPABASE_URL=https://YOUR-PROJECT.supabase.co \
SUPABASE_ANON_KEY=your-anon-key \
node tools/apply-online.js
npm start
```

Revert `web/js/config.js` and `web/index.html` before you commit. Never put the service-role key in secrets, in `config.js`, or in the CSP.

## 5. Feedback address (optional)

`APP_CONFIG.FEEDBACK_TO` in `web/js/config.js` is empty on purpose. Set it to your own email when you want the in-game form to open a mailto. Leave it empty to keep Send disabled (players can still copy the text). Do not invent an address.

## 6. Rebuild the QR code with the real URL

```
node tools/make-qr.js https://YOUR-GITHUB-USER.github.io/polyrealm/
```

This overwrites:

- `web/share/qr.png` and `web/share/qr-card.png`
- `share/qr.png` and `share/qr-card.png` (for your print pamphlet)

Commit the new images if you want them on the share page. `web/share.html` is bilingual (German first, then English) and explains Add to Home Screen on iPhone and Android.

## 7. Smoke-check after deploy

1. Open the Pages URL on your phone. Choose a language (German is the default). Guest play should work, including airplane mode after the first visit.
2. Optional: Sign in with your email, pick a unique display name, finish a Chronicle or Daily Realm game, and confirm your row on the leaderboard.
3. If sign-in or the board never appears, the secrets were not set, or the workflow has not run `apply-online.js`.
4. If the browser blocks the request, confirm the CSP `connect-src` includes your exact project origin (the workflow does this from `SUPABASE_URL`).

## 8. What you still do yourself

- Create the GitHub repo, enable Pages, and push when you are ready.
- Create the Supabase project, run `schema.sql`, and store only the anon key as Actions secrets.
- Set `FEEDBACK_TO` if you want mailed feedback.
- Run `tools/make-qr.js` with the real URL and print the pamphlet (Swiss German is yours to write).
- Tell friends the URL or hand them the QR code.
