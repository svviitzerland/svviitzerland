<script lang="ts">
import { resolve } from "$app/paths";
import SectionHead from "./SectionHead.svelte";

let { posts = [] } = $props();
</script>

<section class="sec" data-side="right">
	<div class="col panel cap">
		<SectionHead n={7} title="Writing" kicker="the bed · {posts.length} stories" compact />
		<p class="hint">
			Notes and stories from building things. <span class="mouse"><b>Click a sheet</b></span
			><span class="touch"><b>Tap a sheet</b></span>
			to read it, or find more on
			<a
				class="ext"
				href="https://medium.com/@svviitzerland"
				target="_blank"
				rel="external noopener noreferrer"
				>Medium ↗</a
			>
		</p>
		<ul class="sr-only">
			{#each posts as post (post.slug)}
				<li><a href={resolve("/blog/[slug]", { slug: post.slug })}>{post.meta.title}</a></li>
			{/each}
		</ul>
	</div>
</section>

<style>
.ext {
	color: var(--ink);
	text-decoration: underline;
	text-underline-offset: 3px;
}
</style>
