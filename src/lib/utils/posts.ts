type PostMeta = {
	title: string;
	date: string;
	description?: string;
	tags?: string[];
};
export type Post = {
	meta: PostMeta;
	path: string;
	slug: string;
	searchText: string;
};
export type PostModule = {
	default: import("svelte").Component;
	metadata: PostMeta;
};

/** @returns {Promise<Post[]>} every post with a date, newest first */
export const fetchMarkdownPosts = async () => {
	const allPostFiles = import.meta.glob<PostModule>("/src/lib/content/posts/*.md");
	const rawPostFiles = /** @type {Record<string, string>} */ import.meta.glob(
		"/src/lib/content/posts/*.md",
		{
			query: "?raw",
			import: "default",
			eager: true,
		},
	);
	const iterablePostFiles = Object.entries(allPostFiles);

	const allPosts = await Promise.all(
		iterablePostFiles.map(async ([path, resolver]) => {
			try {
				const { metadata } = await resolver();
				const postPath = path.slice(11, -3);
				const slug = (path.split("/").pop() ?? "").slice(0, -3);

				return {
					meta: metadata,
					path: postPath,
					slug,
					searchText: searchableText(rawPostFiles[path] || ""),
				};
			} catch (error) {
				console.error("Error loading post:", path, error);
				return null;
			}
		}),
	);

	const validPosts = allPosts.filter(/** @returns {post is Post} */ (post) => !!post?.meta?.date);

	return validPosts.sort((a, b) => {
		return new Date(b.meta.date).getTime() - new Date(a.meta.date).getTime();
	});
};

/** @param {string} markdown */
function searchableText(markdown: string) {
	return markdown
		.replace(/^---[\s\S]*?---\s*/, "")
		.replace(/<script[\s\S]*?<\/script>/gi, " ")
		.replace(/<[^>]+>/g, " ")
		.replace(/!?\[([^\]]*)\]\([^)]+\)/g, "$1")
		.replace(/https?:\/\/\S+/g, " ")
		.replace(/[#>*_`~|-]/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}
