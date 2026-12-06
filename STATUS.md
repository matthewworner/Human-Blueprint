# The Human Blueprint — Status

**Last updated:** 2026-12-06

## Stage

**REBUILT, DEEPENED, AND A MAC SCREENSAVER — pushed to `main` on 2026-12-06. GitHub is set up like Orbitor and the v1.0.0 release is drafted with the notarised zip attached; it goes public on the creator's word. The creator likes it ("its great") and expects tweaks over the coming weeks.**

- **2026-12-05:** the creator asked for a fresh look "now the models have improved". The old corpus was a museum keyword search for "rock" with wrong metadata, so the corpus and the experience were both rebuilt (details below).
- **2026-12-06:** the creator asked to fix the known limits (thin deep time, small motifs, phone rotation) and to turn it into a screensaver published like Orbitor (Nature vs Noise): a public GitHub repo with a signed, notarised `.saver.zip` release. They asked to keep as much of the app's behaviour in the screensaver as possible. The screensaver is built, notarised and installed on this Mac. Committed and pushed to `matthewworner/Human-Blueprint`. Then, on the creator's "prepare it like the orbitor and get the github ready to release": repo description, `SECURITY.md` with private vulnerability reporting on, `LAUNCH.md` (release notes and launch posts), a README releasing section, stale `RELEASE.md`/`ARCHITECTURE.md` moved to `Docs/` with dated names, and the v1.0.0 release drafted. Publishing it waits on the creator.

## What it is now

**Corpus — `public/corpus.json`, 290 works, 13 motifs, c. 35,000 BCE → 1931.** Built by `scripts/build-corpus.mjs`:

1. Searches three open CC0 museum collections for marks people keep making (hands, spirals, eyes, faces, figures, mother & child, horses, birds, serpents, fish, trees, waves, writing): the Art Institute of Chicago (100 works), the Cleveland Museum of Art (99) and the Metropolitan Museum of Art (83). The Met is also searched with deep-time terms (neolithic, predynastic, cycladic, chalcolithic, bronze age, amulet) and a date window ending at 500 BCE.
2. Adds cave and megalithic art from **public-domain and CC0 photos on Wikimedia Commons** (8 works): Chauvet, Venus of Willendorf, Pech Merle, Lascaux (photos of its replicas, labelled so), Cueva de las Manos, Newgrange. Commons has no artwork dates, so each site carries its published dating (Wikipedia, checked 2026-12-06) and the caption credits the photographer and licence. Ubirr and Tassili were left out because their art spans tens of millennia. Altamira was dropped because none of its photos survived review as a horse.
3. 3,374 candidates. Every one is scored locally with CLIP (`@xenova/transformers`, ViT-B/32) against motif prompts and "not the mark" prompts.
4. Picks up to **24 per motif**, round-robin across 10 eras (from before 10,000 BCE to after 1870), with near-duplicates skipped and a per-site cap on cave photos.
5. **Visual review on contact sheets**, seven rounds in all: 134 exclusions with reasons in `scripts/corpus-exclude.txt` (hand axes tagged "hand", bulls and rhinos tagged "horse", panels with no writing tagged "writing", near-duplicates).
6. Precomputes each work's **echoes**: the same motif in other eras, ranked by CLIP image similarity blended with motif scores. **100% of echoes share their motif; median gap 1,499 years.**
7. Dates come from each source's own begin/end years. Licence is checked per record at build time. Images are self-hosted WebP (320 px thumbs, 1024 px full; 20 MB in total).

**Experience — `src/field.js`, `src/main.js`, `src/sound.js`:**

- **Intro:** one line over black and an honest count ("290 works · 37,000 years"), then the field rises out of the dark. Click or any key skips it.
- **The map:** 13 named islands, one per mark, placed by how alike the motifs look. Each island is a sunflower spiral with the oldest work at its heart.
- **Hover:** the work lifts, everything unrelated dims, gold threads grow out to its echoes with their dates.
- **Click:** steps close, loads the full-resolution image, shows the echo strip and a museum link.
- **Leap** (click again, Space, or an echo): the camera dives across time while a year counter rolls.
- **Unfold time (T):** 13 lanes on a log-time axis, now reaching back to 30,000 BCE.
- **Drift (D, after 45 s idle, or `?ambient=1`):** the field plays itself. It now also browses: it hovers a few works, marks the echo it will leap to, then leaps; every 5 leaps it pulls back to the map, every 10 it unfolds time.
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
| Corpus integrity | ✅ | 290 records, 290 full + 290 thumb files, nothing missing or stale |

**Not verified:** the screensaver inside the real System Settings and `legacyScreenSaver` (needs someone at the Mac: pick it, Preview, let it start on its own, wake it); sound by ear; frame rate on real hardware; an all-night run.

## Known limits

- **Five motifs are short of 24:** eyes 21, serpents 21, mother & child 23, trees 18, waves 15. Their candidate pools ran out of works that pass review, and padding with misfits would be worse.
- **Deep time is still sparse before 3000 BCE:** 17 works, mostly the eight cave and megalithic photos plus early Met objects. 97 of 290 are BCE. Trees and waves still start in the 1500s.
- **Cave art dates are the site's dating,** not the individual painting's.
- **The Met's API blocks bursts** (Imperva). The builder waits it out and caches everything, so a cold rebuild is slow (hours) but resumes.
- CLIP labels are good but not perfect; seven review rounds caught 134 misfires.

## Next decision

1. **Look at it:** pick **The Human Blueprint** in System Settings → Screen Saver (under **Other**) and press **Preview**; and `npm run dev` for the browser version.
2. **Publish it, when you say so:** the v1.0.0 draft on GitHub has the notes (from `LAUNCH.md`) and the zip. Press **Publish release** on the releases page, or `gh release edit v1.0.0 --draft=false`. The README's download link works once it is published.

## History

- **2026-12-06**: deep time (Met + Commons cave art), 24 per motif, phone rotation, the macOS screensaver, notarised release build.
- **2026-12-05**: corpus and experience rebuilt on `fresh-look`.
- **2026-08-16** (`visual-pass`): real textures, similarity ruptures, ambient mode, render-loop crash fixed. Superseded.
- **2026-08-15**: "blow the visitor away" pass failed and was reverted to `6a48a09`.
- **2026-07-26/30**: revival: boot, timeouts, smoke test; 2,000 fabricated records dropped to 41 real Met works.

See [`DEVELOPMENT_FAILURES.md`](DEVELOPMENT_FAILURES.md) for the failure narrative and lessons.
