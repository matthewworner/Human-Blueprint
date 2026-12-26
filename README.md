# The Human Blueprint

**Hands, spirals, eyes, serpents, suns, writing: people have made the same marks for 75,000 years.** 327 open-access marks, artifacts and images — from Blombos Cave engraved ochre (c. 73,000 BCE) and Sulawesi hand stencils (c. 38,000 BCE) to living folk traditions, scientific diagrams, street murals and neon signs — sit on a map of 14 universal marks. Each one is threaded to its echoes in other eras. It runs in a browser, and as a free screensaver for Mac.

![The map: 327 marks gathered into 14 islands, with a time ruler along the bottom](Docs/screenshots/overview.jpg)

## Screensaver for Mac

### [⬇ Download for Mac (HumanBlueprint.saver.zip)](https://github.com/matthewworner/Human-Blueprint/releases/latest/download/HumanBlueprint.saver.zip)

macOS 13 Ventura or later · 77 MB · signed and notarised by Apple · works offline

1. **Unzip it.** Double-click the downloaded zip (Safari unzips it for you). You get
   `HumanBlueprint.saver`.
2. **Double-click `HumanBlueprint.saver`** and click **Install**.
3. **Pick it.** System Settings opens on Screen Saver. Scroll down to **Other**, click
   **The Human Blueprint**, then **Preview** to watch it straight away.

It drifts on its own, one mark at a time. It names the mark, flies in to an early work, then each
later work dissolves up through the last in the same place, large on the screen, while the year rolls
forward beside it. After six it pulls back to the map and moves on to the next mark; every mark gets a
turn before any repeats, and every third one ends on the unfolded timeline. It remembers what it has
shown, so all 327 works come round, in a little over an hour of watching. **Options** turns on
the ambient sound or skips the opening title. Everything it shows is inside it; it never goes online.

![The screensaver in a Horses chapter: a Tang dynasty horse fills the screen beside its year, its caption and the earlier horses it came from](Docs/screenshots/screensaver.jpg)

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
| ![A mark in focus, threads running to its echoes](Docs/screenshots/echoes.jpg) | ![The map unfolded into 14 lanes on a time axis](Docs/screenshots/timeline.jpg) |
| Step close to a mark and its echoes in other eras light up | Press T and the map unfolds into a timeline, 73,000 BCE to today |

- **14 marks people keep making:** hands, spirals, eyes, faces, figures, mother and child,
  horses, birds, serpents, fish, trees, waves, writing, and suns & circles. Up to 24 marks each.
- **Echoes are real matches:** every thread joins two marks of the same kind from different eras,
  ranked by how alike they look (scored by CLIP, an image-matching model, on this computer).
- **All of humanity, deep time to today:** not just fine art — engraved ochre from Blombos Cave
  (South Africa), hand stencils from Sulawesi (Indonesia), Bhimbetka (India), Tassili n'Ajjer
  (Algeria), San rock art (South Africa), Nazca geoglyphs (Peru), Māori carvings (Aotearoa New
  Zealand), Marshall Islands wave stick charts, Assyrian reliefs, Shang oracle bones, Inca quipu,
  Ghanaian Adinkra cloth, Tamil Nadu Kolam, Darwin's 1837 tree sketch, Voyager & Pioneer plaques,
  ISO safety pictograms, Braille street signs, neon calligraphy and contemporary murals.
- **Every pick checked by eye:** items the model got wrong (a bull filed under horses, a panel with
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
| Hover a mark | Its echoes light up across time; everything else dims |
| Click a mark or any island/lane label | Step close to the mark (or open that motif from its oldest mark) |
| ← / → (or top-right buttons) | Step chronologically backward or forward through the current mark |
| Click focused mark / Space / an echo | Leap through time to an echo, with the year counter rolling (hover an echo to preview its title) |
| Scrub / click the bottom time ruler | Light up marks from any era across 75,000 years, or click to jump there |
| T | Unfold time: the map unwinds into 14 lanes on a time axis (T again folds) |
| D | Drift: the field plays itself in chapters (also starts after 45 s idle) |
| M | Sound on/off |
| Esc (or ← Map) | Step back to the map |
| Scroll / drag | Zoom / move |
| Touch | First tap previews echoes, second tap steps closer; rotating re-lays out the map |

> **History note:** this project once failed to load for 48 hours unnoticed, and two later visual
> passes fell short. Always run `npm test` *and* look at it in a browser. See
> [`DEVELOPMENT_FAILURES.md`](DEVELOPMENT_FAILURES.md).

## How it's built

```
index.html                 page, HUD and styles
src/field.js               Three.js field: map ↔ timeline layouts, hover, threads, camera flights
src/main.js                boot, intro, caption, echo strip, time ruler, drift and screensaver modes
src/chapters.js            which works a drift chapter shows, so the whole collection comes round
src/sound.js               Web Audio drone, hover tones, leap sweep
public/corpus.json         327 marks: metadata, licence, credit, motif, echoes, motif map
public/art/                self-hosted WebP (up to 1600 px full, 320 px thumbs)
public/fonts/              Instrument Serif (SIL OFL), self-hosted so the screensaver needs no network
scripts/build-corpus.mjs   builds the corpus from open-access APIs + local CLIP (cached in .cache/)
scripts/corpus-exclude.txt works removed after visual review, with reasons
scripts/smoke-test.js      npm test
screensaver/               the macOS .saver: a ScreenSaverView showing the web build in a WKWebView
scripts/build-saver.sh     build (and --install) the screensaver for this Mac
scripts/release-saver.sh   Developer ID signed, notarised HumanBlueprint.saver.zip for a release
```

**The corpus** (`npm run corpus`) draws from open-access archives worldwide — the
[Wellcome Collection](https://wellcomecollection.org/) (UK), the Art Institute of Chicago, the
Cleveland Museum of Art, the Metropolitan Museum of Art, and verified open-licensed items on
[Wikimedia Commons](https://commons.wikimedia.org/) (Public Domain, CC0, CC-BY, and CC-BY-SA)
covering global rock art, living folk traditions, scientific diagrams, public signage, space
plaques and contemporary street marks. Every image is scored locally with CLIP, and up to 24 per
mark are picked across 12 eras from before 10,000 BCE to the 2020s. Every stage is cached, so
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

Marks, artifacts and images are open-licensed (Public Domain, CC0, CC-BY, or CC-BY-SA — never
non-commercial or restricted) via [Wikimedia Commons](https://commons.wikimedia.org/), the
[Wellcome Collection](https://wellcomecollection.org/pages/Wuw2MSIAACtd3Stq), the
[Art Institute of Chicago](https://www.artic.edu/open-access), the
[Cleveland Museum of Art](https://www.clevelandart.org/open-access) and the
[Metropolitan Museum of Art](https://metmuseum.github.io/).
Every caption names its source, creator/photographer and licence. Instrument Serif is by
The Instrument Serif Project Authors, under the SIL Open Font License ([`public/fonts/OFL.txt`](public/fonts/OFL.txt)).

Code: [MIT](LICENSE). Security reports: see [`SECURITY.md`](SECURITY.md).
