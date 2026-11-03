// The transformer ships no declaration files on purpose: a game's tsconfig lists the scope in its
// typeRoots, and TypeScript would pull a declared transformer, `typescript` types and all, into
// every place's program. The CLI reads the config file with its own reader (src/projectConfig.ts);
// only projectConfig.test.ts loads the transformer's, a devDependency, to compare the two.
declare module "@flamework-experimental/transformer/out/util/projectConfig.js" {
	export interface LoadedProjectConfig {
		project: Record<string, unknown>;
		configPath?: string;
		env: Record<string, string | undefined>;
	}

	/**
	 * Finds flamework.config.json from `projectDirectory` up to `rootDirectory`, substitutes its
	 * `${NAME}` references from `.env`, `.env.local` and `processEnv`, validates it (refusing the
	 * CLI's settings where they were before 2.0.0-beta.0), and returns it.
	 */
	export function loadProjectConfig(
		projectDirectory: string,
		rootDirectory: string,
		inlineConfig: { configFile?: string },
		processEnv?: Record<string, string | undefined>,
	): LoadedProjectConfig;
}
