import type { Pickable } from "./room";

export type Stage = {
	type(ch: string): void;
	flash(): void;
	pressTools(names: string[]): void;
	setClock(hour: number | null): void;
	setPan(id: string, value: number): void;
	setPointer(x: number, y: number, pick?: boolean): Pickable | null;
	clearPointer(): void;
	hoveredItem(): Pickable | null;
	aimCentre(centre: boolean): void;
	setMove(x: number, y: number, run?: boolean): void;
	dispose(): void;
};

/** A tiny bridge so any component can poke the 3D stage without prop drilling. */
export const stage = {
	/** until when the page is gliding somewhere on purpose (nav, auto-settle); detents stand aside */
	autoUntil: 0,
	/** @type {null | import("./scene").Stage} */
	scene: null,
	/** @param {string} ch */
	type(ch: string) {
		this.scene?.type(ch);
	},
	flash() {
		this.scene?.flash();
	},
	/** @param {string[]} names */
	pressTools(names: string[]) {
		this.scene?.pressTools(names);
	},
};

/**
 * Neighbours glide there, so the camera flies the whole way; farther
 * sections jump, and the camera cuts across like changing channel.
 * @param {string} id
 */
export function scrollToSection(id: string) {
	const el = document.getElementById(id);
	if (!el) return;
	const far = Math.abs(el.getBoundingClientRect().top) > innerHeight * 1.8;
	stage.autoUntil = performance.now() + 1500;
	el.scrollIntoView({ behavior: far ? "instant" : "smooth", block: "start" });
}
