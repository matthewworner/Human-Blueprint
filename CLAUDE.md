# CLAUDE.md

> This file mirrors the Art History section in [`/Users/matthew/Project Files/Tools/project-tracker/PROJECTS.html`](../../Tools/project-tracker/PROJECTS.html). If they conflict, PROJECTS.html wins. Update both together.

## Project Status

**Description.** “The Human Blueprint” — 290 public-domain works (c. 35,000 BCE–1931, cave art to modern) on a map of 13 marks humans keep making (hands, spirals, eyes, serpents, writing…). Hover threads each work to its echoes in other eras; click leaps across time; T unfolds the map into a timeline. Three.js web app, and a macOS screensaver published like Orbitor.

**Status:** 🟢 Screensaver ready · publish pending · **Git:** Yes · `fresh-look` (off `visual-pass`, uncommitted, unmerged) · **Last activity:** 2026-12-06 · **Priority:** 4

> ✅ **SCREENSAVER BUILT, NOTARISED AND INSTALLED 2026-12-06, PUBLISH PENDING.** Corpus deepened to 290 works (Met + Wikimedia Commons cave art), phone rotation fixed, and a macOS screensaver: notarised `build/release/HumanBlueprint.saver.zip` (spctl: Notarized Developer ID), installed in `~/Library/Screen Savers`. `npm test` passes; desktop and phone screenshot-reviewed. Not yet seen in the real System Settings, and sound not judged by ear. Commit, push to `matthewworner/Human-Blueprint` and the v1.0.0 release wait on the creator. See `STATUS.md`.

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

**Next step.** Creator picks The Human Blueprint in System Settings → Screen Saver and previews it (and `npm run dev`). Then, on their word: commit, merge `fresh-look` to `main`, push to `matthewworner/Human-Blueprint`, and `gh release create v1.0.0 build/release/HumanBlueprint.saver.zip`.
