# worner.me/blueprint · The Human Blueprint landing page

A static page with no framework. Build it, then upload the **contents** of `build/site/` to the
`blueprint/` folder in Hostinger's `public_html`. The page is then served at https://worner.me/blueprint/
and the live atlas at https://worner.me/blueprint/explore/. All paths are relative, except the social-card
tags (og:image, og:url, canonical), which point at https://worner.me/blueprint/.

```bash
node tiktok/render.mjs all     # the 14 episodes (about 4 minutes), only if they changed
node scripts/build-site.mjs    # npm run build, then assembles build/site/ (about 80 MB)
```

What `build/site/` holds:

- `index.html`: this folder's page. It has the hero (four views crossfading), the numbers, the 14 marks
  (oldest example, newest on hover), the 14 episodes, the screensaver install steps, how it was made,
  and sources and licences.
- `explore/`: the full web build (`npm run build`), so anyone can use the atlas in a browser.
- `media/screens/`: the README screenshots from `Docs/screenshots/`.
- `media/episodes/`: web copies of the TikTok episodes (720×1280, 30 fps, about 2 to 4 MB each) and their posters.
- `media/episodes.json`: each episode's mark, hook and six stops, from `tiktok/out/*.json`.
- `media/og.png`: the social card (`Docs/screenshots/social-card.png`).

Every number on the page (327, 14, 75,000, 5 archives, 3,682 candidates, 182 removed, 1,903 echoes, a
median of 1,300 years) comes from `public/corpus.json`, STATUS.md or `scripts/corpus-exclude.txt`.
Re-check them if the corpus is rebuilt. The worner.me portfolio links here from
`/work/human-blueprint/` ("Product page", in `Career/Website/src/data/site.ts`).
