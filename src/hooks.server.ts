/*
 * Security headers on every response. The Content-Security-Policy itself
 * comes from svelte.config.js, where SvelteKit adds a nonce for its own
 * inline scripts.
 */

import type { Handle } from "@sveltejs/kit/hooks";

export const handle: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);
	const h = response.headers;
	h.set("X-Content-Type-Options", "nosniff");
	h.set("X-Frame-Options", "DENY");
	h.set("Referrer-Policy", "strict-origin-when-cross-origin");
	h.set(
		"Permissions-Policy",
		"camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
	);
	h.set("Cross-Origin-Opener-Policy", "same-origin");
	if (event.url.protocol === "https:")
		h.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
	return response;
};
