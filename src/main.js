import { Field, formatYear } from './field.js';
import { Sound } from './sound.js';
import { chapterStops } from './chapters.js';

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
const shortMedium = (s) => {
    const t = String(s || '').trim();
    if (t.length <= 80) return t;
    const stripped = t.replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
    return stripped.length <= 92 ? stripped : `${stripped.slice(0, 89)}…`;
};

async function loadCorpus() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), CORPUS_TIMEOUT_MS);
    try {
        const res = await fetch('corpus.json', { signal: ctrl.signal });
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
        this.chapter = null;
        try { this.shown = new Set(JSON.parse(store.get('bp-shown'))); } catch { this.shown = new Set(); } // works drift has shown, kept between nights
        document.body.classList.toggle('saver', saver);
        document.body.classList.toggle('preview', params.has('preview')); // System Settings thumbnail
        this.field = new Field($('#stage'), corpus, {
            hover: (w, fromTouch) => this.onHover(w, fromTouch),
            focus: (w) => this.onFocus(w),
            select: (w) => this.onSelect(w),
            frame: () => this.placeLabels()
        });
        this.field.still = reducedMotion;
        this.buildLabels();
        this.buildRuler();
        this.bindRuler();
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

    onHover(w, fromTouch = false) {
        const shown = w || this.field.focused;
        document.body.classList.toggle('touch-preview', !!(w && fromTouch && !this.field.focused));
        this.caption(shown);
        this.updateRuler();
        if (w) {
            document.body.classList.add('used');
            this.sound.touch(this.field.timeT(w.data.year));
        }
    }

    onFocus(w) {
        document.body.classList.toggle('focused', !!w);
        document.body.classList.toggle('staged', !!w && this.ambient);
        document.body.classList.remove('touch-preview');
        this.field.setEraScrub(null);
        this.caption(w);
        this.echoStrip(w);
        this.updateFocusNav();
        this.updateRuler();
    }

    motifOrdered(motif) {
        return this.field.works.filter((w) => w.data.motif === motif).sort((a, b) => a.data.year - b.data.year);
    }

    updateFocusNav() {
        const f = this.field.focused;
        const prevBtn = $('#prev-btn'), nextBtn = $('#next-btn');
        if (!f || !prevBtn || !nextBtn) return;
        const list = this.motifOrdered(f.data.motif);
        const idx = list.indexOf(f);
        prevBtn.disabled = idx <= 0;
        nextBtn.disabled = idx < 0 || idx >= list.length - 1;
    }

    stepMotif(dir) {
        const f = this.field.focused;
        if (!f || this.field.travel) return;
        const list = this.motifOrdered(f.data.motif);
        const next = list[list.indexOf(f) + dir];
        if (next) this.journey(next);
    }

    openMotif(motif) {
        if (this.field.travel || this.ambient || saver) return;
        const oldest = this.motifOrdered(motif)[0];
        if (!oldest) return;
        document.body.classList.add('used');
        this.field.travelTo(oldest, { seconds: reducedMotion ? 0.5 : undefined });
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

    /** Travel with the year counter rolling through time between the two works. In drift, the next work dissolves up through this one. */
    journey(to) {
        const from = this.field.focused;
        if (!to || this.field.travel) return Promise.resolve();
        this.visited.push(to);
        if (this.visited.length > 50) this.visited.shift();
        return new Promise((resolve) => {
            const travelEl = $('#travel');
            const drift = this.ambient && !!from;
            if (drift) $('#caption').classList.remove('show'); // onFocus brings it back with the new work
            if (from) {
                const delta = to.data.year - from.data.year;
                const gap = Math.abs(delta);
                const dir = delta > 0 ? 'later' : delta < 0 ? 'earlier' : 'apart';
                const pA = shortPlace(from.data.culture), pB = shortPlace(to.data.culture);
                const places = pA && pB ? ` · ${pA} → ${pB}` : pB ? ` · ${pB}` : '';
                $('#travel-gap').textContent = `${gap ? `${gap.toLocaleString('en-US')} years ${dir}` : 'Same era'}${places}`;
                travelEl.classList.add('show');
            }
            const t0 = this.field.timeT(from ? from.data.year : to.data.year);
            const t1 = this.field.timeT(to.data.year);
            const seconds = reducedMotion ? 0.6 : undefined;
            this.field[drift ? 'dissolveTo' : 'travelTo'](to, {
                seconds,
                onProgress: (e, k) => {
                    if (!from) return;
                    const tt = t0 + (t1 - t0) * Math.min(1, e * 1.1);
                    $('#travel-year').textContent = formatYear(e * 1.1 >= 1 ? to.data.year : Math.round(this.field.yearAt(tt)));
                    this.rulerMarker(tt);
                    if (k > 0.84 && !drift) travelEl.classList.remove('show'); // clear the view before the work arrives
                },
                onDone: () => {
                    this.rulerMarker(null);
                    if (!drift) travelEl.classList.remove('show');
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
        const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
        let step = '';
        if (this.ambient && this.chapter && w === this.field.focused) {
            step = `<span class="step">${this.chapter.step} / ${this.chapter.total}</span>`;
        } else if (!this.ambient && w === this.field.focused) {
            const list = this.motifOrdered(d.motif);
            const idx = list.indexOf(w);
            if (idx >= 0) step = `<span class="step">${idx + 1} / ${list.length}</span>`;
        }
        el.querySelector('.motif').innerHTML = `${esc(this.motifLabel[d.motif] || '')}${step}`;
        el.querySelector('h2').textContent = d.title;
        const lines = [];
        if (d.artist && !/^unknown/i.test(d.artist)) lines.push(esc(d.artist));
        lines.push(esc(d.date) + (d.culture ? ` · ${esc(d.culture)}` : ''));
        if (d.medium) lines.push(`<span class="medium">${esc(shortMedium(d.medium))}</span>`);
        el.querySelector('.meta').innerHTML = lines.join('<br>');
        el.querySelector('.credit').innerHTML = `${esc(d.credit)}${w === this.field.focused && !saver ? ` · <a href="${esc(d.objectUrl)}" target="_blank" rel="noopener">View source ↗</a>` : ''}`;
    }

    echoStrip(w) {
        const list = $('#echo-list');
        const tip = $('#echo-tip');
        list.replaceChildren();
        if (tip) { tip.classList.remove('show'); tip.textContent = ''; }
        if (!w) return;
        const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
        const showTip = (e) => {
            if (!tip || saver || this.ambient) return;
            const place = shortPlace(e.data.culture);
            tip.innerHTML = `${esc(e.data.title)}${place ? `<span>${esc(place)}</span>` : ''}`;
            tip.classList.add('show');
            this.field.highlightEcho(e);
        };
        const hideTip = () => {
            if (tip) tip.classList.remove('show');
            this.field.highlightEcho(null);
        };
        // In drift the strip is the chapter so far, so the work on show can be compared with the ones it came from.
        const works = this.ambient ? [...(this.chapter?.visited ?? []), w] : [...w.echoes].sort((a, b) => a.data.year - b.data.year);
        $('#echoes .label').textContent = this.ambient ? 'The same mark, so far' : 'Echoes across time';
        for (const e of works) {
            const b = document.createElement('button');
            b.className = e === w ? 'echo now' : 'echo';
            b.dataset.id = e.data.id;
            b.setAttribute('aria-label', `Travel to ${e.data.title}, ${e.data.date}`);
            const img = document.createElement('img');
            img.src = `art/thumb/${e.data.id}.webp`;
            img.alt = '';
            const s = document.createElement('span');
            s.textContent = formatYear(e.data.year);
            b.append(img, s);
            b.addEventListener('mouseenter', () => showTip(e));
            b.addEventListener('mouseleave', hideTip);
            b.addEventListener('focus', () => showTip(e));
            b.addEventListener('blur', hideTip);
            b.addEventListener('click', () => { hideTip(); this.journey(e); });
            list.append(b);
        }
    }

    // ---------- labels pinned in the field ----------

    buildLabels() {
        const root = $('#labels');
        const make = (cls, text) => { const el = document.createElement('div'); el.className = `tag ${cls}`; el.textContent = text; root.append(el); return el; };
        this.clusterTags = this.field.islands.map((isl) => {
            const el = make('cluster', this.motifLabel[isl.motif]);
            el.addEventListener('click', (e) => { e.stopPropagation(); this.openMotif(isl.motif); });
            return { el, motif: isl.motif };
        });
        this.laneTags = this.corpus.motifs.map((m) => {
            const el = make('lane', m.label);
            el.addEventListener('click', (e) => { e.stopPropagation(); this.openMotif(m.id); });
            return { el, pos: this.field.laneLabelPos(m.id) };
        });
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
            tag.el.classList.toggle('off', !p);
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
        // Only float echo-date labels on the unfolded timeline or when zoomed close (they pile up in map overview).
        const lit = f.hovered || f.focused;
        const showEchoDates = lit && !f.travel && !f.solo && (time || camZ < 55);
        const echoes = showEchoDates ? lit.echoes : [];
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
        const NS = 'http://www.w3.org/2000/svg';
        const dot = (work, r, fill) => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', `${this.field.timeT(work.data.year) * 100}%`); c.setAttribute('cy', 22); c.setAttribute('r', r); c.setAttribute('fill', fill); g.append(c); };
        // Keep earlier stops in the current drift chapter softly glowing on the ruler.
        if (this.ambient && this.chapter?.visited?.length) {
            for (const v of this.chapter.visited) dot(v, 2.8, 'rgba(242,194,124,0.34)');
        }
        const w = this.field.hovered || this.field.focused;
        if (!w) return;
        if (!document.body.classList.contains('staged')) for (const e of w.echoes) dot(e, 3, 'rgba(242,194,124,0.55)');
        dot(w, 5, '#f2c27c');
    }

    bindRuler() {
        const ruler = $('#ruler');
        const tip = $('#ruler-tip');
        if (!ruler || !tip || saver) return;
        const posT = (e) => {
            const r = ruler.getBoundingClientRect();
            return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
        };
        const clear = () => {
            tip.classList.remove('show');
            this.field.setEraScrub(null);
            if (!this.field.travel) this.rulerMarker(null);
        };
        ruler.addEventListener('pointermove', (e) => {
            if (this.ambient || this.field.mode === 'time' || this.field.travel || document.body.classList.contains('intro')) return;
            const tt = posT(e);
            const yr = Math.round(this.field.yearAt(tt));
            tip.textContent = formatYear(yr);
            tip.style.left = `${Math.max(4, Math.min(96, tt * 100))}%`;
            tip.classList.add('show');
            this.rulerMarker(tt);
            if (!this.field.focused) this.field.setEraScrub(tt);
        });
        ruler.addEventListener('pointerleave', clear);
        ruler.addEventListener('click', (e) => {
            if (this.ambient || this.field.mode === 'time' || this.field.travel || document.body.classList.contains('intro')) return;
            const tt = posT(e);
            clear();
            const f = this.field.focused;
            if (f) {
                const nearEcho = f.echoes
                    .map((ec) => ({ ec, d: Math.abs(this.field.timeT(ec.data.year) - tt) }))
                    .filter((x) => x.d < 0.03)
                    .sort((a, b) => a.d - b.d)[0]?.ec;
                if (nearEcho) { this.journey(nearEcho); return; }
            }
            const nearest = this.field.works.reduce((best, w) => (
                Math.abs(this.field.timeT(w.data.year) - tt) < Math.abs(this.field.timeT(best.data.year) - tt) ? w : best
            ), this.field.works[0]);
            if (nearest) {
                document.body.classList.add('used');
                if (f) this.journey(nearest);
                else this.field.travelTo(nearest, { seconds: reducedMotion ? 0.5 : undefined });
            }
        });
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
        $('#back-btn').addEventListener('click', () => { if (this.field.focused && !this.field.travel) this.field.overview(); });
        $('#prev-btn').addEventListener('click', () => this.stepMotif(-1));
        $('#next-btn').addEventListener('click', () => this.stepMotif(1));
        $('#time-btn').addEventListener('click', () => this.toggleTime());
        $('#tour-btn').addEventListener('click', () => (this.ambient ? this.stopAmbient() : this.startAmbient()));
        $('#sound-btn').addEventListener('click', () => this.setSound(!this.sound.on));
        addEventListener('keydown', (e) => {
            if (e.metaKey || e.ctrlKey || e.altKey || document.body.classList.contains('intro')) return;
            const k = e.key.toLowerCase();
            if (k === 't') this.toggleTime();
            else if (k === 'd') this.ambient ? this.stopAmbient() : this.startAmbient();
            else if (k === 'm') this.setSound(!this.sound.on);
            else if (k === 'escape' && this.field.focused && !this.field.travel) this.field.overview();
            else if (k === 'arrowleft' && this.field.focused && !this.field.travel) { e.preventDefault(); this.stepMotif(-1); }
            else if (k === 'arrowright' && this.field.focused && !this.field.travel) { e.preventDefault(); this.stepMotif(1); }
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
        this.field.drift = true;
        this.field.setEraScrub(null);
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
        this.field.drift = false;
        this.chapter = null;
        document.body.classList.remove('ambient', 'chapter-opening', 'staged');
        $('#travel').classList.remove('show');
        // Step back from the large view to the usual one, once any dissolve in progress has landed.
        const settle = () => {
            if (this.ambient) return;
            if (this.field.travel) setTimeout(settle, 100);
            else if (this.field.focused) this.field.travelTo(this.field.focused, { seconds: 0.8 });
        };
        settle();
        $('#tour-btn').setAttribute('aria-pressed', 'false');
        for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel']) removeEventListener(ev, this.exitAmbient);
        this.caption(this.field.focused || this.field.hovered);
        this.updateRuler();
    }

    /** Remember that drift has shown a work, so it waits its turn before coming round again. */
    markShown(w) {
        this.shown.add(w.data.id);
        store.set('bp-shown', JSON.stringify([...this.shown]));
    }

    // Drift tells the story in chapters: one mark at a time, from an early work forward through time to a recent one,
    // so the year only ever rolls forward. It opens on the map, flies in to the first work, then each next work
    // dissolves up through the last in the same place, so you see the mark itself carry on. Every mark gets a turn
    // (shuffled) before any repeats. Every third chapter ends by unfolding time with the mark's oldest work lit.
    async ambientLoop(run) {
        const alive = () => this.ambient && this.ambientRun === run;
        const hold = async (ms) => { for (let t = 0; t < ms && alive(); t += 100) await wait(100); };
        const travelEl = $('#travel');
        let order = [], chapters = 0;
        while (alive()) {
            while (this.field.travel && alive()) await wait(100);
            if (!alive()) break;
            travelEl.classList.remove('show');
            if (!order.length) order = this.field.corpus.motifs.map((m) => m.id).sort(() => Math.random() - 0.5);
            const motif = order.shift();
            const works = this.field.works.filter((w) => w.data.motif === motif).sort((a, b) => a.data.year - b.data.year);
            if (this.field.mode === 'time') { this.toggleTime(); await hold(3500); }
            else if (this.field.focused) { this.field.overview(); await hold(2500); }
            const stops = chapterStops(works, this.shown);
            // Where the chapter begins: its first work, threads out to its echoes. Then name the chapter cleanly and fly in.
            const f = stops[0];
            this.chapter = { step: 1, total: stops.length, visited: [] };
            this.field.setHover(f);
            await hold(3500);
            if (!alive()) break;
            document.body.classList.add('chapter-opening');
            $('#travel-year').textContent = this.motifLabel[motif];
            $('#travel-gap').textContent = `${formatYear(f.data.year)} → ${formatYear(stops.at(-1).data.year)}`;
            travelEl.classList.add('show');
            await new Promise((r) => this.field.travelTo(f, {
                onProgress: (e, k) => { if (k > 0.84) travelEl.classList.remove('show'); },
                onDone: r
            }));
            document.body.classList.remove('chapter-opening');
            if (!alive()) break;
            $('#travel-year').textContent = formatYear(f.data.year); // from here the year stands beside the work and rolls on
            $('#travel-gap').textContent = shortPlace(f.data.culture);
            travelEl.classList.add('show');
            this.markShown(f);
            for (let s = 1; s < stops.length && alive(); s++) {
                const ready = this.field.loadFull(stops[s]);
                await hold(7000);
                await Promise.race([ready, wait(5000)]); // dissolve into the large image, not the thumbnail
                if (!alive()) break;
                this.chapter = { step: s + 1, total: stops.length, visited: stops.slice(0, s) };
                await this.journey(stops[s]);
                if (alive()) this.markShown(stops[s]);
            }
            await hold(8000);
            if (alive() && ++chapters % 3 === 0) { // the recap
                this.chapter = null;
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
