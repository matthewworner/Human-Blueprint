# Launch assets

## GitHub release v1.1.0

### Tag
`v1.1.0` on `main`

### Title
The Human Blueprint 1.1.0

### Asset
`build/release/HumanBlueprint.saver.zip` from `scripts/release-saver.sh` (Developer ID signed, notarised, stapled; arm64 + x86_64)

### Notes
The art is about three times larger, each work dissolves into the next, and the whole collection now comes round: 327 marks people have made, from engraved ochre at Blombos Cave (c. 73,000 BCE) to today's street murals.

![A Tang dynasty horse fills the screen beside its year, its caption and the earlier horses it came from](https://raw.githubusercontent.com/matthewworner/Human-Blueprint/v1.1.0/Docs/screenshots/screensaver.jpg)

**Install:** download `HumanBlueprint.saver.zip` below, unzip, double-click `HumanBlueprint.saver`, then pick it in System Settings → Screen Saver. Full steps are in the [README](https://github.com/matthewworner/Human-Blueprint#readme).

**Updating from 1.0.0:** do the same and choose **Replace**. If the old one keeps playing, run `killall legacyScreenSaver` in Terminal, or log out and back in.

macOS 13 Ventura or later · Apple silicon and Intel · 77 MB · signed and notarised by Apple · works offline

### What's new
- **Large art:** a typical work fills about 38% of the screen (it was 13%), with its year, caption and the chapter so far in a column beside it.
- **Dissolves:** the next work comes up through the last in the same place, shadows and ink first, while the year rolls forward.
- **All 327 works:** more than half never used to appear. Now they all come round in a little over an hour of watching, and it remembers what it has shown between runs.
- **Sharper images:** up to 1600 px, from the same museums and archives. This is why the download has grown from 36 MB.

### Fixed
- Every work was checked again against its picture and its source record. Twenty that didn't belong to their mark were replaced, and guessed dates and cut-off place names were corrected.
- Echoes never join two different marks any more.
- Very tall and very wide works keep their true proportions.
- Rotating the screen mid-flight no longer stalls the drift.

The full list is in the [changelog](https://github.com/matthewworner/Human-Blueprint/blob/v1.1.0/CHANGELOG.md).

---

## Hacker News

### Title
Show HN: A Mac screensaver of the marks humans have made for 75,000 years

### Body
I made a screensaver out of 327 open-access human marks, artifacts and images — from Blombos Cave engraved ochre (c. 73,000 BCE) and Sulawesi hand stencils (c. 38,000 BCE) to Tamil Kolam threshold drawings, Marshall Islands wave charts, Darwin's 1837 tree sketch, Voyager's cover, Braille signs, neon calligraphy and contemporary murals. They sit on a map of 14 marks humans keep making: hands, spirals, eyes, faces, figures, suns & circles, waves, writing and so on. Each mark is threaded to its "echoes" across eras, and the screensaver drifts forward through time one mark at a time.

How it's made:
- Marks come from Wikimedia Commons (PD, CC0, CC-BY, CC-BY-SA), the Wellcome Collection (UK), and open-access museum APIs (Chicago, Cleveland, the Met), with creator and licence credited in every caption.
- Every image is scored locally with CLIP against the 14 marks, spread across 12 eras from pre-10,000 BCE to the 2020s, and reviewed on contact sheets (208 exclusions logged with reasons).
- It's a Three.js page inside a WKWebView inside a ScreenSaverView, served from the bundle over a private URL scheme, so it runs fully offline. Signed and notarised.

Free and MIT licensed. Happy to talk about the corpus, the CLIP misfires, or getting a WebView to behave as a screensaver on recent macOS.

---

## Social

### X / Bluesky
I made a free Mac screensaver: 327 human marks, artifacts and images — from Blombos Cave ochre (c. 73,000 BCE) to today's street murals, Kolam and neon — threaded together across 14 marks people keep making. Hands, spirals, suns, serpents, writing. It drifts forward through 75,000 years.

github.com/matthewworner/Human-Blueprint
