# CLAUDE.md

> This file mirrors the Art History section in [`/Users/matthew/Project Files/Tools/project-tracker/PROJECTS.html`](../../Tools/project-tracker/PROJECTS.html). If they conflict, PROJECTS.html wins. Update both together.

## Project Status

**Description.** “The Human Blueprint” — 327 open-access human marks, artifacts and images (c. 73,000 BCE–2026, from Blombos Cave ochre and Sulawesi hand stencils to living folk traditions, scientific diagrams, signage and street murals) on a map of 14 universal marks (hands, spirals, eyes, suns & circles, serpents, writing…). Hover threads each mark to its echoes in other eras; click leaps across time; T unfolds the map into a timeline. Three.js web app, and a macOS screensaver published like Orbitor.

**Status:** 🟢 Shipped · v1.0.0 live · **Git:** Yes · `main` (pushed 2026-12-26) · **Last activity:** 2026-12-26 · **Priority:** 4

> ✅ **RELEASED LIVE ON GITHUB 2026-12-13 (`v1.0.0`).** Global 14-motif corpus (327 marks, c. 73,000 BCE–2023), chronological drift chapters, full interactive web & screensaver UI polish, `npm test` passing, and notarised universal `HumanBlueprint.saver.zip` (36 MB, `spctl`: Notarized Developer ID) published on `matthewworner/Human-Blueprint` and installed in `~/Library/Screen Savers`. README download link verified live; social card PNG in `Docs/screenshots/social-card.png`. See `STATUS.md`.

**Quick start:**
```bash
npm install
npm test
npm run dev
```

**Key files:**
- `src/field.js` / `src/main.js` / `src/sound.js` — the whole app
- `scripts/build-corpus.mjs` — builds `public/corpus.json` + `public/art/` (museum APIs, Wikimedia Commons, local CLIP)
- `screensaver/` + `scripts/build-saver.sh` / `scripts/release-saver.sh` — the macOS screensaver, local and notarised builds
- `scripts/corpus-exclude.txt` — works removed after visual review
- `scripts/smoke-test.js` — `npm test`
- `STATUS.md` — evidence, limits, next decision
- `DEVELOPMENT_FAILURES.md` — failure history and lessons

**Next step.** `v1.0.0` is live on GitHub (`https://github.com/matthewworner/Human-Blueprint/releases/tag/v1.0.0`). Post to X / Show HN with `Docs/screenshots/social-card.png`; future versions follow the README's releasing steps. **2026-12-16:** 14-episode TikTok series (`tiktok/`, `node tiktok/render.mjs all`, MP4s in gitignored `tiktok/out/`) and the worner.me/blueprint landing page with the live atlas at `/blueprint/explore/` (`site/`, `node scripts/build-site.mjs` → `build/site/`) are built, checked in a browser and committed (2026-12-20), but not uploaded to Hostinger yet. Post copy, covers and posting order: `tiktok/POSTS.md`. No nudity in the episodes (every stop is hand-picked); videos are BT.709 at -14 LUFS for TikTok and Instagram Reels. The web build now uses relative paths (`base: './'`), not yet tested inside a rebuilt screensaver. **2026-12-26:** data review: every work checked against its picture and source record, 20 replaced, guessed dates and cut-off place names corrected, all 14 episodes and captions redone to match (`CHANGELOG.md`). Committed and pushed 2026-12-26; `v1.0.0` still ships the old data. `v1.1.0` of the screensaver is built and tested, not committed or released: art about three times larger, works dissolving into each other, all 327 in rotation (`src/chapters.js`), images up to 1600 px, 77 MB. Next: the creator watches it, then release, then upload `build/site/`; after that, a one-chapter prototype of the archaeology game.
