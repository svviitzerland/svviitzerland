import { error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

// The analytics beacon, relayed to Umami so it is not blocked as third party.
// Only well-formed events for this site go through, and nothing from the
// request or from Umami is echoed back.

/** the site id, the same as data-website-id in app.html */
const WEBSITE = "d1d2e661-2d10-468d-a019-968f7fd04da2";
const MAX_BYTES = 8 * 1024;

function wellFormed(body: unknown): boolean {
	if (!body || typeof body !== "object") return false;
	const { type, payload } = body as { type?: unknown; payload?: unknown };
	if (type !== "event" && type !== "identify") return false;
	return (
		!!payload &&
		typeof payload === "object" &&
		(payload as { website?: unknown }).website === WEBSITE
	);
}

export const POST: RequestHandler = async ({ request, fetch }) => {
	if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES)
		throw error(413, "Payload too large");
	const raw = await request.text();
	if (raw.length > MAX_BYTES) throw error(413, "Payload too large");
	let body: unknown;
	try {
		body = JSON.parse(raw);
	} catch {
		throw error(400, "Bad request");
	}
	if (!wellFormed(body)) throw error(400, "Bad request");

	const response = await fetch("https://api-gateway.umami.dev/api/send", {
		method: "POST",
		headers: {
			"content-type": "application/json",
			"user-agent": (request.headers.get("user-agent") ?? "").slice(0, 512),
		},
		body: JSON.stringify(body),
	}).catch(() => null);
	if (!response?.ok) throw error(502, "Analytics unavailable");

	return new Response(await response.text(), {
		headers: {
			"content-type": "text/plain",
			"x-content-type-options": "nosniff",
		},
	});
};
