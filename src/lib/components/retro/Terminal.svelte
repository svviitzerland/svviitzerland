<script lang="ts">
import { onMount, tick } from "svelte";
import { basics, EMAIL, RESUME_URL } from "#lib/retro/content";
import { scrollToSection, stage } from "#lib/retro/stage";

const DIRS = ["whoami", "nimbus", "projects", "experience", "toolbox", "writing", "contact"];

/** @type {{ kind: 'in' | 'out' | 'err', text: string }[]} */
let lines: { kind: "in" | "out" | "err"; text: string }[] = $state([]);
let value = $state("");
/** @type {string[]} */
const history: string[] = [];
let cursor = 0;
/** @type {HTMLElement | undefined} */
let screen: HTMLElement | undefined;
/** @type {HTMLInputElement | undefined} */
let input: HTMLInputElement | undefined;

/**
 * @param {string} text
 * @param {'in' | 'out' | 'err'} [kind]
 */
const say = (text: string, kind: "in" | "out" | "err" = "out") => {
	// keep the scrollback bounded however much is typed
	lines.push({ kind, text: text.slice(0, 400) });
	if (lines.length > 120) lines.splice(0, lines.length - 120);
};

/**
 * @param {string} id
 * @param {string} [note]
 */
function go(id: string, note?: string) {
	say(note ?? `opening ~/${id} ...`);
	setTimeout(() => scrollToSection(id), 250);
}

/** @type {Record<string, (arg: string) => void>} */
const COMMANDS: Record<string, (arg?: string) => void> = {
	help: () =>
		say(
			[
				"available commands:",
				"  whoami      who is this",
				"  ls          list sections",
				"  cd <dir>    jump to a section",
				"  nimbus      the star project",
				"  resume      download the cv",
				"  email       say hello",
				"  github      open github",
				"  hack        try it",
				"  clear       clear the screen",
			].join("\n"),
		),
	whoami: () => say(`${basics.name.toLowerCase()}, ${basics.role.toLowerCase()}`),
	ls: () => say(DIRS.map((d) => `${d}/`).join("  ")),
	cd: (arg) => (DIRS.includes(arg) ? go(arg) : say(`cd: no such directory: ${arg || "~"}`, "err")),
	nimbus: () => go("nimbus", "launching ~/nimbus ..."),
	resume: () => {
		say("downloading resume.pdf ...");
		window.open(RESUME_URL, "_blank", "noopener");
	},
	email: () => {
		say(`opening mail to ${EMAIL} ...`);
		location.href = `mailto:${EMAIL}`;
	},
	github: () => {
		say("opening github.com/svviitzerland ...");
		window.open("https://github.com/svviitzerland", "_blank", "noopener");
	},
	date: () => say(new Date().toString()),
	echo: (arg) => say(arg),
	sudo: () => say("nice try. this incident will be reported.", "err"),
	hack: () => {
		stage.flash();
		document.documentElement.classList.add("glitch");
		setTimeout(() => document.documentElement.classList.remove("glitch"), 700);
		say("[ ACCESS GRANTED ]  welcome to the mainframe.");
	},
	clear: () => (lines = []),
};

/** @param {string} raw */
async function run(raw: string) {
	const cmd = raw.trim();
	say(cmd, "in");
	if (cmd) {
		history.push(cmd);
		if (history.length > 50) history.shift();
		cursor = history.length;
		const [name, ...rest] = cmd.split(/\s+/);
		const fn = COMMANDS[name.toLowerCase()] ?? (DIRS.includes(name) ? () => go(name) : null);
		if (fn) fn(rest.join(" "));
		else say(`command not found: ${name}. try \`help\``, "err");
	}
	await tick();
	screen?.scrollTo({ top: screen.scrollHeight });
}

/** @param {KeyboardEvent} e */
function keydown(e: KeyboardEvent) {
	stage.type(e.key);
	if (e.key === "Enter") {
		run(value);
		value = "";
	} else if (e.key === "ArrowUp" && history.length) {
		e.preventDefault();
		cursor = Math.max(0, cursor - 1);
		value = history[cursor];
	} else if (e.key === "ArrowDown") {
		e.preventDefault();
		cursor = Math.min(history.length, cursor + 1);
		value = history[cursor] ?? "";
	} else if (e.key === "Tab") {
		e.preventDefault();
		const hit = [...Object.keys(COMMANDS), ...DIRS].find((c) => c.startsWith(value) && value);
		if (hit) value = hit;
	}
}

// type the first command by itself, like a demo reel
onMount(() => {
	const demo = "whoami";
	let i = 0;
	const id = setInterval(() => {
		if (i < demo.length) value = demo.slice(0, ++i);
		else {
			clearInterval(id);
			run(value);
			value = "";
			// phones have no keyboard until the prompt is tapped
			const touch = matchMedia("(hover: none), (pointer: coarse)").matches;
			say(touch ? "tap the prompt and type `help`." : "type `help` to look around.");
		}
	}, 120);
	return () => clearInterval(id);
});
</script>

<div class="term panel" role="presentation" onclick={() => input?.focus()}>
	<div class="bar">
		<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>
		<span class="label">guest@farhan: ~</span>
	</div>
	<div class="screen" bind:this={screen} aria-live="polite">
		{#each lines as line, i (i)}
			<pre class={line.kind}>{line.kind === "in" ? "$ " : ""}{line.text}</pre>
		{/each}
		<label class="prompt">
			<span>$</span>
			<input
				bind:this={input}
				bind:value
				maxlength="120"
				onkeydown={keydown}
				spellcheck="false"
				autocomplete="off"
				autocapitalize="off"
				aria-label="Terminal command"
				placeholder="help"
			>
		</label>
	</div>
</div>

<style>
.term {
	width: 100%;
	max-width: 520px;
}
.bar {
	display: flex;
	align-items: center;
	gap: 12px;
	height: 30px;
	padding: 0 10px;
	border-bottom: 1px solid rgb(236 236 236 / 0.22);
}
.dots {
	display: flex;
	gap: 5px;
}
.dots i {
	width: 9px;
	height: 9px;
	border: 1px solid var(--ink);
}
.screen {
	height: 210px;
	overflow-y: auto;
	padding: 12px 14px;
	font-size: 13.5px;
	line-height: 1.65;
	scrollbar-width: thin;
}
pre {
	white-space: pre-wrap;
	font: inherit;
}
pre.out {
	color: var(--dim);
}
pre.err {
	color: var(--ink);
	text-decoration: underline wavy var(--dim);
}
.prompt {
	display: flex;
	gap: 0.6em;
}
input {
	flex: 1;
	background: none;
	border: 0;
	outline: none;
	color: var(--ink);
	font: inherit;
	caret-color: var(--ink);
	caret-shape: block;
}
input::placeholder {
	color: var(--faint);
}
</style>
