import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import puppeteer from 'puppeteer';
import { createServer } from 'vite';
import { chapterStops } from '../src/chapters.js';

// Browser regression for The Human Blueprint: boot with a hanging artwork,
// hover → echoes, click → focus, space → leap through time, unfold time,
// corpus timeout, and drift (ambient) mode entering and exiting.

// The data first: each of these has been wrong before and reached the screen.
const { works } = JSON.parse(readFileSync('public/corpus.json', 'utf8'));
const byId = new Map(works.map((w) => [w.id, w]));
for (const w of works) {
    assert(w.date.trim(), `${w.id} has no date`);
    assert(!/^Africa/.test(w.culture), `${w.id} says only "${w.culture}"`);
    for (const e of w.echoes) assert.equal(byId.get(e)?.motif, w.motif, `${w.id} echoes ${e}, a different mark`);
    for (const f of [`${w.id}.webp`, `thumb/${w.id}.webp`]) assert(existsSync(`public/art/${f}`), `missing image ${f}`);
}

// Drift deals out the whole collection: every work within four chapters of its mark, never back in time, no repeats.
for (const motif of new Set(works.map((w) => w.motif))) {
    const mine = works.filter((w) => w.motif === motif).sort((a, b) => a.year - b.year).map((data) => ({ data }));
    for (const w of mine) w.echoes = w.data.echoes.map((id) => mine.find((o) => o.data.id === id));
    const shown = new Set(), ever = new Set();
    for (let chapter = 0; chapter < 4; chapter++) {
        const stops = chapterStops(mine, shown);
        stops.forEach((w, i) => {
            assert(i === 0 || w.data.year >= stops[i - 1].data.year, `${motif}: drift went back in time`);
            shown.add(w.data.id);
            ever.add(w);
        });
        assert.equal(new Set(stops).size, stops.length, `${motif}: a work repeats inside a chapter`);
    }
    assert.equal(ever.size, mine.length, `${motif}: drift never shows ${mine.filter((w) => !ever.has(w)).map((w) => w.data.id)}`);
}

const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, open: false } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(page, fn, ms = 8000, label = 'condition') {
    for (let t = 0; t < ms; t += 100) {
        const v = await page.evaluate(fn);
        if (v) return v;
        await sleep(100);
    }
    throw new Error(`Timed out waiting for ${label}`);
}

let browser;
try {
    await server.listen();
    const { port } = server.httpServer.address();
    const base = `http://127.0.0.1:${port}/`;
    // Without these, headless Chrome on macOS takes its frame clock from the display and stalls while it sleeps.
    browser = await puppeteer.launch({ headless: true, args: ['--disable-gpu-vsync', '--disable-frame-rate-limit'] });

    // --- Main path, with the first artwork request held forever ---
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    const errors = [];
    let held = null;
    let artRequests = 0;
    page.on('pageerror', (e) => errors.push(e));
    await page.setRequestInterception(true);
    page.on('request', (req) => {
        if (!/\/art\/.+\.webp$/.test(req.url())) return req.continue();
        artRequests++;
        if (!held) held = req.url(); else req.continue();
    });
    const ready = new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('Not ready within 15 s')), 15000);
        page.on('console', (m) => { if (m.text() === 'Blueprint ready.') { clearTimeout(t); resolve(); } });
    });
    await page.goto(`${base}?skipintro`, { waitUntil: 'domcontentloaded' });
    await ready;
    assert(held, 'Did not exercise a hanging artwork request');
    const boot = await page.evaluate(() => window.__bp.state());
    assert(boot.works >= 100, `Expected a real corpus, got ${boot.works} works`);
    assert.equal(boot.loaded, boot.works - 1, 'Every texture except the held one should load');
    assert.equal(await page.$eval('#loading', (el) => el.classList.contains('hidden')), true);

    await sleep(3500); // let the field assemble
    // Works still flying into place can slide out from under the pointer, so re-aim a few times.
    let target, hovered = null;
    for (let i = 0; i < 5 && !hovered; i++) {
        target = await page.evaluate(() => window.__bp.pointAt());
        assert(target, 'No artwork on screen to point at');
        await page.mouse.move(target.x, target.y, { steps: 4 });
        hovered = await until(page, () => window.__bp.state().hovered, 1500, 'hover').catch(() => null);
    }
    assert(hovered, 'Pointing at a work never hovered it');
    const caption = await page.$eval('#caption h2', (el) => el.textContent);
    assert(caption, 'Caption empty on hover');

    await page.mouse.click(target.x, target.y);
    await until(page, () => window.__bp.state().focused && !window.__bp.state().travelling, 6000, 'focus');
    const focused = (await page.evaluate(() => window.__bp.state())).focused;
    assert.equal(focused, hovered, 'Click should focus the hovered work');
    assert((await page.$$('#echo-list .echo')).length > 0, 'Echo strip empty');

    await page.keyboard.press('Space');
    await until(page, () => document.querySelector('#travel.show') && document.querySelector('#travel-year').textContent, 3000, 'year counter');
    await until(page, () => !window.__bp.state().travelling, 8000, 'leap to land');
    const leapt = (await page.evaluate(() => window.__bp.state())).focused;
    assert.notEqual(leapt, focused, 'Leap did not move to an echo');
    const echoes = await page.evaluate((id) => fetch('/corpus.json').then((r) => r.json()).then((c) => c.works.find((w) => w.id === id).echoes), focused);
    assert(echoes.includes(leapt), 'Leap target is not one of the echoes');

    await page.keyboard.press('Escape');
    await until(page, () => !window.__bp.state().focused && !window.__bp.state().travelling, 4000, 'overview');
    await page.keyboard.press('t');
    await until(page, () => window.__bp.state().mode === 'time', 1000, 'time mode');
    await sleep(3000);
    await page.keyboard.press('t');
    await until(page, () => window.__bp.state().mode === 'similar', 1000, 'similarity mode');
    assert(artRequests > 100, 'Texture loading did not continue past the held request');
    assert.deepEqual(errors, []);
    await page.close();

    // --- Corpus request that never settles: must show the error, never a false ready ---
    const failed = await browser.newPage();
    let falseReady = false;
    failed.on('console', (m) => { if (m.text() === 'Blueprint ready.') falseReady = true; });
    await failed.setRequestInterception(true);
    failed.on('request', (req) => { if (!req.url().endsWith('/corpus.json')) req.continue(); });
    await failed.goto(base, { waitUntil: 'domcontentloaded' });
    await failed.waitForFunction(() => document.querySelector('#loading')?.textContent.includes('Unable to Load'), { timeout: 10000 });
    assert.equal(falseReady, false, 'Corpus timeout emitted the ready state');
    assert.equal(await failed.$eval('#loading', (el) => el.classList.contains('hidden')), false);
    await failed.close();

    // --- Drift: ?ambient=1 starts it, deliberate input ends it ---
    const amb = await browser.newPage();
    const ambErrors = [];
    amb.on('pageerror', (e) => ambErrors.push(e));
    await amb.goto(`${base}?ambient=1`, { waitUntil: 'domcontentloaded' });
    await until(amb, () => window.__bp?.state().ambient, 15000, 'ambient start');
    // A chapter opens by lighting the mark's oldest work for a few seconds, then flies there.
    await until(amb, () => window.__bp.state().focused, 15000, 'drift first flight');
    await amb.mouse.move(10, 10);
    await amb.mouse.move(60, 60);
    await until(amb, () => window.__bp.state().ambient === false, 2000, 'ambient exit');
    assert.deepEqual(ambErrors, []);
    await amb.close();

    // --- Screensaver mode: drifts at once, ignores input (macOS ends it), offers nothing to click ---
    const sav = await browser.newPage();
    const savErrors = [];
    sav.on('pageerror', (e) => savErrors.push(e));
    await sav.goto(`${base}?saver&skipintro`, { waitUntil: 'domcontentloaded' });
    await until(sav, () => window.__bp?.state().ambient, 15000, 'saver drift start');
    assert.equal(await sav.$eval('#controls', (el) => getComputedStyle(el).display), 'none', 'Saver shows buttons');
    await sav.mouse.move(10, 10);
    await sav.mouse.move(300, 300);
    await sleep(800);
    assert((await sav.evaluate(() => window.__bp.state())).ambient, 'Saver drift stopped on input');
    await until(sav, () => window.__bp.state().focused && !window.__bp.state().travelling, 15000, 'saver landing');
    assert.equal(await sav.$('#caption .credit a'), null, 'Saver caption offers a link nobody can click');
    // Drift chapters only move forward in time.
    const first = (await sav.evaluate(() => window.__bp.state())).focused;
    await sav.evaluate((id) => { window.__first = id; }, first);
    await until(sav, () => window.__bp.state().focused !== window.__first && !window.__bp.state().travelling, 20000, 'saver second stop');
    const second = (await sav.evaluate(() => window.__bp.state())).focused;
    const years = await sav.evaluate((ids) => fetch('/corpus.json').then((r) => r.json()).then((c) => ids.map((id) => c.works.find((w) => w.id === id).year)), [first, second]);
    assert(years[1] >= years[0], `Drift went back in time: ${years.join(' → ')}`);
    assert.equal((await sav.$$('#echo-list .echo')).length, 2, 'The strip should hold the chapter so far');
    assert.deepEqual(savErrors, []);

    console.log('Smoke test passed: boot with hanging texture, hover, focus, leap, time mode, corpus timeout, drift, screensaver mode moving forward in time.');
} finally {
    await browser?.close();
    await server.close();
}
