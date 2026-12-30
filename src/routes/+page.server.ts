import books from "#lib/content/books.json";
import { fetchMarkdownPosts } from "#lib/utils/posts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => {
	return {
		posts: await fetchMarkdownPosts(),
		books,
	};
};
