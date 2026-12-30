<script lang="ts">
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/800.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/700.css";
import "@fontsource/silkscreen/400.css";
import "./layout.css";
import { SECTIONS } from "#lib/retro/content";
import { resolve } from "$app/paths";
import { page } from "$app/state";

let { children } = $props();

// a post is read on the writing channel, with the same bar as the room's HUD
const reading = $derived(page.url.pathname.startsWith("/blog/") && page.status < 400);
const channel = SECTIONS.findIndex((s) => s.id === "writing");
/** how far through the post, 0..1 */
let read = $state(0);
function onScroll() {
	const max = document.documentElement.scrollHeight - innerHeight;
	read = max > 0 ? Math.min(1, scrollY / max) : 0;
}
</script>

<svelte:window onscroll={reading ? onScroll : undefined} />

{#if reading}
	<header class="blognav">
		<a href={resolve("")} class="brand" aria-label="Back to the room">
			<span class="mark">FA</span><span class="blink">_</span>
		</a>
		<p class="label where">
			{String(channel).padStart(2, "0")} / {String(SECTIONS.length - 1).padStart(2, "0")}
			<span class="sep">·</span>
			{SECTIONS[channel].label}
		</p>
		<a href={resolve("?open=writing")} class="label all">← all posts</a>
		<div class="bar" style="transform: scaleX({read})"></div>
	</header>
{/if}

{@render children()}

<!-- CRT scanlines over every page, very faint -->
<div class="scan" aria-hidden="true"></div>

<style>
.blognav {
	position: fixed;
	inset: 0 0 auto 0;
	z-index: 50;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 1rem;
	height: 52px;
	padding: 0 clamp(16px, 3vw, 36px);
	background: linear-gradient(rgb(8 8 8 / 0.95), rgb(8 8 8 / 0));
}
.brand {
	display: flex;
	align-items: center;
	gap: 2px;
	font: 700 14px var(--font-pixel);
	color: var(--ink);
}
.mark {
	padding: 3px 6px;
	background: var(--ink);
	color: var(--paper);
}
.where {
	color: var(--ink);
}
.sep {
	color: var(--dim);
}
.all {
	color: var(--ink);
}
.all:hover {
	text-decoration: underline;
	text-underline-offset: 4px;
}
.bar {
	position: absolute;
	left: 0;
	right: 0;
	bottom: 0;
	height: 2px;
	background: var(--ink);
	transform-origin: left;
}
@media (max-width: 520px) {
	.where {
		display: none;
	}
}
.scan {
	position: fixed;
	inset: 0;
	z-index: 60;
	pointer-events: none;
	background: repeating-linear-gradient(rgb(0 0 0 / 0) 0 2px, rgb(0 0 0 / 0.12) 2px 3px);
}
</style>
