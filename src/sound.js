// A low drone that never resolves, a soft tone when a work is touched (older is
// lower), and a rushing sweep when you travel. Off until the visitor turns it on.

export class Sound {
    constructor() {
        this.ctx = null;
        this.on = false;
    }

    start() {
        if (this.ctx) return;
        const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
        this.master = ctx.createGain();
        this.master.gain.value = 0;
        this.master.connect(ctx.destination);

        // Shimmer bus: short feedback delay for the tones.
        this.delay = ctx.createDelay(1);
        this.delay.delayTime.value = 0.32;
        const fb = ctx.createGain();
        fb.gain.value = 0.38;
        this.delay.connect(fb).connect(this.delay);
        this.delay.connect(this.master);

        // Drone: two detuned low voices plus breathy noise, under a slowly wandering filter.
        this.droneFilter = ctx.createBiquadFilter();
        this.droneFilter.type = 'lowpass';
        this.droneFilter.frequency.value = 320;
        this.droneFilter.Q.value = 3;
        const droneGain = ctx.createGain();
        droneGain.gain.value = 0.5;
        this.droneFilter.connect(droneGain).connect(this.master);
        for (const [f, type, g] of [[55, 'sine', 0.5], [82.6, 'triangle', 0.16], [110.3, 'sine', 0.12]]) {
            const o = ctx.createOscillator();
            o.type = type;
            o.frequency.value = f;
            const og = ctx.createGain();
            og.gain.value = g;
            o.connect(og).connect(this.droneFilter);
            o.start();
        }
        const noise = ctx.createBufferSource();
        noise.buffer = this.noiseBuffer(4);
        noise.loop = true;
        const nf = ctx.createBiquadFilter();
        nf.type = 'bandpass';
        nf.frequency.value = 500;
        nf.Q.value = 0.7;
        const ng = ctx.createGain();
        ng.gain.value = 0.05;
        noise.connect(nf).connect(ng).connect(this.droneFilter);
        noise.start();
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.05;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = 140;
        lfo.connect(lfoGain).connect(this.droneFilter.frequency);
        lfo.start();
    }

    noiseBuffer(seconds) {
        const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * seconds, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
        return buf;
    }

    setOn(on) {
        this.on = on;
        if (on) this.start();
        if (!this.ctx) return;
        if (on) this.ctx.resume();
        const g = this.master.gain;
        g.cancelScheduledValues(this.ctx.currentTime);
        g.setTargetAtTime(on ? 0.22 : 0, this.ctx.currentTime, 0.6);
    }

    /** A soft tone pitched by age: deep time is low, the recent past is high. */
    touch(t01) {
        if (!this.on) return;
        const ctx = this.ctx, now = ctx.currentTime;
        const scale = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
        const semis = scale[Math.round(t01 * (scale.length - 1))];
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = 220 * Math.pow(2, semis / 12);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(0.06, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
        o.connect(g);
        g.connect(this.master);
        g.connect(this.delay);
        o.start(now);
        o.stop(now + 1.7);
        this.droneFilter.frequency.setTargetAtTime(380 + t01 * 300, now, 0.8);
    }

    /** A sweep the length of the flight, landing on a low bell. */
    travel(seconds) {
        if (!this.on) return;
        const ctx = this.ctx, now = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer(seconds + 0.5);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 2.5;
        bp.frequency.setValueAtTime(180, now);
        bp.frequency.exponentialRampToValueAtTime(1800, now + seconds * 0.5);
        bp.frequency.exponentialRampToValueAtTime(220, now + seconds);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(0.5, now + seconds * 0.5);
        g.gain.linearRampToValueAtTime(0, now + seconds);
        src.connect(bp).connect(g).connect(this.master);
        src.start(now);
        for (const [f, a] of [[110, 0.09], [164.8, 0.05], [329.6, 0.02]]) {
            const o = ctx.createOscillator();
            o.frequency.value = f;
            const og = ctx.createGain();
            og.gain.setValueAtTime(0, now + seconds - 0.05);
            og.gain.linearRampToValueAtTime(a, now + seconds);
            og.gain.exponentialRampToValueAtTime(0.0001, now + seconds + 3.5);
            o.connect(og);
            og.connect(this.master);
            og.connect(this.delay);
            o.start(now + seconds - 0.05);
            o.stop(now + seconds + 3.6);
        }
    }
}
