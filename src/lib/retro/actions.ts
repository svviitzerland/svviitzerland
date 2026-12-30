/*
 * Small Svelte actions behind the scroll effects. Each one is a no-op for
 * people who prefer reduced motion: the final state shows immediately.
 */

const reduced = () =>
	typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Marks an element to step in when its panel switches on; CSS does the rest. */
export function reveal(): Attachment<HTMLElement> {
	return (node) => {
		node.classList.add("reveal");
	};
}

/**
 * Run `play` every time the panel holding `node` switches on.
 * @param {Element} node
 * @param {() => void} play
 */
function whenLive(node: Element, play: () => void) {
	/** @param {Event} e */
	const on = (e: Event) => {
		const slot = node.closest(".slot");
		if (slot && (e as CustomEvent).detail === slot.getAttribute("data-id")) play();
	};
	addEventListener("panel:live", on);
	return () => removeEventListener("panel:live", on);
}

const GLYPHS = "!<>-_\\/[]{}=+*^?#$%&@01ABCDEFXYZ";

/** Decodes text from random glyphs into the real string, left to right. */
/**
 * @param {HTMLElement} node
 * @param {{ duration?: number, onHover?: boolean }} [options]
 */
export function scramble({
	duration = 900,
	onHover = false,
}: {
	duration?: number;
	onHover?: boolean;
} = {}): Attachment<HTMLElement> {
	return (node) => {
		const final = node.textContent ?? "";
		let raf = 0;
		const play = () => {
			cancelAnimationFrame(raf);
			const start = performance.now();
			const step = (now: number) => {
				const t = Math.min(1, (now - start) / duration);
				const fixed = Math.floor(t * final.length);
				let out = final.slice(0, fixed);
				for (let i = fixed; i < final.length; i++)
					out += final[i] === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0];
				node.textContent = out;
				if (t < 1) raf = requestAnimationFrame(step);
			};
			raf = requestAnimationFrame(step);
		};
		const stop = whenLive(node, () => !reduced() && play());
		const hover = () => !reduced() && play();
		if (onHover) node.addEventListener("mouseenter", hover);
		return () => {
			stop();
			cancelAnimationFrame(raf);
			node.removeEventListener("mouseenter", hover);
		};
	};
}
import type { Attachment } from "svelte/attachments";
