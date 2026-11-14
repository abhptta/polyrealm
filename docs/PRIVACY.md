# PolyRealm privacy note

**PolyRealm collects no data.**

- **No accounts:** no sign-in and no account of any kind.
- **No servers:** there is no backend. The game makes no network requests while you play. The Content Security Policy in `web/index.html` allows only the app's own files.
- **No tracking:** no analytics, no ads and no third-party SDKs.
- **Stored on your device only:** your saved game, your best Chronicle score and your settings (tutorial done, colour-blind palette, text size) are kept in the app's local storage. Deleting the app or clearing the site data removes them.
- **Offline cache:** the home-screen web version keeps a copy of the game's own files so it can work offline. It does not store anything else.
- **Feedback:** the Feedback button only appears if a feedback link is set in `APP_CONFIG.FEEDBACK_URL`. It opens that link in your browser or mail app. Nothing is sent without you choosing to.

### App Store privacy answers

For App Store Connect, under App Privacy, choose "Data Not Collected".
