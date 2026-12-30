<script lang="ts">
import NoSignal from "#lib/components/retro/NoSignal.svelte";
import { SECTIONS } from "#lib/retro/content";
import { goto } from "$app/navigation";
import { resolve } from "$app/paths";
import { page } from "$app/state";

/*
 * The room is a television: every section is a channel, and a link
 * switches the set on at one. An address that leads nowhere is a channel
 * with nothing on it, so this page is a dead channel: static, the set's
 * own readout, and the channels there are to tune to instead.
 */

const lost = $derived(page.status === 404);
const last = String(SECTIONS.length - 1).padStart(2, "0");
/** @param {number} i */
const pad = (i: number) => String(i).padStart(2, "0");

// a number key tunes straight to its channel, like a remote
/** @param {KeyboardEvent} e */
function onKey(e: KeyboardEvent) {
	if (e.metaKey || e.ctrlKey || e.altKey) return;
	const n = Number(e.key);
	if (e.key.length === 1 && n >= 0 && n < SECTIONS.length) {
		const id = SECTIONS[n].id;
		goto(id === "top" ? resolve("") : resolve(`?open=${id}`));
	}
}
</script>

<svelte:head>
	<title>{lost ? "No signal" : "Signal lost"} | Farhan Aulianda</title>
	<meta name="robots" content="noindex">
</svelte:head>

<svelte:window onkeydown={onKey} />

<NoSignal />

<header class="hud">
	<a href={resolve("")} class="brand" aria-label="Back to the room">
		<span class="mark">FA</span><span class="blink">_</span>
	</a>
	<p class="label where">
		?? / {last} <span class="sep">·</span>
		{lost ? "NO SIGNAL" : "SIGNAL LOST"}
	</p>
</header>

<main class="err">
	<section class="panel screen">
		<p class="label">ch ?? · {lost ? "no signal" : "signal lost"}</p>
		<h1 class="code" data-text={page.status}>{page.status}</h1>
		<pre class="log">{[
	`> tune ${page.url.pathname}`,
	lost
		? "> error: nothing is broadcasting on this channel"
		: `> error: ${page.error?.message ?? "the picture dropped out"}`,
	"> the hacker is looking for the remote ...",
	lost ? "> suggestion: pick a channel below" : "> suggestion: try again in a moment",
].join("\n")}<span class="blink">█</span></pre>
		<a class="key" href={resolve("")}>← Back to the room</a>
	</section>

	<nav class="panel channels" aria-label="Channels">
		<p class="label">tune to <span class="hint">· or press 0–{SECTIONS.length - 1}</span></p>
		<ol>
			{#each SECTIONS as s, i (s.id)}
				<li>
					<a href={s.id === "top" ? resolve("") : resolve(`?open=${s.id}`)}>
						<span class="no">{pad(i)}</span>
						<span class="name">{s.label}</span>
						<span class="go" aria-hidden="true">↵</span>
					</a>
				</li>
			{/each}
		</ol>
	</nav>
</main>

<style>
.hud {
	position: fixed;
	inset: 0 0 auto 0;
	z-index: 50;
	display: flex;
	align-items: center;
	justify-content: space-between;
	height: 52px;
	padding: 0 clamp(16px, 3vw, 36px);
	background: linear-gradient(rgb(8 8 8 / 0.9), rgb(8 8 8 / 0));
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
.sep,
.hint {
	color: var(--dim);
}
.err {
	position: relative;
	z-index: 1;
	min-height: 100svh;
	display: grid;
	grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
	align-items: center;
	gap: clamp(20px, 4vw, 48px);
	max-width: 1080px;
	margin: 0 auto;
	padding: 84px clamp(16px, 4vw, 40px) 40px;
}
.screen {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 22px;
	padding: clamp(20px, 3vw, 36px);
}
.code {
	position: relative;
	font: 800 clamp(96px, 18vw, 220px) / 0.85 var(--font-display);
	letter-spacing: -0.06em;
	animation: shake 3.2s steps(1) infinite;
}
.code::after {
	content: attr(data-text);
	position: absolute;
	inset: 0;
	color: transparent;
	-webkit-text-stroke: 1px var(--dim);
	transform: translate(8px, 6px);
	z-index: -1;
}
@keyframes shake {
	0%,
	90%,
	100% {
		transform: none;
	}
	92% {
		transform: translate(4px, -2px) skewX(-4deg);
	}
	95% {
		transform: translate(-3px, 1px);
	}
}
.log {
	font: 400 14px / 1.8 var(--font-mono);
	color: var(--dim);
	white-space: pre-wrap;
	word-break: break-word;
}
.channels {
	padding: 22px 0 10px;
}
.channels > .label {
	padding: 0 22px 12px;
	border-bottom: 1px solid rgb(236 236 236 / 0.18);
}
.channels a {
	display: grid;
	grid-template-columns: auto 1fr auto;
	align-items: center;
	gap: 14px;
	padding: 9px 22px;
	font: 700 13px var(--font-mono);
	letter-spacing: 0.08em;
	color: var(--ink);
}
.channels .no {
	font: 400 11px var(--font-pixel);
	color: var(--dim);
}
.channels .go {
	opacity: 0;
}
.channels a:hover,
.channels a:focus-visible {
	background: var(--ink);
	color: var(--paper);
	outline: none;
}
.channels a:hover .no,
.channels a:focus-visible .no {
	color: var(--paper);
}
.channels a:hover .go,
.channels a:focus-visible .go {
	opacity: 1;
}
@media (max-width: 760px) {
	.err {
		grid-template-columns: 1fr;
		align-items: start;
	}
}
@media (prefers-reduced-motion: reduce) {
	.code {
		animation: none;
	}
}
</style>
