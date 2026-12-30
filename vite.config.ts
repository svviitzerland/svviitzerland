import type { ParsePlugin } from "@mdsvex/parse";
import adapter from "@sveltejs/adapter-cloudflare";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { mdsvex } from "mdsvex";
import { defineConfig } from "vite";

const lazyImages: ParsePlugin = {
	name: "lazy-images",
	image: {
		parse(node, context) {
			node.attrs.decoding = "async";
			const seen = Number(context.scratch.imageCount ?? 0);
			context.scratch.imageCount = seen + 1;
			if (seen > 0) node.attrs.loading = "lazy";
		},
	},
};

export default defineConfig({
	plugins: [
		tailwindcss(),
		mdsvex({
			extensions: [".md"],
			parse_plugins: [lazyImages],
		}),
		sveltekit({
			adapter: adapter(),
			extensions: [".svelte", ".md"],
			csp: {
				mode: "auto",
				directives: {
					"default-src": ["self"],
					"script-src": ["self"],
					"style-src": ["self", "unsafe-inline"],
					"img-src": ["self", "data:", "blob:", "https:"],
					"font-src": ["self", "data:"],
					"connect-src": ["self", "https://api.github.com"],
					"media-src": ["self"],
					"object-src": ["none"],
					"base-uri": ["self"],
					"form-action": ["self"],
					"frame-ancestors": ["none"],
					"frame-src": ["none"],
					"worker-src": ["self", "blob:"],
				},
			},
		}),
	],
});
