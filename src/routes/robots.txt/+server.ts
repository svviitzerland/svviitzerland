import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ url }) => {
	const baseUrl = url.origin;

	const robotsTxt = `# Robots.txt
User-agent: *
Allow: /

# Sitemaps
Sitemap: ${baseUrl}/sitemap.xml
`;

	return new Response(robotsTxt, {
		headers: {
			"Content-Type": "text/plain",
			"Cache-Control": "public, max-age=3600",
		},
	});
};
