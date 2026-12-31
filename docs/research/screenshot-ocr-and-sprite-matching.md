# Reading Teams off screenshots with OCR and Sprite matching

Researched 2026-12-31 for MyVGC. It asks whether OCR, image or Sprite matching could turn screenshots into a Team, instead of or beside the image reader of ADR 24. This note recommends; it decides nothing. ADR 24 says "No local OCR: it reads game UI poorly", so shipping one needs a new ADR.

Claims are labelled **[measured]** (run for this note), **[source]** (read in the linked page or code), **[judgment]** or **[unverified]**.

## Recommendation

**It is worth a small experiment. Use PaddleOCR's small models on fixed regions of each screen, not Tesseract on the whole screenshot.** On the committed fixtures a throwaway script got every field it tried right, with no model call. That is one Team, one phone, one language, and the regions were placed by eye on those same images, so it shows the idea works, not that it holds up.

**Do it for privacy, speed, offline reading or keyless self-hosting. Don't do it to save money:** a read on the default model costs about $0.004.

### The smallest experiment

1. Capture more screenshots first. It matters more than any code: a "Replicate This Battle Team?" screen with nicknamed Pokémon, a second Team (DEV-128 already asks for a Rotom form, a neutral Stat Alignment and a female form), a Switch capture (16:9), nicknames that look like species or moves, a shiny Pokémon and a phone photo of a screen.
2. Write an `ocrTeamReader` that implements the existing `ImageTeamReader` interface (`apps/api/src/team-reader.ts`) and returns a `SeenTeam`. `readSeenTeam` then does the name matching, numbers check and flags unchanged. Take a team panel's species from its Sprite (see "Where the species comes from"). Run it with `onnxruntime-node`, on the server only, on a branch.
3. Point the accuracy check (`apps/api/test/reading.accuracy.ts`) at it. Today `pnpm accuracy` refuses to start without `ANTHROPIC_API_KEY`, so that check needs a switch.
4. Find the screen's layout from the image (panel colour, the tab highlight, OCR'd labels), not from fixed pixels.

**Success bar:**
- Every case passes on the `sun-charizard` fixtures, JPEG and PNG, with `--repeat` unnecessary because the output is deterministic. The LLM reader passed 17 or 18 of 18 runs in the last recorded before-and-after (`docs/wiki/team-reading-rollout.md`, DEV-136 and DEV-137).
- On the new screenshots, taken **after** the code is written and with no per-image tuning, no wrong field goes unflagged, and at least as many cases pass as on the current default model.

**Not worth it if** the new Team or the Switch capture needs its own tuning, wrong values come through without a flag, or keeping up with each game update's layout costs more than the privacy or offline gain is worth to you **[judgment]**.

**Read the species from the Sprite on team panels, and include that in the experiment.** A panel's heading is not always the species: see below. The Sprite doesn't change with the nickname or the game's language.

## Where the species comes from

| Screen | Species written by the game | Nickname shown |
|---|---|---|
| Replica Team tabs, as in our fixtures | the panel heading (all six Pokémon are nicknamed) **[measured]** | nowhere |
| Pokémon detail screen | after "No." | separately, by the Poké Ball **[measured]** |
| "Replicate This Battle Team?" | none, if the Pokémon has a nickname         | in place of the species **[source: [replicaToPaste](https://github.com/alchemistake/replicaToPaste), not seen here]** |

So a Charizard nicknamed Blastoise reads correctly from our fixtures' two kinds of screen. On the third it would not. An earlier version of this note said the names are on screen, so Sprite matching added little; that was wrong for that screen.

**What today's reader would do with it** **[judgment, from reading `seen-team.ts` and `read-build.ts`, not run]**. Its instructions say the Replica Team tabs never show a nickname, so it would likely take "Blastoise" as the species. With only the Moves & More tab nothing in `readSeenTeam` flags it. With the Stats tab the numbers check flags stats that don't fit Blastoise, but not the species. A nickname that is no species ("Chorizo") would leave the species blank with a flag.

**The order of trust for an OCR reader** **[judgment]**:

1. On a detail screen, the text after "No.".
2. On a team panel, the Sprite.
3. The heading, ability, moves, type icons, Mega Stone and stats check it, and any disagreement is flagged.

**Where the Sprite alone can't decide** **[measured: compared all 414 files with each other]**:

- Identical art: Greninja and Greninja-Bond, Mimikyu and Mimikyu-Busted, Polteageist and its Antique form, Sinistcha and its Masterpiece form, the two Meowstic Megas, the three Tatsugiri Megas.
- Nearly identical: Latias and Latios Megas, the Alcremie creams, the Squawkabilly colours.
- Most are cosmetic or battle-only; ability, gender or the heading settle the rest **[judgment]**.
- Shiny Pokémon are untested and MyVGC ships no shiny Sprites. Whether a panel draws the shiny colours is **[unverified]**.
- The 12 / 12 above is six species, none a look-alike.

The opponent's six at team preview shows Pokémon with no names at all. MyVGC reads nothing from that screen today, and no sample of it was available **[unverified]**.

## What is on the screens

From the eight fixtures in `apps/api/test/reading-fixtures/sun-charizard` **[measured: looked at them]**:

| Field | Moves & More tab | Stats tab | Detail screen |
|---|---|---|---|
| Species | text + small Sprite | text + small Sprite | text after "No." |
| Nickname | no | no | text |
| Gender | coloured symbol | coloured symbol | coloured symbol |
| Ability, moves | text | no | text |
| Held item | text + small icon | no | not shown |
| Stat Points, stat values | no | digits | digits |
| Stat Alignment | no | ▲/▼ arrows only | arrows and the name |
| Replica Team ID | text | text | no |

Nearly everything is clean, level text in one font, in fixed places. Only gender, arrows and type icons are pure graphics, and they are flat, saturated colours. The fixtures were captured on a phone at 2576 × 1185 (after shrinking).

## The experiment run for this note

Scratch scripts, not committed (a copy is in the project files under `research/screenshot-ocr-experiment/`). Field matching ignored case, spaces and punctuation, against `expected.json`. No fuzzy matching was needed.

**Text on the whole screenshot, no layout knowledge** **[measured]**. Counts are the name fields and the Replica Team ID found anywhere in the output, over the eight JPEG fixtures (stat numbers not scored):

| Engine | Found | Time per image | Note |
|---|---|---|---|
| RapidOCR 3.10.1 with PP-OCRv6 small (ONNX, 4-core CPU) | 98 / 98 | 0.8–1.2 s | also 98 / 98 on the PNGs shrunk to 1280 and 960 px wide, and with a synthetic "photo" (mild perspective, blur, noise, JPEG 70) |
| tesseract.js with `eng` best_int, page mode 3, no preprocessing | 35 / 98 | 0.2–0.9 s | 0 on both Replica Team tabs (white text on purple) |
| the same, page mode 11 | 21 / 98 | 0.6–1 s | |

Tesseract was only tried raw. It wants dark text on a light background and benefits from cropping and binarising ([ImproveQuality](https://github.com/tesseract-ocr/tesseract/wiki/ImproveQuality/5bc360ad90a69dd2c924066e7a50388b785f29b7)), and several projects below use it that way. The synthetic photo is far kinder than a real one.

**Run together, the whole screenshot merges numbers** ("161 ── 32" came out as `16132`), so stats need their own regions.

**Fixed regions, recognition model only** **[measured]**: 326 / 326 fields over both formats (species, ability, held item, moves, Stat Alignment name, nickname, Stat Points, Replica Team ID), 72 / 72 arrow states from counting pink and blue pixels, all 36 stat values right on inspection, in about 4 s for all 16 images. Gender and layout detection were not attempted. Two region sizes were adjusted after a first run (one nickname crop caught the Poké Ball, one arrow box was misplaced), which is exactly the overfitting risk.

**Sprite matching** **[measured]**: each of the six panel Sprites on the Moves & More tab was template-matched (OpenCV, alpha mask) against all 414 files in `apps/web/public/sprites`. The right species ranked first 12 / 12 times (6 per format), with a squared-difference score of 0.010–0.016 against 0.033 or more for the runner-up. So the repo's PokeAPI Champions icons (ADR 29) are the art the game draws in these panels. Naive matching took about 3 s per Sprite; matching at one known size would be far faster **[judgment]**.

**Item icon matching** **[measured]**: poor. Against the 178 files in `item-icons`, correlation matching put the right held item first for only 3 of 6 (one a near tie, Life Orb 23rd). The repo's Item icons are a mix of styles (ADR 32) and don't all match the game's. It doesn't matter, because the item's name is written beside the icon.

Shiny Pokémon were not tested. The repo has no shiny Sprites; PokeAPI publishes `icons/shiny/` (`docs/research/sprite-sources.md` §3).

## Options

### OCR engines

| Engine | Licence | Where it runs | Notes |
|---|---|---|---|
| PaddleOCR PP-OCRv6 | [Apache-2.0](https://github.com/PaddlePaddle/PaddleOCR/blob/main/LICENSE) | Node, Python, browser | 50 languages in the small model, including Japanese and Chinese; the tiny one drops Japanese ([docs](https://www.paddleocr.ai/v3.8.0/en/version3.x/algorithm/PP-OCRv6/PP-OCRv6.html)). Korean is not in that list |
| Tesseract.js 7 | [Apache-2.0](https://registry.npmjs.org/tesseract.js) | browser, Node | smallest download; needs preprocessing |
| Apple Vision | Apple platforms only | on the device | [`customWords`](https://developer.apple.com/documentation/vision/vnrecognizetextrequest/customwords) could take Showdown's names. No use to a web app; only to a native one (`docs/research/native-mobile-apps.md`). Not tested |
| Google Cloud Vision | paid | Google | [$1.50 per 1,000 images after 1,000 free a month](https://cloud.google.com/vision/pricing). Still sends the image away, and saves little |

### Browser or server

- **Browser.** PaddleOCR has an official SDK, [`@paddleocr/paddleocr-js`](https://www.paddleocr.ai/v3.8.0/en/version3.x/inference_deployment/cross_platform/browser.html) (0.4.2, Apache-2.0), on `onnxruntime-web` and OpenCV.js; threaded WASM or WebGPU needs COOP/COEP headers. Sizes **[measured from the packages]**: the small detection and recognition models are 9.9 MB and 21.2 MB, and ONNX Runtime's plain WASM file is 14.8 MB (3.8 MB gzipped). With fixed regions only the recognition model is needed, so about 25 MB to download; the precache today is about 2.4 MB (ADR 32), so load it on demand, not with the app shell. OpenCV.js is another [14.7 MB package](https://registry.npmjs.org/@techstark/opencv-js), and a canvas can do the crops and pixel counts without it **[judgment]**. Speed in a phone browser is **[unverified]** and will be well below the native timings above.
- **Server.** `onnxruntime-node` behind `ImageTeamReader`. No web bundle cost, but the image and memory use of every self-hosted install grow by roughly the model files and the runtime **[unverified]**. The simplest place to experiment.
- **Matching.** Sprite matching needs no library beyond canvas pixel access at a known size. A trained classifier or embeddings would be more work for no gain on flat UI art **[judgment]**.

### Cost and accuracy of today's reader

- Default model `claude-haiku-5-5` (`apps/api/src/config.ts`). An accuracy run of 18 reads cost about $0.072, so **about $0.004 a read** (`docs/wiki/team-reading-rollout.md`). `docs/research/image-reading-sizes-and-models.md` estimated $0.0046 for 8 images.
- Its known misreads are occasional and not deterministic: "Wave Crush" and "Basculegion-Male", about 1 in 6 detail runs before DEV-163 reduced them (same page). Fixed-region OCR with name matching against the Champions data would fail differently, but repeatably, so a fixture can pin each failure **[judgment]**.
- A middle path: OCR first and call the model only when a name doesn't match or the numbers check fails. It keeps two readers to maintain, so only consider it if OCR proves good but not good enough **[judgment]**.

## Others have built this

All read Champions screenshots; none was run here. Claims are from their READMEs.

| Project | Engine | Licence | Worth borrowing |
|---|---|---|---|
| [emermelada/champions2paste](https://github.com/emermelada/champions2paste) | RapidOCR + colour, server | none stated | finds cards and stat bars by colour instead of fixed positions; 96/96 on one Team |
| [alchemistake/replicaToPaste](https://github.com/alchemistake/replicaToPaste) | Tesseract.js, browser | none stated | finds the panels by colour; recomputes stats to repair a misread Stat Points digit; nine languages by mapping names from PokeAPI's tables (English, Spanish and Japanese tested) |
| [kguinto/vgc-sheetgen](https://github.com/kguinto/vgc-sheetgen) | Tesseract.js, browser | MIT (code) | Switch 1280×720 and Switch 2 1920×1080 layouts; about 7 MB download |
| [aed3/team-sheet-creator](https://github.com/aed3/team-sheet-creator) | in the browser | MIT | says it reads photos of a screen, and that Sprite recognition "wasn't working reliably" |
| [TamVentura/champions-teamsheet-generator](https://github.com/TamVentura/champions-teamsheet-generator) | Tesseract.js, PWA and Android | not checked | offline engine vendored into the app |

A repo with no licence may not be copied from; read it for ideas only.

## Capture variance

- **Layouts.** Champions runs on Switch and on phones, so 16:9 and about 19.5:9 both occur, and the fixtures cover only the phone. vgc-sheetgen says the Switch's top bar shows either the slot and Team ID or the Team's name. The "Replicate This Battle Team?" screen that replicaToPaste reads is covered above; why its panels differ from our fixtures' is **[unverified]**.
- **Photos of a screen.** Perspective, glare and moiré break fixed regions first. Keep the LLM reader for them.
- **Languages.** The game supports [Japanese, English, French, German, Italian, Spanish, Latin American Spanish, Korean and both Chinese](https://www.nintendo.com/games/detail/pokemon-champions-switch). Today's instructions ask the LLM for English names. An OCR reader would need a name table per language, and a different model for Korean.
- **Game updates.** A moved panel breaks a region-based reader outright, where the LLM mostly copes. Either way `pnpm accuracy` only notices once the fixtures are re-captured (ADR 24).

## Rights

The reference images are the Sprites MyVGC already ships under ADR 29 and `docs/risks.md`; matching against them adds no new art. They remain The Pokémon Company's. PaddleOCR's and ONNX Runtime's licences ([MIT](https://github.com/microsoft/onnxruntime/blob/main/LICENSE)) are compatible with shipping inside an AGPL app **[judgment]**.
