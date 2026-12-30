import { defineEnvVars } from "@sveltejs/kit/env";

export const variables = defineEnvVars({
	PUBLIC_SPOTIFY_USER_ID: { public: true },
	PUBLIC_SPOTIFY_USER_IMAGE: { public: true },
	PUBLIC_SPOTIFY_PLAYLIST_IDS: { public: true },
});
