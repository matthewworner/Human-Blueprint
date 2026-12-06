# The Human Blueprint - Project History

**Last Updated:** 2026-12-06

## 2026-12-06: Deep time, rotation, and a macOS screensaver (branch `fresh-look`)

**Ask:** fix the limits the rebuild left (thin deep time, small motifs, phone rotation), and make it a screensaver published like NatureVsNoise (github.com/matthewworner/Orbitor), keeping as much of the experience as possible.

**What went wrong along the way, and the fixes:**
- **The Met's search API was retired.** `/public/collection/v1/search` returns `410 Gone` since 2026-10-01; the replacement is `/v1.1/search` (same shape, paginated with `limit`). The 410 body says so. Read error bodies before assuming the network is down.
- **The Met's bot shield blocks bursts, then everything.** Four parallel object requests worked for about 100 calls, then every request, even a single curl, got `403` for several minutes. This is likely what looked like "Met unreachable" on 2026-12-05. Fix: one request every 1.5 s, every response cached on disk, blocks waited out, and a partial result never cached (so a re-run resumes, it doesn't restart).
- **Wikimedia Commons rate-limits too (429), and its category tree is not a topic tree.** Recursing one level into "Cave of Altamira" pulled in the categories of a 19th-century archaeologist, maps and a museum: portrait photos would have been dated 14,500 BCE. Fix: list each site's subcategories once and name the art categories explicitly (replica categories are kept but titled "(replica)").
- **Commons files carry no artwork date.** Each site gets one accepted approximate date, from its Wikipedia article, written down in `build-corpus.mjs`. Sites whose art spans tens of millennia (Ubirr, Tassili n'Ajjer) were left out: no single photo there can be dated.
- **WebKit stops painting a window it thinks nobody can see.** Testing the `.saver` in a test host, the page loaded (201 textures, font) but the snapshot showed the loading screen and timers barely ran. The Mac's display was asleep and locked; WebKit had marked the window occluded. A screensaver host window can look the same to WebKit, so the saver turns off WebKit's occlusion detection (guarded SPI, no-op if removed). Lesson: when a page "loads but doesn't move", check display sleep and occlusion before the code.
- **A download timeout that stops at the headers is no timeout.** `fetchRetry` cleared its 30 s abort once the response headers arrived; a Met image body then stalled and hung the build for over an hour (killed at the 2-hour limit). `fetchBuffer` now times the whole body.
- **Three silent download failures, found only on contact sheets:** Commons file URLs gained a `?utm_…` query that broke the built thumbnail paths (132 of 140 cave photos never scored); AIC's image server returns `403` without its `AIC-User-Agent` header, which the new downloader had dropped; and a new "landscape photograph" negative prompt quietly cut trees from 18 to 11 and waves from 12 to 8. Lesson: after any pipeline change, compare per-motif counts and source counts with the last run before trusting the output.
- **Long runs leak if nothing is capped.** Drift added one trail line per hop forever and kept every full-resolution texture it visited. A screensaver runs for hours, so both are now capped (40 trail lines, 16 full textures).
- **CLIP calls every cave animal a horse.** Each review round that excluded a Commons cave photo pulled in the next one from the same site: bulls, rhinos, a hyena, a bison, a stalactite postcard. Excluding them one at a time would never end. Fix: a per-site cap (`max`), and Altamira dropped. Lesson: when refills keep failing the same way, fix the source, not the next pick.
- **macOS 26.5+ won't load an ad-hoc signed screensaver.** The first install used the build's ad-hoc signature. It would have sat in the list and never run. Orbitor's README already said so. `build-saver.sh` now signs with the Apple Development certificate. Lesson: read the sibling project's notes before repeating its work.

## 2026-12-05: Fresh look — corpus and experience rebuilt (branch `fresh-look`)

**Ask:** "look at this app, improve it and make it awesome, as the models have improved."

**What looking first found:** `visual-pass` still rendered 41 specks in a black void. A contact sheet of the corpus showed the deeper problem: it was a keyword search for "rock" (scholar's rocks, rock crystal, *Cannon Rock*), and three records labelled "Rock Art, ca. 10,000 BCE" were actually a Chinese scroll, an engraving and a French drawing. No rendering could make that corpus show "the same marks across millennia".

**Result:** a 201-work CC0 motif corpus (AIC + Cleveland, CLIP-scored, two visual review passes, 44 recorded exclusions) and a new ~1,100-line experience: motif islands, instant echo threads, leaps with a rolling year counter, an "unfold time" timeline, drift mode, sound, phone support. Detail and evidence in `STATUS.md`.

**What went wrong along the way, and the fixes:**
- **Headless Chrome stalled with no error.** `requestAnimationFrame` never fired, even on a blank page, so screenshots hung. The cause: on macOS, headless Chrome takes its frame clock from the display, which was asleep. Fix: `--disable-gpu-vsync --disable-frame-rate-limit` in `npm test`. Without it, the smoke test fails whenever the screen is off.
- **CLIP clusters by medium, not by motif.** A pure image-embedding layout split the field into "photographed objects" and "prints". Blending motif scores into the similarity, and laying the map out by motif, fixed it. Measured: same-motif echoes went from 53% to 100%.
- **Dimming in linear light is weaker than it looks.** A 0.16 multiplier reads as about 45% on screen; it needs about 0.035.
- **Touch taps were cleared instantly.** The browser fires `pointerleave` after `pointerup` on touch, and the hover-clearing handler wiped the tap's preview. Hover now listens only to mouse pointers.
- **The opening shot was off-centre.** The camera target was hard-coded to the origin while the camera framed the layout's centre.

**Lessons:**
- Look at the *data* as well as the pixels: one contact sheet exposed a corpus problem that three code passes had worked around.
- Automated CLIP labels need a human-style review; about 20% of the first picks were wrong (hand axes tagged "hand", helmets tagged "face").
- Each fix above was found by screenshotting the real app, not by reading code.


## 2026-08-16: Visual "blow my mind" pass, take two — root-caused instead of decorated

**Ask:** same as 2026-08-15 below. This time, diagnosed live in a browser first instead of reading code and guessing, per the "do not" list this file already carried.

**Result:** delivered, on branch `visual-pass` (not merged). Root cause of the 2026-08-15 failure was three bugs, not a lack of polish: real textures never loaded (camera started outside the LOD trigger distance), rupture "connections" were scored on data that was either random (`colors`) or blank on 83% of records (`region`), and every image was squashed into a square regardless of its real proportions. Fixed all three, added a small tone-mapping/fog pass, and added an autonomous ambient/screensaver mode that reuses the existing rupture/audio machinery on a timer instead of a gaze. Full detail and evidence in `STATUS.md`.

**Bonus find:** a severe pre-existing crash in `RuptureSystem.executeRuptureByType()` (undefined `destination` reference) that froze the render loop in any session past ~4 minutes, interactive or ambient. Not caused by this pass — it lived in a rupture-type code path the ~15-second smoke test never ran long enough to exercise. Fixed; the smoke test now also covers ambient mode's entry/exit so that specific regression can't hide again.

**Lesson reinforced:** the "do not treat a green smoke test as a visual result" rule from 2026-08-15 held up again here — this exact crash was invisible to `npm test` and only surfaced by actually watching the app run for several minutes in a browser.

**Same-day follow-up:** the creator tried `localhost` right after and saw only static rectangles — no connections, no movement. The mechanism above was real but two separate bugs made it nearly untriggerable by an actual human: `GazeTracker.detectGaze()` reset the whole dwell timer on a single missed raycast frame, and on-screen targets were often 6-15px — well inside normal mouse jitter — so holding a dwell was much harder than the earlier scripted verification (a perfectly static coordinate) had made it look. Added a 400ms grace period before a lost hit ends the gaze, and pulled the default camera in from z=50 to z=28 so each work reads as an actual picture instead of a speck. Also on `visual-pass`; see `STATUS.md` for detail.

**Lesson reinforced again:** automated verification with a scripted, perfectly-still coordinate is not the same as verifying the thing a real hand can actually do. The gap between "the mechanism works when I drive it precisely" and "a person can trigger it" was invisible until the creator just looked at it themselves.

## 2026-08-15/16: Visual "blow my mind" pass — failed and reverted

**Ask:** look at the repo and improve it until the visitor is blown away.

**Result:** not delivered. A human look saw a catalog slideshow, then two pictures with a line between them. Machinery (pair tables, tubes, presence slices) was built instead of the event.

**Action:** code reset to `6a48a09` (`origin/main` as of the revert). That attempt is not in the tree.

**Do not:** resume that pile; treat a green smoke test as a visual result; ingest a new corpus to substitute for looking.

## 2026-07-26: Revival Verification

A second browser-level failure was reproduced: startup awaited remote textures, and one request that never settled held the app on its loading screen indefinitely. Once metadata-first startup exposed the render loop, additional runtime errors appeared in rupture, post-processing and custom binaural audio code.

### Root causes fixed

- Remote textures were in the critical startup path with no timeout.
- `/images.json` itself had no timeout and metadata failure could still emit a false ready state.
- The render loop called absent rupture detector/update methods.
- `FilmPass` used an obsolete Three.js API.
- Custom binaural updates referenced gains that drone layers never created.
- The project had no browser regression test.

### Prevention now in place

- Metadata-first rendering with five-second metadata and texture timeouts.
- One owner for terminal loading/error state.
- `npm test`: a deterministic Puppeteer check for hanging metadata/textures, settings and the post-destination rupture callback.
- Real-network browser verification in addition to the production build.

### Important data correction

The app now boots, but the claimed 2,041-work corpus is not real: 1,950 records are generated, 1,499 URLs are deliberately fabricated, only 41 records contain feature vectors, and no artwork files exist locally. The next phase is corpus curation, not further feature expansion.

## ⚠️ IMPORTANT: Development Failures

This project experienced **significant development failures** during the AI-assisted development process:

### 2026-05-16: 48+ Hour Development Failure

**Problem:** The app **failed to load** in the browser for the entire duration of development work.

**Root Cause:** On 2026-05-16, a code edit introduced a syntax error that broke the build:
```javascript
// Broken code (line 47-48):
try {
    this.personalizationManager = new PersonalizationManager();

// Log visit information  // ← orphaned code, try block never closed
```

**Impact:**
- Build appeared to pass in dev mode (Vite cached old state)
- Production build failed silently
- App never loaded in browser
- ~48 hours of development time wasted

**Timeline:**
| Time | Event |
|------|-------|
| Initial edits | Added settings panel, user path, Apple polish |
| ~Hour 24 | Syntax error introduced (unclosed try block) |
| ~Hours 24-48 | Build "passes" but app doesn't load |
| ~Hour 48 | Manual investigation discovered syntax error |
| Fix applied | Orphaned `try {` block removed |

### Why Did This Happen?

1. **No automated browser testing** - Build was trusted without running the app
2. **No CI/CD** - No automated checks to catch runtime failures
3. **Over-reliance on AI** - Multiple AI agents (pi, minimax) failed to catch the obvious issue
4. **No verification** - Code was edited extensively without testing the result

---

## Lessons Learned

### For This Project
1. **Always test after editing** - Run `npm run build` AND open in browser
2. **Use type checking** - Add TypeScript or JSDoc to catch these errors
3. **Add automated tests** - At minimum, a smoke test that opens the page

### For Future AI-Assisted Development
1. **Verify every change** - Don't trust "build passes" without testing
2. **Small, incremental changes** - Easier to identify what broke
3. **Human oversight required** - AI can introduce subtle bugs that are hard to spot

---

## Current Status

- **Application shell:** ✅ verified by Puppeteer and a real-network browser run.
- **Production build:** ✅ passing (72 modules; 1.39 MB bundle).
- **Automated regression:** ✅ `npm test`.
- **Settings and desktop dwell → destination rupture callback:** ✅ verified without page errors.
- **Artwork corpus:** ❌ blocked; current scene is predominantly coloured placeholders.
- **Working tree:** ✅ committed (`7fcc81c`, 2026-07-30) and pushed to `origin/main`; a clean clone now reproduces the revival state.

See [`STATUS.md`](STATUS.md) for the current feature table and evidence.

---

## What Was Supposed to Be Delivered

### Features (Supposedly Implemented)
- Settings panel
- User path visualization
- Thread visualization
- Metadata expansion (2% → 100%)
- Texture disposal (LOD system)
- Apple-tier UI polish
- Haptic feedback
- Dwell progress indicator

### What Actually Works

- Metadata-first app startup and terminal error handling.
- Three.js scene and coloured placeholder field.
- Settings panel.
- Desktop pointer-gaze dwell through destination rupture callback.
- Thread creation/update code path under automated execution.
- Audio initialisation after user interaction without page errors.

### Still unverified or blocked

- A dependable real-artwork corpus and meaningful cross-temporal connections.
- Manual visual/audio quality.
- User-path persistence and trail output.
- WebXR hardware behavior and the native visionOS stub.

---

## Recommended Next Steps

1. Select a small, rights-cleared and authoritative demo corpus.
2. Self-host resized assets with licence, attribution and canonical source metadata.
3. Hand-author or verify the first meaningful rupture connections.
4. Run a human visual/audio walkthrough after `npm test` passes.
5. ~~Snapshot the current dirty working tree only with explicit approval; do not push automatically.~~ **Done (2026-07-30):** committed as `7fcc81c` and pushed to `origin/main` with explicit approval.

---

## Contact

This project was developed with AI assistance from:
- **pi** (Earendil Works)
- **minimax**

Neither AI successfully caught the critical syntax error that prevented the app from loading.