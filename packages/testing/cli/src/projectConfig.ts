// flamework.config.json as flamework-test reads it, without TypeScript or the transformer, so that a
// project built by another Flamework compiler needs neither: found, parsed, substituted from the
// environment and refused for old keys exactly as the transformer reads it (its
// `util/projectConfig.ts` and `util/env.ts`, which this follows line for line). Only the sections
// the CLI reads, `flameworkTest` and `testing`, are converted and checked against their schema; the
// rest of the file is the compiler's to check when it builds. cli/tests/projectConfig.test.ts runs
// this reader and the transformer's on the same files and compares what they give and refuse.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

/** The file every Flamework package reads its options from. */
export const PROJECT_CONFIG_NAME = "flamework.config.json";

/** The files read next to `flamework.config.json`, in order; a later file overrides an earlier one. */
export const ENV_FILES = [".env", ".env.local"] as const;

export type Env = Record<string, string | undefined>;

/** A config file that cannot be found, parsed or used, with the message the transformer gives for it. */
export class ProjectConfigError extends Error {}

/** The `flameworkTest` section: the CLI's own settings (see the transformer's schema for each). */
export interface FlameworkTestConfig {
	failOnSkip?: boolean;
	keepAwake?: boolean;
	lockTimeout?: number;
	lockHold?: number;
	parallel?: number;
	showWindows?: boolean;
	universeId?: string;
	placeId?: string;
	apiKey?: string;
	originalPlace?: string;
}

/** The `testing` section: the place's own, compiled in; the CLI reads `entry`. */
export interface TestingConfig {
	enabled?: boolean;
	activeIn?: string[];
	inactiveIn?: string[];
	autoRun?: boolean;
	timeout?: number;
	concurrency?: number;
	entry?: string;
}

/** The sections of the file the CLI reads, converted and checked. */
export interface ProjectConfig {
	testing?: TestingConfig;
	flameworkTest?: FlameworkTestConfig;
}

export interface LoadedProjectConfig {
	/** The `testing` and `flameworkTest` sections, each when the file has it; empty when there is no file. */
	project: ProjectConfig;

	/** Where the file is, if one was found. */
	configPath?: string;

	/**
	 * `.env` and `.env.local` next to the file (or in the project directory when there is no file),
	 * with the process environment on top: what the file was substituted from.
	 */
	env: Record<string, string>;
}

interface SchemaNode {
	type: "object" | "array" | "string" | "number" | "integer" | "boolean";
	minimum?: number;
	items?: SchemaNode;
	/** An object's keys, in the schema's order; any other key is refused. */
	properties?: Record<string, SchemaNode>;
}

const BOOLEAN: SchemaNode = { type: "boolean" };
const STRING: SchemaNode = { type: "string" };
const STRINGS: SchemaNode = { type: "array", items: STRING };

/**
 * The schema of the sections the CLI reads, as in the transformer's `flamework.config.schema.json`,
 * in its order (which decides which of two mistakes is reported). A test compares the two.
 */
export const SECTION_SCHEMAS: Readonly<Record<keyof ProjectConfig, SchemaNode>> = {
	testing: {
		type: "object",
		properties: {
			enabled: BOOLEAN,
			activeIn: STRINGS,
			inactiveIn: STRINGS,
			autoRun: BOOLEAN,
			timeout: { type: "number", minimum: 0 },
			concurrency: { type: "integer", minimum: 1 },
			entry: STRING,
		},
	},
	flameworkTest: {
		type: "object",
		properties: {
			failOnSkip: BOOLEAN,
			keepAwake: BOOLEAN,
			lockTimeout: { type: "number", minimum: 0 },
			lockHold: { type: "number", minimum: 1 },
			parallel: { type: "integer", minimum: 1 },
			showWindows: BOOLEAN,
			universeId: STRING,
			placeId: STRING,
			apiKey: STRING,
			originalPlace: STRING,
		},
	},
};

/** The keys of `testing` that `flamework-test` alone read before 2.0.0-beta.0, now in `flameworkTest` under the same names. */
const MOVED_TESTING_KEYS = ["failOnSkip", "keepAwake", "lockTimeout", "lockHold", "parallel", "showWindows"];

/** The keys of the top-level `cloud` section before 2.0.0-beta.0, and their names in `flameworkTest`. */
const MOVED_CLOUD_KEYS: Readonly<Record<string, string>> = {
	testingUniverseId: "universeId",
	testingPlaceId: "placeId",
	apiKey: "apiKey",
	originalPlace: "originalPlace",
};

/**
 * Where each `flamework-test` setting a config file still keeps in its old place now goes, one line
 * each; empty when there is none.
 */
export function describeMovedKeys(config: unknown): string[] {
	if (config === null || typeof config !== "object" || Array.isArray(config)) return [];
	const { testing, cloud } = config as Record<string, unknown>;
	const lines = new Array<string>();
	if (testing !== null && typeof testing === "object" && !Array.isArray(testing)) {
		for (const key of MOVED_TESTING_KEYS) {
			if (key in testing) lines.push(`move 'testing.${key}' to 'flameworkTest.${key}'`);
		}
	}
	if (cloud !== undefined) {
		const keys = cloud !== null && typeof cloud === "object" && !Array.isArray(cloud) ? Object.keys(cloud) : [];
		for (const key of keys) {
			const moved = MOVED_CLOUD_KEYS[key];
			if (moved !== undefined) lines.push(`move 'cloud.${key}' to 'flameworkTest.${moved}'`);
		}
		lines.push(`remove 'cloud': its keys are in 'flameworkTest' now`);
	}
	return lines;
}

/**
 * Locates `flamework.config.json`: `explicitPath` (relative to `projectDirectory`) when given, which
 * must exist; else the first found from `projectDirectory` up to and including `rootDirectory`.
 */
export function findProjectConfig(
	projectDirectory: string,
	rootDirectory: string,
	explicitPath?: string,
): string | undefined {
	if (explicitPath !== undefined) {
		const resolved = resolve(projectDirectory, explicitPath);
		if (!existsSync(resolved)) {
			throw new ProjectConfigError(
				`The Flamework config file '${explicitPath}' does not exist (looked at '${resolved}').`,
			);
		}
		return resolved;
	}

	const root = resolve(rootDirectory);
	let current = resolve(projectDirectory);
	for (;;) {
		const candidate = join(current, PROJECT_CONFIG_NAME);
		if (existsSync(candidate)) return candidate;
		if (relative(current, root) === "") return;
		const parent = dirname(current);
		if (parent === current) return;
		current = parent;
	}
}

/**
 * Parses a dotenv file: one `KEY=value` per line, an optional `export ` prefix, `#` comments and
 * blank lines. A value in double quotes honours `\n`, `\t`, `\r`, `\\` and `\"`; one in single
 * quotes is taken as written; an unquoted value is trimmed and ends at a ` #` comment.
 */
export function parseEnvFile(text: string): Record<string, string> {
	const result: Record<string, string> = {};
	for (const rawLine of text.split(/\r?\n/)) {
		const line = rawLine.trim();
		if (line === "" || line.startsWith("#")) continue;
		const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
		if (!match) continue;
		result[match[1]!] = parseEnvValue(match[2]!);
	}
	return result;
}

function parseEnvValue(rest: string): string {
	const quote = rest[0];
	if (quote === '"' || quote === "'") {
		let value = "";
		for (let i = 1; i < rest.length; i++) {
			const char = rest[i]!;
			if (char === quote) return value;
			if (quote === '"' && char === "\\" && i + 1 < rest.length) {
				const next = rest[++i]!;
				value += next === "n" ? "\n" : next === "t" ? "\t" : next === "r" ? "\r" : next;
				continue;
			}
			value += char;
		}
		// No closing quote: the rest of the line is the value, quote included, as dotenv does.
		return rest;
	}

	const comment = rest.search(/\s#/);
	return (comment === -1 ? rest : rest.slice(0, comment)).trim();
}

/** `.env`, then `.env.local` on top, both from `directory`, with the process environment on top of both. */
export function loadEnv(directory: string, processEnv: Env = process.env): Record<string, string> {
	const env: Record<string, string> = {};
	for (const file of ENV_FILES) {
		const envPath = join(directory, file);
		if (existsSync(envPath)) Object.assign(env, parseEnvFile(readFileSync(envPath, "utf8")));
	}
	for (const [key, value] of Object.entries(processEnv)) {
		if (value !== undefined) env[key] = value;
	}
	return env;
}

const PLACEHOLDER = /\$\$|\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}/g;

/**
 * Replaces `${NAME}` and `${NAME:-fallback}` in every string of a parsed config with the variable's
 * value, and `$$` with a literal dollar; keys are left alone. A variable that is not set and has no
 * fallback raises, naming the variable and where it was used.
 */
export function substituteEnv(value: unknown, env: Env, describe: (pointer: string) => string): unknown {
	const visit = (current: unknown, pointer: string): unknown => {
		if (typeof current === "string") {
			return current.replace(PLACEHOLDER, (match, name?: string, fallback?: string) => {
				if (match === "$$") return "$";
				const found = env[name!];
				if (found !== undefined) return found;
				if (fallback !== undefined) return fallback;
				throw new ProjectConfigError(
					`${describe(pointer)} uses $${name}, which is not set in the environment, .env or .env.local ` +
						`and has no fallback. Set it, or write $\{${name}:-value} to give it one.`,
				);
			});
		}
		if (Array.isArray(current)) return current.map((item, index) => visit(item, `${pointer}/${index}`));
		if (current !== null && typeof current === "object") {
			const result: Record<string, unknown> = {};
			for (const [key, item] of Object.entries(current)) result[key] = visit(item, `${pointer}/${key}`);
			return result;
		}
		return current;
	};
	return visit(value, "");
}

/**
 * Converts strings sitting where the schema expects a boolean, a number or a list of strings, since a
 * value from the environment is always a string. Booleans accept `true`/`false`/`1`/`0`,
 * case-insensitively; a list splits on commas, trims and drops empty entries. A string that does not
 * parse raises.
 */
function coerceBySchema(
	value: unknown,
	node: SchemaNode | undefined,
	pointer: string,
	where: (pointer: string) => string,
): unknown {
	if (node === undefined) return value;
	if (typeof value === "string") return coerceString(value, node, () => where(pointer));
	if (Array.isArray(value)) {
		return value.map((item, index) => coerceBySchema(item, node.items, `${pointer}/${index}`, where));
	}
	if (value !== null && typeof value === "object" && node.properties) {
		const result: Record<string, unknown> = {};
		for (const [key, item] of Object.entries(value)) {
			const property = Object.hasOwn(node.properties, key) ? node.properties[key] : undefined;
			result[key] = coerceBySchema(item, property, `${pointer}/${key}`, where);
		}
		return result;
	}
	return value;
}

function coerceString(value: string, node: SchemaNode, where: () => string): unknown {
	switch (node.type) {
		case "boolean": {
			const lowered = value.trim().toLowerCase();
			if (lowered === "true" || lowered === "1") return true;
			if (lowered === "false" || lowered === "0") return false;
			throw new ProjectConfigError(`${where()} is "${value}", which is not a boolean (true, false, 1 or 0).`);
		}
		case "number":
		case "integer": {
			const parsed = Number(value.trim());
			if (value.trim() === "" || Number.isNaN(parsed)) {
				throw new ProjectConfigError(`${where()} is "${value}", which is not a number.`);
			}
			return parsed;
		}
		case "array":
			if (node.items?.type !== "string") return value;
			return value
				.split(",")
				.map((entry) => entry.trim())
				.filter((entry) => entry !== "");
		default:
			return value;
	}
}

function hasType(value: unknown, type: SchemaNode["type"]): boolean {
	switch (type) {
		case "object":
			return value !== null && typeof value === "object" && !Array.isArray(value);
		case "array":
			return Array.isArray(value);
		case "number":
			return typeof value === "number" && Number.isFinite(value);
		case "integer":
			return typeof value === "number" && Number.isInteger(value);
		default:
			return typeof value === type;
	}
}

/**
 * The first mistake in `value` against `node`, worded and ordered as the transformer's schema
 * validator (Ajv, stopping at the first error) words them: the type, then for an object a key it does
 * not have (in the value's order), then each key in the schema's order.
 */
function firstSchemaError(value: unknown, node: SchemaNode, pointer: string): string | undefined {
	const at = pointer === "" ? "/" : pointer;
	if (!hasType(value, node.type)) return `${at} must be ${node.type}`;
	if (node.minimum !== undefined && (value as number) < node.minimum) return `${at} must be >= ${node.minimum}`;
	if (node.items !== undefined) {
		const items = value as unknown[];
		for (let index = 0; index < items.length; index++) {
			const error = firstSchemaError(items[index], node.items, `${pointer}/${index}`);
			if (error !== undefined) return error;
		}
	}
	if (node.properties !== undefined) {
		const object = value as Record<string, unknown>;
		for (const key of Object.keys(object)) {
			if (!Object.hasOwn(node.properties, key)) return `${at} must NOT have additional properties '${key}'`;
		}
		for (const [key, property] of Object.entries(node.properties)) {
			if (object[key] === undefined) continue;
			const error = firstSchemaError(object[key], property, `${pointer}/${key}`);
			if (error !== undefined) return error;
		}
	}
}

/**
 * Parses JSON with comments and trailing commas, accepting what TypeScript's tsconfig parser accepts
 * of them: `//` and `/* *\/` comments, a comma before a closing brace or bracket that follows a
 * value, a byte order mark, a tab inside a string, and an empty file (an empty object). The root
 * has to be an object, with TypeScript's own message otherwise. JavaScript-only forms TypeScript
 * also takes (`\x41` or `\'` escapes, other unknown escapes, hex or leading-dot numbers) are
 * refused as not parsing.
 */
export function parseJsonc(text: string): Record<string, unknown> {
	let json = "";
	// Where in `json` a comma waits that a closing brace or bracket would make a trailing one.
	let pendingComma = -1;
	let last = "";
	let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;

	while (i < text.length) {
		const char = text[i]!;
		const next = text[i + 1];
		if (char === '"') {
			const start = i++;
			while (i < text.length && text[i] !== '"' && text[i] !== "\n") i += text[i] === "\\" ? 2 : 1;
			i++;
			json += text
				.slice(start, i)
				.replace(
					/[\u0000-\u0009\u000b\u000c\u000e-\u001f]/g,
					(c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`,
				);
			pendingComma = -1;
			last = '"';
		} else if (char === "/" && next === "/") {
			const end = text.indexOf("\n", i);
			i = end === -1 ? text.length : end;
		} else if (char === "/" && next === "*") {
			const end = text.indexOf("*/", i + 2);
			if (end === -1) throw new SyntaxError("'*/' expected.");
			json += " ";
			i = end + 2;
		} else if (/\s/.test(char)) {
			// JSON.parse takes only these four; TypeScript also skips a non-breaking space and the like.
			json += char === " " || char === "\t" || char === "\n" || char === "\r" ? char : " ";
			i++;
		} else {
			if ((char === "}" || char === "]") && pendingComma !== -1) {
				json = json.slice(0, pendingComma) + " " + json.slice(pendingComma + 1);
			}
			pendingComma = char === "," && last !== "{" && last !== "[" && last !== "," ? json.length : -1;
			json += char;
			last = char;
			i++;
		}
	}

	if (json.trim() === "") return {};
	let parsed: unknown;
	try {
		parsed = JSON.parse(json);
	} catch (error) {
		// Bun's parser starts every message with this; the file's name says it already.
		throw new SyntaxError(
			String(error instanceof Error ? error.message : error).replace(/^JSON Parse error: /, ""),
		);
	}
	if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
		throw new SyntaxError("The root value of a 'tsconfig.json' file must be an object.");
	}
	return parsed as Record<string, unknown>;
}

/**
 * Reads a `flamework.config.json`: parses it, refuses the CLI's settings where they were before
 * 2.0.0-beta.0, substitutes `${NAME}` references in every string from `env`, and converts and
 * checks the sections the CLI reads.
 */
export function readProjectConfig(configPath: string, env: Env = loadEnv(dirname(configPath))): ProjectConfig {
	let parsed: Record<string, unknown>;
	try {
		parsed = parseJsonc(readFileSync(configPath, "utf8"));
	} catch (error) {
		throw new ProjectConfigError(
			`Failed to parse ${configPath}: ${error instanceof Error ? error.message : String(error)}`,
		);
	}

	// Before the environment, so that an old key's own reference to a variable is not what fails.
	const moved = describeMovedKeys(parsed);
	if (moved.length > 0) {
		throw new ProjectConfigError(
			`Invalid ${configPath}: flamework-test's settings have a section of their own, "flameworkTest":\n  ${moved.join("\n  ")}`,
		);
	}

	const describe = (pointer: string) => `${configPath}: '${pointer === "" ? "/" : pointer}'`;
	const substituted = substituteEnv(parsed, env, describe) as Record<string, unknown>;

	// Converted in the file's order, as the transformer converts the whole file.
	const project: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(substituted)) {
		if (!Object.hasOwn(SECTION_SCHEMAS, key) || value === undefined) continue;
		project[key] = coerceBySchema(value, SECTION_SCHEMAS[key as keyof ProjectConfig], `/${key}`, describe);
	}

	// Checked in the schema's order, as the transformer's validator checks them.
	for (const [key, node] of Object.entries(SECTION_SCHEMAS)) {
		if (project[key] === undefined) continue;
		const error = firstSchemaError(project[key], node, `/${key}`);
		if (error !== undefined) throw new ProjectConfigError(`Invalid ${configPath}:\n  ${error}`);
	}

	return project as ProjectConfig;
}

/**
 * Finds the project's config file (`options.configFile`, relative to `projectDirectory`, or the
 * nearest from `projectDirectory` up to `rootDirectory`), loads the environment next to it, and reads
 * it. No file gives an empty project, not an error.
 */
export function loadProjectConfig(
	projectDirectory: string,
	rootDirectory: string,
	options: { configFile?: string } = {},
	processEnv?: Env,
): LoadedProjectConfig {
	const configPath = findProjectConfig(projectDirectory, rootDirectory, options.configFile);
	const env = loadEnv(configPath !== undefined ? dirname(configPath) : projectDirectory, processEnv);
	if (configPath === undefined) return { project: {}, env };
	return { project: readProjectConfig(configPath, env), configPath, env };
}
