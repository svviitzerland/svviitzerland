<script lang="ts">
import { RESUME_URL, talks, work } from "#lib/retro/content";
import PanBar from "./PanBar.svelte";
import PixelIcon from "./PixelIcon.svelte";
import SectionHead from "./SectionHead.svelte";
</script>

<section class="sec" data-side="board">
	<div class="col panel cap">
		<div class="row">
			<div>
				<SectionHead n={4} title="Experience" kicker="the whiteboard" compact />
				<p class="hint">
					Every place I have worked, written up in marker from oldest to newest.
					<span class="mouse"><b>Drag the board</b></span
					><span class="touch"><b>Swipe the board</b></span> to follow the line, or grab the resume
					for the full story.
				</p>
				<PanBar id="experience" hint="slide the timeline" />
			</div>
			<a class="key" href={RESUME_URL} target="_blank" rel="external noopener noreferrer">
				<PixelIcon name="doc" size={13} /> Resume
			</a>
		</div>
		<ol class="sr-only">
			{#each work as job (job.company + job.position)}
				<li>{job.position} at {job.company}, {job.startDate} to {job.endDate}</li>
			{/each}
			{#each talks as t (t.title)}
				<li>Talk: {t.title}, {t.event} {t.date}</li>
			{/each}
		</ol>
	</div>
</section>

<style>
.row {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-end;
	justify-content: space-between;
	gap: 14px;
}
.key {
	padding: 0.5em 0.9em;
	font-size: 12px;
}
</style>
