import * as fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { coreDocs, mapLinks, REPOSITORY, rewriteTarget, ROOT } from "./links.mjs";

/**
 * Writes `claude-plugin/`, the `flamework` Claude Code plugin, and `.claude-plugin/marketplace.json`,
 * which makes this repository its marketplace, `flamework-experimental`. Both are generated from the
 * docs, which stay the one source: never edit them by hand.
 *
 * - A skill per `docs/ai` file, `claude-plugin/skills/<name>/SKILL.md`: the file with a frontmatter
 *   (the name, and the description below that makes Claude Code pick it), its
 *   `node_modules/@flamework-experimental/core/docs/` paths pointed at the plugin's own copy of the
 *   docs (`${CLAUDE_PLUGIN_ROOT}/docs/`), the other `docs/ai` files named as skills
 *   (`flamework:providers`), and `flamework.md`'s intro, which says how a project loads the files,
 *   replaced with the plugin's. The rest of the text is the file's.
 * - The guide, `docs/README.md` and `docs/stability.md` under `claude-plugin/docs`, at the same
 *   paths, with their links fixed as `copy-docs.mjs` fixes core's copy: relative between the files
 *   the plugin holds, the file on GitHub for anything else in the repository.
 * - `.claude-plugin/plugin.json`, versioned as the packages are: a release regenerates it, and its
 *   commit gets the tag `claude-plugin-v<version>` that projects pin the marketplace to.
 *
 * The marketplace serves the plugin from git, so what this writes is committed. `--check` writes
 * nothing and fails when the committed files differ from what it would write (run by
 * `bun run test:packaging`). Line endings are ignored there: git converts them on checkout.
 */
const PLUGIN = "claude-plugin";
const MARKETPLACE = "flamework-experimental";
const PLUGIN_ROOT = "${CLAUDE_PLUGIN_ROOT}";
const CORE_DOCS = "node_modules/@flamework-experimental/core/docs/";

/** What makes Claude Code pick each skill: what it covers, the APIs that name it, and when to use it. */
const SKILLS = {
	flamework:
		"Flamework v2, the @flamework-experimental/* packages (core, components, networking, testing, " +
		"transformer) for roblox-ts Roblox games: which Flamework is which (v2, not v1's @flamework/* " +
		"packages or the v1 website), the rules every project follows (@Provider on both realms, folders " +
		"registered with registerProviders and ComponentPlugin.fromPath, constructor injection, " +
		"Dependency<T>(), flamework.config.json, one pinned version for every package), building with " +
		"rbxtsc, how much to test, gotchas, and the index of the guide. Use it for any work in a project " +
		"whose package.json names @flamework-experimental, before writing, reviewing or debugging " +
		"Flamework code, and to pick the skill for the area: flamework:providers, flamework:components, " +
		"flamework:networking, flamework:testing or flamework:plugins.",
	providers:
		"Flamework v2 providers, lifecycle events and entry points: @Provider (loadOrder, lazy, activeIn), " +
		"constructor injection of providers, Components and Module, Dependency<T>(), providers that need " +
		"each other, onInit, onStart, OnTick, OnPhysics and OnRender, Flamework.createModule() with " +
		'registerProviders("src/...") and ignite(), requireModules, scope conditions, and ' +
		"flamework.config.json. Use when adding or changing a provider (a service or a controller), an " +
		"entry point, a new source folder, lifecycle code or Flamework's config, or when porting v1 " +
		"@Service, @Controller or Flamework.addPaths code.",
	components:
		"Flamework v2 components from @flamework-experimental/components: @Component (tag, defaults, " +
		"predicate, ancestorAllowList, ancestorBlockList), BaseComponent with typed attributes and an " +
		"instance tree, ComponentMetadata in the constructor, cleanup in destroy(), registration with " +
		"ComponentPlugin.fromPath, stored, hidden and streamed instances, when components attach, and the " +
		"Components API (getComponent, getComponents, getAllComponents, onComponentAdded, " +
		"onComponentRemoved, waitForComponent, addComponent). Use when writing or changing a component, " +
		"tagging instances with CollectionService for one, or reading components from a provider.",
	networking:
		"Flamework v2 networking from @flamework-experimental/networking: Networking.createEvent and " +
		"Networking.createFunction declared in a shared module, the createServer and createClient " +
		"handlers, fire, broadcast, except, connect, setCallback and invoke, Networking.Unreliable, guards " +
		"and never trusting the client, rate limits and middleware (EventMiddleware, FunctionMiddleware, " +
		"Networking.Skip), and serialization (networking.serialization, Networking.Serialized, Raw, " +
		"Flamework.createSerializer with a version for stored data, type checks, obfuscated remote " +
		"names). Use when adding or changing a remote event or function, a handler, a remote call, " +
		"middleware or buffer serialization.",
	plugins:
		"Flamework v2 plugins, and packages that other games install: Flamework.createPlugin and " +
		"PluginDefinition, the plugin's target (provideInstance, registerClassProvider, observe, " +
		"onPreIgnite, onConstructed, onIgnited, onExtinguished, HookPriority, includePlugin), cleanup, " +
		"publishing a plugin or library as a scoped package (flamework.build in its files, no path " +
		"macros, core as a peer dependency, typeRoots and the Rojo mapping), and developing one in a bun " +
		"workspace. Use when writing a Flamework plugin or a reusable package for Flamework games, or " +
		"setting up a workspace with one.",
	testing:
		"Flamework v2 tests that run inside a Roblox place, with @flamework-experimental/testing and the " +
		"flamework-test CLI: defineTests, test, test.concurrent, skip, scratch, defer, expectEqual and the " +
		'other assertions, eventually, tests folders registered with activeIn ["testing"] and ' +
		"TestingPlugin, the testing scope (FLAMEWORK_SCOPES), players, predict for networking, components " +
		"in tests, running flamework-test test with --sections, --realm and --parallel, and driving Roblox " +
		"Studio (studio open, list, call and close, the Studio lock, MCP errors). Use when writing, running " +
		"or debugging Flamework tests, or the project's test script.",
};

const PLUGIN_DESCRIPTION =
	"Flamework v2 for Claude Code: the rules every @flamework-experimental project follows, a skill each " +
	"for providers, components, networking, testing and plugins, and the guide of the same release.";

/** The plugin's intro to the `flamework` skill, in place of `flamework.md`'s (up to its first `##`). */
const flameworkIntro = (version) =>
	[
		"Instructions for a coding assistant working in a project on Flamework v2: the `flamework` Claude",
		`Code plugin, ${version}, made from the docs of that Flamework release. Its skills are these`,
		`instructions, one per area, and \`${PLUGIN_ROOT}/docs/\` holds the guide. When the project's`,
		"`@flamework-experimental/*` packages are another version, the guide in",
		`\`${CORE_DOCS}\` and the files in its \`ai/\` folder match what is`,
		"installed: prefer them. When the packages are newer, tell the user to point the plugin's `ref` in",
		"`.claude/settings.json` at their release's tag, `claude-plugin-v<version>`, and then run",
		"`claude plugin update flamework@flamework-experimental --scope project`.",
	].join("\n");

/** Replaces the one match of `phrase`, whose spaces match any run of whitespace (a line break too). */
function replaceOnce(text, phrase, replacement, file) {
	const pattern = new RegExp(
		phrase
			.split(/\s+/)
			.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
			.join("\\s+"),
		"g",
	);
	const count = text.match(pattern)?.length ?? 0;
	if (count !== 1) {
		throw new Error(
			`${file}: expected "${phrase}" once, found it ${count} time(s); update build-claude-plugin.mjs`,
		);
	}
	return text.replace(pattern, () => replacement);
}

/** Pads a Markdown table's cells to their column's width, as prettier writes it. */
function alignTable(lines) {
	const rows = lines.map((line) =>
		line
			.replace(/^\|/, "")
			.replace(/\|$/, "")
			.split("|")
			.map((cell) => cell.trim()),
	);
	const widths = rows[0].map((_, column) =>
		Math.max(3, ...rows.map((row, index) => (index === 1 ? 3 : row[column].length))),
	);
	return rows.map((row, index) =>
		index === 1
			? `| ${widths.map((width) => "-".repeat(width)).join(" | ")} |`
			: `| ${row.map((cell, column) => cell.padEnd(widths[column])).join(" | ")} |`,
	);
}

/** `flamework.md`'s table of the area files: the files become skills, and the column says so. */
function areaTable(text, file) {
	const lines = text.split("\n");
	const start = lines.findIndex((line) => /^\| Working on\s+\| Read\s+\|$/.test(line));
	if (start === -1) throw new Error(`${file}: the table of area files is gone; update build-claude-plugin.mjs`);
	let end = start;
	while (end < lines.length && lines[end].startsWith("|")) end++;

	const table = lines.slice(start, end);
	table[0] = table[0].replace(/\| Read(\s+)\|$/, "| Skill$1|");
	lines.splice(start, end - start, ...alignTable(table));
	return lines.join("\n");
}

/** The SKILL.md of `docs/ai/<name>.md`, whose text is `text` with LF line endings. */
function skill(name, text, version, shipped) {
	const file = `docs/ai/${name}.md`;
	let body = text;

	// The other files are skills of this plugin.
	for (const other of Object.keys(SKILLS)) {
		body = body.replaceAll(`\`${other}.md\``, `\`flamework:${other}\``);
	}

	// Up to its first section, flamework.md says how a project loads the files: the plugin has its own.
	const INTRO = "\u0000intro\u0000";
	if (name === "flamework") {
		const intro = /^(# [^\n]*\n\n)[\s\S]*?\n\n(?=## )/;
		if (!intro.test(body)) throw new Error(`${file}: no intro before its first section`);
		body = body.replace(intro, (_, title) => `${title}${INTRO}\n\n`);

		body = replaceOnce(
			body,
			"Read the file for the area first. Each is short, and points on to the guides for the rest. They are in `node_modules/@flamework-experimental/core/docs/ai/`:",
			"Use the skill for the area first. Each is short, and points on to the guides for the rest:",
			file,
		);
		body = areaTable(body, file);
	}

	if (body.includes(`${CORE_DOCS}ai`)) {
		throw new Error(
			`${file} names a file in ${CORE_DOCS}ai, which the plugin has as a skill; update build-claude-plugin.mjs`,
		);
	}
	body = body.replaceAll(CORE_DOCS, `${PLUGIN_ROOT}/docs/`);

	// A link to a file the plugin holds goes to its copy; anything else in the repository, to GitHub.
	body = mapLinks(body, (target) => {
		const rewritten = rewriteTarget(file, target, shipped);
		if (rewritten !== target || /^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("#")) {
			return rewritten;
		}
		const hash = target.indexOf("#");
		const linked = hash === -1 ? target : target.slice(0, hash);
		const anchor = hash === -1 ? "" : target.slice(hash);
		return `${PLUGIN_ROOT}/${path.posix.normalize(path.posix.join(path.posix.dirname(file), linked))}${anchor}`;
	});

	body = body.replace(INTRO, () => flameworkIntro(version));

	// What Claude Code would expand in a skill: a command to run (`!` and a backtick) or an argument.
	const expanded = body.match(/!`|\$ARGUMENTS|\$\d/);
	if (expanded) throw new Error(`${file}: "${expanded[0]}" would be expanded in a skill`);

	const description = SKILLS[name];
	if (description.length > 1024) throw new Error(`the description of ${name} is over 1024 characters`);

	const result = `---\nname: ${name}\ndescription: ${JSON.stringify(description)}\n---\n\n${body}`;
	if (result.split("\n").length > 500) throw new Error(`${file}: a skill should stay under 500 lines`);
	return result;
}

/** Every file the script writes, by path from the repository root, with LF line endings. */
export function pluginFiles() {
	const lf = (file) => fs.readFileSync(path.join(ROOT, file), "utf8").replace(/\r\n/g, "\n");
	const json = (value) => `${JSON.stringify(value, undefined, "\t")}\n`;

	const core = JSON.parse(lf("packages/core/package.json"));
	const version = core.version;
	const license = lf("LICENSE")
		.split("\n")[0]
		.replace(/ License$/, "");
	const owner = new URL(REPOSITORY).pathname.split("/")[1];

	const docs = coreDocs();
	const ai = docs.filter((file) => file.startsWith("docs/ai/"));
	const shipped = docs.filter((file) => !file.startsWith("docs/ai/"));

	const names = ai.map((file) => path.posix.basename(file, ".md"));
	const missing = names.filter((name) => !(name in SKILLS));
	const extra = Object.keys(SKILLS).filter((name) => !names.includes(name));
	if (missing.length > 0 || extra.length > 0) {
		throw new Error(
			`docs/ai and the skills differ: no description for ${missing.join(", ") || "none"}, ` +
				`no file for ${extra.join(", ") || "none"}; update SKILLS in build-claude-plugin.mjs`,
		);
	}

	const files = new Map();
	files.set(
		".claude-plugin/marketplace.json",
		json({
			name: MARKETPLACE,
			owner: { name: owner },
			metadata: {
				description:
					"Flamework v2 (@flamework-experimental) for Claude Code. Pin it to a release with the tag " +
					"claude-plugin-v<version>.",
			},
			plugins: [{ name: "flamework", source: `./${PLUGIN}`, description: PLUGIN_DESCRIPTION }],
		}),
	);
	files.set(
		`${PLUGIN}/.claude-plugin/plugin.json`,
		json({
			name: "flamework",
			version,
			description: PLUGIN_DESCRIPTION,
			author: { name: owner, url: `https://github.com/${owner}` },
			homepage: core.homepage,
			repository: REPOSITORY,
			license,
			keywords: ["flamework", "roblox", "roblox-ts", "luau", "dependency-injection", "components", "networking"],
		}),
	);
	files.set(
		`${PLUGIN}/README.md`,
		[
			"# Flamework for Claude Code",
			"",
			`The \`flamework\` Claude Code plugin, ${version}: a skill per area of Flamework v2, and the guide.`,
			"Generated by `scripts/build-claude-plugin.mjs` from `docs/`: edit those and run",
			"`bun run build:claude-plugin`, never these files.",
			"",
			"A project registers the marketplace in its `.claude/settings.json`, pinned to the release's tag,",
			"and each person installs the plugin once:",
			"",
			"```",
			`claude plugin install flamework@${MARKETPLACE} --scope project`,
			"```",
			"",
			`See [For a coding assistant](${REPOSITORY}/blob/HEAD/docs/README.md#for-a-coding-assistant).`,
			"",
		].join("\n"),
	);

	for (const file of ai) {
		const name = path.posix.basename(file, ".md");
		files.set(`${PLUGIN}/skills/${name}/SKILL.md`, skill(name, lf(file), version, shipped));
	}
	for (const file of shipped) {
		const text = mapLinks(lf(file), (target) => rewriteTarget(file, target, shipped));
		files.set(`${PLUGIN}/${file}`, text);
	}

	return files;
}

/** Every file under `folder` (a path from the root), as paths from the root with forward slashes. */
function filesUnder(folder) {
	const absolute = path.join(ROOT, folder);
	if (!fs.existsSync(absolute)) return [];
	return fs
		.readdirSync(absolute, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map((entry) => path.relative(ROOT, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"));
}

/** The paths that differ between the committed files and `files`, line endings aside. */
export function differences(files) {
	const problems = [];
	for (const [file, text] of files) {
		const absolute = path.join(ROOT, file);
		if (!fs.existsSync(absolute)) problems.push(`missing: ${file}`);
		else if (fs.readFileSync(absolute, "utf8").replace(/\r\n/g, "\n") !== text) problems.push(`differs: ${file}`);
	}
	for (const file of filesUnder(PLUGIN)) {
		if (!files.has(file)) problems.push(`not generated: ${file}`);
	}
	return problems;
}

export function buildClaudePlugin() {
	const files = pluginFiles();
	// The working tree's line endings, as git checked the docs out.
	const eol = fs.readFileSync(path.join(ROOT, "docs", "ai", "flamework.md"), "utf8").includes("\r\n") ? "\r\n" : "\n";

	fs.rmSync(path.join(ROOT, PLUGIN), { recursive: true, force: true });
	for (const [file, text] of files) {
		const destination = path.join(ROOT, file);
		fs.mkdirSync(path.dirname(destination), { recursive: true });
		fs.writeFileSync(destination, text.replace(/\n/g, eol));
	}
	return files;
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
	if (process.argv.includes("--check")) {
		const problems = differences(pluginFiles());
		if (problems.length > 0) {
			console.error(
				`claude-plugin/ is not what scripts/build-claude-plugin.mjs writes; run \`bun run build:claude-plugin\`:\n  ${problems.join("\n  ")}`,
			);
			process.exit(1);
		}
		console.log("claude-plugin/ is up to date");
	} else {
		const files = buildClaudePlugin();
		console.log(`wrote ${files.size} files: claude-plugin/ and .claude-plugin/marketplace.json`);
	}
}
