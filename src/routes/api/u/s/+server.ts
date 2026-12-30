import { error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ fetch }) => {
	const response = await fetch("https://cloud.umami.is/script.js").catch(() => null);
	if (!response?.ok) throw error(502, "Analytics unavailable");
	const script = await response.text();

	return new Response(script, {
		headers: {
			"content-type": "application/javascript",
			"x-content-type-options": "nosniff",
			"cache-control": "public, max-age=3600",
		},
	});
};
