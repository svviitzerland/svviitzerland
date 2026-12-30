<script lang="ts">
import { setPan, ui } from "#lib/retro/ui.svelte";

/** phoneOnly: the board fits on wide screens, so only phones need the bar */
let { id, hint = "swipe sideways", phoneOnly = false } = $props();

/** @param {MouseEvent} e */
function jump(e: MouseEvent) {
	const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
	setPan(id, (e.clientX - r.left) / r.width);
}
</script>

<div class={["pan", { phoneOnly }]}>
	<button
		type="button"
		class="arrow"
		onclick={() => setPan(id, ui.pan[id] - 0.25)}
		aria-label="Slide left"
	>
		◀
	</button>
	<button type="button" class="track" onclick={jump} aria-label="Slide position">
		<span class="thumb" style="left: {ui.pan[id] * 100}%"></span>
	</button>
	<button
		type="button"
		class="arrow"
		onclick={() => setPan(id, ui.pan[id] + 0.25)}
		aria-label="Slide right"
	>
		▶
	</button>
	<span class="label">{hint}</span>
</div>

<style>
.pan {
	display: flex;
	align-items: center;
	gap: 10px;
	margin-top: 12px;
}
.arrow {
	width: 26px;
	height: 22px;
	border: 1px solid rgb(236 236 236 / 0.4);
	font-size: 10px;
}
.arrow:hover {
	background: var(--ink);
	color: var(--paper);
}
.track {
	position: relative;
	flex: 0 1 220px;
	height: 22px;
	background:
		repeating-linear-gradient(90deg, var(--faint) 0 1px, transparent 1px 10px) center / 100% 6px
		no-repeat;
	border-bottom: 1px solid rgb(236 236 236 / 0.4);
}
.thumb {
	position: absolute;
	top: 4px;
	width: 14px;
	height: 14px;
	margin-left: -7px;
	background: var(--ink);
	transition: left 0.15s steps(3);
}
.phoneOnly {
	display: none;
}
@media (max-width: 860px) {
	.phoneOnly {
		display: flex;
	}
}
</style>
