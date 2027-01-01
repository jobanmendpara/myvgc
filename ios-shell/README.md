# MyVGC iOS shell

A thin [Capacitor](https://capacitorjs.com) app that opens https://myvgc.app, so MyVGC can sit in the App Library. It holds no copy of the web app: what's released to Production is what it shows. It is for personal use and is not part of the pnpm workspace or the app's image, so a merge that changes only the shell releases nothing (ADR 55). Background: `docs/research/native-mobile-apps.md`.

## You need

- Xcode 27 or later ([Capacitor 9's minimum](https://capacitorjs.com/docs/updating/9-0))
- Node 24
- An iPhone on iOS 16 or later, and a cable
- A free Apple Account

## Load it onto your iPhone

```sh
cd ios-shell
npm install
npm run sync
npm run xcode
```

In Xcode:

1. Settings > Accounts: add your Apple Account.
2. Select the **App** project, then the **App** target, then **Signing & Capabilities**. Keep "Automatically manage signing" on and pick your **Personal Team**. If the bundle identifier `app.myvgc.ios` is taken, change it to something of your own.
3. Plug in the iPhone and pick it as the run destination.
4. Press Run. The first time, the iPhone asks you to turn on **Developer Mode** (Settings > Privacy & Security) and to trust your developer profile (Settings > General > VPN & Device Management).

With a free account the app [stops opening after 7 days](https://developer.apple.com/support/compare-memberships/). With the iPhone plugged in and unlocked, run `pnpm renew:ios "<your iPhone's name>"` from the repository root (after the first time, just `pnpm renew:ios`), or press Run in Xcode after it has expired. Don't delete the app first, or its sign-in and offline data go with it.

## Native pieces

- **Tab bar.** A native `UITabBar`, in Liquid Glass on iOS 26 and later: Dashboard, Tournaments, Teams, Opponents and More, which opens the web app's menu. It takes the place of the menu button, and hides while a sheet or dialog is open, before you log in, and on screens wide enough for the web app's own tabs.
- **Swipe back** from the left edge, and swipe forward from the right.
- **Haptics** when you pick a tab.

`App/shell.js` is added to every page and is how the bar and the web app talk. It relies on the header's `Main` links and `Menu` button in `apps/web/app/layouts/default.vue`; if those are renamed, the bar stops showing, so change both in one pull request. A smoke test (`e2e/tests/smoke.spec.ts`) runs `shell.js` against the web app and fails if the two no longer match. The `iOS shell` workflow builds the app for the simulator on every push that changes the shell and keeps a screenshot.

## What to compare with the installed web app

- It is in the App Library and you can leave it there.
- Sign in once: it doesn't share the web app's sign-in or offline data.
- Offline: open it online, wait for "Ready to use offline", turn on Airplane Mode, close it and reopen it. Log a Round, go online and check it syncs.
- Reading a Team from screenshots, and copying a paste.
- **Teamsheet PDF export probably does nothing.** Capacitor doesn't handle the web app's file download. The Data export is likely the same. Use Safari for those.

## Dropping it

Delete the app from the iPhone, `ios-shell/`, its workflow, the `renew:ios` script and the shell's paths in the release scripts (ADR 55).
