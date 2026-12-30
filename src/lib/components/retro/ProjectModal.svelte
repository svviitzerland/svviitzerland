<script lang="ts">
import { projects } from "#lib/retro/content";
import { stage } from "#lib/retro/stage";
import { ui } from "#lib/retro/ui.svelte";
import PixelIcon from "./PixelIcon.svelte";

const p = $derived(ui.project >= 0 ? projects[ui.project] : null);
/** @type {HTMLButtonElement | undefined} */
let closeBtn: HTMLButtonElement | undefined = $state();

$effect(() => {
	if (p) {
		stage.flash();
		closeBtn?.focus();
	}
});

const close = () => (ui.project = -1);
/** @param {number} step */
const move = (step: number) =>
	(ui.project = (ui.project + step + projects.length) % projects.length);
</script>

<svelte:window
	onkeydown={(e) => {
		if (!p) return;
		if (e.key === "Escape") close();
		if (e.key === "ArrowRight") move(1);
		if (e.key === "ArrowLeft") move(-1);
	}}
/>

{#if p}
	<div class="veil" role="presentation" onclick={close}></div>
	<div class="card panel" role="dialog" aria-modal="true" aria-labelledby="project-title">
		<header>
			<span class="label"
				>No. {String(ui.project + 1).padStart(2, "0")} · {p.date}{p.endDate
					? `–${p.endDate}`
					: ""}</span
			>
			<button type="button" class="x label" bind:this={closeBtn} onclick={close} aria-label="Close">
				esc ✕
			</button>
		</header>
		<h3 id="project-title">{p.name}</h3>
		<p class="sum">{p.summary}</p>
		{#if p.highlights?.length}
			<ul>
				{#each p.highlights as h (h)}
					<li>{h}</li>
				{/each}
			</ul>
		{/if}
		<p class="stack">
			{#each p.stackList as t (t)}
				<span class="chip">{t}</span>
			{/each}
		</p>
		<footer>
			<span class="nav">
				<button
					type="button"
					class="key ghost"
					onclick={() => move(-1)}
					aria-label="Previous project"
				>
					←
				</button>
				<button type="button" class="key ghost" onclick={() => move(1)} aria-label="Next project">
					→
				</button>
			</span>
			{#if p.href}
				<a class="key" href={p.href} target="_blank" rel="external noopener noreferrer">
					Visit <PixelIcon name="arrow" size={12} />
				</a>
			{/if}
		</footer>
	</div>
{/if}

<style>
.veil {
	position: fixed;
	inset: 0;
	z-index: 80;
	background: rgb(0 0 0 / 0.55);
}
.card {
	position: fixed;
	z-index: 81;
	left: 50%;
	top: 50%;
	width: min(560px, calc(100vw - 32px));
	max-height: calc(100svh - 120px);
	overflow-y: auto;
	padding: 26px;
	transform: translate(-50%, -50%);
	background: var(--paper);
	animation: drop 0.28s steps(5);
}
@keyframes drop {
	from {
		transform: translate(-50%, -46%) rotate(-2deg);
		opacity: 0;
	}
}
header,
footer {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
}
.x:hover {
	color: var(--ink);
}
h3 {
	margin-top: 14px;
	font: 800 clamp(34px, 5vw, 48px) / 1 var(--font-display);
	letter-spacing: -0.03em;
}
.sum {
	margin-top: 14px;
	font-size: 14px;
	line-height: 1.75;
	color: #cfcfcf;
}
ul {
	margin-top: 12px;
	display: grid;
	gap: 6px;
	font-size: 13px;
	line-height: 1.6;
	color: var(--dim);
}
li::before {
	content: "> ";
	color: var(--ink);
}
.stack {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
	margin: 18px 0 22px;
}
.nav {
	display: flex;
	gap: 10px;
}
footer .key {
	padding: 0.45em 0.9em;
	font-size: 12px;
}
</style>
