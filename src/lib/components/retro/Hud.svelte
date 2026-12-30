<script lang="ts">
import { onMount } from "svelte";
import { SECTIONS } from "#lib/retro/content";
import { PRESETS } from "#lib/retro/daylight";
import { sound } from "#lib/retro/sound";
import { scrollToSection, stage } from "#lib/retro/stage";

let { active = 0, progress = 0 } = $props();
let clock = $state("--:--:--");
/** which time of day the room shows: the real time, or a preset */
let preset = $state(0);
function nextTime() {
	preset = (preset + 1) % PRESETS.length;
	stage.scene?.setClock(PRESETS[preset].hour);
}
/** @type {import('#lib/retro/sound').SoundState} */
let soundState: import("#lib/retro/sound").SoundState = $state("waiting");
// the press that unlocks the audio must not also switch it off
let wasWaiting = false;
function toggleSound() {
	if (wasWaiting) sound.unlock();
	else sound.setEnabled(soundState === "off");
}

onMount(() => {
	const tick = () =>
		(clock = new Intl.DateTimeFormat("en-GB", {
			hour: "2-digit",
			minute: "2-digit",
			second: "2-digit",
			hourCycle: "h23",
		}).format(new Date()));
	tick();
	const id = setInterval(tick, 1000);
	const stop = sound.subscribe((s) => (soundState = s));
	return () => {
		clearInterval(id);
		stop();
	};
});

// the room in order; the star project counts as part of the work
/** @type {[string, string, string[]][]} */
const links: [string, string, string[]][] = [
	["whoami", "ABOUT", ["whoami"]],
	["nimbus", "PROJECTS", ["nimbus", "projects"]],
	["experience", "CAREER", ["experience"]],
	["toolbox", "TOOLBOX", ["toolbox"]],
	["books", "BOOKS", ["books"]],
	["writing", "WRITING", ["writing"]],
	["contact", "CONTACT", ["contact"]],
];
const here = $derived(SECTIONS[active]?.id ?? "");
</script>

<header class="hud">
	<button
		type="button"
		class="brand"
		onclick={() => scrollToSection("top")}
		aria-label="Back to top"
	>
		<span class="mark">FA</span><span class="blink">_</span>
	</button>
	<p class="label where" aria-live="polite">
		{String(active).padStart(2, "0")} / {String(SECTIONS.length - 1).padStart(2, "0")}
		<span class="sep">·</span>
		{SECTIONS[active].label}
	</p>
	<nav>
		{#each links as [id, text, covers] (id)}
			<a
				href="#{id}"
				class={["label", { on: covers.includes(here) }]}
				aria-current={covers.includes(here) ? "location" : undefined}
				onclick={(e) => (e.preventDefault(), scrollToSection(id))}
				>{text}</a
			>
		{/each}
		<button
			type="button"
			class={["label", "snd", { off: soundState === "off", waiting: soundState === "waiting" }]}
			aria-pressed={soundState === "on"}
			aria-label={soundState === "on" ? "Turn sound off" : "Turn sound on"}
			onpointerdown={() => (wasWaiting = soundState === "waiting")}
			onclick={toggleSound}
		>
			<span class="bars" aria-hidden="true"><i></i><i></i><i></i></span>
			{#if soundState === "waiting"}
				<span class="mouse">CLICK FOR SOUND</span><span class="touch">TAP FOR SOUND</span>
			{:else}
				{soundState === "on" ? "SOUND ON" : "SOUND OFF"}
			{/if}
		</button>
		<button
			type="button"
			class={["label", "clock", { set: preset > 0 }]}
			title="Change the time of day in the room"
			aria-label="Time of day in the room: {preset ? PRESETS[preset].id : "your local time"}"
			onclick={nextTime}
		>
			{preset ? PRESETS[preset].id.toUpperCase() : clock}
		</button>
	</nav>
	<div class="bar" style="transform: scaleX({progress})"></div>
</header>

<ol class="index" aria-label="Sections">
	{#each SECTIONS as s, i (s.id)}
		<li>
			<button
				type="button"
				class={{ on: i === active }}
				onclick={() => scrollToSection(s.id)}
				aria-label={s.label}
			>
				<span class="label">{String(i).padStart(2, "0")}</span>
			</button>
		</li>
	{/each}
</ol>

<style>
.hud {
	position: fixed;
	inset: 0 0 auto 0;
	z-index: 50;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 1rem;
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
.sep {
	color: var(--dim);
	margin: 0 0.4em;
}
nav {
	display: flex;
	align-items: center;
	gap: clamp(12px, 2vw, 26px);
}
nav a:hover,
nav a.on {
	color: var(--ink);
	text-decoration: underline;
	text-underline-offset: 4px;
}
/* the sound switch: three little bars that dance while it plays */
.snd {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	color: var(--ink);
	pointer-events: auto;
}
.snd.off {
	color: var(--dim);
}
/* wanted but still locked by the browser: blink until someone clicks */
.snd.waiting {
	animation: blink 1.05s steps(1) infinite;
}
.bars {
	display: inline-flex;
	align-items: flex-end;
	gap: 2px;
	height: 10px;
}
.bars i {
	width: 2px;
	height: 100%;
	background: currentColor;
	animation: bar 0.9s steps(3) infinite alternate;
}
.bars i:nth-child(2) {
	animation-delay: -0.3s;
}
.bars i:nth-child(3) {
	animation-delay: -0.6s;
}
.snd.off .bars i,
.snd.waiting .bars i {
	height: 2px;
	animation: none;
}
@keyframes bar {
	from {
		height: 20%;
	}
	to {
		height: 100%;
	}
}
@media (prefers-reduced-motion: reduce) {
	.bars i {
		animation: none;
		height: 60%;
	}
}
.clock.set {
	text-decoration: underline;
	text-underline-offset: 4px;
}
.clock {
	color: var(--ink);
	min-width: 9ch;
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
.index {
	position: fixed;
	right: clamp(10px, 1.6vw, 22px);
	top: 50%;
	z-index: 40;
	display: flex;
	flex-direction: column;
	gap: 6px;
	transform: translateY(-50%);
}
.index button {
	display: block;
	padding: 2px 4px;
	border: 1px solid transparent;
}
.index button.on {
	border-color: var(--ink);
}
.index button.on .label {
	color: var(--ink);
}
/* mid widths: the highlighted nav item already says where you are */
@media (min-width: 861px) and (max-width: 1100px) {
	.where {
		display: none;
	}
}
@media (max-width: 860px) {
	nav a,
	.index {
		display: none;
	}
	.where {
		display: none;
	}
}
</style>
