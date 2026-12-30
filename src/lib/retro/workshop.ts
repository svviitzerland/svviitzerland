import * as THREE from "three";
import { FONT, painted } from "./textures";

type Mats = {
	metal: THREE.Material;
	steel: THREE.Material;
	dark: THREE.Material;
	handles: THREE.Material[];
	wood: THREE.Material;
	rubber: THREE.Material;
	toon: (c: number) => THREE.Material;
};
type Tool = {
	group: THREE.Group;
	outline: THREE.Vector2[][];
	hang: THREE.Vector2;
	top: number;
	bottom: number;
	pegs: number[];
	raise?: number;
	kick?: number;
};
type Builder = (s: number, n: number, m: Mats, name: string) => Tool;

/*
 * The toolbox as a workshop corner: a pegboard over a workbench with one
 * family of hand tools per category, every tool labelled with a technology.
 * Each tool hangs over its painted shadow, so lifting one off the board
 * shows where it lives.
 */

/** canvas pixels per metre on the pegboard */
const PX = 1400;

const v = (/** @type {number} */ x, /** @type {number} */ y) => new THREE.Vector2(x, y);

/**
 * @typedef {{
 *   metal: THREE.Material, steel: THREE.Material, dark: THREE.Material,
 *   handles: THREE.Material[], wood: THREE.Material, rubber: THREE.Material, toon: (c: number) => THREE.Material
 * }} Mats
 * @typedef {{
 *   group: THREE.Group, outline: THREE.Vector2[][], hang: THREE.Vector2,
 *   top: number, bottom: number, pegs: number[], raise?: number, kick?: number
 * }} Tool
 * @typedef {(s: number, n: number, m: Mats, name: string) => Tool} Builder
 */

/**
 * A flat part cut from a 2D outline, with softened edges.
 * @param {THREE.Shape} shape
 * @param {number} depth
 * @param {THREE.Material} m
 */
function slab(shape: THREE.Shape, depth: number, m: THREE.Material) {
	const g = new THREE.ExtrudeGeometry(shape, {
		depth,
		bevelEnabled: true,
		bevelThickness: 0.0015,
		bevelSize: 0.0015,
		bevelSegments: 1,
		curveSegments: 14,
	});
	g.translate(0, 0, -depth / 2);
	return new THREE.Mesh(g, m);
}

/**
 * @param {number} r0 radius at the top (or +x / +z end)
 * @param {number} r1 radius at the other end
 * @param {number} len
 * @param {THREE.Material} m
 * @param {'x' | 'y' | 'z'} [axis]
 * @param {number} [seg]
 */
function rod(
	r0: number,
	r1: number,
	len: number,
	m: THREE.Material,
	axis: "x" | "y" | "z" = "y",
	seg: number = 16,
) {
	const g = new THREE.CylinderGeometry(r0, r1, len, seg);
	if (axis === "x") g.rotateZ(-Math.PI / 2);
	if (axis === "z") g.rotateX(Math.PI / 2);
	return new THREE.Mesh(g, m);
}

/**
 * @param {THREE.Object3D} o
 * @param {number} x
 * @param {number} y
 * @param {number} [z]
 */
function at(o: THREE.Object3D, x: number, y: number, z: number = 0) {
	o.position.set(x, y, z);
	return o;
}

/** @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 */
const rect = (x0: number, y0: number, x1: number, y1: number) => [
	v(x0, y0),
	v(x1, y0),
	v(x1, y1),
	v(x0, y1),
];

/**
 * @param {number} w
 * @param {number} h
 * @param {number} r
 * @param {number} [cx]
 * @param {number} [cy]
 */
function rounded(w: number, h: number, r: number, cx: number = 0, cy: number = 0) {
	const s = new THREE.Shape();
	const x = cx - w / 2;
	const y = cy - h / 2;
	s.moveTo(x + r, y);
	s.lineTo(x + w - r, y);
	s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
	s.lineTo(x + w, y + h - r);
	s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
	s.lineTo(x + r, y + h);
	s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
	s.lineTo(x, y + r);
	s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
	return s;
}

// ---------------------------------------------------------------- the tools

/** LANGUAGES: a graded set of combination wrenches, hung by the ring end. */
/** @type {Builder} */
function wrench(s, n, m) {
	const L = 0.2 * s;
	const R = 0.017 * s;
	const r = 0.0105 * s;
	const H = 0.02 * s;
	const j = 0.0135 * s;
	const ring = new THREE.Shape().absarc(0, 0, R, 0, Math.PI * 2, false);
	ring.holes.push(new THREE.Path().absarc(0, 0, r, 0, Math.PI * 2, true));
	const a = Math.asin(j / 2 / H);
	const a0 = -Math.PI / 2 + a;
	const head = new THREE.Shape();
	head.moveTo(H * Math.cos(a0), -L + H * Math.sin(a0));
	head.absarc(0, -L, H, a0, a0 + Math.PI * 2 - 2 * a, false);
	head.lineTo(-j / 2, -L + 0.003 * s);
	head.lineTo(j / 2, -L + 0.003 * s);
	const w0 = 0.0105 * s;
	const w1 = 0.0075 * s;
	const handle = new THREE.Shape([
		v(-w0, -R * 0.7),
		v(-w1, -L / 2),
		v(-w0, -L + H * 0.75),
		v(w0, -L + H * 0.75),
		v(w1, -L / 2),
		v(w0, -R * 0.7),
	]);
	const group = new THREE.Group();
	const metal = n % 2 ? m.metal : m.steel;
	for (const sh of [ring, head, handle]) group.add(slab(sh, 0.005, metal));
	return {
		group,
		outline: [ring, head, handle].map((sh) => sh.getPoints(20)),
		hang: v(0, r - 0.0045),
		top: R,
		bottom: L + H,
		pegs: [0],
	};
}

/** FRONTEND: screwdrivers standing in a holder bar, tips down. */
/** @type {Builder} */
function screwdriver(s, n, m) {
	const sl = 0.11 * s;
	const hl = 0.08 * (0.9 + 0.1 * s);
	const group = new THREE.Group();
	const handle = m.handles[n % m.handles.length];
	group.add(at(rod(0.0125, 0.014, hl, handle, "y", 6), 0, 0.007 + hl / 2));
	group.add(
		at(
			new THREE.Mesh(
				new THREE.SphereGeometry(0.0125, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
				handle,
			),
			0,
			0.007 + hl,
		),
	);
	// a contrasting band near the bottom of the grip
	group.add(at(rod(0.0146, 0.0146, 0.011, n % 2 ? m.dark : m.handles[2], "y", 6), 0, 0.02));
	group.add(at(rod(0.006, 0.0075, 0.012, m.metal), 0, 0.002));
	group.add(at(rod(0.0032, 0.0032, sl, m.metal, "y", 10), 0, -sl / 2));
	const tip = at(rod(0.0032, 0.0006, 0.014, m.metal, "y", 4), 0, -sl - 0.006);
	if (n % 2 === 0) tip.scale.set(2.2, 1, 0.45); // flat blade; odd ones are Phillips
	group.add(tip);
	return {
		group,
		outline: [rect(-0.015, -0.002, 0.015, hl + 0.018), rect(-0.0045, -sl - 0.014, 0.0045, 0)],
		hang: v(0, 0),
		top: hl + 0.02,
		bottom: sl + 0.014,
		pegs: [],
		raise: 0.045,
		kick: 0.35,
	};
}

/** BACKEND: hammers of every kind, resting head-up on two pegs. */
/** @type {Builder} */
function hammer(s, n, m) {
	const kind = ["claw", "mallet", "peen", "sledge"][n % 4];
	const hl = 0.17 + 0.03 * s;
	const group = new THREE.Group();
	group.add(at(rod(0.0072, 0.0088, hl, m.wood, "y", 12), 0, -hl / 2));
	group.add(
		at(rod(0.0102, 0.0108, hl * 0.38, n % 2 ? m.dark : m.handles[1], "y", 12), 0, -hl * 0.8),
	);
	/** @type {THREE.Vector2[][]} */
	const outline: THREE.Vector2[][] = [rect(-0.0105, -hl, 0.0105, 0)];
	let half = 0.013;
	if (kind === "claw") {
		group.add(at(rod(0.0125, 0.0125, 0.022, m.steel, "x"), -0.038, 0));
		group.add(at(rod(0.0095, 0.0115, 0.026, m.steel, "x"), -0.016, 0));
		group.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.026, 0.02), m.steel), 0.004, 0));
		const claw = new THREE.Shape();
		claw.moveTo(0.012, 0.013);
		claw.quadraticCurveTo(0.05, 0.012, 0.07, -0.026);
		claw.lineTo(0.061, -0.028);
		claw.quadraticCurveTo(0.044, -0.004, 0.012, -0.009);
		group.add(slab(claw, 0.014, m.steel));
		outline.push(rect(-0.049, -0.0125, 0.018, 0.0125), claw.getPoints(16));
	} else if (kind === "peen") {
		group.add(at(rod(0.012, 0.012, 0.024, m.steel, "x"), -0.034, 0));
		group.add(at(rod(0.0095, 0.008, 0.05, m.steel, "x"), 0.004, 0));
		group.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.0125, 16, 10), m.steel), 0.035, 0));
		outline.push(rect(-0.046, -0.012, 0.047, 0.012));
		half = 0.012;
	} else if (kind === "mallet") {
		group.add(at(rod(0.024, 0.024, 0.085, m.rubber, "x", 22), 0, 0));
		outline.push(rect(-0.0425, -0.024, 0.0425, 0.024));
		half = 0.024;
	} else {
		group.add(at(rod(0.019, 0.019, 0.095, m.steel, "x", 8), 0, 0));
		outline.push(rect(-0.0475, -0.019, 0.0475, 0.019));
		half = 0.019;
	}
	group.scale.setScalar(0.92 + 0.08 * s);
	const k = group.scale.x;
	return {
		group,
		outline: outline.map((p) => p.map((q) => q.clone().multiplyScalar(k))),
		hang: v(0, -half * k - 0.0045),
		// the pegs sit under the head, so the whole head stands above them
		top: half * k * 2 + 0.0045,
		bottom: hl * k,
		pegs: [-0.026, 0.026],
	};
}

/** DATA: pliers with crossed handles, hung over a peg between the handles. */
/** @type {Builder} */
function pliers(s, n, m) {
	const kind = n % 3;
	const J = [0.072, 0.04, 0.05][kind];
	const jw = [0.0075, 0.0125, 0.011][kind];
	const H = 0.125 * s;
	const spread = 0.024;
	const half = [
		v(0, J),
		v(-jw * 0.45, J),
		v(-jw, J * 0.25),
		v(-jw - 0.002, -0.004),
		v(-0.004, -0.014),
		v(spread - 0.006, -H),
		v(spread + 0.007, -H + 0.004),
		v(0.01, -0.012),
		v(0.008, 0),
		v(0, 0.006),
	];
	const mirrored = half.map((p) => v(-p.x, p.y)).reverse();
	const group = new THREE.Group();
	group.add(at(slab(new THREE.Shape(half), 0.004, m.steel), 0, 0, 0.0035));
	group.add(at(slab(new THREE.Shape(mirrored), 0.004, m.steel), 0, 0, -0.0035));
	group.add(at(rod(0.0058, 0.0058, 0.015, m.metal, "z"), 0, 0));
	// rubber grips on the lower part of each handle
	const grip = n % 2 ? m.handles[0] : m.handles[2];
	/** @type {THREE.Vector2[][]} */
	const grips: THREE.Vector2[][] = [];
	for (const side of [1, -1]) {
		const p0 = v(0.004 * side, -0.016);
		const p1 = v((spread + 0.0005) * side, -H + 0.002);
		const dir = p1.clone().sub(p0).normalize();
		const nrm = v(-dir.y, dir.x).multiplyScalar(0.0075);
		const a = p0.clone().lerp(p1, 0.32);
		const pts = [a.clone().add(nrm), a.clone().sub(nrm), p1.clone().sub(nrm), p1.clone().add(nrm)];
		const sh = new THREE.Shape(side > 0 ? pts : pts.reverse());
		group.add(at(slab(sh, 0.009, grip), 0, 0, 0.0035 * side));
		grips.push(pts);
	}
	return {
		group,
		outline: [half, mirrored, ...grips],
		hang: v(0, -0.034),
		top: J + 0.034,
		bottom: H - 0.034 + 0.003,
		pegs: [0],
	};
}

/** AI / QUANTUM: multimeters that read out the tool's name, probes dangling. */
/** @type {Builder} */
function meter(_s, n, m, name) {
	const group = new THREE.Group();
	const bw = 0.084;
	const bh = 0.124;
	const cy = -0.012 - bh / 2;
	group.add(
		at(slab(rounded(bw, bh, 0.014, 0, cy), 0.022, n % 2 ? m.handles[2] : m.handles[1]), 0, 0),
	);
	group.add(at(slab(rounded(bw - 0.012, bh - 0.014, 0.008, 0, cy), 0.026, m.dark), 0, 0, 0.002));
	const lcd = new THREE.Mesh(
		new THREE.PlaneGeometry(0.058, 0.03),
		new THREE.MeshBasicMaterial({
			map: painted(290, 150, lcdPainter(name, n)).texture,
		}),
	);
	group.add(at(lcd, 0, cy + 0.032, 0.0172));
	group.add(at(rod(0.016, 0.016, 0.006, m.handles[1], "z", 24), 0, cy - 0.008, 0.016));
	const pointer = at(
		new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.02, 0.004), m.dark),
		0,
		cy - 0.008,
		0.02,
	);
	pointer.rotation.z = -0.9 + n * 0.6;
	group.add(pointer);
	// jacks and the two probe leads hanging from them
	const leads = [m.dark, m.handles[1]];
	/** @type {THREE.Vector2[][]} */
	const probes: THREE.Vector2[][] = [];
	[-0.022, 0, 0.022].forEach((x, i) => {
		group.add(at(rod(0.0048, 0.0048, 0.004, m.metal, "z", 12), x, cy - 0.044, 0.016));
		if (i === 1) return;
		const side = Math.sign(x);
		const lead = leads[i ? 1 : 0];
		const end = new THREE.Vector3(x + side * 0.018, cy - 0.085 - (i ? 0.01 : 0), 0.012);
		const curve = new THREE.CatmullRomCurve3([
			new THREE.Vector3(x, cy - 0.044, 0.02),
			new THREE.Vector3(x + side * 0.006, cy - 0.066, 0.026),
			new THREE.Vector3(x + side * 0.015, cy - 0.078, 0.018),
			end,
		]);
		group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0022, 6), lead));
		group.add(at(rod(0.0045, 0.0045, 0.04, lead, "y", 10), end.x, end.y - 0.02, end.z));
		group.add(at(rod(0.0012, 0.0012, 0.014, m.metal, "y", 6), end.x, end.y - 0.047, end.z));
		probes.push(rect(end.x - 0.005, end.y - 0.054, end.x + 0.005, end.y));
	});
	group.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0024, 6, 16), m.dark), 0, -0.004));
	return {
		group,
		outline: [rounded(bw, bh, 0.014, 0, cy).getPoints(10), ...probes],
		hang: v(0, 0.001),
		top: 0.012,
		bottom: -cy + 0.095 + 0.054,
		pegs: [0],
	};
}

/** CLOUD: tape measures, hung by their wrist straps. */
/** @type {Builder} */
function tape(s, n, m) {
	const group = new THREE.Group();
	const w = 0.07 * s;
	const h = 0.066 * s;
	const cy = -0.014 - h / 2;
	const body = [m.handles[1], m.dark, m.handles[2]][n % 3];
	const face = [m.dark, m.handles[1], m.dark][n % 3];
	group.add(slab(rounded(w, h, 0.02 * s, 0, cy), 0.028, body));
	group.add(at(rod(0.021 * s, 0.021 * s, 0.003, face, "z", 28), 0, cy, 0.0165));
	group.add(at(rod(0.0055 * s, 0.0055 * s, 0.004, m.metal, "z", 12), 0, cy, 0.0185));
	group.add(
		at(
			new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.008, 0.008), face),
			-w * 0.18,
			cy + h / 2 + 0.002,
		),
	);
	// the blade poking out, with its hook
	group.add(
		at(
			new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.0025, 0.02), m.handles[1]),
			-w / 2 - 0.008,
			cy - h / 2 + 0.006,
		),
	);
	group.add(
		at(
			new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.012, 0.02), m.metal),
			-w / 2 - 0.022,
			cy - h / 2 + 0.002,
		),
	);
	group.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0024, 6, 16), m.dark), 0, -0.004));
	return {
		group,
		outline: [
			rounded(w, h, 0.02 * s, 0, cy).getPoints(10),
			rect(-w / 2 - 0.024, cy - h / 2, -w / 2, cy - h / 2 + 0.012),
		],
		hang: v(0, 0.001),
		top: 0.012,
		bottom: -cy + h / 2,
		pegs: [0],
	};
}

/** OPS: C-clamps, from small to big, hung by the throat. */
/** @type {Builder} */
function clamp(s, n, m) {
	const k = s;
	const c = new THREE.Shape();
	c.moveTo(0.035 * k, 0.05 * k);
	c.lineTo(-0.03 * k, 0.05 * k);
	c.absarc(-0.03 * k, 0.035 * k, 0.015 * k, Math.PI / 2, Math.PI, false);
	c.lineTo(-0.045 * k, -0.035 * k);
	c.absarc(-0.03 * k, -0.035 * k, 0.015 * k, Math.PI, Math.PI * 1.5, false);
	c.lineTo(0.035 * k, -0.05 * k);
	// both jaws end in a rounded tip
	c.absarc(0.035 * k, -0.0415 * k, 0.0085 * k, -Math.PI / 2, Math.PI / 2, false);
	c.lineTo(-0.027 * k, -0.033 * k);
	c.lineTo(-0.027 * k, 0.033 * k);
	c.lineTo(0.035 * k, 0.033 * k);
	c.absarc(0.035 * k, 0.0415 * k, 0.0085 * k, -Math.PI / 2, Math.PI / 2, false);
	const group = new THREE.Group();
	group.add(slab(c, 0.012, n % 2 ? m.dark : m.handles[2]));
	const sx = 0.02 * k;
	const len = 0.075 * k;
	group.add(at(rod(0.0035, 0.0035, len, m.metal, "y", 10), sx, -0.075 * k + len / 2));
	group.add(at(rod(0.008 * k, 0.008 * k, 0.004, m.metal, "y", 16), sx, 0.0));
	group.add(at(rod(0.0028, 0.0028, 0.044 * k, m.metal, "x", 8), sx, -0.075 * k));
	return {
		group,
		outline: [
			c.getPoints(10),
			rect(sx - 0.004, -0.075 * k, sx + 0.004, 0),
			rect(sx - 0.022 * k, -0.078 * k, sx + 0.022 * k, -0.072 * k),
		],
		hang: v(0, 0.033 * k - 0.0045),
		top: 0.05 * k - (0.033 * k - 0.0045),
		bottom: 0.078 * k + 0.033 * k - 0.0045,
		pegs: [0],
	};
}

/** one builder per toolbox category, in content order */
const KINDS: Builder[] = [wrench, screwdriver, hammer, pliers, meter, tape, clamp];
/** room each tool takes on the board; hammers need the most, for their heads */
const PITCH = [0.094, 0.082, 0.152, 0.094, 0.108, 0.098, 0.12];
/** tools are modelled life size, then shrunk a little to fit the board */
const SCALE = 0.86;
/** which categories share a row: two rows of about the same width */
const ROWS = [
	[0, 2, 4],
	[1, 3, 5, 6],
];
/** a label's tape is never wider than this, in metres */
const LABEL_MAX = 0.15;
/** how tall the tape is */
const LABEL_H = 0.024;

/**
 * @param {[string, string[]][]} toolbox
 * @param {Mats} m
 */
export function buildWorkshop(toolbox: [string, string[]][], m: Mats) {
	// lay out every row: a stencilled heading, the tools, then their labels
	const GAP = 0.11;
	const MARGIN = 0.08;
	/** @type {{ tool: Tool, name: string, x: number, y: number, label: number, cat: number }[]} */
	const placed: {
		tool: Tool;
		name: string;
		x: number;
		y: number;
		label: number;
		cat: number;
	}[] = [];
	/** @type {{ text: string, x: number, w: number, y: number }[]} */
	const heads: { text: string; x: number; w: number; y: number }[] = [];
	let y = -0.035;
	let width = 0;
	const rows = ROWS.map((cats) => {
		const built = cats.map((c) => {
			const tools = toolbox[c]?.[1] ?? [];
			const count = Math.max(1, tools.length - 1);
			return tools.map((name, i) => ({
				name,
				cat: c,
				tool: KINDS[c](0.78 + (0.37 * i) / count, i, m, name),
			}));
		});
		const items = built.flat();
		const top = Math.max(...items.map((t) => t.tool.top)) * SCALE;
		const bottom = Math.max(...items.map((t) => t.tool.bottom)) * SCALE;
		const hangY = y - 0.052 - top;
		const label = hangY - bottom - 0.024;
		const w =
			cats.reduce((sum, c) => sum + PITCH[c] * SCALE * (toolbox[c]?.[1].length ?? 0), 0) +
			GAP * (cats.length - 1);
		width = Math.max(width, w);
		const row = { built, cats, top: y, hangY, label, w };
		y = label - 0.03 - 0.04;
		return row;
	});
	const W = width + MARGIN * 2;
	const H = -y - 0.01;
	for (const row of rows) {
		let x = -row.w / 2;
		row.built.forEach((tools, g) => {
			const c = row.cats[g];
			const pitch = PITCH[c] * SCALE;
			const span = pitch * tools.length;
			heads.push({ text: toolbox[c][0], x, w: span, y: row.top - 0.03 });
			tools.forEach((t, i) => {
				placed.push({
					...t,
					x: x + pitch * (i + 0.5),
					y: row.hangY,
					label: row.label - (i % 2) * 0.03,
				});
			});
			x += span + GAP;
		});
	}

	const group = new THREE.Group();
	// everything above was laid out from the top edge down; centre it
	const toBoard = (/** @type {number} */ yy) => yy + H / 2;
	const art = painted(Math.round(W * PX), Math.round(H * PX), (ctx, cw, ch) =>
		paintBoard(ctx, cw, ch, W, H, placed, heads, toBoard),
	);
	const face = new THREE.Mesh(
		new THREE.PlaneGeometry(W, H),
		new THREE.MeshBasicMaterial({
			map: art.texture,
			color: new THREE.Color(0.92, 0.92, 0.92),
		}),
	);
	face.position.z = 0.012;
	const frame = new THREE.Mesh(new THREE.BoxGeometry(W + 0.05, H + 0.05, 0.02), m.wood);
	group.add(frame, face);

	/** @type {{ mesh: THREE.Group, name: string }[]} */
	const tools: { mesh: THREE.Group; name: string }[] = [];
	// What the pointer aims at is not the tool itself but two unseen plates
	// that stay on the board: one over the place the tool hangs, one over its
	// label. A tool that lifts or swings then never slips out from under the
	// pointer, and thin tools are as easy to hit as fat ones.
	/** @type {THREE.Mesh[][]} */
	const hits: THREE.Mesh[][] = [];
	const unseen = new THREE.MeshBasicMaterial({ visible: false });
	const bounds = new THREE.Box3();
	const peg = new THREE.CylinderGeometry(0.0035, 0.0035, 0.05, 8).rotateX(Math.PI / 2);
	/** @type {Map<number, number>} category of each screwdriver holder bar, and its height */
	const bars: Map<number, number> = new Map();
	for (const p of placed) {
		const by = toBoard(p.y);
		const holder = new THREE.Group();
		holder.position.set(p.x, by, 0.04);
		const inner = p.tool.group;
		inner.position.x -= p.tool.hang.x;
		inner.position.y -= p.tool.hang.y;
		holder.scale.setScalar(SCALE);
		holder.add(inner);
		holder.userData = {
			base: holder.position.clone(),
			lift: 0,
			swing: 0,
			spin: 0,
			pressed: -1,
			raise: p.tool.raise ?? 0.03,
			kick: p.tool.kick ?? 1,
		};
		group.add(holder);
		tools.push({ mesh: holder, name: p.name });
		bounds.setFromObject(holder);
		const pad = 0.008;
		const over = new THREE.Mesh(
			new THREE.PlaneGeometry(
				bounds.max.x - bounds.min.x + pad * 2,
				bounds.max.y - bounds.min.y + pad * 2,
			),
			unseen,
		);
		over.position.set(
			(bounds.min.x + bounds.max.x) / 2,
			(bounds.min.y + bounds.max.y) / 2,
			bounds.max.z + 0.004,
		);
		const tag = new THREE.Mesh(
			new THREE.PlaneGeometry(labelWidth(p.name) + 0.008, LABEL_H + 0.008),
			unseen,
		);
		tag.position.set(p.x, toBoard(p.label), 0.016);
		group.add(over, tag);
		hits.push([over, tag]);
		for (const dx of p.tool.pegs) {
			const pin = new THREE.Mesh(peg, m.metal);
			pin.position.set(p.x + dx * SCALE, by, 0.035);
			group.add(pin);
		}
		if (!p.tool.pegs.length) bars.set(p.cat, by);
	}
	// screwdrivers stand in a holder bar instead of on pegs
	for (const [cat, by] of bars) {
		const xs = placed.filter((p) => p.cat === cat).map((p) => p.x);
		const span = Math.max(...xs) - Math.min(...xs) + 0.07;
		const bar = new THREE.Mesh(new THREE.BoxGeometry(span, 0.012, 0.06), m.steel);
		bar.position.set((Math.max(...xs) + Math.min(...xs)) / 2, by - 0.006, 0.042);
		group.add(bar);
	}

	return { group, tools, hits, width: W, height: H };
}

/**
 * About how wide a tool's label tape comes out, in metres: the painter
 * measures the real text, this only has to cover it for the pointer.
 * @param {string} name
 */
function labelWidth(name: string) {
	return Math.min(LABEL_MAX, (name.length * 0.6 * 0.015 * PX + 24) / PX);
}

/**
 * The pegboard: hole grid, a dark shadow where each tool belongs,
 * stencilled category names and embossed label tape.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cw
 * @param {number} ch
 * @param {number} W
 * @param {number} H
 * @param {{ tool: Tool, name: string, x: number, y: number, label: number }[]} placed
 * @param {{ text: string, x: number, w: number, y: number }[]} heads
 * @param {(y: number) => number} toBoard
 * @param {number} [scale]
 */
function paintBoard(
	ctx: CanvasRenderingContext2D,
	cw: number,
	ch: number,
	W: number,
	H: number,
	placed: { tool: Tool; name: string; x: number; y: number; label: number }[],
	heads: { text: string; x: number; w: number; y: number }[],
	toBoard: (y: number) => number,
	scale: number = SCALE,
) {
	const X = (/** @type {number} */ x) => (x + W / 2) * PX;
	const Y = (/** @type {number} */ y) => (H / 2 - toBoard(y)) * PX;
	ctx.fillStyle = "#767676";
	ctx.fillRect(0, 0, cw, ch);
	ctx.fillStyle = "#3c3c3c";
	const step = 0.0254 * PX;
	for (let y = step / 2; y < ch; y += step)
		for (let x = step / 2; x < cw; x += step) {
			ctx.beginPath();
			ctx.arc(x, y, 4.5, 0, Math.PI * 2);
			ctx.fill();
		}

	// shadows: each outline filled and fattened a little, as if sprayed around
	// the tool, and dropped a touch down and right so it shows while hung
	ctx.fillStyle = "#121212";
	ctx.strokeStyle = "#121212";
	ctx.lineJoin = "round";
	ctx.lineWidth = 0.006 * PX;
	for (const p of placed) {
		for (const poly of p.tool.outline) {
			ctx.beginPath();
			poly.forEach((q, i) => {
				const px = X(p.x + (q.x - p.tool.hang.x) * scale + 0.004);
				const py = Y(p.y + (q.y - p.tool.hang.y) * scale - 0.007);
				if (i) ctx.lineTo(px, py);
				else ctx.moveTo(px, py);
			});
			ctx.closePath();
			ctx.fill();
			ctx.stroke();
		}
	}

	// stencilled category names over each family, with a rule
	ctx.fillStyle = "#e4e4e4";
	ctx.textBaseline = "alphabetic";
	heads.forEach((h, i) => {
		ctx.font = `400 ${Math.round(0.024 * PX)}px ${FONT.pixel}`;
		ctx.fillText(`${String(i + 1).padStart(2, "0")} ${h.text}`, X(h.x), Y(h.y), h.w * PX);
		ctx.fillRect(X(h.x), Y(h.y) + 10, h.w * PX - 6, 4);
	});

	// label tape: white letters pressed into black tape
	const tapeH = LABEL_H * PX;
	for (const p of placed) {
		const text = p.name.toUpperCase();
		let size = Math.round(0.015 * PX);
		ctx.font = `700 ${size}px ${FONT.mono}`;
		const max = LABEL_MAX * PX;
		while (ctx.measureText(text).width > max - 24 && size > 14)
			ctx.font = `700 ${(size -= 1)}px ${FONT.mono}`;
		const tw = ctx.measureText(text).width + 24;
		const x = X(p.x) - tw / 2;
		const y = Y(p.label) - tapeH / 2;
		ctx.fillStyle = "#0c0c0c";
		ctx.beginPath();
		ctx.roundRect(x, y, tw, tapeH, 4);
		ctx.fill();
		ctx.fillStyle = "#3a3a3a";
		ctx.fillRect(x + 3, y + 3, tw - 6, 2);
		ctx.fillStyle = "#f2f2f2";
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		ctx.fillText(text, X(p.x), y + tapeH / 2 + 1);
		ctx.textAlign = "left";
		ctx.textBaseline = "alphabetic";
	}
}

/**
 * The multimeter display: the tool's name in place of a reading.
 * @param {string} name
 * @param {number} n
 * @returns {import('./textures').Painter}
 */
function lcdPainter(name: string, n: number) {
	return (ctx, w, h) => {
		ctx.fillStyle = "#d6d6d0";
		ctx.fillRect(0, 0, w, h);
		ctx.fillStyle = "#1a1a1a";
		ctx.font = `400 22px ${FONT.pixel}`;
		ctx.fillText(["DC", "AC", "HZ", "Ω"][n % 4], 12, 30);
		ctx.textAlign = "right";
		ctx.fillText("AUTO", w - 12, 30);
		ctx.textAlign = "center";
		let size = 64;
		const text = name.toUpperCase();
		ctx.font = `400 ${size}px ${FONT.pixel}`;
		while (ctx.measureText(text).width > w - 24 && size > 22)
			ctx.font = `400 ${(size -= 2)}px ${FONT.pixel}`;
		ctx.fillText(text, w / 2, h / 2 + 18 + size * 0.3);
		ctx.textAlign = "left";
	};
}
