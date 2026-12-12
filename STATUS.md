# The Human Blueprint — Status

**Last updated:** 2026-12-13

## Stage

**REBUILT, DEEPENED, AND A MAC SCREENSAVER — pushed to `main` on 2026-12-06. GitHub is set up like Orbitor and the v1.0.0 release is drafted with the notarised zip attached; it goes public on the creator's word. The creator likes it ("its great") and expects tweaks over the coming weeks.**

- **2026-12-05:** the creator asked for a fresh look "now the models have improved". The old corpus was a museum keyword search for "rock" with wrong metadata, so the corpus and the experience were both rebuilt (details below).
- **2026-12-06:** the creator asked to fix the known limits (thin deep time, small motifs, phone rotation) and to turn it into a screensaver published like Orbitor (Nature vs Noise): a public GitHub repo with a signed, notarised `.saver.zip` release. They asked to keep as much of the app's behaviour in the screensaver as possible. The screensaver is built, notarised and installed on this Mac. Committed and pushed to `matthewworner/Human-Blueprint`. Then, on the creator's "prepare it like the orbitor and get the github ready to release": repo description, `SECURITY.md` with private vulnerability reporting on, `LAUNCH.md` (release notes and launch posts), a README releasing section, stale `RELEASE.md`/`ARCHITECTURE.md` moved to `Docs/` with dated names, and the v1.0.0 release drafted. Publishing it waits on the creator.

## What it is now

**Corpus — `public/corpus.json`, 327 marks, 14 motifs, c. 73,000 BCE → 2023.** Built by `scripts/build-corpus.mjs`:

1. Combines five global open-access sources (all licences verified per record — Public Domain, CC0, CC-BY, or CC-BY-SA, never NC/ND): **Wikimedia Commons** (74 marks: cave/rock art, living folk traditions, scientific drawings, transit/ISO signage, space plaques, street murals), **Wellcome Collection** (UK, 38 works: global science, anatomy, cosmology, botany, folklore), **Cleveland Museum of Art** (88), **Art Institute of Chicago** (73), and **The Metropolitan Museum of Art** (54).
2. Spans all inhabited continents and beyond fine art: Blombos Cave engraved ochre (South Africa, c. 73,000 BCE), Leang Pettakere hand stencils (Sulawesi, Indonesia, c. 38,000 BCE), Chauvet/Willendorf/Pech Merle/Lascaux/Newgrange/Uffington/Nebra/Trundholm/Knossos/Phaistos (Europe), Bhimbetka/Kolam/Mehndi/Madhubani/Rangoli (India), Indus Valley/Lahore astrolabe (Pakistan), Boudhanath Stupa (Nepal), Tassili n'Ajjer (Algeria), San rock art (South Africa), Adinkra (Ghana), Ethiopian Ge'ez manuscript, Moroccan Zellige, Nimrud Tree of Life (Iraq), Nazar (Turkey), Shang oracle bone (China), Hokusai/Koinobori/origami/Shinjuku neon (Japan), Māori whakairo & koruru (Aotearoa New Zealand), Marshall Islands Rebbelib wave chart (Micronesia), Braille street sign (Brisbane, Australia), Nazca geoglyphs & Inca quipu (Peru), Aztec Sun Stone / Dresden Codex / Teotihuacan / Posada / Árbol de la Vida / Metro icons (Mexico), Cueva de las Manos (Argentina), Darwin's 1837 tree sketch, Pioneer 10, Arecibo, Voyager Golden Record, oscilloscope sine wave, ISO 7010 tsunami sign, and contemporary murals through 2023.
3. 3,682 candidates scored locally with CLIP (`@xenova/transformers`, ViT-B/32) using universal non-museum prompts across **14 motifs** (added **Suns & circles**).
4. Picks up to **24 per motif**, round-robin across **12 eras** (pre-10,000 BCE through 2020+).
5. **Visual review on contact sheets:** 182 exclusions with reasons in `scripts/corpus-exclude.txt`.
6. Precomputes each mark's **echoes**: **100% same motif; median gap 1,235 years.** Images are self-hosted WebP (320 px thumbs, 1024 px full; 35 MB in total).

**Experience — `src/field.js`, `src/main.js`, `src/sound.js`:**

- **Intro:** one line over black and an honest count ("327 marks · 75,000 years"), then the field rises out of the dark. Click or any key skips it.
- **The map:** 14 named islands, one per mark, placed by how alike the motifs look. Each island is a sunflower spiral with the oldest mark at its heart.
- **Hover:** the mark lifts, everything unrelated dims, gold threads grow out to its echoes with their dates.
- **Click:** steps close, loads the full-resolution image, shows the echo strip and a source link.
- **Leap** (click again, Space, or an echo): the camera dives across time while a year counter rolls.
- **Unfold time (T):** 14 lanes on a log-time axis, reaching from 70,000 BCE to 2020+.
- **Drift (D, after 45 s idle, or `?ambient=1`):** the field plays itself in **chapters**, one mark at a time. Each chapter names the mark (e.g. "Hands · 38,000 BCE → 2019"), lights its oldest example, flies there, then leaps forward in time about five times, along an echo whenever one lands near an even step towards the newest mark, so the year only ever rolls forward. All 14 marks in shuffled order before any repeats; every third chapter ends by unfolding time with the mark's oldest mark lit.
- **Sound (M):** off by default.
- **Phones:** islands stack vertically, two taps to travel, and **rotating re-lays out the map** (new).

**Screensaver — `screensaver/`, `scripts/build-saver.sh`, `scripts/release-saver.sh`:**

- A `ScreenSaverView` hosting a `WKWebView` that shows the bundled web build in screensaver mode (`?saver`). Files are served over a private `blueprint://` scheme, so the page's paths and `fetch()` work offline, unchanged.
- Screensaver mode is drift with nothing to click: no buttons, no museum links, no cursor, captions and echo strip shown. The System Settings preview tile shows just the field.
- **Options** sheet: ambient sound (off by default) and the opening title line (on by default).
- Leaves cleanly on macOS 14+ (`com.apple.screensaver.willstop` → exit), and turns off WebKit's occlusion detection, which otherwise freezes the page when the host window looks hidden.
- Long-run caps for all-night running: travel trail (40 lines), full-resolution textures (LRU of 16), shader time and dash offset wrapped, the visited list capped (50).
- Self-hosted font (Instrument Serif, SIL OFL), so no network at all. 640 px System Settings thumbnail.
- Local build is signed with the Apple Development certificate (macOS 26.5+ won't load ad-hoc signed screensavers). The release build is Developer ID signed through Xcode's cloud-managed certificate, notarised with `asc`, stapled: **`spctl`: accepted, source=Notarized Developer ID.**

## Verification (2026-12-06)

| Check | Result | Evidence |
|:---|:---|:---|
| `npm test` | ✅ PASS | Hanging-texture boot, hover, focus, leap onto an echo, time mode, corpus timeout, drift enter/exit, and screensaver mode (`?saver`: drifts at once, no buttons, ignores mouse moves, lands on a work, no clickable museum link). Zero page errors. Passed 4 runs in a row after the hover step learned to re-aim (works still flying in could slide out from under the pointer). |
| `npm run build` | ✅ PASS | 14 modules, 966 kB JS unminified |
| Screenshots | ✅ DONE | Desktop 1440×900: overview, hover, focus, mid-leap, landed, timeline, intro. Phone 390×844: overview, focus. Found and fixed: phone ruler labels clipped and colliding. Copies in `Docs/screenshots/`. |
| Rotation | ✅ | Portrait → landscape → portrait re-lays out the map and reframes the camera |
| Screensaver in a test host | ✅ | A small Swift host loads the built `.saver`: full screen runs intro → drift → focus → leap with caption, echo strip, ruler and year counter, 290/290 textures, font loaded; preview mode shows just the field; the Options sheet exists. Verified without the host's own occlusion workaround. |
| Release build | ✅ | Archive and Developer ID export succeeded; notarisation Accepted; stapled; `spctl -a -t install`: accepted, Notarized Developer ID. `build/release/HumanBlueprint.saver.zip`, 21 MB. |
| Release zip matches the code | ✅ | Unzipped: version 1.0.0 (1), macOS 13+, arm64 + x86_64, staple valid, `spctl` Notarized Developer ID, and its `web/` folder is byte-identical to a fresh `npm run build` of the pushed code. The bundle contains no network URLs except comments inside Three.js. |
| Installed on this Mac | ✅ | `~/Library/Screen Savers/HumanBlueprint.saver`, beside `NatureVsNoise.saver` |
| Corpus integrity | ✅ | 327 records across 14 motifs, 327 full + 327 thumb WebP files (35 MB), 0 missing |

**Seen by the creator:** the installed screensaver in the real System Settings, 2026-12-06 ("its great"), which led to the drift chapters.

**Not verified:** sound by ear; frame rate on real hardware; an all-night run.

## Known limits

- **Two motifs sit at 20 instead of 24:** eyes (20) and waves (20), after visual pruning kept quality over padding.
- **Deep-time rock-art dates are approximate site datings,** not individual pigment radiocarbon dates.
- **The Met's API blocks bursts** (Imperva). The builder waits it out and caches everything, so a cold rebuild is slow (hours) but incremental runs take ~15 seconds.
- **The v1.0.0 GitHub draft predates both the drift chapters and the global 14-motif corpus:** committed and pushed 2026-12-07; once the creator finishes testing and any tweaks, rebuild the notarised zip (`scripts/release-saver.sh`, ~36 MB), replace the draft asset and notes, and publish on their word.

## Next decision

1. **Look at it:** pick **The Human Blueprint** in System Settings → Screen Saver (under **Other**) and press **Preview**; and `npm run dev` for the browser version.
2. **Publish it, when you say so:** the v1.0.0 draft on GitHub still carries the pre-chapter, 290-work zip and notes. The drift chapters and global 14-motif corpus (327 marks, c. 73,000 BCE → 2023) are tested, installed on this Mac, and pushed to `main` (2026-12-07). After the creator runs it and asks for any tweaks: rebuild with `scripts/release-saver.sh`, replace the draft asset (`gh release upload v1.0.0 build/release/HumanBlueprint.saver.zip --clobber`) and notes (from `LAUNCH.md`), then publish (`gh release edit v1.0.0 --draft=false`).

## History

- **2026-12-13:** UI and screensaver polish (caption & mobile echo scrims, clickable island/lane labels, `← Map` and `←`/`→` chronological controls, echo thumbnail hover tooltips with single-thread highlight, interactive era-scrubbing bottom time ruler, clean screensaver chapter title cards, exact `1 / N` step breadcrumbs, forward-time leap phrasing, gentle dwell push-in, clean Wellcome titles/mediums, close-up Sulawesi hand stencils, and `Docs/screenshots/social-card.png`). Rebuilt, tested (`npm test`), installed on this Mac, and pushed to `main`.
- **2026-12-06:** deep time (Met + Commons cave art), 24 per motif, phone rotation, the macOS screensaver, notarised release build.
- **2026-12-05**: corpus and experience rebuilt on `fresh-look`.
- **2026-08-16** (`visual-pass`): real textures, similarity ruptures, ambient mode, render-loop crash fixed. Superseded.
- **2026-08-15**: "blow the visitor away" pass failed and was reverted to `6a48a09`.
- **2026-07-26/30**: revival: boot, timeouts, smoke test; 2,000 fabricated records dropped to 41 real Met works.

See [`DEVELOPMENT_FAILURES.md`](DEVELOPMENT_FAILURES.md) for the failure narrative and lessons.
