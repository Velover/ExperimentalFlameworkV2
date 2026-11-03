// The CLI's own reader of flamework.config.json (src/projectConfig.ts), which needs neither
// TypeScript nor the transformer, against the transformer's loader, a devDependency here: the same
// files must give the same sections, config path and environment, or the same error text.
import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadProjectConfig as loadWithTransformer } from "@flamework-experimental/transformer/out/util/projectConfig.js";
import { loadProjectConfig, parseJsonc, SECTION_SCHEMAS } from "../src/projectConfig.ts";

interface Case {
	/** Files to write, by path relative to the scratch directory. */
	files: Record<string, string>;
	/** Where the CLI runs, relative to the scratch directory; the directory itself by default. */
	cwd?: string;
	/** How far up the file is looked for, relative to the scratch directory; the directory itself by default. */
	root?: string;
	configFile?: string;
	env?: Record<string, string>;
}

type Outcome =
	| { ok: { project: Record<string, unknown>; configPath?: string; env: Record<string, string | undefined> } }
	| { error: string };

/** Runs one reader on a case's files, in a scratch directory of its own, which shows as `<dir>` in the outcome. */
function run(reader: "cli" | "transformer", spec: Case): Outcome {
	const dir = mkdtempSync(join(tmpdir(), "fwconfig-"));
	try {
		for (const [name, text] of Object.entries(spec.files)) {
			mkdirSync(join(dir, name, ".."), { recursive: true });
			writeFileSync(join(dir, name), text);
		}
		const cwd = join(dir, spec.cwd ?? "");
		mkdirSync(cwd, { recursive: true });
		const root = join(dir, spec.root ?? "");
		const options = spec.configFile !== undefined ? { configFile: spec.configFile } : {};
		const env = spec.env ?? {};
		const masked = (text: string) => text.split(dir).join("<dir>");
		try {
			const loaded =
				reader === "cli"
					? loadProjectConfig(cwd, root, options, env)
					: loadWithTransformer(cwd, root, options, env);
			const { testing, flameworkTest } = loaded.project;
			return {
				ok: {
					project: {
						...(testing !== undefined ? { testing } : {}),
						...(flameworkTest !== undefined ? { flameworkTest } : {}),
					},
					...(loaded.configPath !== undefined ? { configPath: masked(loaded.configPath) } : {}),
					env: loaded.env,
				},
			};
		} catch (error) {
			return { error: masked(error instanceof Error ? error.message : String(error)) };
		}
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

const config = (value: unknown) => ({ "flamework.config.json": JSON.stringify(value, undefined, "\t") });

/** Each case has to give the same outcome from both readers; `expected` pins what that is. */
const CASES: Array<[name: string, spec: Case, expected: "ok" | "error"]> = [
	// Valid files.
	[
		"every key of both sections, beside the compiler's own",
		{
			files: config({
				$schema: "./node_modules/@flamework-experimental/transformer/flamework.config.schema.json",
				transformer: { obfuscation: false },
				scopes: { active: ["testing"] },
				testing: {
					enabled: true,
					activeIn: ["testing"],
					inactiveIn: [],
					autoRun: false,
					timeout: 5,
					concurrency: 2,
					entry: "src/server/main",
				},
				flameworkTest: {
					failOnSkip: true,
					keepAwake: false,
					lockTimeout: 0,
					lockHold: 1,
					parallel: 2,
					showWindows: false,
					universeId: "1",
					placeId: "2",
					apiKey: "key",
					originalPlace: "original.rbxl",
				},
			}),
		},
		"ok",
	],
	["an empty object", { files: { "flamework.config.json": "{}" } }, "ok"],
	["no config file: the environment of the project directory", { files: { ".env": "A=1\n" } }, "ok"],
	[
		"found above the working directory, up to the root",
		{ files: { ...config({ flameworkTest: { placeId: "42" } }), ".env": "B=2\n" }, cwd: "src/server" },
		"ok",
	],
	[
		"not looked for above the root",
		{ files: config({ flameworkTest: { placeId: "42" } }), cwd: "pkg/src", root: "pkg" },
		"ok",
	],
	[
		"an explicit config path, with the environment next to it",
		{
			files: {
				"configs/test.json": JSON.stringify({ flameworkTest: { placeId: "${PLACE}" } }),
				"configs/.env": "PLACE=7\n",
				...config({ flameworkTest: { placeId: "never" } }),
			},
			configFile: "configs/test.json",
		},
		"ok",
	],
	["an explicit config path that does not exist", { files: config({}), configFile: "missing.json" }, "error"],

	// The environment.
	[
		"${NAME} from .env",
		{ files: { ...config({ flameworkTest: { apiKey: "${KEY}" } }), ".env": "KEY=from-dotenv\n" } },
		"ok",
	],
	[
		"${NAME} from .env.local, over .env",
		{
			files: {
				...config({ flameworkTest: { apiKey: "${KEY}", placeId: "${PLACE}" } }),
				".env": "KEY=from-dotenv\nPLACE=1\n",
				".env.local": "KEY=from-local\n",
			},
		},
		"ok",
	],
	[
		"${NAME} from the process environment, over both files",
		{
			files: {
				...config({ flameworkTest: { apiKey: "${KEY}" } }),
				".env": "KEY=from-dotenv\n",
				".env.local": "KEY=from-local\n",
			},
			env: { KEY: "from-process" },
		},
		"ok",
	],
	[
		"fallbacks, an empty fallback and $$",
		{
			files: config({
				flameworkTest: { apiKey: "${UNSET_KEY:-}", placeId: "${UNSET_PLACE:-12}", universeId: "$$${SET:-x}$$" },
			}),
			env: { SET: "3" },
		},
		"ok",
	],
	[
		"a .env with quotes, escapes, comments and export",
		{
			files: {
				...config({ flameworkTest: { apiKey: "${A}|${B}|${C}|${D}" } }),
				".env": '# comment\r\nexport A="x\\ty\\"z"\r\nB=\'single # kept\'\r\nC=plain # comment\r\nD="unclosed\r\n\r\nnot a line\r\n',
			},
		},
		"ok",
	],
	[
		"a variable that is not set, in flameworkTest",
		{ files: config({ flameworkTest: { apiKey: "${NOT_SET_ANYWHERE}" } }) },
		"error",
	],
	[
		"a variable that is not set, in a section the CLI does not read",
		{ files: config({ scopes: { active: "${FLAMEWORK_SCOPES}" } }) },
		"error",
	],
	[
		"strings converted to booleans, numbers and lists",
		{
			files: config({
				testing: { activeIn: "${SCOPES}", inactiveIn: "", autoRun: "${AUTO}", timeout: "2.5" },
				flameworkTest: {
					keepAwake: "1",
					failOnSkip: "${FAIL:-FALSE}",
					lockTimeout: " 90 ",
					lockHold: "${HOLD:-30}",
					parallel: "2",
					showWindows: "0",
				},
			}),
			env: { SCOPES: "a, b,,c", AUTO: "True" },
		},
		"ok",
	],

	// Comments and trailing commas, as tsconfig takes them.
	[
		"comments, trailing commas, CRLF and a tab in a string",
		{
			files: {
				"flamework.config.json":
					'{\r\n\t// a line comment\r\n\t"testing": { "activeIn": ["a", "b",], /* a block */ },\r\n\t/* a block\r\n\t   over lines */\r\n\t"flameworkTest": {\r\n\t\t"placeId": "a\tb // not a comment /* nor this */", // the place\r\n\t\t"parallel": 2,\r\n\t},\r\n}\r\n',
			},
		},
		"ok",
	],
	[
		"a byte order mark",
		{ files: { "flamework.config.json": '\uFEFF{ "flameworkTest": { "placeId": "1" } }' } },
		"ok",
	],
	[
		"a non-breaking space between tokens",
		{ files: { "flamework.config.json": '{\u00A0"flameworkTest": {\u00A0"placeId": "1" } }' } },
		"ok",
	],
	["an empty file", { files: { "flamework.config.json": "" } }, "ok"],
	["a file of comments", { files: { "flamework.config.json": "// nothing yet\n/* at all */\n" } }, "ok"],
	["a root that is a list", { files: { "flamework.config.json": "[]" } }, "error"],
	["a root that is null", { files: { "flamework.config.json": "null" } }, "error"],

	// Wrong types and values.
	["a boolean that does not convert", { files: config({ flameworkTest: { keepAwake: "yes" } }) }, "error"],
	["a number that does not convert", { files: config({ flameworkTest: { lockTimeout: "abc" } }) }, "error"],
	["an empty number", { files: config({ testing: { timeout: "${EMPTY:-}" } }) }, "error"],
	["below the minimum", { files: config({ flameworkTest: { lockHold: 0 } }) }, "error"],
	["below zero", { files: config({ flameworkTest: { lockTimeout: -1 } }) }, "error"],
	["not an integer", { files: config({ flameworkTest: { parallel: 1.5 } }) }, "error"],
	["not an integer, from a string", { files: config({ flameworkTest: { parallel: "1.5" } }) }, "error"],
	["not a finite number", { files: config({ flameworkTest: { lockTimeout: "Infinity" } }) }, "error"],
	["a number for a string", { files: config({ flameworkTest: { placeId: 5 } }) }, "error"],
	["a boolean for a string", { files: config({ flameworkTest: { universeId: true } }) }, "error"],
	["null for a string", { files: config({ flameworkTest: { apiKey: null } }) }, "error"],
	["a list for a number", { files: config({ flameworkTest: { lockHold: [1] } }) }, "error"],
	["a section that is a number", { files: config({ flameworkTest: 5 }) }, "error"],
	["a section that is null", { files: config({ flameworkTest: null }) }, "error"],
	["a section that is a list", { files: config({ flameworkTest: [] }) }, "error"],
	["a section that is a string", { files: config({ testing: "x" }) }, "error"],
	["a key flameworkTest does not have", { files: config({ flameworkTest: { lockHold: 0, zzz: 1 } }) }, "error"],
	["a key testing does not have", { files: config({ testing: { entry: 5, foo: 1 } }) }, "error"],
	["a key named like a method of every object", { files: config({ flameworkTest: { constructor: 1 } }) }, "error"],
	["testing.entry not a string", { files: config({ testing: { entry: ["a"] } }) }, "error"],
	["a scope that is not a string", { files: config({ testing: { activeIn: [1] } }) }, "error"],
	["testing.concurrency below one", { files: config({ testing: { concurrency: 0 } }) }, "error"],
	[
		"mistakes in both sections: the schema's order decides",
		{ files: config({ flameworkTest: { placeId: 5 }, testing: { entry: 5 } }) },
		"error",
	],
	[
		"two mistakes in one section: the schema's order decides",
		{ files: config({ flameworkTest: { parallel: 1.5, lockHold: 0 } }) },
		"error",
	],
	[
		"a string that does not convert comes before a key that is not there",
		{ files: config({ flameworkTest: { zzz: 1, lockHold: "x" } }) },
		"error",
	],

	// The settings of before 2.0.0-beta.0.
	[
		"the CLI's keys in testing, and a cloud section",
		{
			files: config({
				testing: { entry: "src/server/main", failOnSkip: true, showWindows: true },
				cloud: { testingUniverseId: "1", testingPlaceId: "2", apiKey: "${NOT_SET}", originalPlace: "o.rbxl" },
			}),
		},
		"error",
	],
	["a cloud section that is null", { files: config({ cloud: null }) }, "error"],
	["an empty cloud section", { files: config({ cloud: {} }) }, "error"],
	[
		"every old key of testing",
		{
			files: config({
				testing: { failOnSkip: 1, keepAwake: 1, lockTimeout: 1, lockHold: 1, parallel: 1, showWindows: 1 },
			}),
		},
		"error",
	],
];

describe("the CLI's config reader gives what the transformer's loader gives", () => {
	test.each(CASES)("%s", (_name, spec, expected) => {
		const cli = run("cli", spec);
		const transformer = run("transformer", spec);
		expect(Object.keys(transformer)).toEqual([expected]);
		expect(cli).toEqual(transformer);
	});
});

describe("files that do not parse", () => {
	// Both refuse them with `Failed to parse <path>: `; the reason after it is each parser's own
	// (TypeScript's diagnostic, or the JSON parser's), so only the start is compared.
	test.each([
		["a missing value", '{ "flameworkTest": { "placeId": } }'],
		["a missing comma", '{ "flameworkTest": {} "testing": {} }'],
		["a comma with nothing before it", '{ "flameworkTest": {,} }'],
		["two commas", '{ "flameworkTest": { "placeId": "1",, } }'],
		["single quotes", "{ 'flameworkTest': {} }"],
		["a key without quotes", "{ flameworkTest: {} }"],
		["text after the object", '{ "flameworkTest": {} } x'],
		["a string over two lines", '{ "flameworkTest": { "placeId": "1\n2" } }'],
		["an unclosed comment", '{ "flameworkTest": {} } /* never closed'],
		["an unclosed object", '{ "flameworkTest": {}'],
	])("%s", (_name, text) => {
		const spec = { files: { "flamework.config.json": text } };
		const cli = run("cli", spec);
		const transformer = run("transformer", spec);
		const prefix = `Failed to parse ${join("<dir>", "flamework.config.json")}: `;
		expect("error" in transformer && transformer.error.startsWith(prefix)).toBe(true);
		expect("error" in cli && cli.error.startsWith(prefix)).toBe(true);
	});
});

describe("the schema of the sections the CLI reads", () => {
	// The CLI checks `testing` and `flameworkTest` against its own copy of their schema: the same
	// keys in the same order (which decides which of two mistakes is reported), types, minimums and
	// item types as the transformer's flamework.config.schema.json, which refuses any other key.
	test("is the transformer's", () => {
		type Node = {
			type: string;
			minimum?: number;
			items?: Node;
			properties?: Record<string, Node>;
			additionalProperties?: boolean;
		};
		// A keyword this comparison does not look at fails it, instead of passing unchecked.
		const known = ["type", "minimum", "items", "properties", "additionalProperties", "default", "description"];
		const shape = (node: Node): unknown => {
			expect(Object.keys(node).filter((key) => !known.includes(key))).toEqual([]);
			return {
				type: node.type,
				...(node.minimum !== undefined ? { minimum: node.minimum } : {}),
				...(node.items !== undefined ? { items: shape(node.items) } : {}),
				...(node.properties !== undefined
					? {
							additionalProperties: false,
							properties: Object.fromEntries(
								Object.entries(node.properties).map(([key, value]) => [key, shape(value)]),
							),
						}
					: {}),
			};
		};
		const schema = JSON.parse(
			readFileSync(require.resolve("@flamework-experimental/transformer/flamework.config.schema.json"), "utf8"),
		) as { properties: Record<string, Node> };
		const theirs = Object.fromEntries(
			Object.entries(schema.properties)
				.filter(([key]) => key in SECTION_SCHEMAS)
				.map(([key, node]) => [
					key,
					{ ...(shape(node) as object), additionalProperties: node.additionalProperties },
				]),
		);
		const ours = Object.fromEntries(
			Object.entries(SECTION_SCHEMAS).map(([key, node]) => [key, shape(node as Node)]),
		);
		expect(JSON.stringify(ours)).toBe(JSON.stringify(theirs));
	});
});

describe("parseJsonc", () => {
	test("leaves strings alone and drops only trailing commas", () => {
		expect(parseJsonc('{ "a": "// x /* y */ ,}", "b": [1, 2,], "c": {"d": "\\"",}, }')).toEqual({
			a: "// x /* y */ ,}",
			b: [1, 2],
			c: { d: '"' },
		});
	});
});
