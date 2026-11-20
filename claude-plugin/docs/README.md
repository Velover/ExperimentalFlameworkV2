# Flamework documentation

Flamework is a framework for roblox-ts built around **modules**. A module is a dependency-injection
container that you create and start yourself; starting it is called *igniting* it. Everything else
is a plugin or a package built on top of modules: lifecycle events, components and networking.

> These docs cover **v2**, which is in beta: its packages are published as `2.0.0-beta`
> prereleases. From 2.0.0-beta.0 on, the API changes only for a strong reason, with an upgrade
> note; [Stability](stability.md) says what is frozen and what is not. The
> [Flamework website](https://flamework.fireboltofdeath.dev/docs/introduction) documents v1, and
> most of it no longer applies. See [migrating from v1](guide/10-migrating-from-v1.md).

## Guide

Read the pages in order the first time. Most pages have a **Caveats** section for their topic, near
the end.

| | Page | Covers |
|---|---|---|
| 1 | [Getting started](guide/01-getting-started.md) | Install, `tsconfig`, Rojo, your first working module on both realms. |
| 2 | [Modules](guide/02-modules.md) | What a module is, igniting and extinguishing it, `Dependency<T>()`, importing one module into another. |
| 3 | [Providers](guide/03-providers.md) | `@Provider`, automatic registration, dependency injection, `@Injectable`. |
| 4 | [Lifecycle events](guide/04-lifecycle-events.md) | `OnStart`, `OnTick` and the other events, and listeners you attach by hand. |
| 5 | [Components](guide/05-components.md) | Classes attached to instances: attributes, guards, streaming, dependencies. |
| 6 | [Networking](guide/06-networking.md) | Events, functions, namespaces, unreliable channels, middleware, and serialization: payloads packed into buffers by generated code (for every member, or per member with `Serialized` and `Raw`), byte widths, implicit widths and their checks, size on the wire. |
| 7 | [Macros](guide/07-macros.md) | What the transformer fills in (ids, guards, paths with `requireModules`, serializers with `Flamework.createSerializer`), and writing macros of your own. |
| 8 | [Plugins](guide/08-plugins.md) | Extending Flamework itself with hooks and interfaces. |
| 9 | [Project structure](guide/09-project-structure.md) | Folder layout, one module or several, `flamework.config.json` and its sections (`transformer`, `serialization`, `core`, `networking`, `components`, `scopes`, `testing`, `cloud`), obfuscation, values from `.env`, watching, what to commit, testing with a fresh module and fakes, Studio plugins and models. |
| 10 | [Migrating from v1](guide/10-migrating-from-v1.md) | What changed, and what to do about it. |
| 11 | [Scopes](guide/11-scopes.md) | Build scopes from `.env`: test scenarios, debug tools and stand-ins that exist only in the builds that ask for them. |
| 12 | [Testing in the place](guide/12-testing.md) | Sections of tests that run inside a real place through a bindable, a remote or a cloud task, with cleanup that always runs. |

## For a coding assistant

[`ai/`](https://github.com/Velover/ExperimentalFlameworkV2/blob/HEAD/docs/ai/flamework.md) holds instructions for a coding assistant such as Claude Code.
`flamework.md` is the rules every project follows. Before the assistant works on providers,
components, networking, tests or a plugin, it sends it to the file for that area (`providers.md`,
`components.md`, `networking.md`, `testing.md`, `plugins.md`).

**In Claude Code** they are the `flamework` plugin: one skill per file (`flamework:flamework`,
`flamework:providers`, `flamework:components`, `flamework:networking`, `flamework:testing`,
`flamework:plugins`), with this guide inside. This repository is its marketplace,
`flamework-experimental`, and from 2.0.0-beta.1 on each release has a tag,
`claude-plugin-v<version>`, that pins the plugin to that release. A project registers both in its
committed `.claude/settings.json`, with `<version>` the version of its `@flamework-experimental`
packages:

```json
{
	"extraKnownMarketplaces": {
		"flamework-experimental": {
			"source": {
				"source": "github",
				"repo": "Velover/ExperimentalFlameworkV2",
				"ref": "claude-plugin-v<version>"
			}
		}
	},
	"enabledPlugins": { "flamework@flamework-experimental": true }
}
```

The settings take effect once the folder is trusted, and do not install the plugin: each person runs
once, in the project,

```
claude plugin install flamework@flamework-experimental --scope project
```

or `/plugin install flamework@flamework-experimental` in a session. After upgrading Flamework,
change the `ref` to the new release's tag, then run
`claude plugin update flamework@flamework-experimental --scope project`: moving the `ref` does not
update an installed copy by itself. The Flamework templates come set up this way.

**Another assistant,** or Claude Code without the plugin, reads the files that ship in core next to
this guide, which match the version the project installed. A `CLAUDE.md` loads the rules with one
line:

```
@node_modules/@flamework-experimental/core/docs/ai/flamework.md
```

## Reference

- [Stability](stability.md) -- what 2.x keeps from one release to the next: exported names, config
  keys, the CLI, package ids, emitted code and stored serializer layouts; and what is internal.
- [Internals](https://github.com/Velover/ExperimentalFlameworkV2/blob/HEAD/docs/reference/internals.md) -- what the transformer does to your code, and what the
  runtime does with the result. Read this to change Flamework, or to debug something that only fails
  at runtime.
- [Transformer plugins](https://github.com/Velover/ExperimentalFlameworkV2/blob/HEAD/docs/reference/transformer-plugins.md) -- adding macro types of your own.
- [Future considerations](https://github.com/Velover/ExperimentalFlameworkV2/blob/HEAD/docs/future-considerations.md) -- possible future directions, and the known
  limits that were left alone. It covers the estimated cost of each feature, why Immediate signal
  behaviour stays supported, and simpler rules for rare features.

## Testing

- [Testing in Roblox Studio](https://github.com/Velover/ExperimentalFlameworkV2/blob/HEAD/docs/testing/studio.md) -- the battletest, which runs a real place on the
  packages. It covers setup, the automated matrix, the manual scenarios, and what the first run
  found.
- [Running the tests](https://github.com/Velover/ExperimentalFlameworkV2/blob/HEAD/docs/testing/place.md) -- `flamework-test`, run from a terminal. It opens the build
  in Roblox Studio and runs it on both realms, or publishes it and runs it in a real server through
  Open Cloud.
- [The test place](https://github.com/Velover/ExperimentalFlameworkV2/blob/HEAD/tests/place/README.md) -- the place that this repository's in-place suite runs
  in. It is linked to the packages' own builds. `bun run test:place` builds the packages and runs the
  suite in Studio under four Rojo projects (default, immediate, deferred, streaming).

## I just want to…

| | |
|---|---|
| …get a provider (a v1 service) running | [Getting started](guide/01-getting-started.md), then [Providers](guide/03-providers.md) |
| …run code every frame | [Lifecycle events](guide/04-lifecycle-events.md) |
| …attach a class to an Instance | [Components](guide/05-components.md) |
| …send something to the server | [Networking](guide/06-networking.md) |
| …understand why an argument is `nil` | [Macros › when a macro does not fire](guide/07-macros.md#when-a-macro-does-not-fire) |
| …know what an error means | the **Caveats** section of the guide page for that topic lists them (pages 1–9 and 11 have one) |
| …give Claude Code the rules for my version | [For a coding assistant](#for-a-coding-assistant) |
