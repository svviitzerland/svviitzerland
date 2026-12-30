import * as THREE from "three";

export type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
export type Painted = {
	texture: THREE.CanvasTexture;
	redraw: (paint?: Painter) => void;
};

/*
 * Everything written inside the room is drawn on 2D canvases and used as
 * textures: project cards, the whiteboard, tags, the poster, the laptop.
 */

export const FONT = {
	sans: 'Inter, "Helvetica Neue", Arial, sans-serif',
	mono: '"JetBrains Mono", ui-monospace, Menlo, monospace',
	pixel: 'Silkscreen, "JetBrains Mono", monospace',
};

/**
 * @typedef {(ctx: CanvasRenderingContext2D, w: number, h: number) => void} Painter
 * @typedef {{ texture: THREE.CanvasTexture, redraw: (paint?: Painter) => void }} Painted
 */

/** @type {Painted[]} */
const all: Painted[] = [];

/**
 * @param {number} w
 * @param {number} h
 * @param {Painter} paint
 * @returns {Painted}
 */
export function painted(w: number, h: number, paint: Painter) {
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	const ctx = /** @type {CanvasRenderingContext2D} */ canvas.getContext("2d");
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.anisotropy = 8;
	let current = paint;
	const item = {
		texture,
		/** @param {Painter} [next] */
		redraw(next?: Painter) {
			if (next) current = next;
			ctx.clearRect(0, 0, w, h);
			current(ctx, w, h);
			texture.needsUpdate = true;
		},
	};
	item.redraw();
	all.push(item);
	return item;
}

/** Repaint every canvas once web fonts have loaded, so text uses the right faces. */
export async function repaintWhenFontsReady() {
	try {
		await Promise.all([
			document.fonts.load(`800 40px ${FONT.sans}`),
			document.fonts.load(`600 40px ${FONT.sans}`),
			document.fonts.load(`400 20px ${FONT.mono}`),
			document.fonts.load(`700 20px ${FONT.mono}`),
			document.fonts.load(`400 20px ${FONT.pixel}`),
		]);
	} catch {
		// keep the fallback fonts
	}
	all.forEach((p) => p.redraw());
}

/**
 * Word-wrap `text` into at most `max` lines.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} width
 * @param {number} max
 */
export function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, max: number = 99) {
	const words = text.split(/\s+/);
	/** @type {string[]} */
	const lines: string[] = [];
	let line = "";
	for (const word of words) {
		const next = line ? `${line} ${word}` : word;
		if (ctx.measureText(next).width > width && line) {
			lines.push(line);
			line = word;
		} else line = next;
	}
	if (line) lines.push(line);
	if (lines.length > max) {
		lines.length = max;
		lines[max - 1] = lines[max - 1].replace(/\s*\S*$/, " …");
	}
	return lines;
}

/** speckled cork, painted once */
/** @type {Painter} */
export const cork: Painter = (ctx, w, h) => {
	ctx.fillStyle = "#8f8a84";
	ctx.fillRect(0, 0, w, h);
	for (let i = 0; i < w * h * 0.02; i++) {
		const v = 110 + Math.random() * 70;
		ctx.fillStyle = `rgb(${v},${v - 4},${v - 9})`;
		ctx.fillRect(
			Math.random() * w,
			Math.random() * h,
			1 + Math.random() * 2,
			1 + Math.random() * 2,
		);
	}
};

/** @type {Painter} */
export const planks: Painter = (ctx, w, h) => {
	ctx.fillStyle = "#5c5c5c";
	ctx.fillRect(0, 0, w, h);
	const rows = 8;
	for (let r = 0; r < rows; r++) {
		const y = (r * h) / rows;
		ctx.fillStyle = r % 2 ? "#626262" : "#575757";
		ctx.fillRect(0, y, w, h / rows);
		ctx.fillStyle = "#3a3a3a";
		ctx.fillRect(0, y, w, 2);
		const off = (r % 3) * (w / 3);
		ctx.fillRect((off + w * 0.45) % w, y, 2, h / rows);
	}
};
