# Release checklist

PolyRealm is shared with friends only. It is never published to the public App Store or a public website.

## Every release
1. Run `npm test` and make sure it passes. It runs lint, the unit tests, the smoke test on iPhone and iPad, and the offline test.
2. Run `npm run audit:quality`. Check that nothing went from PASS to FAIL, and paste the result into `docs/QUALITY_REVIEW.md`.
3. Make sure `DEV_MODE: false` is set in `web/js/config.js`. The single-file build refuses to run otherwise.
4. Bump the version in all four places:
   - `package.json`
   - `APP_CONFIG.VERSION` in `web/js/config.js`
   - `CACHE` in `web/sw.js`
   - `package-lock.json`: run `npm install` after editing package.json
5. Add a section to `CHANGELOG.md`.
6. Commit, then tag the release: `git tag v0.2.0`.

## iPhone / iPad (TestFlight or a direct install)
You need a Mac with Xcode. Full steps are in `STEPS_TO_IPHONE.md`.
1. Run `npm install`, then `npx cap sync ios` to copy `web/` into the iOS project.
2. Run `npx cap open ios`. In Xcode, select the App target and open Signing & Capabilities. Choose your team. The bundle id is `ch.polyrealm.game`.
3. Set Version (for example 0.2.0) and Build (+1 each upload) in the General tab.
4. Play once on a real iPhone and a real iPad:
   - Check the safe areas, rotation and VoiceOver (swipe through the HUD).
   - Turn on Settings, then Accessibility, then Reduce Motion, and check that animations are calmer.
5. For TestFlight (needs a paid Apple Developer account):
   1. Choose Product, then Archive, then Distribute App, then App Store Connect.
   2. In App Store Connect, add the build to an **internal** testing group.
   3. Invite friends by email.
   4. Privacy: "Data Not Collected". See `docs/PRIVACY.md`.
   5. Do not submit for App Review or public release.
6. Without a paid account, run the game straight from Xcode to your own device (free provisioning, re-signed every 7 days).

## Home-screen web app (PWA)
1. Host `web/` on HTTPS, somewhere private that only friends know about. A service worker needs HTTPS or localhost.
2. Open the site on the iPhone in Safari. Tap Share, then Add to Home Screen.
3. Open the game once while online so it can cache its files. Then turn on Airplane mode and check that it still opens.
4. After an update, the next launch while online picks up the new files. The service worker checks the network first.

## Single file (one HTML file to send)
1. Run `npm run build:single`. This writes `dist/polyrealm.html`.
2. Test the file: `POLYREALM_FILE=dist/polyrealm.html npm run test:e2e`.
3. Send the file directly. Do not upload it to a public host.
