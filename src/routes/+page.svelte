<script lang="ts" module>
import { browser } from "$app/env";

// Fetch the 3D room as soon as this page's code runs, rather than after it
// hydrates: on a slow connection that is most of a second sooner.
const room = browser ? import("#lib/retro/scene") : null;
// a failure is handled where the room is put up
room?.catch(() => {});
</script>

<script lang="ts">
import { onMount, tick } from "svelte";
import Books from "#lib/components/retro/Books.svelte";
import Boot from "#lib/components/retro/Boot.svelte";
import Cursor from "#lib/components/retro/Cursor.svelte";
import Experience from "#lib/components/retro/Experience.svelte";
import Explore from "#lib/components/retro/Explore.svelte";
import Hero from "#lib/components/retro/Hero.svelte";
import Hud from "#lib/components/retro/Hud.svelte";
import Nimbus from "#lib/components/retro/Nimbus.svelte";
import ProjectModal from "#lib/components/retro/ProjectModal.svelte";
import Projects from "#lib/components/retro/Projects.svelte";
import Toolbox from "#lib/components/retro/Toolbox.svelte";
import Whoami from "#lib/components/retro/Whoami.svelte";
import Writing from "#lib/components/retro/Writing.svelte";
import {
	awards,
	EMAIL,
	highlights,
	nimbus,
	projects,
	SECTIONS,
	socials,
	talks,
	toolbox,
	work,
} from "#lib/retro/content";
import { sound } from "#lib/retro/sound";
import { scrollToSection, stage } from "#lib/retro/stage";
import { PANNABLE, setPan, ui } from "#lib/retro/ui.svelte";
import { goto } from "$app/navigation";
import { resolve } from "$app/paths";
import { page } from "$app/state";
import { PUBLIC_SPOTIFY_USER_ID } from "$app/env/public";

let { data } = $props();

// Deep links open the room at a section by its id: ?open=books or #books.
const IDS = SECTIONS.map((s) => s.id);
/** @param {URL} url */
function requestedSection(url: URL) {
	const name = url.searchParams.get("open") ?? url.hash.slice(1);
	return IDS.includes(name) ? name : null;
}

// follow on Spotify, from the laptop, when the profile is configured
const spotify = PUBLIC_SPOTIFY_USER_ID
	? `https://open.spotify.com/user/${PUBLIC_SPOTIFY_USER_ID}`
	: null;

const DESCRIPTION =
	"Farhan Aulianda, aka svviitzerland, is a full stack and cloud engineer from Indonesia who loves AI, security and bug hunting.";
const OG_ALT =
	"Farhan Aulianda, full stack and cloud engineer: a hooded hacker coding at a laptop in a dithered black and white room.";

// how much scrolling each section gets, in screen heights
const LENGTH = [1.2, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.6];
// the share of a section spent holding its shot; the rest is the flight to the next
const HOLD = 0.45;

/** @type {HTMLCanvasElement | undefined} */
let canvas: HTMLCanvasElement | undefined;
let booting = $state(false);
// A deep link opens straight onto its section, like switching a TV on at
// that channel. What was asked for comes first: its panel is in the HTML
// from the server, on screen at the first paint, before any script has
// run. Behind it the room stays dark while it loads, then fades up as the
// camera pushes in.
const opening = requestedSection(new URL(page.url.href));
/** the screen is still dark */
let dark = $state(!!opening);
let active = $state(opening ? IDS.indexOf(opening) : 0);
/** the section whose shot the scroll is holding; -1 while it asks for a flight */
let hold = $state(opening ? IDS.indexOf(opening) : 0);
/** the shot the camera has come to rest on; -1 while it moves */
let settled = $state(0);
let progress = $state(0);
let webgl = $state(true);
/** the room is up and the camera knows where it is */
let roomUp = $state(false);
/** walking round the room from the laptop; the page stands still meanwhile */
let exploring = $state(false);
/**
 * the panel on screen: once the camera has arrived where the scroll holds,
 * or at once while the room is still loading
 */
const shown = $derived(exploring ? -1 : !webgl || !roomUp || hold === settled ? hold : -1);

// what the walker has in their sights, in a few words
/** @param {import('#lib/retro/room').Pickable} hit */
function describe(hit: import("#lib/retro/room").Pickable) {
	if (hit.kind === "project") return `${projects[hit.index]?.name ?? "project"} · open`;
	if (hit.kind === "post") return `${data.posts[hit.index]?.meta.title ?? "story"} · read`;
	if (hit.kind === "book") return data.books[hit.index]?.title ?? "a book";
	if (hit.kind === "tool") return `${hit.name} · pick up`;
	if (hit.kind === "nimbus") return "Nimbus · play";
	if (hit.kind === "vinyl") return "Spindle · my project on GitHub ↗";
	if (hit.kind === "award") {
		const a = awards[hit.index];
		return a ? `${a.title} · ${a.date}` : "";
	}
	if (hit.kind === "screen") return hit.name === "explore" ? "the laptop" : "the laptop · click";
	return "";
}
/** set up once the room is running: use a thing in it, start and stop walking */
const walking: {
	use: (hit: import("#lib/retro/room").Pickable | null) => Promise<void>;
	stop: () => void;
} = {
	use: async (_hit) => {},
	stop: () => {},
};

// keep the stage in step with the sideways position of each board
$effect(() => {
	// read every value first: an optional call would skip them while the scene loads
	const values = PANNABLE.map((id) => /** @type {const} */ ([id, ui.pan[id]]));
	for (const [id, v] of values) stage.scene?.setPan(id, v);
});

/** when the reader last touched anything, or a new board came into view */
let lastTouch = 0;

// tell the panel's effects (scramble, counters) to replay when it switches on
$effect(() => {
	lastTouch = performance.now();
	const id = shown >= 0 ? SECTIONS[shown].id : null;
	if (id) tick().then(() => dispatchEvent(new CustomEvent("panel:live", { detail: id })));
});

onMount(() => {
	const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
	const target = requestedSection(new URL(page.url.href));
	let seen = false;
	try {
		seen = sessionStorage.getItem("booted") === "1";
	} catch {
		// storage blocked, just show the boot screen
	}
	booting = !reduced && !target && !seen;
	if (target) {
		// a #hash link only shows up here, after the server render
		dark = true;
		// be there before the first frame is drawn
		document.getElementById(target)?.scrollIntoView({ behavior: "instant", block: "start" });
		// drop ?open=... from the address bar
		goto(resolve("?"), { replace: true, reset: false });
	}
	const arrived = () => {
		roomUp = true;
		dark = false;
	};

	/** @type {import('#lib/retro/scene').Stage | null} */
	let scene: import("#lib/retro/scene").Stage | null = null;
	let disposed = false;
	/** @type {NonNullable<typeof room>} */ (room)
		.then(({ createScene }) => {
			if (disposed || !canvas) return;
			scene = createScene(canvas, {
				reducedMotion: reduced,
				onWalk: () => sound.step(),
				// the cursor shows what can be clicked, with a faint tick on each new find
				onHover: (hit) => {
					if (exploring) return;
					document.documentElement.classList.toggle("picking", !!hit);
					if (hit) sound.hover();
				},
				onSettle: (shot) => {
					// a whoosh as the camera leaves a board, a chime as it arrives
					if (shot >= 0 && settled < 0) sound.arrive(shot);
					if (shot < 0 && settled >= 0) sound.whoosh();
					settled = shot;
				},
				content: {
					projects,
					work,
					talks,
					toolbox,
					highlights,
					awards,
					email: EMAIL,
					socials,
					spotify,
					books: data.books,
					posts: /** @type {import('#lib/retro/room').Post[]} */ (data.posts),
				},
			});
			stage.scene = scene;
			for (const id of PANNABLE) scene.setPan(id, ui.pan[id]);
			// the first position the scene hears is where it starts, no flight
			onScroll();
			if (target) {
				scene.arrive();
				requestAnimationFrame(arrived);
			} else roomUp = true;
		})
		.catch((err) => {
			console.error("3D stage failed to start", err);
			webgl = false;
			arrived();
		});

	const els = SECTIONS.map((s) => document.getElementById(s.id));

	// Each section holds its camera shot (and shows its panel) for the first
	// part of its length; past that the panel switches off and the camera
	// flies on to the next shot.
	function onScroll() {
		const mid = scrollY + innerHeight * 0.5;
		const tops = els.map((el) => (el ? el.offsetTop : 0));
		let i = 0;
		while (i < tops.length - 1 && mid >= tops[i + 1]) i++;
		const next = tops[i + 1] ?? document.documentElement.scrollHeight;
		const frac = Math.max(0, Math.min(1, (mid - tops[i]) / Math.max(1, next - tops[i])));
		const blend = Math.max(0, (frac - HOLD) / (1 - HOLD));
		active = i;
		hold = blend < 0.03 && i < SECTIONS.length - 1 ? i : -1;
		scene?.setScroll(i + blend * blend * (3 - 2 * blend));
		const max = document.documentElement.scrollHeight - innerHeight;
		progress = max > 0 ? scrollY / max : 0;
	}

	// the room is clickable wherever no page UI sits on top of it
	const UI = ".col, .term, .card, .veil, .hud, .index, a, button, input";
	/** @param {PointerEvent | MouseEvent} e */
	const aimAt = (e: PointerEvent | MouseEvent) => {
		const overUi = e.target instanceof Element && !!e.target.closest(UI);
		return (
			scene?.setPointer(
				(e.clientX / innerWidth) * 2 - 1,
				-((e.clientY / innerHeight) * 2 - 1),
				!overUi,
			) ?? null
		);
	};
	/** whether the last pointer was a finger or pen, which never hovers */
	let fingers = false;
	/** @type {ReturnType<typeof setTimeout> | undefined} */
	let letGo: ReturnType<typeof setTimeout> | undefined;
	/** @param {PointerEvent} e */
	const onPointer = (e: PointerEvent) => {
		fingers = e.pointerType !== "mouse";
		if (!exploring) aimAt(e);
	};
	// a mouse that leaves the window is over nothing, so nothing stays lifted
	const onLeave = () => {
		if (!exploring) scene?.clearPointer();
	};
	// Boards slide sideways: drag, scroll horizontally (or shift+scroll), or ← →.
	const board = () => {
		const id = shown >= 0 ? SECTIONS[shown].id : "";
		return PANNABLE.includes(id as (typeof PANNABLE)[number]) && scene?.canPan(id) ? id : null;
	};
	let drag = /** @type {{ id: string, x: number, pan: number, moved: boolean } | null} */ (null);
	let swallowClick = false;
	/** @param {PointerEvent} e */
	const onDown = (e: PointerEvent) => {
		const id = board();
		if (!id || exploring || e.button !== 0 || (e.target instanceof Element && e.target.closest(UI)))
			return;
		drag = { id, x: e.clientX, pan: ui.pan[id], moved: false };
	};
	/** @param {PointerEvent} e */
	const onDrag = (e: PointerEvent) => {
		if (!drag) return;
		const dx = e.clientX - drag.x;
		if (Math.abs(dx) > 6) drag.moved = true;
		if (drag.moved) setPan(drag.id, drag.pan - dx / (innerWidth * 0.75));
	};
	const onUp = () => {
		swallowClick = !!drag?.moved;
		drag = null;
	};
	// Mouse and trackpad: the wheel moves the page through our own easing,
	// with a detent at the start of every section. A gesture that reaches a
	// section stops there and the rest of it (trackpad momentum included)
	// is absorbed, so no panel is flown past; going on takes a new flick.
	// A page left between two sections glides on to the next one the way
	// it was going. Keyboard, scrollbar and nav scroll natively; touch
	// screens get the same stops from CSS scroll snapping.
	const touch = matchMedia("(hover: none), (pointer: coarse)").matches;
	const starts = () => els.map((el) => (el ? el.offsetTop : 0));
	const maxY = () => document.documentElement.scrollHeight - innerHeight;
	let want = scrollY;
	let moving = false;
	let moveRaf = 0;
	let lastFrame = 0;
	let heading = 1;
	let lastY = scrollY;
	let held = 0;
	let quietAt = 0;
	/** @type {ReturnType<typeof setTimeout> | undefined} */
	let restTimer: ReturnType<typeof setTimeout> | undefined;
	/** where the glide is, unrounded: the page itself only keeps whole pixels */
	let pos = scrollY;
	/** @param {number} now */
	const run = (now: number) => {
		const dt = Math.min(0.25, Math.max(0.001, (now - lastFrame) / 1000));
		lastFrame = now;
		pos =
			reduced || Math.abs(want - pos) < 0.5 ? want : pos + (want - pos) * (1 - Math.exp(-dt * 9));
		scrollTo({ top: pos, behavior: "instant" });
		lastY = scrollY;
		if (pos !== want) moveRaf = requestAnimationFrame(run);
		else {
			moving = false;
			restSoon();
		}
	};
	/** @param {number} y */
	const moveTo = (y: number) => {
		want = Math.max(0, Math.min(maxY(), y));
		if (moving) return;
		moving = true;
		pos = scrollY;
		lastFrame = performance.now();
		moveRaf = requestAnimationFrame(run);
	};
	const stopMoving = () => {
		cancelAnimationFrame(moveRaf);
		moving = false;
		stage.autoUntil = 0;
	};
	// come to rest on a section, never between two
	const rest = () => {
		if (touch || moving || performance.now() < stage.autoUntil) return;
		const all = starts();
		if (all.some((t) => Math.abs(t - scrollY) < 2) || scrollY >= maxY() - 2) return;
		// just off a section: back onto it; properly between two: on the way it was going
		const near = all.reduce((a, t) => (Math.abs(t - scrollY) < Math.abs(a - scrollY) ? t : a));
		const ahead = heading > 0 ? all.find((t) => t > scrollY) : all.findLast((t) => t < scrollY);
		moveTo(Math.abs(near - scrollY) < innerHeight * 0.35 ? near : (ahead ?? near));
	};
	const restSoon = () => {
		clearTimeout(restTimer);
		restTimer = setTimeout(rest, 180);
	};
	// native scrolling (keyboard, scrollbar) also comes to rest on a section
	const onNativeScroll = () => {
		if (moving) return;
		if (scrollY !== lastY) heading = Math.sign(scrollY - lastY);
		lastY = scrollY;
		restSoon();
	};
	/**
	 * @param {WheelEvent} e
	 * @returns {boolean} whether the wheel moved the page
	 */
	const wheelScroll = (e: WheelEvent) => {
		if (exploring) {
			e.preventDefault();
			return true;
		}
		if (touch || e.ctrlKey || e.shiftKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return false;
		e.preventDefault();
		const now = performance.now();
		if (!moving) want = scrollY;
		stage.autoUntil = 0;
		// still the gesture that reached a section: swallow it until it goes quiet
		if (now < held || now < quietAt) {
			quietAt = now + 250;
			return true;
		}
		const dy =
			e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
		heading = Math.sign(dy);
		let to = want + dy;
		const all = starts();
		const stop =
			heading > 0
				? all.find((t) => t > want + 1 && t <= to)
				: all.findLast((t) => t < want - 1 && t >= to);
		if (stop !== undefined) {
			to = stop;
			held = now + 450;
			quietAt = now + 250;
		}
		moveTo(to);
		restSoon();
		return true;
	};

	// Phones: a panel that scrolls inside itself hands over to the page at
	// its ends. A swipe that starts with the panel already at its bottom
	// (or top) moves on to the next (or previous) section, the same in
	// every browser instead of leaving it to scroll chaining.
	/** @type {{ y: number, atEnd: boolean, atTop: boolean } | null} */
	let swipe: { y: number; atEnd: boolean; atTop: boolean } | null = null;
	/** @param {TouchEvent} e */
	const onTouchStart = (e: TouchEvent) => {
		if (exploring) return;
		const col = e.target instanceof Element ? e.target.closest(".slot .col") : null;
		swipe = null;
		if (!col || e.touches.length !== 1 || col.scrollHeight <= col.clientHeight + 2) return;
		swipe = {
			y: e.touches[0].clientY,
			atEnd: col.scrollTop + col.clientHeight >= col.scrollHeight - 2,
			atTop: col.scrollTop <= 1,
		};
	};
	/** @param {TouchEvent} e */
	const onTouchEnd = (e: TouchEvent) => {
		if (!swipe) return;
		const dy = e.changedTouches[0].clientY - swipe.y;
		if (dy < -40 && swipe.atEnd && active < SECTIONS.length - 1)
			scrollToSection(SECTIONS[active + 1].id);
		else if (dy > 40 && swipe.atTop && active > 0) scrollToSection(SECTIONS[active - 1].id);
		swipe = null;
	};

	/** @param {WheelEvent} e */
	const onWheel = (e: WheelEvent) => {
		if (wheelScroll(e)) return;
		const id = board();
		const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY);
		if (!id || !(sideways || e.shiftKey)) return;
		e.preventDefault();
		setPan(id, ui.pan[id] + (sideways ? e.deltaX : e.deltaY) / 900);
	};

	/** @param {MouseEvent} e */
	const onClick = async (e: MouseEvent) => {
		if (swallowClick) {
			swallowClick = false;
			return;
		}
		if (exploring) return;
		const hit = aimAt(e);
		// a tap shows what it touched for a moment, then lets go of it
		clearTimeout(letGo);
		if (fingers) letGo = setTimeout(() => !exploring && scene?.clearPointer(), 1200);
		await walking.use(hit);
	};
	walking.use = async (hit) => {
		if (!hit) return;
		if (hit.kind === "project") {
			sound.click();
			ui.project = hit.index;
		} else if (hit.kind === "post" && data.posts[hit.index]) {
			sound.paper();
			const slug = data.posts[hit.index]?.slug;
			if (slug) goto(resolve("/blog/[slug]", { slug }));
		} else if (hit.kind === "vinyl" && hit.url) {
			sound.click();
			window.open(hit.url, "_blank", "noopener");
		} else if (hit.kind === "nimbus") {
			sound.bubble();
			window.open(nimbus.url, "_blank", "noopener");
		} else if (hit.kind === "book" || hit.kind === "award") sound.paper();
		else if (hit.kind === "tool" && hit.name) {
			sound.clink();
			ui.tool = hit.name;
			stage.pressTools([hit.name]);
		} else if (hit.kind === "screen") {
			// buttons on the laptop's hello window
			if (hit.name !== "copy") sound.click();
			if (hit.name === "mail") location.href = `mailto:${EMAIL}`;
			else if (hit.name === "explore") startExploring();
			else if (hit.name === "top") {
				walking.stop();
				scrollToSection("top");
			} else if (hit.name === "copy") {
				try {
					await navigator.clipboard.writeText(EMAIL);
					scene?.screenCopied();
					sound.success();
					stage.flash();
				} catch {
					location.href = `mailto:${EMAIL}`;
				}
			} else if (hit.url) window.open(hit.url, "_blank", "noopener");
		}
	};
	// walking round the room, started from the laptop
	function startExploring() {
		if (!scene || exploring) return;
		// lock the mouse to the view now, while the click still counts as a gesture
		if (!touch) Promise.resolve(document.body.requestPointerLock?.()).catch(() => {});
		stopMoving();
		exploring = true;
		scene.explore(true);
		document.documentElement.classList.add("exploring");
	}
	walking.stop = () => {
		if (!exploring) return;
		exploring = false;
		scene?.explore(false);
		document.documentElement.classList.remove("exploring");
	};
	/** @param {KeyboardEvent} e */
	const onKey = (e: KeyboardEvent) => {
		if (exploring) return;
		if (e.key.length === 1 || e.key === "Backspace" || e.key === "Enter") sound.key();
		if (e.target instanceof Element && e.target.closest("input")) return;
		stage.type(e.key);
		const id = board();
		if (id && ui.project < 0 && (e.key === "ArrowLeft" || e.key === "ArrowRight"))
			setPan(id, ui.pan[id] + (e.key === "ArrowRight" ? 0.2 : -0.2));
	};

	// A board wider than the screen drifts slowly along by itself once the
	// reader has left it alone for a few seconds, so its far end gets seen.
	const touched = () => (lastTouch = performance.now());
	let drift = 1;
	let before = 0;
	let driftRaf = 0;
	/** @param {number} now */
	const tickDrift = (now: number) => {
		driftRaf = requestAnimationFrame(tickDrift);
		const dt = Math.min(0.05, (now - before) / 1000);
		before = now;
		const id = board();
		if (reduced || !id || drag || ui.project >= 0 || now - lastTouch < 4500) return;
		const next = ui.pan[id] + drift * dt * 0.045;
		if (next >= 1 || next <= 0) drift = -drift;
		setPan(id, next);
	};
	driftRaf = requestAnimationFrame(tickDrift);

	addEventListener("pointerdown", touched);
	addEventListener("pointerdown", stopMoving);
	addEventListener("keydown", stopMoving);
	addEventListener("wheel", touched, { passive: true });
	addEventListener("keydown", touched);
	// sound is set up now and starts on the first click, tap or key, as
	// browsers require (or right away, where the browser allows it)
	sound.prime();
	const unlock = () => sound.unlock();
	/** @param {MouseEvent} e */
	const blip = (e: MouseEvent) => {
		if (e.target instanceof Element && e.target.closest("a, button")) sound.click();
	};
	const quiet = () => sound.hidden(document.hidden);
	addEventListener("pointerdown", unlock);
	addEventListener("keydown", unlock);
	addEventListener("touchend", unlock);
	addEventListener("click", blip, true);
	document.addEventListener("visibilitychange", quiet);
	addEventListener("scroll", onScroll, { passive: true });
	addEventListener("scroll", onNativeScroll, { passive: true });
	addEventListener("touchstart", onTouchStart, { passive: true });
	addEventListener("touchend", onTouchEnd, { passive: true });
	addEventListener("resize", onScroll);
	addEventListener("pointermove", onPointer);
	document.documentElement.addEventListener("pointerleave", onLeave);
	addEventListener("blur", onLeave);
	addEventListener("pointerdown", onDown);
	addEventListener("pointermove", onDrag);
	addEventListener("pointerup", onUp);
	addEventListener("pointercancel", onUp);
	addEventListener("wheel", onWheel, { passive: false });
	addEventListener("click", onClick);
	addEventListener("keydown", onKey);
	onScroll();

	return () => {
		disposed = true;
		scene?.dispose();
		stage.scene = null;
		cancelAnimationFrame(driftRaf);
		removeEventListener("pointerdown", touched);
		removeEventListener("pointerdown", stopMoving);
		removeEventListener("keydown", stopMoving);
		cancelAnimationFrame(moveRaf);
		removeEventListener("wheel", touched);
		removeEventListener("keydown", touched);
		removeEventListener("pointerdown", unlock);
		removeEventListener("keydown", unlock);
		removeEventListener("touchend", unlock);
		removeEventListener("click", blip, true);
		document.removeEventListener("visibilitychange", quiet);
		removeEventListener("scroll", onScroll);
		removeEventListener("scroll", onNativeScroll);
		removeEventListener("touchstart", onTouchStart);
		removeEventListener("touchend", onTouchEnd);
		clearTimeout(restTimer);
		removeEventListener("resize", onScroll);
		removeEventListener("pointermove", onPointer);
		document.documentElement.removeEventListener("pointerleave", onLeave);
		removeEventListener("blur", onLeave);
		clearTimeout(letGo);
		removeEventListener("pointerdown", onDown);
		removeEventListener("pointermove", onDrag);
		removeEventListener("pointerup", onUp);
		removeEventListener("pointercancel", onUp);
		removeEventListener("wheel", onWheel);
		removeEventListener("click", onClick);
		removeEventListener("keydown", onKey);
		document.documentElement.classList.remove("picking");
	};
});

function bootDone() {
	booting = false;
	sound.boot();
	stage.flash();
	try {
		sessionStorage.setItem("booted", "1");
	} catch {
		// fine
	}
}
</script>

<svelte:head>
	<title>Farhan Aulianda | Full Stack & Cloud Engineer</title>
	<meta name="description" content={DESCRIPTION}>
	<!-- link previews: the room itself, rendered from this page -->
	<meta property="og:type" content="website">
	<meta property="og:site_name" content="Farhan Aulianda">
	<meta property="og:title" content="Farhan Aulianda | Full Stack & Cloud Engineer">
	<meta property="og:description" content={DESCRIPTION}>
	<meta property="og:url" content={page.url.origin}>
	<meta property="og:image" content="{page.url.origin}/og-image.png">
	<meta property="og:image:width" content="1200">
	<meta property="og:image:height" content="630">
	<meta property="og:image:alt" content={OG_ALT}>
	<meta name="twitter:card" content="summary_large_image">
	<meta name="twitter:creator" content="@farhanaulianda">
	<meta name="twitter:image" content="{page.url.origin}/og-image.png">
	<meta name="twitter:image:alt" content={OG_ALT}>
</svelte:head>

<canvas class={["stage", { off: !webgl }]} bind:this={canvas} aria-hidden="true"></canvas>
<div class={["blackout", { dark }]} aria-hidden="true"></div>

{#if booting}
	<Boot ondone={bootDone} />
{/if}
{#if exploring}
	<Explore onleave={() => walking.stop()} onuse={(hit) => walking.use(hit)} {describe} />
{:else}
	<Hud {active} {progress} />
	<Cursor />
{/if}

<!-- the panels sit in fixed slots; only the current one is switched on -->
<div class={["slot", { live: shown === 0 }]} data-id="top"><Hero /></div>
<div class={["slot", { live: shown === 1 }]} data-id="whoami">
	<Whoami />
</div>
<div class={["slot", { live: shown === 2 }]} data-id="nimbus"><Nimbus /></div>
<div class={["slot", { live: shown === 3 }]} data-id="projects"><Projects /></div>
<div class={["slot", { live: shown === 4 }]} data-id="experience"><Experience /></div>
<div class={["slot", { live: shown === 5 }]} data-id="toolbox"><Toolbox live={shown === 5} /></div>
<div class={["slot", { live: shown === 6 }]} data-id="books"><Books /></div>
<div class={["slot", { live: shown === 7 }]} data-id="writing"><Writing posts={data.posts} /></div>

<!-- the scroll track: one empty stretch per section, which the camera follows -->
<main>
	{#each SECTIONS as s, i (s.id)}
		<section id={s.id} class="spacer" style="height: {LENGTH[i] * 100}svh" aria-label={s.label}>
			<span class="snap" aria-hidden="true"></span>
			{#if s.id === "contact"}
				<nav class="sr-only" aria-label="Contact">
					<a href="mailto:{EMAIL}">{EMAIL}</a>
					{#each socials as so (so.network)}
						<a href={so.url} rel="external noopener noreferrer">{so.network}</a>
					{/each}
					{#if spotify}
						<a href={spotify} rel="external noopener noreferrer">Spotify</a>
					{/if}
				</nav>
			{/if}
		</section>
	{/each}
</main>

<ProjectModal />

<style>
.stage {
	position: fixed;
	inset: 0;
	width: 100vw;
	height: 100vh;
	z-index: 0;
	/* vertical swipes scroll the page, sideways swipes slide the boards */
	touch-action: pan-y;
}
.stage.off {
	display: none;
}
/* the dark screen a deep link opens on; it fades up as the camera arrives */
.blackout {
	position: fixed;
	inset: 0;
	z-index: 1;
	background: #000;
	opacity: 0;
	pointer-events: none;
	transition: opacity 0.9s ease-out;
}
.blackout.dark {
	opacity: 1;
	transition: none;
}
main {
	position: relative;
	z-index: 1;
	pointer-events: none;
}
</style>
