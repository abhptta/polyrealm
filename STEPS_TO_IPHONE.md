# Put PolyRealm on your iPhone / iPad (free Apple ID)

Checked on 14 Nov 2026 against Apple's and Capacitor's own pages (links at the bottom).

## What your Mac has now (checked 14 Nov 2026)
- macOS 26.5.1 on Apple silicon, Node 26 / npm 11 — fine (Capacitor needs Node 22+).
- **Xcode is not installed** (only the Command Line Tools). You need the full Xcode app.
- **About 15 GB free disk.** Xcode is a very large download and install — free up space first.
- CocoaPods is not installed — **not needed** (this project uses Swift Package Manager).

## Step 1 — Install Xcode (one time)
1. Capacitor 8 (used here) needs **Xcode 26.0 or newer**.
2. The current Xcode (27.x) needs **macOS Tahoe 26.6 or later**; your Mac is on 26.5.1. So first: **System Settings → General → Software Update**, update macOS.
   (Alternative without updating: Xcode 26.6 supports macOS 26.2–26.x, downloadable from developer.apple.com/download with your Apple ID.)
3. Open the **App Store**, search **Xcode**, click **Get**. Wait for it to finish, then open Xcode once and let it install its extra components (choose iOS when asked).
4. In Terminal, point the tools at Xcode:
   ```bash
   sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
   ```

## Step 2 — Prepare the project (Terminal)
```bash
cd ~/Projects/PolyRealm
npm install
npx cap sync ios
npx cap open ios
```
Xcode opens the **App** project.

## Step 3 — Sign in and choose your Team (one time)
1. Xcode → **Settings… → Accounts** → **+** → **Apple Account** → sign in with your normal Apple ID (free, no paid membership needed). Xcode calls this a **Personal Team**.
2. In the left sidebar click the blue **App** project → under TARGETS click **App** → tab **Signing & Capabilities**.
3. Tick **Automatically manage signing**, set **Team** to *Your Name (Personal Team)*.
4. Bundle Identifier is `ch.polyrealm.game`. If Xcode says it's unavailable, change it to something unique like `ch.polyrealm.game2`.

## Step 4 — Connect your iPhone or iPad
1. Plug the device into the Mac with a cable. Unlock it and tap **Trust** on "Trust This Computer?", enter the passcode.
2. Turn on **Developer Mode** (iOS 16 and later): on the device **Settings → Privacy & Security → Developer Mode** → on → **Restart**. After the restart, confirm the prompt to turn it on and enter your passcode.
   The Developer Mode switch only shows up after the device has been connected to Xcode — if you don't see it, do step 5 first and come back.
3. Note: Xcode 27 can install to devices on **iOS 17 or later**.

## Step 5 — Run it
1. At the top of Xcode, click the device menu and pick your iPhone/iPad (the first time, Xcode may spend several minutes preparing the device).
2. Press **▶ (Run)**. Xcode builds and installs PolyRealm.
3. The first time, the app won't open and the device says **Untrusted Developer**. On the device go to **Settings → General → VPN & Device Management → Developer App →** your Apple ID → **Trust**.
4. Open PolyRealm from the Home Screen. 🎉

## The free-account limits (from Apple)
- The app **stops opening after 7 days** (the free provisioning profile expires). Fix: plug in, open the project in Xcode, press ▶ again. Your saved game stays on the device as long as you don't delete the app.
- Up to **3 apps** per device and **3 devices** with a free Personal Team.
- Only your own devices — you can't send this build to friends (see "Playing with friends" in `PLAN.md`).
- A paid Apple Developer Program membership removes the 7-day limit (profiles last a year) and enables TestFlight.

## After you change the game
```bash
cd ~/Projects/PolyRealm
npx cap sync ios
```
then press ▶ in Xcode.

## Sources
- Capacitor environment setup (Xcode 26+, Node 22+, SPM default): https://capacitorjs.com/docs/getting-started/environment-setup
- Xcode versions and macOS requirements: https://developer.apple.com/support/xcode/
- Personal Team limits (7 days, 3 devices, 3 apps): https://developer.apple.com/help/account/basics/about-your-developer-account/
- Developer Mode: https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device
