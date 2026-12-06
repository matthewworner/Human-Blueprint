import { Field, formatYear } from './field.js';
import { Sound } from './sound.js';

const $ = (s) => document.querySelector(s);
const CORPUS_TIMEOUT_MS = 5000;
const IDLE_MS = 45000;
const params = new URLSearchParams(location.search);
const saver = params.has('saver'); // the macOS screensaver: drift forever, nothing to click
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } }
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shortPlace = (s) => (s || '').split(/[;,(]/)[0].trim();

async function loadCorpus() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), CORPUS_TIMEOUT_MS);
    try {
        const res = await fetch('/corpus.json', { signal: ctrl.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
    } finally {
        clearTimeout(timer);
    }
}

function showLoadError() {
    $('#loading').innerHTML = '<div style="font-family:var(--serif);font-size:26px">Unable to Load</div><div id="loading-text">The collection did not arrive. Check your connection.</div><button onclick="location.reload()">Try again</button>';
}

class App {
    constructor(corpus) {
        this.corpus = corpus;
        this.motifLabel = Object.fromEntries(corpus.motifs.map((m) => [m.id, m.label]));
        this.sound = new Sound();
        this.ambient = false;
        this.visited = [];
        document.body.classList.toggle('saver', saver);
        document.body.classList.toggle('preview', params.has('preview')); // System Settings thumbnail
        this.field = new Field($('#stage'), corpus, {
            hover: (w) => this.onHover(w),
            focus: (w) => this.onFocus(w),
            select: (w) => this.onSelect(w),
            frame: () => this.placeLabels()
        });
        this.buildLabels();
        this.buildRuler();
        this.bindControls();
    }

    // ---------- intro ----------

    async intro() {
        const works = this.corpus.works;
        const years = works.map((w) => w.year);
        const span = Math.max(...years) - Math.min(...years);
        $('#intro-1').textContent = 'Long before writing, people made marks. They have been making the same ones ever since.';
        const step = span > 10000 ? 1000 : 100;
        $('#intro-2').textContent = `${works.length} marks · ${(Math.round(span / step) * step).toLocaleString('en-US')} years`;
        let skipped = false;
        const skip = () => { skipped = true; };
        addEventListener('pointerdown', skip, { once: true });
        addEventListener('keydown', skip, { once: true });
        const pause = async (ms) => { for (let t = 0; t < ms && !skipped; t += 50) await wait(50); };
        await pause(300); $('#intro-1').classList.add('show');
        await pause(1500); $('#intro-2').classList.add('show');
        await pause(1600);
        this.field.assemble();
        await pause(700);
        for (const p of document.querySelectorAll('#intro p')) p.classList.remove('show');
        await pause(1900);
        document.body.classList.remove('intro');
        if (saver) this.startAmbient(); else this.armIdle();
    }

    // ---------- reactions ----------

    onHover(w) {
        const shown = w || this.field.focused;
        this.caption(shown);
        this.updateRuler();
        if (w) {
            document.body.classList.add('used');
            this.sound.touch(this.field.timeT(w.data.year));
        }
    }

    onFocus(w) {
        document.body.classList.toggle('focused', !!w);
        this.caption(w);
        this.echoStrip(w);
        this.updateRuler();
        this.setHint();
    }

    onSelect(w) {
        if (this.field.travel) return;
        const f = this.field.focused;
        if (!w) { if (f) this.field.overview(); return; }
        if (w === f) this.leap();
        else if (f) this.journey(w);
        else this.field.travelTo(w, { seconds: reducedMotion ? 0.5 : undefined });
    }

    /** The focused work's echo furthest away in time, among the three closest in look. */
    nextLeap() {
        const f = this.field.focused;
        if (!f) return this.randomWork();
        const pool = f.echoes.slice(0, 3).filter((e) => !this.visited.slice(-6).includes(e));
        const choices = pool.length ? pool : f.echoes;
        return choices.reduce((best, e) => (Math.abs(e.data.year - f.data.year) > Math.abs(best.data.year - f.data.year) ? e : best), choices[0]);
    }

    leap() { return this.journey(this.nextLeap()); }

    /** Travel with the year counter rolling through time between the two works. */
    journey(to) {
        const from = this.field.focused;
        if (!to || this.field.travel) return Promise.resolve();
        this.visited.push(to);
        if (this.visited.length > 50) this.visited.shift();
        return new Promise((resolve) => {
            const travelEl = $('#travel');
            if (from) {
                const gap = Math.abs(to.data.year - from.data.year);
                $('#travel-gap').textContent = `${gap.toLocaleString('en-US')} years apart · ${shortPlace(from.data.culture) || 'unknown'} → ${shortPlace(to.data.culture) || 'unknown'}`;
                travelEl.classList.add('show');
            }
            const t0 = this.field.timeT(from ? from.data.year : to.data.year);
            const t1 = this.field.timeT(to.data.year);
            const seconds = reducedMotion ? 0.6 : undefined;
            this.field.travelTo(to, {
                seconds,
                onProgress: (e, k) => {
                    if (!from) return;
                    const tt = t0 + (t1 - t0) * Math.min(1, e * 1.1);
                    $('#travel-year').textContent = formatYear(e * 1.1 >= 1 ? to.data.year : Math.round(this.field.yearAt(tt)));
                    this.rulerMarker(tt);
                    if (k > 0.84) travelEl.classList.remove('show'); // clear the view before the work arrives
                },
                onDone: () => {
                    this.rulerMarker(null);
                    travelEl.classList.remove('show');
                    resolve();
                }
            });
            this.sound.travel(this.field.travel?.dur ?? 2);
        });
    }

    randomWork() { const w = this.field.works; return w[Math.floor(Math.random() * w.length)]; }

    // ---------- caption + echo strip ----------

    caption(w) {
        const el = $('#caption');
        el.classList.toggle('show', !!w);
        if (!w) return;
        const d = w.data;
        el.querySelector('.motif').textContent = this.motifLabel[d.motif] || '';
        el.querySelector('h2').textContent = d.title;
        const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
        const lines = [];
        if (d.artist && !/^unknown/i.test(d.artist)) lines.push(esc(d.artist));
        lines.push(esc(d.date) + (d.culture ? ` · ${esc(d.culture)}` : ''));
        if (d.medium) lines.push(esc(d.medium));
        el.querySelector('.meta').innerHTML = lines.join('<br>');
        el.querySelector('.credit').innerHTML = `${esc(d.credit)}${w === this.field.focused && !saver ? ` · <a href="${esc(d.objectUrl)}" target="_blank" rel="noopener">View source ↗</a>` : ''}`;
    }

    echoStrip(w) {
        const list = $('#echo-list');
        list.replaceChildren();
        if (!w) return;
        for (const e of [...w.echoes].sort((a, b) => a.data.year - b.data.year)) {
            const b = document.createElement('button');
            b.className = 'echo';
            b.dataset.id = e.data.id;
            b.setAttribute('aria-label', `Travel to ${e.data.title}, ${e.data.date}`);
            const img = document.createElement('img');
            img.src = `/art/thumb/${e.data.id}.webp`;
            img.alt = '';
            const s = document.createElement('span');
            s.textContent = formatYear(e.data.year);
            b.append(img, s);
            b.addEventListener('click', () => this.journey(e));
            list.append(b);
        }
    }

    setHint() {
        $('#hint').innerHTML = this.field.focused
            ? 'Click the mark or press space to leap to its furthest echo &nbsp;·&nbsp; esc to step back'
            : 'Hover a mark to see its echoes across time &nbsp;·&nbsp; click to step closer &nbsp;·&nbsp; scroll to zoom, drag to move';
    }

    // ---------- labels pinned in the field ----------

    buildLabels() {
        const root = $('#labels');
        const make = (cls, text) => { const el = document.createElement('div'); el.className = `tag ${cls}`; el.textContent = text; root.append(el); return el; };
        this.clusterTags = this.field.islands.map((isl) => ({ el: make('cluster', this.motifLabel[isl.motif]), motif: isl.motif }));
        this.laneTags = this.corpus.motifs.map((m) => ({ el: make('lane', m.label), pos: this.field.laneLabelPos(m.id) }));
        this.eraTags = this.field.ticks.map((y) => ({ el: make('era', formatYear(y)), pos: this.field.tickPos(y) }));
        this.echoTags = Array.from({ length: 6 }, () => ({ el: make('echo-date', ''), work: null }));
    }

    placeLabels() {
        const f = this.field;
        const time = f.mode === 'time';
        const camZ = f.camera.position.z;
        const place = (tag, pos, visible, align = 'center') => {
            const p = visible && f.toScreen(pos);
            tag.el.style.opacity = p ? (tag.opacity ?? 1) : 0;
            if (p) tag.el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(${align === 'right' ? '-100%' : '-50%'}, -50%)`;
        };
        const overview = !f.focused && !f.travel;
        const clusterAlpha = Math.max(0, Math.min(1, (camZ - 30) / 30));
        for (const t of this.clusterTags) { // islands are rebuilt on rotation, so look the position up each frame
            t.opacity = clusterAlpha * (f.hovered ? 0.3 : 1);
            place(t, f.islands.find((isl) => isl.motif === t.motif).labelPos, !time && overview && clusterAlpha > 0);
        }
        for (const t of this.laneTags) place(t, t.pos, time && !f.travel, 'right');
        for (const t of this.eraTags) place(t, t.pos, time && !f.travel);
        const lit = f.hovered || f.focused;
        const echoes = lit && !f.travel ? lit.echoes : [];
        this.echoTags.forEach((t, i) => {
            const e = echoes[i];
            if (e && t.work !== e) { t.work = e; t.el.textContent = formatYear(e.data.year); }
            place(t, e ? e.cur.clone().setY(e.cur.y + (e.h * e.scale) / 2 + 0.55) : null, !!e);
        });
    }

    // ---------- time ruler ----------

    buildRuler() {
        const NS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(NS, 'svg');
        const el = (tag, attrs, parent = svg) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent.append(n); return n; };
        el('line', { x1: '0%', x2: '100%', y1: 22, y2: 22, stroke: 'rgba(246,240,230,0.14)' });
        for (const [idx, y] of this.field.ticks.entries()) {
            const x = `${this.field.timeT(y) * 100}%`;
            el('line', { x1: x, x2: x, y1: 18, y2: 26, stroke: 'rgba(246,240,230,0.22)' });
            // first/last: anchored inward on phones so neither clips; major ticks stay legible on narrow screens.
            const cls = idx === 0 ? 'first' : idx === this.field.ticks.length - 1 ? 'last' : [-3000, 1500, 1900].includes(y) ? '' : 'minor';
            const label = el('text', { x, y: 40, 'text-anchor': 'middle', class: cls });
            label.textContent = formatYear(y);
        }
        const dots = el('g', {});
        for (const w of this.field.works) el('circle', { cx: `${this.field.timeT(w.data.year) * 100}%`, cy: 22, r: 1.4, fill: 'rgba(246,240,230,0.28)' }, dots);
        this.rulerLive = el('g', {});
        this.rulerMove = el('circle', { cx: '0%', cy: 22, r: 5, fill: '#f2c27c', opacity: 0 });
        $('#ruler').append(svg);
    }

    updateRuler() {
        const g = this.rulerLive;
        g.replaceChildren();
        const w = this.field.hovered || this.field.focused;
        if (!w) return;
        const NS = 'http://www.w3.org/2000/svg';
        const dot = (work, r, fill) => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', `${this.field.timeT(work.data.year) * 100}%`); c.setAttribute('cy', 22); c.setAttribute('r', r); c.setAttribute('fill', fill); g.append(c); };
        for (const e of w.echoes) dot(e, 3, 'rgba(242,194,124,0.55)');
        dot(w, 5, '#f2c27c');
    }

    rulerMarker(tt) {
        this.rulerMove.setAttribute('opacity', tt == null ? 0 : 1);
        if (tt != null) this.rulerMove.setAttribute('cx', `${tt * 100}%`);
    }

    // ---------- controls ----------

    toggleTime() {
        if (this.field.travel) return; // a flight in progress owns the camera
        const mode = this.field.mode === 'time' ? 'similar' : 'time';
        this.field.setMode(mode);
        document.body.classList.toggle('time', mode === 'time');
        $('#time-btn').setAttribute('aria-pressed', mode === 'time');
        $('#time-btn').firstChild.textContent = mode === 'time' ? 'Fold time ' : 'Unfold time ';
    }

    setSound(on) {
        this.sound.setOn(on);
        $('#sound-btn').setAttribute('aria-pressed', on);
        store.set('bp-sound', on ? '1' : '0');
    }

    bindControls() {
        $('#time-btn').addEventListener('click', () => this.toggleTime());
        $('#tour-btn').addEventListener('click', () => (this.ambient ? this.stopAmbient() : this.startAmbient()));
        $('#sound-btn').addEventListener('click', () => this.setSound(!this.sound.on));
        this.setHint();
        addEventListener('keydown', (e) => {
            if (e.metaKey || e.ctrlKey || e.altKey || document.body.classList.contains('intro')) return;
            const k = e.key.toLowerCase();
            if (k === 't') this.toggleTime();
            else if (k === 'd') this.ambient ? this.stopAmbient() : this.startAmbient();
            else if (k === 'm') this.setSound(!this.sound.on);
            else if (k === 'escape' && this.field.focused && !this.field.travel) this.field.overview();
            else if (k === ' ') { e.preventDefault(); if (!this.field.travel) this.leap(); }
        });
    }

    // ---------- drift: the field plays itself ----------

    armIdle() {
        const reset = () => {
            clearTimeout(this.idleTimer);
            this.idleTimer = setTimeout(() => this.startAmbient(), IDLE_MS);
        };
        for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(ev, reset, { passive: true });
        reset();
    }

    startAmbient() {
        if (this.ambient) return;
        this.ambient = true;
        this.ambientRun = (this.ambientRun || 0) + 1;
        document.body.classList.add('ambient');
        $('#tour-btn').setAttribute('aria-pressed', 'true');
        // Exit on deliberate input. Pointer moves count only past a few pixels, so a resting hand doesn't end it.
        let origin = null;
        this.exitAmbient = (e) => {
            if (e.type === 'pointermove') {
                origin ??= { x: e.clientX, y: e.clientY };
                if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) < 12) return;
            }
            if (e.type === 'keydown' && e.key.toLowerCase() === 'd') return; // the D handler toggles it
            this.stopAmbient();
        };
        if (!saver) setTimeout(() => { // macOS ends a screensaver itself
            if (!this.ambient) return;
            for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(ev, this.exitAmbient, { passive: true });
        }, 400);
        this.ambientLoop(this.ambientRun);
    }

    stopAmbient() {
        if (!this.ambient) return;
        this.ambient = false;
        document.body.classList.remove('ambient');
        $('#tour-btn').setAttribute('aria-pressed', 'false');
        for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel']) removeEventListener(ev, this.exitAmbient);
    }

    /** Drift's next stop: later in time, near an even step towards the mark's newest work, along an echo when one fits. */
    chapterStep(f, works, left) {
        const T = (w) => this.field.timeT(w.data.year);
        const target = T(f) + (T(works.at(-1)) - T(f)) / left;
        // At least a step's worth later (2% of the time axis), so a chapter never ends on a leap of a year or two.
        const later = (list) => list.filter((e) => T(e) > T(f) + 0.02).sort((a, b) => Math.abs(T(a) - target) - Math.abs(T(b) - target));
        const near = later(f.echoes).filter((e) => Math.abs(T(e) - target) < 0.12);
        const pool = near.length ? near : later(works);
        return pool[Math.floor(Math.random() * Math.min(2, pool.length))]; // one of the best two, so nights don't repeat exactly
    }

    // Drift tells the story in chapters: one mark at a time, from its oldest work forward through time to the most
    // recent, so the year only ever rolls forward. Every mark gets a turn (shuffled) before any repeats. Every third
    // chapter ends by unfolding time with the mark's oldest work lit, its threads running forward across the timeline.
    // (Chapters stay on the map: zoomed in on the timeline, the crowded lanes after 1500 bury the focused work.)
    async ambientLoop(run) {
        const alive = () => this.ambient && this.ambientRun === run;
        const hold = async (ms) => { for (let t = 0; t < ms && alive(); t += 100) await wait(100); };
        const travelEl = $('#travel');
        let order = [], chapters = 0;
        while (alive()) {
            while (this.field.travel && alive()) await wait(100);
            if (!alive()) break;
            if (!order.length) order = this.field.corpus.motifs.map((m) => m.id).sort(() => Math.random() - 0.5);
            const motif = order.shift();
            const works = this.field.works.filter((w) => w.data.motif === motif).sort((a, b) => a.data.year - b.data.year);
            if (this.field.mode === 'time') { this.toggleTime(); await hold(3500); }
            else if (this.field.focused) { this.field.overview(); await hold(2500); }
            // Where the mark begins: its oldest work, threads out to its echoes. Then name the chapter and go there.
            let f = works[0];
            this.field.setHover(f);
            await hold(3500);
            if (!alive()) break;
            $('#travel-year').textContent = this.motifLabel[motif];
            $('#travel-gap').textContent = `${formatYear(f.data.year)} → ${formatYear(works.at(-1).data.year)}`;
            travelEl.classList.add('show');
            await new Promise((r) => this.field.travelTo(f, { onProgress: (e, k) => k > 0.84 && travelEl.classList.remove('show'), onDone: r }));
            travelEl.classList.remove('show');
            await hold(4500);
            for (let left = 5; left > 0 && alive(); left--) {
                const next = this.chapterStep(f, works, left);
                if (!next) break;
                $('#echo-list').querySelector(`[data-id="${next.data.id}"]`)?.classList.add('next'); // mark it in the strip, then go
                await hold(1500);
                if (!alive()) break;
                await this.journey(next);
                f = next;
                await hold(5500);
            }
            if (alive() && ++chapters % 3 === 0) { // the recap
                this.toggleTime();
                await hold(3500);
                if (alive()) this.field.setHover(works[0]);
                await hold(6000);
                this.field.setHover(null);
            }
        }
    }
}

async function boot() {
    let corpus;
    try {
        corpus = await loadCorpus();
    } catch (error) {
        console.error('Corpus failed to load:', error);
        showLoadError();
        return;
    }
    const app = new App(corpus);
    await app.field.load((p) => { $('#loading-bar').style.width = `${Math.round(p * 100)}%`; });
    $('#loading').classList.add('hidden');
    if (saver) { if (params.get('sound') === '1') app.setSound(true); } // the saver host allows audio without a click
    else if (store.get('bp-sound') === '1') addEventListener('pointerdown', () => app.setSound(true), { once: true });

    window.__bp = {
        state: () => ({
            mode: app.field.mode,
            focused: app.field.focused?.data.id ?? null,
            hovered: app.field.hovered?.data.id ?? null,
            travelling: !!app.field.travel,
            ambient: app.ambient,
            loaded: app.field.loadedCount(),
            works: app.field.works.length
        }),
        // Screen position of a work, by id or the one nearest the centre of the view.
        pointAt: (id) => {
            const f = app.field;
            const w = id ? f.byId.get(id) : f.works.map((w) => ({ w, p: f.toScreen(w.cur) })).filter((x) => x.p)
                .sort((a, b) => Math.hypot(a.p.x - f.width / 2, a.p.y - f.height / 2) - Math.hypot(b.p.x - f.width / 2, b.p.y - f.height / 2))[0]?.w;
            return w ? { id: w.data.id, ...f.toScreen(w.cur) } : null;
        }
    };
    console.log('Blueprint ready.');

    if (params.has('ambient') || params.has('skipintro')) {
        app.field.assemble();
        document.body.classList.remove('intro');
        if (!saver) app.armIdle();
        if (saver || params.has('ambient')) app.startAmbient();
    } else {
        app.intro();
    }
}

boot();
