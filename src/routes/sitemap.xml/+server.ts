import { fetchMarkdownPosts } from "#lib/utils/posts";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ url }) => {
	const baseUrl = url.origin;
	const posts = await fetchMarkdownPosts();

	// Static pages
	const staticPages: {
		url: string;
		priority: string;
		changefreq: string;
		lastmod?: string;
	}[] = [{ url: "", priority: "1.0", changefreq: "weekly" }];

	// Dynamic blog posts
	const blogPosts = posts.map((post) => ({
		url: `/blog/${post.slug}`,
		lastmod: post.meta.date,
		priority: "0.6",
		changefreq: "monthly",
	}));

	const allPages = [...staticPages, ...blogPosts];

	const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allPages
	.map(
		(page) => `  <url>
    <loc>${baseUrl}${page.url}</loc>${page.lastmod ? `\n    <lastmod>${page.lastmod}</lastmod>` : ""}
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`,
	)
	.join("\n")}
</urlset>`;

	return new Response(sitemap, {
		headers: {
			"Content-Type": "application/xml",
			"Cache-Control": "public, max-age=3600",
		},
	});
};
