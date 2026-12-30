import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
	worker: defineWorker({
		name: "portfolio",
		compatibilityDate: "2026-01-27",
		compatibilityFlags: ["nodejs_compat"],
		env: {
			PUBLIC_SPOTIFY_USER_ID: bindings.text("z0qks1c6zvnhxtycys8mxg862"),
			PUBLIC_SPOTIFY_USER_IMAGE: bindings.text(
				"https://i.scdn.co/image/ab6775700000ee85485738480c43d80c0891f9b9",
			),
			PUBLIC_SPOTIFY_PLAYLIST_IDS: bindings.text(
				"2lghv254ucRjYu5I4Io3Tx,0lY6T7fXAzCUDRLkTZQS38,6QuIFi03af2UDuod9QFKb6",
			),
		},
	}),
});
