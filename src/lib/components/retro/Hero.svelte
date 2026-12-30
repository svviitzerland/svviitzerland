<script lang="ts">
import { basics } from "#lib/retro/content";
import { scrollToSection } from "#lib/retro/stage";
import Terminal from "./Terminal.svelte";

const [first, ...rest] = basics.name.toUpperCase().split(" ");
</script>

<section class="hero">
	<div class="copy">
		<h1 class="name">
			<span>{first}</span>
			<span>{rest.join(" ")}</span>
		</h1>
		<p class="tag">{basics.role.toUpperCase()}</p>
		<p class="role">Welcome to my room. Scroll down and take a look around.</p>
		<Terminal />
	</div>
	<button type="button" class="down label" onclick={() => scrollToSection("whoami")}>
		SCROLL <span class="blink">↓</span>
	</button>
</section>

<style>
.hero {
	position: absolute;
	inset: 0;
	display: flex;
	align-items: center;
	padding: 96px clamp(20px, 6vw, 96px) 72px;
}
/* keep the copy readable over the 3D floor */
.hero::before {
	content: "";
	position: absolute;
	inset: 0;
	background: linear-gradient(
		90deg,
		rgb(8 8 8 / 0.92) 0%,
		rgb(8 8 8 / 0.75) 38%,
		rgb(8 8 8 / 0) 62%
	);
	pointer-events: none;
}
.copy {
	position: relative;
	display: flex;
	flex-direction: column;
	gap: 22px;
	max-width: 600px;
}
.name {
	position: relative;
	display: flex;
	flex-direction: column;
	font: 800 clamp(46px, 7.4vw, 104px) / 0.9 var(--font-display);
	letter-spacing: -0.045em;
}
/* glitch: the letters jitter with offset ghosts on hover */
.name:hover {
	animation: jitter 0.36s steps(2) infinite;
}
@keyframes jitter {
	0% {
		text-shadow:
			-4px 0 var(--dim),
			4px 0 var(--faint);
		transform: translate(1px, 0) skewX(-2deg);
	}
	50% {
		text-shadow:
			3px 1px var(--dim),
			-3px -1px var(--faint);
		transform: translate(-1px, 1px);
	}
	100% {
		text-shadow: none;
		transform: none;
	}
}
.role {
	max-width: 46ch;
	color: var(--dim);
	font-size: 15px;
	line-height: 1.7;
}
.tag {
	width: fit-content;
	margin: 0 0 12px;
	padding: 2px 8px;
	background: var(--ink);
	color: var(--paper);
	font: 700 12px var(--font-mono);
	letter-spacing: 0.08em;
}
@media (max-width: 860px) {
	.hero {
		align-items: flex-end;
	}
	.hero::before {
		background: linear-gradient(
			0deg,
			rgb(8 8 8 / 0.96) 0%,
			rgb(8 8 8 / 0.88) 60%,
			rgb(8 8 8 / 0) 80%
		);
	}
}
.down {
	position: absolute;
	left: 50%;
	bottom: 22px;
	transform: translateX(-50%);
	color: var(--ink);
}
</style>
