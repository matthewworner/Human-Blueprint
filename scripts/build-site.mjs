// Assemble the worner.me/blueprint/ landing page in build/site/ (upload its contents to public_html/blueprint/).
//   site/index.html          the page
//   explore/                 the web build (npm run build), so the atlas runs at worner.me/blueprint/explore/
//   media/screens/           the README screenshots, crossfaded in the hero
//   media/episodes/          web copies of the TikTok episodes (720x1280, 30 fps) and their posters
//   media/episodes.json      what each episode shows, from tiktok/out/*.json
// Needs the episodes rendered first: node tiktok/render.mjs all
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(ROOT, 'build/site'), EPS = join(ROOT, 'tiktok/out');
const run = (cmd, args) => execFileSync(cmd, args, { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
const jsons = existsSync(EPS) ? readdirSync(EPS).filter((f) => /^blueprint-ep\d+-[a-z]+\.json$/.test(f)).sort() : [];
if (jsons.length < 14 || jsons.some((f) => !existsSync(join(EPS, f.replace('.json', '.mp4'))))) throw new Error('Render the episodes first: node tiktok/render.mjs all');

run('npm', ['run', 'build']);
rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'media/screens'), { recursive: true }); mkdirSync(join(OUT, 'media/episodes'), { recursive: true });
cpSync(join(ROOT, 'site/index.html'), join(OUT, 'index.html'));
cpSync(join(ROOT, 'dist'), join(OUT, 'explore'), { recursive: true });
for (const s of ['overview', 'echoes', 'timeline', 'screensaver']) cpSync(join(ROOT, `Docs/screenshots/${s}.jpg`), join(OUT, `media/screens/${s}.jpg`));
cpSync(join(ROOT, 'Docs/screenshots/social-card.png'), join(OUT, 'media/og.png'));

const episodes = [];
for (const f of jsons) {
  const ep = JSON.parse(readFileSync(join(EPS, f))), file = f.replace(/^blueprint-|\.json$/g, ''), src = join(EPS, f.replace('.json', '.mp4'));
  run('ffmpeg', ['-loglevel', 'error', '-y', '-i', src, '-vf', 'scale=720:1280,fps=30', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', join(OUT, `media/episodes/${file}.mp4`)]);
  run('ffmpeg', ['-loglevel', 'error', '-y', '-ss', '1.0', '-i', src, '-frames:v', '1', '-vf', 'scale=720:1280', '-q:v', '4', join(OUT, `media/episodes/${file}.jpg`)]);
  episodes.push({ ...ep, file });
  process.stdout.write(`${file} `);
}
writeFileSync(join(OUT, 'media/episodes.json'), JSON.stringify(episodes));
console.log(`\n${OUT}: ${execFileSync('du', ['-sh', OUT]).toString().split('\t')[0]}`);
