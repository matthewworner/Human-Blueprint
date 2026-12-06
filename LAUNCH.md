# Launch assets

## GitHub release v1.0.0

### Tag
`v1.0.0` on `main`

### Title
The Human Blueprint 1.0.0

### Asset
`build/release/HumanBlueprint.saver.zip` from `scripts/release-saver.sh` (Developer ID signed, notarised, stapled; arm64 + x86_64)

### Notes
327 open-access marks, artifacts and images — from Blombos Cave engraved ochre (c. 73,000 BCE) and Sulawesi hand stencils (c. 38,000 BCE) to living folk traditions, scientific drawings, street murals and neon signs (2023) — on a map of 14 universal marks people keep making. The screensaver drifts across it, leaping forward through time from each mark to its echoes in other eras.

**Install:** download `HumanBlueprint.saver.zip` below, unzip, double-click `HumanBlueprint.saver`, then pick it in System Settings → Screen Saver. Full steps are in the [README](https://github.com/matthewworner/Human-Blueprint#screensaver-for-mac).

macOS 13 Ventura or later · Apple silicon and Intel · signed and notarised by Apple · works offline

### What's in it
- **14 universal marks:** hands, spirals, eyes, faces, figures, mother and child, horses, birds, serpents, fish, trees, waves, writing, and suns & circles — up to 24 each.
- **Real echoes:** every thread joins two marks of the same kind from different eras, ranked by how alike they look. Every pick was checked by eye; the 182 the image model got wrong are listed with reasons in the repo.
- **Global & beyond fine art:** rock art from South Africa, Indonesia, India, Algeria, Peru and Europe; living traditions (Māori whakairo, Marshall Islands wave stick charts, Ghanaian Adinkra, Tamil Nadu Kolam, Mehndi, Koinobori, Moroccan Zellige); scientific and space marks (Darwin's 1837 tree sketch, Pioneer & Voyager plaques, Arecibo, oscilloscope sine wave); public signage (Mexico City Metro, ISO tsunami warning, Braille) and contemporary street murals through 2023 — sourced from Wikimedia Commons (PD/CC0/CC-BY/CC-BY-SA), Wellcome Collection (UK), and open-access museum collections.
- **Drift, one mark at a time:** it names the mark, shows its oldest example, then leaps forward through time from echo to echo, with the caption, the echo strip and the year rolling past, until it reaches the most recent. Then it moves on to the next mark; every third one ends on the unfolded timeline.
- **Options:** ambient sound (off by default) and the opening title (on by default).
- Everything is inside the screensaver; it never goes online.

The same piece runs in a browser, where you hover, click and leap yourself: see [Run it in a browser](https://github.com/matthewworner/Human-Blueprint#run-it-in-a-browser).

---

## Hacker News

### Title
Show HN: A Mac screensaver of the marks humans have made for 75,000 years

### Body
I made a screensaver out of 327 open-access human marks, artifacts and images — from Blombos Cave engraved ochre (c. 73,000 BCE) and Sulawesi hand stencils (c. 38,000 BCE) to Tamil Kolam threshold drawings, Marshall Islands wave charts, Darwin's 1837 tree sketch, Voyager's cover, Braille signs, neon calligraphy and contemporary murals (2023). They sit on a map of 14 marks humans keep making: hands, spirals, eyes, faces, figures, suns & circles, waves, writing and so on. Each mark is threaded to its "echoes" across eras, and the screensaver drifts forward through time one mark at a time.

How it's made:
- Marks come from Wikimedia Commons (PD, CC0, CC-BY, CC-BY-SA), the Wellcome Collection (UK), and open-access museum APIs (Chicago, Cleveland, the Met), with creator and licence credited in every caption.
- Every image is scored locally with CLIP against the 14 marks, spread across 12 eras from pre-10,000 BCE to the 2020s, and reviewed on contact sheets (182 exclusions logged with reasons).
- It's a Three.js page inside a WKWebView inside a ScreenSaverView, served from the bundle over a private URL scheme, so it runs fully offline. Signed and notarised.

Free and MIT licensed. Happy to talk about the corpus, the CLIP misfires, or getting a WebView to behave as a screensaver on recent macOS.

---

## Social

### X / Bluesky
I made a free Mac screensaver: 327 human marks, artifacts and images — from Blombos Cave ochre (c. 73,000 BCE) to 2023 street murals, Kolam and neon — threaded together across 14 marks people keep making. Hands, spirals, suns, serpents, writing. It drifts forward through 75,000 years.

github.com/matthewworner/Human-Blueprint
