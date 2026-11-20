# Flamework

Flamework is an extensible framework for roblox-ts. It is built around modules that are portable,
isolated and easy to test.

## Documentation

Start with **[docs/](docs/README.md)**. It holds a twelve-part guide, which starts from a working
entry point and builds up to plugins, project layout, scopes and testing. It also holds reference
material:

| | |
|---|---|
| [Guide](docs/README.md#guide) | Getting started, modules, providers, lifecycle events, components, networking, macros, plugins, project structure, migrating from v1, scopes, testing in the place. |
| [Internals](docs/reference/internals.md) | What the transformer does to your code and what the runtime does with the result. |
| [Transformer plugins](docs/reference/transformer-plugins.md) | Adding macro types of your own. |

The guide also ships inside the core package, for the version you installed:
`node_modules/@flamework-experimental/core/docs/README.md` is its index, and the pages are in
`node_modules/@flamework-experimental/core/docs/guide/`. The instructions for a coding assistant
([`docs/ai`](docs/ai/flamework.md)) are a Claude Code plugin, `flamework`, made of skills, with
this repository as its marketplace, `flamework-experimental`, and a tag per release
(`claude-plugin-v<version>`). Core ships them too, for the same version, for other assistants. See
[For a coding assistant](docs/README.md#for-a-coding-assistant) for both.

The Flamework website documents v1, most of which no longer applies:

https://flamework.fireboltofdeath.dev/docs/introduction

## Development

This repository is a [Bun](https://bun.sh) workspace. It also needs
[Lune](https://lune-org.github.io/docs) on `PATH` to run the runtime specs.

```sh
bun install
bun run build          # builds every package in dependency order
bun run test           # build + transformer tests + runtime specs
bun run lint
bun run test:place     # the in-place suite in Roblox Studio (tests/place); needs Studio, Rojo and Lune
```

### Packages

| Package | Description |
|---|---|
| `packages/core` | Modules, dependency injection, plugins and lifecycle events |
| `packages/components` | CollectionService components, built on the core plugin system |
| `packages/networking` | Remote events and functions |
| `packages/testing` | Tests that run inside a place: sections, cleanup, a bindable and a remote that run them, and a cloud entry point. Also `flamework-test` (`cli/`), the CLI that runs them in Roblox Studio on this machine or through Open Cloud |
| `packages/transformer` | The roblox-ts transformer |
| `packages/transformer-plugin` | Public API for writing transformer plugins |
| `packages/specs` | Runtime specs, built by `rbxtsc` and run under Lune |

<!-- repository only: scripts/copy-readme.mjs leaves this block out of the packages' READMEs -->

### Claude Code plugin

[`claude-plugin/`](claude-plugin) is the `flamework` Claude Code plugin, and
[`.claude-plugin/marketplace.json`](.claude-plugin/marketplace.json) makes this repository its
marketplace, `flamework-experimental`. The plugin is generated from the docs by
`bun run build:claude-plugin` (`scripts/build-claude-plugin.mjs`): a skill per `docs/ai` file, and
the guide, `docs/README.md` and `docs/stability.md` under `claude-plugin/docs`. Never edit it by
hand: change the docs and run the script, and commit what it writes, since the marketplace serves
the folder from git. `bun run test:packaging` fails while it differs from what the script would
write (`node scripts/build-claude-plugin.mjs --check`).

<!-- end repository only -->

### Tests

`bun run test` runs two suites:

- **Transformer tests** (`bun run test:unit`) build a fixture project with the real `rbxtsc` and
  check the Luau it emits: guard generation, identifiers, nested macros and the plugin system.
- **Runtime specs** (`bun run test:runtime`) run the built `@flamework-experimental/core`,
  `components` and `networking` packages under Lune. The harness in [`tests/runtime`](tests/runtime)
  models roblox-ts's `TS.import` tree over the filesystem. It also stubs the parts of the Roblox API
  that Flamework uses: Instances, attributes, CollectionService, RemoteEvents, Players, signals,
  `task`, `Enum`, and a `Heartbeat` pump so that `Promise.delay` runs (and with it, request
  timeouts). The specs cover dependency injection, modules, hooks and the per-frame lifecycle
  events; component construction, dependencies and streaming; and both halves of networking:
  events, functions, middleware and the generated guards.

  The specs run twice, once as `Server` and once as `Client`, because some code paths depend on the
  realm: `@Provider`'s metadata, component streaming, and the client and server halves of
  networking. Running a realm-specific spec from both sides proves that the two sides agree. For
  example, from the server a function receives on `$name` and sends on `@name`, and from the client
  it does the reverse, so the two runs pin down the wire format from both ends.

<!-- repository only: scripts/copy-readme.mjs leaves this block out of the packages' READMEs -->

Specs live in [`packages/specs`](packages/specs). `rbxtsc` builds them like any other project that
uses Flamework, so they test the transformer and the runtime together. The width checks
(`serialization.checks`) are compiled in, so `packages/specs/variants` builds their codecs once more
per configuration, and the width-check specs run each build in both realms. Build the specs with
`bun run build` (at the root, or in `packages/specs`), which runs `variants/build.mjs` after
`rbxtsc`: a bare `rbxtsc` or `bun run watch` leaves the variants' builds missing or stale.

`bun run test` also runs the packaging checks (`bun run test:packaging`) and the `flamework-test`
CLI's tests, and runs the runtime specs a second time with networking serialization off: it builds
the specs with `FLAMEWORK_SPECS_SERIALIZATION=false`, runs them, and builds them back with it on.

<!-- end repository only -->

A third suite runs against the real engine, and `bun run test` leaves it out. It lives in the
[test place](tests/place/README.md), a small game linked to the packages' builds.
`bun run test:place` runs its `@flamework-experimental/testing` sections in Roblox Studio, on both
realms, under four Rojo projects (see [Testing in Roblox Studio](docs/testing/studio.md)).
