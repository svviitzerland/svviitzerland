<script lang="ts">
import { onMount } from "svelte";

let x = $state(-100);
let y = $state(-100);
let rx = $state(-100);
let ry = $state(-100);
let hot = $state(false);
let picking = $state(false);
let enabled = $state(false);

onMount(() => {
	if (!window.matchMedia("(pointer: fine)").matches) return;
	enabled = true;
	let raf = 0;
	/** @param {PointerEvent} e */
	const move = (e: PointerEvent) => {
		x = e.clientX;
		y = e.clientY;
		hot = e.target instanceof Element && !!e.target.closest("a, button, .key, input, summary");
	};
	const loop = () => {
		picking = document.documentElement.classList.contains("picking");
		// once the ring has caught up, stop touching the page every frame
		if (Math.abs(x - rx) > 0.05 || Math.abs(y - ry) > 0.05) {
			rx += (x - rx) * 0.22;
			ry += (y - ry) * 0.22;
		}
		raf = requestAnimationFrame(loop);
	};
	window.addEventListener("pointermove", move);
	loop();
	document.documentElement.classList.add("custom-cursor");
	return () => {
		window.removeEventListener("pointermove", move);
		cancelAnimationFrame(raf);
		document.documentElement.classList.remove("custom-cursor");
	};
});
</script>

{#if enabled}
	<div class="dot" style="transform: translate({x}px, {y}px)"></div>
	<div class={["ring", { hot: hot || picking }]} style="transform: translate({rx}px, {ry}px)">
		<span class="label">{Math.round(x)},{Math.round(y)}</span>
	</div>
{/if}

<style>
:global(html.custom-cursor),
:global(html.custom-cursor *) {
	cursor: none;
}
.dot,
.ring {
	position: fixed;
	left: 0;
	top: 0;
	z-index: 200;
	pointer-events: none;
	mix-blend-mode: difference;
}
.dot {
	width: 6px;
	height: 6px;
	margin: -3px 0 0 -3px;
	background: #fff;
}
.ring {
	width: 28px;
	height: 28px;
	margin: -14px 0 0 -14px;
	border: 1px solid #fff;
	transition:
		width 0.15s steps(3),
		height 0.15s steps(3),
		margin 0.15s steps(3);
}
.ring.hot {
	width: 48px;
	height: 48px;
	margin: -24px 0 0 -24px;
}
.ring .label {
	position: absolute;
	left: calc(100% + 6px);
	top: 100%;
	font-size: 9px;
	color: #fff;
	white-space: nowrap;
}
</style>
