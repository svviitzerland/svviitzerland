import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/*
 * The hooded hacker, built from smooth primitives and toon materials.
 * Seated on an office chair facing +x, hands on a laptop keyboard.
 * Units are metres; the chair sits at the origin.
 */

const UP = new THREE.Vector3(0, 1, 0);

/**
 * A capsule stretched between two points, like a limb.
 * @param {THREE.Vector3} a
 * @param {THREE.Vector3} b
 * @param {number} r
 * @param {THREE.Material} mat
 */
function limb(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material) {
	const dir = new THREE.Vector3().subVectors(b, a);
	const mesh = new THREE.Mesh(
		new THREE.CapsuleGeometry(r, Math.max(0.001, dir.length()), 6, 14),
		mat,
	);
	mesh.position.copy(a).addScaledVector(dir, 0.5);
	mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
	return mesh;
}

/**
 * A limb that narrows from one end to the other, like a sleeve from the
 * shoulder to the wrist: one smooth surface, rounded at both ends.
 * @param {THREE.Vector3} a
 * @param {THREE.Vector3} b
 * @param {number} ra radius at a
 * @param {number} rb radius at b
 * @param {THREE.Material} mat
 */
function taper(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, mat: THREE.Material) {
	const dir = new THREE.Vector3().subVectors(b, a);
	const len = dir.length();
	// the straight side touches both end caps where they share a slope
	const phi = Math.asin((ra - rb) / len);
	const profile = [];
	for (let i = 0; i <= 8; i++) {
		const t = -Math.PI / 2 + ((phi + Math.PI / 2) * i) / 8;
		profile.push(new THREE.Vector2(Math.max(1e-4, ra * Math.cos(t)), ra * Math.sin(t)));
	}
	for (let i = 0; i <= 8; i++) {
		const t = phi + ((Math.PI / 2 - phi) * i) / 8;
		profile.push(new THREE.Vector2(Math.max(1e-4, rb * Math.cos(t)), len + rb * Math.sin(t)));
	}
	const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile, 16), mat);
	mesh.position.copy(a);
	mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
	return mesh;
}

/**
 * @param {number} r
 * @param {THREE.Material} mat
 * @param {[number, number, number]} pos
 * @param {[number, number, number]} [scale]
 */
function blob(
	r: number,
	mat: THREE.Material,
	pos: [number, number, number],
	scale: [number, number, number] = [1, 1, 1],
) {
	const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), mat);
	mesh.position.set(...pos);
	mesh.scale.set(...scale);
	return mesh;
}

/** @param {THREE.Texture} gradient toon ramp */
export function buildHacker(gradient: THREE.Texture) {
	/** @param {number} color */
	const toon = (color: number) => new THREE.MeshToonMaterial({ color, gradientMap: gradient });
	const m = {
		cloth: toon(0x51565c),
		clothDark: toon(0x3a3e43),
		pants: toon(0x2c2f33),
		skin: toon(0xa9a9a9),
		shoe: toon(0xdedede),
		sole: toon(0x2a2a2a),
		chair: toon(0x34373b),
		chairDark: toon(0x1f2124),
		midsole: toon(0xf2f2f2),
		lining: toon(0x2a2c30),
		metal: toon(0x8a8a8a),
		phones: toon(0x202225),
		hoodInside: new THREE.MeshToonMaterial({
			color: 0x2f3237,
			gradientMap: gradient,
			side: THREE.DoubleSide,
		}),
		void: new THREE.MeshBasicMaterial({ color: 0x030303 }),
		glow: new THREE.MeshBasicMaterial({ color: 0xffffff }),
	};
	const v = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) =>
		new THREE.Vector3(x, y, z);
	const root = new THREE.Group();

	// an ergonomic office chair: cushion, curved backrest, armrests, gas lift
	// and a five-star base on twin-wheel casters
	const chair = new THREE.Group();
	root.add(chair);
	/** @param {THREE.BufferGeometry} g @param {THREE.Material} mat @param {number[]} p */
	const part = (g: THREE.BufferGeometry, mat: THREE.Material, p: number[]) => {
		const mesh = new THREE.Mesh(g, mat);
		mesh.position.set(p[0], p[1], p[2]);
		chair.add(mesh);
		return mesh;
	};
	part(new RoundedBoxGeometry(0.46, 0.07, 0.48, 4, 0.03), m.chair, [-0.02, 0.47, 0]);
	part(new THREE.BoxGeometry(0.4, 0.02, 0.42), m.chairDark, [-0.02, 0.43, 0]);
	part(new THREE.BoxGeometry(0.14, 0.05, 0.12), m.chairDark, [-0.02, 0.4, 0]);
	part(new THREE.CylinderGeometry(0.03, 0.03, 0.18, 16), m.chairDark, [-0.02, 0.21, 0]);
	part(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 16), m.metal, [-0.02, 0.34, 0]);
	part(new THREE.CylinderGeometry(0.05, 0.055, 0.045, 18), m.chairDark, [-0.02, 0.1, 0]);
	// the backrest curves around the sitter and bulges at the lower back
	const backGeo = new RoundedBoxGeometry(0.05, 0.56, 0.46, 4, 0.022);
	const vp = backGeo.attributes.position;
	for (let i = 0; i < vp.count; i++) {
		const y = vp.getY(i);
		const z = vp.getZ(i);
		vp.setX(i, vp.getX(i) + 1.3 * z * z + 0.035 * Math.exp(-(((y + 0.12) / 0.1) ** 2)));
	}
	backGeo.computeVertexNormals();
	const backrest = part(backGeo, m.chair, [-0.25, 0.86, 0]);
	backrest.rotation.z = 0.12;
	// one continuous spine from the seat mechanism round into the backrest
	const spine = new THREE.CatmullRomCurve3([
		v(-0.02, 0.4, 0),
		v(-0.2, 0.405, 0),
		v(-0.27, 0.46, 0),
		v(-0.28, 0.58, 0),
		v(-0.27, 0.7, 0),
	]);
	chair.add(new THREE.Mesh(new THREE.TubeGeometry(spine, 40, 0.022, 10), m.chairDark));
	part(
		new RoundedBoxGeometry(0.03, 0.16, 0.12, 3, 0.01),
		m.chairDark,
		[-0.266, 0.68, 0],
	).rotation.z = 0.12;
	// armrests on L-shaped brackets bolted under the seat
	for (const z of [0.27, -0.27]) {
		const s = Math.sign(z);
		part(new THREE.BoxGeometry(0.09, 0.022, 0.12), m.chairDark, [-0.04, 0.428, s * 0.21]);
		part(new THREE.BoxGeometry(0.04, 0.24, 0.035), m.chairDark, [-0.04, 0.53, z]);
		part(new RoundedBoxGeometry(0.24, 0.03, 0.07, 3, 0.012), m.chair, [-0.04, 0.66, z]);
	}
	for (let i = 0; i < 5; i++) {
		const a = (i / 5) * Math.PI * 2 + 0.3;
		const cx = Math.cos(a);
		const cz = Math.sin(a);
		const arm = part(new THREE.BoxGeometry(0.28, 0.032, 0.045), m.metal, [
			-0.02 + cx * 0.15,
			0.088,
			cz * 0.15,
		]);
		arm.rotation.y = -a;
		arm.rotateZ(-0.08);
		// a caster: a little fork and two wheels
		part(new THREE.BoxGeometry(0.03, 0.035, 0.03), m.chairDark, [
			-0.02 + cx * 0.28,
			0.06,
			cz * 0.28,
		]);
		for (const side of [-1, 1]) {
			const wheel = part(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 14), m.chairDark, [
				-0.02 + cx * 0.28 - cz * side * 0.012,
				0.026,
				cz * 0.28 + cx * side * 0.012,
			]);
			wheel.rotation.set(Math.PI / 2, 0, 0);
			wheel.rotateOnWorldAxis(UP, -a + Math.PI / 2);
		}
	}

	// legs, cuffs and sneakers
	/** a sneaker's side profile, heel at the origin, toe toward +x */
	const upper = new THREE.Shape();
	upper.moveTo(0.0, 0.018);
	upper.quadraticCurveTo(-0.012, 0.05, 0.004, 0.086);
	upper.quadraticCurveTo(0.03, 0.094, 0.055, 0.08);
	upper.quadraticCurveTo(0.085, 0.074, 0.1, 0.09);
	upper.quadraticCurveTo(0.16, 0.074, 0.215, 0.054);
	upper.quadraticCurveTo(0.262, 0.042, 0.262, 0.018);
	upper.lineTo(0.0, 0.018);
	const sole = new THREE.Shape();
	sole.moveTo(-0.004, 0.0);
	sole.lineTo(0.258, 0.0);
	sole.quadraticCurveTo(0.276, 0.002, 0.272, 0.024);
	sole.lineTo(-0.01, 0.024);
	sole.quadraticCurveTo(-0.016, 0.01, -0.004, 0.0);
	const extrude = (
		/** @type {THREE.Shape} */ sh,
		/** @type {number} */ w,
		/** @type {number} */ bevel,
	) => {
		const g = new THREE.ExtrudeGeometry(sh, {
			depth: w,
			bevelEnabled: true,
			bevelSize: bevel,
			bevelThickness: bevel,
			bevelSegments: 3,
			curveSegments: 16,
		});
		g.translate(0, 0, -w / 2);
		return g;
	};
	const upperGeo = extrude(upper, 0.07, 0.014);
	const midGeo = extrude(sole, 0.088, 0.006);
	for (const z of [0.1, -0.1]) {
		const s = Math.sign(z);
		root.add(limb(v(0.04, 0.56, z), v(0.44, 0.57, z + s * 0.02), 0.075, m.pants));
		root.add(limb(v(0.44, 0.57, z + s * 0.02), v(0.465, 0.13, z + s * 0.03), 0.06, m.pants));
		const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 8, 20), m.pants);
		cuff.rotation.x = Math.PI / 2;
		cuff.position.set(0.465, 0.13, z + s * 0.03);
		root.add(cuff);
		const shoe = new THREE.Group();
		shoe.position.set(0.425, 0.0, z + s * 0.03);
		shoe.rotation.y = -s * 0.12;
		root.add(shoe);
		const top = new THREE.Mesh(upperGeo, m.shoe);
		const mid = new THREE.Mesh(midGeo, m.midsole);
		mid.position.y = 0.004;
		const out = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.006, 0.094), m.sole);
		out.position.set(0.13, 0.003, 0);
		shoe.add(top, mid, out);
		// the collar opening, a heel tab and laces across the top
		const collar = blob(0.03, m.lining, [0.035, 0.088, 0], [1.25, 0.35, 1.05]);
		const tab = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.04, 0.03), m.sole);
		tab.position.set(-0.012, 0.07, 0);
		tab.rotation.z = 0.25;
		shoe.add(collar, tab);
		for (let i = 0; i < 4; i++) {
			const lace = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.004, 0.05), m.lining);
			const x = 0.1 + i * 0.022;
			lace.position.set(x, 0.094 - i * 0.0075, 0);
			lace.rotation.z = -0.3;
			shoe.add(lace);
		}
	}

	// hoodie: a torso sitting fairly upright, wide shoulders, sleeves
	const torso = limb(v(0.02, 0.6, 0), v(0.1, 1.0, 0), 0.17, m.cloth);
	torso.scale.z = 1.32;
	root.add(torso);
	const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.022, 0.13, 0.27, 3, 0.01), m.clothDark);
	pocket.position.set(0.18, 0.72, 0);
	pocket.rotation.z = 0.2;
	root.add(pocket);
	// a ribbed band at the hem
	const hem = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.022, 10, 32), m.clothDark);
	hem.rotation.x = Math.PI / 2;
	hem.scale.set(1, 1.3, 1);
	hem.position.set(0.03, 0.6, 0);
	root.add(hem);
	const hands = [];
	// each arm hangs from a shoulder joint with an elbow joint inside it, so
	// the right one can come up off the keyboard and wave
	const shoulders = [];
	const elbows = [];
	for (const z of [0.17, -0.17]) {
		const s = Math.sign(z);
		// the joint sits just inside the torso, so the sleeve grows out of it
		// with only a soft rounded shoulder showing, not a ball
		const S = v(0.09, 0.96, z);
		const E = v(0.29, 0.74, z + s * 0.07);
		const W = v(0.64, 0.8, z * 0.73);
		root.add(blob(0.072, m.cloth, [S.x, S.y, S.z], [1.05, 0.85, 1]));
		const shoulder = new THREE.Group();
		shoulder.position.copy(S);
		root.add(shoulder);
		shoulder.add(taper(v(0, 0, 0), E.clone().sub(S), 0.07, 0.058, m.cloth));
		const elbow = new THREE.Group();
		elbow.position.copy(E).sub(S);
		shoulder.add(elbow);
		elbow.add(taper(v(0, 0, 0), W.clone().sub(E), 0.058, 0.046, m.cloth));
		const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.012, 8, 18), m.clothDark);
		cuff.position.copy(W).sub(E);
		cuff.rotation.y = Math.PI / 2;
		elbow.add(cuff);
		const hand = blob(0.045, m.skin, [0.7 - E.x, 0.79 - E.y, z * 0.71 - E.z], [1.45, 0.55, 1]);
		// where the hand rests, for the typing bob
		hand.userData.y = hand.position.y;
		hands.push(hand);
		elbow.add(hand);
		shoulders.push(shoulder);
		elbows.push(elbow);
	}

	// head on a neck pivot so it can look around
	const neck = v(0.13, 1.09, 0);
	const head = new THREE.Group();
	head.position.copy(neck);
	root.add(head);
	const hc = new THREE.Vector3(0.07, 0.16, 0); // head centre, relative to the neck
	// The hood is a shell open at the front, so the face sits inside it with
	// real depth: a thick soft rim round the opening with a slight peak at
	// the top, a point at the back, and the drape down over the shoulders.
	const HR = 0.165;
	const OPEN = 0.86; // how wide the opening is, as an angle from the front
	const hoodGeo = new THREE.SphereGeometry(HR, 44, 30, 0, Math.PI * 2, OPEN, Math.PI - OPEN);
	hoodGeo.rotateZ(-Math.PI / 2);
	const hood = new THREE.Mesh(hoodGeo, m.cloth);
	const lining = new THREE.Mesh(hoodGeo, m.hoodInside);
	for (const shell of [hood, lining]) {
		shell.position.copy(hc);
		shell.scale.set(1.04, 1.2, 0.94);
	}
	lining.scale.multiplyScalar(0.985);
	const point = blob(0.075, m.cloth, [hc.x - 0.085, hc.y + 0.1, 0], [1.1, 0.8, 0.9]);
	const drape = limb(v(hc.x - 0.08, hc.y - 0.02, 0), v(-0.04, -0.04, 0), 0.11, m.cloth);
	drape.scale.z = 1.25;
	head.add(hood, lining, point, drape);
	const ox = hc.x + HR * Math.cos(OPEN) * 1.04;
	const ry = HR * Math.sin(OPEN) * 1.2;
	const rz = HR * Math.sin(OPEN) * 0.94;
	const rimPath = new THREE.CatmullRomCurve3(
		Array.from({ length: 24 }, (_, i) => {
			const a = (i / 24) * Math.PI * 2;
			const up = Math.max(0, Math.cos(a));
			return new THREE.Vector3(
				ox + 0.01 * up ** 2,
				hc.y + Math.cos(a) * ry + 0.008 * up ** 6,
				Math.sin(a) * rz,
			);
		}),
		true,
	);
	const rim = new THREE.Mesh(new THREE.TubeGeometry(rimPath, 72, 0.015, 10, true), m.clothDark);
	head.add(rim);
	// the seam running over the top of the hood, front to back
	const seam = new THREE.Mesh(
		new THREE.TorusGeometry(HR * 1.2 + 0.002, 0.005, 6, 40, Math.PI * 0.62),
		m.clothDark,
	);
	seam.position.copy(hc);
	seam.scale.set(1.04 / 1.2, 1, 1);
	seam.rotation.z = Math.PI * 0.3;
	head.add(seam);

	// the face: darkness filling the whole opening, its edge tucked under the
	// rim, and two eyes catching the screen light
	const faceGeo = new THREE.CircleGeometry(1, 48);
	faceGeo.rotateY(Math.PI / 2);
	const face = new THREE.Mesh(faceGeo, m.void);
	face.position.set(ox - 0.006, hc.y, 0);
	face.scale.set(1, ry + 0.008, rz + 0.008);
	const eyes = new THREE.Group();
	for (const z of [0.034, -0.034]) {
		const eye = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.016, 4, 10), m.glow);
		eye.position.set(ox - 0.003, hc.y + 0.012, z * 1.2);
		eye.rotation.x = Math.PI / 2 + Math.sign(z) * 0.14;
		eyes.add(eye);
	}
	// happy eyes, ^ ^, for saying hello
	const smile = new THREE.Group();
	smile.visible = false;
	for (const z of [0.034, -0.034]) {
		const c = v(ox - 0.002, hc.y + 0.01, z * 1.2);
		const peak = c.clone().add(v(0, 0.009, 0));
		smile.add(
			limb(c.clone().add(v(0, -0.006, -0.013)), peak, 0.0055, m.glow),
			limb(c.clone().add(v(0, -0.006, 0.013)), peak, 0.0055, m.glow),
		);
	}
	head.add(face, eyes, smile);

	// drawstrings
	// hanging from the bottom of the hood opening down onto the chest
	for (const z of [0.04, -0.04]) {
		const from = v(ox - 0.004, hc.y - ry - 0.012, z);
		const to = v(ox - 0.02, hc.y - ry - 0.14, z * 1.1);
		const str = limb(from, to, 0.0035, m.shoe);
		const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.022, 8), m.metal);
		tip.position.copy(to).add(v(-0.001, -0.012, 0));
		head.add(str, tip);
	}

	// headphones over the hood
	const band = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.014, 8, 32, Math.PI), m.phones);
	band.position.set(hc.x - 0.01, hc.y, 0);
	band.rotation.y = Math.PI / 2;
	head.add(band);
	for (const z of [0.172, -0.172]) {
		const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.045, 24), m.phones);
		cup.position.set(hc.x - 0.01, hc.y - 0.005, z);
		cup.rotation.x = Math.PI / 2;
		const ring = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.008, 6, 24), m.metal);
		ring.position.copy(cup.position);
		ring.position.z += Math.sign(z) * 0.024;
		head.add(cup, ring);
	}

	return {
		root,
		head,
		eyes,
		smile,
		hands,
		/** the right arm's joints (index 0), and the left's */
		shoulders,
		elbows,
		torso,
		/** world position of the head centre, for look-at maths */
		headCentre: new THREE.Vector3().copy(neck).add(hc),
	};
}
