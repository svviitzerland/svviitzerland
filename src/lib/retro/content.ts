import cv from "#data/cv.json";
import bookList from "#lib/content/books.json";

/** Everything the home page shows, in one place. Most of it comes from cv.json. */

export const EMAIL = "hi@farhanaulianda.my.id";
export const RESUME_URL = "/resume.pdf";

export const SECTIONS = [
	{ id: "top", label: "BOOT" },
	{ id: "whoami", label: "WHOAMI" },
	{ id: "nimbus", label: "STAR PROJECT" },
	{ id: "projects", label: "PROJECTS" },
	{ id: "experience", label: "EXPERIENCE" },
	{ id: "toolbox", label: "TOOLBOX" },
	{ id: "books", label: "BOOKSHELF" },
	{ id: "writing", label: "WRITING" },
	{ id: "contact", label: "CONTACT" },
];

/** the year I wrote my first line of code */
export const CODING_SINCE = 2017;

export const basics = {
	name: cv.basics.name,
	role: "Full stack & cloud engineer",
};

// developer-side highlights only, framed on the wall
/** @type {Record<string, { title: string, detail: string }>} */
const FRAMED: Record<string, { title: string; detail: string }> = {
	"Google Student Ambassador": {
		title: "Google Student Ambassador",
		detail: "Campus developer community",
	},
	"AWS Community Builder": {
		title: "AWS Community Builder",
		detail: "Serverless",
	},
	MiniMax: {
		title: "MiniMax Developer Ambassador",
		detail: "Developer Ambassador 2025",
	},
};
export const highlights = Object.keys(FRAMED).flatMap((org) => {
	const o = cv.experiences_in_organization.find((x) => x.organization === org);
	return o ? [{ ...FRAMED[org], since: o.startDate }] : [];
});

/** prizes and certifications, framed round the bed; certifications sit on the shelf */
export const awards = [
	...cv.achievements.map((a) => ({
		title: a.title,
		date: a.date,
		cert: false,
	})),
	...cv.certifications.map((c) => ({
		title: c.name,
		date: c.date,
		cert: true,
	})),
];

export const nimbus = {
	name: "Nimbus",
	url: "https://nimbus.farhanaulianda.my.id",
	source: "https://github.com/svviitzerland/nimbus",
	tagline: "Learn the technology behind the internet by playing.",
	about:
		"Nimbus is a free, open source, bilingual learning site about how technology works. Nim, a little cloud in a hard hat, guides learners from the basics through networking, the web, cloud and DevOps, security, and AI. Short explanations lead into visual, hands-on experiments, with progress saved in the browser and no account required.",
	/** what you can learn there, in the order the site offers it */
	tracks: ["From zero", "Network", "Web", "Cloud & DevOps", "Security", "AI & ML"],
	languages: "Bahasa Indonesia and English",
};

export const projects = cv.projects.map((p) => ({
	...p,
	href: p.url ? (p.url.startsWith("http") ? p.url : `https://${p.url}`) : null,
	stackList: p.stack ? p.stack.split(",").map((s) => s.trim()) : [],
}));

export const work = cv.work;
export const talks = cv.talks;

/** @type {[string, string[]][]} */
export const toolbox: [string, string[]][] = [
	["LANGUAGES", ["TypeScript", "JavaScript", "Python", "Go", "Rust", "Swift", "PHP", "C#", "Bash"]],
	["FRONTEND", ["Svelte", "SvelteKit", "React", "Next.js", "Vue", "Tailwind CSS", "Vite"]],
	["BACKEND", ["Bun", "Node.js", "FastAPI", "Django", "Laravel", "Fiber"]],
	["DATA", ["Supabase", "PostgreSQL", "MySQL", "MongoDB", "SQLite", "Redis"]],
	["AI / QUANTUM", ["LangChain", "Strands Agents", "MCP", "Qiskit"]],
	["CLOUD", ["AWS", "Cloudflare", "GCP", "Azure", "Terraform"]],
	["OPS", ["Docker", "Kubernetes", "GitHub Actions", "Arch Linux"]],
];

export const socials = [
	...cv.socials.filter((s) => s.network !== "Blog"),
	{
		network: "X",
		username: "farhanaulianda",
		url: "https://twitter.com/farhanaulianda",
	},
];

/** @type {{ title: string, author?: string, status?: string }[]} */
export const books: { title: string; author?: string; status?: string }[] = bookList;
