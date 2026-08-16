/**
 * AmbientDirector - autonomous "screensaver" mode.
 *
 * Drives the exact same machinery a real visitor's gaze/dwell would:
 * SceneManager for camera framing, RuptureSystem.triggerRupture() for the
 * connection + camera jump + thread + audio sting, and the same tooltip
 * show/hide the interactive path uses. No new visual or audio primitives —
 * just a timer standing in for a human dwelling.
 */

const LINGER_MS = 6000; // longer than the interactive ~3s dwell - contemplative, not confrontational
const SETTLE_POLL_MS = 200;

export class AmbientDirector {
    constructor({ sceneManager, ruptureSystem, imageObjects, onFocus, onUnfocus }) {
        this.sceneManager = sceneManager;
        this.ruptureSystem = ruptureSystem;
        this.imageObjects = imageObjects;
        this.onFocus = onFocus;   // (imageData) => void
        this.onUnfocus = onUnfocus; // (imageId) => void

        this.active = false;
        this.current = null;
        this._timer = null;
    }

    start() {
        if (this.active || this.imageObjects.length === 0) return;
        this.active = true;

        this.current = this._nearestPlane(this.sceneManager.camera.position);

        const controls = this.sceneManager.controls;
        if (controls) {
            controls.autoRotate = true;
            controls.autoRotateSpeed = 0.4;
        }

        this._settle();
    }

    stop() {
        if (!this.active) return;
        this.active = false;

        if (this._timer) clearTimeout(this._timer);
        this._timer = null;

        const controls = this.sceneManager.controls;
        if (controls) controls.autoRotate = false;

        if (this.current) {
            this.current.userData.isGazed = false;
            this.onUnfocus?.(this.current.userData.imageData?.id);
        }
        this.current = null;
    }

    /** Called by RuptureSystem's onRupture callback once a rupture has been triggered. */
    notifyRuptureResolved(destination) {
        if (!this.active || !destination) return;
        this.current = destination;
        this._waitForRuptureToSettle();
    }

    _settle() {
        if (!this.active || !this.current) return;

        this.current.userData.isGazed = true;
        this.onFocus?.(this.current.userData.imageData);

        this._timer = setTimeout(() => this._advance(), LINGER_MS);
    }

    _advance() {
        if (!this.active || !this.current) return;

        this.current.userData.isGazed = false;
        this.onUnfocus?.(this.current.userData.imageData?.id);

        // ponytail: no repeat-avoidance history — findConnectedImage() already
        // picks randomly among its top-3 similarity matches per hop, so a
        // strict back-and-forth between two near-duplicate works is possible
        // but not sticky. Add a short exclusion list here if that's ever
        // actually observed to be annoying during a long-running session.
        this.ruptureSystem.triggerRupture(this.current);
    }

    _waitForRuptureToSettle() {
        if (!this.active) return;
        if (this.ruptureSystem.isRupturing) {
            this._timer = setTimeout(() => this._waitForRuptureToSettle(), SETTLE_POLL_MS);
            return;
        }
        this._settle();
    }

    _nearestPlane(fromPosition) {
        let best = this.imageObjects[0];
        let bestDist = Infinity;
        for (const obj of this.imageObjects) {
            const d = obj.position.distanceToSquared(fromPosition);
            if (d < bestDist) {
                bestDist = d;
                best = obj;
            }
        }
        return best;
    }
}
