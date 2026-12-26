import * as THREE from 'three';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';

// The field: every work as a plane, arranged either as islands (one per motif,
// placed by how alike the motifs look, each a sunflower spiral of its works with
// the oldest at the heart) or along time (log years-ago × motif lane).

const MAP_SCALE = 34;      // motif centres are normalised to about ±1
const SPIRAL_GAP = 2.3;    // world units between neighbours in an island
const BASE_SIZE = 2.75;    // world units: rough edge length of a square work
const MAX_EDGE = 4.46;     // a long scroll or a tall figure is scaled down to this, never squashed
const TIME_SPAN = 92;      // world units from the oldest work to the newest
const LANE_GAP = 3.4;
const TIME_SCALE = 0.74;   // works shrink a little when laid out on the timeline
const GOLD = new THREE.Color('#f2c27c');
const TRAIL_MAX = 40;
const FULL_MAX = 16; // full-resolution textures kept on the GPU at once; older ones fall back to thumbnails
const TEXTURE_TIMEOUT_MS = 5000;

const damp = (cur, target, k, dt) => cur + (target - cur) * (1 - Math.exp(-k * dt));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const workVertex = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const workFragment = /* glsl */`
uniform sampler2D map, mapB;
uniform float hasMap, dim, glow, reveal, blend;
uniform vec2 size, aspects; // the frame, and the true proportions of map and mapB
varying vec2 vUv;
// Fill the frame without stretching: while the frame changes shape in a dissolve, each picture is cropped, not squashed.
vec3 cover(sampler2D t, float a) {
    float f = size.x / size.y;
    return texture2D(t, (vUv - 0.5) * (f > a ? vec2(1.0, a / f) : vec2(f / a, 1.0)) + 0.5).rgb;
}
float roundedBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main() {
    vec2 p = (vUv - 0.5) * size;
    float d = roundedBox(p, size * 0.5, 0.07);
    float aa = fwidth(d);
    float alpha = 1.0 - smoothstep(-aa, aa, d);
    if (alpha < 0.01) discard;
    vec3 c = hasMap > 0.5 ? cover(map, aspects.x) : vec3(0.06, 0.055, 0.07);
    if (blend > 0.0) {
        // The next work comes up through this one's shadows and ink first, its bright ground last.
        float late = sqrt(dot(c, vec3(0.2126, 0.7152, 0.0722)));
        c = mix(c, cover(mapB, aspects.y), smoothstep(late - 0.35, late + 0.35, blend * 1.7 - 0.35));
    }
    c *= mix(1.0, 0.035, dim) * reveal; // linear light: 0.035 reads as ~20% on screen
    float rim = (1.0 - smoothstep(0.0, 0.05 + 0.04 * glow, -d)) * glow;
    c = mix(c, vec3(0.95, 0.76, 0.49), rim);
    gl_FragColor = vec4(c, alpha * reveal);
    #include <colorspace_fragment>
}`;

export const formatYear = (y) => (y < 0 ? `${Math.abs(y).toLocaleString('en-US')} BCE` : y < 1000 ? `${y} CE` : String(y));

export class Field {
    constructor(container, corpus, handlers = {}) {
        this.container = container;
        this.corpus = corpus;
        this.on = handlers;
        this.mode = 'similar';
        this.hovered = null;
        this.focused = null;
        this.highlightedEcho = null;
        this.eraScrub = null;
        this.drift = false;  // the field is playing itself: works stand large, one at a time, and dissolve
        this.still = false;  // reduced motion: no push-in
        this.solo = false;   // a drift work is on show and the rest of the field has stepped back
        this.calm = 0;
        this.push = 1;
        this.morph = null;
        this.travel = null;
        this.clock = new THREE.Clock();
        this.byId = new Map();
        this.motifIndex = new Map(corpus.motifs.map((m, i) => [m.id, i]));

        const years = corpus.works.map((w) => w.year);
        this.uMin = Math.log10(2050 - Math.max(...years));
        this.uMax = Math.log10(2050 - Math.min(...years));

        this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        container.appendChild(this.renderer.domElement);

        this.scene = new THREE.Scene();
        this.scene.background = this.makeBackground();
        this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 2000);
        this.camera.position.set(0, 0, 160);

        this.controls = new MapControls(this.camera, this.renderer.domElement);
        this.controls.enableRotate = false;
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.08;
        this.controls.screenSpacePanning = true;
        this.controls.zoomToCursor = true;
        this.controls.minDistance = 3;
        this.controls.maxDistance = 900; // a wide field on a portrait phone needs to sit far back

        this.scene.add(this.dust = this.makeDust());
        this.threads = new THREE.Group();
        this.scene.add(this.threads);
        this.trail = new THREE.Group();
        this.scene.add(this.trail);

        this.buildWorks();
        this.computeLayouts();
        this.scene.add(this.makeLaneGuides());

        this.raycaster = new THREE.Raycaster();
        this.pointer = new THREE.Vector2(9, 9);
        this.bindPointer();

        this.resize();
        window.addEventListener('resize', () => this.resize());
        this.renderer.setAnimationLoop(() => this.frame());
    }

    makeBackground() {
        const c = document.createElement('canvas');
        c.width = c.height = 512;
        const g = c.getContext('2d');
        const grad = g.createRadialGradient(256, 230, 20, 256, 256, 380);
        grad.addColorStop(0, '#1a1620');
        grad.addColorStop(0.55, '#0d0b10');
        grad.addColorStop(1, '#040305');
        g.fillStyle = grad;
        g.fillRect(0, 0, 512, 512);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    makeDust() {
        const n = 1400;
        const pos = new Float32Array(n * 3);
        const seed = new Float32Array(n);
        for (let i = 0; i < n; i++) {
            pos[i * 3] = (Math.random() - 0.5) * 220;
            pos[i * 3 + 1] = (Math.random() - 0.5) * 140;
            pos[i * 3 + 2] = -60 + Math.random() * 70;
            seed[i] = Math.random();
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
        this.dustMaterial = new THREE.ShaderMaterial({
            uniforms: { time: { value: 0 }, pixelRatio: { value: this.renderer.getPixelRatio() } },
            vertexShader: /* glsl */`
                attribute float seed; uniform float time, pixelRatio; varying float vSeed;
                void main() {
                    vec3 p = position;
                    p.x += sin(time * 0.05 + seed * 40.0) * 2.0;
                    p.y += cos(time * 0.04 + seed * 30.0) * 1.5;
                    vec4 mv = modelViewMatrix * vec4(p, 1.0);
                    gl_PointSize = (1.0 + seed * 2.2) * pixelRatio * (60.0 / -mv.z);
                    gl_Position = projectionMatrix * mv; vSeed = seed;
                }`,
            fragmentShader: /* glsl */`
                uniform float time; varying float vSeed;
                void main() {
                    float d = length(gl_PointCoord - 0.5);
                    float a = smoothstep(0.5, 0.0, d) * (0.2 + 0.12 * sin(time * 0.6 + vSeed * 50.0));
                    gl_FragColor = vec4(vec3(1.0, 0.9, 0.78), a);
                }`,
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
        });
        return new THREE.Points(geo, this.dustMaterial);
    }

    buildWorks() {
        const geo = new THREE.PlaneGeometry(1, 1);
        this.works = this.corpus.works.map((data, i) => {
            const a = data.aspect || 1, edge = BASE_SIZE * Math.sqrt(Math.max(a, 1 / a));
            const fit = Math.min(1, MAX_EDGE / edge);
            const w = BASE_SIZE * Math.sqrt(a) * fit, h = BASE_SIZE / Math.sqrt(a) * fit;
            const material = new THREE.ShaderMaterial({
                uniforms: {
                    map: { value: null }, hasMap: { value: 0 }, dim: { value: 0 }, glow: { value: 0 },
                    reveal: { value: 0 }, size: { value: new THREE.Vector2(w, h) },
                    mapB: { value: null }, blend: { value: 0 }, aspects: { value: new THREE.Vector2(a, 1) }
                },
                vertexShader: workVertex, fragmentShader: workFragment, transparent: true
            });
            const mesh = new THREE.Mesh(geo, material);
            mesh.scale.set(w, h, 1);
            const work = {
                i, data, mesh, w, h,
                phase: Math.random() * Math.PI * 2,
                home: new THREE.Vector3(), cur: new THREE.Vector3(), scale: 1, dim: 0, glow: 0, reveal: 0,
                releaseAt: Infinity // parked until assemble()
            };
            mesh.userData.work = work;
            this.byId.set(data.id, work);
            this.scene.add(mesh);
            return work;
        });
        this.meshes = this.works.map((w) => w.mesh);
        for (const w of this.works) w.echoes = w.data.echoes.map((id) => this.byId.get(id)).filter(Boolean);
    }

    timeT(year) { return (this.uMax - Math.log10(2050 - year)) / (this.uMax - this.uMin); }
    yearAt(t) { return 2050 - Math.pow(10, this.uMax - t * (this.uMax - this.uMin)); }
    timeX(year) { return -TIME_SPAN / 2 + this.timeT(year) * TIME_SPAN; }
    laneY(motif) { const n = this.corpus.motifs.length; return ((n - 1) / 2 - this.motifIndex.get(motif)) * LANE_GAP; }

    computeLayouts() {
        // Islands: start at each motif's map position, push apart until none overlap.
        // Portrait screens swap the map's axes so the islands stack vertically.
        const wide = (this.wide = window.innerWidth >= window.innerHeight);
        this.islands = this.corpus.motifs.map((m) => {
            const members = this.works.filter((w) => w.data.motif === m.id).sort((a, b) => a.data.year - b.data.year);
            return { motif: m.id, members, r: SPIRAL_GAP * Math.sqrt(members.length) + 1.6, c: wide ? new THREE.Vector2(m.center[0] * MAP_SCALE * 1.9, m.center[1] * MAP_SCALE) : new THREE.Vector2(m.center[1] * MAP_SCALE, m.center[0] * MAP_SCALE * 1.6) };
        }).filter((isl) => isl.members.length);
        for (let it = 0; it < 400; it++) {
            for (const a of this.islands) for (const b of this.islands) {
                if (a === b) continue;
                const d = b.c.clone().sub(a.c);
                const len = d.length() || 0.01;
                const gap = a.r + b.r + 1.4 - len;
                if (gap > 0) { d.multiplyScalar(gap / len / 2); a.c.sub(d); b.c.add(d); }
            }
        }
        const mid = this.islands.reduce((v, isl) => v.add(isl.c), new THREE.Vector2()).divideScalar(this.islands.length);
        // Inside an island: golden-angle spiral, oldest work at the centre.
        for (const isl of this.islands) {
            isl.c.sub(mid);
            isl.members.forEach((w, k) => {
                const a = k * 2.39996, rad = SPIRAL_GAP * Math.sqrt(k + 0.35);
                w.simPos = new THREE.Vector3(isl.c.x + Math.cos(a) * rad, isl.c.y + Math.sin(a) * rad, Math.sin(w.i * 12.9898) * 0.8);
            });
            isl.labelPos = new THREE.Vector3(isl.c.x, isl.c.y + isl.r + 0.2, 0);
        }
        // Time: x = log years-ago, y = motif lane, packed into 3 sub-rows so close dates don't stack.
        const lanes = new Map();
        for (const w of this.works) {
            if (!lanes.has(w.data.motif)) lanes.set(w.data.motif, []);
            lanes.get(w.data.motif).push(w);
        }
        for (const list of lanes.values()) {
            list.sort((a, b) => a.data.year - b.data.year);
            const rowEnd = [-Infinity, -Infinity, -Infinity];
            for (const w of list) {
                const x = this.timeX(w.data.year);
                const half = (w.w * TIME_SCALE) / 2;
                const order = [1, 0, 2];
                let row = order.find((r) => rowEnd[r] < x - half) ?? order.reduce((best, r) => (rowEnd[r] < rowEnd[best] ? r : best), 1);
                rowEnd[row] = x + half;
                w.timePos = new THREE.Vector3(x, this.laneY(w.data.motif) + (row - 1) * 0.95, (row - 1) * 0.2);
            }
        }
        this.ticks = [-70000, -30000, -10000, -3000, -1000, 1, 1000, 1500, 1800, 1900, 1960, 2000, 2020]
            .filter((y) => this.timeT(y) >= -0.01 && this.timeT(y) <= 1.01);
    }

    makeLaneGuides() {
        const pts = this.corpus.motifs.flatMap((m) => {
            const y = this.laneY(m.id);
            return [-TIME_SPAN / 2 - 1, y, -0.5, TIME_SPAN / 2 + 1, y, -0.5];
        });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
        this.laneMaterial = new THREE.LineBasicMaterial({ color: 0xf6f0e6, transparent: true, opacity: 0, depthWrite: false });
        return new THREE.LineSegments(geo, this.laneMaterial);
    }

    /** Loads every thumbnail; resolves when all have settled (loaded, failed or timed out). */
    async load(onProgress) {
        const loader = new THREE.TextureLoader();
        const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
        let done = 0;
        await Promise.all(this.works.map((w) => new Promise((resolve) => {
            const finish = () => { onProgress?.(++done / this.works.length); resolve(); };
            const timer = setTimeout(finish, TEXTURE_TIMEOUT_MS);
            loader.load(`art/thumb/${w.data.id}.webp`, (tex) => {
                tex.colorSpace = THREE.SRGBColorSpace;
                tex.anisotropy = maxAniso;
                w.mesh.material.uniforms.map.value = tex;
                w.mesh.material.uniforms.hasMap.value = 1;
                w.thumb = tex;
                clearTimeout(timer);
                finish();
            }, undefined, () => { clearTimeout(timer); finish(); });
        })));
    }

    loadedCount() { return this.works.filter((w) => w.thumb).length; }

    /** The large image; resolves when it's on the GPU, or has failed and the thumbnail has to do. */
    loadFull(w) {
        return (w.fullLoading ||= new Promise((resolve) => new THREE.TextureLoader().load(`art/${w.data.id}.webp`, (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
            this.renderer.initTexture(tex); // upload now, not on the first frame of a flight or dissolve
            w.full = tex;
            w.mesh.material.uniforms.map.value = tex;
            w.mesh.material.uniforms.hasMap.value = 1;
            // Drift visits work after work for hours; keep GPU memory flat.
            this.fullLoaded = (this.fullLoaded || []).filter((o) => o !== w).concat(w);
            while (this.fullLoaded.length > FULL_MAX) {
                const i = this.fullLoaded.findIndex((o) => o !== this.focused && o !== this.hovered);
                const [old] = this.fullLoaded.splice(i, 1);
                old.full.dispose();
                old.full = null;
                old.fullLoading = null;
                old.mesh.material.uniforms.map.value = old.thumb ?? null;
                old.mesh.material.uniforms.hasMap.value = old.thumb ? 1 : 0;
            }
            resolve();
        }, undefined, () => resolve())));
    }

    /** The opening: works rise out of the dark, centre first, while the camera settles. */
    assemble() {
        const now = this.clock.elapsedTime;
        for (const w of this.works) {
            w.cur.set(w.simPos.x * 0.15, w.simPos.y * 0.15, -140 - Math.random() * 60);
            w.home.copy(w.simPos);
            w.releaseAt = now + w.simPos.length() / MAP_SCALE * 1.4 + Math.random() * 0.5;
        }
        const pos = this.frameFor('similar');
        this.flyCamera(pos, new THREE.Vector3(pos.x, pos.y, 0), 4.5);
    }

    /** Camera position that fits a layout into the screen band left free by the HUD. */
    frameFor(mode) {
        const pts = this.works.map((w) => (mode === 'time' ? w.timePos : w.simPos));
        const box = new THREE.Box3().setFromPoints(pts);
        if (mode === 'time') box.min.x -= 12; // room for the lane names
        const c = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const top = this.width > 720 ? 84 : 120, bottom = mode === 'time' ? 210 : this.width > 720 ? 118 : 150; // px taken by header, caption, ruler
        const band = (this.height - top - bottom) / this.height;
        const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
        const z = Math.max((size.y + 7) / 2 / tan / band, (size.x + 10) / 2 / tan / this.camera.aspect);
        const worldPerPx = (2 * z * tan) / this.height;
        return new THREE.Vector3(c.x, c.y + ((top - bottom) / 2) * worldPerPx, z);
    }

    setMode(mode) {
        if (mode === this.mode) return;
        this.mode = mode;
        const now = this.clock.elapsedTime;
        for (const w of this.works) {
            const to = mode === 'time' ? w.timePos : w.simPos;
            w.home.copy(to);
            // Stagger the morph left to right through time, so the unfolding reads as a sweep.
            w.releaseAt = now + this.timeT(w.data.year) * 0.9 + Math.random() * 0.15;
        }
        this.focused = null;
        this.setHover(null);
        const camTo = this.frameFor(mode);
        this.flyCamera(camTo, new THREE.Vector3(camTo.x, camTo.y, 0), 2.6);
        this.on.focus?.(null);
    }

    bindPointer() {
        const el = this.renderer.domElement;
        let down = null;
        el.addEventListener('pointermove', (e) => {
            const r = el.getBoundingClientRect();
            this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
            if (e.pointerType !== 'touch') this.pointerDirty = true; // touch has no hover; taps drive it
            if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) { down.moved = true; this.container.classList.add('dragging'); }
        });
        el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, moved: false, type: e.pointerType }; });
        el.addEventListener('pointerup', (e) => {
            this.container.classList.remove('dragging');
            if (!down || down.moved) { down = null; return; }
            const wasTouch = down.type === 'touch';
            down = null;
            const r = el.getBoundingClientRect();
            this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
            const hit = this.pick();
            // Touch has no hover: first tap previews echoes, second tap on the same work travels.
            if (wasTouch && hit && this.hovered !== hit) { this.setHover(hit, true); return; }
            this.on.select?.(hit);
        });
        el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') { this.pointer.set(9, 9); this.pointerDirty = true; } });
    }

    pick() {
        if (this.travel) return null;
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const hit = this.raycaster.intersectObjects(this.meshes, false)[0];
        return hit ? hit.object.userData.work : null;
    }

    setHover(w, fromTouch = false) {
        if (w === this.hovered) return;
        this.hovered = w;
        this.touchPreview = !!(w && fromTouch);
        this.container.classList.toggle('pointing', !!w);
        if (w) this.loadFull(w);
        this.drawThreads(w || this.focused);
        this.on.hover?.(w, fromTouch);
    }

    /** Emphasise one echo thread when the user hovers its thumbnail in the strip. */
    highlightEcho(w) {
        this.highlightedEcho = w || null;
        for (const line of this.threads.children) {
            const { to, baseOpacity } = line.userData;
            line.material.opacity = !w ? baseOpacity : to === w ? Math.min(1, baseOpacity * 1.35) : baseOpacity * 0.22;
        }
    }

    /** Temporarily illuminate marks around a normalised position on the time ruler (0..1, or null to clear). */
    setEraScrub(t01) {
        this.eraScrub = t01;
    }

    /** Glowing threads from a work to each of its echoes; they grow outward, then keep flowing. */
    drawThreads(from) {
        for (const child of [...this.threads.children]) { child.geometry.dispose(); child.material.dispose(); this.threads.remove(child); }
        this.threadSource = from;
        this.highlightedEcho = null;
        this.threadBorn = this.clock.elapsedTime;
        if (!from) return;
        const res = new THREE.Vector2(this.width, this.height);
        from.echoes.forEach((to, k) => {
            const a = from.home, b = to.home;
            const d = a.distanceTo(b);
            const mid = a.clone().add(b).multiplyScalar(0.5);
            mid.z += 1.5 + d * 0.22;
            const pts = new THREE.QuadraticBezierCurve3(a.clone(), mid, b.clone()).getPoints(48);
            const flat = pts.flatMap((p) => [p.x, p.y, p.z]);
            for (const [width, opacity, dashed] of [[1.2, 0.35, false], [2.4, 0.95, true]]) {
                const geo = new LineGeometry();
                geo.setPositions(flat);
                const mat = new LineMaterial({
                    color: GOLD, linewidth: width, transparent: true, opacity, dashed,
                    dashSize: 0.6, gapSize: 1.4, depthWrite: false, blending: THREE.AdditiveBlending, resolution: res
                });
                const line = new Line2(geo, mat);
                line.computeLineDistances();
                line.userData = { delay: k * 0.07, total: pts.length - 1, dashed, to, baseOpacity: opacity };
                geo.instanceCount = 0;
                this.threads.add(line);
            }
        });
    }

    flyCamera(toPos, toTarget, seconds, onDone, arc = 0) {
        this.travel = {
            from: this.camera.position.clone(), fromT: this.controls.target.clone(),
            to: toPos.clone(), toT: toTarget.clone(), t0: this.clock.elapsedTime, dur: seconds, arc, onDone
        };
        this.controls.enabled = false;
    }

    focusDistance(w) {
        const fov = THREE.MathUtils.degToRad(this.camera.fov);
        const portrait = this.camera.aspect < 0.85;
        const h = Math.max(w.h, w.w / this.camera.aspect * (portrait ? 1.15 : 1.4)) * (this.mode === 'time' ? TIME_SCALE : 1);
        return h / (portrait ? 0.56 : 0.5) / 2 / Math.tan(fov / 2);
    }

    /** Camera position, relative to a work, that stands it large on screen in drift: beside its caption, or above it on a tall screen. */
    stageOffset(w) {
        const { aspect } = this.camera;
        const box = this.width < 480 && aspect > 1 ? { x: 0.04, y: 0.04, w: 0.92, h: 0.92 } // the System Settings thumbnail has no caption
            : aspect > 1 ? { x: 0.315, y: 0.05, w: 0.655, h: 0.82 } : { x: 0.05, y: 0.09, w: 0.9, h: 0.5 };
        const view = Math.max(w.h / box.h, w.w / (box.w * aspect)); // world height the camera must see
        return new THREE.Vector3(
            (0.5 - box.x - box.w / 2) * view * aspect,
            (box.y + box.h / 2 - 0.5) * view,
            view / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2)
        );
    }

    /** Stand in front of the drift work, a little closer as `push` falls from 1. */
    stand(w) {
        this.camera.position.copy(w.home).addScaledVector(this.stageOffset(w), this.push);
        this.controls.target.set(this.camera.position.x, this.camera.position.y, w.home.z);
        this.camera.lookAt(this.controls.target);
    }

    /**
     * Drift's echo: the next work comes up through this one, in the same place, while the frame takes its shape.
     * Then it quietly takes over: the camera cuts to the real one, which looks identical because everything else is hidden.
     */
    dissolveTo(w, { seconds = 3.6, onProgress, onDone } = {}) {
        const from = this.focused, u = from.mesh.material.uniforms;
        const a = this.stageOffset(from), k = a.z / this.stageOffset(w).z; // how much bigger w must be drawn, seen from here
        this.loadFull(w);
        u.mapB.value = w.full ?? w.thumb ?? null;
        u.aspects.value.y = w.w / w.h;
        this.setHover(null);
        this.morph = { w: w.w * k, h: w.h * k, unit: k, e: 0, k: 0 };
        this.onTravelProgress = (e, p) => { if (this.morph) Object.assign(this.morph, { e, k: p }); onProgress?.(e, p); };
        const pos = from.home.clone().add(a);
        this.flyCamera(pos, new THREE.Vector3(pos.x, pos.y, from.home.z), seconds, () => {
            this.morph = null;
            u.blend.value = 0;
            u.mapB.value = null;
            u.size.value.set(from.w, from.h);
            from.reveal = 0;
            Object.assign(w, { reveal: 1, dim: 0, glow: from.glow, scale: 1 });
            w.cur.copy(w.home);
            this.focused = w;
            this.push = 1;
            const before = this.camera.position.clone();
            this.stand(w);
            this.dust.position.add(this.camera.position).sub(before); // the dust comes along, so the cut can't be seen
            this.addTrail(from, w);
            this.on.focus?.(w);
            onDone?.();
        });
    }

    /** Fly to a work. With reduced motion, a short cross-cut instead of the arc. */
    travelTo(w, { seconds, onProgress, onDone } = {}) {
        const from = this.focused;
        this.loadFull(w);
        this.push = 1;
        const pos = this.drift ? w.home.clone().add(this.stageOffset(w)) : new THREE.Vector3(w.home.x, w.home.y - w.h * 0.12, w.home.z + this.focusDistance(w));
        const dist = this.camera.position.distanceTo(pos);
        const gap = from ? Math.abs(this.timeT(from.data.year) - this.timeT(w.data.year)) : 0; // 0..1 of all time
        // Echoes share an island, so the drama comes from time: a bigger gap is a longer, higher flight.
        const dur = seconds ?? THREE.MathUtils.clamp(1.4 + dist * 0.012 + gap * 3.2, 1.6, 4.6);
        this.setHover(null);
        this.focused = w;
        this.onTravelProgress = onProgress;
        this.flyCamera(pos, new THREE.Vector3(pos.x, pos.y, w.home.z), dur, () => {
            if (from && from !== w) this.addTrail(from, w);
            if (!this.drift) this.drawThreads(w);
            onDone?.();
        }, THREE.MathUtils.clamp(dist * 0.35 + gap * 90, 4, 75));
        this.drawThreads(null);
        this.on.focus?.(w);
    }

    overview() {
        this.focused = null;
        this.setHover(null);
        this.drawThreads(null);
        const pos = this.frameFor(this.mode);
        this.flyCamera(pos, new THREE.Vector3(pos.x, pos.y, 0), 1.8);
        this.on.focus?.(null);
    }

    /** Your own thread: every jump you've made stays drawn, faintly. */
    addTrail(a, b) {
        if (this.trail.children.length >= TRAIL_MAX) { // drift can run for hours; keep only the recent path
            const old = this.trail.children[0];
            this.trail.remove(old);
            old.geometry.dispose();
            old.material.dispose();
        }
        const geo = new LineGeometry();
        geo.setPositions([a.home.x, a.home.y, a.home.z - 0.05, b.home.x, b.home.y, b.home.z - 0.05]);
        const mat = new LineMaterial({ color: 0xffffff, linewidth: 1, transparent: true, opacity: 0.22, depthWrite: false, resolution: new THREE.Vector2(this.width, this.height) });
        const line = new Line2(geo, mat);
        line.userData = { a, b };
        this.trail.add(line);
    }

    /** Projects a world point to CSS pixels (or null if behind the camera). */
    toScreen(v) {
        const p = v.clone().project(this.camera);
        if (p.z > 1) return null;
        return { x: (p.x * 0.5 + 0.5) * this.width, y: (-p.y * 0.5 + 0.5) * this.height };
    }

    laneLabelPos(motif) { return new THREE.Vector3(-TIME_SPAN / 2 - 3, this.laneY(motif), 0); }
    tickPos(year) { return new THREE.Vector3(this.timeX(year), this.laneY(this.corpus.motifs.at(-1).id) - LANE_GAP * 0.9, 0); }

    resize() {
        this.width = this.container.clientWidth;
        this.height = this.container.clientHeight;
        this.renderer.setSize(this.width, this.height);
        this.camera.aspect = this.width / this.height;
        this.camera.updateProjectionMatrix();
        const res = new THREE.Vector2(this.width, this.height);
        for (const g of [this.threads, this.trail]) for (const l of g.children) l.material.resolution.copy(res);
        if (this.islands && (window.innerWidth >= window.innerHeight) !== this.wide) this.relayout();
    }

    /** The screen flipped between portrait and landscape: re-lay the map and glide everything there. */
    relayout() {
        this.land(); // finish any flight first, so whoever is waiting on it carries on
        this.computeLayouts();
        const now = this.clock.elapsedTime;
        for (const w of this.works) {
            w.home.copy(this.mode === 'time' ? w.timePos : w.simPos);
            if (w.releaseAt !== Infinity) w.releaseAt = now; // not yet assembled: assemble() places them
        }
        if (this.focused && this.drift) this.focused.cur.copy(this.focused.home); // the only work showing: stay in front of it
        else if (this.focused) this.travelTo(this.focused, { seconds: 1.2 });
        else if (!this.travel) { const pos = this.frameFor(this.mode); this.flyCamera(pos, new THREE.Vector3(pos.x, pos.y, 0), 1.2); }
    }

    /** End the flight in progress where it was going. */
    land() {
        const tr = this.travel;
        if (!tr) return;
        this.onTravelProgress?.(1, 1);
        this.travel = null;
        this.onTravelProgress = null;
        this.camera.position.copy(tr.to);
        this.controls.target.copy(tr.toT);
        this.controls.enabled = true;
        this.controls.update();
        tr.onDone?.();
    }

    frame() {
        const dt = Math.min(this.clock.getDelta(), 0.05);
        const t = this.clock.elapsedTime;
        this.dustMaterial.uniforms.time.value = t % 10000; // float32 precision drifts after hours

        // Camera flights override the controls until they land.
        if (this.travel) {
            const tr = this.travel;
            const k = Math.min(1, (t - tr.t0) / tr.dur);
            const e = easeInOut(k);
            this.camera.position.lerpVectors(tr.from, tr.to, e);
            this.camera.position.z += Math.sin(Math.PI * k) * tr.arc;
            this.controls.target.lerpVectors(tr.fromT, tr.toT, e);
            this.camera.lookAt(this.controls.target);
            if (k >= 1) this.land();
            else this.onTravelProgress?.(e, k);
        } else if (this.drift && this.focused) {
            if (!this.still) this.push = Math.max(0.95, this.push - dt * 0.005); // a slow push-in; the next dissolve eases it back
            this.stand(this.focused);
        } else {
            this.controls.update();
        }

        // In drift, once a flight nears its work, everything else steps back and stops bobbing.
        const tr = this.travel;
        const solo = this.solo = !!(this.drift && this.focused && (this.morph || !tr || (t - tr.t0) / tr.dur > 0.55));
        this.calm = damp(this.calm, solo ? 1 : 0, 3, dt);
        if (!solo) this.dust.position.multiplyScalar(Math.exp(-0.5 * dt));

        if (this.pointerDirty && !this.travel && !solo) {
            this.pointerDirty = false;
            this.setHover(this.pick());
        }

        // Every work eases toward its state: position, lift, scale, dim, glow.
        const lit = this.hovered || this.focused;
        const echoSet = new Set(lit ? lit.echoes : []);
        const scrubbing = this.eraScrub != null && !lit;
        const timeMode = this.mode === 'time';
        for (const w of this.works) {
            const released = t >= w.releaseAt;
            const isHover = w === this.hovered;
            const isFocus = w === this.focused;
            const isHiEcho = w === this.highlightedEcho;
            const inScrub = scrubbing && Math.abs(this.timeT(w.data.year) - this.eraScrub) < 0.045;
            const lift = isHover ? (this.focused ? 0.6 : 2.4) : isHiEcho ? 0.8 : inScrub ? 1.1 : 0;
            const targetScale = (timeMode ? TIME_SCALE : 1) * (isHover ? (this.focused ? 1.15 : timeMode ? 2.2 : 1.75) : isHiEcho ? 1.15 : inScrub ? 1.18 : 1);
            if (released) {
                w.cur.x = damp(w.cur.x, w.home.x, 3.2, dt);
                w.cur.y = damp(w.cur.y, w.home.y, 3.2, dt);
                w.cur.z = damp(w.cur.z, w.home.z + lift, 3.2, dt);
                w.reveal = damp(w.reveal, solo && !isFocus ? 0 : 1, solo ? 3 : 1.6, dt);
            }
            w.scale = damp(w.scale, targetScale, 7, dt);
            const targetDim = scrubbing ? (inScrub ? 0 : 1) : (lit && !isHover && !isFocus && !echoSet.has(w) ? 1 : 0);
            w.dim = damp(w.dim, targetDim, 6, dt);
            w.glow = damp(w.glow, solo ? 0 : isHover || isFocus || isHiEcho ? 1 : inScrub ? 0.7 : echoSet.has(w) ? 0.55 : 0, 8, dt);
            w.mesh.position.set(w.cur.x, w.cur.y, w.cur.z + Math.sin(t * 0.5 + w.phase) * 0.12 * (1 - this.calm));
            w.mesh.scale.set(w.w * w.scale, w.h * w.scale, 1);
            w.mesh.renderOrder = isHover ? 2 : isFocus ? 1 : 0;
            const u = w.mesh.material.uniforms;
            u.dim.value = w.dim;
            u.glow.value = w.glow;
            u.reveal.value = w.reveal;
            if (this.morph && isFocus) {
                const { w: mw, h: mh, unit, e, k } = this.morph, mix = THREE.MathUtils.lerp;
                w.mesh.scale.set(mix(w.w, mw, e), mix(w.h, mh, e), 1);
                u.size.value.set(w.mesh.scale.x, w.mesh.scale.y).divideScalar(mix(1, unit, e)); // corners keep the size they'll land with
                u.blend.value = k;
            }
        }

        this.laneMaterial.opacity = damp(this.laneMaterial.opacity, timeMode ? 0.07 : 0, 3, dt);

        // Your trail follows the works when the layout changes.
        for (const line of this.trail.children) {
            const { a, b } = line.userData;
            line.material.opacity = 0.22 * (1 - this.calm);
            const arr = line.geometry.attributes.instanceStart.data;
            arr.array.set([a.cur.x, a.cur.y, a.cur.z - 0.05, b.cur.x, b.cur.y, b.cur.z - 0.05]);
            arr.needsUpdate = true;
        }

        // Threads grow out from their source, then flow.
        const age = t - (this.threadBorn || 0);
        for (const line of this.threads.children) {
            const { delay, total, dashed } = line.userData;
            const g = Math.min(1, Math.max(0, (age - delay) / 0.55));
            line.geometry.instanceCount = Math.ceil(easeInOut(g) * total);
            if (dashed) line.material.dashOffset = -(t * 2.2) % 2; // dash + gap = 2
        }

        this.on.frame?.(t);
        this.renderer.render(this.scene, this.camera);
    }
}
