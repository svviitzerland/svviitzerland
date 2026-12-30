<script lang="ts">
import { resolve } from "$app/paths";
import { page } from "$app/state";

let { data } = $props();

/** @param {string} date */
function formatDate(date: string) {
	return new Date(date)
		.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
		.toUpperCase();
}
</script>

<svelte:head>
	<title>{data.meta.title} | Farhan Aulianda</title>
	<meta property="og:type" content="article">
	<meta property="og:title" content={data.meta.title}>
	{#if data.meta.description}
		<meta name="description" content={data.meta.description}>
		<meta property="og:description" content={data.meta.description}>
	{/if}
	<!-- the room as the preview image, until a post brings its own -->
	<meta property="og:image" content="{page.url.origin}/og-image.png">
	<meta property="og:image:width" content="1200">
	<meta property="og:image:height" content="630">
	<meta name="twitter:card" content="summary_large_image">
	<meta name="twitter:image" content="{page.url.origin}/og-image.png">
</svelte:head>

<article class="post">
	<header>
		<p class="label">
			$ cat ~/writing/{data.meta.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.md
		</p>
		<p class="meta">
			<span class="label">{formatDate(data.meta.date)}</span>
			{#each data.meta.tags ?? [] as tag (tag)}
				<span class="chip">{tag}</span>
			{/each}
		</p>
		<h1>{data.meta.title}</h1>
		{#if data.meta.description}
			<p class="lede">{data.meta.description}</p>
		{/if}
		<div class="rule" aria-hidden="true"></div>
	</header>

	<div class="blog-content prose prose-invert max-w-none">
		<data.content />
	</div>

	<nav class="pager">
		{#if data.prevPost}
			<a href={resolve("/blog/[slug]", { slug: data.prevPost.slug })} class="panel">
				<span class="label">← previous</span>
				<span class="t">{data.prevPost.meta.title}</span>
			</a>
		{:else}
			<span></span>
		{/if}
		{#if data.nextPost}
			<a href={resolve("/blog/[slug]", { slug: data.nextPost.slug })} class="panel next">
				<span class="label">next →</span>
				<span class="t">{data.nextPost.meta.title}</span>
			</a>
		{/if}
	</nav>
	<p class="back"><a class="key" href={resolve("?open=writing")}>← All writing</a></p>
</article>

<style>
.post {
	max-width: 760px;
	margin: 0 auto;
	padding: 110px 22px 100px;
}
header {
	margin-bottom: 44px;
}
.meta {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
	margin: 22px 0 14px;
}
h1 {
	font: 800 clamp(34px, 5.4vw, 58px) / 1.02 var(--font-display);
	letter-spacing: -0.035em;
}
.lede {
	margin-top: 18px;
	color: var(--dim);
	font-size: 16px;
	line-height: 1.7;
}
.rule {
	height: 10px;
	margin-top: 32px;
	border-bottom: 1px solid var(--ink);
	background:
		repeating-linear-gradient(90deg, var(--dim) 0 1px, transparent 1px 100px) bottom / 100% 8px
		no-repeat,
		repeating-linear-gradient(90deg, var(--faint) 0 1px, transparent 1px 20px) bottom / 100% 3px
		no-repeat;
}
.blog-content {
	--tw-prose-body: #cfcfcf;
	--tw-prose-invert-body: #cfcfcf;
	--tw-prose-invert-headings: var(--ink);
	--tw-prose-invert-links: var(--ink);
	--tw-prose-invert-bold: var(--ink);
	--tw-prose-invert-code: var(--ink);
	--tw-prose-invert-quotes: var(--dim);
	--tw-prose-invert-quote-borders: var(--ink);
	--tw-prose-invert-bullets: var(--ink);
	--tw-prose-invert-hr: var(--faint);
	font-family: var(--font-display);
	font-size: 17px;
	line-height: 1.8;
}
.blog-content :global(h2),
.blog-content :global(h3) {
	font-family: var(--font-mono);
	letter-spacing: 0.02em;
}
.blog-content :global(h2)::before {
	content: "## ";
	color: var(--dim);
}
.blog-content :global(a) {
	text-underline-offset: 4px;
}
.blog-content :global(img) {
	border: 1px solid rgb(236 236 236 / 0.22);
	filter: grayscale(1);
}
/* two photos side by side, like prints laid next to each other */
.blog-content :global(.pair) {
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: 14px;
	max-width: 560px;
	margin: 2rem auto;
}
.blog-content :global(.pair img) {
	width: 100%;
	margin: 0;
}
.blog-content :global(pre) {
	position: relative;
	margin: 2rem 0;
	padding: 0;
	background: #000;
	border: 1px solid rgb(236 236 236 / 0.3);
	border-radius: 0;
	box-shadow: 5px 5px 0 rgb(236 236 236 / 0.14);
}
.blog-content :global(pre code) {
	display: block;
	padding: 1.4rem;
	overflow-x: auto;
	font: 400 0.86rem / 1.75 var(--font-mono);
	color: #dcdcdc;
}
.blog-content :global(pre[class*="language-"])::before {
	content: attr(class);
	position: absolute;
	top: 0;
	right: 0;
	padding: 2px 10px;
	font: 400 10px var(--font-pixel);
	letter-spacing: 0.1em;
	text-transform: uppercase;
	background: var(--ink);
	color: var(--paper);
}
.blog-content :global(pre.language-bash)::before {
	content: "bash";
}
.blog-content :global(pre.language-javascript)::before {
	content: "javascript";
}
.blog-content :global(pre.language-typescript)::before {
	content: "typescript";
}
.blog-content :global(pre.language-python)::before {
	content: "python";
}
.blog-content :global(pre.language-hcl)::before {
	content: "terraform";
}
.blog-content :global(pre.language-json)::before {
	content: "json";
}
.blog-content :global(pre.language-rust)::before {
	content: "rust";
}
.blog-content :global(:not(pre) > code) {
	padding: 0.15rem 0.4rem;
	border: 1px solid rgb(236 236 236 / 0.25);
	font-family: var(--font-mono);
	font-size: 0.88em;
}
.blog-content :global(:not(pre) > code)::before,
.blog-content :global(:not(pre) > code)::after {
	content: none;
}
.pager {
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: 16px;
	margin-top: 70px;
}
.pager a {
	display: grid;
	gap: 8px;
	padding: 18px;
}
.pager a:hover {
	background: var(--ink);
	color: var(--paper);
}
.pager a:hover .label {
	color: var(--paper);
}
.next {
	text-align: right;
}
.t {
	font: 700 16px / 1.35 var(--font-display);
}
.back {
	margin-top: 34px;
	text-align: center;
}
@media (max-width: 600px) {
	.pager {
		grid-template-columns: 1fr;
	}
}
</style>
