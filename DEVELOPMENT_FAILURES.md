# The Human Blueprint - Project History

**Last Updated:** 2026-08-16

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