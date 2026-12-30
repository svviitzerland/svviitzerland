import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import * as decor from "./decor";
import { cork, FONT, painted, planks, wrap } from "./textures";
import { buildWorkshop } from "./workshop";

export type Project = {
	name: string;
	date: string;
	endDate?: string;
	summary: string;
	stackList: string[];
};
export type Job = {
	company: string;
	position: string;
	startDate: string;
	endDate: string;
};
export type Post = {
	slug: string;
	meta: { title: string; date: string; description?: string; tags?: string[] };
};
export type Book = { title: string; author?: string; status?: string };
export type RoomContent = {
	projects: Project[];
	work: Job[];
	talks: { title: string; event: string; date: string }[];
	toolbox: [string, string[]][];
	posts: Post[];
	highlights: { title: string; detail: string }[];
	email: string;
	socials: { network: string; username: string; url: string }[];
	books: Book[];
	spotify?: string | null;
	awards: { title: string; date?: string; cert?: boolean }[];
};
export type Pickable = {
	mesh: THREE.Object3D;
	kind: "project" | "post" | "tool" | "nimbus" | "screen" | "book" | "award" | "vinyl";
	index: number;
	name?: string;
	url?: string;
};
type Region = {
	id: string;
	x: number;
	y: number;
	w: number;
	h: number;
	url?: string;
};
type ScreenState = {
	typed?: string;
	hover?: string;
	copied?: boolean;
	narrow?: boolean;
};

/*
 * The hacker's room. The hacker sits at the origin facing +x toward the
 * front wall (x = WALL_X). The side wall runs along z = SIDE_Z. Every board
 * on the walls carries a piece of the portfolio.
 */

const WALL_X = 1.5;
/** the wall behind the hacker, where the bookshelf stands */
const BACK_X = -4.1;
/** width of the bookshelf */
export const SHELF_W = 2.0;
const SIDE_Z = -2.5;
/** the fourth wall, behind the bed, with the door out of the room */
export const BACK_Z = 4.0;
/** the doorway in it: x from x0 to x1, and its height */
const DOOR = { x0: -1.45, x1: -0.55, h: 2.05 };

/** the window in the front wall: its opening, z from z0 to z1, y from y0 to y1 */
export const WINDOW = { z0: 2.38, z1: 3.38, y0: 0.9, y1: 2.3 };

/** Board centres, used by the camera shots. */
export const SPOTS = {
	projects: new THREE.Vector3(WALL_X, 1.62, 0),
	nimbus: new THREE.Vector3(1.2, 1.25, 1.75),
	writing: new THREE.Vector3(-3.55, 0.5, 2.52),
	experience: new THREE.Vector3(0.35, 1.5, SIDE_Z),
	toolbox: new THREE.Vector3(-2.62, 1.42, SIDE_Z),
	badges: new THREE.Vector3(-0.79, 1.55, SIDE_Z),
	books: new THREE.Vector3(BACK_X, 1.34, -1.3),
	screen: new THREE.Vector3(1.0, 0.92, 0),
};

/**
 * @typedef {{ name: string, date: string, endDate?: string, summary: string, stackList: string[] }} Project
 * @typedef {{ company: string, position: string, startDate: string, endDate: string }} Job
 * @typedef {{ slug: string, meta: { title: string, date: string, description?: string, tags?: string[] } }} Post
 * @typedef {{
 *   projects: Project[], work: Job[], talks: { title: string, event: string, date: string }[],
 *   toolbox: [string, string[]][], posts: Post[], highlights: { title: string, detail: string }[],
 *   email: string, socials: { network: string, username: string, url: string }[],
 *   books: Book[], spotify?: string | null,
 *   awards: { title: string, date?: string, cert?: boolean }[]
 * }} RoomContent
 * @typedef {{ title: string, author?: string, status?: string }} Book
 * @typedef {{
 *   mesh: THREE.Object3D, kind: 'project' | 'post' | 'tool' | 'nimbus' | 'screen' | 'book' | 'award' | 'vinyl',
 *   index: number, name?: string, url?: string
 * }} Pickable
 * @typedef {{ id: string, x: number, y: number, w: number, h: number, url?: string }} Region
 * @typedef {{ typed?: string, hover?: string, copied?: boolean, narrow?: boolean }} ScreenState
 */

/** the laptop screen canvas; 1.6:1 like the screen itself */
const SCREEN_W = 1536;
const SCREEN_H = 960;

/**
 * @param {THREE.Texture} gradient
 * @param {RoomContent} content
 */
export function buildRoom(gradient: THREE.Texture, content: RoomContent) {
	/** @param {number} color */
	const toon = (color: number) => new THREE.MeshToonMaterial({ color, gradientMap: gradient });
	// boards and papers are lit evenly so their text stays readable
	/** @param {THREE.Texture} map */
	const paper = (map: THREE.Texture, k = 0.92) =>
		new THREE.MeshBasicMaterial({ map, color: new THREE.Color(k, k, k) });
	/** @param {THREE.Texture} map */
	const shaded = (map: THREE.Texture) => new THREE.MeshToonMaterial({ map, gradientMap: gradient });
	const mat = {
		wall: toon(0x6f6f6f),
		wallDark: toon(0x4e4e4e),
		wood: toon(0x7c7c7c),
		woodDark: toon(0x4a4a4a),
		metal: toon(0x9a9a9a),
		dark: toon(0x2a2a2a),
		frame: toon(0x1e1e1e),
		white: toon(0xe8e8e8),
		leaf: toon(0x6a6a6a),
		pin: toon(0xf0f0f0),
		glow: new THREE.MeshBasicMaterial({ color: 0xffffff }),
	};
	const group = new THREE.Group();
	/** @type {Pickable[]} */
	const pickables: Pickable[] = [];

	/**
	 * @param {number} w
	 * @param {number} h
	 * @param {number} d
	 * @param {THREE.Material} m
	 * @param {[number, number, number]} pos
	 * @param {THREE.Object3D} [parent]
	 */
	const box = (
		w: number,
		h: number,
		d: number,
		m: THREE.Material,
		pos: [number, number, number],
		parent: THREE.Object3D = group,
	) => {
		const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
		mesh.position.set(...pos);
		parent.add(mesh);
		return mesh;
	};

	// ------------------------------------------------------- shell
	const floorTex = painted(512, 512, planks).texture;
	floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
	floorTex.repeat.set(4, 4);
	const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), shaded(floorTex));
	floor.rotation.x = -Math.PI / 2;
	group.add(floor);
	const rug = new THREE.Mesh(new THREE.CircleGeometry(0.9, 40), mat.wallDark);
	rug.rotation.x = -Math.PI / 2;
	rug.position.set(0.1, 0.004, 0);
	group.add(rug);
	// the front wall, built round a window opening beside the Nimbus poster
	const W = WINDOW;
	const wallZ0 = -3.25;
	const wallZ1 = BACK_Z + 0.06;
	box(0.06, 3.2, W.z0 - wallZ0, mat.wall, [WALL_X + 0.03, 1.6, (wallZ0 + W.z0) / 2]);
	box(0.06, 3.2, wallZ1 - W.z1, mat.wall, [WALL_X + 0.03, 1.6, (W.z1 + wallZ1) / 2]);
	box(0.06, W.y0, W.z1 - W.z0, mat.wall, [WALL_X + 0.03, W.y0 / 2, (W.z0 + W.z1) / 2]);
	box(0.06, 3.2 - W.y1, W.z1 - W.z0, mat.wall, [
		WALL_X + 0.03,
		(W.y1 + 3.2) / 2,
		(W.z0 + W.z1) / 2,
	]);
	box(6, 3.2, 0.06, mat.wall, [-1.5, 1.6, SIDE_Z - 0.03]);
	box(0.02, 0.1, BACK_Z - SIDE_Z, mat.wallDark, [WALL_X - 0.01, 0.05, (SIDE_Z + BACK_Z) / 2]); // skirting
	box(6, 0.1, 0.02, mat.wallDark, [-1.5, 0.05, SIDE_Z + 0.01]);

	// the fourth wall closes the room behind the bed; the door in it leads out
	const DW = DOOR.x1 - DOOR.x0;
	box(DOOR.x0 - BACK_X, 3.2, 0.06, mat.wall, [(BACK_X + DOOR.x0) / 2, 1.6, BACK_Z + 0.03]);
	box(WALL_X - DOOR.x1, 3.2, 0.06, mat.wall, [(DOOR.x1 + WALL_X) / 2, 1.6, BACK_Z + 0.03]);
	box(DW, 3.2 - DOOR.h, 0.06, mat.wall, [
		(DOOR.x0 + DOOR.x1) / 2,
		(DOOR.h + 3.2) / 2,
		BACK_Z + 0.03,
	]);
	box(DOOR.x0 - BACK_X, 0.1, 0.02, mat.wallDark, [(BACK_X + DOOR.x0) / 2, 0.05, BACK_Z - 0.01]);
	box(WALL_X - DOOR.x1, 0.1, 0.02, mat.wallDark, [(DOOR.x1 + WALL_X) / 2, 0.05, BACK_Z - 0.01]);
	// the casing round the doorway
	const casing = toon(0xd6d6d6);
	for (const x of [DOOR.x0 - 0.035, DOOR.x1 + 0.035])
		box(0.07, DOOR.h + 0.07, 0.03, casing, [x, (DOOR.h + 0.07) / 2, BACK_Z - 0.015]);
	box(DW + 0.14, 0.07, 0.03, casing, [(DOOR.x0 + DOOR.x1) / 2, DOOR.h + 0.035, BACK_Z - 0.015]);
	// the door, shut: the room is all there is
	const door = new THREE.Group();
	door.position.set(DOOR.x0 + 0.01, 0, BACK_Z + 0.03);
	group.add(door);
	const leafW = DW - 0.02;
	const doorMat = toon(0xb4b4b4);
	box(leafW, DOOR.h - 0.01, 0.04, doorMat, [leafW / 2, (DOOR.h - 0.01) / 2, 0], door);
	// four raised panels on the inside face, the upper two taller
	for (const [y, h] of [
		[0.5, 0.62],
		[1.42, 0.92],
	])
		for (const x of [0.24, leafW - 0.24]) box(0.3, h, 0.012, casing, [x, y, -0.024], door);
	const knob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 10), mat.metal);
	knob.position.set(leafW - 0.08, 1.0, -0.065);
	const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 16), mat.metal);
	rose.rotation.x = Math.PI / 2;
	rose.position.set(leafW - 0.08, 1.0, -0.026);
	const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.04, 8), mat.metal);
	neck.rotation.x = Math.PI / 2;
	neck.position.set(leafW - 0.08, 1.0, -0.045);
	door.add(knob, rose, neck);
	// a sign hung on the handle
	const hanger = new THREE.Mesh(
		new THREE.PlaneGeometry(0.09, 0.2),
		paper(painted(180, 400, doorHanger).texture),
	);
	hanger.position.set(leafW - 0.08, 0.86, -0.07);
	hanger.rotation.set(0, Math.PI, -0.04);
	door.add(hanger);
	// a light switch beside the door
	box(0.075, 0.115, 0.012, mat.white, [DOOR.x1 + 0.22, 1.15, BACK_Z - 0.006]);
	box(0.02, 0.04, 0.012, casing, [DOOR.x1 + 0.22, 1.16, BACK_Z - 0.016]).rotation.x = 0.25;

	// ------------------------------------------------------- desk
	box(0.82, 0.04, 1.7, mat.wood, [1.02, 0.74, 0]);
	for (const [x, z] of [
		[0.66, 0.8],
		[0.66, -0.8],
		[1.38, 0.8],
		[1.38, -0.8],
	])
		box(0.04, 0.72, 0.04, mat.woodDark, [x, 0.36, z]);
	box(0.02, 0.3, 1.6, mat.woodDark, [1.4, 0.58, 0]); // modesty panel

	// laptop: a MacBook in midnight, thin bezels and a notch
	const mac = {
		body: toon(0x2c2f35),
		well: toon(0x17181c),
		key: toon(0x0c0d0f),
		pad: toon(0x383b42),
		glass: new THREE.MeshBasicMaterial({ color: 0x030303 }),
	};
	const base = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.012, 0.44, 3, 0.005), mac.body);
	base.position.set(0.84, 0.77, 0);
	group.add(base);
	box(0.122, 0.001, 0.4, mac.well, [0.899, 0.7765, 0]);
	box(0.1, 0.0012, 0.17, mac.pad, [0.755, 0.7766, 0]);
	// the keyboard, front row to back; widths in key units
	const ROWS = [
		[1, 1, 1, 1.25, 5.25, 1.25, 1, 1, 1, 1],
		[2.25, ...Array(10).fill(1), 2.75],
		[1.75, ...Array(11).fill(1), 2.25],
		[1.5, ...Array(12).fill(1), 1.5],
		[...Array(13).fill(1), 2],
		Array(14).fill(15 / 14),
	];
	const unit = 0.38 / 15;
	const keyGeo = new THREE.BoxGeometry(1, 0.0022, 1);
	const keyCount = ROWS.reduce((n, r) => n + r.length, 0);
	const keys = new THREE.InstancedMesh(keyGeo, mac.key, keyCount);
	const m4 = new THREE.Matrix4();
	let k = 0;
	ROWS.forEach((row, r) => {
		const total = row.reduce((a, b) => a + b, 0) * unit;
		let z = -total / 2;
		const depth = r === 5 ? 0.009 : 0.0158;
		const x = 0.852 + r * 0.0195 - (r === 5 ? 0.0035 : 0);
		for (const wide of row) {
			const span = wide * unit;
			m4.makeScale(depth, 1, span - 0.003).setPosition(x, 0.7778, z + span / 2);
			keys.setMatrixAt(k++, m4);
			z += span;
		}
	});
	group.add(keys);
	const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.4, 12), mac.well);
	hinge.rotation.x = Math.PI / 2;
	hinge.position.set(0.99, 0.776, 0);
	group.add(hinge);

	const lid = new THREE.Group();
	lid.position.set(0.99, 0.776, 0);
	lid.rotation.z = -0.32;
	group.add(lid);
	const shell = new THREE.Mesh(new RoundedBoxGeometry(0.006, 0.286, 0.44, 3, 0.0028), mac.body);
	shell.position.set(0.0035, 0.145, 0);
	lid.add(shell);
	/**
	 * A flat rounded panel on the inside of the lid; y is its centre.
	 * @param {number} w across the lid
	 * @param {number} h up the lid
	 * @param {number} r corner radius
	 * @param {number} y
	 * @param {number} lift how far it sits in front of the lid
	 * @param {THREE.Material} m
	 * @param {boolean} [squareTop] round the bottom corners only
	 */
	const panel = (
		w: number,
		h: number,
		r: number,
		y: number,
		lift: number,
		m: THREE.Material,
		squareTop: boolean = false,
	) => {
		const sh = new THREE.Shape();
		sh.moveTo(-w / 2 + r, -h / 2);
		sh.lineTo(w / 2 - r, -h / 2);
		sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
		if (squareTop) {
			sh.lineTo(w / 2, h / 2);
			sh.lineTo(-w / 2, h / 2);
		} else {
			sh.lineTo(w / 2, h / 2 - r);
			sh.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
			sh.lineTo(-w / 2 + r, h / 2);
			sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
		}
		sh.lineTo(-w / 2, -h / 2 + r);
		sh.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
		const mesh = new THREE.Mesh(new THREE.ShapeGeometry(sh, 8), m);
		mesh.rotation.y = -Math.PI / 2;
		mesh.position.set(-lift, y, 0);
		lid.add(mesh);
		return mesh;
	};
	// black glass edge to edge, the display inside a thin bezel, the notch on top
	panel(0.436, 0.282, 0.011, 0.145, 0.0004, mac.glass);
	// The hello window is read up close, at full size. The scrolling code is
	// only ever seen from across the room and is redrawn a few times a
	// second, so it gets a canvas a quarter the size: cheaper to draw and to
	// send to the GPU, and no different at that distance.
	const screenArt = painted(SCREEN_W, SCREEN_H, screenPainter("hello", {}, content));
	/** @param {import('./textures').Painter} paint */
	const half =
		(paint: import("./textures").Painter) => /** @type {import('./textures').Painter} */ (ctx) => {
			ctx.save();
			ctx.scale(0.5, 0.5);
			paint(ctx, SCREEN_W, SCREEN_H);
			ctx.restore();
		};
	const codeArt = painted(SCREEN_W / 2, SCREEN_H / 2, half(screenPainter("code", {}, content)));
	const screenMesh = new THREE.Mesh(
		new THREE.PlaneGeometry(0.426, 0.426 / 1.6),
		new THREE.MeshBasicMaterial({ map: codeArt.texture }),
	);
	screenMesh.position.set(-0.0008, 0.28 - 0.426 / 3.2, 0);
	screenMesh.rotation.y = -Math.PI / 2;
	lid.add(screenMesh);
	panel(0.046, 0.0115, 0.004, 0.28 - 0.0115 / 2 + 0.0004, 0.0012, mac.glass, true);
	// the screen is clickable once it shows the hello window; regions decide what was hit
	pickables.push({ mesh: screenMesh, kind: "screen", index: -1 });

	// desk lamp: an articulated arm on a weighted base, its shade aimed at the keyboard
	const lampMat = {
		arm: toon(0x9a9a9a),
		joint: toon(0x2a2a2a),
		shade: toon(0x2f2f2f),
	};
	/** a rod running exactly from a to b */
	const rod = (
		/** @type {THREE.Vector3} */ a,
		/** @type {THREE.Vector3} */ b,
		/** @type {number} */ r,
		/** @type {THREE.Material} */ m,
	) => {
		const d = b.clone().sub(a);
		const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 10), m);
		mesh.position.copy(a).addScaledVector(d, 0.5);
		mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
		group.add(mesh);
		return mesh;
	};
	/** a joint: a short pin across the arm */
	const joint = (/** @type {THREE.Vector3} */ p) => {
		const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.034, 14), lampMat.joint);
		pin.rotation.x = Math.PI / 2;
		pin.position.copy(p);
		group.add(pin);
	};
	const lampBase = new THREE.Mesh(
		new THREE.CylinderGeometry(0.075, 0.085, 0.026, 28),
		lampMat.joint,
	);
	lampBase.position.set(1.22, 0.773, -0.62);
	group.add(lampBase);
	const pivot = new THREE.Vector3(1.22, 0.805, -0.62);
	const elbow = new THREE.Vector3(1.17, 1.19, -0.52);
	const wrist = new THREE.Vector3(0.99, 1.17, -0.3);
	const aim = new THREE.Vector3(0.8, 0.78, -0.04);
	rod(new THREE.Vector3(1.22, 0.786, -0.62), pivot, 0.02, lampMat.joint);
	rod(pivot, elbow, 0.011, lampMat.arm);
	rod(elbow, wrist, 0.011, lampMat.arm);
	// the springs that hold the arm up, running beside each section
	const side = new THREE.Vector3(0, 0, 0.022);
	rod(
		pivot
			.clone()
			.add(side)
			.setY(pivot.y + 0.05),
		elbow
			.clone()
			.add(side)
			.setY(elbow.y - 0.06),
		0.004,
		lampMat.joint,
	);
	rod(
		elbow.clone().add(side).lerp(wrist, 0.15),
		wrist.clone().add(side).lerp(elbow, 0.2),
		0.004,
		lampMat.joint,
	);
	for (const p of [pivot, elbow, wrist]) joint(p);
	// the shade hangs from the wrist and opens toward the keyboard
	const toward = aim.clone().sub(wrist).normalize();
	const shade = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.13, 28, 1, true), lampMat.shade);
	shade.material.side = THREE.DoubleSide;
	shade.position.copy(wrist).addScaledVector(toward, 0.07);
	shade.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), toward);
	const cap = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 10), lampMat.shade);
	cap.position.copy(wrist).addScaledVector(toward, 0.012);
	const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
	const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 10), bulbMat);
	bulb.position.copy(wrist).addScaledVector(toward, 0.105);
	group.add(shade, cap, bulb);
	const lampLight = new THREE.SpotLight(0xffffff, 9, 4, 0.9, 0.6, 1.4);
	lampLight.position.copy(bulb.position);
	lampLight.target.position.copy(aim);
	group.add(lampLight, lampLight.target);

	// mug, plant, a notebook
	const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.1, 18), mat.white);
	mug.position.set(1.12, 0.81, 0.48);
	const handle = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.008, 6, 14), mat.white);
	handle.position.set(1.12, 0.815, 0.525);
	handle.rotation.y = Math.PI / 2;
	group.add(mug, handle);
	const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.12, 18), mat.white);
	pot.position.set(1.25, 0.82, 0.68);
	group.add(pot);
	for (let i = 0; i < 7; i++) {
		const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 6), mat.leaf);
		const a = (i / 7) * Math.PI * 2;
		leaf.position.set(1.25 + Math.cos(a) * 0.05, 0.93 + (i % 3) * 0.04, 0.68 + Math.sin(a) * 0.05);
		leaf.scale.set(0.35, 1.3, 0.7);
		leaf.rotation.set(Math.sin(a) * 0.6, a, Math.cos(a) * 0.6);
		group.add(leaf);
	}
	box(0.2, 0.02, 0.28, mat.dark, [0.95, 0.77, -0.5]).rotation.y = 0.3;

	// ------------------------------------------------------- the window
	// A frame and crossbars in the opening, a sill, gathered curtains on a
	// rod, and outside it a sky over a little city skyline, repainted as the
	// hours go by.
	const winMid = { y: (W.y0 + W.y1) / 2, z: (W.z0 + W.z1) / 2 };
	const winW = W.z1 - W.z0;
	const winH = W.y1 - W.y0;
	const frameMat = toon(0xe2e2e2);
	box(0.12, 0.045, winW + 0.09, frameMat, [WALL_X + 0.02, W.y1 + 0.0225, winMid.z]);
	box(0.12, 0.045, winW + 0.09, frameMat, [WALL_X + 0.02, W.y0 - 0.0225, winMid.z]);
	box(0.12, winH, 0.045, frameMat, [WALL_X + 0.02, winMid.y, W.z0 - 0.0225]);
	box(0.12, winH, 0.045, frameMat, [WALL_X + 0.02, winMid.y, W.z1 + 0.0225]);
	box(0.05, winH, 0.03, frameMat, [WALL_X + 0.03, winMid.y, winMid.z]);
	box(0.05, 0.03, winW, frameMat, [WALL_X + 0.03, winMid.y + 0.12, winMid.z]);
	box(0.17, 0.035, winW + 0.2, frameMat, [WALL_X - 0.05, W.y0 - 0.06, winMid.z]);
	const curtainRod = new THREE.Mesh(
		new THREE.CylinderGeometry(0.012, 0.012, winW + 0.62, 10),
		mat.dark,
	);
	curtainRod.rotation.x = Math.PI / 2;
	curtainRod.position.set(WALL_X - 0.08, W.y1 + 0.16, winMid.z);
	group.add(curtainRod);
	// curtains: tall panels with soft folds, gathered at either side
	const curtainMat = toon(0xd4d4d4);
	curtainMat.side = THREE.DoubleSide;
	for (const side of [-1, 1]) {
		// drawn well back, clear of the poster beside the window
		const g = new THREE.PlaneGeometry(0.24, W.y1 + 0.16 - 0.25, 18, 1);
		const p = g.attributes.position;
		for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 78) * 0.022);
		g.computeVertexNormals();
		const curtain = new THREE.Mesh(g, curtainMat);
		curtain.rotation.y = -Math.PI / 2;
		curtain.position.set(
			WALL_X - 0.09,
			(W.y1 + 0.16 + 0.25) / 2,
			side < 0 ? W.z0 - 0.13 : W.z1 + 0.13,
		);
		group.add(curtain);
	}
	const skyArt = painted(1024, 640, skyPainter(null));
	const sky = new THREE.Mesh(
		new THREE.PlaneGeometry(7, 4.4),
		new THREE.MeshBasicMaterial({ map: skyArt.texture, fog: false }),
	);
	sky.rotation.y = -Math.PI / 2;
	sky.position.set(WALL_X + 1.6, 1.7, winMid.z);
	group.add(sky);

	// ------------------------------------------------------- projects corkboard
	const proj = new THREE.Group();
	proj.position.copy(SPOTS.projects).setX(WALL_X - 0.005);
	proj.rotation.y = -Math.PI / 2;
	group.add(proj);
	const pw = 2.5;
	const ph = 1.3;
	box(pw + 0.08, ph + 0.08, 0.03, mat.frame, [0, 0, 0], proj);
	const corkMesh = new THREE.Mesh(
		new THREE.PlaneGeometry(pw, ph),
		paper(painted(1024, 532, cork).texture),
	);
	corkMesh.position.z = 0.017;
	proj.add(corkMesh);
	const label = new THREE.Mesh(
		new THREE.PlaneGeometry(0.62, 0.11),
		paper(painted(620, 110, tapeLabel("PROJECTS")).texture),
	);
	label.position.set(-pw / 2 + 0.38, ph / 2 - 0.02, 0.03);
	label.rotation.z = 0.03;
	proj.add(label);

	/** @type {THREE.Group[]} */
	const cards: THREE.Group[] = [];
	const cw = 0.5;
	const ch = 0.36;
	const cols = Math.min(4, content.projects.length);
	const rows = Math.ceil(content.projects.length / cols);
	/** @type {THREE.Vector3[]} */
	const pinPoints: THREE.Vector3[] = [];
	content.projects.forEach((p, i) => {
		const row = Math.floor(i / cols);
		const col = i % cols;
		const inRow = Math.min(cols, content.projects.length - row * cols);
		const x = (col - (inRow - 1) / 2) * (cw + 0.09) + (row % 2 ? 0.04 : -0.04);
		const y = ((rows - 1) / 2 - row) * (ch + 0.03) - 0.08;
		const card = new THREE.Group();
		card.position.set(x, y, 0.03);
		card.rotation.z = Math.sin(i * 2.7) * 0.06;
		const face = new THREE.Mesh(
			new THREE.PlaneGeometry(cw, ch),
			paper(painted(600, 432, cardPainter(p, i)).texture),
		);
		const pin = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), mat.pin);
		pin.position.set(0, ch / 2 - 0.03, 0.02);
		card.add(face, pin);
		proj.add(card);
		cards.push(card);
		pinPoints.push(new THREE.Vector3(x, y + ch / 2 - 0.03, 0.05));
		pickables.push({ mesh: face, kind: "project", index: i });
	});
	// detective string between the pins
	const string = new THREE.BufferGeometry().setFromPoints(
		pinPoints.flatMap((p, i) => (i ? [pinPoints[i - 1], p] : [])),
	);
	proj.add(new THREE.LineSegments(string, new THREE.LineBasicMaterial({ color: 0x111111 })));

	// ------------------------------------------------------- nimbus poster + globe
	const poster = new THREE.Mesh(
		new THREE.PlaneGeometry(0.72, 0.96),
		paper(painted(750, 1000, posterPainter).texture),
	);
	// between the corkboard and the curtain, in front of its frame (2 cm deep)
	poster.position.set(WALL_X - 0.013, 1.64, 1.73);
	poster.rotation.y = -Math.PI / 2;
	box(0.02, 1.01, 0.77, mat.frame, [WALL_X - 0.001, 1.64, 1.73]);
	group.add(poster);
	pickables.push({ mesh: poster, kind: "nimbus", index: 0 });
	box(0.5, 0.72, 0.6, mat.woodDark, [1.15, 0.36, 1.75]); // cabinet
	const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.04, 24), mat.dark);
	puck.position.set(1.12, 0.74, 1.75);
	group.add(puck);
	const globe = buildGlobe(mat.glow);
	globe.group.position.set(1.12, 1.08, 1.75);
	group.add(globe.group);
	pickables.push({ mesh: globe.hit, kind: "nimbus", index: 0 });
	// Nim floats over the globe, facing whoever stands at the Nimbus stop
	const nim = decor.nim(toon);
	nim.group.position.set(0, 0.37, 0);
	nim.group.rotation.y = Math.atan2(-1.07, -1.2);
	globe.group.add(nim.group);
	pickables.push({ mesh: nim.body, kind: "nimbus", index: 0 });

	// ------------------------------------------------------- a clock and a calendar
	// The clock keeps the same time as the light in the room; the calendar
	// is open at this month with today ringed.
	const clockAt = new THREE.Vector3(WALL_X - 0.03, 1.98, -1.9);
	const clock = new THREE.Group();
	clock.position.copy(clockAt);
	clock.rotation.y = -Math.PI / 2;
	group.add(clock);
	const dial = new THREE.Mesh(
		new THREE.CircleGeometry(0.19, 48),
		paper(painted(400, 400, clockFace).texture, 0.95),
	);
	clock.add(dial);
	const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.017, 10, 48), mat.dark);
	clock.add(bezel);
	/**
	 * A clock hand: a thin bar pivoting at the centre of the dial.
	 * @param {number} length
	 * @param {number} width
	 * @param {number} z
	 * @param {THREE.Material} m
	 */
	const hand = (length: number, width: number, z: number, m: THREE.Material) => {
		const g = new THREE.BoxGeometry(width, length, 0.004);
		g.translate(0, length / 2 - 0.025, 0);
		const mesh = new THREE.Mesh(g, m);
		mesh.position.z = z;
		clock.add(mesh);
		return mesh;
	};
	const hourHand = hand(0.11, 0.014, 0.008, mat.dark);
	const minuteHand = hand(0.16, 0.009, 0.013, mat.dark);
	const secondHand = hand(0.17, 0.003, 0.018, toon(0x8a8a8a));
	const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 12), mat.dark);
	hub.rotation.x = Math.PI / 2;
	hub.position.z = 0.02;
	clock.add(hub);

	const calendar = new THREE.Mesh(
		new THREE.PlaneGeometry(0.34, 0.44),
		paper(painted(340, 440, calendarPage(new Date())).texture),
	);
	calendar.position.set(WALL_X - 0.006, 1.32, -1.9);
	calendar.rotation.set(0, -Math.PI / 2, 0.015);
	group.add(calendar);
	const tack = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), mat.pin);
	tack.position.set(WALL_X - 0.012, 1.52, -1.9);
	group.add(tack);

	// a few books on a low shelf underneath
	box(0.3, 0.5, 1.0, mat.woodDark, [1.3, 0.25, -1.72]);
	for (let i = 0; i < 9; i++) {
		const h = 0.16 + ((i * 37) % 7) * 0.012;
		box(0.18, h, 0.045, i % 3 ? mat.wall : mat.white, [1.3, 0.5 + h / 2, -2.1 + i * 0.06]);
	}

	// ------------------------------------------------------- experience: a sliding whiteboard
	// The timeline is wider than the board; the board shows a window onto it.
	const wb = new THREE.Group();
	wb.position.copy(SPOTS.experience).setZ(SIDE_Z + 0.005);
	group.add(wb);
	box(1.84, 1.1, 0.03, mat.metal, [0, 0, 0], wb);
	const WB_W = 2900;
	const wbArt = painted(WB_W, 928, whiteboardPainter(content.work, content.talks));
	wbArt.texture.repeat.x = 1600 / WB_W;
	const board = new THREE.Mesh(new THREE.PlaneGeometry(1.76, 1.02), paper(wbArt.texture));
	board.position.z = 0.017;
	wb.add(board);
	box(1.2, 0.025, 0.06, mat.metal, [0, -0.57, 0.04], wb); // marker tray
	box(0.12, 0.02, 0.02, mat.dark, [-0.3, -0.55, 0.05], wb);
	box(0.12, 0.02, 0.02, mat.wall, [-0.12, -0.55, 0.05], wb);

	// badge frames next to it
	// Google above AWS beside the whiteboard, MiniMax to their left between them
	const column = content.highlights.filter((hl) => !hl.title.startsWith("MiniMax"));
	content.highlights.forEach((hl) => {
		const f = new THREE.Group();
		const i = column.indexOf(hl);
		if (i < 0) {
			f.position.set(SPOTS.badges.x - 0.4, SPOTS.badges.y, SIDE_Z + 0.02);
			f.scale.setScalar(0.85);
		} else f.position.set(SPOTS.badges.x, SPOTS.badges.y + (i ? -0.32 : 0.3), SIDE_Z + 0.02);
		box(0.4, 0.5, 0.025, mat.frame, [0, 0, 0], f);
		const face = new THREE.Mesh(
			new THREE.PlaneGeometry(0.34, 0.44),
			paper(painted(340, 440, framePainter(hl)).texture),
		);
		face.position.z = 0.014;
		f.add(face);
		f.rotation.z = i < 0 ? 0.015 : i ? 0.02 : -0.02;
		group.add(f);
	});

	// ------------------------------------------------------- toolbox: a workshop corner
	// A pegboard over a workbench. Each category is a family of hand tools,
	// each tool carries a technology; they lift off their painted shadows
	// when hovered, clicked, or when their letter is typed.
	const shop = buildWorkshop(content.toolbox, {
		metal: toon(0xc4c4c4),
		steel: toon(0x8e8e8e),
		dark: toon(0x262626),
		handles: [toon(0x3a3a3a), toon(0xe6e6e6), toon(0x777777)],
		wood: toon(0x9c9c9c),
		rubber: toon(0xdedede),
		toon,
	});
	const benchTop = 0.9;
	// hung high enough that nothing standing on the bench hides a label
	const boardY = benchTop + 0.2 + shop.height / 2;
	shop.group.position.set(SPOTS.toolbox.x, boardY, SIDE_Z + 0.01);
	group.add(shop.group);
	shop.tools.forEach((tool, n) => {
		for (const mesh of shop.hits[n])
			pickables.push({ mesh, kind: "tool", index: n, name: tool.name });
	});
	const tools = shop.tools;
	// the bench under it
	// it runs from just clear of the bookshelf to the pegboard's right edge
	const benchLeft = BACK_X + 0.19 + 0.34 / 2 + 0.03;
	const benchRight = SPOTS.toolbox.x + shop.width / 2 + 0.03;
	const bw = benchRight - benchLeft;
	const bench = new THREE.Group();
	bench.position.set((benchLeft + benchRight) / 2, 0, SIDE_Z + 0.32);
	group.add(bench);
	box(bw, 0.06, 0.6, mat.wood, [0, benchTop - 0.03, 0], bench);
	box(bw - 0.04, 0.1, 0.02, mat.woodDark, [0, benchTop - 0.11, 0.28], bench);
	for (const sx of [-1, 1])
		for (const sz of [-1, 1])
			box(
				0.06,
				benchTop - 0.06,
				0.06,
				mat.woodDark,
				[sx * (bw / 2 - 0.06), (benchTop - 0.06) / 2, sz * 0.24],
				bench,
			);
	box(bw - 0.1, 0.03, 0.5, mat.woodDark, [0, 0.18, 0], bench);
	// a vise on the right end, holding a block of wood
	const vise = new THREE.Group();
	vise.position.set(bw / 2 - 0.2, benchTop, 0.16);
	bench.add(vise);
	box(0.14, 0.03, 0.12, mat.dark, [0, 0.015, 0], vise);
	box(0.16, 0.08, 0.04, mat.metal, [0, 0.07, -0.03], vise);
	box(0.16, 0.08, 0.04, mat.metal, [0, 0.07, 0.07], vise);
	box(0.1, 0.06, 0.06, mat.white, [0, 0.12, 0.02], vise);
	const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 10), mat.metal);
	screw.rotation.x = Math.PI / 2;
	screw.position.set(0, 0.06, 0.14);
	vise.add(screw);
	const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.16, 8), mat.metal);
	bar.rotation.z = 0.5;
	bar.position.set(0, 0.06, 0.21);
	vise.add(bar);
	// a parts cabinet with little drawers, and a can of pencils
	const cab = new THREE.Group();
	cab.position.set(-bw / 2 + 0.22, benchTop, -0.12);
	bench.add(cab);
	box(0.28, 0.2, 0.16, mat.dark, [0, 0.1, 0], cab);
	for (let r = 0; r < 4; r++)
		for (let c = 0; c < 3; c++) {
			box(
				0.075,
				0.035,
				0.01,
				r % 2 === c % 2 ? mat.white : mat.wall,
				[-0.088 + c * 0.088, 0.03 + r * 0.045, 0.082],
				cab,
			);
		}
	const can = new THREE.Mesh(
		new THREE.CylinderGeometry(0.045, 0.045, 0.13, 18, 1, true),
		mat.metal,
	);
	can.material.side = THREE.DoubleSide;
	can.position.set(-bw / 2 + 0.5, benchTop + 0.065, 0.05);
	bench.add(can);
	for (let i = 0; i < 6; i++) {
		const pencil = new THREE.Mesh(
			new THREE.CylinderGeometry(0.005, 0.005, 0.18, 6),
			i % 2 ? mat.white : mat.dark,
		);
		pencil.position.set(
			-bw / 2 + 0.5 + Math.cos(i) * 0.02,
			benchTop + 0.11,
			0.05 + Math.sin(i) * 0.02,
		);
		pencil.rotation.set(Math.sin(i * 2) * 0.25, 0, Math.cos(i * 3) * 0.25);
		bench.add(pencil);
	}

	// ------------------------------------------------------- books: a big bookshelf
	// Three columns by four rows of cubbies on the back wall. The book being
	// read stands face-out at eye level; finished books stand as spines; the
	// rest is decor.
	box(0.06, 3.2, BACK_Z + 0.06 - SIDE_Z, mat.wall, [
		BACK_X - 0.03,
		1.6,
		(SIDE_Z + BACK_Z + 0.06) / 2,
	]);
	box(0.02, 0.1, BACK_Z - SIDE_Z, mat.wallDark, [BACK_X + 0.01, 0.05, (SIDE_Z + BACK_Z) / 2]);
	const shelf = new THREE.Group();
	shelf.position.set(BACK_X + 0.19, 0, SPOTS.books.z);
	shelf.rotation.y = Math.PI / 2; // faces the room; local +x reads left to right
	group.add(shelf);
	const SW = SHELF_W;
	const SH = 2.12;
	const SD = 0.34;
	const cubH = 0.52;
	box(SW + 0.04, SH, 0.02, mat.woodDark, [0, SH / 2, -SD / 2], shelf);
	for (const x of [-SW / 2, SW / 2]) box(0.04, SH, SD, mat.wood, [x, SH / 2, 0], shelf);
	for (const x of [-SW / 6, SW / 6])
		box(0.025, SH - 0.08, SD - 0.02, mat.wood, [x, SH / 2, 0], shelf);
	for (let r = 0; r <= 4; r++) box(SW, 0.03, SD, mat.wood, [0, 0.05 + r * cubH, 0], shelf);
	/**
	 * Centre-bottom of a cubby.
	 * @param {number} c column 0..2 from the left
	 * @param {number} r row 0..3 from the floor
	 */
	const cell = (c: number, r: number) => new THREE.Vector3((c - 1) * (SW / 3), 0.065 + r * cubH, 0);
	const tones = [toon(0x2b2b2b), toon(0x4a4a4a), toon(0x6c6c6c), toon(0xd2d2d2), toon(0x8c8c8c)];
	/**
	 * A row of plain spines filling part of a cubby.
	 * @param {THREE.Vector3} at
	 * @param {number} count
	 * @param {number} seed
	 */
	const spines = (at: THREE.Vector3, count: number, seed: number) => {
		let x = at.x - SW / 6 + 0.06;
		for (let i = 0; i < count; i++) {
			const k = (seed * 31 + i * 17) % 23;
			const w = 0.03 + (k % 4) * 0.006;
			const h = 0.2 + (k % 5) * 0.025;
			const b = box(
				w,
				h,
				0.17 + (k % 3) * 0.02,
				tones[k % tones.length],
				[x + w / 2, at.y + h / 2, 0.02],
				shelf,
			);
			if (i === count - 1 && k % 2) b.rotation.z = -0.18;
			x += w + 0.004;
		}
	};
	spines(cell(0, 2), 9, 1);
	spines(cell(0, 3), 7, 2);
	spines(cell(1, 1), 11, 3);
	spines(cell(2, 1), 6, 4);
	spines(cell(0, 0), 8, 5);
	// a stack lying flat, an archive box, a plant, some records, a crate
	for (let i = 0; i < 4; i++) {
		const at = cell(2, 3);
		const b = box(
			0.3 - i * 0.02,
			0.045,
			0.22,
			tones[(i + 2) % tones.length],
			[at.x - 0.05, at.y + 0.023 + i * 0.046, 0.03],
			shelf,
		);
		b.rotation.y = (i % 2) * 0.12;
	}
	box(0.42, 0.3, 0.26, mat.white, [cell(1, 3).x, cell(1, 3).y + 0.15, 0.02], shelf);
	const archive = new THREE.Mesh(
		new THREE.PlaneGeometry(0.2, 0.06),
		paper(painted(400, 120, tapeLabel("ARCHIVE")).texture),
	);
	archive.position.set(cell(1, 3).x, cell(1, 3).y + 0.17, 0.152);
	shelf.add(archive);
	const pot2 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.13, 16), mat.white);
	pot2.position.set(cell(2, 2).x + 0.1, cell(2, 2).y + 0.065, 0.02);
	shelf.add(pot2);
	// pink lilies in the pot: six-petal blooms opening from a deeper pink
	// throat, with stamens, a closed bud and long narrow leaves
	const lilyPetal = toon(0xf0a3bb);
	const lilyThroat = toon(0xc2557a);
	lilyPetal.side = THREE.DoubleSide;
	const lilyStem = toon(0x4a4a4a);
	const anther = toon(0x2a2a2a);
	const potTop = pot2.position.clone().setY(pot2.position.y + 0.06);
	const lilyUp = new THREE.Vector3(0, 1, 0);
	/** @type {[number, number, number, number, number, number][]} */
	const lilies: [number, number, number, number, number, number][] = [
		// head x, y, z (from the pot top), and which way the bloom faces
		[-0.035, 0.2, 0.03, -0.5, 0.55, 0.65],
		[0.05, 0.24, 0.0, 0.45, 0.7, 0.5],
		[0.0, 0.15, 0.065, 0.05, 0.35, 0.95],
		[0.03, 0.26, -0.03, 0.1, 1, 0.1],
	];
	lilies.forEach(([hx, hy, hz, dx, dy, dz], n) => {
		const head = potTop.clone().add(new THREE.Vector3(hx, hy, hz));
		const foot = potTop.clone().add(new THREE.Vector3(hx * 0.2, 0, hz * 0.2));
		const along = head.clone().sub(foot);
		const stem = new THREE.Mesh(
			new THREE.CylinderGeometry(0.0032, 0.0038, along.length(), 6),
			lilyStem,
		);
		stem.position.copy(foot).addScaledVector(along, 0.5);
		stem.quaternion.setFromUnitVectors(lilyUp, along.clone().normalize());
		shelf.add(stem);
		// two long leaves up each stem
		for (const t of [0.25, 0.5]) {
			const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 6), mat.leaf);
			leaf.scale.set(0.08, 0.85, 0.22);
			leaf.position.copy(foot).addScaledVector(along, t);
			const outward = t === 0.25 ? 1 : -1;
			leaf.position.x += 0.02 * outward;
			leaf.rotation.set(0.2 * outward, n, -0.7 * outward);
			shelf.add(leaf);
		}
		const flower = new THREE.Group();
		flower.position.copy(head);
		flower.quaternion.setFromUnitVectors(lilyUp, new THREE.Vector3(dx, dy, dz).normalize());
		shelf.add(flower);
		if (n === 3) {
			// still a bud: long, closed, pointing up
			const bud = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), lilyPetal);
			bud.scale.set(0.9, 2.4, 0.9);
			bud.position.y = 0.025;
			flower.add(bud);
			return;
		}
		const throat = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.004, 0.022, 10), lilyThroat);
		throat.position.y = 0.006;
		flower.add(throat);
		for (let k = 0; k < 6; k++) {
			const spin = new THREE.Group();
			spin.rotation.y = (k / 6) * Math.PI * 2 + (k % 2) * 0.12;
			const tilt = new THREE.Group();
			tilt.rotation.x = k % 2 ? 0.95 : 0.8;
			tilt.position.y = 0.012;
			const petal = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), lilyPetal);
			petal.scale.set(k % 2 ? 0.3 : 0.36, 1.05, 0.1);
			petal.position.y = 0.03;
			// the tip curls back a little
			petal.rotation.x = 0.25;
			tilt.add(petal);
			spin.add(tilt);
			flower.add(spin);
		}
		for (let k = 0; k < 6; k++) {
			const a = (k / 6) * Math.PI * 2;
			const filament = new THREE.Mesh(
				new THREE.CylinderGeometry(0.0012, 0.0012, 0.04, 4),
				lilyStem,
			);
			filament.position.set(Math.cos(a) * 0.006, 0.03, Math.sin(a) * 0.006);
			filament.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3);
			const tip = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.009, 0.004), anther);
			tip.position.set(Math.cos(a) * 0.012, 0.05, Math.sin(a) * 0.012);
			flower.add(filament, tip);
		}
	});
	// a vase of roses beside it, red and white; the red ones are the only colour
	// in the room, and the ink pass keeps it faint (see scene.js)
	const vase = new THREE.Group();
	vase.position.set(cell(2, 2).x - 0.11, cell(2, 2).y, -0.01);
	shelf.add(vase);
	const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.15, 18), mat.dark);
	jar.position.y = 0.075;
	const lip = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.006, 6, 18), mat.dark);
	lip.rotation.x = Math.PI / 2;
	lip.position.y = 0.15;
	vase.add(jar, lip);
	const petals = { red: toon(0xa3162a), white: toon(0xf4f4f0) };
	const stemMat = toon(0x3c3c3c);
	/** @type {[number, number, number, 'red' | 'white'][]} */
	const blooms: [number, number, number, "red" | "white"][] = [
		[-0.035, 0.31, 0.012, "red"],
		[0.03, 0.285, -0.012, "white"],
		[0.004, 0.355, 0.0, "red"],
		[-0.05, 0.255, -0.02, "white"],
		[0.05, 0.33, 0.02, "red"],
	];
	const up = new THREE.Vector3(0, 1, 0);
	for (const [x, y, z, colour] of blooms) {
		const head = new THREE.Vector3(x, y, z);
		const foot = new THREE.Vector3(x * 0.2, 0.12, z * 0.2);
		const along = head.clone().sub(foot);
		const stem = new THREE.Mesh(
			new THREE.CylinderGeometry(0.003, 0.003, along.length(), 5),
			stemMat,
		);
		stem.position.copy(foot).addScaledVector(along, 0.5);
		stem.quaternion.setFromUnitVectors(up, along.clone().normalize());
		vase.add(stem);
		// one leaf part way up
		const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 5), mat.leaf);
		leaf.scale.set(0.45, 1, 0.25);
		leaf.position.copy(foot).addScaledVector(along, 0.55);
		leaf.position.x += x >= 0 ? 0.01 : -0.01;
		leaf.rotation.z = x >= 0 ? -0.8 : 0.8;
		vase.add(leaf);
		// the bloom: a tall tight core cupped by two rings of petals
		const rose = new THREE.Group();
		rose.position.copy(head);
		rose.quaternion.setFromUnitVectors(up, along.clone().normalize());
		rose.scale.setScalar(1.45);
		const core = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), petals[colour]);
		core.scale.set(0.9, 1.25, 0.9);
		core.position.y = 0.01;
		rose.add(core);
		for (const [count, reach, rise, open, size] of [
			[4, 0.009, 0.008, 0.2, 0.013],
			[6, 0.015, 0.002, 0.42, 0.015],
		]) {
			for (let k = 0; k < count; k++) {
				const a = (k / count) * Math.PI * 2 + y * 9 + reach * 40;
				const petal = new THREE.Mesh(new THREE.SphereGeometry(size, 10, 6), petals[colour]);
				petal.scale.set(1, 1.05, 0.38);
				petal.position.set(Math.cos(a) * reach, rise, Math.sin(a) * reach);
				// a petal stands up around the core and leans out at the top
				petal.rotation.set(0, -a + Math.PI / 2, 0);
				petal.rotateX(open);
				rose.add(petal);
			}
		}
		// green sepals under the bloom
		const cup = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.014, 6), stemMat);
		cup.rotation.x = Math.PI;
		cup.position.y = -0.012;
		rose.add(cup);
		vase.add(rose);
	}

	for (let i = 0; i < 5; i++) {
		const at = cell(2, 0);
		const rec = box(
			0.012,
			0.3,
			0.3,
			i % 2 ? mat.dark : mat.wallDark,
			[at.x - 0.12 + i * 0.03, at.y + 0.15, 0],
			shelf,
		);
		rec.rotation.z = 0.25;
	}
	box(0.3, 0.2, 0.24, mat.woodDark, [cell(1, 0).x, cell(1, 0).y + 0.1, 0.02], shelf);

	/** @type {{ mesh: THREE.Group, base: THREE.Vector3, tilt: number }[]} */
	const books: { mesh: THREE.Group; base: THREE.Vector3; tilt: number }[] = [];
	const pages = toon(0xe9e9e4);
	const backCover = toon(0x1a1a1a);
	// the current read, face-out on a stand in the middle cubby at eye level
	content.books
		.filter((b) => b.status === "reading")
		.slice(0, 1)
		.forEach((b) => {
			const at = cell(1, 2);
			const book = new THREE.Group();
			const cover = paper(painted(600, 900, coverPainter(b)).texture, 0.95);
			const spineArt = paper(painted(120, 900, spinePainter(b)).texture, 0.9);
			// box faces: +x, -x (spine), +y, -y, +z (front cover), -z (back cover)
			const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.03), [
				pages,
				spineArt,
				pages,
				pages,
				cover,
				backCover,
			]);
			book.add(body);
			book.position.set(at.x, at.y + 0.135, 0.03);
			book.rotation.x = -0.12;
			shelf.add(book);
			const stand = box(0.12, 0.012, 0.08, mat.metal, [at.x, at.y + 0.006, 0.06], shelf);
			stand.rotation.x = 0.1;
			books.push({ mesh: book, base: book.position.clone(), tilt: -0.12 });
			pickables.push({
				mesh: body,
				kind: "book",
				index: content.books.indexOf(b),
			});
			const tag = new THREE.Mesh(
				new THREE.PlaneGeometry(0.26, 0.05),
				paper(painted(520, 100, tapeLabel("NOW READING", true)).texture),
			);
			tag.position.set(at.x, at.y - 0.005, SD / 2 + 0.002);
			shelf.add(tag);
		});
	// finished books stand as spines with their titles, beside the plant
	content.books
		.filter((b) => b.status !== "reading")
		.forEach((b, i) => {
			const at = cell(2, 2);
			const book = new THREE.Group();
			const spineArt = paper(painted(120, 640, spinePainter(b)).texture, 0.9);
			// the spine faces the room: +z
			const body = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.24, 0.17), [
				pages,
				pages,
				pages,
				pages,
				spineArt,
				backCover,
			]);
			book.add(body);
			book.position.set(at.x - 0.26 + i * 0.05, at.y + 0.12, 0.04);
			shelf.add(book);
			books.push({ mesh: book, base: book.position.clone(), tilt: 0 });
			pickables.push({
				mesh: body,
				kind: "book",
				index: content.books.indexOf(b),
			});
		});

	// ------------------------------------------------------- the bed, in the corner
	// A single bed along the back wall with its head to the fourth wall, a
	// nightstand with a reading light, fairy lights on the wall. The writing
	// lives in a journal lying open on the covers (journal.js).
	const bed = {
		x0: BACK_X + 0.03,
		x1: BACK_X + 1.08,
		z0: BACK_Z - 2.08,
		z1: BACK_Z - 0.04,
	};
	const bedW = bed.x1 - bed.x0;
	const bedL = bed.z1 - bed.z0;
	const bedX = (bed.x0 + bed.x1) / 2;
	box(bedW, 0.22, bedL, mat.wood, [bedX, 0.15, (bed.z0 + bed.z1) / 2]);
	for (const x of [bed.x0 + 0.05, bed.x1 - 0.05])
		for (const z of [bed.z0 + 0.05, bed.z1 - 0.05])
			box(0.06, 0.05, 0.06, mat.woodDark, [x, 0.025, z]);
	box(bedW + 0.04, 0.98, 0.06, mat.woodDark, [bedX, 0.49, BACK_Z - 0.03]); // headboard
	box(bedW + 0.04, 0.05, 0.08, mat.wood, [bedX, 0.985, BACK_Z - 0.04]);
	const sheet = toon(0xdedede);
	const mattress = new THREE.Mesh(
		new RoundedBoxGeometry(bedW - 0.04, 0.18, bedL - 0.08, 3, 0.04),
		sheet,
	);
	mattress.position.set(bedX, 0.35, (bed.z0 + bed.z1) / 2 + 0.02);
	group.add(mattress);
	const pillow = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.13, 0.36, 4, 0.06), mat.white);
	pillow.position.set(bedX + 0.02, 0.5, BACK_Z - 0.3);
	pillow.rotation.set(0.06, 0.05, 0.03);
	group.add(pillow);
	// the duvet, a soft check, turned down at the top
	const duvetArt = painted(256, 256, (ctx, w, h) => {
		ctx.fillStyle = "#5e5e5e";
		ctx.fillRect(0, 0, w, h);
		ctx.fillStyle = "rgba(255,255,255,0.13)";
		for (let i = 0; i < 4; i++) {
			ctx.fillRect(i * 64 + 22, 0, 20, h);
			ctx.fillRect(0, i * 64 + 22, w, 20);
		}
		ctx.fillStyle = "rgba(0,0,0,0.18)";
		for (let i = 0; i < 4; i++) {
			ctx.fillRect(i * 64 + 30, 0, 4, h);
			ctx.fillRect(0, i * 64 + 30, w, 4);
		}
	});
	duvetArt.texture.wrapS = duvetArt.texture.wrapT = THREE.RepeatWrapping;
	duvetArt.texture.repeat.set(3, 3);
	const duvetLength = 1.46;
	const duvet = new THREE.Mesh(
		new RoundedBoxGeometry(bedW + 0.05, 0.27, duvetLength, 3, 0.06),
		shaded(duvetArt.texture),
	);
	duvet.position.set(bedX, 0.37, bed.z0 + duvetLength / 2 - 0.01);
	group.add(duvet);
	const fold = new THREE.Mesh(new RoundedBoxGeometry(bedW + 0.06, 0.06, 0.24, 3, 0.028), sheet);
	fold.position.set(bedX, 0.5, bed.z0 + duvetLength - 0.13);
	group.add(fold);
	const duvetTop = 0.505;

	// the writing: every article is a sheet laid out on the covers in loose
	// rows, so how many there are shows at a glance; newest by the pillow
	const posts = content.posts;
	const sheetCols = posts.length <= 4 ? 2 : 3;
	const sheetRows = Math.max(1, Math.ceil(posts.length / sheetCols));
	const sheetW = 0.3;
	const sheetH = 0.395;
	const across = sheetCols === 2 ? 0.41 : 0.335;
	// past three rows the sheets overlap more, like a pile spread out by hand
	const down = Math.min(0.45, 0.82 / Math.max(1, sheetRows - 1));
	const sheetMid = { x: bedX, z: bed.z0 + 0.62 };
	/** @type {THREE.Group[]} */
	const papers: THREE.Group[] = [];
	// The pointer aims at where a sheet lies, not at the sheet: an unseen copy
	// stays on the covers while the real one lifts, so a sheet that rises
	// never slips out from under the pointer and drops again.
	const sheetSpot = new THREE.PlaneGeometry(sheetW, sheetH).rotateX(-Math.PI / 2);
	const unseen = new THREE.MeshBasicMaterial({ visible: false });
	posts.forEach((post, i) => {
		const r = Math.floor(i / sheetCols);
		const c = i % sheetCols;
		const inRow = Math.min(sheetCols, posts.length - r * sheetCols);
		const sheet = new THREE.Group();
		const jitter = (/** @type {number} */ k) => Math.sin(i * 12.9898 + k * 78.233) * 0.5;
		sheet.position.set(
			sheetMid.x + ((inRow - 1) / 2 - c) * across + jitter(1) * 0.03,
			duvetTop + 0.004 + i * 0.0012,
			sheetMid.z + ((sheetRows - 1) / 2 - r) * down + jitter(2) * 0.03,
		);
		sheet.rotation.y = Math.PI + jitter(3) * 0.22;
		const face = new THREE.Mesh(
			new THREE.PlaneGeometry(sheetW, sheetH),
			paper(painted(420, 554, sheetPainter(post, posts.length - i)).texture, 0.94),
		);
		face.rotation.x = -Math.PI / 2;
		sheet.add(face);
		// a paper clip on every other sheet
		if (i % 2 === 0) {
			const clipBar = box(
				0.012,
				0.004,
				0.05,
				mat.metal,
				[-sheetW / 2 + 0.06, 0.002, -sheetH / 2 + 0.014],
				sheet,
			);
			clipBar.rotation.y = Math.PI / 2;
		}
		sheet.userData = {
			base: sheet.position.clone(),
			turn: sheet.rotation.y,
			lift: 0,
		};
		group.add(sheet);
		papers.push(sheet);
		const spot = new THREE.Mesh(sheetSpot, unseen);
		spot.position.copy(sheet.position);
		spot.rotation.y = sheet.rotation.y;
		group.add(spot);
		pickables.push({ mesh: spot, kind: "post", index: i });
	});
	/**
	 * A hovered sheet lifts off the covers and straightens toward you. It
	 * tips up round its near edge, which stays clear of the covers and of the
	 * sheets beside it rather than dipping into them.
	 * @param {number} hover index of the hovered sheet, -1 for none
	 * @param {number} dt
	 */
	function liftPapers(hover: number, dt: number) {
		papers.forEach((sheet, i) => {
			const d = sheet.userData;
			d.lift += ((hover === i ? 1 : 0) - d.lift) * Math.min(1, dt * 10);
			if (d.lift < 0.001) d.lift = 0;
			const tip = d.lift * 0.3;
			const grow = 1 + d.lift * 0.06;
			// how far the near edge would drop below the middle of the sheet
			const dip = Math.sin(tip) * (sheetH / 2) * grow;
			sheet.position.set(d.base.x, d.base.y + d.lift * 0.03 + dip, d.base.z);
			sheet.rotation.set(tip, d.turn + (Math.PI - d.turn) * d.lift, 0, "YXZ");
			sheet.scale.setScalar(grow);
		});
	}
	const pen = new THREE.Group();
	pen.position.set(bed.x1 - 0.08, duvetTop + 0.008, bed.z0 + 0.12);
	pen.rotation.set(0, 2.4, Math.PI / 2);
	group.add(pen);
	const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.13, 10), mat.dark);
	const nib = new THREE.Mesh(new THREE.ConeGeometry(0.0065, 0.018, 10), mat.metal);
	nib.position.y = -0.074;
	nib.rotation.x = Math.PI;
	const clip = box(0.003, 0.05, 0.004, mat.metal, [0.007, 0.035, 0], pen);
	pen.add(barrel, nib, clip);

	// the nightstand, and a reading light that comes on as it gets dark
	const stand = {
		x: bed.x1 + 0.27,
		z: BACK_Z - 0.25,
		w: 0.44,
		d: 0.4,
		h: 0.56,
	};
	box(stand.w, stand.h, stand.d, mat.woodDark, [stand.x, stand.h / 2, stand.z]);
	box(stand.w - 0.05, 0.16, 0.012, mat.wood, [
		stand.x,
		stand.h - 0.13,
		stand.z - stand.d / 2 - 0.004,
	]);
	box(0.09, 0.016, 0.02, mat.metal, [stand.x, stand.h - 0.13, stand.z - stand.d / 2 - 0.016]);
	box(stand.w - 0.05, 0.26, 0.012, mat.wood, [stand.x, 0.18, stand.z - stand.d / 2 - 0.004]);
	box(0.15, 0.03, 0.21, mat.white, [
		stand.x - 0.08,
		stand.h + 0.015,
		stand.z - 0.04,
	]).rotation.y = 0.2;
	box(0.14, 0.025, 0.2, mat.dark, [
		stand.x - 0.08,
		stand.h + 0.043,
		stand.z - 0.04,
	]).rotation.y = 0.1;
	const nightLamp = new THREE.Group();
	nightLamp.position.set(stand.x + 0.09, stand.h, stand.z + 0.04);
	group.add(nightLamp);
	const lampFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.03, 20), mat.dark);
	lampFoot.position.y = 0.015;
	const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.26, 8), mat.dark);
	stem.position.y = 0.16;
	const shadeMat = toon(0xd9d4cb);
	shadeMat.side = THREE.DoubleSide;
	const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 0.15, 24, 1, true), shadeMat);
	drum.position.y = 0.3;
	const nightBulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
	const nightBulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), nightBulbMat);
	nightBulb.position.y = 0.28;
	nightLamp.add(lampFoot, stem, drum, nightBulb);
	const nightLight = new THREE.PointLight(0xffd9a8, 0, 3.2, 1.4);
	nightLight.position.set(stand.x + 0.09, stand.h + 0.28, stand.z + 0.04);
	group.add(nightLight);
	// fairy lights strung along the wall over the bed, above its shelf
	const bulbs = 22;
	const fairyMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
	const fairy = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 8, 6), fairyMat, bulbs);
	const fairyLine = [];
	for (let i = 0; i < bulbs; i++) {
		const u = i / (bulbs - 1);
		const z = BACK_Z - 0.15 - u * 1.9;
		// two swags between three nails
		const y = 2.4 - Math.sin(((u * 2) % 1) * Math.PI) * 0.1;
		fairyLine.push(new THREE.Vector3(BACK_X + 0.025, y + 0.012, z));
		fairy.setMatrixAt(i, m4.makeTranslation(BACK_X + 0.03, y, z));
	}
	group.add(fairy);
	group.add(
		new THREE.Line(
			new THREE.BufferGeometry().setFromPoints(fairyLine),
			new THREE.LineBasicMaterial({ color: 0x111111 }),
		),
	);
	// a rug beside the bed
	const rug2 = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.5), mat.wallDark);
	rug2.rotation.x = -Math.PI / 2;
	rug2.position.set(bed.x1 + 0.5, 0.004, bed.z0 + 0.95);
	group.add(rug2);

	// ------------------------------------------------------- the back wall, lived in
	// Over the bed an open wall shelf holds the die-cast cars, a trailing
	// plant and the odd trinket. Between the bed and the bookshelf a low
	// sideboard carries a record player and the trophies, under a wall of
	// framed achievements, with a monstera in the corner.
	const leaf = toon(0x5e6e58);
	const oak = toon(0xa88760);
	const walnut = toon(0x6b4f36);
	/** @type {{ frame: THREE.Object3D, z: number, index: number }[]} */
	const awardFrames: { frame: THREE.Object3D; z: number; index: number }[] = [];
	/**
	 * A group on the back wall, facing the room: local +x runs left to right
	 * as you face the wall, +z comes out of it.
	 * @param {number} z
	 */
	const onBackWall = (z: number) => {
		const g = new THREE.Group();
		g.position.set(BACK_X, 0, z);
		g.rotation.y = Math.PI / 2;
		group.add(g);
		return g;
	};

	// the wall shelf: two rows of three open cubbies
	const wallShelf = onBackWall(2.9);
	const U = { w: 1.7, h: 0.88, d: 0.22, y: 1.22, t: 0.025 };
	box(U.w, U.h, 0.012, walnut, [0, U.y + U.h / 2, 0.006], wallShelf);
	for (const y of [U.y, U.y + U.h / 2, U.y + U.h])
		box(U.w + 0.02, U.t, U.d, oak, [0, y, U.d / 2], wallShelf);
	for (const x of [-U.w / 2, -0.28, 0.3, U.w / 2])
		box(U.t, U.h, U.d, oak, [x, U.y + U.h / 2, U.d / 2], wallShelf);
	const row0 = U.y + U.t / 2;
	const row1 = U.y + U.h / 2 + U.t / 2;
	/** @param {THREE.Object3D} o @param {number} x @param {number} y @param {number} [z] @param {number} [turn] */
	const put = (o: THREE.Object3D, x: number, y: number, z: number = U.d / 2, turn: number = 0) => {
		o.position.set(x, y, z);
		o.rotation.y = turn;
		wallShelf.add(o);
		return o;
	};
	// top left: pothos trailing down past the cubby below
	put(decor.pothos(toon, leaf, 0.36), -0.6, row1, 0.1);
	// top middle: a row of cars, nose out
	[0xd62828, 0x2a6fdb, 0xf5c518, 0x2e9e4f].forEach((c, i) =>
		put(decor.car(toon, c, i), -0.19 + i * 0.13, row1, 0.11, -Math.PI / 2 + 0.25 - i * 0.05),
	);
	// top right: the debugging duck and a few small books lying flat
	put(decor.duck(toon), 0.44, row1, 0.11, -0.6);
	for (let i = 0; i < 3; i++)
		box(
			0.14 - i * 0.01,
			0.025,
			0.18,
			[mat.dark, mat.white, walnut][i],
			[0.7, row1 + 0.0125 + i * 0.025, 0.1],
			wallShelf,
		).rotation.y = i * 0.12;
	// bottom left: the certification, standing in its frame, and a candle
	content.awards.forEach((a, i) => {
		if (!a.cert) return;
		const c = decor.certificate(toon, a, 0.25, 0.19);
		c.group.position.set(-0.64, row0 + 0.1, 0.09);
		c.group.rotation.x = -0.12;
		wallShelf.add(c.group);
		awardFrames.push({ frame: c.group, z: c.group.position.z, index: i });
		pickables.push({ mesh: c.face, kind: "award", index: i });
	});
	const candle = put(
		new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.07, 16), mat.white),
		-0.4,
		row0 + 0.035,
		0.12,
	);
	const flameMat = new THREE.MeshBasicMaterial({ color: 0xffd28a });
	const flame = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), flameMat);
	flame.scale.set(1, 1.9, 1);
	flame.position.y = 0.05;
	candle.add(flame);
	// bottom middle: one still in its pack, two out
	put(decor.boxedCar(toon, 0xf28c28), -0.12, row0, 0.06, 0.12);
	put(decor.car(toon, 0x8e44ad, 2), 0.08, row0, 0.13, -Math.PI / 2 + 0.6);
	put(decor.car(toon, 0xe8e8e8, 0), 0.19, row0, 0.08, -Math.PI / 2 - 0.3);
	// bottom right: a cube and a little cactus
	put(decor.cube(toon), 0.45, row0, 0.12, 0.5);
	const cactusPot = put(
		new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.06, 14), toon(0xc8b8a4)),
		0.68,
		row0 + 0.03,
		0.11,
	);
	const cactus = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.06, 4, 10), leaf);
	cactus.position.y = 0.075;
	cactusPot.add(cactus);
	const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.025, 4, 8), leaf);
	arm.position.set(0.026, 0.08, 0);
	arm.rotation.z = -0.5;
	cactusPot.add(arm);

	// the sideboard, the trophies and the record player on it
	const sideboard = onBackWall(1.06);
	const S = { w: 1.48, h: 0.62, d: 0.42 };
	box(S.w, S.h - 0.09, S.d, walnut, [0, 0.07 + (S.h - 0.09) / 2, S.d / 2], sideboard);
	box(S.w + 0.03, 0.03, S.d + 0.02, oak, [0, S.h - 0.005, S.d / 2], sideboard);
	for (const x of [-S.w / 2 + 0.06, S.w / 2 - 0.06])
		for (const z of [0.06, S.d - 0.06]) {
			const legBar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.01, 0.08, 8), mat.dark);
			legBar.position.set(x, 0.04, z);
			sideboard.add(legBar);
		}
	// three slatted doors
	for (let d = 0; d < 3; d++) {
		const cx = (d - 1) * (S.w / 3);
		box(
			S.w / 3 - 0.02,
			S.h - 0.15,
			0.012,
			oak,
			[cx, 0.07 + (S.h - 0.09) / 2, S.d + 0.006],
			sideboard,
		);
		for (let k = -3; k <= 3; k++)
			box(
				0.006,
				S.h - 0.19,
				0.006,
				walnut,
				[cx + k * 0.06, 0.07 + (S.h - 0.09) / 2, S.d + 0.014],
				sideboard,
			);
		box(
			0.012,
			0.08,
			0.016,
			mat.metal,
			[cx + (d === 1 ? 0 : d ? -0.19 : 0.19), 0.36, S.d + 0.02],
			sideboard,
		);
	}
	const top = S.h + 0.01;
	// the record on the turntable is Spindle, one of my projects
	const player = decor.recordPlayer(toon, "spindle");
	player.group.position.set(-0.12, top, S.d / 2);
	sideboard.add(player.group);
	const spindle = { url: "https://github.com/svviitzerland/spindle" };
	pickables.push({
		mesh: player.record,
		kind: "vinyl",
		index: 0,
		url: spindle.url,
	});
	const spinTag = new THREE.Mesh(
		new THREE.PlaneGeometry(0.3, 0.05),
		paper(painted(600, 100, tapeLabel("NOW SPINNING · SPINDLE ↗", true)).texture),
	);
	spinTag.position.set(-0.12, S.h - 0.03, S.d + 0.022);
	sideboard.add(spinTag);
	pickables.push({ mesh: spinTag, kind: "vinyl", index: 0, url: spindle.url });
	const speaker = box(0.15, 0.24, 0.16, mat.dark, [0.27, top + 0.12, S.d / 2], sideboard);
	for (const [y, r] of [
		[0.06, 0.045],
		[-0.05, 0.03],
	]) {
		const cone = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.6, 0.01, 18), toon(0x555555));
		cone.rotation.x = Math.PI / 2;
		cone.position.set(0, y, 0.082);
		speaker.add(cone);
	}
	const big = decor.trophy(toon, 0.26);
	big.position.set(0.5, top, S.d / 2);
	const small = decor.trophy(toon, 0.18);
	small.position.set(0.64, top, S.d / 2 + 0.06);
	small.rotation.y = 0.4;
	sideboard.add(big, small);
	// a short stack of record sleeves at the bed end, kept low
	for (let i = 0; i < 4; i++)
		box(
			0.3,
			0.008,
			0.3,
			[mat.dark, walnut, mat.white, mat.wallDark][i],
			[-0.54, top + 0.004 + i * 0.009, S.d / 2],
			sideboard,
		).rotation.y = Math.sin(i * 2.1) * 0.12;

	// the achievements, framed over the sideboard
	const gallery = onBackWall(1.06);
	// four to a row, two rows, in the same width the sideboard spans
	const prizes = content.awards.filter((a) => !a.cert).slice(0, 8);
	const tag = new THREE.Mesh(
		new THREE.PlaneGeometry(0.5, 0.075),
		paper(painted(560, 84, tapeLabel("ACHIEVEMENTS", true)).texture),
	);
	tag.position.set(0, 2.18, 0.012);
	tag.rotation.z = -0.02;
	gallery.add(tag);
	prizes.forEach((a, n) => {
		const c = decor.certificate(toon, a, 0.34, 0.255);
		c.group.position.set(((n % 4) - 1.5) * 0.37, 1.86 - Math.floor(n / 4) * 0.33, 0.012);
		c.group.rotation.z = Math.sin(n * 2.3) * 0.012;
		gallery.add(c.group);
		const index = content.awards.indexOf(a);
		awardFrames.push({ frame: c.group, z: c.group.position.z, index });
		pickables.push({ mesh: c.face, kind: "award", index });
	});
	/**
	 * A hovered frame comes off the wall a little.
	 * @param {number} hover index into content.awards, -1 for none
	 * @param {number} dt
	 */
	function liftAwards(hover: number, dt: number) {
		for (const f of awardFrames) {
			const want = f.z + (f.index === hover ? 0.04 : 0);
			f.frame.position.z += (want - f.frame.position.z) * Math.min(1, dt * 10);
		}
	}

	// a monstera in the corner by the bookshelf
	const plant = decor.monstera(toon, toon(0x55684f));
	plant.position.set(BACK_X + 0.3, 0, 0.03);
	group.add(plant);

	// a ceiling, with a flat round light in the middle
	box(WALL_X - BACK_X, 0.06, BACK_Z - SIDE_Z, toon(0x5a5a5a), [
		(BACK_X + WALL_X) / 2,
		3.23,
		(SIDE_Z + BACK_Z) / 2,
	]);
	const ceilingLight = new THREE.Mesh(
		new THREE.CylinderGeometry(0.22, 0.22, 0.04, 32),
		new THREE.MeshBasicMaterial({ color: 0xdedede }),
	);
	ceilingLight.position.set(-1.3, 3.18, 0.75);
	group.add(ceilingLight);

	let skyKey = "";
	// boards and papers are drawn flat, so they ignore the lights; they dim
	// with the time of day instead (the laptop screen and the sky do not)
	/** @type {{ m: THREE.MeshBasicMaterial, base: number }[]} */
	const flat: { m: THREE.MeshBasicMaterial; base: number }[] = [];
	group.traverse((o) => {
		if (!(o instanceof THREE.Mesh)) return;
		const mesh = o;
		if (mesh === screenMesh || mesh === sky) return;
		for (const m of [mesh.material].flat())
			if (m instanceof THREE.MeshBasicMaterial && m.map && !flat.some((f) => f.m === m))
				flat.push({ m, base: m.color.r });
	});
	return {
		group,
		pickables,
		/** everything that moves, changes shape or can be picked: kept out of merging */
		moving: [
			...pickables.map((p) => p.mesh),
			...cards,
			...papers,
			...tools.map((t) => t.mesh),
			...books.map((b) => b.mesh),
			...awardFrames.map((f) => f.frame),
			globe.group,
			hourHand,
			minuteHand,
			secondHand,
			sky,
			screenMesh,
			player.record,
		],
		sky,
		/** where the sun or moon should aim to shine through the window */
		windowCentre: new THREE.Vector3(WALL_X, winMid.y, winMid.z),
		/**
		 * Light the room for a time of day: the reading lamp and the sky.
		 * @param {import('./daylight').Light} light
		 */
		setDaylight(light: import("./daylight").Light) {
			lampLight.intensity = 12 * light.lamp;
			nightLight.intensity = 2.4 * light.lamp;
			nightBulbMat.color.setScalar(0.3 + 0.7 * light.lamp);
			shadeMat.emissive.setScalar(0.45 * light.lamp);
			fairyMat.color.setScalar(0.35 + 0.65 * light.lamp);
			flameMat.color.setRGB(1, 0.82, 0.54).multiplyScalar(0.5 + 0.5 * light.lamp);
			const level = 0.55 + 0.45 * Math.min(1, light.hemi / 1.1);
			for (const f of flat) f.m.color.setScalar(f.base * level);
			bulbMat.color.setScalar(0.3 + 0.7 * light.lamp);
			// repaint the sky only when it has visibly changed
			const k = [light.skyTop, light.skyLow, light.sunDisc, light.moon, light.stars, light.city]
				.map((v) => Math.round(v * 40))
				.join(":")
				.concat(":", String(Math.round(light.alt)), ":", String(Math.round(light.az)));
			if (k !== skyKey) {
				skyKey = k;
				skyArt.redraw(skyPainter(light));
			}
		},
		cards,
		papers,
		liftPapers,
		liftAwards,
		/** the record on the turntable */
		vinyl: player.record,
		/** the walls, for walking round the room */
		bounds: { x0: BACK_X, x1: WALL_X, z0: SIDE_Z, z1: BACK_Z },
		/**
		 * Floor plans of the furniture you cannot walk through: x0, z0, x1, z1.
		 * @type {[number, number, number, number][]}
		 */
		solids: [
			[0.6, -0.87, WALL_X, 0.87], // desk
			[-0.48, -0.42, 0.45, 0.42], // the hacker in his chair
			[0.88, 1.43, WALL_X, 2.07], // the Nimbus cabinet
			[1.13, -2.24, WALL_X, -1.2], // the low shelf under the clock
			[benchLeft, SIDE_Z, benchRight, SIDE_Z + 0.63], // workbench
			[
				BACK_X,
				SPOTS.books.z - SHELF_W / 2 - 0.04,
				BACK_X + 0.38,
				SPOTS.books.z + SHELF_W / 2 + 0.04,
			],
			[BACK_X, bed.z0 - 0.02, bed.x1 + 0.02, BACK_Z], // bed
			[stand.x - stand.w / 2, stand.z - stand.d / 2, stand.x + stand.w / 2, BACK_Z],
			[BACK_X, 1.06 - 0.76, BACK_X + 0.46, 1.06 + 0.76], // sideboard
			[BACK_X + 0.12, -0.16, BACK_X + 0.48, 0.22], // monstera
		],
		/**
		 * Set the wall clock.
		 * @param {number} hour 0..24, fractional
		 */
		setTime(hour: number) {
			const minutes = (hour % 1) * 60;
			hourHand.rotation.z = -((hour % 12) / 12) * Math.PI * 2;
			minuteHand.rotation.z = -(minutes / 60) * Math.PI * 2;
			secondHand.rotation.z = (-Math.floor((minutes % 1) * 60) / 60) * Math.PI * 2;
		},
		/** the mascot over the globe: bob `group` up and down from `y` */
		nim: { group: nim.group, y: nim.group.position.y },
		tools,
		toolboxWidth: shop.width,
		/** height of the middle of the pegboard, for the camera */
		toolboxY: boardY,
		globe,
		lid,
		screenMesh,
		books,
		/** @param {number} pan 0..1 along the timeline */
		slideWhiteboard(pan: number) {
			wbArt.texture.offset.x = pan * (1 - wbArt.texture.repeat.x);
		},
		/**
		 * @param {'code' | 'hello'} mode
		 * @param {ScreenState} [state]
		 */
		setScreen(mode: "code" | "hello", state: ScreenState = {}) {
			const art = mode === "code" ? codeArt : screenArt;
			art.redraw(
				mode === "code"
					? half(screenPainter(mode, state, content))
					: screenPainter(mode, state, content),
			);
			/** @type {THREE.MeshBasicMaterial} */ screenMesh.material.map = art.texture;
		},
		/**
		 * Which clickable region of the hello window sits at a screen UV.
		 * @param {THREE.Vector2} uv
		 * @param {boolean} narrow
		 */
		regionAt(uv: THREE.Vector2, narrow: boolean) {
			const x = uv.x * SCREEN_W;
			const y = (1 - uv.y) * SCREEN_H;
			return (
				helloLayout(narrow, content.socials, content.spotify).regions.find(
					(r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h,
				) ?? null
			);
		},
	};
}

// ---------------------------------------------------------------- globe

/** @param {THREE.Material} glow */
function buildGlobe(glow: THREE.Material) {
	const group = new THREE.Group();
	const spin = new THREE.Group();
	const n = 520;
	const r = 0.22;
	const pos = new Float32Array(n * 3);
	for (let i = 0; i < n; i++) {
		const y = 1 - (i / (n - 1)) * 2;
		const rr = Math.sqrt(1 - y * y);
		const th = Math.PI * (3 - Math.sqrt(5)) * i;
		pos.set([Math.cos(th) * rr * r, y * r, Math.sin(th) * rr * r], i * 3);
	}
	const geo = new THREE.BufferGeometry();
	geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
	spin.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.012 })));
	/** @type {{ curve: THREE.QuadraticBezierCurve3, packet: THREE.Mesh, offset: number }[]} */
	const cables: {
		curve: THREE.QuadraticBezierCurve3;
		packet: THREE.Mesh;
		offset: number;
	}[] = [];
	/** @param {number} lat @param {number} lon */
	const at = (lat: number, lon: number) => {
		const la = THREE.MathUtils.degToRad(lat);
		const lo = THREE.MathUtils.degToRad(lon);
		return new THREE.Vector3(
			Math.cos(la) * Math.cos(lo),
			Math.sin(la),
			Math.cos(la) * Math.sin(lo),
		).multiplyScalar(r);
	};
	for (const [a, b] of [
		[
			[-6, 107],
			[1, 104],
		],
		[
			[1, 104],
			[35, 139],
		],
		[
			[-6, 107],
			[-33, 151],
		],
		[
			[1, 104],
			[51, 0],
		],
		[
			[37, -122],
			[35, 139],
		],
	]) {
		const pa = at(a[0], a[1]);
		const pb = at(b[0], b[1]);
		const mid = pa
			.clone()
			.add(pb)
			.multiplyScalar(0.5)
			.normalize()
			.multiplyScalar(r + pa.distanceTo(pb) * 0.4);
		const curve = new THREE.QuadraticBezierCurve3(pa, mid, pb);
		spin.add(
			new THREE.Line(
				new THREE.BufferGeometry().setFromPoints(curve.getPoints(32)),
				new THREE.LineBasicMaterial({ color: 0xbbbbbb }),
			),
		);
		const packet = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.012), glow);
		spin.add(packet);
		cables.push({ curve, packet, offset: Math.random() });
	}
	group.add(spin);
	const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.002, 4, 64), glow);
	ring.rotation.x = Math.PI / 2.4;
	group.add(ring);
	// invisible sphere so the globe is easy to click
	const hit = new THREE.Mesh(
		new THREE.SphereGeometry(0.3, 12, 8),
		new THREE.MeshBasicMaterial({ visible: false }),
	);
	group.add(hit);
	return { group, spin, cables, hit };
}

// ---------------------------------------------------------------- sky

/** @param {number} hex */
const css = (hex: number) => `#${hex.toString(16).padStart(6, "0")}`;

/**
 * The view out of the window: a sky graded from the top down to the
 * horizon, the sun or moon, stars, a few clouds, and a city skyline whose
 * windows light up after dark.
 * @param {import('./daylight').Light | null} light
 * @returns {import('./textures').Painter}
 */
function skyPainter(light: import("./daylight").Light | null) {
	return (ctx, w, h) => {
		const L = light ?? {
			skyTop: 0x4f8fdc,
			skyLow: 0xb9dcff,
			sunDisc: 1,
			moon: 0,
			stars: 0,
			city: 0,
			clouds: 0.5,
			alt: 30,
			az: 40,
		};
		const horizon = h * 0.72;
		const g = ctx.createLinearGradient(0, 0, 0, horizon);
		g.addColorStop(0, css(L.skyTop));
		g.addColorStop(1, css(L.skyLow));
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, w, h);
		// stars, always in the same places
		if (L.stars > 0.01) {
			ctx.fillStyle = `rgba(255,255,255,${L.stars})`;
			for (let i = 0; i < 140; i++) {
				const x = (i * 9301 + 49297) % 233280;
				const y = (i * 4471 + 1231) % 1000;
				const size = i % 7 === 0 ? 3 : 2;
				ctx.fillRect((x / 233280) * w, (y / 1000) * horizon * 0.95, size, size);
			}
		}
		// the sun or moon: across the sky with the azimuth, up with the altitude
		const bx = w * (0.5 + (L.az - 35) / 90);
		const by = horizon - (L.alt / 70) * horizon * 0.95;
		if (L.sunDisc > 0.01) {
			const glow = ctx.createRadialGradient(bx, by, 0, bx, by, 150);
			glow.addColorStop(0, `rgba(255,244,214,${0.85 * L.sunDisc})`);
			glow.addColorStop(1, "rgba(255,244,214,0)");
			ctx.fillStyle = glow;
			ctx.fillRect(0, 0, w, h);
			ctx.fillStyle = `rgba(255,252,240,${L.sunDisc})`;
			ctx.beginPath();
			ctx.arc(bx, by, 34, 0, Math.PI * 2);
			ctx.fill();
		}
		if (L.moon > 0.01) {
			const mx = w * 0.62;
			const my = horizon * 0.3;
			ctx.fillStyle = `rgba(236,240,255,${L.moon})`;
			ctx.beginPath();
			ctx.arc(mx, my, 30, 0, Math.PI * 2);
			ctx.fill();
			// a crescent: cut by a disc of sky
			ctx.fillStyle = css(L.skyTop);
			ctx.beginPath();
			ctx.arc(mx + 13, my - 8, 26, 0, Math.PI * 2);
			ctx.fill();
		}
		// soft clouds drifting low
		if (L.clouds > 0.01) {
			ctx.fillStyle = `rgba(255,255,255,${0.55 * L.clouds})`;
			for (const [cx, cy, s] of [
				[0.18, 0.42, 1],
				[0.46, 0.3, 0.8],
				[0.78, 0.46, 1.1],
				[0.93, 0.24, 0.7],
			]) {
				for (const [dx, dy, r] of [
					[0, 0, 46],
					[-50, 12, 34],
					[52, 10, 38],
					[18, -18, 34],
				]) {
					ctx.beginPath();
					ctx.ellipse(
						cx * w + dx * s,
						cy * horizon + dy * s,
						r * s * 1.4,
						r * s * 0.8,
						0,
						0,
						Math.PI * 2,
					);
					ctx.fill();
				}
			}
		}
		// the city: rooftops in two rows, windows lit after dark
		for (const [row, shade, top] of [
			[0, "#2a2d36", 0.62],
			[1, "#16181e", 0.7],
		] as [number, string, number][]) {
			let x = -20 + row * 37;
			let n = row * 11;
			while (x < w) {
				const bw = 60 + ((n * 37) % 70);
				const bh = h * (1 - top) + ((n * 53) % 90) - row * 30;
				const y = h - bh;
				ctx.fillStyle = shade;
				ctx.fillRect(x, y, bw, bh);
				if (L.city > 0.01) {
					for (let wy = y + 14; wy < h - 10; wy += 22)
						for (let wx = x + 10; wx < x + bw - 12; wx += 18) {
							const lit = ((wx * 13 + wy * 7 + n) % 11) / 11;
							if (lit < 0.45 * L.city) {
								ctx.fillStyle = `rgba(255,214,140,${0.9 * L.city})`;
								ctx.fillRect(wx, wy, 8, 11);
							}
						}
				}
				x += bw + 6;
				n++;
			}
		}
	};
}

// ---------------------------------------------------------------- painters

/**
 * @param {Project} p
 * @param {number} i
 * @returns {import('./textures').Painter}
 */
function cardPainter(p: Project, i: number) {
	return (ctx, w, h) => {
		ctx.fillStyle = "#f4f4f2";
		ctx.fillRect(0, 0, w, h);
		ctx.fillStyle = "#d6d6d6";
		for (let y = 132; y < h - 20; y += 34) ctx.fillRect(28, y, w - 56, 2);
		ctx.fillStyle = "#111";
		ctx.fillRect(28, 96, w - 56, 3);
		ctx.font = `700 22px ${FONT.mono}`;
		ctx.fillText(`No. ${String(i + 1).padStart(2, "0")}`, 30, 46);
		const year = p.endDate ? `${p.date}–${p.endDate}` : p.date;
		ctx.textAlign = "right";
		ctx.fillText(year.toUpperCase(), w - 30, 46);
		ctx.textAlign = "left";
		ctx.font = `800 50px ${FONT.sans}`;
		ctx.fillText(p.name, 28, 88, w - 56);
		ctx.font = `400 22px ${FONT.mono}`;
		ctx.fillStyle = "#333";
		wrap(ctx, p.summary, w - 60, 6).forEach((l, n) => ctx.fillText(l, 30, 156 + n * 34));
		ctx.fillStyle = "#111";
		ctx.font = `700 18px ${FONT.mono}`;
		ctx.fillText(p.stackList.slice(0, 3).join(" · ").toUpperCase(), 30, h - 24, w - 60);
	};
}

/** @type {import('./textures').Painter} */
function clockFace(ctx, w, h) {
	const r = w / 2;
	ctx.fillStyle = "#f2f1ec";
	ctx.fillRect(0, 0, w, h);
	ctx.save();
	ctx.translate(r, h / 2);
	ctx.fillStyle = "#151515";
	for (let i = 0; i < 60; i++) {
		const a = (i / 60) * Math.PI * 2;
		const big = i % 5 === 0;
		ctx.save();
		ctx.rotate(a);
		ctx.fillRect(big ? -5 : -2, -r + 14, big ? 10 : 4, big ? 34 : 14);
		ctx.restore();
	}
	ctx.font = `400 46px ${FONT.pixel}`;
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	for (const [n, a] of [
		["12", 0],
		["3", 0.25],
		["6", 0.5],
		["9", 0.75],
	]) {
		const t = Number(a) * Math.PI * 2;
		ctx.fillText(String(n), Math.sin(t) * (r - 92), -Math.cos(t) * (r - 92));
	}
	ctx.restore();
}

/**
 * This month, with today ringed.
 * @param {Date} today
 * @returns {import('./textures').Painter}
 */
function calendarPage(today: Date) {
	return (ctx, w, h) => {
		ctx.fillStyle = "#f4f3ee";
		ctx.fillRect(0, 0, w, h);
		ctx.fillStyle = "#151515";
		ctx.fillRect(0, 0, w, 96);
		ctx.fillStyle = "#f4f3ee";
		ctx.textAlign = "center";
		ctx.font = `400 34px ${FONT.pixel}`;
		ctx.fillText(today.toLocaleDateString("en-GB", { month: "long" }).toUpperCase(), w / 2, 52);
		ctx.font = `400 18px ${FONT.mono}`;
		ctx.fillText(String(today.getFullYear()), w / 2, 80);
		ctx.fillStyle = "#151515";
		const cell = (w - 30) / 7;
		ctx.font = `700 16px ${FONT.mono}`;
		"MTWTFSS".split("").forEach((d, i) => ctx.fillText(d, 15 + cell * (i + 0.5), 128));
		const first = new Date(today.getFullYear(), today.getMonth(), 1);
		const days = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
		const lead = (first.getDay() + 6) % 7;
		ctx.font = `400 22px ${FONT.mono}`;
		for (let d = 1; d <= days; d++) {
			const k = lead + d - 1;
			const x = 15 + cell * ((k % 7) + 0.5);
			const y = 170 + Math.floor(k / 7) * 48;
			ctx.fillStyle = d < today.getDate() ? "#9a9a9a" : "#151515";
			ctx.fillText(String(d), x, y);
			if (d === today.getDate()) {
				ctx.strokeStyle = "#151515";
				ctx.lineWidth = 4;
				ctx.beginPath();
				ctx.ellipse(x, y - 8, 21, 19, -0.2, 0, Math.PI * 2);
				ctx.stroke();
			}
		}
		ctx.textAlign = "left";
	};
}

/**
 * One article as a printed sheet: its number and date, the title, a few
 * lines about it, its tags.
 * @param {Post} post
 * @param {number} no
 * @returns {import('./textures').Painter}
 */
function sheetPainter(post: Post, no: number) {
	return (ctx, w, h) => {
		ctx.fillStyle = "#f5f4ef";
		ctx.fillRect(0, 0, w, h);
		ctx.fillStyle = "#111";
		ctx.font = `400 22px ${FONT.pixel}`;
		ctx.fillText(`NO. ${String(no).padStart(2, "0")}`, 26, 46);
		ctx.textAlign = "right";
		ctx.font = `400 19px ${FONT.mono}`;
		ctx.fillText(
			new Date(post.meta.date)
				.toLocaleDateString("en-GB", {
					day: "2-digit",
					month: "short",
					year: "numeric",
				})
				.toUpperCase(),
			w - 26,
			46,
		);
		ctx.textAlign = "left";
		ctx.fillRect(26, 62, w - 52, 3);
		let size = 44;
		ctx.font = `800 ${size}px ${FONT.sans}`;
		let lines = wrap(ctx, post.meta.title, w - 52, 6);
		while (lines.length > 4 && size > 32) {
			ctx.font = `800 ${(size -= 3)}px ${FONT.sans}`;
			lines = wrap(ctx, post.meta.title, w - 52, 6);
		}
		lines.slice(0, 5).forEach((l, n) => ctx.fillText(l, 26, 112 + n * size * 1.1));
		let y = 112 + Math.min(5, lines.length) * size * 1.1 + 10;
		ctx.fillStyle = "#3a3a3a";
		ctx.font = `400 20px ${FONT.mono}`;
		for (const l of wrap(ctx, post.meta.description ?? "", w - 52, 5)) {
			if (y > h - 90) break;
			ctx.fillText(l, 26, y);
			y += 27;
		}
		ctx.fillStyle = "#666";
		ctx.font = `400 18px ${FONT.mono}`;
		const tags = (post.meta.tags ?? []).slice(0, 3).map((t) => `#${t}`);
		ctx.fillText(tags.join(" "), 26, h - 66, w - 52);
		ctx.fillStyle = "#111";
		ctx.fillRect(26, h - 50, w - 52, 2);
		ctx.font = `700 20px ${FONT.mono}`;
		ctx.fillText("READ →", 26, h - 20);
	};
}

/** @type {import('./textures').Painter} */
function doorHanger(ctx, w, h) {
	ctx.fillStyle = "#ececec";
	ctx.fillRect(0, 0, w, h);
	// the hole that goes over the handle
	ctx.fillStyle = "#000";
	ctx.beginPath();
	ctx.arc(w / 2, 52, 30, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillRect(w / 2 - 6, 0, 12, 52);
	ctx.fillStyle = "#111";
	ctx.textAlign = "center";
	ctx.font = `400 34px ${FONT.pixel}`;
	["DO", "NOT", "DISTURB"].forEach((l, i) => ctx.fillText(l, w / 2, 150 + i * 46, w - 16));
	ctx.font = `400 20px ${FONT.mono}`;
	ctx.fillText("deploying", w / 2, 330);
	ctx.textAlign = "left";
}

/** the six Nimbus tracks, as the poster lists them */
const TRACKS = ["FROM ZERO", "NETWORK", "WEB", "CLOUD & DEVOPS", "SECURITY", "AI & ML"];

/**
 * Nim as a flat mark: the cloud, its hard hat, eyes and a smile.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx centre
 * @param {number} cy
 * @param {number} s pixels per unit; Nim is about 78 units wide
 */
function nimMark(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
	const X = (/** @type {number} */ x) => cx + (x - 50) * s;
	const Y = (/** @type {number} */ y) => cy + (y - 58) * s;
	/** @param {number} x @param {number} y @param {number} rx @param {number} [ry] */
	const puff = (x: number, y: number, rx: number, ry: number = rx) => {
		ctx.beginPath();
		ctx.ellipse(X(x), Y(y), rx * s, ry * s, 0, 0, Math.PI * 2);
		ctx.fill();
	};
	ctx.fillStyle = "#f1f1f1";
	puff(18, 70, 6.5);
	puff(82, 70, 6.5);
	puff(50, 68, 33, 19);
	puff(33, 60, 15);
	puff(50, 50, 20);
	puff(67, 60, 15);
	// the hard hat, in the one colour the poster has
	ctx.fillStyle = "#dd9e36";
	ctx.beginPath();
	ctx.ellipse(X(50), Y(44), 16 * s, 14 * s, 0, Math.PI, Math.PI * 2);
	ctx.fill();
	ctx.beginPath();
	ctx.roundRect(X(30), Y(42.5), 40 * s, 4 * s, 2 * s);
	ctx.fill();
	ctx.fillStyle = "#0b0b0b";
	puff(42, 63, 2.6, 3.2);
	puff(58, 63, 2.6, 3.2);
	ctx.strokeStyle = "#0b0b0b";
	ctx.lineWidth = 1.8 * s;
	ctx.lineCap = "round";
	ctx.beginPath();
	ctx.arc(X(50), Y(68), 5 * s, 0.15 * Math.PI, 0.85 * Math.PI);
	ctx.stroke();
	ctx.lineCap = "butt";
}

/**
 * The Nimbus poster: Nim over the wordmark, what it teaches, and its tracks.
 * @type {import('./textures').Painter}
 */
function posterPainter(ctx, w, h) {
	ctx.fillStyle = "#0b0b0b";
	ctx.fillRect(0, 0, w, h);
	ctx.strokeStyle = "#efefef";
	ctx.lineWidth = 3;
	ctx.strokeRect(22, 22, w - 44, h - 44);
	ctx.fillStyle = "#efefef";
	ctx.font = `400 24px ${FONT.pixel}`;
	ctx.fillText("STAR PROJECT", 50, 76);
	ctx.textAlign = "right";
	ctx.fillText("OPEN SOURCE · MIT", w - 50, 76);
	ctx.textAlign = "left";
	ctx.fillRect(50, 96, w - 100, 3);

	// Nim, with the things it teaches orbiting as dots on two rings
	const cx = w / 2;
	const cy = 290;
	ctx.strokeStyle = "#4a4a4a";
	ctx.lineWidth = 2;
	ctx.setLineDash([4, 10]);
	for (const [rx, ry, tilt] of [
		[290, 92, -0.18],
		[215, 150, 0.32],
	]) {
		ctx.beginPath();
		ctx.ellipse(cx, cy + 14, rx, ry, tilt, 0, Math.PI * 2);
		ctx.stroke();
	}
	ctx.setLineDash([]);
	ctx.fillStyle = "#efefef";
	for (let i = 0; i < 6; i++) {
		const a = (i / 6) * Math.PI * 2 + 0.5;
		const [rx, ry, tilt] = i % 2 ? [290, 92, -0.18] : [215, 150, 0.32];
		const x = Math.cos(a) * rx;
		const y = Math.sin(a) * ry;
		ctx.fillRect(
			cx + x * Math.cos(tilt) - y * Math.sin(tilt) - 7,
			cy + 14 + x * Math.sin(tilt) + y * Math.cos(tilt) - 7,
			14,
			14,
		);
	}
	nimMark(ctx, cx, cy, 3.3);

	ctx.fillStyle = "#efefef";
	ctx.font = `800 150px ${FONT.sans}`;
	ctx.fillText("NIMBUS", 46, 590, w - 92);
	ctx.font = `500 35px ${FONT.sans}`;
	wrap(ctx, "Learn the technology behind the internet by playing.", w - 100, 2).forEach((l, n) =>
		ctx.fillText(l, 50, 648 + n * 44),
	);

	// the tracks, as tickets in two rows of three
	const gap = 12;
	const tw = (w - 100 - gap * 2) / 3;
	ctx.font = `400 19px ${FONT.pixel}`;
	ctx.textAlign = "center";
	ctx.lineWidth = 2;
	ctx.strokeStyle = "#efefef";
	TRACKS.forEach((t, i) => {
		const x = 50 + (i % 3) * (tw + gap);
		const y = 746 + Math.floor(i / 3) * 62;
		if (i === 0) {
			ctx.fillStyle = "#efefef";
			ctx.fillRect(x, y, tw, 50);
			ctx.fillStyle = "#0b0b0b";
		} else {
			ctx.strokeRect(x, y, tw, 50);
			ctx.fillStyle = "#efefef";
		}
		ctx.fillText(t, x + tw / 2, y + 33, tw - 14);
	});
	ctx.textAlign = "left";
	ctx.fillStyle = "#efefef";
	ctx.font = `400 22px ${FONT.mono}`;
	ctx.fillText("▶ nimbus.farhanaulianda.my.id", 50, h - 58);
	ctx.textAlign = "right";
	ctx.fillText("ID · EN", w - 50, h - 58);
	ctx.textAlign = "left";
}

/**
 * @param {Job[]} work
 * @param {{ title: string, event: string, date: string }[]} talks
 * @returns {import('./textures').Painter}
 */
function whiteboardPainter(work: Job[], talks: { title: string; event: string; date: string }[]) {
	return (ctx, w, h) => {
		ctx.fillStyle = "#f3f3f3";
		ctx.fillRect(0, 0, w, h);
		ctx.fillStyle = "rgba(0,0,0,0.05)";
		ctx.fillRect(0, 0, w, 6);
		ctx.strokeStyle = "#151515";
		ctx.fillStyle = "#151515";
		ctx.lineCap = "round";
		ctx.font = `800 64px ${FONT.sans}`;
		ctx.fillText("career.log", 60, 110);
		ctx.lineWidth = 6;
		ctx.beginPath();
		ctx.moveTo(60, 128);
		ctx.lineTo(430, 132);
		ctx.stroke();
		// the timeline, oldest on the left
		const jobs = [...work].reverse();
		const y = 470;
		ctx.lineWidth = 5;
		ctx.beginPath();
		ctx.moveTo(70, y);
		ctx.lineTo(w - 70, y + 6);
		ctx.stroke();
		ctx.beginPath();
		ctx.moveTo(w - 90, y - 14);
		ctx.lineTo(w - 66, y + 6);
		ctx.lineTo(w - 92, y + 24);
		ctx.stroke();
		const step = Math.min(430, (w - 700) / Math.max(1, jobs.length - 1));
		jobs.forEach((job, i) => {
			const x = 110 + i * step;
			const up = i % 2 === 0;
			ctx.beginPath();
			ctx.arc(x, y + 3, 13, 0, Math.PI * 2);
			ctx.fill();
			ctx.lineWidth = 3;
			ctx.beginPath();
			ctx.moveTo(x, y + (up ? -16 : 20));
			ctx.lineTo(x, y + (up ? -70 : 74));
			ctx.stroke();
			const ty = up ? y - 200 : y + 120;
			ctx.font = `700 26px ${FONT.mono}`;
			ctx.fillText(`${job.startDate}`.toUpperCase(), x - 20, ty);
			ctx.font = `800 30px ${FONT.sans}`;
			wrap(ctx, job.position, 300, 2).forEach((l, n) => ctx.fillText(l, x - 20, ty + 40 + n * 34));
			ctx.font = `400 24px ${FONT.mono}`;
			ctx.fillText(`@ ${job.company}`, x - 20, ty + 112, 300);
		});
		if (talks[0]) {
			// a sticky note for the talk
			ctx.save();
			ctx.translate(w - 470, 40);
			ctx.rotate(0.04);
			ctx.fillStyle = "#d9d9d9";
			ctx.fillRect(0, 0, 400, 230);
			ctx.fillStyle = "#151515";
			ctx.font = `400 22px ${FONT.pixel}`;
			ctx.fillText("TALK", 24, 44);
			ctx.font = `800 28px ${FONT.sans}`;
			wrap(ctx, talks[0].title, 350, 3).forEach((l, n) => ctx.fillText(l, 24, 92 + n * 34));
			ctx.font = `400 20px ${FONT.mono}`;
			ctx.fillText(`${talks[0].event} · ${talks[0].date}`, 24, 210, 350);
			ctx.restore();
		}
	};
}

/**
 * The AWS mark in monochrome: the lowercase wordmark and the smile arrow.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 */
function awsMark(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
	ctx.fillStyle = "#111";
	ctx.textAlign = "center";
	ctx.font = `800 76px ${FONT.sans}`;
	ctx.fillText("aws", cx, cy + 6);
	// the smile: a crescent, thickest in the middle and pointed at both ends
	const [lx, ly] = [cx - 68, cy + 22];
	const [ex, ey] = [cx + 50, cy + 30];
	const [qx, qy] = [cx - 8, cy + 66];
	ctx.beginPath();
	ctx.moveTo(lx, ly);
	ctx.quadraticCurveTo(qx, qy, ex, ey);
	ctx.quadraticCurveTo(cx - 8, cy + 50, lx, ly);
	ctx.fill();
	// and its arrowhead, pointing along the curve
	const len = Math.hypot(ex - qx, ey - qy);
	const dx = (ex - qx) / len;
	const dy = (ey - qy) / len;
	ctx.beginPath();
	ctx.moveTo(ex + dx * 16, ey + dy * 16);
	ctx.lineTo(ex - dx * 6 - dy * 11, ey - dy * 6 + dx * 11);
	ctx.lineTo(ex - dx * 2, ey - dy * 2);
	ctx.lineTo(ex - dx * 6 + dy * 11, ey - dy * 6 - dx * 11);
	ctx.closePath();
	ctx.fill();
}

/**
 * A MiniMax-style mark in monochrome: rounded bars rising and falling like
 * a sound wave, drawing an M.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 */
function minimaxMark(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
	const heights = [0.45, 0.95, 0.7, 0.35, 0.7, 0.95, 0.45];
	const bar = 14;
	const gap = 8;
	const span = heights.length * bar + (heights.length - 1) * gap;
	ctx.fillStyle = "#111";
	heights.forEach((k, i) => {
		const hgt = 100 * k;
		const x = cx - span / 2 + i * (bar + gap);
		ctx.beginPath();
		ctx.roundRect(x, cy - hgt / 2, bar, hgt, bar / 2);
		ctx.fill();
	});
}

/**
 * The Google "G" in monochrome: a ring in four tones with its crossbar.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 */
function googleMark(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
	const r = 50;
	const deg = Math.PI / 180;
	ctx.lineWidth = 22;
	ctx.lineCap = "butt";
	// clockwise from the crossbar: right, bottom, left, top
	/** @type {[number, number, string][]} */
	const parts: [number, number, string][] = [
		[0, 45, "#111"],
		[45, 135, "#5a5a5a"],
		[135, 225, "#9a9a9a"],
		[225, 318, "#333"],
	];
	for (const [a, b, tone] of parts) {
		ctx.strokeStyle = tone;
		ctx.beginPath();
		ctx.arc(cx, cy, r, a * deg, b * deg);
		ctx.stroke();
	}
	ctx.fillStyle = "#111";
	ctx.fillRect(cx - 2, cy - 11, r + 11, 22);
}

/** @param {{ title: string, detail: string }} hl */
function framePainter(hl: { title: string; detail: string }) {
	/** @type {import('./textures').Painter} */
	return (ctx, w, h) => {
		ctx.fillStyle = "#efefef";
		ctx.fillRect(0, 0, w, h);
		ctx.strokeStyle = "#111";
		ctx.lineWidth = 3;
		ctx.strokeRect(18, 18, w - 36, h - 36);
		ctx.fillStyle = "#111";
		ctx.font = `400 16px ${FONT.pixel}`;
		ctx.textAlign = "center";
		ctx.fillText("PROGRAM", w / 2, 66);
		if (hl.title.startsWith("AWS")) awsMark(ctx, w / 2, 160);
		else if (hl.title.startsWith("MiniMax")) minimaxMark(ctx, w / 2, 160);
		else googleMark(ctx, w / 2, 160);
		ctx.fillStyle = "#111";
		ctx.textAlign = "center";
		ctx.font = `800 28px ${FONT.sans}`;
		wrap(ctx, hl.title, w - 70, 3).forEach((l, n) => ctx.fillText(l, w / 2, 270 + n * 32));
		ctx.font = `400 18px ${FONT.mono}`;
		ctx.fillText(hl.detail.toLowerCase(), w / 2, h - 50, w - 60);
	};
}

/**
 * A plain typographic cover: title and author, in the room's monochrome.
 * @param {Book} b
 * @returns {import('./textures').Painter}
 */
function coverPainter(b: Book) {
	return (ctx, w, h) => {
		ctx.fillStyle = "#141414";
		ctx.fillRect(0, 0, w, h);
		ctx.strokeStyle = "#e8e8e8";
		ctx.lineWidth = 4;
		ctx.strokeRect(28, 28, w - 56, h - 56);
		ctx.fillStyle = "#e8e8e8";
		ctx.textAlign = "center";
		if (b.author) {
			ctx.font = `600 34px ${FONT.mono}`;
			ctx.fillText(b.author.toUpperCase().split("").join(" "), w / 2, 112, w - 90);
		}
		// one word per line, each as large as the cover allows
		const words = b.title.toUpperCase().split(/\s+/);
		const lineH = Math.min(150, (h - 330) / words.length);
		words.forEach((word, n) => {
			let size = lineH * 1.05;
			ctx.font = `800 ${size}px ${FONT.sans}`;
			while (ctx.measureText(word).width > w - 110 && size > 30)
				ctx.font = `800 ${(size -= 4)}px ${FONT.sans}`;
			ctx.fillText(word, w / 2, 250 + n * lineH + size * 0.35);
		});
		ctx.fillRect(w / 2 - 60, h - 120, 120, 4);
		ctx.textAlign = "left";
	};
}

/**
 * @param {Book} b
 * @returns {import('./textures').Painter}
 */
function spinePainter(b: Book) {
	return (ctx, w, h) => {
		ctx.fillStyle = "#1a1a1a";
		ctx.fillRect(0, 0, w, h);
		ctx.save();
		ctx.translate(w / 2, h / 2);
		ctx.rotate(Math.PI / 2);
		ctx.fillStyle = "#e8e8e8";
		ctx.font = `800 ${Math.round(w * 0.42)}px ${FONT.sans}`;
		ctx.textAlign = "center";
		ctx.fillText(b.title.toUpperCase(), 0, w * 0.14, h - 60);
		ctx.restore();
	};
}

/**
 * @param {string} text
 * @param {boolean} [centred] the text sits in the middle of the tape
 */
function tapeLabel(text: string, centred: boolean = false) {
	/** @type {import('./textures').Painter} */
	return (ctx, w, h) => {
		ctx.fillStyle = "#ececec";
		ctx.fillRect(0, 0, w, h);
		ctx.fillStyle = "#111";
		ctx.font = `400 ${Math.round(h * 0.5)}px ${FONT.pixel}`;
		if (centred) {
			ctx.textAlign = "center";
			ctx.fillText(text, w / 2, h * 0.7, w - 30);
			ctx.textAlign = "left";
		} else ctx.fillText(text, 18, h * 0.7, w - 30);
	};
}

/**
 * Where everything sits in the hello window. Phones only see the middle of
 * the screen when the camera dives in, so they get a single column there.
 * @param {boolean} narrow
 * @param {{ network: string, username: string, url: string }[]} socials
 * @param {string | null} [spotify] profile link, when there is one
 */
function helloLayout(
	narrow: boolean,
	socials: { network: string; username: string; url: string }[],
	spotify: string | null,
) {
	const w = SCREEN_W;
	if (!narrow) {
		const win = { x: 90, y: 100, w: w - 180, h: 800 };
		const x0 = 820;
		const cw = win.x + win.w - 60 - x0;
		/** @type {Region[]} */
		const regions: Region[] = [
			{ id: "mail", x: x0, y: 318, w: cw - 140, h: 70 },
			{ id: "copy", x: x0 + cw - 124, y: 318, w: 124, h: 70 },
			...socials.map((s, i) => ({
				id: `s${i}`,
				x: x0,
				y: 420 + i * 64,
				w: cw,
				h: 58,
				url: s.url,
			})),
			{ id: "explore", x: x0, y: 440 + socials.length * 64, w: cw, h: 66 },
			{
				id: "top",
				x: win.x + win.w - 420,
				y: win.y + win.h - 70,
				w: 380,
				h: 50,
			},
		];
		if (spotify)
			regions.push({
				id: "spotify",
				x: 140,
				y: 650,
				w: 560,
				h: 112,
				url: spotify,
			});
		return {
			win,
			regions,
			big: { x: 140, y1: 400, y2: 550, size: 148 },
			note: { x: x0, y: 226, w: cw },
		};
	}
	const win = { x: 396, y: 84, w: 744, h: 846 };
	const x0 = win.x + 34;
	const cw = win.w - 68;
	/** @type {Region[]} */
	const regions: Region[] = [
		{ id: "mail", x: x0, y: 498, w: cw - 170, h: 64 },
		{ id: "copy", x: x0 + cw - 154, y: 498, w: 154, h: 64 },
		...socials.map((s, i) => ({
			id: `s${i}`,
			x: x0,
			y: 584 + i * 48,
			w: cw,
			h: 44,
			url: s.url,
		})),
		{ id: "top", x: x0, y: win.y + win.h - 56, w: cw / 2 - 8, h: 48 },
		{
			id: "explore",
			x: x0 + cw / 2 + 8,
			y: win.y + win.h - 56,
			w: cw / 2 - 8,
			h: 48,
		},
	];
	if (spotify)
		regions.push({
			id: "spotify",
			x: x0,
			y: 584 + socials.length * 48,
			w: cw,
			h: 44,
			url: spotify,
		});
	return {
		win,
		regions,
		big: { x: x0, y1: 250, y2: 375, size: 128 },
		note: { x: x0, y: 430, w: cw },
	};
}

/**
 * A macOS-style menu bar across the top of the laptop screen. The notch sits
 * in its middle, so the menus stay left of it and the status icons right.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {string} menus
 */
function menuBar(ctx: CanvasRenderingContext2D, w: number, menus: string) {
	ctx.fillStyle = "#e8e8e8";
	ctx.fillRect(0, 0, w, 52);
	ctx.fillStyle = "#060606";
	ctx.font = `800 28px ${FONT.mono}`;
	ctx.fillText("FA", 30, 36);
	ctx.font = `500 26px ${FONT.mono}`;
	ctx.fillText(menus, 96, 36, w / 2 - 200);
	// battery and wifi on the right
	const bx = w - 150;
	ctx.strokeStyle = "#060606";
	ctx.lineWidth = 3;
	ctx.strokeRect(bx, 16, 44, 22);
	ctx.fillRect(bx + 4, 20, 30, 14);
	ctx.fillRect(bx + 46, 22, 4, 10);
	for (let i = 0; i < 3; i++) {
		ctx.beginPath();
		ctx.arc(bx - 40, 40, 8 + i * 8, Math.PI * 1.25, Math.PI * 1.75);
		ctx.stroke();
	}
	ctx.font = `500 26px ${FONT.mono}`;
	ctx.textAlign = "right";
	ctx.fillText("FA_", w - 26, 36);
	ctx.textAlign = "left";
}

/**
 * @param {'code' | 'hello'} mode
 * @param {ScreenState} state
 * @param {RoomContent} content
 * @returns {import('./textures').Painter}
 */
function screenPainter(mode: "code" | "hello", state: ScreenState, content: RoomContent) {
	return (ctx, w, h) => {
		ctx.fillStyle = "#060606";
		ctx.fillRect(0, 0, w, h);
		ctx.fillStyle = "#ededed";
		if (mode === "hello") {
			paintHello(ctx, w, h, state, content);
			menuBar(ctx, w, "Hello   File   Edit   View");
			return;
		}
		menuBar(ctx, w, "Terminal   Shell   Edit");
		ctx.fillStyle = "#ededed";
		ctx.font = `400 42px ${FONT.mono}`;
		[
			"$ whoami",
			"farhan aulianda",
			"$ cd ~/projects && ls",
			"cyoops  llmao  kutautin  nimbus",
			"$ bun run dev",
			"  ready on :5173",
			"$ terraform apply",
			"  apply complete! resources: 12 added",
			"$ git push origin main",
			`$ ${state.typed ?? ""}_`,
		].forEach((l, n) => ctx.fillText(l, 60, 132 + n * 80));
	};
}

/**
 * The Spotify mark: a disc with three sound waves cut into it.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 * @param {string} disc
 * @param {string} waves
 */
function spotifyMark(
	ctx: CanvasRenderingContext2D,
	cx: number,
	cy: number,
	r: number,
	disc: string,
	waves: string,
) {
	ctx.fillStyle = disc;
	ctx.beginPath();
	ctx.arc(cx, cy, r, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = waves;
	ctx.lineCap = "round";
	for (let i = 0; i < 3; i++) {
		const y = cy - r * 0.3 + i * r * 0.3;
		const span = r * (0.6 - i * 0.08);
		ctx.lineWidth = r * (0.16 - i * 0.025);
		ctx.beginPath();
		ctx.moveTo(cx - span, y);
		ctx.quadraticCurveTo(cx, y - r * 0.22, cx + span * 0.92, y + r * 0.12);
		ctx.stroke();
	}
	ctx.lineCap = "butt";
}

/**
 * Follow on Spotify: a card on wide screens, a row like the others on phones.
 * @param {CanvasRenderingContext2D} ctx
 * @param {Region} r
 * @param {boolean} on hovered
 * @param {boolean} narrow
 */
function paintSpotify(ctx: CanvasRenderingContext2D, r: Region, on: boolean, narrow: boolean) {
	const ink = on ? "#070707" : "#ededed";
	const paper = on ? "#ededed" : "#070707";
	if (narrow) {
		if (on) {
			ctx.fillStyle = paper;
			ctx.fillRect(r.x, r.y, r.w, r.h);
		}
		spotifyMark(ctx, r.x + 30, r.y + r.h / 2, 16, ink, paper);
		ctx.fillStyle = ink;
		ctx.font = `700 28px ${FONT.mono}`;
		ctx.fillText("Follow me on Spotify", r.x + 60, r.y + r.h / 2 + 10, r.w - 120);
		ctx.font = `400 22px ${FONT.pixel}`;
		ctx.textAlign = "right";
		ctx.fillText("↗", r.x + r.w - 14, r.y + r.h / 2 + 10);
		ctx.textAlign = "left";
		return;
	}
	if (!on) {
		ctx.fillStyle = "#ededed";
		ctx.fillRect(r.x + 6, r.y + 6, r.w, r.h); // hard shadow
	}
	ctx.fillStyle = paper;
	ctx.fillRect(r.x, r.y, r.w, r.h);
	ctx.strokeStyle = "#ededed";
	ctx.lineWidth = 3;
	ctx.strokeRect(r.x, r.y, r.w, r.h);
	spotifyMark(ctx, r.x + 72, r.y + r.h / 2, 42, ink, paper);
	ctx.fillStyle = ink;
	ctx.font = `700 34px ${FONT.mono}`;
	ctx.fillText("Follow me on Spotify  ↗", r.x + 136, r.y + r.h / 2 + 12, r.w - 160);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {ScreenState} state
 * @param {RoomContent} content
 */
function paintHello(
	ctx: CanvasRenderingContext2D,
	w: number,
	h: number,
	state: ScreenState,
	content: RoomContent,
) {
	const L = helloLayout(!!state.narrow, content.socials, content.spotify);
	const { win } = L;
	// desktop: dotted wallpaper and a menu bar
	ctx.fillStyle = "#2b2b2b";
	for (let y = 80; y < h; y += 32) for (let x = 16; x < w; x += 32) ctx.fillRect(x, y, 4, 4);
	// the window, with a hard shadow
	ctx.fillStyle = "#3a3a3a";
	ctx.fillRect(win.x + 14, win.y + 14, win.w, win.h);
	ctx.fillStyle = "#070707";
	ctx.fillRect(win.x, win.y, win.w, win.h);
	ctx.strokeStyle = "#ededed";
	ctx.lineWidth = 3;
	ctx.strokeRect(win.x, win.y, win.w, win.h);
	ctx.fillStyle = "#ededed";
	ctx.fillRect(win.x, win.y, win.w, 48);
	ctx.strokeStyle = "#070707";
	for (let i = 0; i < 3; i++) ctx.strokeRect(win.x + 18 + i * 28, win.y + 14, 18, 18);
	ctx.fillStyle = "#070707";
	ctx.font = `400 22px ${FONT.pixel}`;
	ctx.fillText("HELLO.APP · CONTACT", win.x + 120, win.y + 32);

	ctx.fillStyle = "#ededed";
	ctx.font = `800 ${L.big.size}px ${FONT.sans}`;
	ctx.fillText("SAY", L.big.x, L.big.y1);
	ctx.fillText("HELLO_", L.big.x, L.big.y2);
	ctx.fillStyle = "#9a9a9a";
	ctx.font = `400 28px ${FONT.mono}`;
	wrap(ctx, "Always open to interesting conversations and collaborations.", L.note.w, 3).forEach(
		(l, n) => ctx.fillText(l, L.note.x, L.note.y + n * 34),
	);

	for (const r of L.regions) {
		const on = state.hover === r.id;
		if (r.id === "spotify") {
			paintSpotify(ctx, r, on, !!state.narrow);
			continue;
		}
		const button = r.id === "mail" || r.id === "copy" || r.id === "explore";
		if (button || on) {
			if (button && !on) {
				ctx.fillStyle = "#ededed";
				ctx.fillRect(r.x + 6, r.y + 6, r.w, r.h); // hard shadow
			}
			ctx.fillStyle = on ? "#ededed" : "#070707";
			ctx.fillRect(r.x, r.y, r.w, r.h);
			ctx.strokeStyle = "#ededed";
			ctx.lineWidth = 3;
			ctx.strokeRect(r.x, r.y, r.w, r.h);
		}
		ctx.fillStyle = on ? "#070707" : "#ededed";
		const mid = r.y + r.h / 2 + 10;
		if (r.id === "mail") {
			ctx.font = `700 28px ${FONT.mono}`;
			ctx.fillText(`✉ ${content.email}`, r.x + 22, mid, r.w - 40);
		} else if (r.id === "copy") {
			ctx.font = `700 28px ${FONT.mono}`;
			ctx.textAlign = "center";
			ctx.fillText(state.copied ? "Copied!" : "Copy", r.x + r.w / 2, mid, r.w - 16);
			ctx.textAlign = "left";
		} else if (r.id === "top") {
			ctx.font = `400 22px ${FONT.pixel}`;
			ctx.textAlign = state.narrow ? "left" : "right";
			ctx.fillText(
				state.narrow ? "BACK UP ↑" : "BACK TO THE ROOM ↑",
				state.narrow ? r.x + 12 : r.x + r.w - 12,
				mid,
			);
			ctx.textAlign = "left";
		} else if (r.id === "explore") {
			ctx.font = `400 ${state.narrow ? 22 : 26}px ${FONT.pixel}`;
			ctx.textAlign = "center";
			ctx.fillText(state.narrow ? "EXPLORE ▶" : "▶ EXPLORE THE ROOM", r.x + r.w / 2, mid, r.w - 20);
			ctx.textAlign = "left";
		} else {
			const s = content.socials[Number(r.id.slice(1))];
			ctx.font = `700 28px ${FONT.mono}`;
			ctx.fillText(s.network.toUpperCase(), r.x + 14, mid);
			ctx.font = `400 22px ${FONT.pixel}`;
			ctx.textAlign = "right";
			ctx.fillText(`@${s.username.replace(/^@/, "")}  ↗`, r.x + r.w - 14, mid);
			ctx.textAlign = "left";
			if (!on) {
				ctx.fillStyle = "#3a3a3a";
				ctx.fillRect(r.x, r.y + r.h + 2, r.w, 2);
			}
		}
	}
	ctx.fillStyle = "#7a7a7a";
	ctx.font = `400 20px ${FONT.pixel}`;
	if (!state.narrow)
		ctx.fillText(`© ${new Date().getFullYear()} FARHAN AULIANDA`, win.x + 40, win.y + win.h - 37);
}
