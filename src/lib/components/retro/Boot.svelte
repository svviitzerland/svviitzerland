<script lang="ts">
import { onMount } from "svelte";

let { ondone } = $props();

const LINES = [
	"FA-BIOS v3.0   (C) 2026 FARHAN AULIANDA",
	"",
	"CPU  : CAFFEINE @ 4.20 GHZ ............ OK",
	"MEM  : 640K OUGHT TO BE ENOUGH ........ OK",
	"GPU  : 1-BIT DITHER ENGINE ............ OK",
	"NET  : AP-SOUTHEAST-3 ................. OK",
	"MOUNT /DEV/PORTFOLIO .................. OK",
	"",
	"LOADING THE HACKER ...",
];

let shown = $state(0);
let ready = $state(false);
let leaving = $state(false);

function finish() {
	if (leaving) return;
	leaving = true;
	setTimeout(() => ondone?.(), 260);
}

onMount(() => {
	const timers = LINES.map((_, i) => setTimeout(() => (shown = i + 1), 90 + i * 110));
	timers.push(setTimeout(() => (ready = true), 90 + LINES.length * 110));
	const skip = () => finish();
	window.addEventListener("keydown", skip, { once: true });
	return () => {
		timers.forEach(clearTimeout);
		window.removeEventListener("keydown", skip);
	};
});
</script>

<button type="button" class={["boot", { leaving }]} onclick={finish} aria-label="Skip intro">
	<pre>{LINES.slice(0, shown).join("\n")}<span class="blink">█</span></pre>
	{#if ready}
		<p class="label press blink">
			<span class="mouse">PRESS ANY KEY</span><span class="touch">TAP TO START</span>
		</p>
		<p class="label hint">♪ sound on</p>
	{/if}
</button>

<style>
.boot {
	position: fixed;
	inset: 0;
	z-index: 100;
	display: flex;
	flex-direction: column;
	justify-content: center;
	padding: 8vw;
	background: var(--paper);
	color: var(--ink);
	text-align: left;
	cursor: pointer;
	transition: clip-path 0.26s steps(6);
	clip-path: inset(0 0 0 0);
}
.boot.leaving {
	clip-path: inset(50% 0 50% 0);
}
pre {
	font: 400 clamp(12px, 1.5vw, 16px) / 1.7 var(--font-mono);
	white-space: pre-wrap;
}
.press {
	margin-top: 2rem;
	color: var(--ink);
}
.hint {
	margin-top: 10px;
	opacity: 0.6;
}
</style>
