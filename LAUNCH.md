# Launch assets

## GitHub release v1.0.0

### Tag
`v1.0.0` on `main`

### Title
The Human Blueprint 1.0.0

### Asset
`build/release/HumanBlueprint.saver.zip` from `scripts/release-saver.sh` (Developer ID signed, notarised, stapled; arm64 + x86_64)

### Notes
290 public-domain works, from a Chauvet Cave horse panel (c. 35,000 BCE) to 1931, on a map of 13 marks people keep making. The screensaver drifts across it, leaping from each work to an echo of it in another era.

**Install:** download `HumanBlueprint.saver.zip` below, unzip, double-click `HumanBlueprint.saver`, then pick it in System Settings → Screen Saver. Full steps are in the [README](https://github.com/matthewworner/Human-Blueprint#screensaver-for-mac).

macOS 13 Ventura or later · Apple silicon and Intel · signed and notarised by Apple · works offline

### What's in it
- **13 marks:** hands, spirals, eyes, faces, figures, mother and child, horses, birds, serpents, fish, trees, waves and writing, up to 24 works each.
- **Real echoes:** every thread joins two works of the same mark from different eras, ranked by how alike they look. Every work was checked by eye; the 134 the image model got wrong are listed with reasons in the repo.
- **Sources:** the open-access collections of the Art Institute of Chicago, the Cleveland Museum of Art and the Metropolitan Museum of Art, and public-domain photos of cave and megalithic art on Wikimedia Commons.
- **Drift:** it wanders the map, lingers on a few works, then leaps through time to an echo, with the caption, the echo strip and the year rolling past. Every few leaps it pulls back to the whole map, and now and then it unfolds the map into a timeline.
- **Options:** ambient sound (off by default) and the opening title (on by default).
- Everything is inside the screensaver; it never goes online.

The same piece runs in a browser, where you hover, click and leap yourself: see [Run it in a browser](https://github.com/matthewworner/Human-Blueprint#run-it-in-a-browser).

---

## Hacker News

### Title
Show HN: A Mac screensaver of the marks people have made for 37,000 years

### Body
I made a screensaver out of 290 public-domain artworks, from a Chauvet Cave horse panel (c. 35,000 BCE) to 1931. They sit on a map of 13 marks people keep making: hands, spirals, eyes, serpents, horses, writing and so on. Each work is threaded to its "echoes", the same mark made thousands of years apart, and the screensaver drifts from one to the next with a year counter rolling as it leaps.

How it's made:
- Works come from the open-access APIs of the Art Institute of Chicago, the Cleveland Museum of Art and the Met, plus public-domain cave-art photos from Wikimedia Commons. Only CC0 or public-domain records with real dates.
- Every image is scored locally with CLIP against the 13 marks. CLIP files a lot of things under "horse" that aren't (bulls, rhinos, a stalactite postcard), so every pick was reviewed on contact sheets; the 134 removals are in the repo with reasons.
- It's a Three.js page inside a WKWebView inside a ScreenSaverView, served from the bundle over a private URL scheme, so it runs fully offline. Signed and notarised.

Free and MIT licensed. Happy to talk about the corpus, the CLIP misfires, or getting a WebView to behave as a screensaver on recent macOS.

---

## Social

### X / Bluesky
I made a free Mac screensaver: 290 public-domain works, from a Chauvet Cave horse (c. 35,000 BCE) to 1931, threaded together by the marks people keep making. Hands, spirals, serpents, writing. It drifts from each work to its echo in another era.

github.com/matthewworner/Human-Blueprint
