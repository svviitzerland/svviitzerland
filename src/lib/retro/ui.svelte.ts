type PanId = "projects" | "experience" | "toolbox" | "books";
type UIState = { project: number; tool: string; pan: Record<PanId, number> };

/** Shared UI state between the 3D stage and the page overlays. */
export const ui = $state<UIState>({
	/** index of the project card opened from the board, -1 when closed */
	project: -1,
	/** the last tool picked off the pegboard */
	tool: "",
	/** sideways position on each board, 0 = left edge, 1 = right edge */
	pan: /** @type {Record<string, number>} */ {
		projects: 0.5,
		experience: 0,
		toolbox: 0.5,
		books: 0.5,
	},
});

/** boards you can slide along */
export const PANNABLE: PanId[] = ["projects", "experience", "toolbox", "books"];

/**
 * @param {string} id
 * @param {number} value
 */
export function setPan(id: string, value: number) {
	if (id in ui.pan) ui.pan[id as PanId] = Math.max(0, Math.min(1, value));
}
