/*
 * How the room is lit at each hour of the visitor's day. A handful of
 * keyframes (deep night, first light, sunrise, morning, noon, afternoon,
 * sunset, dusk) are blended smoothly, so the light drifts with the clock:
 * the sky in the window, the sun or moon shining through it, the fill
 * light, and whether the reading lamp is on.
 */

type Key = {
	hour: number;
	hemi: number;
	key: number;
	keyColor: number;
	sun: number;
	sunColor: number;
	alt: number;
	az: number;
	lamp: number;
	glow: number;
	dust: number;
	skyTop: number;
	skyLow: number;
	sunDisc: number;
	moon: number;
	stars: number;
	city: number;
	clouds: number;
};
export type Light = Omit<Key, "hour">;

/**
 * @typedef {{
 *   hour: number,
 *   hemi: number, key: number, keyColor: number,
 *   sun: number, sunColor: number, alt: number, az: number,
 *   lamp: number, glow: number, dust: number,
 *   skyTop: number, skyLow: number, sunDisc: number, moon: number, stars: number,
 *   city: number, clouds: number
 * }} Key
 * `alt` / `az` are where the sun (or the moon, at night) stands, in degrees:
 * height above the horizon, and how far round from straight out of the
 * window toward the open side of the room.
 * @typedef {Omit<Key, 'hour'>} Light
 */

/** @type {Key[]} */
const KEYS: Key[] = [
	{
		hour: 0,
		hemi: 0.24,
		key: 0.14,
		keyColor: 0x9fb2ff,
		sun: 0.45,
		sunColor: 0xa9c0ff,
		alt: 38,
		az: 35,
		lamp: 1,
		glow: 2.4,
		dust: 0.25,
		skyTop: 0x070c1e,
		skyLow: 0x152043,
		sunDisc: 0,
		moon: 1,
		stars: 1,
		city: 1,
		clouds: 0.1,
	},
	{
		hour: 4.8,
		hemi: 0.36,
		key: 0.25,
		keyColor: 0xa6b0ff,
		sun: 0.3,
		sunColor: 0xb4b8ff,
		alt: 30,
		az: 30,
		lamp: 1,
		glow: 2.2,
		dust: 0.25,
		skyTop: 0x0f1530,
		skyLow: 0x3b3458,
		sunDisc: 0,
		moon: 0.6,
		stars: 0.7,
		city: 0.9,
		clouds: 0.15,
	},
	{
		hour: 6.3,
		hemi: 0.7,
		key: 0.55,
		keyColor: 0xffd6bf,
		sun: 2.3,
		sunColor: 0xffa060,
		alt: 7,
		az: 62,
		lamp: 0.35,
		glow: 1.7,
		dust: 0.9,
		skyTop: 0x6b86c4,
		skyLow: 0xffad78,
		sunDisc: 1,
		moon: 0,
		stars: 0,
		city: 0.3,
		clouds: 0.35,
	},
	{
		hour: 8.5,
		hemi: 0.95,
		key: 0.9,
		keyColor: 0xfff3e2,
		sun: 2.7,
		sunColor: 0xffe8c8,
		alt: 24,
		az: 50,
		lamp: 0,
		glow: 1.4,
		dust: 1,
		skyTop: 0x4f8fdc,
		skyLow: 0xb9dcff,
		sunDisc: 1,
		moon: 0,
		stars: 0,
		city: 0,
		clouds: 0.55,
	},
	{
		hour: 12.5,
		hemi: 1.15,
		key: 1.25,
		keyColor: 0xffffff,
		sun: 2.9,
		sunColor: 0xfffaf0,
		alt: 52,
		az: 34,
		lamp: 0,
		glow: 1.3,
		dust: 1,
		skyTop: 0x3f86de,
		skyLow: 0xc8e6ff,
		sunDisc: 1,
		moon: 0,
		stars: 0,
		city: 0,
		clouds: 0.65,
	},
	{
		hour: 16,
		hemi: 1.0,
		key: 1.0,
		keyColor: 0xfff2dc,
		sun: 2.7,
		sunColor: 0xffe2b4,
		alt: 30,
		az: 22,
		lamp: 0,
		glow: 1.4,
		dust: 1,
		skyTop: 0x4b88d6,
		skyLow: 0xd6e6f6,
		sunDisc: 1,
		moon: 0,
		stars: 0,
		city: 0,
		clouds: 0.5,
	},
	{
		hour: 18.1,
		hemi: 0.68,
		key: 0.55,
		keyColor: 0xffc79e,
		sun: 2.4,
		sunColor: 0xff8040,
		alt: 6,
		az: 14,
		lamp: 0.55,
		glow: 1.7,
		dust: 0.9,
		skyTop: 0x585aa6,
		skyLow: 0xff8a4c,
		sunDisc: 1,
		moon: 0,
		stars: 0,
		city: 0.4,
		clouds: 0.4,
	},
	{
		hour: 19.4,
		hemi: 0.42,
		key: 0.3,
		keyColor: 0xb4a8ff,
		sun: 0.35,
		sunColor: 0x9c86ff,
		alt: 2,
		az: 10,
		lamp: 1,
		glow: 2.1,
		dust: 0.4,
		skyTop: 0x1b2250,
		skyLow: 0x6a4870,
		sunDisc: 0,
		moon: 0.3,
		stars: 0.45,
		city: 0.9,
		clouds: 0.25,
	},
	{
		hour: 21,
		hemi: 0.24,
		key: 0.14,
		keyColor: 0x9fb2ff,
		sun: 0.45,
		sunColor: 0xa9c0ff,
		alt: 38,
		az: 35,
		lamp: 1,
		glow: 2.4,
		dust: 0.25,
		skyTop: 0x070c1e,
		skyLow: 0x152043,
		sunDisc: 0,
		moon: 1,
		stars: 1,
		city: 1,
		clouds: 0.1,
	},
	{
		hour: 24,
		hemi: 0.24,
		key: 0.14,
		keyColor: 0x9fb2ff,
		sun: 0.45,
		sunColor: 0xa9c0ff,
		alt: 38,
		az: 35,
		lamp: 1,
		glow: 2.4,
		dust: 0.25,
		skyTop: 0x070c1e,
		skyLow: 0x152043,
		sunDisc: 0,
		moon: 1,
		stars: 1,
		city: 1,
		clouds: 0.1,
	},
];

const COLORS = /** @type {const} */ ["keyColor", "sunColor", "skyTop", "skyLow"];

// Colours blend in linear light, as THREE.Color does, without loading three
// here: the HUD's clock button needs PRESETS long before the 3D stage loads.
/** @param {number} c 0..1 */
const toLinear = (c: number) =>
	c < 0.04045 ? c * 0.0773993808 : (c * 0.9478672986 + 0.0521327014) ** 2.4;
/** @param {number} c 0..1 */
const toSRGB = (c: number) => (c < 0.0031308 ? c * 12.92 : 1.055 * c ** 0.41666 - 0.055);
/**
 * @param {number} a 0xrrggbb
 * @param {number} b 0xrrggbb
 * @param {number} t
 */
function mixHex(a: number, b: number, t: number) {
	let out = 0;
	for (const shift of [16, 8, 0]) {
		const x = toLinear(((a >> shift) & 255) / 255);
		const y = toLinear(((b >> shift) & 255) / 255);
		const c = Math.round(Math.max(0, Math.min(255, toSRGB(x + (y - x) * t) * 255)));
		out |= c << shift;
	}
	return out;
}

/** @param {number} t */
const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * The room's light at a given hour, 0..24, blended between keyframes.
 * @param {number} hour
 * @returns {Light}
 */
export function lightAt(hour: number): Light {
	const h = ((hour % 24) + 24) % 24;
	let i = 0;
	while (i < KEYS.length - 2 && KEYS[i + 1].hour <= h) i++;
	const a = KEYS[i];
	const b = KEYS[i + 1];
	const t = ease((h - a.hour) / (b.hour - a.hour));
	/** @type {Record<string, number>} */
	const out: Record<string, number> = {};
	for (const k of /** @type {(keyof Key)[]} */ Object.keys(a)) {
		if (k === "hour") continue;
		if (/** @type {readonly string[]} */ COLORS.includes(k)) out[k] = mixHex(a[k], b[k], t);
		else out[k] = a[k] + (b[k] - a[k]) * t;
	}
	return out as unknown as Light;
}

/** The visitor's local time as a fractional hour. */
export function localHour() {
	const d = new Date();
	return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
}

/** Hours the clock button steps through; null follows the real time. */
export const PRESETS = /** @type {const} */ [
	{ id: "auto", hour: null },
	{ id: "morning", hour: 7.2 },
	{ id: "noon", hour: 12.5 },
	{ id: "evening", hour: 18.2 },
	{ id: "night", hour: 22.5 },
];
