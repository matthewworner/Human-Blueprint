// Render THE HUMAN BLUEPRINT TikTok episodes from tiktok/episode.html.
//   node tiktok/render.mjs hand spiral …   one 1080x1920 60fps MP4 (+ foley WAV) per mark, in tiktok/out/
//   node tiktok/render.mjs all             every mark
//   node tiktok/render.mjs --stills hand …  a contact sheet of key frames per mark, for checking by eye
// Needs ffmpeg on PATH. Serves the project with Vite so the page can read the corpus and images.
import puppeteer from 'puppeteer';
import { createServer } from 'vite';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(ROOT, 'tiktok/out');
const FPS = 60, SR = 48000;
let args = process.argv.slice(2);
const stills = args.includes('--stills'); args = args.filter((a) => a !== '--stills');
const corpus = JSON.parse(readFileSync(join(ROOT, 'public/corpus.json')));
const motifs = args.includes('all') || !args.length ? corpus.motifs.map((m) => m.id) : args;
mkdirSync(OUT, { recursive: true });

// ---------- foley: a low drone, a whoosh per leap, a climbing chime per landing, a bell at the end ----------
function foley(dur, events) {
  const N = Math.round(dur * SR), L = new Float32Array(N), R = new Float32Array(N);
  let seed = 7; const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 * 2 - 1; };
  const add = (i, v, pan = 0) => { if (i >= 0 && i < N) { L[i] += v * (1 - Math.max(0, pan)); R[i] += v * (1 + Math.min(0, pan)); } };
  const tone = (s0, f, len, amp, decay, pan = 0) => { for (let k = 0; k < SR * len; k++) { const t = k / SR, e = Math.min(1, t / 0.004) * Math.exp(-t * decay);
    add(s0 + k, (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 2.76 * t) * Math.exp(-t * 4)) * e * amp, pan); } };
  for (const ev of events) {
    const s0 = Math.round(ev.t * SR);
    if (ev.type === 'drone') {
      for (let k = 0; k < SR * ev.dur; k++) { const t = k / SR, e = Math.min(1, t / 1.5, (ev.dur - t) / 1.2) * (0.8 + 0.2 * Math.sin(t * 0.9));
        add(s0 + k, (Math.sin(2 * Math.PI * 55 * t) * 0.5 + Math.sin(2 * Math.PI * 82.6 * t) * 0.3 + Math.sin(2 * Math.PI * 110.3 * t + Math.sin(t * 0.7)) * 0.2) * e * 0.16, Math.sin(t * 0.4) * 0.2); }
    }
    if (ev.type === 'whoosh' || ev.type === 'swell') {
      const n = Math.round(SR * ev.dur); let lp = 0, bp = 0;
      for (let k = 0; k < n; k++) { const u = k / n, fc = ev.type === 'whoosh' ? 300 + 2600 * Math.sin(u * Math.PI) : 200 + 900 * u, f = 2 * Math.sin(Math.PI * fc / SR);
        lp += f * bp; const hp = rand() - lp - 0.6 * bp; bp += f * hp;
        add(s0 + k, bp * Math.pow(Math.sin(u * Math.PI), 1.5) * (ev.type === 'whoosh' ? 0.32 : 0.18), (u - 0.5) * 0.5); }
    }
    if (ev.type === 'chime') { const f = 392 * Math.pow(2, ev.note / 12); tone(s0, f, 2.2, 0.28, 2.6, -0.2); tone(s0 + 900, f * 2, 1.6, 0.08, 3.5, 0.3); }
    if (ev.type === 'bell') { for (const [f, a] of [[196, 0.25], [293.7, 0.18], [392, 0.16], [587.3, 0.07]]) tone(s0, f, 3, a, 1.3); }
  }
  let peak = 1e-6; for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const g = 0.8 / peak, wav = Buffer.alloc(44 + N * 4);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + N * 4, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) { wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * g)) * 32767), 44 + i * 4); wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * g)) * 32767), 46 + i * 4); }
  return wav;
}

const server = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port: 0, open: false } });
let browser;
try {
  await server.listen();
  const { port } = server.httpServer.address();
  browser = await puppeteer.launch({ headless: true, args: ['--disable-gpu-vsync', '--disable-frame-rate-limit'] });
  for (const [n, id] of motifs.entries()) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1080, height: 1920 });
    page.on('pageerror', (e) => console.error(id, 'page error:', e.message));
    page.on('console', (m) => m.type() === 'error' && console.error(id, 'console:', m.text()));
    page.on('requestfailed', (r) => console.error(id, 'failed:', r.url()));
    await page.goto(`http://127.0.0.1:${port}/tiktok/episode.html?capture&motif=${id}`);
    await page.waitForFunction(() => window.READY === true, { timeout: 30000, polling: 200 });
    const { DUR, EVENTS, STOPS } = await page.evaluate(() => ({ DUR: window.DUR, EVENTS: window.EVENTS, STOPS: window.STOPS }));
    const frame = async (t, type = 'png') => Buffer.from((await page.evaluate((t, type) => { renderFrame(t); return document.getElementById('c').toDataURL(`image/${type}`, 0.92); }, t, type)).split(',')[1], 'base64');
    const base = join(OUT, `blueprint-ep${String(corpus.motifs.findIndex((m) => m.id === id) + 1).padStart(2, '0')}-${id}`);
    writeFileSync(`${base}.json`, JSON.stringify(await page.evaluate(() => window.EPISODE), null, 1)); // what the site lists for this episode

    if (stills) { // eight key frames side by side, scaled down
      const times = [0.6, 2.0, 3.5, 5.5, 9.4, DUR - 4.0, DUR - 3.0, DUR - 0.2];
      const files = []; for (const [k, t] of times.entries()) { const f = `${base}-still${k}.jpg`; writeFileSync(f, await frame(t, 'jpeg')); files.push(f); }
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...files.flatMap((f) => ['-i', f]), '-filter_complex',
        files.map((_, k) => `[${k}:v]scale=360:-1[s${k}]`).join(';') + ';' + files.map((_, k) => `[s${k}]`).join('') + `hstack=inputs=${files.length}`, `${base}-sheet.jpg`]);
      execFileSync('rm', files);
      console.log(`${id}: ${base}-sheet.jpg  (${DUR}s, stops ${STOPS.join(' ')})`);
    } else {
      const wavPath = `${base}-foley.wav`; writeFileSync(wavPath, foley(DUR, EVENTS));
      const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-i', wavPath,
        // Canvas JPEGs are full-range BT.601: convert to video-range BT.709 and tag it, or phones show it washed out.
        '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-profile:v', 'high',
        '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', // -14 LUFS, what TikTok and Reels play at
        '-shortest', '-movflags', '+faststart', `${base}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
      const frames = Math.round(DUR * FPS);
      for (let f = 0; f < frames; f++) { const b = await frame(f / FPS, 'jpeg'); if (!ff.stdin.write(b)) await new Promise((r) => ff.stdin.once('drain', r)); }
      ff.stdin.end(); await new Promise((r) => ff.on('close', r));
      writeFileSync(`${base}-cover.jpg`, await frame(1.5, 'jpeg')); // the full hook, for the TikTok and Instagram cover
      console.log(`${n + 1}/${motifs.length} ${id}: ${base}.mp4 (${DUR}s, stops ${STOPS.join(' ')})`);
    }
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
