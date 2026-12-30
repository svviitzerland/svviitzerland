<script lang="ts">
import { onMount } from "svelte";
import { toolbox } from "#lib/retro/content";
import { sound } from "#lib/retro/sound";
import { stage } from "#lib/retro/stage";
import { ui } from "#lib/retro/ui.svelte";
import PanBar from "./PanBar.svelte";
import SectionHead from "./SectionHead.svelte";

let { live = false } = $props();

const all = toolbox.flatMap(([, t]) => t);
let letter = $state("");

const matches = $derived(letter ? all.filter((t) => t.toLowerCase().startsWith(letter)) : []);
const status = $derived(
	ui.tool
		? `> picked up ${ui.tool}`
		: letter
			? `> ${letter.toUpperCase()} → ${matches.join(", ") || "nothing yet"}`
			: "",
);

/** @param {string} tool */
function tap(tool: string) {
	sound.clink();
	ui.tool = tool;
	stage.pressTools([tool]);
	stage.type(tool[0]);
}

onMount(() => {
	// typing a letter on a real keyboard lifts every tool that starts with it
	/** @param {KeyboardEvent} e */
	const onKey = (e: KeyboardEvent) => {
		if (
			!live ||
			e.metaKey ||
			e.ctrlKey ||
			(e.target instanceof Element && e.target.closest("input, textarea"))
		)
			return;
		const k = e.key.toLowerCase();
		if (!/^[a-z#]$/.test(k)) return;
		letter = k;
		ui.tool = "";
		if (all.some((t) => t.toLowerCase().startsWith(k))) sound.clink();
		stage.pressTools(all.filter((t) => t.toLowerCase().startsWith(k)));
	};
	addEventListener("keydown", onKey);

	// until someone plays with it, a random tool swings now and then
	const demo = setInterval(() => {
		if (live && !letter && !ui.tool) stage.pressTools([all[(Math.random() * all.length) | 0]]);
	}, 1600);
	return () => {
		removeEventListener("keydown", onKey);
		clearInterval(demo);
	};
});
</script>

<section class="sec" data-side="board">
	<div class="col panel cap">
		<SectionHead n={5} title="Toolbox" kicker="the workshop · {all.length} tools" compact />
		<p class="hint">
			The tools I reach for, each family on its own hooks.
			<span class="mouse"
				><b>Press a letter</b> to lift the matching tools off the board, or click one.</span
			><span class="touch"><b>Tap a tool</b> to lift it off the board.</span>
			<span class="out" aria-live="polite">{status}</span>
		</p>
		<PanBar id="toolbox" phoneOnly />
		<ul class="sr-only">
			{#each all as tool (tool)}
				<li><button type="button" onclick={() => tap(tool)}>{tool}</button></li>
			{/each}
		</ul>
	</div>
</section>

<style>
.out {
	display: block;
	margin-top: 4px;
	color: var(--ink);
	min-height: 1.4em;
}
</style>
