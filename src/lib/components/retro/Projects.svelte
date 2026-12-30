<script lang="ts">
import { projects } from "#lib/retro/content";
import { ui } from "#lib/retro/ui.svelte";
import PanBar from "./PanBar.svelte";
import SectionHead from "./SectionHead.svelte";
</script>

<section class="sec" data-side="board">
	<div class="col panel cap">
		<SectionHead n={3} title="Projects" kicker="the corkboard" compact />
		<p class="hint">
			Everything I have shipped, pinned up with string between them.
			<span class="mouse"><b>Click a card</b></span><span class="touch"><b>Tap a card</b></span> to
			open it.
		</p>
		<PanBar id="projects" phoneOnly />
		<ul class="sr-only">
			{#each projects as p, i (p.name)}
				<li><button type="button" onclick={() => (ui.project = i)}>{p.name} ({p.date})</button></li>
			{/each}
		</ul>
	</div>
</section>
