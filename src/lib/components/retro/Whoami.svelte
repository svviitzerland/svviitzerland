<script lang="ts">
import { reveal } from "#lib/retro/actions";
import { CODING_SINCE } from "#lib/retro/content";
import SectionHead from "./SectionHead.svelte";

const years = new Date().getFullYear() - CODING_SINCE;
</script>

<section class="sec" data-side="right">
	<div class="col panel">
		<SectionHead n={1} title="Whoami" kicker="$ cat about.txt" />
		<div class="story">
			<p class="hello" {@attach reveal()}>Hi, I'm Farhan.</p>
			<p {@attach reveal()} style="--i: 1;">
				I'm 21, from Indonesia. Around the internet, people know me as <b>svviitzerland</b>. Why
				that name?
			</p>
			<p {@attach reveal()} style="--i: 2;">
				Well... I've always dreamed of moving to Switzerland one day. Until I get there, I carry the
				dream in my username.
			</p>
			<p {@attach reveal()} style="--i: 3;">
				I wrote my first line of code {years} years ago and never stopped. I love AI, cloud and
				security, and when I am not building, I am usually hunting bugs on Bugcrowd.
			</p>
			<p {@attach reveal()} style="--i: 4;">
				That's me in the hoodie. Everything on these walls is something I made, so look around.
			</p>
		</div>
	</div>
</section>

<style>
.story p {
	font-size: 15px;
	line-height: 1.75;
	color: #cfcfcf;
}
.story p + p {
	margin-top: 10px;
}
.story .hello {
	font: 800 clamp(24px, 2.6vw, 32px) / 1.15 var(--font-display);
	letter-spacing: -0.02em;
	color: var(--ink);
	margin-bottom: 4px;
}
.story b {
	color: var(--ink);
	font-weight: 700;
}
@media (max-width: 560px) {
	.story p {
		font-size: 13px;
		line-height: 1.6;
	}
	.story .hello {
		font-size: 22px;
	}
}
</style>
