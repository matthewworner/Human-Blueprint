# Changelog

All notable changes to The Human Blueprint will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [1.1.0] — Large art, dissolves and the whole collection, 2026-12-27

### Changed
- **Drift shows the art large.** A work now fills about 38% of the screen (it was 13%), up to 54% for a wide one, with its year, caption and the chapter so far in a column beside it, so nothing overlaps. On a tall screen the text sits underneath. Text grows with the display.
- **Echoes dissolve.** Instead of flying across the map, the next work comes up through the last in the same place, shadows and ink first, while the frame takes its shape and the year rolls on. The strip shows the chapter so far for comparison.
- **The whole collection comes round.** Drift used to pick the evenly spaced dates every time, so more than half the works never appeared. Each chapter now takes one work from each sixth of the mark's history, from those not shown yet, preferring an echo of the one before, and remembers what it has shown between launches. All 327 appear within four chapters of each mark. `npm test` checks this.
- **Sharper images:** up to 1600 px (was 1024), from the same museum files. The download grows from 36 MB to about 77 MB.

### Fixed
- Nine very tall or very wide works (scrolls, standing figures) were squashed to fit their tiles; they now keep their true proportions.
- Rotating the screen in the middle of a flight could leave drift waiting forever.
- A museum ruler and colour chart are cropped out of two photos, and three tiny objects are framed closer. An Egyptian hand's year now matches its label (1347 BCE, was 1353).

### Fixed (data review, 2026-12-26)
- **Works that weren't their mark:** a lion coin, a bull, camels, the Chauvet *lion* panel and a street mural with no horse in it were filed under Horses; a postcard of stalactites was captioned "Pech Merle cave painting"; a herb was under Trees, plain cups under Spirals, Eyes and Suns. Replaced, among others, with Chauvet's horses (museum replica), Pech Merle's hand stencil, the Met's eye idols (c. 3700–3500 BCE) and the Kelpies. Still 327 works.
- **Dates:** two Cypriot gold spirals the Met doesn't date were shown as 3900 BCE, the start of a catch-all range; undated works are no longer used. Hand-entered murals, signs and floor drawings had guessed years; they now say when they were photographed. The Adinkra cloth was collected in 1817 (not c. 1900), the Rebbelib chart is 1920s (not c. 1890), the Harappa seal c. 2200 BCE, the Isis statuette c. 1070–343 BCE. "c. 1886" now shows as 1886, not the museum's padded 1881.
- **Places:** Cleveland's records were cut at the first comma, so works by Baule, Dogon, Mano, Bwa, Baga and Yombe makers all said only "Africa".
- **Echoes** never join two different marks. One stray thread had sent every Waves chapter into Fish.
- `npm test` now checks the corpus: every work dated and placed on its own mark's echoes, every image present.

## [1.0.0] — Deep time and the Mac screensaver, 2026-12-06

### Added
- **macOS screensaver** (`screensaver/`): the web build in a `WKWebView` inside a `ScreenSaverView`, served offline over a private URL scheme. It runs in screensaver mode (`?saver`): drift with nothing to click and no cursor, captions and echo strip shown, a field-only preview tile, an Options sheet for sound and the opening title, a System Settings thumbnail, and a clean exit on macOS 14+.
- `scripts/build-saver.sh [--install]` (Apple Development signed, for this Mac) and `scripts/release-saver.sh` (Developer ID signed, notarised, stapled `HumanBlueprint.saver.zip`, same route as Orbitor).
- **Deep time:** the Metropolitan Museum of Art as a third source (with deep-time searches), and public-domain/CC0 photos of cave and megalithic art from Wikimedia Commons (Chauvet, Willendorf, Pech Merle, Lascaux replicas, Cueva de las Manos, Newgrange) with their sites' published dates and photographer credits. Oldest work is now c. 35,000 BCE; the time axis reaches 30,000 BCE.
- Drift tells the story in chapters: one mark at a time, named on screen, from its oldest work forward through time along its echoes, so the year only rolls forward. All 13 marks in shuffled order before any repeats; every third chapter ends on the unfolded timeline. Before, it leapt to the echo furthest away in time, so the year swung back and forth, it often returned to where it started, and it rarely reached the cave art.
- `LICENSE` (MIT, same as Orbitor); README download, install, build-from-source and releasing sections, screenshots in `Docs/screenshots/`.
- `SECURITY.md` (private vulnerability reporting, as Orbitor) and `LAUNCH.md` (release notes and launch posts).

### Changed
- **Global 14-motif corpus (327 marks, c. 73,000 BCE → 2023):** moved beyond fine-art US museum holdings to represent all of humanity across time, geography and medium. Added a 14th mark (**Suns & circles**), the **Wellcome Collection** (UK, 38 works), and 66 curated global Wikimedia Commons anchors (PD, CC0, CC-BY, CC-BY-SA, credited per caption) spanning South Africa (Blombos Cave c. 73,000 BCE, San rock art), Indonesia (Sulawesi hand stencils c. 38,000 BCE), India (Bhimbetka, Kolam, Mehndi, Madhubani, Rangoli), Pakistan (Indus seal, Lahore astrolabe), Nepal (Boudhanath Stupa), Aotearoa New Zealand (Māori whakairo & koruru), Marshall Islands (Rebbelib wave stick chart), Australia (Brisbane Braille street sign), Algeria (Tassili), Ghana (Adinkra), Ethiopia (Ge'ez manuscript), Morocco (Zellige), Iraq (Nimrud Tree of Life), Turkey (Nazar), China (Shang oracle bone), Japan (Koinobori, origami, Shinjuku neon), Peru (Nazca geoglyphs, Inca quipu), Mexico (Aztec Sun Stone, Dresden Codex, Teotihuacan, Posada, Árbol de la Vida, Metro icons), Europe (Nebra Sky Disc, Trundholm, Knossos, Phaistos, Uffington, Leonardo, Darwin, Haeckel), space/science (Pioneer, Arecibo, Voyager, oscilloscope, ISO tsunami sign) and contemporary street murals through 2023. Broadened CLIP prompts beyond `"a museum photo of"`, expanded era buckets to 12 (through 2020+), updated the time axis and ruler (`70,000 BCE → 2020`), changed UI copy from "works" / "View at the museum" to "marks" / "View source", and logged 182 reviewed exclusions in `scripts/corpus-exclude.txt`.
- **UI & screensaver polish (2026-12-13):** clickable island & timeline lane labels (open any motif from its oldest mark), focused-mode `← Map` and `←` / `→` chronological stepping controls + arrow keys, echo thumbnail hover tooltips with single-thread highlighting, interactive era-scrubbing bottom time ruler, soft radial scrims behind captions and mobile echo strip, touch-preview cue (`Tap again to step closer`) + tighter portrait mobile focus framing, cleaner screensaver chapter title cards (caption & echoes appear only on landing), exact chapter step breadcrumbs (`1 / 6`) with visited stops lit on the ruler, forward-time leap phrasing (`years later` / `years earlier`, never `unknown`), subtle Ken Burns camera push-in during screensaver dwell, and split Wellcome titles into clean title + real medium.
- Instrument Serif is self-hosted (`public/fonts/`, SIL OFL), so nothing loads from the network.
- Long-run caps for all-night running: travel trail, full-resolution textures (LRU), shader time, visited list.
- `RELEASE.md` (the unverified 2026-05-16 release) and `ARCHITECTURE.md` (the removed `src/core`) moved to `Docs/` with their dates in the name.

### Fixed
- Rotating a phone now re-lays out the map and reframes the camera.
- Phone time ruler: first label clipped and labels colliding.
- Corpus builder: the Met's retired v1 search, its bot shield (polite cached fetching that waits out blocks and never caches a partial list), Commons rate limits and query-stringed URLs, the Art Institute's image server refusing requests without its header, and downloads that could hang forever on a stalled body.
- Smoke test hover step re-aims when a work is still flying into place.

## Fresh look, 2026-12-05 (part of 1.0.0)

### Added
- `scripts/build-corpus.mjs`: 201-work CC0 motif corpus from the Art Institute of Chicago and Cleveland Museum of Art APIs, CLIP-scored locally, spread across eras, with precomputed same-motif echoes. Exclusions after visual review are in `scripts/corpus-exclude.txt`.
- New experience in `src/field.js`, `src/main.js`, `src/sound.js`: motif islands (oldest work at each centre), instant hover echoes, focus view with echo strip, leaps with a rolling year counter, "unfold time" lanes, drift mode, sound, phone layout.

### Removed
- `src/core/*` (gaze/rupture/thread/audio/personalisation systems), the scraping and generation scripts behind the fabricated records, `public/images.json` + `public/images/`, the settings panel, the WebXR button, and the deps `umap-js`, `@tensorflow/tfjs`, `mongodb`, `node-fetch`, `onnxruntime-web`.

### Fixed
- `npm test` no longer hangs when the Mac's display is asleep (headless rAF stall).

### Verified
- `npm test` and `npm run build` (14 modules) pass; live screenshot walkthrough of every state on desktop and a phone viewport.

## [Earlier] — Revival verified 2026-07-26

### Added
- `npm test` Puppeteer regression covering ready state, settings, the post-destination rupture callback, hanging texture recovery and hanging metadata failure.

### Changed
- Startup is metadata-first; remote textures load later through the camera-distance LOD queue.
- Metadata and texture requests now time out after five seconds instead of blocking forever.
- Placeholder planes use material colours instead of allocating 2,041 canvas textures.
- Audio starts after user interaction and uses the browser’s native HRTF path.
- Tooltip records expose their stored title, artist and date at the level consumed by the UI.
- Removed the inactive `TextureDisposalManager` hookup; active texture ownership stays in `SceneManager`/`TextureManager`.

### Fixed
- Permanent loading screen caused by an artwork request that never settled.
- False `Blueprint ready.` after `/images.json` failed.
- Missing rupture detector/update methods that stopped the render loop.
- Three.js `FilmPass` constructor/uniform API drift.
- Custom binaural audio accessing nonexistent per-layer gains.
- CSP omission for the Picsum redirect host.

### Verified
- `npm test` passes.
- `npm run build` passes (72 modules; 1.39 MB bundle).
- A real-network Puppeteer run reached ready in 759 ms and the rupture callback in 3.8 s with zero page errors.

### Known limitations / data correction
- The app shell is verified, but the artwork experience still renders placeholders.
- Of 2,041 records, 1,950 are generated, 1,499 use fabricated Wikimedia URL patterns, only 41 contain feature vectors, and none point to local artwork files.
- The 2026-05-16 claims of “100% metadata coverage” and “2,041 images” describe generated record coverage, not a verified real-artwork corpus. Do not self-host that dataset wholesale.
- The working tree was committed (`7fcc81c`, 2026-07-30) and pushed to `origin/main`; required modules are tracked and a clean clone reproduces the revived shell.

## ⚠️ [UNVERIFIED] — 2026-05-16

**WARNING: This project experienced a 48+ hour development failure.**

On 2026-05-16, a syntax error (unclosed try block) prevented the app from loading.
The error was fixed at 7:05 PM, but the app has NOT been successfully tested.

**See:** `DEVELOPMENT_FAILURES.md` for full details.

### Added
- **Settings Panel** — Modal with sliders for audio volume, visual intensity, transition speed, dwell time, and path trail toggle
- **User Path Visualization** — Tracks and displays user's journey through art space with connecting lines and viewed image markers
- **User Path Tracker** — Records viewed images, dwell times, and path connections with localStorage persistence
- **Thread Visualization** — Animated connecting threads between images during ruptures (4 styles: solid, dashed, pulse, energy)
- **Metadata Coverage** — 100% metadata coverage for all 2,041 images (was 2%)
- **Cave Art Metadata** — Added metadata for 11 prehistoric sites (Chauvet, Lascaux, Altamira, etc.)
- **Historical Art Metadata** — Added metadata for 40 additional historical art pieces
- **Pattern-Based Metadata** — Automated metadata for remaining images based on ID patterns
- **AudioSystem.setMasterVolume()** — Added missing volume control method

### Changed
- **Image Dataset** — Expanded from 50 to 2,041 images
- **Build Size** — 68 modules → 70 modules (added 2 new core modules)
- **Loading Text** — Now shows "Loading Human Blueprint (X/2041 images)" progress

### Fixed
- **Audio System** — Fixed THREE import issue
- **Rupture System** — Fixed parameter mismatches
- **Cleanup** — Added destroy() methods for proper resource cleanup
- **WebXR** — Fixed WebXR API usage
- **Memory Management** — Added TextureDisposalManager (LOD system) [NEW]
- **Page Unload** — Added beforeunload cleanup handler
- **Volume Control** — Added setMasterVolume() method (was missing)
- **Tooltip** — Fixed stuck states with clearHideTimeout helper
- **Settings Panel** — Fixed animation (visibility transition)
- **Error Handling** — Added error boundary with retry button

### Documentation
- Created project skills in `.pi/skills/`
- Added technical design docs for thread visualization and user path
- Updated README, ARCHITECTURE, STATUS, and TASKS

---

## [Previous Releases]

See git history for earlier changes.