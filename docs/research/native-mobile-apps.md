# Native iOS and Android apps: feasibility, options and effort

Researched 2026-12-29 for MyVGC. This note recommends; it decides nothing. A decision to build an app needs an ADR.

## Recommendation

> Written before the maintainer said what an app is for. They use an iPhone and the app is for them alone, so read [Follow-up](#follow-up-ios-for-one-person-2026-12-28) for what to do next; "Android first" and the store sections apply only to a public app.

**Keep the PWA for now. If a store app is wanted, wrap the existing web app in Capacitor, Android first. Don't rewrite the UI.**

- **It is feasible.** ADR 11 already expects mobile clients to use the same API, and Capacitor keeps almost all of `apps/web`. My estimate is **5 to 7 focused weeks** for both platforms, plus calendar gates.
- **The biggest risk is not code.** It is shipping Pokémon names, Sprites and Item icons through a store. Apple may refuse the app however it is built, so test that before spending much.
- **A truly native UI costs 10 weeks or more** and leaves two UIs to keep in step on every feature.
- **Vue Native is dead.** Its README says it is deprecated and [no longer maintained](https://cdn.jsdelivr.net/gh/geekyants/vue-native-core@master/README.md); the last npm release is [0.3.1, July 2021](https://registry.npmjs.org/vue-native-core).

### Phased path

0. **Worth doing anyway:** account deletion, a privacy policy, an ADR that keeps the API compatible with older clients, and a licence permission for app stores (see "AGPL").
1. **Decide what the app is for.** I would start only if Users ask for a store listing, lose unsent changes on iPhones, or need something the web app can't do.
2. **Android** through Capacitor: a closed test on Play, or a signed APK on the GitHub release.
3. **iOS:** TestFlight, then one App Store submission. If it is rejected under 5.2, stop and keep the PWA on iPhone.
4. **Go further (Expo)** only if the wrapped UI proves not good enough in real use.

## How this was researched

- Code facts come from this checkout; line counts include blanks and comments.
- External facts come from the linked pages, mostly read through a fetch tool that summarises them, on 2026-12-28/29. Check any quoted rule against the page before relying on it. Versions and dates are from the npm registry.
- **Nothing was built or run.** No app, simulator, device or store submission.
- **[judgment]** marks my estimate or opinion. **[unverified]** marks something I did not check.

## 1. What the codebase gives a mobile app

| Part | Size | For a native client |
|---|---|---|
| `apps/web/app` | 23,253 lines (`.ts`, `.vue`, `.css`): 100 app components and 57 files of shadcn components (12,006 lines), 31 page files (3,293), 40 composables (1,216), `lib/` (5,789) | Reused whole in a web view; UI rewritten otherwise |
| `packages/core/src` | 8,630 lines. The client imports only `schema` (34 files, about 4,700 lines of TypeScript) and `search` | Reusable by any JavaScript client |
| `apps/api/src` | 4,441 lines, 55 route handlers plus Better Auth's | Reused; needs the changes below |
| Tests | 48 Playwright smoke tests, Vitest in all three packages | UI tests don't carry to a native UI |

**API client.** There is no generated client or OpenAPI file. Pages and composables call relative `/api/...` paths with `$fetch` (33 files), with TanStack Query for server state and types from `@myvgc/core/schema`. A bundled app needs one configurable base URL.

**Auth.** Better Auth 1.7.15, email and password, cookie sessions on the page's own origin. There is no social login, no CORS middleware and no `trustedOrigins`. A bundled app is on another origin (`capacitor://localhost` on iOS, `https://localhost` on Android by [default](https://next.capacitorjs.com/docs/config)), so:

- In Better Auth 1.7.15's `origin-check.mjs`, a request with cookies must carry a trusted `Origin`, and so must a sign-in that sends one. The app's origins need adding to `trustedOrigins`.
- Cookies across origins are unreliable in iOS web views ([third-party cookies are off by default](https://capacitorjs.com/docs/apis/cookies)). Use the [bearer plugin](https://better-auth.com/docs/plugins/bearer.md), keep the token in secure storage, and add CORS for the app's origins. [judgment]
- React Native has an official [Expo plugin](https://better-auth.com/docs/integrations/expo.md) that keeps the cookie in SecureStore.

**A server URL the User types in.** A self-hosted User must name their server, so the app needs a server screen, per-server local data and a clear "this server is too old" message. An older server has no CORS headers, so a web view can't even read its `/api/health`; check with a native HTTP request. Require HTTPS: iOS [App Transport Security](https://developer.apple.com/documentation/bundleresources/information-property-list/nsapptransportsecurity) and [Android since API 28](https://developer.android.com/privacy-and-security/security-config) block plain HTTP by default, and LAN exceptions add work and review questions.

**Offline.** ADR 17 gives a service worker (app shell), a TanStack Query cache, Device copies and an outbox in IndexedDB. In Capacitor the bundled files replace the service worker. Capacitor warns that [IndexedDB can be evicted on iOS](https://capacitorjs.com/docs/guides/storage), so the outbox should move to native storage (SQLite). `Outbox` already takes an injected `OutboxStore`, and the outbox rules are pure TypeScript.

**UI dependencies.** reka-ui (29 files), shadcn-vue, Tailwind 4, vue-router and `@vueuse/core` all assume a DOM. About 8,300 lines of Vue templates are HTML. A web view runs them unchanged; a native renderer replaces them.

**`packages/core` on a native JavaScript engine.** No Node imports. The client-side part has one real problem: `tournament.ts` calls `Intl.supportedValuesOf('currency')` when `schema` is first loaded.

- Hermes (React Native) [does not list it](https://raw.githubusercontent.com/facebook/hermes/main/doc/IntlAPIs.md), nor `Intl.ListFormat`, which the web app also uses. Expect to hard-code the currencies and add a polyfill. [unverified on a device]
- NativeScript's V8 runtimes have [no `Intl` at all](https://github.com/NativeScript/NativeScript/issues/11563) (open issue, reported on 9.1). Whether 9.2 changed this is [unverified].
- The Showdown data (3.8 MB, about 517 KB gzipped) is only reached from the server side. It should stay there: clients use `/api/names` and `/api/pokedex`. `crypto.subtle` is also server-only (`teamsheet-writer.ts`).

**Files.**

| Feature | Today | In Capacitor [judgment, unverified on device] |
|---|---|---|
| Reading a Team from screenshots or PDF | File input; `createImageBitmap` and canvas shrink images; multipart upload | Should work; a camera or photo picker plugin would be nicer. Changing the shrinking means running `pnpm accuracy` |
| Teamsheet PDF | Made by the API; downloaded by a blob link | Needs the Filesystem and Share plugins |
| Paste copy | `navigator.clipboard` | Should work; Clipboard plugin as fallback |
| Data export and import | Download and file input | Export needs the same Share change |

**Missing for any store: account deletion.** The API has no route for a User to delete their account.

## 2. Options

| Option | Reused | Rewritten or added | Health (latest release) | Main risks |
|---|---|---|---|---|
| **Improve the PWA** | Everything | Little | [`@vite-pwa/nuxt` 2.0.5, Nov 2026](https://registry.npmjs.org/@vite-pwa/nuxt) | No App Store listing |
| **Trusted Web Activity** (Android only) | Everything | A generated wrapper | [Bubblewrap 1.28.1, Dec 2026](https://registry.npmjs.org/@bubblewrap/cli) | One hosted origin only |
| **Capacitor** | All UI and logic | Server screen, auth, storage, files, CI | [9.2.1, Dec 2026](https://registry.npmjs.org/@capacitor/core) | Apple 4.2; web-view feel |
| **Capacitor + Ionic Vue** | Logic; some UI | UI restyled with Ionic components | [9.1.2, Dec 2026](https://registry.npmjs.org/@ionic/vue) | Two component libraries |
| **Tauri 2** | As Capacitor | Same, plus Rust and thinner plugins | [CLI 2.13.1, Dec 2026](https://registry.npmjs.org/@tauri-apps/cli); 3.0 alpha | Mobile is less mature |
| **NativeScript-Vue** | `core` client code, some Vue logic | All UI, navigation, storage | [3.1.3, Oct 2026](https://registry.npmjs.org/nativescript-vue) | No `Intl`; small ecosystem |
| **Expo / React Native** | `core` client code, outbox rules | All UI in React | [Expo 58.1.5](https://registry.npmjs.org/expo), [RN 0.89.1](https://registry.npmjs.org/react-native), Dec 2026 | Leaves Vue |
| **Flutter** | API only | Everything, in Dart | [3.50.4, Dec 2026](https://storage.googleapis.com/flutter_infra_release/releases/releases_linux.json) | New language; rules written twice |
| **Swift and Kotlin** | API only | Everything, twice | Vendor platforms | Three clients to maintain |
| **Vue Lynx** | `core`, some Vue logic | All UI | [0.5.1, Jul 2026](https://registry.npmjs.org/vue-lynx) | Its README says **pre-alpha** |

Notes:

- **PWA.** Since iOS 26, [every site added to the Home Screen opens as a web app](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/) by default. The known limits are in `ios-offline-web-apps.md`. Web Push works for [Home Screen web apps](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/).
- **TWA.** It must prove it owns its site through [Digital Asset Links](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start), otherwise it shows browser bars. It can wrap the maintainer's hosted MyVGC, not any self-hosted install.
- **Capacitor.** [Capacitor 9 shipped 2026-11-30](https://ionic.io/blog/capacitor-9-now-generally-available) (Node 24 minimum). Ionic ended its [commercial products](https://ionic.io/blog/important-announcement-the-future-of-ionics-commercial-products) in 2025 and says the open-source Capacitor and Framework stay maintained. Bundle the built web app: pointing `server.url` at a live server is [not intended for production](https://next.capacitorjs.com/docs/config).
- **Tauri.** Its 2.0 release said the [mobile developer experience needed work](https://v2.tauri.app/blog/tauri-20/) and not all plugins support mobile. [2.13](https://v2.tauri.app/blog/tauri-2.13/) still adds mobile basics. It offers nothing here over Capacitor. [judgment]
- **NativeScript-Vue** is the one maintained, non-experimental way to write native UI in Vue that I found. [judgment] It has [`@nativescript/tailwind`](https://registry.npmjs.org/@nativescript/tailwind), but no HTML, reka-ui or IndexedDB.
- **Vue Lynx** is [marked pre-alpha](https://registry.npmjs.org/vue-lynx) and published by one maintainer. Look again once it is stable.
- **Not candidates.** [Vue Vine](https://registry.npmjs.org/vue-vine) is another way to write Vue components, not a mobile renderer. [uni-app](https://registry.npmjs.org/@dcloudio/uni-app) is maintained, but has its own component set, so it is a UI rewrite too. I did not assess it further. [unverified]

## 3. Store realities

### Third-party IP: the main risk

- Apple [5.2.1](https://developer.apple.com/app-store/review/guidelines/): "Don't use protected third-party material such as trademarks, copyrighted works, or patented ideas in your app without permission … Apps should be submitted by the person or legal entity that owns or has licensed the intellectual property". 5.2 also says an app may be removed for using content without permission.
- Google Play's [IP policy](https://support.google.com/googleplay/android-developer/answer/9888072) bars infringing copyright or using a trademark in a confusing way, and may ask for proof of rights. Its [impersonation policy](https://support.google.com/googleplay/android-developer/answer/9888374) bars implying an affiliation that doesn't exist.
- Pokémon Support [asks people not to use](https://support.pokemon.com/hc/en-us/articles/360000634094-Can-I-use-Pok%C3%A9mon-images-or-materials) its names, characters or designs in their projects.

MyVGC has no permission. The "not affiliated" disclaimer doesn't grant one, and ADR 29's "fan-use tolerance" isn't a licence. A store also gives a rights holder an easy takedown route. To lower the risk [judgment]: keep "Pokémon" out of the app's name and icon, consider a store build without Sprites and Item icons, and do the legal review `docs/risks.md` already plans. None of this removes it: the names are the product.

### Other rules

- **Minimum functionality.** Apple [4.2](https://developer.apple.com/app-store/review/guidelines/) wants features and UI "that elevate it beyond a repackaged website". Offline logging with bundled assets helps; native share and photo picking help more. [judgment] Google's [webview rule](https://support.google.com/googleplay/android-developer/answer/9899034) targets sites wrapped without the owner's permission, which isn't this.
- **Login services.** Apple 4.8 asks for an equivalent login only when an app uses a third-party or social login. It [doesn't apply](https://developer.apple.com/app-store/review/guidelines/) to MyVGC's own accounts.
- **Account deletion.** Apple 5.1.1(v): an app with account creation [must offer deletion in the app](https://developer.apple.com/support/offering-account-deletion-in-your-app). Google wants [an in-app path and a web link](https://support.google.com/googleplay/android-developer/answer/13327111). Deactivating isn't enough for Apple.
- **Also needed:** a [privacy policy](https://developer.apple.com/app-store/review/guidelines/) (Player details are personal data), and a [demo account on a live server](https://developer.apple.com/app-store/review/guidelines/) for review.
- **Paid hosting later.** Selling it in the app means [in-app purchase](https://developer.apple.com/app-store/review/guidelines/) (3.1.1); links to web payment are allowed in the US storefront, not elsewhere (3.1.1(a)). Keep the first app free with no purchase or price mention. Play's billing rules were not checked. [unverified]

### Fees, gates and builds

| | Apple | Google |
|---|---|---|
| Fee | [US$99 a year](https://developer.apple.com/programs/whats-included/) | [US$25 once](https://support.google.com/googleplay/android-developer/answer/6112435) |
| Gate | App review (duration [unverified]) | A personal account made after 2023-11-13 needs [12 testers opted in for 14 days](https://support.google.com/googleplay/android-developer/answer/14151465), then review of usually 7 days or less |
| Current floor | [Xcode 26 and the iOS 26 SDK](https://developer.apple.com/news/upcoming-requirements/) | [Target API 36](https://support.google.com/googleplay/android-developer/answer/11926878) |

- **Sideloading Android** is also tightening: [developer verification](https://developer.android.com/blog/posts/android-developer-verification-rolling-out-to-all-developers-on-play-console-and-android-developer-console) is enforced in Brazil, Indonesia, Singapore and Thailand since 2026-09-30, and worldwide in 2027. An APK on a GitHub release will need a registered developer.
- **iOS builds need macOS** ([Xcode is macOS-only](https://v2.tauri.app/start/prerequisites/)). No Mac is strictly needed for CI: standard GitHub runners are [free for public repositories](https://docs.github.com/en/billing/concepts/product-billing/github-actions), and Apple membership includes [25 Xcode Cloud hours a month](https://developer.apple.com/programs/whats-included/). Debugging is much easier with a Mac and an iPhone. [judgment]

### Releases and server versions

Every merge releases (ADR 43), and self-hosters run whatever version they last pulled. A store app can't follow either.

- Release the app on its own schedule, with its own version number.
- Let the API change only by adding; ADR 35 covers the database, not the API. Test the current API against the oldest supported app's requests.
- The app reads the server's Release version from `/api/health` and states a minimum. Unknown fields and values must not break it.
- A User's unsent changes may be sent by a newer app to an older server. The outbox already keeps rejected writes visible.
- Sprites added after a build are missing until the next one. Fetching from the User's server as a fallback solves it.
- Over-the-air web updates are possible: Apple's [licence agreement 3.3.1(B)](https://developer.apple.com/support/terms/apple-developer-program-license-agreement/) allows downloaded interpreted code that doesn't change the app's primary purpose. Leave it for later.

### AGPL and the App Store

- The FSF has held that App Store terms [add restrictions the GPL forbids](https://lwn.net/Articles/391423) (a GPLv2 case from 2010). AGPL section 10 [likewise forbids further restrictions](https://www.gnu.org/licenses/agpl-3.0.txt). Apple's [standard EULA](https://www.apple.com/legal/internet-services/itunes/dev/stdeula/) restricts redistribution, with an exception for open-source components; whether that is enough is a legal question. [unverified]
- A copyright holder can grant an [additional permission under section 7](https://www.gnu.org/licenses/agpl-3.0.txt) for app store distribution. The git history shows one human author plus bots, so add it **before accepting outside contributions**. Sprites and Item icons are not covered by the AGPL at all.

## 4. Effort

All figures are **[judgment]**: focused weeks for one maintainer directing AI agents, with tests and review. Assumptions: feature parity, no redesign, HTTPS servers only, no in-app purchase, no push, and the maintainer owns or buys test devices. Calendar gates and rejection rounds are extra. Device testing and store paperwork are the parts agents speed up least.

| Option | Both platforms | Ongoing cost | Verdict |
|---|---|---|---|
| Improve the PWA | 0.5 to 1 week | None | Do now |
| Trusted Web Activity | 0.5 week (Android only) | Low | Only for hosted MyVGC |
| **Capacitor** | **5 to 7 weeks** | Low to medium: SDK and store upkeep | **Recommended if an app is wanted** |
| Capacitor + Ionic Vue | 8 to 13 weeks | Medium | Only if the wrapped UI disappoints |
| Tauri 2 | 6 to 10 weeks | Medium | No advantage |
| NativeScript-Vue | 10 to 16 weeks | High: two UIs | Not now |
| Expo / React Native | 10 to 16 weeks | High: two UIs, two frameworks | Best if native UI is required |
| Flutter | 12 to 20 weeks | High | No |
| Swift and Kotlin | 18 to 30 weeks | Very high | No |
| Vue Lynx | Not estimated | Unknown | Wait |

**Capacitor breakdown:**

| Work | Days |
|---|---|
| Server: account deletion, bearer, CORS, trusted origins, API compatibility policy | 5 to 7 |
| App shell, server screen, base URL, sign-in | 5 to 7 |
| Outbox and cache in native storage | 3 to 4 |
| Files, share, clipboard, back button, safe areas, keyboard | 4 to 6 |
| Signing and build workflows | 2 to 4 |
| Device testing, store listings, privacy forms | 4 to 6 |
| **Total** | **23 to 34 days** |

Calendar: at least 2 weeks of Play testing plus up to about a week of review for a new personal account, and an unknown number of App Review rounds. Android alone is roughly 4 to 5 weeks of work. [judgment]

## 5. Open questions

1. What should an app do that the installed PWA can't? The answer decides whether to start.
2. Would the maintainer accept a store build without Sprites and Item icons?
3. Does the Play account exist, and is it personal or an organisation?
4. Is Apple rejection an acceptable loss of the iOS-specific work (roughly 1 to 2 weeks [judgment])?

Before committing, a two or three day spike would settle most unknowns: build the web app into Capacitor, sign in to a real server with a bearer token, log a Round offline, export a Teamsheet, and put it on one Android phone and TestFlight.

## Follow-up: iOS for one person (2026-12-28)

From the discussion with the maintainer after the research above.

### What the maintainer said

- They use an iPhone, so iOS comes first.
- For the foreseeable future the app is just for them.
- The installed PWA is largely good. The one complaint is that a Home Screen web app can't go in the iOS App Library, and they wouldn't consider a native app if it could.
- They want to try a thin wrapper, compare it with the PWA, and be able to drop the idea if it isn't worth the cost or effort.

### Native options on iOS

| | Capacitor | NativeScript-Vue | Expo (React Native) |
|---|---|---|---|
| What it is | The web app inside a native app | Native screens written in Vue | Native screens written in React |
| Current UI | Kept | Rewritten | Rewritten |
| Effort, full app, both platforms [judgment] | 5 to 7 weeks | 10 to 16 weeks | 10 to 16 weeks |

All three build iOS apps. If native screens were ever wanted, Expo is preferred over NativeScript-Vue for its larger ecosystem. [judgment]

### App Library

As far as we found, Home Screen web apps don't appear in the App Library. The best source is [an iOS 14 write-up](https://firt.dev/ios-14/), and nothing found shows it has changed. [unverified on iOS 26]

A personal build doesn't need the full Capacitor work: a shell that only opens the hosted MyVGC keeps the UI and server as they are, at roughly 1 to 2 days. [judgment]

### Getting it onto an iPhone without the App Store

| Route | Cost | Lasts |
|---|---|---|
| Xcode from the maintainer's Mac, free Apple Account | Free | [7 days, at most 3 such apps](https://developer.apple.com/support/compare-memberships/) |
| [SideStore](https://docs.sidestore.io/docs/installation/prerequisites), free Apple Account | Free | 7 days, refreshed on the phone |
| Xcode from the Mac, paid account | US$99 a year | About a year [unverified] |
| [TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/), paid account | US$99 a year | 90 days a build |

- An APK is an Android package and can't run on iOS.
- Other app stores and web installs are [only in the EU, Japan and Brazil](https://support.apple.com/en-us/118110); the maintainer is in the US.
- SideStore's requirements list no country restriction. It signs with an Apple Account through third-party tooling, and iOS updates [can break it](https://builds.io/blog/technologies/ios-technologies/altstore-vs-sidestore-vs-livecontainer/).

### Where it stands

The free route works: the maintainer loaded the Capacitor shell from their Mac and likes it. It is in `ios-shell/` on the `main-mobile` branch, not on `main`, and `ios-shell/renew.sh` re-signs it each week. Nothing about a public app is decided.
