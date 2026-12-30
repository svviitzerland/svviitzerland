import * as THREE from "three";
import { mergeStatic } from "./bake";
import { lightAt, localHour } from "./daylight";
import { buildHacker } from "./hacker";
import { createPath, smoother } from "./path";
import type { Pickable } from "./room";
import { buildRoom, SHELF_W, SPOTS } from "./room";
import { repaintWhenFontsReady } from "./textures";

/*
 * The 3D stage behind the home page: a hooded hacker in a small room whose
 * walls hold the portfolio. Scrolling moves the camera from board to board
 * and finally into the laptop screen.
 *
 * The look comes from one post pass: luminance is quantized into four
 * tones with ordered dithering between them, and edges found in the depth
 * and normal buffers are inked in, like a printed comic.
 */

const INK = new THREE.Color("#ececec");
const PAPER = new THREE.Color("#090909");

/** Camera stops and framing for each portfolio section. */
type Shot = {
	id: string;
	pos: [number, number, number];
	look: [number, number, number];
	film: number;
	gaze: THREE.Vector3 | "camera";
	enter?: [number, number, number];
	exit?: [number, number, number];
	phone?: number;
};

const SHOTS: Shot[] = [
	{
		id: "hero",
		pos: [-2.2, 1.8, 2.6],
		look: [0.55, 1.05, -0.35],
		film: -5,
		gaze: SPOTS.screen,
	},
	{
		id: "whoami",
		pos: [1.25, 1.32, 0.78],
		look: [0.3, 1.16, 0.02],
		film: 5,
		gaze: "camera",
	},
	{
		id: "nimbus",
		pos: [0.05, 1.42, 0.55],
		look: [1.3, 1.36, 1.8],
		film: -7,
		gaze: SPOTS.nimbus,
	},
	// from above his head, so the hood hides none of the lower row of cards
	{
		id: "projects",
		pos: [-1.4, 1.96, 0],
		look: [1.5, 1.6, 0],
		film: 0,
		gaze: SPOTS.projects,
	},
	{
		id: "experience",
		pos: [0.35, 1.5, -0.12],
		look: [0.35, 1.48, -2.5],
		film: 0,
		gaze: SPOTS.experience,
	},
	{
		id: "toolbox",
		pos: [-2.62, 1.34, -0.4],
		look: [-2.62, 1.28, -2.5],
		film: 0,
		gaze: SPOTS.toolbox,
		phone: 0.8,
	},
	{
		id: "books",
		pos: [-2.3, 1.42, -1.3],
		look: [-4.1, 1.3, -1.3],
		film: 0,
		gaze: SPOTS.books,
	},
	{
		// at the foot of the bed, looking down at the sheets spread on it
		id: "writing",
		pos: [-3.46, 1.62, 1.02],
		look: [-3.55, 0.48, 2.72],
		film: 10,
		gaze: SPOTS.writing,
		phone: 0.85,
	},
	{
		id: "contact",
		pos: [0.64, 0.935, 0],
		look: [1.04, 0.912, 0],
		film: 0,
		gaze: SPOTS.screen,
		// slip in over the hacker's right shoulder rather than through him
		enter: [0.5, 1.25, 1.0],
	},
];

/**
 * Boards wider than the screen let the camera slide along them. `right` is
 * the board's left-to-right direction as seen by the camera.
 * @type {Record<string, { width: number, right: THREE.Vector3 }>}
 */
const TRUCK: Record<string, { width: number; right: THREE.Vector3 }> = {
	projects: { width: 2.62, right: new THREE.Vector3(0, 0, 1) },
	experience: { width: 1.9, right: new THREE.Vector3(1, 0, 0) },
	toolbox: { width: 2.1, right: new THREE.Vector3(1, 0, 0) },
	books: { width: SHELF_W + 0.1, right: new THREE.Vector3(0, 0, -1) },
};

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const FRAG = /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tDepth;
uniform sampler2D tNormal;
uniform vec2 uRes;
uniform float uNear;
uniform float uFar;
uniform float uLine;
uniform float uDot;
uniform float uFlash;
uniform vec3 uInk;
uniform vec3 uPaper;
varying vec2 vUv;

float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }

float linearDepth(vec2 uv) {
	float d = texture2D(tDepth, uv).x * 2.0 - 1.0;
	return 2.0 * uNear * uFar / (uFar + uNear - d * (uFar - uNear));
}

void main() {
	vec3 c = pow(texture2D(tScene, vUv).rgb, vec3(1.0 / 2.2));
	float l = dot(c, vec3(0.299, 0.587, 0.114));
	vec2 v = vUv - 0.5;
	l = clamp(l * (1.0 - dot(v, v) * 0.8) + uFlash, 0.0, 1.0);

	// four tones, dithered where one tone hands over to the next
	float t = l * 3.0;
	float tone = (floor(t) + step(bayer4(gl_FragCoord.xy / uDot) + 0.02, fract(t))) / 3.0;
	vec3 col = mix(uPaper, uInk, tone);

	// everything in the room is grey except a few flowers (red roses, pink
	// lilies); where the scene is clearly coloured, let a faint, muted
	// version of its own hue through, still in the same four dithered tones
	float top = max(c.r, max(c.g, c.b));
	float chroma = (top - min(c.r, min(c.g, c.b))) / max(top, 0.001);
	float tinted = step(0.25, chroma) * step(0.08, top);
	vec3 hue = c / max(top, 0.001);
	col = mix(col, col * mix(vec3(1.0), hue, 0.7) + hue * 0.06, tinted);

	// ink lines from depth and normal discontinuities
	vec2 o = uLine / uRes;
	float z = linearDepth(vUv);
	float dz = 0.0;
	float dn = 0.0;
	vec3 n = texture2D(tNormal, vUv).rgb;
	for (int i = 0; i < 4; i++) {
		vec2 k = i == 0 ? vec2(o.x, 0.0) : i == 1 ? vec2(-o.x, 0.0) : i == 2 ? vec2(0.0, o.y) : vec2(0.0, -o.y);
		dz = max(dz, abs(linearDepth(vUv + k) - z));
		dn = max(dn, length(texture2D(tNormal, vUv + k).rgb - n));
	}
	float edge = max(step(0.04 + z * 0.025, dz), step(0.45, dn)) * step(z, uFar * 0.95);
	col = mix(col, tone > 0.5 ? uPaper : uInk, edge);
	gl_FragColor = vec4(col, 1.0);
}
`;

/** a 3-step ramp for MeshToonMaterial */
function toonRamp() {
	const data = new Uint8Array([60, 60, 60, 255, 150, 150, 150, 255, 255, 255, 255, 255]);
	const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
	tex.minFilter = THREE.NearestFilter;
	tex.magFilter = THREE.NearestFilter;
	tex.needsUpdate = true;
	return tex;
}

/**
 * @typedef {import('./room').RoomContent} RoomContent
 * @typedef {import('./room').Pickable} Pickable
 */

/** @typedef {'step'} WalkEvent */

/** stiffness of the spring that carries the camera along its path */
const OMEGA = 5;
const UP = new THREE.Vector3(0, 1, 0);

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{
 *   reducedMotion?: boolean, content: RoomContent, onSettle?: (shot: number) => void,
 *   onWalk?: (event: WalkEvent) => void, onHover?: (item: Pickable | null) => void
 * }} options
 *   `onSettle` hears which shot the camera has come to rest on, or -1 once it moves off;
 *   `onWalk` hears footsteps while exploring;
 *   `onHover` hears what the pointer is on whenever that changes, null for nothing
 */
export function createScene(
	canvas: HTMLCanvasElement,
	{ reducedMotion = false, content, onSettle, onWalk, onHover },
) {
	const renderer = new THREE.WebGLRenderer({
		canvas,
		antialias: false,
		powerPreference: "high-performance",
	});
	const fullDpr = Math.min(window.devicePixelRatio || 1, 1.5);
	// A device that cannot keep up draws fewer pixels rather than fewer
	// frames; the dither and ink lines keep the same size on screen, so it
	// mostly reads as the same picture. Fast devices never leave full size.
	// It never goes below one pixel per screen pixel: under that the boards
	// stop reading and small things (the eyes) drop out of the picture.
	const QUALITY = [...new Set([1, 0.85, 0.7].map((q) => Math.max(1, fullDpr * q)))];
	let quality = 0;
	let dpr = QUALITY[0];
	renderer.setPixelRatio(dpr);
	// the sun casts shadows through the window; the map is redrawn when needed
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFSoftShadowMap;
	renderer.shadowMap.autoUpdate = false;

	const scene = new THREE.Scene();
	scene.background = new THREE.Color(0x000000);
	scene.fog = new THREE.Fog(0x000000, 5, 11);
	const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 40);

	const ramp = toonRamp();
	const hacker = buildHacker(ramp);
	const room = buildRoom(ramp, content);
	TRUCK.toolbox.width = room.toolboxWidth + 0.1;
	// the pegboard's height follows how many tools hang on it; frame its middle
	const toolShot = SHOTS.find((s) => s.id === "toolbox");
	if (toolShot) {
		toolShot.pos[1] = room.toolboxY + 0.04;
		toolShot.look[1] = room.toolboxY - 0.02;
	}
	// fold everything that stays put into a few meshes, so it draws in a few calls
	mergeStatic(room.group, room.moving);
	// each tool moves as one piece, so its parts can be one mesh per material
	for (const tool of room.tools) mergeStatic(tool.mesh, []);
	// what the pointer can land on, fixed from here on
	const pickMeshes = room.pickables.map((p) => p.mesh);
	const pickOf = new Map(room.pickables.map((p) => [p.mesh, p]));
	// the arms keep their joints, so the right one can wave
	mergeStatic(hacker.root, [hacker.head, hacker.torso, ...hacker.shoulders]);
	mergeStatic(hacker.head, [hacker.eyes, hacker.smile]);
	scene.add(room.group, hacker.root);
	repaintWhenFontsReady();

	// light: a sky fill, a soft key, the sun (or the moon) through the window,
	// the reading lamp in the room and the laptop glow. How strong and what
	// colour each is follows the visitor's time of day (daylight.js).
	const hemi = new THREE.HemisphereLight(0xffffff, 0x404040, 1.1);
	const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
	keyLight.position.set(-2, 4, 3);
	const sun = new THREE.DirectionalLight(0xffffff, 2);
	sun.castShadow = true;
	const shadowSize = (window.innerWidth || 1200) < 860 ? 1024 : 2048;
	sun.shadow.mapSize.set(shadowSize, shadowSize);
	Object.assign(sun.shadow.camera, {
		left: -5,
		right: 5,
		top: 5,
		bottom: -5,
		near: 1,
		far: 26,
	});
	sun.shadow.bias = -0.0004;
	sun.shadow.normalBias = 0.03;
	sun.target.position.set(-0.4, 0.4, 0.6);
	scene.add(hemi, keyLight, sun, sun.target);
	// everything in the room casts and catches the sun, except the sky outside
	for (const root of [room.group, hacker.root])
		root.traverse((o) => {
			if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
		});
	room.sky.castShadow = room.sky.receiveShadow = false;
	/** the hour the clock button asks for, or null to follow the real time */
	/** @type {number | null} */
	let clockHour: number | null = null;
	let hourNow = localHour();
	const sunDir = new THREE.Vector3();
	const glow = new THREE.PointLight(0xffffff, 1.6, 1.6, 1.5);
	glow.position.set(0.86, 0.95, 0);
	scene.add(glow);

	// dust floating in the lamp light: a few soft specks, kept out of the
	// depth and normal buffers so the ink pass draws no box around each one
	const DUST = 90;
	const dustPos = new Float32Array(DUST * 3);
	for (let i = 0; i < DUST; i++)
		dustPos.set([-3 + Math.random() * 4.4, Math.random() * 2.8, -2.4 + Math.random() * 4.6], i * 3);
	const dustGeo = new THREE.BufferGeometry();
	dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
	const dust = new THREE.Points(
		dustGeo,
		new THREE.PointsMaterial({
			color: 0xffffff,
			size: 0.008,
			depthWrite: false,
		}),
	);
	scene.add(dust);
	const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
	const steam = Array.from({ length: 5 }, (_, i) => {
		const s = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), glowMat);
		s.userData.t = i / 5;
		scene.add(s);
		return s;
	});

	// render targets and the ink pass
	const target = new THREE.WebGLRenderTarget(2, 2);
	target.depthTexture = new THREE.DepthTexture(2, 2);
	const normals = new THREE.WebGLRenderTarget(2, 2);
	// both sides, so the inside of the hood inks the same as everything else
	const normalMat = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
	const post = new THREE.Scene();
	const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
	const ink = new THREE.ShaderMaterial({
		uniforms: {
			tScene: { value: target.texture },
			tDepth: { value: target.depthTexture },
			tNormal: { value: normals.texture },
			uRes: { value: new THREE.Vector2(2, 2) },
			uNear: { value: camera.near },
			uFar: { value: camera.far },
			uLine: { value: dpr },
			uDot: { value: dpr },
			uFlash: { value: 0 },
			uInk: { value: INK },
			uPaper: { value: PAPER },
		},
		vertexShader: VERT,
		fragmentShader: FRAG,
		depthTest: false,
		depthWrite: false,
	});
	post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ink));

	// state
	let width = 1;
	let height = 1;
	let narrow = false;
	/** where the scroll wants the camera, in shots; NaN until the page says */
	let goal = NaN;
	/** where the camera is along its path, and how fast it is moving */
	let travel = 0;
	let speed = 0;
	let settled = 0;
	/** progress of the push-in when the room opens on a deep link; 1 when done */
	let intro = 1;
	let typingUntil = 0;
	let typed = "";
	let screenMode: "code" | "hello" = "code";
	let screenKey = "";
	let copiedUntil = 0;
	const pointer = new THREE.Vector2(9, 9);
	const camPos = new THREE.Vector3().fromArray(SHOTS[0].pos);
	const camDir = new THREE.Vector3();
	const right = new THREE.Vector3();
	const lean = new THREE.Vector2();
	const gaze = new THREE.Vector3();
	const tmp = new THREE.Vector3();
	let film = 0;
	let yaw = 0;
	let pitch = 0;
	/** @type {Pickable | null} */
	let hovered: Pickable | null = null;
	let hoverKey = "";
	/** whether the pointer is over the room, not over page UI or off the window */
	let canPick = false;
	/** @param {Pickable | null} item */
	function setHover(item: Pickable | null) {
		hovered = item;
		const key = item ? `${item.kind}:${item.index}:${item.name ?? ""}` : "";
		if (key === hoverKey) return;
		hoverKey = key;
		onHover?.(item);
	}
	/** @type {Map<string, number>} */
	const pressedTools: Map<string, number> = new Map();
	/** sideways position on each board, 0..1 */
	/** @type {Record<string, number>} */
	const pan: Record<string, number> = {
		projects: 0.5,
		experience: 0,
		toolbox: 0.5,
		books: 0.5,
	};
	/** the same, eased, so slides glide */
	const panNow = { ...pan };
	const tmp2 = new THREE.Vector3();
	const tmp3 = new THREE.Vector3();
	const raycaster = new THREE.Raycaster();

	// Exploring: a walk round the room in your own eyes. WASD or the arrow
	// keys (a stick on phones) move, the mouse or a drag looks around. The
	// door stays shut: the walk never leaves the room.
	const EYE = 1.55;
	const RADIUS = 0.24;
	const walker = {
		on: false,
		/** 0 on the scroll path, 1 looking through the walker's eyes */
		blend: 0,
		pos: new THREE.Vector3(),
		/** heading round y, 0 along +x, growing toward +z; and looking up or down */
		yaw: 0,
		pitch: 0,
		/** wanted motion: x to the right, y forward, each -1..1 */
		move: new THREE.Vector2(),
		run: false,
		bob: 0,
		/** aim at the middle of the view (mouse look) rather than at the pointer (taps) */
		centre: true,
	};
	const walkDir = new THREE.Vector3();
	const walkEye = new THREE.Vector3();
	const forward = new THREE.Vector3();
	const side = new THREE.Vector3();
	const stride = new THREE.Vector3();
	/** whether a walker standing at x, z would be inside a wall or the furniture */
	function blocked(/** @type {number} */ x, /** @type {number} */ z) {
		const b = room.bounds;
		if (x < b.x0 + RADIUS || x > b.x1 - RADIUS) return true;
		if (z < b.z0 + RADIUS || z > b.z1 - RADIUS) return true;
		return room.solids.some(([x0, z0, x1, z1]) => {
			const dx = x - THREE.MathUtils.clamp(x, x0, x1);
			const dz = z - THREE.MathUtils.clamp(z, z0, z1);
			return dx * dx + dz * dz < RADIUS * RADIUS;
		});
	}
	/** @param {number} dt */
	function walk(dt: number) {
		forward.set(Math.cos(walker.yaw), 0, Math.sin(walker.yaw));
		side.set(-Math.sin(walker.yaw), 0, Math.cos(walker.yaw));
		stride.copy(forward).multiplyScalar(walker.move.y).addScaledVector(side, walker.move.x);
		if (stride.lengthSq() > 1) stride.normalize();
		stride.multiplyScalar((walker.run ? 2.6 : 1.5) * dt);
		const { x, z } = walker.pos;
		// slide along whatever is in the way
		if (!blocked(x + stride.x, z)) walker.pos.x += stride.x;
		if (!blocked(walker.pos.x, z + stride.z)) walker.pos.z += stride.z;
		const moved = Math.hypot(walker.pos.x - x, walker.pos.z - z);
		const before = Math.floor(walker.bob / Math.PI);
		walker.bob += moved * 8.5;
		if (Math.floor(walker.bob / Math.PI) !== before) onWalk?.("step");
	}

	function resize() {
		width = canvas.clientWidth || window.innerWidth;
		height = canvas.clientHeight || window.innerHeight;
		narrow = width < 860;
		dpr = QUALITY[quality];
		renderer.setPixelRatio(dpr);
		renderer.setSize(width, height, false);
		const w = Math.floor(width * dpr);
		const h = Math.floor(height * dpr);
		target.setSize(w, h);
		normals.setSize(w, h);
		ink.uniforms.uRes.value.set(w, h);
		ink.uniforms.uLine.value = Math.max(1, dpr);
		ink.uniforms.uDot.value = Math.max(1, dpr);
		camera.aspect = width / height;
		camera.fov = narrow ? 60 : 40;
		if (narrow) camera.setViewOffset(width, height, 0, height * 0.16, width, height);
		else camera.clearViewOffset();
		camera.updateProjectionMatrix();
	}

	/**
	 * How far the camera can slide either way along a board wider than the view.
	 * @param {string} id
	 */
	function slackOf(id: string) {
		const info = TRUCK[id];
		const shot = SHOTS.find((s) => s.id === id);
		if (!info || !shot) return 0;
		const dist =
			tmp2.fromArray(shot.pos).distanceTo(tmp3.fromArray(shot.look)) *
			(narrow ? (shot.phone ?? 1) : 1);
		const seen = 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
		return Math.max(0, info.width - seen * 0.9) / 2;
	}

	const path = createPath(SHOTS);
	/**
	 * A shot as it stands right now: pulled in on phones, slid along its board.
	 * @type {import('./path').Place}
	 */
	function place(i, pos, look) {
		const shot = SHOTS[i];
		pos.fromArray(shot.pos);
		look.fromArray(shot.look);
		if (narrow && shot.phone) pos.sub(look).multiplyScalar(shot.phone).add(look);
		const info = TRUCK[shot.id];
		if (info) {
			const off = (panNow[shot.id] * 2 - 1) * slackOf(shot.id);
			pos.addScaledVector(info.right, off);
			look.addScaledVector(info.right, off);
		}
	}

	// saying hello on the about board: the eyes smile and the right hand waves
	const WHOAMI = SHOTS.findIndex((s) => s.id === "whoami");
	const WAVE = 2.8;
	let waveAt = -99;
	const ARM_REST = hacker.elbows[0].position.clone().normalize();
	const ARM_WAVE = new THREE.Vector3(0.24, -0.2, 0.25).normalize();
	const FORE_REST = hacker.elbows[0].children[1].position.clone().normalize();
	const FORE_WAVE = new THREE.Vector3(0.1, 1, 0.1).normalize();
	const WAVE_AXIS = new THREE.Vector3(...SHOTS[WHOAMI].pos).setY(0).normalize();
	const armDir = new THREE.Vector3();
	const foreDir = new THREE.Vector3();
	const foreTurn = new THREE.Quaternion();

	const clock = new THREE.Clock();
	let raf = 0;
	let running = true;

	// how long frames take, smoothed, and when the pace was last judged
	let pace = 1 / 60;
	let judgedAt = 0;
	// the pace before the last step down, to see whether it helped
	let paceBefore = 0;
	// set once fewer pixels turned out not to help (a phone held to 30 by
	// its battery saver is just as slow at any size), so it stays sharp
	let settledQuality = false;
	/** @param {number} raw seconds since the last frame */
	function watchPace(raw: number) {
		// a stall (a tab switch, a shader compiling) says nothing about the steady pace;
		// automated browsers (screenshots, link previews) always draw at full size
		if (raw > 0.25 || navigator.webdriver) return;
		pace += (raw - pace) * 0.05;
		const now = clock.elapsedTime;
		if (now < 4 || now - judgedAt < 2.5) return;
		judgedAt = now;
		if (paceBefore && pace > paceBefore * 0.9) {
			// the last step down bought nothing: take it back and stop trying
			quality--;
			paceBefore = 0;
			settledQuality = true;
			resize();
			return;
		}
		paceBefore = 0;
		if (settledQuality) return;
		// below about 40 frames a second, draw fewer pixels; go back up only with plenty to spare
		if (pace > 1 / 40 && quality < QUALITY.length - 1) {
			quality++;
			paceBefore = pace;
		} else if (pace < 1 / 85 && quality > 0) quality--;
		else return;
		resize();
	}

	const lastSun = new THREE.Vector3();
	let shadowTick = 0;

	function frame() {
		raf = requestAnimationFrame(frame);
		if (!running) return;
		const raw = clock.getDelta();
		watchPace(raw);
		const dt = Math.min(raw, 0.05);
		const t = clock.elapsedTime;
		const motion = reducedMotion ? 0.2 : 1;

		// camera: a critically damped spring carries it along the path toward
		// where the scroll wants it, so every move starts and ends softly
		if (!Number.isNaN(goal)) {
			const gap = goal - travel;
			if (reducedMotion) {
				travel = goal;
				speed = 0;
			} else if (Math.abs(gap) > 1.5) {
				// a jump across several boards cuts most of the way, like changing channel
				travel = goal - Math.sign(gap) * 0.65;
				speed = Math.sign(gap) * 1.2;
				ink.uniforms.uFlash.value = 0.55;
			} else {
				// phones move between sections in single swipes, so fly a little quicker
				const omega = narrow ? OMEGA * 1.3 : OMEGA;
				const top = narrow ? 3 : 2.2;
				speed += (omega * omega * gap - 2 * omega * speed) * dt;
				speed = THREE.MathUtils.clamp(speed, -top, top);
				travel += speed * dt;
			}
		}
		const glide = reducedMotion ? 1 : Math.min(1, dt * 6);
		for (const id in pan) panNow[id] += (pan[id] - panNow[id]) * glide;
		const turn = path.at(travel, place, camPos, camDir);
		const i = Math.max(0, Math.min(SHOTS.length - 1, Math.floor(travel)));
		const a = SHOTS[i];
		const b = SHOTS[Math.min(SHOTS.length - 1, i + 1)];
		gaze
			.copy(a.gaze === "camera" ? camPos : a.gaze)
			.lerp(b.gaze === "camera" ? camPos : b.gaze, turn);
		// and while you walk about, he keeps an eye on you
		if (walker.blend > 0) gaze.lerp(walker.pos, smoother(walker.blend));
		const rest = Math.round(travel);
		// a shot counts as reached while the camera eases into it, so the panel
		// comes up without waiting for the last few millimetres; leaving needs
		// the camera clearly on its way
		const off = Math.abs(travel - rest);
		const now =
			(off < 0.03 && Math.abs(speed) < 0.3) || (settled === rest && off < 0.06) ? rest : -1;
		if (now !== settled) {
			settled = now;
			// arriving at the about board, he says hello
			if (now === WHOAMI) waveAt = t;
			onSettle?.(now);
		}

		// opening on a deep link: start pulled back and a little high, then glide in
		if (intro < 1) {
			intro = Math.min(1, intro + dt / 1.8);
			const back = 1 - smoother(intro);
			camPos.addScaledVector(camDir, -0.8 * back);
			camPos.y += 0.15 * back;
		}

		// pointer parallax: the camera leans around a point ahead of it
		const px = pointer.x < 2 ? pointer.x : 0;
		const py = pointer.y < 2 ? pointer.y : 0;
		lean.x += (px - lean.x) * Math.min(1, dt * 3);
		lean.y += (py - lean.y) * Math.min(1, dt * 3);
		const sway = travel > SHOTS.length - 1.3 ? 0.015 : 0.07;
		right.crossVectors(camDir, UP).normalize();
		camera.position
			.copy(camPos)
			.addScaledVector(right, lean.x * sway)
			.addScaledVector(UP, lean.y * sway * 0.6);
		film = narrow ? 0 : a.film + (b.film - a.film) * turn;

		// exploring: walk, and hand the camera over to the walker's eyes
		if (walker.on) walk(dt);
		walker.blend = reducedMotion
			? +walker.on
			: THREE.MathUtils.clamp(walker.blend + (walker.on ? dt : -dt) / 1.3, 0, 1);
		const k = smoother(walker.blend);
		if (k > 0) {
			walkEye.copy(walker.pos);
			walkEye.y = EYE + Math.sin(walker.bob) * 0.022 * motion;
			walkDir.set(
				Math.cos(walker.pitch) * Math.cos(walker.yaw),
				Math.sin(walker.pitch),
				Math.cos(walker.pitch) * Math.sin(walker.yaw),
			);
			camera.position.lerp(walkEye, k);
			camDir.lerp(walkDir, k).normalize();
			film *= 1 - k;
		}
		tmp.copy(camera.position).addScaledVector(camDir, 1.8);
		camera.lookAt(tmp);
		camera.filmOffset = film;
		camera.fov = (narrow ? 60 : 40) + (narrow ? 12 : 30) * k;
		if (camera.view) camera.view.enabled = narrow && k < 0.5;
		camera.updateProjectionMatrix();
		camera.updateMatrixWorld();
		// on foot with the mouse, aim at whatever is in the middle of the view
		if (walker.on) {
			if (walker.centre && k > 0.9) {
				pointer.set(0, 0);
				setHover(pickAt());
			}
		}
		// otherwise look again every frame at what is under the pointer: the
		// camera moves under a pointer that stays still, and a thing must not
		// stay lifted once the view has flown on
		else setHover(canPick ? pickAt() : null);

		// the hacker: type, breathe, nod to the music, look where the camera looks
		const typing = t < typingUntil ? 2.4 : 1;
		const since = t - waveAt;
		const up =
			since < WAVE
				? smoother(Math.min(1, since / 0.45)) *
					smoother(Math.max(0, Math.min(1, (WAVE - since) / 0.5)))
				: 0;
		hacker.hands.forEach((h, n) => {
			const bob = Math.max(0, Math.sin(t * 13 * typing * motion + n * Math.PI)) * 0.016;
			h.position.y = h.userData.y + bob * (n === 0 ? 1 - up : 1);
		});
		// the right arm: the upper arm swings out, the forearm stands up and
		// rocks from side to side, as seen from the about board's camera
		const [shoulder] = hacker.shoulders;
		const [elbow] = hacker.elbows;
		armDir.copy(ARM_REST).lerp(ARM_WAVE, up).normalize();
		shoulder.quaternion.setFromUnitVectors(ARM_REST, armDir);
		foreDir
			.copy(FORE_WAVE)
			.applyAxisAngle(WAVE_AXIS, Math.sin(since * 10) * 0.2 * motion)
			.lerp(tmp.copy(FORE_REST).applyQuaternion(shoulder.quaternion), 1 - up)
			.normalize();
		elbow.quaternion
			.copy(shoulder.quaternion)
			.invert()
			.multiply(foreTurn.setFromUnitVectors(FORE_REST, foreDir));
		hacker.torso.scale.y = 1 + Math.sin(t * 1.5) * 0.008 * motion;
		const d = tmp.copy(gaze).sub(hacker.headCentre);
		const yawWant = THREE.MathUtils.clamp(Math.atan2(-d.z, d.x), -1.3, 1.3);
		const pitchWant = THREE.MathUtils.clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.3, 0.45);
		const kh = 1 - Math.exp(-dt * 4);
		yaw += (yawWant - yaw) * kh;
		pitch += (pitchWant - pitch) * kh;
		hacker.head.rotation.set(0, yaw, pitch + Math.sin(t * 4.2) * 0.02 * motion);
		// happy ^ ^ eyes while he waves, then back to his usual ones
		hacker.smile.visible = since < WAVE + 0.3;
		hacker.eyes.visible = !hacker.smile.visible && t % 4.6 > 0.13;

		// the room
		room.globe.spin.rotation.y += dt * (hovered?.kind === "nimbus" ? 1.2 : 0.3) * motion;
		room.globe.cables.forEach((c) =>
			c.packet.position.copy(c.curve.getPoint((t * 0.25 + c.offset) % 1)),
		);
		// Nim floats, a little livelier when pointed at
		const lively = hovered?.kind === "nimbus" ? 2.2 : 1;
		room.nim.group.position.y = room.nim.y + Math.sin(t * 1.7 * lively) * 0.012 * motion;
		room.nim.group.rotation.z = Math.sin(t * 1.1 * lively) * 0.06 * motion;
		// the time of day: glide toward the wanted hour the short way round the clock
		const wantHour = clockHour ?? localHour();
		const dh = ((((wantHour - hourNow) % 24) + 36) % 24) - 12;
		hourNow =
			reducedMotion || Math.abs(dh) < 0.002
				? wantHour
				: (hourNow + dh * Math.min(1, dt * 1.6) + 24) % 24;
		const day = lightAt(hourNow);
		hemi.intensity = day.hemi;
		keyLight.intensity = day.key;
		keyLight.color.setHex(day.keyColor);
		sun.intensity = day.sun;
		sun.color.setHex(day.sunColor);
		const alt = THREE.MathUtils.degToRad(day.alt);
		const az = THREE.MathUtils.degToRad(day.az);
		sunDir.set(Math.cos(alt) * Math.cos(az), Math.sin(alt), Math.cos(alt) * Math.sin(az));
		sun.position.copy(room.windowCentre).addScaledVector(sunDir, 14);
		/** @type {THREE.PointsMaterial} */ dust.material.color.setScalar(0.35 + 0.65 * day.dust);
		room.setDaylight(day);
		glow.intensity = day.glow + Math.sin(t * 8) * 0.12;
		steam.forEach((s) => {
			s.userData.t = (s.userData.t + dt * 0.22 * motion) % 1;
			const u = s.userData.t;
			s.position.set(
				1.12 + Math.sin(u * 8 + s.id) * 0.012,
				0.88 + u * 0.22,
				0.48 + Math.cos(u * 6) * 0.01,
			);
			s.visible = u < 0.8;
		});
		dust.rotation.y += dt * 0.01 * motion;
		// on foot the motes would drift right past your eye and fill the view
		dust.visible = walker.blend === 0;

		// hover: cards lift
		room.cards.forEach((card, i) => {
			const on = hovered?.kind === "project" && hovered.index === i;
			card.position.z += ((on ? 0.07 : 0.03) - card.position.z) * kh * 2;
			card.scale.setScalar(card.scale.x + ((on ? 1.07 : 1) - card.scale.x) * kh * 2);
		});
		room.liftPapers(hovered?.kind === "post" ? hovered.index : -1, dt);
		room.liftAwards(hovered?.kind === "award" ? hovered.index : -1, dt);
		// the record turns at 33 and a third, faster when you point at it
		room.vinyl.rotation.y -= dt * (hovered?.kind === "vinyl" ? 9 : 3.5) * motion;
		room.setTime(hourNow);
		room.slideWhiteboard(pan.experience);
		// a hovered book slides out of the shelf toward you
		room.books.forEach((b, i) => {
			const on = hovered?.kind === "book" && hovered.index === i;
			const z = b.base.z + (on ? 0.09 : 0);
			b.mesh.position.z += (z - b.mesh.position.z) * kh * 3;
			b.mesh.rotation.x += ((on ? 0.02 : b.tilt) - b.mesh.rotation.x) * kh * 3;
		});
		// tools lift off the pegboard when hovered or typed, and swing when picked
		room.tools.forEach((tool, i) => {
			const d = tool.mesh.userData;
			const since = pressedTools.get(tool.name);
			if (since !== undefined && since !== d.pressed) {
				d.pressed = since;
				d.spin += (i % 2 ? 2.6 : -2.6) * d.kick * motion;
			}
			const on =
				(hovered?.kind === "tool" && hovered.index === i) ||
				(since !== undefined && t - since < 1.1);
			d.lift += ((on ? 1 : 0) - d.lift) * Math.min(1, dt * 9);
			d.spin += (-40 * d.swing - 2.4 * d.spin) * dt;
			d.swing += d.spin * dt;
			tool.mesh.position.set(d.base.x, d.base.y + d.lift * d.raise, d.base.z + d.lift * 0.035);
			tool.mesh.rotation.z = d.swing;
		});

		// the laptop opens its hello window once the camera dives in
		// (repainted only when what it shows changes: a big canvas to upload)
		screenMode = travel > SHOTS.length - 1.6 ? "hello" : "code";
		const state = {
			typed,
			narrow,
			hover: hovered?.kind === "screen" ? hovered.name : "",
			copied: t < copiedUntil,
		};
		const key =
			screenMode === "hello" ? `hello:${state.hover}:${state.copied}:${narrow}` : `code:${typed}`;
		if (key !== screenKey) {
			screenKey = key;
			room.setScreen(screenMode, state);
		}

		ink.uniforms.uFlash.value *= 0.88;

		renderer.setRenderTarget(normals);
		scene.overrideMaterial = normalMat;
		const fog = scene.fog;
		scene.fog = null;
		const motes = dust.visible;
		dust.visible = false;
		renderer.render(scene, camera);
		dust.visible = motes;
		scene.overrideMaterial = null;
		scene.fog = fog;
		// the shadows only need redrawing when the sun moves; otherwise a few
		// times a second is plenty for the small things that move in its light
		if (lastSun.distanceToSquared(sun.position) > 1e-6 || ++shadowTick % 3 === 0) {
			lastSun.copy(sun.position);
			renderer.shadowMap.needsUpdate = true;
		}
		renderer.setRenderTarget(target);
		renderer.render(scene, camera);
		renderer.setRenderTarget(null);
		renderer.render(post, postCam);
	}

	function pickAt() {
		if (pointer.x > 1.5) return null;
		raycaster.setFromCamera(pointer, camera);
		// on foot you can only reach what is near
		raycaster.far = walker.on ? 3.2 : Infinity;
		const hits = raycaster.intersectObjects(pickMeshes, false);
		const item = hits.length ? (pickOf.get(hits[0].object) ?? null) : null;
		if (item?.kind !== "screen") return item;
		// the screen only reacts while it shows the hello window, and only on its buttons
		const uv = hits[0].uv;
		const region = screenMode === "hello" && uv ? room.regionAt(uv, narrow) : null;
		return region ? { ...item, name: region.id, url: region.url } : null;
	}

	const onVisibility = () => {
		running = !document.hidden;
		clock.getDelta();
	};
	document.addEventListener("visibilitychange", onVisibility);
	window.addEventListener("resize", resize);
	resize();
	frame();

	return {
		/**
		 * Light the room for a given hour, or follow the visitor's clock.
		 * @param {number | null} hour 0..24, or null for the real time
		 */
		setClock(hour: number | null) {
			clockHour = hour;
		},
		/** @param {number} s continuous section index, 0 to SHOTS.length - 1 */
		setScroll(s: number) {
			if (Number.isNaN(goal)) travel = s;
			goal = s;
		},
		/** open on the current shot with a short push-in, as after a deep link */
		arrive() {
			travel = goal;
			speed = 0;
			if (!reducedMotion) intro = 0;
		},
		/**
		 * Pointer in normalized device coordinates; returns what is under it.
		 * @param {number} x
		 * @param {number} y
		 * @param {boolean} [pick] false while the pointer is over page UI
		 */
		setPointer(x: number, y: number, pick: boolean = true) {
			pointer.set(x, y);
			canPick = pick;
			setHover(pick ? pickAt() : null);
			return hovered;
		},
		/** the pointer has left the window, or the finger has lifted: nothing is hovered */
		clearPointer() {
			pointer.set(9, 9);
			canPick = false;
			setHover(null);
		},
		/** @returns {Pickable | null} */
		hoveredItem() {
			return hovered;
		},
		/**
		 * @param {string} id board id
		 * @param {number} value 0..1 from the left edge to the right edge
		 */
		setPan(id: string, value: number) {
			if (id in pan) pan[id] = THREE.MathUtils.clamp(value, 0, 1);
		},
		/**
		 * Whether a board has anything to slide to on this screen.
		 * @param {string} id
		 */
		canPan(id: string) {
			if (id === "experience") return true;
			return slackOf(id) > 0.02;
		},
		/**
		 * Start or stop walking round the room. A walk starts standing behind
		 * the chair, looking at the desk.
		 * @param {boolean} on
		 */
		explore(on: boolean) {
			if (on && !walker.on) {
				walker.pos.set(-1.15, EYE, 0.95);
				walker.yaw = Math.atan2(-0.95, 1.75);
				walker.pitch = -0.1;
			}
			walker.on = on;
			walker.move.set(0, 0);
			walker.run = false;
			canPick = false;
			setHover(null);
		},
		/**
		 * Which way to walk, from the keys or the stick.
		 * @param {number} x to the right, -1..1
		 * @param {number} y forward, -1..1
		 * @param {boolean} [run]
		 */
		setMove(x: number, y: number, run: boolean = false) {
			walker.move.set(x, y);
			walker.run = run;
		},
		/**
		 * Turn the walker's head.
		 * @param {number} dx radians to the right
		 * @param {number} dy radians up
		 */
		look(dx: number, dy: number) {
			walker.yaw += dx;
			walker.pitch = THREE.MathUtils.clamp(walker.pitch + dy, -1.2, 1.2);
		},
		/** @param {boolean} centre aim with the middle of the view, not the pointer */
		aimCentre(centre: boolean) {
			walker.centre = centre;
		},
		/** @param {string[]} names tools to lift off the pegboard */
		pressTools(names: string[]) {
			const now = clock.elapsedTime;
			names.forEach((n) => pressedTools.set(n, now));
		},
		/** @param {string} ch a key pressed anywhere on the page */
		type(ch: string) {
			typingUntil = clock.elapsedTime + 0.4;
			if (ch === "Enter") typed = "";
			else if (ch === "Backspace") typed = typed.slice(0, -1);
			else if (ch.length === 1) typed = (typed + ch).slice(-28);
		},
		flash() {
			ink.uniforms.uFlash.value = 0.5;
		},
		/** show "Copied!" on the laptop for a moment */
		screenCopied() {
			copiedUntil = clock.elapsedTime + 1.6;
		},
		dispose() {
			cancelAnimationFrame(raf);
			document.removeEventListener("visibilitychange", onVisibility);
			window.removeEventListener("resize", resize);
			renderer.dispose();
			target.dispose();
			normals.dispose();
		},
	};
}

export type Stage = ReturnType<typeof createScene>;

/** @typedef {ReturnType<typeof createScene>} Stage */
