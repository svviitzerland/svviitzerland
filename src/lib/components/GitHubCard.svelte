<script lang="ts">
import { onMount } from "svelte";

let { repo = "svviitzerland/LLMAO" } = $props();

type Repo = {
	full_name: string;
	description: string | null;
	language: string | null;
	stargazers_count: number;
	forks_count: number;
};
let repoData = $state<Repo | null>(null);
let loading = $state(true);
let error = $state<string | null>(null);

onMount(async () => {
	try {
		const res = await fetch(`https://api.github.com/repos/${repo}`);
		if (!res.ok) throw new Error("Failed to fetch");
		repoData = (await res.json()) as Repo;
	} catch (e) {
		error = e instanceof Error ? e.message : "Failed to fetch";
	} finally {
		loading = false;
	}
});

function formatStars(num: number): string | number {
	if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
	return num;
}
</script>

<a
	href={`https://github.com/${repo}`}
	target="_blank"
	rel="noopener noreferrer"
	class="github-card"
>
	{#if loading}
		<div class="loading">
			<div class="shimmer"></div>
			<div class="shimmer-text"></div>
			<div class="shimmer-stats"></div>
		</div>
	{:else if error}
		<div class="card-content">
			<div class="header">
				<svg
					aria-hidden="true"
					viewBox="0 0 16 16"
					width="24"
					height="24"
					fill="currentColor"
					class="github-icon"
				>
					<path
						d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"
					/>
				</svg>
				<span class="repo-name">{repo}</span>
			</div>
		</div>
	{:else if repoData}
		<div class="card-content">
			<div class="header">
				<div class="icon-glow">
					<svg
						aria-hidden="true"
						viewBox="0 0 16 16"
						width="28"
						height="28"
						fill="currentColor"
						class="github-icon"
					>
						<path
							d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"
						/>
					</svg>
				</div>
				<div class="repo-info">
					<span class="repo-name">{repoData.full_name}</span>
					<span class="badge">Open Source</span>
				</div>
			</div>

			{#if repoData.description}
				<p class="description">{repoData.description}</p>
			{/if}

			<div class="stats">
				{#if repoData.language}
					<span class="stat language">
						<span class="lang-dot"></span>
						{repoData.language}
					</span>
				{/if}
				<span class="stat stars">
					<svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
						<path
							d="M8 .25a.75.75 0 01.673.418l1.882 3.815 4.21.612a.75.75 0 01.416 1.279l-3.046 2.97.719 4.192a.75.75 0 01-1.088.791L8 12.347l-3.766 1.98a.75.75 0 01-1.088-.79l.72-4.194L.818 6.374a.75.75 0 01.416-1.28l4.21-.611L7.327.668A.75.75 0 018 .25z"
						/>
					</svg>
					{formatStars(repoData.stargazers_count)}
				</span>
				<span class="stat forks">
					<svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
						<path
							d="M5 5.372v.878c0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75v-.878a2.25 2.25 0 111.5 0v.878a2.25 2.25 0 01-2.25 2.25h-1.5v2.128a2.251 2.251 0 11-1.5 0V8.5h-1.5A2.25 2.25 0 013.5 6.25v-.878a2.25 2.25 0 111.5 0zM5 3.25a.75.75 0 10-1.5 0 .75.75 0 001.5 0zm6.75.75a.75.75 0 100-1.5.75.75 0 000 1.5zm-3 8.75a.75.75 0 10-1.5 0 .75.75 0 001.5 0z"
						/>
					</svg>
					{repoData.forks_count}
				</span>
			</div>

			<div class="cta">
				<span>View on GitHub</span>
				<svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="currentColor">
					<path
						d="M6.22 3.22a.75.75 0 011.06 0l4.25 4.25a.75.75 0 010 1.06l-4.25 4.25a.75.75 0 01-1.06-1.06L9.94 8 6.22 4.28a.75.75 0 010-1.06z"
					/>
				</svg>
			</div>
		</div>
	{/if}
</a>

<style>
/* retro monochrome card: hairline frame, hard shadow, inverted on hover */
.github-card {
	display: block;
	position: relative;
	margin: 2.5rem 0;
	padding: 1.5rem;
	background: #000;
	border: 1px solid rgb(236 236 236 / 0.35);
	box-shadow: 5px 5px 0 rgb(236 236 236 / 0.16);
	color: var(--ink, #ececec);
	text-decoration: none;
	font-family: var(--font-mono, monospace);
	transition:
		transform 0.08s steps(2),
		box-shadow 0.08s steps(2);
}
.github-card:hover {
	transform: translate(5px, 5px);
	box-shadow: 0 0 0 transparent;
	border-color: var(--ink, #ececec);
}
.loading {
	display: grid;
	gap: 10px;
}
.shimmer,
.shimmer-text,
.shimmer-stats {
	height: 14px;
	background: repeating-linear-gradient(90deg, #2a2a2a 0 6px, transparent 6px 8px);
	animation: blink 1s steps(1) infinite;
}
.shimmer {
	width: 40%;
	height: 22px;
}
.shimmer-text {
	width: 85%;
}
.shimmer-stats {
	width: 55%;
}
.card-content {
	display: grid;
	gap: 14px;
}
.header {
	display: flex;
	align-items: center;
	gap: 14px;
}
.icon-glow {
	display: grid;
	place-items: center;
	width: 46px;
	height: 46px;
	flex: none;
	background: var(--ink, #ececec);
	color: #000;
}
.github-icon {
	color: inherit;
}
.repo-info {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 10px;
}
.repo-name {
	font-weight: 700;
	font-size: 1rem;
}
.badge {
	padding: 1px 8px;
	border: 1px solid rgb(236 236 236 / 0.4);
	font: 400 10px var(--font-pixel, monospace);
	letter-spacing: 0.1em;
	text-transform: uppercase;
	color: var(--dim, #8b8b8b);
}
.description {
	margin: 0;
	color: #cfcfcf;
	font-size: 0.92rem;
	line-height: 1.7;
}
.stats {
	display: flex;
	flex-wrap: wrap;
	gap: 18px;
	padding-top: 12px;
	border-top: 1px solid rgb(236 236 236 / 0.18);
	font-size: 0.8rem;
	color: var(--dim, #8b8b8b);
}
.stat {
	display: inline-flex;
	align-items: center;
	gap: 6px;
}
.lang-dot {
	width: 8px;
	height: 8px;
	background: var(--ink, #ececec);
}
.cta {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	justify-self: start;
	padding: 4px 10px;
	background: var(--ink, #ececec);
	color: #000;
	font-size: 0.75rem;
	font-weight: 700;
	letter-spacing: 0.08em;
	text-transform: uppercase;
}
@keyframes blink {
	50% {
		opacity: 0.4;
	}
}
</style>
