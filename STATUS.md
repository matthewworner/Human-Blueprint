# The Human Blueprint — Status

**Last updated:** 2026-08-16

## Stage

**REAL ART RENDERS, CONNECTIONS ARE REAL, AMBIENT MODE ADDED — on branch `visual-pass`, not yet merged to `main`**

The human walkthrough this file has been asking for since 2026-07-26 has now happened (see "2026-08-16 — root-cause visual pass + ambient mode" below). The three bugs that made the previous pass look like "a slideshow, then two pictures with a line" are fixed: real artwork now renders on first load, rupture connections are computed from real visual-similarity data instead of fake tags, and images keep their real proportions instead of being squashed square. An autonomous ambient/screensaver mode was added on top, reusing the existing rupture/thread/audio machinery rather than adding new visual language.

## 2026-08-16 — root-cause visual pass + ambient mode

**Ask:** look at the repo, improve it, "blow my mind" — the same ask as 2026-08-15, this time diagnosed from a live browser session instead of from reading code, and scoped to root-cause fixes plus one new capability (ambient mode) rather than new "machinery."

**What changed (all on branch `visual-pass`):**

1. **Real artwork now renders on load.** `ImageLoader` was gating all 41 textures behind camera proximity (`SceneManager`'s `loadDistance = 30`) with a camera that starts 32.6 units from the nearest work — so a visitor never saw anything but colour placeholders. Corpus is 41 files / 2.2 MB total, so it's now loaded eagerly during the existing loading screen instead. Verified live: `images.json` fetch alone used to produce zero `.webp` requests through hover/dwell/rupture/click/scroll; after the fix, all 41 `.webp` files load on boot (confirmed via network log and a new `window.__bpLoadedTextureCount()` reading 41/41).
2. **Rupture connections use real similarity.** `RuptureSystem.findConnectedImage()` scored candidates on `colors` (confirmed randomly generated per record by `scripts/ScrapingPipeline.js`, not derived from any pixel) and `region` (`"Unknown"` on 34/41 records) — i.e., close to noise. Every record already carries a real 512-dim feature vector; connection scoring now uses cosine similarity over that instead. Observed live over several ruptures, e.g. a Andean gold Monkey Pendant (800–1500 CE) connecting to a ca. 10,000 BCE Rock Art record, which then connected to a 20th-century Chinese scholar's rock, then a 19th-century one — genuinely plausible form/gesture echoes across large time gaps, not visibly arbitrary pairings.
3. **Images keep their real proportions.** Every plane was a hardcoded 1.0×1.0 square regardless of source aspect ratio (0.38–2.21 across the corpus). Planes now size from the loaded texture's real aspect ratio.
4. **Small atmosphere pass.** ACES filmic tone mapping + explicit output colour space (bloom highlights were clipping with no tone mapping set); `FogExp2` for depth cueing in the previously flat black void; tooltip now also shows `culture`/`medium` when present (was fetched, never displayed).
5. **Ambient/screensaver mode.** New `src/core/AmbientDirector.js`: after 60s idle (or immediately via `?ambient=1`), an autonomous loop settles on a work, shows its title/credit via the existing tooltip, lingers, then calls the same `RuptureSystem.triggerRupture()` a real dwell would — reusing the camera tweening, thread visuals, and audio sting unchanged. `OrbitControls.autoRotate` drifts the camera between beats; HUD/settings/VR-button chrome fades via a `.ambient` body class. Any mouse/keyboard/touch input exits cleanly back to interactive mode (verified via a new `window.__bpAmbientState()` debug hook: `active`/`autoRotate` both flip to `false` immediately on input).
6. **Fixed a severe pre-existing crash, found during verification.** `RuptureSystem.executeRuptureByType()` → `applyRuptureEffects()` referenced an undefined `destination` variable — the parameter was never threaded through. This path is separate from the dwell-triggered rupture (it's driven by `checkForRuptures()`'s type detectors — rapid movement, pattern recognition, emotional intensity, temporal displacement — which run every frame via `RuptureSystem.update()`, independent of user interaction). `detectEmotionalIntensity()` alone crosses its threshold from session duration alone at ~4 minutes, so **any sufficiently long session, interactive or ambient, hit this crash** before the fix — it froze the render loop entirely (uncaught exception inside the `requestAnimationFrame` callback). This was not introduced by this pass; it predates it and was never exercised by the existing ~15-second smoke test. Fixed by passing `destination` through; confirmed no longer reproduces across multiple rupture cycles with a full-stack-trace error listener attached.

**Verification:** manual, in a live browser (not just tests, per the standing rule above) — first-frame screenshot, multiple tooltip reads, 4+ full rupture cycles watched to completion with an installed `window.onerror` listener, ambient-mode entry/exit state-checked directly via debug hook, a manual orbit-drag to check fog/tone-mapping, and an audio technical check (no console errors/warnings after the first-interaction audio unlock; **subjective loudness/quality was not assessed — needs a human ear**, not a browser automation tool). `npm run build` and `npm test` both green; `npm test` now also covers ambient mode entering via `?ambient=1` and exiting on input.

**Follow-up same day:** the creator tried `localhost` directly and saw only static rectangles — no connections, no movement. Two real, distinct causes, found by reading the actual gaze code rather than re-guessing:
- `GazeTracker.detectGaze()` reset the entire dwell timer to zero the instant the raycast missed the current target for even one frame — and targets were often 6-15px on screen, well within normal mouse/trackpad jitter. Added a 400ms grace period before a lost hit actually ends the gaze; a target re-acquired within that window resumes the same dwell instead of restarting it.
- Default camera sat at `z=50` viewing a corpus whose positions span roughly ±20 units, so every image rendered as a ~6px speck regardless of the fix above. Moved to `z=28` (~1.8x larger on screen) — still shows the whole field, each work now actually reads as a picture.

Both are on `visual-pass`. `npm run build` / `npm test` still green.

**Known limitations, not addressed this pass (deliberately out of scope):**
- The 41-work corpus itself is skewed (13/41 share the exact same `era: -10000` "Rock Art" catalog entry; an 8,300-year gap; nothing after 1906; 59% of titles contain the word "Rock") — real content-depth limitation, not a code problem. Per this file's own standing rule, not treating corpus work as a substitute for the fix above.
- Freshly noticed during verification: several records store *century* number as if it were a year in `era` (e.g. `era: 20` for a 20th-century object), which the tooltip then displays as "20 CE" — a pre-existing data quality bug in the ingest pipeline, not touched here.
- `PersonalizationManager` per-key settings persistence bug (save/load collapses all settings into one shared blob) — pre-existing, not visual, not touched.
- Ambient mode was watched through several cycles (minutes), not hours — no evidence of a long-run memory leak or drift, but also no evidence against one.

## 2026-08-15/16 — agent visual pass (reverted)

Asked to look at the repo and blow the visitor away. **Failed.** Human saw a slideshow, then two pictures with a line — not an experience. The attempt (pair tables, threads, HUD silence, apparitions, presence plan) was **reverted to `6a48a09`**. Do not treat that work as landed. A green `npm test` is not evidence the field is worth looking at.

## Verification

| Check | Result | Evidence |
|:---|:---|:---|
| Production build | ✅ PASS | `npm run build`: 72 modules, 1.39 MB bundle |
| Browser smoke test | ✅ PASS | `npm test` |
| Ready state with a permanently hanging artwork request | ✅ PASS | App becomes ready before textures; LOD queue advances after the 5 s timeout |
| Hanging `/images.json` request | ✅ PASS | Aborted after 5 s; error remains visible; false ready is prevented |
| Settings panel | ✅ PASS | Opened by Puppeteer after ready |
| Desktop pointer-gaze → destination rupture callback | ✅ PASS | Triggered automatically without page errors |
| Real-network browser run | ✅ PASS for shell | Ready in 759 ms; rupture callback in 3.8 s; zero page errors |
| Real artwork rendering | ✅ PASS | 41 Met images self-hosted as WebP in `public/images/` (~2.2 MB); smoke test asserts ≥1 texture lands on a plane |

## Feature reality

| Feature | Current status |
|:---|:---|
| App shell / Three.js scene | **VERIFIED** |
| Settings panel | **VERIFIED** |
| Desktop mouse raycast (“gaze”) | **VERIFIED** |
| Dwell → rupture destination callback | **VERIFIED** |
| Thread creation/update path | **AUTOMATED PATH VERIFIED**; visual quality still needs a manual walkthrough |
| Audio runtime after user interaction | **NO PAGE ERRORS**; sound quality not manually assessed |
| Tooltip metadata | **FIXED**; now reads flattened metadata |
| User-path persistence/visual trail | **CODED, NOT MANUALLY VERIFIED** |
| WebXR / eye tracking / visionOS | **NOT VERIFIED / NATIVE PORT IS A STUB** |
| 41 real Met artworks | **SELF-HOSTED + CC0-VERIFIED** — local WebP, real metadata, per-record `licence` block |

## Dataset reality

`public/images.json` now contains **41 records**, all genuine Met works:

- All 41 point to local assets (`/images/<id>.webp`, ~2.2 MB total, max edge 800 px).
- All 41 carry real `metadata` (title, artist, date, culture, medium, department) and a 512-dim `featureVector`.
- The 2,000 fabricated `generated_*` / `upload.wikimedia.org` records were removed by `scripts/curate-met-corpus.js`.

Each record carries a `licence` block (verified via the Met Collection API): all 41 are `isPublicDomain: true` (CC0), with accession number, canonical object URL, the exact source image, and a credit line. The tooltip now shows the credit on hover.

## Implemented revival work

- Metadata-first startup: remote textures no longer gate first render.
- Five-second timeouts for metadata and texture requests.
- Shared, timeout-bounded LOD texture queue with cheap colour placeholders.
- Correct terminal loading/error ownership; metadata failure cannot emit `Blueprint ready.`.
- Fixed missing rupture update wiring, Three.js `FilmPass` API drift and audio autoplay/custom-binaural runtime errors.
- Added deterministic Puppeteer coverage in `scripts/smoke-test.js`, exposed as `npm test`.
- Removed the inactive `TextureDisposalManager` hookup; texture ownership remains in `SceneManager`/`TextureManager`.
- Curated an honest 41-work corpus: `scripts/curate-met-corpus.js` downloads + resizes the real Met records to local WebP and rewrites `images.json`, dropping the 2,000 fabricated records.
- Smoke test now targets a real artwork plane (via a minimal debug hook) and asserts a texture actually loads, rather than relying on a fixed coordinate and a stale record count.
- Licence/provenance enrichment: `scripts/enrich-met-licence.js` records a CC0 `licence` block (accession, object URL, source image, credit) on every record; all 41 verified public domain. Tooltip surfaces the credit.

## Next decision

The human walkthrough this section used to ask for is done (see 2026-08-16 above) — real art renders, connections are real, ambient mode works. What's left is the creator's own look at `visual-pass`, and then a decision on:

1. Merge `visual-pass` to `main`, or ask for changes first.
2. Whether the corpus's content skew (Rock Art / 19th-century Asian prints, per the known limitations above) is worth addressing before growing it further — the licence machinery exists to vet new records, but per this file's own standing rule, don't let corpus work substitute for looking at the result first.
3. Whether the century/year `era` data bug is worth a quick fix — it's a display-affecting data bug now that real metadata is actually visible in the tooltip.

## Repository state

The revival pass was committed (`7fcc81c`, 2026-07-30) and pushed to `origin/main`. The 2026-08-16 pass (real art rendering, real rupture connections, ambient mode, the `applyRuptureEffects` crash fix) is committed on branch `visual-pass`, not yet merged or pushed. A clean clone of `main` still reproduces the pre-2026-08-16 revival state; check out `visual-pass` for the current work.

See also:

- [`README.md`](README.md)
- [`DEVELOPMENT_FAILURES.md`](DEVELOPMENT_FAILURES.md)
- [`Docs/qa/2026-07-05-fable5-revival-audit.md`](Docs/qa/2026-07-05-fable5-revival-audit.md)
