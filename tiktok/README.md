# THE HUMAN BLUEPRINT · TikTok series (9:16)

One episode per mark, 14 in all. Each one is about 17 s, 1080×1920 at 60 fps with its own sound.
Every episode is built from the real corpus (`public/corpus.json`, `public/art/`), so it always matches
the screensaver.

| Time | What's on screen |
|---|---|
| 0–2.6 s | **Hook** over the oldest example ("40,000 years old. We never stopped.") |
| 2.6–12.6 s | **Five leaps forward in time.** The year rolls, "N years later" appears, the old card drops into the mark's own time ruler and the next one springs out of it, and a gold thread joins the stops. Each image shows its caption, place and **credit and licence** (CC-BY and CC-BY-SA require this). |
| 12.6–14.6 s | **Recap:** the six stops in a grid, "Same mark. Different worlds." |
| 14.6–17.25 s | **End card:** The Human Blueprint · Free Mac screensaver · link in bio · next episode |

The six stops are the mark's oldest and newest works plus the four nearest even steps between them on
the log-time axis, the same spacing as the screensaver's drift chapters. Figures and Mother & child use
hand-picked stops instead (`PICKS` in `episode.html`), because the automatic pick lands on nude works,
which TikTok and Instagram restrict.

## Make them

```bash
node tiktok/render.mjs all                 # every episode -> tiktok/out/blueprint-epNN-<mark>.mp4 (+ -cover.jpg, -foley.wav)
node tiktok/render.mjs hand spiral         # just these
node tiktok/render.mjs --stills all        # a contact sheet of 8 key frames per episode, for checking by eye
```

Each episode takes about 16 s and needs ffmpeg. `tiktok/out/` is gitignored because the videos are about
25 MB each. To preview one live, run `npm run dev` and open `/tiktok/episode.html?motif=horse`. Add `&t=6`
to freeze a frame, or `&ids=a,b,c,d,e,f` to choose the stops yourself (the hook's "N years" follows the
first stop).

**Safe zone:** everything readable sits inside x 60–940 and y 224–1540, clear of TikTok's and Instagram's
buttons, top bar and caption. The hook is on screen from the first frame and the link only appears on the end card.

## TikTok and Instagram Reels

The same MP4 goes to both: 1080×1920, 60 fps, H.264 video-range BT.709, AAC at -14 LUFS.

- **Cover:** `blueprint-epNN-<mark>-cover.jpg` is the full hook over the oldest work at 1.5 s. Upload it
  as the cover on both apps. Everything on it that matters reads inside Instagram's 3:4 profile-grid crop.
- **Upload the file from `tiktok/out/`**, never a copy saved from TikTok: Instagram shows watermarked
  videos to fewer people.
- **Captions:** see [POSTS.md](POSTS.md). Each ends with the link and five hashtags, within Instagram's limit, so paste the
  same caption on both. Turn on "Share to Facebook" in Instagram if you want it there too.

## Posts

Captions, covers, bio, pinned comment and posting order for every episode are in [POSTS.md](POSTS.md).
