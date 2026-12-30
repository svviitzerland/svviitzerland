import * as THREE from "three";

export type PathShot = { enter?: number[]; exit?: number[] };
export type Place = (i: number, pos: THREE.Vector3, look: THREE.Vector3) => void;

/*
 * The camera's flight from one shot to the next. Each hop is a cubic Bézier:
 * the camera backs away from the board it leaves along its line of sight,
 * cranes up a little, swings across the room and pushes in on the next board
 * along that board's line of sight. Heading and pitch follow a curve that
 * starts and ends more gently than the move itself, so the camera first
 * pulls back, then turns, then settles.
 */

/** how high the camera cranes up mid-flight on long hops */
const CRANE = 0.14;

/** @param {number} t 0..1 */
export const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** @param {number} a */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * @typedef {{ enter?: number[], exit?: number[] }} PathShot `enter` / `exit`: where the camera swings in from or out to, when not straight along its line of sight
 * @typedef {(i: number, pos: THREE.Vector3, look: THREE.Vector3) => void} Place fills in shot i's current position and target
 */

/** @param {PathShot[]} shots */
export function createPath(shots: PathShot[]) {
	const enter = shots.map((s) => (s.enter ? new THREE.Vector3().fromArray(s.enter) : null));
	const exit = shots.map((s) => (s.exit ? new THREE.Vector3().fromArray(s.exit) : null));
	const pa = new THREE.Vector3();
	const pb = new THREE.Vector3();
	const la = new THREE.Vector3();
	const lb = new THREE.Vector3();
	const da = new THREE.Vector3();
	const db = new THREE.Vector3();
	const h1 = new THREE.Vector3();
	const h2 = new THREE.Vector3();

	return {
		/**
		 * Where the camera is at a continuous shot index, and which way it looks.
		 * @param {number} s 0 .. shots.length - 1
		 * @param {Place} place
		 * @param {THREE.Vector3} pos out: camera position
		 * @param {THREE.Vector3} dir out: unit view direction
		 * @returns {number} eased progress of the turn, 0..1, for blending other values
		 */
		at(s: number, place: Place, pos: THREE.Vector3, dir: THREE.Vector3) {
			const last = shots.length - 1;
			const i = Math.max(0, Math.min(last, Math.floor(s)));
			const j = Math.min(last, i + 1);
			const u = Math.max(0, Math.min(1, s - i));
			place(i, pa, la);
			if (i === j || u === 0) {
				pos.copy(pa);
				dir.copy(la).sub(pa).normalize();
				return 0;
			}
			place(j, pb, lb);
			da.copy(la).sub(pa).normalize();
			db.copy(lb).sub(pb).normalize();
			const dist = pa.distanceTo(pb);
			const reach = THREE.MathUtils.clamp(dist * 0.38, 0.2, 0.9);
			const out = exit[i];
			if (out) h1.copy(out);
			else h1.copy(pa).addScaledVector(da, -reach);
			const into = enter[j];
			if (into) h2.copy(into);
			else h2.copy(pb).addScaledVector(db, -reach);

			// position on the Bézier, lifted a little in the middle of long hops
			const v = 1 - u;
			pos
				.copy(pa)
				.multiplyScalar(v * v * v)
				.addScaledVector(h1, 3 * v * v * u)
				.addScaledVector(h2, 3 * v * u * u)
				.addScaledVector(pb, u * u * u);
			pos.y += CRANE * Math.sin(Math.PI * u) * Math.min(1, dist / 2.5);

			// heading and pitch; a half turn sweeps past the walls, never through
			// the open side of the room (+z), where there is nothing to see
			const yawA = Math.atan2(da.x, da.z);
			const yawB = Math.atan2(db.x, db.z);
			let turn = wrap(yawB - yawA);
			if (Math.abs(turn) > 2.4) {
				const other = turn - Math.sign(turn) * Math.PI * 2;
				if (Math.cos(yawA + other / 2) < Math.cos(yawA + turn / 2)) turn = other;
			}
			const k = smoother(u);
			const yaw = yawA + turn * k;
			const pitch = Math.asin(da.y) + (Math.asin(db.y) - Math.asin(da.y)) * k;
			dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
			return k;
		},
	};
}
