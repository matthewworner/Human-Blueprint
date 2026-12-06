# The Human Blueprint

**Hands, spirals, eyes, serpents, writing: people have made the same marks for 37,000 years.** 290 public-domain works, from a Chauvet Cave horse panel (c. 35,000 BCE) to 1931, sit on a map of 13 marks. Each one is threaded to its echoes in other eras. It runs in a browser, and as a free screensaver for Mac.

![The map: 290 works gathered into 13 marks, with a time ruler along the bottom](Docs/screenshots/overview.jpg)

## Screensaver for Mac

### [⬇ Download for Mac (HumanBlueprint.saver.zip)](https://github.com/matthewworner/Human-Blueprint/releases/latest/download/HumanBlueprint.saver.zip)

macOS 13 Ventura or later · 21 MB · signed and notarised by Apple · works offline

1. **Unzip it.** Double-click the downloaded zip (Safari unzips it for you). You get
   `HumanBlueprint.saver`.
2. **Double-click `HumanBlueprint.saver`** and click **Install**.
3. **Pick it.** System Settings opens on Screen Saver. Scroll down to **Other**, click
   **The Human Blueprint**, then **Preview** to watch it straight away.

It drifts on its own: it wanders the map, lingers on a few works, then leaps through time from
one work to an echo of it, with the caption, the echo strip and the year rolling past. Every few
leaps it pulls back to the whole map, and now and then unfolds it into a timeline. **Options**
turns on the ambient sound or skips the opening title. Everything it shows is inside it; it
never goes online.

![The screensaver in focus on a Mississippian bottle, threads to its echoes and the time ruler below](Docs/screenshots/screensaver.jpg)

<details>
<summary><b>Updating, removing, or it doesn't show up</b></summary>

- **Update:** download the new version and double-click it again; choose **Replace**. If the old
  version keeps playing, open Terminal and run `killall legacyScreenSaver` (or log out and back in).
- **Remove:** System Settings → Screen Saver, Control-click The Human Blueprint thumbnail →
  **Delete "The Human Blueprint"**.
- **Not in the list?** Check it's in your Library: Finder → Go → Go to Folder… →
  `~/Library/Screen Savers`. If `HumanBlueprint.saver` is there, log out and back in.

</details>

## What you're looking at

| | |
|:---:|:---:|
| ![A work in focus, threads running to its echoes](Docs/screenshots/echoes.jpg) | ![The map unfolded into 13 lanes on a time axis](Docs/screenshots/timeline.jpg) |
| Step close to a work and its echoes in other eras light up | Press T and the map unfolds into a timeline, 35,000 BCE to 1931 |

- **13 marks people keep making:** hands, spirals, eyes, faces, figures, mother and child,
  horses, birds, serpents, fish, trees, waves and writing. Up to 24 works each.
- **Echoes are real matches:** every thread joins two works of the same mark from different eras,
  ranked by how alike they look (scored by CLIP, an image-matching model, on this computer).
- **Deep time:** cave art from Chauvet, Pech Merle, Lascaux and the Cueva de las Manos, the Venus
  of Willendorf and a Newgrange spiral stone, then Egypt, Mesopotamia, the Americas, Asia and
  Europe up to 1931. Dates for cave art are the site's published dating, so they are approximate.
- **Every work picked by eye:** works the model got wrong (a bull filed under horses, a panel with
  no writing on it) were reviewed on contact sheets and removed. Each removal and its reason is in
  [`scripts/corpus-exclude.txt`](scripts/corpus-exclude.txt).

<img src="Docs/screenshots/phone.jpg" width="260" align="right" alt="The Human Blueprint on a phone">

## Run it in a browser

```bash
npm install
npm test        # browser regression (Puppeteer); must pass
npm run dev     # then open the printed URL
```

Add `?skipintro` to skip the opening, `?ambient=1` to start in drift mode, or `?saver` to see it
exactly as the screensaver runs.

| Input | What happens |
|---|---|
| Hover a work | Its echoes light up across time, with dates; everything else dims |
| Click a work | Step close; full-resolution image, caption, echo strip, museum link |
| Click it again / Space / an echo | Leap through time to an echo, with the year counter rolling |
| T | Unfold time: the map unwinds into lanes on a time axis (T again folds) |
| D | Drift: the field plays itself (also starts after 45 s idle) |
| M | Sound on/off |
| Esc | Step back to the map |
| Scroll / drag | Zoom / move |
| Touch | First tap previews echoes, second tap travels; rotating re-lays out the map |

> **History note:** this project once failed to load for 48 hours unnoticed, and two later visual
> passes fell short. Always run `npm test` *and* look at it in a browser. See
> [`DEVELOPMENT_FAILURES.md`](DEVELOPMENT_FAILURES.md).

## How it's built

```
index.html                 page, HUD and styles
src/field.js               Three.js field: map ↔ timeline layouts, hover, threads, camera flights
src/main.js                boot, intro, caption, echo strip, time ruler, drift and screensaver modes
src/sound.js               Web Audio drone, hover tones, leap sweep
public/corpus.json         290 works: metadata, licence, credit, motif, echoes, motif map
public/art/                self-hosted WebP (1024 px full, 320 px thumbs)
public/fonts/              Instrument Serif (SIL OFL), self-hosted so the screensaver needs no network
scripts/build-corpus.mjs   builds the corpus from open-access APIs + local CLIP (cached in .cache/)
scripts/corpus-exclude.txt works removed after visual review, with reasons
scripts/smoke-test.js      npm test
screensaver/               the macOS .saver: a ScreenSaverView showing the web build in a WKWebView
scripts/build-saver.sh     build (and --install) the screensaver for this Mac
scripts/release-saver.sh   Developer ID signed, notarised HumanBlueprint.saver.zip for a release
```

**The corpus** (`npm run corpus`) searches the open-access collections of the Art Institute of
Chicago, the Cleveland Museum of Art and the Metropolitan Museum of Art for each mark, keeping
only public-domain (CC0) records with real begin and end years. Cave art comes from public-domain
and CC0 photos on Wikimedia Commons, a few per site at most. Every image is scored locally
with CLIP, and up to 24 per mark are picked, spread across eras. Every stage is cached, so
re-running after editing `corpus-exclude.txt` only redoes selection.

<details>
<summary><b>Build the screensaver yourself from source</b></summary>

You need Xcode 16 or later, [XcodeGen](https://github.com/yonaskolb/XcodeGen) (`brew install xcodegen`)
and an Apple ID (a free one is enough). macOS 26.5 and later refuse to load screensavers that are
not signed with a real certificate, so the build is signed with your own:

1. Xcode → Settings → **Accounts** → add your Apple ID. Xcode creates an *Apple Development*
   certificate for you.
2. Build, sign, install, and restart the screensaver host:

```bash
git clone https://github.com/matthewworner/Human-Blueprint.git
cd Human-Blueprint
npm install
scripts/build-saver.sh --install
```

If `codesign` says the identity is ambiguous, you have more than one Apple Development
certificate: run `security find-identity -v -p codesigning` and pass the full name, for example
`SIGN_ID="Apple Development: Your Name (ABCDE12345)" scripts/build-saver.sh --install`.

</details>

<details>
<summary><b>Releasing (maintainer)</b></summary>

1. Bump `MARKETING_VERSION` (and `CURRENT_PROJECT_VERSION`) in `screensaver/project.yml` and add a
   [`CHANGELOG.md`](CHANGELOG.md) entry.
2. `scripts/release-saver.sh` builds `build/release/HumanBlueprint.saver.zip`: universal, Developer ID
   signed through Xcode's cloud-managed certificate, notarised with `asc`, stapled.
3. `gh release create vX.Y.Z build/release/HumanBlueprint.saver.zip --title "The Human Blueprint X.Y.Z"`
   with notes in the style of [`LAUNCH.md`](LAUNCH.md). The download link above always points at the
   latest release, so the README needs no edit.

</details>

## Status

See [`STATUS.md`](STATUS.md) for evidence, known limits and the next decision. The native
`visionOS/` and `HumanBlueprint/` folders are separate proof-of-concept stubs.

## Credits and licence

Artworks are public domain (CC0) via the open-access programmes of the
[Art Institute of Chicago](https://www.artic.edu/open-access), the
[Cleveland Museum of Art](https://www.clevelandart.org/open-access) and the
[Metropolitan Museum of Art](https://metmuseum.github.io/),
and from public-domain and CC0 photos on [Wikimedia Commons](https://commons.wikimedia.org/).
Every caption names its source, and Commons photos name the photographer. Instrument Serif is by
The Instrument Serif Project Authors, under the SIL Open Font License ([`public/fonts/OFL.txt`](public/fonts/OFL.txt)).

Code: [MIT](LICENSE). Security reports: see [`SECURITY.md`](SECURITY.md).
