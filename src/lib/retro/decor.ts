import * as THREE from "three";

type Toon = (color: number) => THREE.MeshToonMaterial;

import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { TessellateModifier } from "three/examples/jsm/modifiers/TessellateModifier.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FONT, painted, wrap } from "./textures";

/*
 * Small things that make the room lived in: die-cast cars, trophies,
 * framed certificates, plants, a record player, a rubber duck. Each builder
 * returns a group sitting on its own origin, its front toward +z, ready to
 * be placed on a shelf or the floor.
 */

/** @typedef {(color: number) => THREE.MeshToonMaterial} Toon */

/**
 * A die-cast car, about 1:64: a low body, a glass cabin, fat wheels.
 * It points along x.
 * @param {Toon} toon
 * @param {number} color
 * @param {number} [seed] varies the shape a little
 */
export function car(toon: Toon, color: number, seed: number = 0) {
	const g = new THREE.Group();
	const paint = toon(color);
	const long = 0.075 + (seed % 3) * 0.006;
	const body = new THREE.Mesh(new RoundedBoxGeometry(long, 0.014, 0.032, 2, 0.005), paint);
	body.position.y = 0.014;
	const cabin = new THREE.Mesh(
		new RoundedBoxGeometry(long * (seed % 2 ? 0.42 : 0.5), 0.012, 0.027, 2, 0.004),
		toon(0x1c1c22),
	);
	cabin.position.set(-long * 0.06, 0.026, 0);
	g.add(body, cabin);
	// a stripe down the bonnet
	const stripe = new THREE.Mesh(new THREE.BoxGeometry(long * 0.36, 0.002, 0.008), toon(0xf2f2f2));
	stripe.position.set(long * 0.28, 0.0215, 0);
	g.add(stripe);
	const tyre = toon(0x111111);
	const wheel = new THREE.CylinderGeometry(0.0085, 0.0085, 0.007, 12);
	for (const x of [-long * 0.32, long * 0.32])
		for (const z of [-0.0165, 0.0165]) {
			const w = new THREE.Mesh(wheel, tyre);
			w.rotation.x = Math.PI / 2;
			w.position.set(x, 0.0085, z);
			g.add(w);
		}
	return g;
}

/**
 * A car still in its blister pack on a card, standing up.
 * @param {Toon} toon
 * @param {number} color
 */
export function boxedCar(toon: Toon, color: number) {
	const g = new THREE.Group();
	const card = new THREE.Mesh(
		new THREE.PlaneGeometry(0.11, 0.15),
		new THREE.MeshBasicMaterial({ map: painted(220, 300, cardArt).texture }),
	);
	card.position.y = 0.075;
	g.add(card);
	const bubble = new THREE.Mesh(
		new RoundedBoxGeometry(0.095, 0.06, 0.03, 2, 0.008),
		new THREE.MeshToonMaterial({
			color: 0xffffff,
			transparent: true,
			opacity: 0.35,
		}),
	);
	bubble.position.set(0, 0.055, 0.016);
	g.add(bubble);
	const inside = car(toon, color, 1);
	inside.scale.setScalar(0.95);
	inside.position.set(0, 0.04, 0.016);
	g.add(inside);
	return g;
}

/** @type {import('./textures').Painter} */
function cardArt(ctx, w, h) {
	const sky = ctx.createLinearGradient(0, 0, 0, h);
	sky.addColorStop(0, "#1f4fbf");
	sky.addColorStop(1, "#0d2a73");
	ctx.fillStyle = sky;
	ctx.fillRect(0, 0, w, h);
	// a flame across the top, the way collector cards have
	ctx.fillStyle = "#ff5a1f";
	ctx.beginPath();
	ctx.moveTo(0, 30);
	for (let x = 0; x <= w; x += 22) ctx.quadraticCurveTo(x + 11, 4, x + 22, 30);
	ctx.lineTo(w, 82);
	ctx.lineTo(0, 82);
	ctx.fill();
	ctx.fillStyle = "#fff";
	ctx.font = `800 34px ${FONT.sans}`;
	ctx.textAlign = "center";
	ctx.fillText("DIE-CAST", w / 2, 66);
	ctx.font = `400 18px ${FONT.pixel}`;
	ctx.fillText("1:64 · COLLECTOR", w / 2, h - 22);
	ctx.textAlign = "left";
}

/**
 * A trophy cup on a plinth.
 * @param {Toon} toon
 * @param {number} height
 */
export function trophy(toon: Toon, height: number = 0.22) {
	const g = new THREE.Group();
	const gold = toon(0xd9b44a);
	const s = height / 0.22;
	const plinth = new THREE.Mesh(
		new THREE.BoxGeometry(0.07 * s, 0.035 * s, 0.07 * s),
		toon(0x1e1e1e),
	);
	plinth.position.y = 0.0175 * s;
	g.add(plinth);
	const profile = [
		[0.0, 0.035],
		[0.022, 0.035],
		[0.02, 0.045],
		[0.007, 0.06],
		[0.007, 0.1],
		[0.012, 0.11],
		[0.03, 0.13],
		[0.042, 0.17],
		[0.046, 0.22],
	].map(([r, y]) => new THREE.Vector2(r * s, y * s));
	const cup = new THREE.Mesh(new THREE.LatheGeometry(profile, 24), gold);
	cup.material.side = THREE.DoubleSide;
	g.add(cup);
	for (const side of [-1, 1]) {
		const handle = new THREE.Mesh(
			new THREE.TorusGeometry(0.018 * s, 0.0035 * s, 6, 14, Math.PI),
			gold,
		);
		handle.position.set(side * 0.042 * s, 0.18 * s, 0);
		handle.rotation.z = side > 0 ? -Math.PI / 2 : Math.PI / 2;
		g.add(handle);
	}
	return g;
}

/**
 * A framed certificate. Its title reads as a headline and an event,
 * split at " - " when it has one.
 * @param {Toon} toon
 * @param {{ title: string, date?: string }} award
 * @param {number} w frame width
 * @param {number} h frame height
 */
export function certificate(
	toon: Toon,
	award: { title: string; date?: string },
	w: number = 0.36,
	h: number = 0.27,
) {
	const g = new THREE.Group();
	const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), toon(0x1a1a1a));
	g.add(frame);
	const face = new THREE.Mesh(
		new THREE.PlaneGeometry(w - 0.04, h - 0.04),
		new THREE.MeshBasicMaterial({
			map: painted(560, Math.round((560 * (h - 0.04)) / (w - 0.04)), certArt(award)).texture,
			color: new THREE.Color(0.94, 0.94, 0.94),
		}),
	);
	face.position.z = 0.0105;
	g.add(face);
	return { group: g, face };
}

/** @param {{ title: string, date?: string }} award */
function certArt(award: { title: string; date?: string }) {
	/** @type {import('./textures').Painter} */
	return (ctx, w, h) => {
		ctx.fillStyle = "#f4f1e8";
		ctx.fillRect(0, 0, w, h);
		ctx.strokeStyle = "#2a2a2a";
		ctx.lineWidth = 4;
		ctx.strokeRect(14, 14, w - 28, h - 28);
		ctx.lineWidth = 1.5;
		ctx.strokeRect(24, 24, w - 48, h - 48);
		const [head, ...rest] = award.title.split(" - ");
		const event = rest.join(" - ");
		ctx.fillStyle = "#555";
		ctx.textAlign = "center";
		ctx.font = `400 20px ${FONT.pixel}`;
		ctx.fillText(event ? "CERTIFICATE OF ACHIEVEMENT" : "CERTIFIED", w / 2, 66);
		ctx.fillStyle = "#151515";
		ctx.font = `800 ${event ? 44 : 50}px ${FONT.sans}`;
		ctx.fillText(head.toUpperCase(), w / 2, event ? 128 : 150, w - 80);
		if (event) {
			ctx.font = `600 25px ${FONT.sans}`;
			wrap(ctx, event, w - 110, 3).forEach((l, i) => ctx.fillText(l, w / 2, 176 + i * 31));
		}
		ctx.fillStyle = "#555";
		ctx.font = `400 20px ${FONT.mono}`;
		if (award.date) ctx.fillText(award.date.toUpperCase(), w / 2, h - 44);
		// a gold seal
		ctx.fillStyle = "#c9a23c";
		ctx.beginPath();
		ctx.arc(w - 76, h - 70, 26, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = "#e9cf7a";
		ctx.beginPath();
		ctx.arc(w - 76, h - 70, 15, 0, Math.PI * 2);
		ctx.fill();
		ctx.textAlign = "left";
	};
}

/**
 * A pot of pothos with vines trailing over the edge of its shelf.
 * @param {Toon} toon
 * @param {THREE.Material} leafMat
 * @param {number} drop how far the vines hang below the pot
 */
export function pothos(toon: Toon, leafMat: THREE.Material, drop: number = 0.35) {
	const g = new THREE.Group();
	const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.09, 18), toon(0xe6e1d8));
	pot.position.y = 0.045;
	g.add(pot);
	const leaf = new THREE.SphereGeometry(0.028, 8, 6);
	/** @param {THREE.Vector3} at @param {number} turn */
	const addLeaf = (at: THREE.Vector3, turn: number) => {
		const l = new THREE.Mesh(leaf, leafMat);
		l.scale.set(1, 0.22, 0.8);
		l.position.copy(at);
		l.rotation.set(0.6, turn, 0.4);
		g.add(l);
	};
	for (let i = 0; i < 9; i++) {
		const a = (i / 9) * Math.PI * 2;
		addLeaf(new THREE.Vector3(Math.cos(a) * 0.045, 0.1 + (i % 3) * 0.015, Math.sin(a) * 0.045), a);
	}
	// vines: out over the front of the shelf, then down
	const stem = toon(0x3a3a3a);
	[
		[-0.03, 1],
		[0.02, 0.75],
		[0.06, 0.55],
	].forEach(([x, k], n) => {
		const pts = [
			new THREE.Vector3(x, 0.09, 0.03),
			new THREE.Vector3(x * 1.5, 0.07, 0.1),
			new THREE.Vector3(x * 2, -0.02, 0.15),
			new THREE.Vector3(x * 2.2 + 0.01, -drop * k, 0.15),
		];
		const curve = new THREE.CatmullRomCurve3(pts);
		g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0025, 4), stem));
		for (let t = 0.2; t < 1; t += 0.11) addLeaf(curve.getPoint(t), t * 9 + n);
	});
	return g;
}

/**
 * The monstera's leaves, each as [heading, reach, height, pitch, size]:
 * heading round y (0 toward +x, the room; negative toward -z), how far out
 * and how high its stalk ends, how far the blade tips up (+) or down (-).
 * The pot stands in a corner with the wall behind it (-x), a bookshelf to
 * one side (-z) and the sideboard with the trophies to the other (+z), so
 * the leaves open toward the room, lean into the gap by the shelf, and the
 * ones at the back stand up along the wall; none reach over the sideboard.
 * @type {[number, number, number, number, number][]}
 */
const MONSTERA: [number, number, number, number, number][] = [
	[0.0, 0.17, 0.86, -0.35, 1.15],
	[-0.45, 0.2, 0.7, -0.55, 1.05],
	[-0.62, 0.15, 1.0, -0.2, 1.0],
	[-0.2, 0.08, 1.18, 0.15, 0.95],
	[0.05, 0.22, 0.6, -0.7, 0.9],
	[-0.7, 0.21, 0.62, -0.6, 0.85],
	[3.14, 0.04, 1.08, 1.05, 0.9],
	[-2.8, 0.05, 1.28, 1.15, 0.8],
	[-0.55, 0.04, 1.42, 0.85, 0.75],
];

/**
 * A big monstera in a floor pot, open toward +x.
 * @param {Toon} toon
 * @param {THREE.Material} leafMat
 */
export function monstera(toon: Toon, leafMat: THREE.Material) {
	const g = new THREE.Group();
	leafMat.side = THREE.DoubleSide;
	const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.36, 24), toon(0x2e2e2e));
	pot.position.y = 0.18;
	const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.01, 24), toon(0x1a1a1a));
	soil.position.y = 0.355;
	g.add(pot, soil);
	const stem = toon(0x4a4a4a);
	for (const [a, reach, h, pitch, size] of MONSTERA) {
		const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
		const foot = dir.clone().multiplyScalar(0.03).setY(0.35);
		const end = dir.clone().multiplyScalar(reach).setY(h);
		// a stalk that rises from the soil and arches out to its leaf
		const bend = dir
			.clone()
			.multiplyScalar(reach * 0.25)
			.setY(h + 0.06);
		const curve = new THREE.QuadraticBezierCurve3(foot, bend, end);
		g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.0065, 6), stem));
		const leaf = new THREE.Mesh(monsteraLeaf, leafMat);
		leaf.position.copy(end);
		leaf.rotation.set(pitch, -a - Math.PI / 2, 0, "YXZ");
		leaf.scale.setScalar(size);
		g.add(leaf);
	}
	return g;
}

// One monstera leaf, its stalk end at the origin and its tip along -z: a
// heart with two lobes at the base, split by long holes either side of the
// midrib, the halves curling down to the edges and the tip drooping.
const monsteraLeaf = (() => {
	const s = new THREE.Shape();
	s.moveTo(0, 0.02);
	s.bezierCurveTo(0.07, -0.06, 0.2, -0.03, 0.2, 0.12);
	s.bezierCurveTo(0.2, 0.25, 0.09, 0.34, 0, 0.38);
	s.bezierCurveTo(-0.09, 0.34, -0.2, 0.25, -0.2, 0.12);
	s.bezierCurveTo(-0.2, -0.03, -0.07, -0.06, 0, 0.02);
	for (const side of [-1, 1])
		for (let k = 0; k < 4; k++) {
			// each hole runs out along a vein, toward the edge and the tip
			const y = 0.05 + k * 0.065;
			const reach = 0.17 - Math.abs(k - 1.2) * 0.025;
			const hole = new THREE.Path();
			hole.moveTo(side * 0.04, y);
			hole.quadraticCurveTo(side * (reach - 0.02), y + 0.01, side * reach, y + 0.04);
			hole.quadraticCurveTo(side * (reach - 0.03), y + 0.035, side * 0.04, y + 0.012);
			s.holes.push(hole);
		}
	/** @type {THREE.BufferGeometry} */
	let geo: THREE.BufferGeometry = new THREE.ShapeGeometry(s, 8);
	// enough vertices inside the outline for the blade to curve smoothly
	geo = new TessellateModifier(0.06, 6).modify(geo);
	geo.deleteAttribute("normal");
	geo = mergeVertices(geo);
	const p = geo.attributes.position;
	for (let i = 0; i < p.count; i++) {
		const x = p.getX(i);
		const y = p.getY(i);
		p.setZ(i, -0.9 * x * x - 0.55 * Math.max(0, y) ** 2);
	}
	geo.rotateX(-Math.PI / 2);
	geo.computeVertexNormals();
	return geo;
})();

/**
 * A record player with a record on. The record (and its label, which
 * reads `title`) turns as one: spin `record` round y.
 * @param {Toon} toon
 * @param {string} title
 */
export function recordPlayer(toon: Toon, title: string) {
	const g = new THREE.Group();
	const base = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.08, 0.34, 2, 0.01), toon(0x8a6a4a));
	base.position.y = 0.04;
	g.add(base);
	const platter = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.012, 32), toon(0x3a3a3a));
	platter.position.set(-0.04, 0.086, 0);
	const record = new THREE.Mesh(
		new THREE.CylinderGeometry(0.135, 0.135, 0.004, 40),
		toon(0x101010),
	);
	record.position.set(-0.04, 0.094, 0);
	// grooves catch the light in rings
	for (const r of [0.06, 0.08, 0.1, 0.12]) {
		const groove = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.002, 48), toon(0x2a2a2a));
		groove.rotation.x = -Math.PI / 2;
		groove.position.y = 0.0025;
		record.add(groove);
	}
	const labelArt = painted(256, 256, (ctx, w, h) => {
		ctx.fillStyle = "#c0392b";
		ctx.fillRect(0, 0, w, h);
		ctx.fillStyle = "#f4f1e8";
		ctx.textAlign = "center";
		ctx.font = `800 40px ${FONT.sans}`;
		ctx.fillText(title.toUpperCase(), w / 2, h / 2 - 22);
		ctx.font = `400 20px ${FONT.pixel}`;
		ctx.fillText("SIDE A · 33⅓", w / 2, h / 2 + 52);
		ctx.beginPath();
		ctx.arc(w / 2, h / 2 + 8, 9, 0, Math.PI * 2);
		ctx.fillStyle = "#101010";
		ctx.fill();
		ctx.textAlign = "left";
	});
	const label = new THREE.Mesh(
		new THREE.CircleGeometry(0.042, 32),
		new THREE.MeshBasicMaterial({ map: labelArt.texture }),
	);
	label.rotation.x = -Math.PI / 2;
	label.position.y = 0.0028;
	record.add(label);
	g.add(platter, record);
	const arm = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.2), toon(0xcfcfcf));
	arm.position.set(0.15, 0.11, 0.02);
	arm.rotation.y = 0.35;
	const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 12), toon(0x2a2a2a));
	pivot.position.set(0.16, 0.095, -0.1);
	g.add(arm, pivot);
	return { group: g, record };
}

/**
 * A rubber duck, for debugging.
 * @param {Toon} toon
 */
export function duck(toon: Toon) {
	const g = new THREE.Group();
	const yellow = toon(0xf5c518);
	const body = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 10), yellow);
	body.scale.set(1.25, 0.85, 1);
	body.position.y = 0.03;
	const head = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 10), yellow);
	head.position.set(0.022, 0.07, 0);
	const beak = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.022, 8), toon(0xff7a1a));
	beak.rotation.z = -Math.PI / 2;
	beak.position.set(0.048, 0.067, 0);
	const tail = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.03, 8), yellow);
	tail.rotation.z = Math.PI / 2.6;
	tail.position.set(-0.045, 0.045, 0);
	g.add(body, head, beak, tail);
	for (const z of [-0.012, 0.012]) {
		const eye = new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 4), toon(0x111111));
		eye.position.set(0.035, 0.077, z);
		g.add(eye);
	}
	return g;
}

/**
 * A Rubik's cube, half solved.
 * @param {Toon} toon
 */
export function cube(toon: Toon) {
	const g = new THREE.Group();
	const core = new THREE.Mesh(new THREE.BoxGeometry(0.057, 0.057, 0.057), toon(0x111111));
	core.position.y = 0.0285;
	g.add(core);
	const colours = [0xd62828, 0x2a6fdb, 0xf2f2f2, 0xf5c518, 0x2e9e4f, 0xf28c28].map(toon);
	const sticker = new THREE.BoxGeometry(0.016, 0.016, 0.002);
	// the three faces you can see: front (+z), top (+y), right (+x)
	/** @type {[THREE.Vector3, THREE.Euler][]} */
	const faces: [THREE.Vector3, THREE.Euler][] = [
		[new THREE.Vector3(0, 0.0285, 0.0291), new THREE.Euler(0, 0, 0)],
		[new THREE.Vector3(0, 0.0576, 0), new THREE.Euler(-Math.PI / 2, 0, 0)],
		[new THREE.Vector3(0.0291, 0.0285, 0), new THREE.Euler(0, Math.PI / 2, 0)],
	];
	faces.forEach(([at, turn], f) => {
		for (let i = 0; i < 9; i++) {
			const s = new THREE.Mesh(sticker, colours[(f * 2 + ((i * 7 + f) % 4 === 0 ? 3 : 0)) % 6]);
			const u = ((i % 3) - 1) * 0.0185;
			const v = (Math.floor(i / 3) - 1) * 0.0185;
			const local = new THREE.Vector3(u, v, 0).applyEuler(turn);
			s.position.copy(at).add(local);
			s.rotation.copy(turn);
			g.add(s);
		}
	});
	return g;
}

/**
 * Nim, the little cloud in a hard hat who guides you through Nimbus: a few
 * soft puffs, two stubby arms, round eyes and a smile. Faces +z, and is
 * about 15 cm across with its middle at the origin.
 * @param {Toon} toon
 */
export function nim(toon: Toon) {
	const g = new THREE.Group();
	const k = 0.0022;
	// a cloud stays bright whichever way the light falls
	const puff = toon(0xf2f2f2);
	puff.emissive.setHex(0x5a5a5a);
	const hat = toon(0xdd9e36);
	const ink = toon(0x151515);
	/** @param {number} r @param {number} x @param {number} y @param {number} [z] @param {THREE.Material} [m] */
	const ball = (r: number, x: number, y: number, z: number = 0, m: THREE.Material = puff) => {
		const mesh = new THREE.Mesh(new THREE.SphereGeometry(r * k, 20, 14), m);
		mesh.position.set(x * k, y * k, z * k);
		g.add(mesh);
		return mesh;
	};
	const body = ball(20, 0, 0);
	body.scale.set(33 / 20, 19 / 20, 22 / 20);
	ball(15, -17, 8);
	ball(20, 0, 17).scale.z = 0.95;
	ball(15, 17, 8);
	ball(6.5, -33, -3, 4);
	ball(6.5, 33, -3, 4);
	// the hard hat: a dome with a brim, worn a little forward
	const dome = new THREE.Mesh(
		new THREE.SphereGeometry(16 * k, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
		hat,
	);
	dome.scale.set(1, 0.9, 1);
	dome.position.set(0, 27 * k, 2 * k);
	const brim = new THREE.Mesh(new THREE.CylinderGeometry(19 * k, 19 * k, 2.2 * k, 24), hat);
	brim.position.set(0, 27 * k, 4 * k);
	const ridge = new THREE.Mesh(new THREE.BoxGeometry(4 * k, 3 * k, 30 * k), hat);
	ridge.position.set(0, 41 * k, 2 * k);
	g.add(dome, brim, ridge);
	for (const x of [-8, 8]) ball(2.8, x, 6, 20.5, ink).scale.z = 0.5;
	const smile = new THREE.Mesh(new THREE.TorusGeometry(4.5 * k, 1.5 * k, 8, 16, Math.PI), ink);
	smile.rotation.z = Math.PI;
	smile.scale.z = 0.5;
	smile.position.set(0, -1 * k, 21 * k);
	g.add(smile);
	return { group: g, body };
}
