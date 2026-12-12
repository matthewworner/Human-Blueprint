# CLAUDE.md

> This file mirrors the Art History section in [`/Users/matthew/Project Files/Tools/project-tracker/PROJECTS.html`](../../Tools/project-tracker/PROJECTS.html). If they conflict, PROJECTS.html wins. Update both together.

## Project Status

**Description.** “The Human Blueprint” — 327 open-access human marks, artifacts and images (c. 73,000 BCE–2023, from Blombos Cave ochre and Sulawesi hand stencils to living folk traditions, scientific diagrams, signage and street murals) on a map of 14 universal marks (hands, spirals, eyes, suns & circles, serpents, writing…). Hover threads each mark to its echoes in other eras; click leaps across time; T unfolds the map into a timeline. Three.js web app, and a macOS screensaver published like Orbitor.

**Status:** 🟢 Pushed · v1.0.0 drafted · **Git:** Yes · `main` (pushed 2026-12-13) · **Last activity:** 2026-12-13 · **Priority:** 4

> ✅ **PUSHED TO GITHUB 2026-12-06; v1.0.0 RELEASE DRAFTED, NOT PUBLISHED.** Corpus deepened to 290 works (Met + Wikimedia Commons cave art), phone rotation fixed, and a macOS screensaver: notarised `build/release/HumanBlueprint.saver.zip` (spctl: Notarized Developer ID), installed in `~/Library/Screen Savers`. `npm test` passes; desktop and phone screenshot-reviewed. Not yet seen in the real System Settings, and sound not judged by ear. Committed and pushed to `main` on `matthewworner/Human-Blueprint`, set up like Orbitor (description, `SECURITY.md` + private vulnerability reporting, `LAUNCH.md`); the v1.0.0 release is a draft with the notarised zip attached and goes public on the creator's word. The creator likes it and expects tweaks over the coming weeks. See `STATUS.md`.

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

**Next step.** Global 14-motif corpus (327 marks, c. 73,000 BCE–2023), drift chapters, and full UI/screensaver polish (clickable labels, Back/Prev/Next controls, echo tooltips, interactive era-scrubbing ruler, clean title cards, social card PNG) are tested (`npm test`), installed on this Mac, verified by the creator, and pushed to `main`; the v1.0.0 draft's zip and notes still predate them. On the creator's word: rebuild with `scripts/release-saver.sh`, replace the draft's zip (`gh release upload v1.0.0 build/release/HumanBlueprint.saver.zip --clobber`) and notes, then publish (`gh release edit v1.0.0 --draft=false`). Then tweaks as the creator asks; each new version follows the README's releasing steps.
