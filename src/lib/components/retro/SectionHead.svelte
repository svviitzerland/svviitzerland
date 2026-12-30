<script lang="ts">
import { scramble } from "#lib/retro/actions";

let { n, title, kicker = "", compact = false } = $props();
</script>

<div class={["head", { compact }]}>
	<span class="num">{String(n).padStart(2, "0")}</span>
	<span class="bar" aria-hidden="true"></span>
	<div>
		{#if kicker}
			<p class="label">{kicker}</p>
		{/if}
		<div class="line">
			<h2 {@attach scramble()}>{title}</h2>
			<span class="blink cur" aria-hidden="true"></span>
		</div>
	</div>
</div>
{#if !compact}
	<div class="ruler" aria-hidden="true"></div>
{/if}

<style>
.head {
	display: flex;
	align-items: center;
	gap: 16px;
}
.num {
	font: 800 clamp(34px, 4.5vw, 52px) / 1 var(--font-display);
	letter-spacing: -0.04em;
}
.compact .num {
	font-size: 30px;
}
.bar {
	width: 2px;
	align-self: stretch;
	background: var(--ink);
}
h2 {
	font: 700 clamp(17px, 1.8vw, 22px) / 1.2 var(--font-mono);
	letter-spacing: 0.14em;
	text-transform: uppercase;
}
.compact h2 {
	font-size: 16px;
}
/* the caret sits right after the title, like a prompt waiting for input */
.line {
	display: flex;
	align-items: center;
	gap: 6px;
}
.cur {
	flex: none;
	width: 12px;
	height: 20px;
	background: var(--ink);
}
.compact .cur {
	width: 9px;
	height: 15px;
}
.ruler {
	height: 10px;
	margin: 14px 0 28px;
	border-bottom: 1px solid var(--ink);
	background:
		repeating-linear-gradient(90deg, var(--dim) 0 1px, transparent 1px 100px) bottom / 100% 8px
		no-repeat,
		repeating-linear-gradient(90deg, var(--faint) 0 1px, transparent 1px 20px) bottom / 100% 3px
		no-repeat;
}
</style>
