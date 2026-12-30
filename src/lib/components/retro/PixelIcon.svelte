<script lang="ts">
let { name, size = 40 } = $props();

/** @type {Record<string, string[]>} */
const ART: Record<string, string[]> = {
	cloud: ["...XXX...", ".XXXXXX..", "XXXXXXXXX", "XXXXXXXXX", ".XXXXXXX."],
	star: [
		"....X....",
		"....X....",
		"...XXX...",
		"XXXXXXXXX",
		".XXXXXXX.",
		"..XXXXX..",
		"..XX.XX..",
		".XX...XX.",
	],
	mic: [
		"...XXX...",
		"...XXX...",
		"...XXX...",
		".X.XXX.X.",
		".X..X..X.",
		"..XXXXX..",
		"....X....",
		"..XXXXX..",
	],
	globe: [
		"..XXXXX..",
		".X..X..X.",
		"X..X.X..X",
		"XXXXXXXXX",
		"X..X.X..X",
		".X..X..X.",
		"..XXXXX..",
	],
	play: ["XX.......", "XXXX.....", "XXXXXX...", "XXXXXXXX.", "XXXXXX...", "XXXX.....", "XX......."],
	code: ["..X...X..", ".X.....X.", "X..X....X", "X...X...X", "X....X..X", ".X.....X.", "..X...X.."],
	mail: ["XXXXXXXXX", "XX.....XX", "X.X...X.X", "X..X.X..X", "X...X...X", "X.......X", "XXXXXXXXX"],
	arrow: ["..XXXXX", "....XXX", "...X.XX", "..X...X", ".X.....", "X......"],
	doc: [
		"XXXXXX...",
		"X....XX..",
		"X....XXX.",
		"X......X.",
		"X.XXXX.X.",
		"X......X.",
		"X.XXXX.X.",
		"X......X.",
		"XXXXXXXX.",
	],
};

const rows = $derived(ART[name] ?? []);
const w = $derived(rows[0]?.length ?? 1);
const h = $derived(rows.length || 1);
</script>

<svg
	viewBox="0 0 {w} {h}"
	width={size}
	height={(size * h) / w}
	shape-rendering="crispEdges"
	aria-hidden="true"
	fill="currentColor"
>
	{#each rows as row, j (j)}
		{#each [...row] as ch, i (i)}
			{#if ch === "X"}
				<rect x={i} y={j} width="1" height="1" />
			{/if}
		{/each}
	{/each}
</svg>
