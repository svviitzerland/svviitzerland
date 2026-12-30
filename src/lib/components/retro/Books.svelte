<script lang="ts">
import { books } from "#lib/retro/content";
import PanBar from "./PanBar.svelte";
import SectionHead from "./SectionHead.svelte";
</script>

<section class="sec" data-side="board">
	<div class="col panel cap">
		<SectionHead n={6} title="Bookshelf" kicker="the shelf" compact />
		<p class="hint">
			I try to learn something new every day. The one I am reading now stands in the middle, and
			every book I finish joins the shelf.
			<span class="mouse"><b>Hover a book</b></span><span class="touch"><b>Tap a book</b></span> to
			pull it out.
		</p>
		<PanBar id="books" phoneOnly />
		<ul class="sr-only">
			{#each books as b (b.title)}
				<li>
					{b.title}{b.author ? ` by ${b.author}` : ""}{b.status === "reading"
						? ", reading now"
						: ""}
				</li>
			{/each}
		</ul>
	</div>
</section>
