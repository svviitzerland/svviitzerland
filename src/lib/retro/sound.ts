/*
 * Everything the room sounds like, synthesised with the Web Audio API, so
 * there are no audio files to load: a calm lo-fi loop (soft pads, a low
 * bass, a few echoing electric-piano notes), a whoosh when
 * the camera leaves a board and a chime when it arrives, and small sounds
 * for clicks, hovers, keys, tools, paper and the globe.
 *
 * Browsers only allow audio after a click or key press, so nothing plays
 * until unlock() is called from one. The on/off choice is remembered.
 */

const KEY = "sound";
/** chords of the loop, as MIDI notes: Fmaj7, Em7, Dm7, Cmaj7 */
const CHORDS = [
	[53, 57, 60, 64],
	[52, 55, 59, 62],
	[50, 53, 57, 60],
	[48, 52, 55, 59],
];
/** one note per section, up a pentatonic scale, for the arrival chime */
const CHIMES = [72, 74, 76, 79, 81, 84, 86, 88, 91];
const BEAT = 60 / 72;

/** @param {number} n */
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

/** @type {AudioContext | null} */
let ctx: AudioContext | null = null;
/** @type {{ master: GainNode, music: GainNode, sfx: GainNode, verb: GainNode, echo: GainNode } | null} */
let bus: {
	master: GainNode;
	music: GainNode;
	sfx: GainNode;
	verb: GainNode;
	echo: GainNode;
} | null = null;
let enabled = true;
let playing = false;
let step = 0;
let nextAt = 0;
/** @type {AudioBuffer | null} */
let noiseBuf: AudioBuffer | null = null;
/** @typedef {'off' | 'waiting' | 'on'} SoundState waiting: wanted, but the browser has not let it start yet */
/** @type {Set<(state: SoundState) => void>} */
const listeners: Set<(state: SoundState) => void> = new Set();
/** @returns {SoundState} */
const state = () => (!enabled ? "off" : ctx?.state === "running" ? "on" : "waiting");
const notify = () => listeners.forEach((fn) => fn(state()));

if (typeof window !== "undefined") {
	try {
		enabled = window.localStorage.getItem(KEY) !== "off";
	} catch {
		// storage blocked: default on
	}
}

/** a burst of white noise, made once and reused */
function noise() {
	if (!ctx) throw new Error("no audio");
	if (!noiseBuf) {
		noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
		const d = noiseBuf.getChannelData(0);
		for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
	}
	const src = ctx.createBufferSource();
	src.buffer = noiseBuf;
	return src;
}

/** a small room: stereo noise that decays over a few seconds */
function impulse(seconds = 2.8) {
	if (!ctx) throw new Error("no audio");
	const len = Math.floor(ctx.sampleRate * seconds);
	const buf = ctx.createBuffer(2, len, ctx.sampleRate);
	for (let c = 0; c < 2; c++) {
		const d = buf.getChannelData(c);
		for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6;
	}
	return buf;
}

function build() {
	const AC = window.AudioContext;
	if (!AC) return false;
	ctx = new AC();
	ctx.onstatechange = notify;
	const master = ctx.createGain();
	master.gain.value = 0.8;
	master.connect(ctx.destination);
	// a shared reverb and a soft echo that both music and effects can send to
	const verb = ctx.createGain();
	verb.gain.value = 0.32;
	const conv = ctx.createConvolver();
	conv.buffer = impulse();
	verb.connect(conv).connect(master);
	const echo = ctx.createGain();
	echo.gain.value = 0.25;
	const delay = ctx.createDelay(1);
	delay.delayTime.value = BEAT * 0.75;
	const fb = ctx.createGain();
	fb.gain.value = 0.32;
	const tone = ctx.createBiquadFilter();
	tone.type = "lowpass";
	tone.frequency.value = 2200;
	echo.connect(delay).connect(tone).connect(fb).connect(delay);
	tone.connect(master);
	tone.connect(verb);
	const music = ctx.createGain();
	music.gain.value = 0;
	music.connect(master);
	music.connect(verb);
	const sfx = ctx.createGain();
	sfx.gain.value = 1.2;
	sfx.connect(master);
	bus = { master, music, sfx, verb, echo };
	return true;
}

/**
 * A voice with an attack and a release, into the given destinations.
 * @param {OscillatorType} type
 * @param {number} freq
 * @param {number} at
 * @param {number} attack
 * @param {number} hold
 * @param {number} release
 * @param {number} level
 * @param {AudioNode[]} to
 * @param {number} [detune]
 */
function voice(
	type: OscillatorType,
	freq: number,
	at: number,
	attack: number,
	hold: number,
	release: number,
	level: number,
	to: AudioNode[],
	detune: number = 0,
) {
	if (!ctx) return;
	const o = ctx.createOscillator();
	o.type = type;
	o.frequency.value = freq;
	o.detune.value = detune;
	const g = ctx.createGain();
	g.gain.setValueAtTime(0.0001, at);
	g.gain.exponentialRampToValueAtTime(level, at + attack);
	g.gain.setValueAtTime(level, at + attack + hold);
	g.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + release);
	o.connect(g);
	for (const t of to) g.connect(t);
	o.start(at);
	o.stop(at + attack + hold + release + 0.05);
}

// ---------------------------------------------------------------- the loop

/** @type {BiquadFilterNode | null} */
let padTone: BiquadFilterNode | null = null;

/** @param {number} at @param {number} s */
function schedule(at: number, s: number) {
	if (!ctx || !bus) return;
	if (!padTone) {
		padTone = ctx.createBiquadFilter();
		padTone.type = "lowpass";
		padTone.frequency.value = 760;
		padTone.Q.value = 0.4;
		padTone.connect(bus.music);
	}
	const bar = Math.floor(s / 8);
	const chord = CHORDS[Math.floor(bar / 2) % CHORDS.length];
	// soft pads, a new chord every two bars, each note two detuned voices
	if (s % 16 === 0)
		for (const n of chord) {
			voice("triangle", hz(n), at, 1.6, BEAT * 8 - 1.6, 2.2, 0.045, [padTone], -7);
			voice("triangle", hz(n), at, 1.6, BEAT * 8 - 1.6, 2.2, 0.045, [padTone], 7);
		}
	// a low bass on the first beat of each bar
	if (s % 8 === 0) voice("sine", hz(chord[0] - 12), at, 0.02, 0.2, BEAT * 3, 0.16, [bus.music]);
	// a few electric-piano notes, now and then, echoing away
	if (s % 2 === 0 ? Math.random() < 0.3 : Math.random() < 0.12) {
		const n = chord[Math.floor(Math.random() * chord.length)] + 12 + (Math.random() < 0.3 ? 12 : 0);
		voice("sine", hz(n), at, 0.008, 0.05, 1.3, 0.05, [bus.music, bus.echo]);
		voice("triangle", hz(n) * 2, at, 0.005, 0.02, 0.35, 0.012, [bus.music]);
	}
}

function tick() {
	if (!ctx) return;
	while (nextAt < ctx.currentTime + 0.25) {
		schedule(nextAt, step);
		step++;
		nextAt += BEAT / 2;
	}
}

function startMusic() {
	if (!ctx || !bus || playing) return;
	playing = true;
	step = 0;
	nextAt = ctx.currentTime + 0.1;
	// the loop runs for as long as the page is open; it is silent while suspended
	setInterval(tick, 50);
	bus.music.gain.cancelScheduledValues(ctx.currentTime);
	bus.music.gain.setValueAtTime(bus.music.gain.value, ctx.currentTime);
	bus.music.gain.linearRampToValueAtTime(1, ctx.currentTime + 4);
}

// ---------------------------------------------------------------- effects

/** @param {(t: number, out: GainNode) => void} play */
function fx(play: (t: number, out: GainNode) => void) {
	if (!ctx || !bus || !enabled || ctx.state !== "running") return;
	play(ctx.currentTime, bus.sfx);
}

export const sound = {
	get state() {
		return state();
	},
	/** @param {(state: SoundState) => void} fn */
	subscribe(fn: (state: SoundState) => void) {
		listeners.add(fn);
		fn(state());
		return () => listeners.delete(fn);
	},
	/**
	 * On page load: set everything up and try to start. Most browsers keep it
	 * waiting until the first click, tap or key; some let it play at once.
	 */
	prime() {
		if (!enabled || (!ctx && !build())) return;
		startMusic();
		ctx?.resume().catch(() => {});
	},
	/** Call from a click, tap or key press: lets the audio start. */
	unlock() {
		if (!enabled || (!ctx && !build())) return;
		startMusic();
		if (ctx?.state !== "running") ctx?.resume().then(notify, () => {});
	},
	/** @param {boolean} on */
	setEnabled(on: boolean) {
		enabled = on;
		try {
			window.localStorage.setItem(KEY, on ? "on" : "off");
		} catch {
			// not remembered, fine
		}
		if (on) sound.unlock();
		else if (ctx && bus) {
			bus.music.gain.cancelScheduledValues(ctx.currentTime);
			bus.music.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
			setTimeout(() => {
				if (!enabled) ctx?.suspend();
			}, 600);
		}
		notify();
	},
	/** pause while the tab is hidden */
	/** @param {boolean} hidden */
	hidden(hidden: boolean) {
		if (!ctx || !enabled) return;
		if (hidden) ctx.suspend();
		else ctx.resume();
	},

	/** a soft blip, for buttons and links */
	click() {
		fx((t, out) => {
			if (!ctx) return;
			const o = ctx.createOscillator();
			o.type = "square";
			o.frequency.setValueAtTime(520, t);
			o.frequency.exponentialRampToValueAtTime(800, t + 0.04);
			const lp = ctx.createBiquadFilter();
			lp.type = "lowpass";
			lp.frequency.value = 1700;
			const g = ctx.createGain();
			g.gain.setValueAtTime(0.0001, t);
			g.gain.exponentialRampToValueAtTime(0.09, t + 0.005);
			g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
			o.connect(lp).connect(g).connect(out);
			o.start(t);
			o.stop(t + 0.1);
		});
	},
	/** a faint tick when the cursor finds something clickable */
	hover() {
		fx((t, out) => voice("sine", 1750, t, 0.003, 0.004, 0.02, 0.025, [out]));
	},
	/** a soft key on the keyboard */
	key() {
		fx((t, out) => {
			if (!ctx) return;
			const n = noise();
			const bp = ctx.createBiquadFilter();
			bp.type = "bandpass";
			bp.frequency.value = 2200 + Math.random() * 900;
			const g = ctx.createGain();
			g.gain.setValueAtTime(0.05, t);
			g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
			n.connect(bp).connect(g).connect(out);
			n.start(t, Math.random());
			n.stop(t + 0.04);
			voice("sine", 170 + Math.random() * 30, t, 0.002, 0.005, 0.03, 0.035, [out]);
		});
	},
	/** a soft footstep on the wooden floor, while exploring */
	step() {
		fx((t, out) => {
			if (!ctx) return;
			const n = noise();
			const lp = ctx.createBiquadFilter();
			lp.type = "lowpass";
			lp.frequency.value = 380 + Math.random() * 160;
			const g = ctx.createGain();
			g.gain.setValueAtTime(0.12, t);
			g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
			n.connect(lp).connect(g).connect(out);
			n.start(t, Math.random());
			n.stop(t + 0.1);
			voice("sine", 70 + Math.random() * 12, t, 0.003, 0.01, 0.07, 0.05, [out]);
		});
	},
	/** air rushing by while the camera flies to the next board */
	whoosh() {
		fx((t, out) => {
			if (!ctx || !bus) return;
			const n = noise();
			const bp = ctx.createBiquadFilter();
			bp.type = "bandpass";
			bp.Q.value = 0.9;
			bp.frequency.setValueAtTime(260, t);
			bp.frequency.exponentialRampToValueAtTime(1100, t + 0.45);
			bp.frequency.exponentialRampToValueAtTime(380, t + 1.1);
			const g = ctx.createGain();
			g.gain.setValueAtTime(0.0001, t);
			g.gain.exponentialRampToValueAtTime(0.07, t + 0.35);
			g.gain.exponentialRampToValueAtTime(0.0001, t + 1.15);
			n.connect(bp).connect(g);
			g.connect(out);
			g.connect(bus.verb);
			n.start(t, Math.random());
			n.stop(t + 1.2);
		});
	},
	/**
	 * A bell as the camera arrives; each section its own note, so scrolling
	 * through the room plays a little tune.
	 * @param {number} section
	 */
	arrive(section: number) {
		fx((t, out) => {
			if (!bus) return;
			const f = hz(CHIMES[section % CHIMES.length]);
			const to = [out, bus.echo, bus.verb];
			voice("sine", f, t, 0.004, 0.02, 1.8, 0.07, to);
			voice("sine", f * 2, t, 0.004, 0.01, 0.9, 0.018, to);
			voice("sine", f * 3.01, t, 0.003, 0.0, 0.35, 0.008, [out]);
			voice("sine", f * 1.5, t + 0.11, 0.004, 0.02, 1.4, 0.035, to);
		});
	},
	/** a metal clink, for tools coming off the pegboard */
	clink() {
		fx((t, out) => {
			if (!ctx || !bus) return;
			const f = 1400 + Math.random() * 500;
			const mod = ctx.createOscillator();
			mod.frequency.value = f * 2.76;
			const depth = ctx.createGain();
			depth.gain.setValueAtTime(f * 0.9, t);
			depth.gain.exponentialRampToValueAtTime(1, t + 0.25);
			const o = ctx.createOscillator();
			o.frequency.value = f;
			mod.connect(depth).connect(o.frequency);
			const g = ctx.createGain();
			g.gain.setValueAtTime(0.0001, t);
			g.gain.exponentialRampToValueAtTime(0.05, t + 0.003);
			g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
			o.connect(g);
			g.connect(out);
			g.connect(bus.verb);
			for (const x of [mod, o]) {
				x.start(t);
				x.stop(t + 0.55);
			}
		});
	},
	/** paper being picked off the line */
	paper() {
		fx((t, out) => {
			if (!ctx) return;
			const n = noise();
			const bp = ctx.createBiquadFilter();
			bp.type = "bandpass";
			bp.frequency.value = 3200;
			bp.Q.value = 0.6;
			const g = ctx.createGain();
			g.gain.setValueAtTime(0.0001, t);
			for (let k = 0; k < 4; k++) {
				g.gain.exponentialRampToValueAtTime(0.05 * (1 - k * 0.2), t + 0.02 + k * 0.05);
				g.gain.exponentialRampToValueAtTime(0.006, t + 0.045 + k * 0.05);
			}
			g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
			n.connect(bp).connect(g).connect(out);
			n.start(t, Math.random());
			n.stop(t + 0.32);
		});
	},
	/** a bubble, for the globe */
	bubble() {
		fx((t, out) => {
			if (!ctx || !bus) return;
			const o = ctx.createOscillator();
			o.frequency.setValueAtTime(320, t);
			o.frequency.exponentialRampToValueAtTime(980, t + 0.12);
			const g = ctx.createGain();
			g.gain.setValueAtTime(0.0001, t);
			g.gain.exponentialRampToValueAtTime(0.08, t + 0.02);
			g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
			o.connect(g);
			g.connect(out);
			g.connect(bus.echo);
			o.start(t);
			o.stop(t + 0.25);
		});
	},
	/** two bright notes: done, copied */
	success() {
		fx((t, out) => {
			if (!bus) return;
			voice("sine", hz(88), t, 0.004, 0.03, 0.5, 0.05, [out, bus.echo]);
			voice("sine", hz(93), t + 0.09, 0.004, 0.03, 0.7, 0.05, [out, bus.echo]);
		});
	},
	/** the CRT coming on */
	boot() {
		fx((t, out) => {
			if (!ctx || !bus) return;
			voice("sine", 55, t, 0.01, 0.05, 0.5, 0.12, [out]);
			const o = ctx.createOscillator();
			o.frequency.setValueAtTime(180, t);
			o.frequency.exponentialRampToValueAtTime(1300, t + 0.4);
			const g = ctx.createGain();
			g.gain.setValueAtTime(0.0001, t);
			g.gain.exponentialRampToValueAtTime(0.03, t + 0.1);
			g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
			o.connect(g).connect(out);
			o.start(t);
			o.stop(t + 0.5);
		});
	},
};
export type SoundState = "off" | "waiting" | "on";
