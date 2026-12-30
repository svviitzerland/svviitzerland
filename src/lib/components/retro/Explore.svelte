<script lang="ts">
import { onMount } from "svelte";
import { stage } from "#lib/retro/stage";

/**
 * Walking round the room. The keys or a stick move you, the mouse (locked
 * to the view) or a drag turns your head, a click or a tap uses what is in
 * front of you. Esc pauses, and leaving goes back to the laptop.
 * @type {{
 *   onleave: () => void,
 *   onuse: (hit: import('#lib/retro/room').Pickable | null) => void,
 *   describe: (hit: import('#lib/retro/room').Pickable) => string
 * }}
 */
let { onleave, onuse, describe } = $props();

/** locked: the mouse turns the view; paused: Esc let go of it; drag: no lock, drag to look */
let mode = $state(/** @type {'locked' | 'paused' | 'drag'} */ ("drag"));
let touch = $state(false);
let aiming = $state("");
/** the stick, while a thumb holds it: where it went down and how far it is pushed */
let stick = $state(
	/** @type {{ id: number, x: number, y: number, dx: number, dy: number } | null} */ (null),
);
const REACH = 52;
let height = $state(800);

onMount(() => {
	touch = matchMedia("(hover: none), (pointer: coarse)").matches;
	const scene = stage.scene;
	if (!scene) return;
	/** @type {Record<string, boolean>} */
	const keys: Record<string, boolean> = {};
	let run = false;
	const steer = () => {
		let x = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
		let y = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
		if (stick) {
			x += stick.dx / REACH;
			y -= stick.dy / REACH;
		}
		scene.setMove(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)), run);
	};
	/** @type {Record<string, string>} */
	const CODES: Record<string, string> = {
		KeyW: "up",
		ArrowUp: "up",
		KeyS: "down",
		ArrowDown: "down",
		KeyA: "left",
		ArrowLeft: "left",
		KeyD: "right",
		ArrowRight: "right",
	};
	/** @param {KeyboardEvent} e */
	const down = (e: KeyboardEvent) => {
		if (e.key === "Escape" && mode !== "locked") return onleave();
		const dir = CODES[e.code];
		if (dir || e.code === "Space") e.preventDefault();
		if (dir) keys[dir] = true;
		run = e.shiftKey;
		steer();
	};
	/** @param {KeyboardEvent} e */
	const up = (e: KeyboardEvent) => {
		const dir = CODES[e.code];
		if (dir) keys[dir] = false;
		run = e.shiftKey;
		steer();
	};
	const blur = () => {
		for (const k in keys) keys[k] = false;
		steer();
	};

	// the mouse: locked to the view where the browser allows it
	const SENSE = 0.0024;
	let lockedAt = 0;
	const onLock = () => {
		const on = !!document.pointerLockElement;
		if (on && mode !== "locked") lockedAt = performance.now();
		if (on) mode = "locked";
		else if (mode === "locked") {
			mode = "paused";
			for (const k in keys) keys[k] = false;
			steer();
		}
		scene.aimCentre(on || touch);
	};
	const onLockError = () => {
		if (mode !== "paused") mode = "drag";
	};
	/** @type {{ id: number, x: number, y: number, moved: boolean } | null} */
	let drag: { id: number; x: number; y: number; moved: boolean } | null = null;
	/** @param {PointerEvent} e */
	const move = (e: PointerEvent) => {
		if (mode === "locked") {
			// browsers can report one wild jump just as the lock starts; skip it
			if (performance.now() - lockedAt < 250) return;
			const clip = (/** @type {number} */ v) => Math.max(-180, Math.min(180, v));
			scene.look(clip(e.movementX) * SENSE, -clip(e.movementY) * SENSE);
			return;
		}
		if (stick && e.pointerId === stick.id) {
			let dx = e.clientX - stick.x;
			let dy = e.clientY - stick.y;
			const len = Math.hypot(dx, dy);
			if (len > REACH) {
				dx *= REACH / len;
				dy *= REACH / len;
			}
			stick = { ...stick, dx, dy };
			steer();
			return;
		}
		if (drag && e.pointerId === drag.id) {
			const dx = e.clientX - drag.x;
			const dy = e.clientY - drag.y;
			if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true;
			const k = touch ? 0.0055 : 0.004;
			scene.look(dx * k, -dy * k);
			drag.x = e.clientX;
			drag.y = e.clientY;
		} else if (!touch && mode === "drag") {
			scene.setPointer((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
		}
	};
	/** @param {PointerEvent} e */
	const press = (e: PointerEvent) => {
		if (e.target instanceof Element && e.target.closest("button")) return;
		if (mode === "locked") {
			if (e.button === 0) onuse(scene.hoveredItem());
			return;
		}
		if (mode === "paused") return;
		// phones: a thumb down in the lower left takes the stick
		if (touch && !stick && e.clientX < innerWidth * 0.45 && e.clientY > innerHeight * 0.45) {
			stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
			return;
		}
		drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
	};
	/** @param {PointerEvent} e */
	const release = (e: PointerEvent) => {
		if (stick && e.pointerId === stick.id) {
			stick = null;
			steer();
			return;
		}
		if (!drag || e.pointerId !== drag.id) return;
		// a tap (or a click that did not drag) uses what is under it
		if (!drag.moved)
			onuse(
				scene.setPointer((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1)),
			);
		drag = null;
	};

	// name what is in your sights
	let raf = 0;
	const watch = () => {
		raf = requestAnimationFrame(watch);
		const hit = mode === "paused" ? null : scene.hoveredItem();
		aiming = hit ? describe(hit) : "";
		document.documentElement.classList.toggle("picking", !!hit);
	};
	watch();

	scene.aimCentre(touch);
	addEventListener("keydown", down);
	addEventListener("keyup", up);
	addEventListener("blur", blur);
	addEventListener("pointermove", move);
	addEventListener("pointerdown", press);
	addEventListener("pointerup", release);
	addEventListener("pointercancel", release);
	document.addEventListener("pointerlockchange", onLock);
	document.addEventListener("pointerlockerror", onLockError);
	// the click that started the walk may already have locked the mouse
	onLock();
	return () => {
		cancelAnimationFrame(raf);
		removeEventListener("keydown", down);
		removeEventListener("keyup", up);
		removeEventListener("blur", blur);
		removeEventListener("pointermove", move);
		removeEventListener("pointerdown", press);
		removeEventListener("pointerup", release);
		removeEventListener("pointercancel", release);
		document.removeEventListener("pointerlockchange", onLock);
		document.removeEventListener("pointerlockerror", onLockError);
		if (document.pointerLockElement) document.exitPointerLock();
		scene.setMove(0, 0);
		document.documentElement.classList.remove("picking");
	};
});

function resume() {
	mode = "drag";
	Promise.resolve(document.body.requestPointerLock?.()).catch(() => {});
}
</script>

<svelte:window bind:innerHeight={height} />

<div class={["explore", { touch, free: mode === "drag" && !touch }]}>
	<div class="bar">
		<span class="tag">EXPLORING</span>
		<span class="keys">
			{#if touch}
				stick to walk · drag to look · tap to use
			{:else}
				WASD to walk · shift to run · mouse to look · click to use · esc to stop
			{/if}
		</span>
		<button type="button" class="leave" onclick={onleave}>LEAVE ✕</button>
	</div>

	{#if mode !== "paused"}
		<div class={["aim", { on: !!aiming }]}>
			{#if !touch}
				<span class="cross"></span>
			{/if}
			{#if aiming}
				<span class="what">{aiming}</span>
			{/if}
		</div>
	{/if}

	{#if touch}
		<div
			class="stick"
			style:left="{stick ? stick.x : 84}px"
			style:top="{stick ? stick.y : height - 110}px"
		>
			<span class="knob" style:transform="translate({stick?.dx ?? 0}px, {stick?.dy ?? 0}px)"></span>
		</div>
	{/if}

	{#if mode === "paused"}
		<div class="pause">
			<p class="title">PAUSED</p>
			<div class="row">
				<button type="button" onclick={resume}>KEEP EXPLORING</button>
				<button type="button" onclick={onleave}>BACK TO THE LAPTOP</button>
			</div>
		</div>
	{/if}
</div>

<style>
.explore {
	position: fixed;
	inset: 0;
	z-index: 50;
	pointer-events: none;
	font-family: var(--font-mono);
	color: var(--ink);
}
.explore.touch,
.explore.free {
	pointer-events: auto;
	touch-action: none;
	user-select: none;
	-webkit-user-select: none;
}
.bar {
	position: absolute;
	top: 14px;
	left: 16px;
	right: 16px;
	display: flex;
	align-items: center;
	gap: 14px;
	font-size: 12px;
}
.tag {
	font-family: var(--font-pixel);
	background: var(--ink);
	color: var(--paper);
	padding: 3px 8px;
}
.keys {
	flex: 1;
	color: var(--dim);
	letter-spacing: 0.04em;
}
button {
	pointer-events: auto;
	font-family: var(--font-pixel);
	font-size: 12px;
	border: 1px solid rgb(236 236 236 / 0.5);
	background: var(--paper);
	color: var(--ink);
	padding: 6px 10px;
}
button:hover {
	background: var(--ink);
	color: var(--paper);
}
.aim {
	position: absolute;
	left: 50%;
	top: 50%;
	display: flex;
	flex-direction: column;
	align-items: center;
	transform: translate(-50%, -6px);
}
.cross {
	width: 12px;
	height: 12px;
	background:
		linear-gradient(var(--ink), var(--ink)) center / 2px 100% no-repeat,
		linear-gradient(var(--ink), var(--ink)) center / 100% 2px no-repeat;
	opacity: 0.7;
}
.aim.on .cross {
	opacity: 1;
	transform: scale(1.4) rotate(45deg);
}
.what {
	margin-top: 14px;
	padding: 4px 8px;
	background: rgb(8 8 8 / 0.85);
	border: 1px solid rgb(236 236 236 / 0.4);
	font-size: 12px;
	white-space: nowrap;
}
.touch .aim {
	top: 64px;
	transform: translateX(-50%);
}
.stick {
	position: absolute;
	width: 112px;
	height: 112px;
	margin: -56px 0 0 -56px;
	border: 1px solid rgb(236 236 236 / 0.4);
	border-radius: 50%;
	background: rgb(8 8 8 / 0.35);
	display: grid;
	place-items: center;
	pointer-events: none;
}
.knob {
	width: 44px;
	height: 44px;
	border-radius: 50%;
	background: rgb(236 236 236 / 0.85);
}
.pause {
	position: absolute;
	inset: 0;
	display: grid;
	place-content: center;
	justify-items: center;
	gap: 12px;
	background: rgb(8 8 8 / 0.6);
	pointer-events: auto;
	text-align: center;
}
.title {
	font-family: var(--font-pixel);
	font-size: 28px;
}
.row {
	display: flex;
	gap: 10px;
	flex-wrap: wrap;
	justify-content: center;
}
@media (max-width: 640px) {
	.keys {
		font-size: 10px;
	}
}
</style>
