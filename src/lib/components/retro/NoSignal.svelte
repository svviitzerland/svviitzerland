<script lang="ts">
import { onMount } from "svelte";

/*
 * A dead channel: TV static with a rolling hold bar, drawn in the room's
 * own look (four tones, ordered dithering between them, the same ink and
 * paper, darker toward the corners). It is painted at a quarter of the
 * screen's resolution and scaled up with hard pixels, 15 frames a second,
 * so it costs next to nothing on any machine.
 */

/** @type {HTMLCanvasElement} */
let canvas: HTMLCanvasElement;

const INK = [0xec, 0xec, 0xec];
const PAPER = [0x09, 0x09, 0x09];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16);
const PX = 4;

onMount(() => {
	const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d"));
	const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
	/** the four tones, packed as canvas pixels */
	const tones = [0, 1, 2, 3].map((k) => {
		const [r, g, b] = INK.map((c, i) => Math.round(PAPER[i] + ((c - PAPER[i]) * k) / 3));
		return (255 << 24) | (b << 16) | (g << 8) | r;
	});
	let w = 0;
	let h = 0;
	/** @type {ImageData} */
	let image: ImageData;
	/** @type {Uint32Array} */
	let pixels: Uint32Array;
	const resize = () => {
		w = Math.max(1, Math.ceil(innerWidth / PX));
		h = Math.max(1, Math.ceil(innerHeight / PX));
		canvas.width = w;
		canvas.height = h;
		image = ctx.createImageData(w, h);
		pixels = new Uint32Array(image.data.buffer);
	};

	let seed = 0x9e3779b9;
	const noise = () => {
		seed ^= seed << 13;
		seed ^= seed >>> 17;
		seed ^= seed << 5;
		return (seed >>> 0) / 4294967296;
	};

	/** @param {number} t seconds */
	const draw = (t: number) => {
		// the hold bar rolls slowly down the screen
		const bar = ((t * 0.18) % 1.3) * h - 0.15 * h;
		for (let y = 0; y < h; y++) {
			const v = y / h - 0.5;
			const band = 0.22 * Math.exp(-(((y - bar) / (h * 0.07)) ** 2));
			// now and then a line tears sideways
			const tear = noise() < 0.012 ? 0.25 : 0;
			for (let x = 0; x < w; x++) {
				const u = x / w - 0.5;
				let l = noise() * 0.5 + band + tear;
				l *= 1 - (u * u + v * v) * 0.8;
				const s = Math.min(2.999, Math.max(0, l) * 3);
				const k = Math.floor(s) + (s % 1 > BAYER[(y & 3) * 4 + (x & 3)] + 0.02 ? 1 : 0);
				pixels[y * w + x] = tones[k];
			}
		}
		ctx.putImageData(image, 0, 0);
	};

	resize();
	let raf = 0;
	let last = 0;
	/** @param {number} now */
	const loop = (now: number) => {
		raf = requestAnimationFrame(loop);
		if (now - last < 1000 / 15) return;
		last = now;
		draw(now / 1000);
	};
	if (reduced) draw(0);
	else raf = requestAnimationFrame(loop);
	const onResize = () => {
		resize();
		draw(last / 1000);
	};
	addEventListener("resize", onResize);
	return () => {
		cancelAnimationFrame(raf);
		removeEventListener("resize", onResize);
	};
});
</script>

<canvas class="static" bind:this={canvas} aria-hidden="true"></canvas>

<style>
.static {
	position: fixed;
	inset: 0;
	width: 100vw;
	height: 100vh;
	z-index: 0;
	opacity: 0.4;
	image-rendering: pixelated;
	pointer-events: none;
}
</style>
