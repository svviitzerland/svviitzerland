<script lang="ts">
import { reveal } from "#lib/retro/actions";
import { nimbus } from "#lib/retro/content";
import PixelIcon from "./PixelIcon.svelte";
import SectionHead from "./SectionHead.svelte";
</script>

<section class="sec" data-side="left">
	<div class="col panel">
		<SectionHead n={2} title="Star project" kicker="open source · mit" />
		<h3 class="sr-only">{nimbus.name}: {nimbus.tagline}</h3>
		<p class="about" {@attach reveal()}>{nimbus.about}</p>
		<ul class="tracks" {@attach reveal()} style="--i: 1;" aria-label="Tracks">
			{#each nimbus.tracks as track, i (track)}
				<li><span>{String(i + 1).padStart(2, "0")}</span>{track}</li>
			{/each}
		</ul>
		<p class="about" {@attach reveal()} style="--i: 2;">
			<span class="wide">Six tracks, in {nimbus.languages}.</span>
			<span class="mouse"><b>Click the globe</b></span
			><span class="touch"><b>Tap the globe</b></span> to start playing.
		</p>

		<div class="actions" {@attach reveal()} style="--i: 3;">
			<a class="key" href={nimbus.url} target="_blank" rel="external noopener noreferrer">
				<PixelIcon name="play" size={16} /> Play Nimbus
			</a>
			<a class="key ghost" href={nimbus.source} target="_blank" rel="external noopener noreferrer">
				<PixelIcon name="code" size={16} /> Source
			</a>
		</div>
	</div>
</section>

<style>
.about {
	color: var(--dim);
	font-size: 14px;
	line-height: 1.75;
}
.about b {
	color: var(--ink);
}
/* the tracks, as a row of little tickets */
.tracks {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
	margin: 14px 0 12px;
	padding: 0;
	list-style: none;
}
.tracks li {
	display: flex;
	gap: 7px;
	padding: 5px 9px;
	border: 1px solid #4a4a4a;
	color: var(--ink);
	font-size: 11px;
	letter-spacing: 0.08em;
	text-transform: uppercase;
	white-space: nowrap;
}
.tracks span {
	color: var(--dim);
}
.actions {
	margin-top: 22px;
}
.actions {
	display: flex;
	flex-wrap: wrap;
	gap: 14px;
}
@media (max-width: 560px) {
	.about {
		font-size: 13px;
		line-height: 1.6;
	}
	.tracks {
		gap: 5px;
		margin: 10px 0 8px;
	}
	.tracks li {
		padding: 3px 7px;
		font-size: 10px;
	}
	/* phones keep the panel short: the tickets go without their numbers */
	.tracks span,
	.wide {
		display: none;
	}
}
</style>
