# Changelog

Notable changes to the `@flamework-experimental` packages. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## 2026-11-03: every package 2.0.0-beta.1

Every package is 2.0.0-beta.1, the unchanged ones included, so a project keeps one version of
each. Only `testing` changed: its `flamework-test` CLI needs neither the transformer nor
TypeScript. The sibling peer ranges ask for `^2.0.0-beta.1`, so a package left at 2.0.0-beta.0
beside the others warns at install, as the transformer's version check would refuse it at build.
Nothing that [Stability](docs/stability.md) covers changed: no layout, id or runtime name.

### Upgrade notes

- **A roblox-ts project only upgrades.** It keeps `@flamework-experimental/transformer` and
  TypeScript 5 for its own build. Upgrade every `@flamework-experimental` package to 2.0.0-beta.1
  together, as always: the transformer refuses a mix of versions.
- **A project built without the TypeScript transformer can drop it.** A TypeScript 7.1 project
  built with rbxts-rs that installed `@flamework-experimental/transformer` and TypeScript 5 only
  for `flamework-test` can remove both: `testing` no longer has the transformer as a peer
  dependency, and the CLI reads `flamework.config.json` itself.

### testing

#### Changed

- **`flamework-test` needs neither the transformer nor TypeScript.** It reads
  `flamework.config.json` with a reader of its own instead of the transformer's loader, which
  imported `typescript` to parse the file, so a project built by another Flamework compiler
  installs neither for it. The file is found, parsed (comments and trailing commas included),
  substituted from `.env`, `.env.local` and the process environment, and refused for the
  settings of before 2.0.0-beta.0 as before, with the same messages; the `flameworkTest` and
  `testing` sections are converted and checked against the same schema. Only a file that does
  not parse says why in other words, and JavaScript-only forms TypeScript also takes (`\x41` or
  `\'` escapes, other unknown escapes, hex or leading-dot numbers) do not parse. The rest of the file is left to the build to check.
- **No peer dependency on `@flamework-experimental/transformer`.** Nothing in the package needs it
  at run time; a roblox-ts project still has it for its own build, which core's optional peer
  range checks.

## 2026-10-21: every package 2.0.0-beta.0

The first beta. From this release on, what [Stability](docs/stability.md) covers is frozen: it
changes only in 3.0, and during the beta only for a strong reason, with an upgrade note. Every
package is 2.0.0-beta.0, and the sibling peer ranges ask for `^2.0.0-beta.0`. The renames and
removals made before the freeze break code written for 2.0.0-alpha.8: read the upgrade notes below
before upgrading.

### Upgrade notes

- **`Networking.SerializedReliable` and `Networking.RawReliable` are gone.** They were the same
  types as `Networking.Serialized` and `Networking.Raw`, which now name the marker for events and
  functions alike. Rename them; nothing changes on the wire.

  | Was | Now |
  |---|---|
  | `Networking.SerializedReliable<T>` | `Networking.Serialized<T>` |
  | `Networking.RawReliable<T>` | `Networking.Raw<T>` |

  Not `SerializedUnreliable` or `RawUnreliable`, which TypeScript's own error suggests: they make
  the event unreliable. The build names the right one (unless `noSemanticDiagnostics` is on, which
  leaves TypeScript's own message).

- **A few names are renamed, and one alias is gone, before beta.** Nothing is kept under the old
  name. Nothing changes at runtime once renamed. Code compiled against an earlier release that uses
  an old name, such as a library, has to be built again: an old `onPostIgnite` or `createPlugin()`
  call raises, `ancestorWhitelist`/`ancestorBlacklist` are ignored (the default blocklist applies),
  and `ComponentStreamingMode.Default` reads as unset (the project's default streaming mode).

  | Was | Now |
  |---|---|
  | `target.onPostIgnite(cb)` in a plugin | `target.onConstructed(cb)`, the same hook |
  | `ComponentPlugin.createPlugin()` | `ComponentPlugin.builder()` |
  | `ancestorWhitelist` in `@Component({ ... })` | `ancestorAllowList` |
  | `ancestorBlacklist` in `@Component({ ... })` | `ancestorBlockList` |
  | `ComponentStreamingMode.Default` | `ComponentStreamingMode.Contextual`, which it stood for |

  The build names the new name for each, in place of TypeScript's "does not exist" error (unless
  `noSemanticDiagnostics` is on).

- **The transformer refuses a mix of Flamework versions.** Each `@flamework-experimental` package
  records the transformer version that built it in its `flamework.build`, and the transformer now
  compares that with its own: a project with, say, core 2.0.0-alpha.8 beside transformer
  2.0.0-beta.0 stops with `Flamework's packages are not all the same version`, one line per package
  naming its version, and the fix: install the same version of every `@flamework-experimental`
  package. Such a mix built before and failed at runtime, or not at all, in ways that did not name
  the cause (the alpha.8 upgrade note lists them). Install the packages at one version and build
  again. Libraries of other scopes compiled with Flamework are not checked: any 2.x may have built
  them.
- **Internals left the typings of core, components, testing and transformer-plugin.** They are still
  in the Luau, so nothing compiled changes, but TypeScript no longer finds them through the package
  entry: core's `holdsEveryCondition`, `ModuleState`, `ModuleProvider`, `PluginInclusion` and
  `ProviderLookup`; components' `ComponentModuleConfig`; testing's `runTests`, `RunnerConfig`,
  `getSections`, `resolveTestingOptions` and `ResolvedTestingOptions`; transformer-plugin's
  `drainRegisteredPlugins`. None was documented. `LifecycleProvider`'s `onStart`, `onTick`,
  `onPhysics`, `onRender` and `onExtinguished` are `ReadonlySet`s now, and its `addInit`,
  `removeInit`, `addStart`, `removeStart`, `constructed`, `start` and `extinguished` are
  internal: read the sets, and attach with `module.listen`. [Stability](docs/stability.md) lists
  what else is outside the promise.
- **flamework-test's settings are renamed, and the old names are refused.** Every setting now has
  one name in three spellings: its flag, its key in a new `flameworkTest` section of
  `flamework.config.json`, and its variable, `FLAMEWORK_TEST_` and the key in capitals
  (`--lock-hold`, `"lockHold"`, `FLAMEWORK_TEST_LOCK_HOLD`). The API key keeps `ROBLOX_API_KEY`.
  Each old name is refused with a message naming its new one, rather than read or ignored: an old
  config key fails the build and every flamework-test command; an old variable, set anywhere the CLI
  reads one (the shell, `.env`, `.env.local`), even empty, stops every command before it does
  anything; an old flag or command is a usage error (exit 2).

  | Was | Now |
  |---|---|
  | `"testing": { "failOnSkip", "keepAwake", "lockTimeout", "lockHold", "parallel", "showWindows" }` | `"flameworkTest": { ... }`, the same keys |
  | `"cloud": { "testingUniverseId" }` | `"flameworkTest": { "universeId" }` |
  | `"cloud": { "testingPlaceId" }` | `"flameworkTest": { "placeId" }` |
  | `"cloud": { "apiKey" }` | `"flameworkTest": { "apiKey" }` |
  | `"cloud": { "originalPlace" }` | `"flameworkTest": { "originalPlace" }` |
  | `FAIL_ON_SKIP` | `FLAMEWORK_TEST_FAIL_ON_SKIP` |
  | `KEEP_AWAKE` | `FLAMEWORK_TEST_KEEP_AWAKE` |
  | `FLAMEWORK_TEST_SHOW` | `FLAMEWORK_TEST_SHOW_WINDOWS` |
  | `ROJO_PROJECT` | `FLAMEWORK_TEST_PROJECT` |
  | `ORIGINAL_PLACE` | `FLAMEWORK_TEST_ORIGINAL_PLACE` |
  | `TESTING_UNIVERSE_ID` | `FLAMEWORK_TEST_UNIVERSE_ID` |
  | `TESTING_PLACE_ID` | `FLAMEWORK_TEST_PLACE_ID` |
  | `TESTING_PLACE_API_KEY` | `ROBLOX_API_KEY` (the alias is gone) |
  | `LUNE_EXE` | `FLAMEWORK_TEST_LUNE_EXE` |
  | `ROBLOX_STUDIO_EXE` | `FLAMEWORK_TEST_STUDIO_EXE` |
  | `STUDIO_MCP_EXE` | `FLAMEWORK_TEST_STUDIO_MCP_EXE` |
  | `--show` | `--show-windows` |
  | `--hold` | `--lock-hold` |
  | `--original` | `--original-place` |
  | `--testing-universe` | `--universe-id` |
  | `--testing-place` | `--place-id` |
  | `--key` | `--api-key` |
  | `--timeout` on `test`, `studio run`, `cloud run`, `cloud probe` | `--run-timeout` |
  | `--timeout` on `studio exec`, `studio call` | `--call-timeout` |
  | `--timeout` on `studio open` | `--connect-timeout` (seconds) |
  | `--version <n>` on `cloud run`, `cloud probe` | `--place-version <n>`; `flamework-test --version` prints the CLI's version |
  | `cloud test <file>` | `test <file> --cloud` |

  Unchanged: `ROBLOX_API_KEY`, `FLAMEWORK_TEST_LOCK_TIMEOUT`, `FLAMEWORK_TEST_LOCK_HOLD`,
  `FLAMEWORK_TEST_CONNECT_TIMEOUT`, `FLAMEWORK_TEST_PARALLEL`, `FLAMEWORK_TEST_STATE_DIR`, every
  other flag, and the place's own `testing` section (`enabled`, `activeIn`, `inactiveIn`,
  `autoRun`, `timeout`, `concurrency`, `entry`), whose `timeout` is one test's limit as before. To
  upgrade, rename the keys in `flamework.config.json` (a `${TESTING_PLACE_ID:-...}` there becomes a
  plain id, since `FLAMEWORK_TEST_PLACE_ID` overrides the key by itself), the variables in `.env`,
  `.env.local` and CI settings, and the flags in package scripts. Upgrade the transformer with
  testing: an older transformer refuses the `flameworkTest` section, and this one refuses the old
  keys.

- **A tagged instance moved out of ReplicatedStorage or ServerStorage, or into an allowlisted
  ancestor, now gets its component.** Every earlier release, v1 included, read the ancestor lists
  only when the tag was announced, and moving within the DataModel announces nothing, so such an
  instance was left without one for as long as it stayed in the DataModel. A game that relied on
  that, parking tagged models in storage and moving them out without wanting their components,
  gets components now. To keep the old effect, give the component a `predicate` that refuses them
  where they are kept, such as `(instance) => !instance.IsDescendantOf(ServerStorage)`: a
  predicate's refusal when the tag is announced is final, so the instance stays without its
  component when it moves out, while a copy cloned into the workspace still gets one. Or keep an
  untagged copy in storage and tag the one you move.
- **A value sent for a `boolean` that is not one is now written as whether Luau finds it truthy.**
  Wherever the type checks do not raise for it, `0`, `NaN` and `""` now send `true`, where they
  sent `false`: with `serialization.checks.types` off, the default; under `"mode": "warn"`, after
  the warning; and in the realm `side` leaves unchecked. Data typed `boolean` that holds `0` and
  `1` (read from a DataStore or from JSON, or passed through an `as any`) changes meaning: `0`
  arrives as `true`. Convert it before sending (`value === 1`), or turn the type checks on
  (`"types": true`), which raise for it instead.
- **`include/flamework/` now goes into the include folder roblox-ts uses.** The transformer put it
  in `include/` beside `package.json` unless the command line said `--i` or `--includePath`.
  roblox-ts puts its runtime in `include/` beside `tsconfig.json`, or where `-i` (also `--i`),
  `--includePath` or the tsconfig's `rbxts.includePath` says, and the runtime finds `flamework/`
  next to it. A project whose
  `tsconfig.json` is beside `package.json` and that sets none of these sees no change. A place whose
  `tsconfig.json` is in a subfolder now gets the folder in its own `include/`; delete the
  `include/flamework/` the old transformer left beside `package.json`.
- **An incremental build stops when Flamework's options changed since the last build.** A new
  `idGenerationMode` or `obfuscation`, another value of a code-shaping option (the `transformer` or
  `serialization` section, or `networking.serialization`), or a new value of a variable that
  `Flamework.env` inlines now stops an incremental build with `Flamework's inputs changed since
  flamework.build was written`, naming what changed and the tsbuildinfo to delete. Such a build
  recompiled only the files that changed and gave a class two ids. Delete the tsbuildinfo once, and
  the next build compiles every file. Plain builds and watchers are not affected.

### components

#### Changed

- **`ComponentPlugin.builder()`** replaces `ComponentPlugin.createPlugin()`, which returned a
  builder where every other `create*Plugin` returns a plugin (see the upgrade notes).
  `fromPath` and `fromGlob` are unchanged.
- **`ancestorAllowList` and `ancestorBlockList`** replace v1's `ancestorWhitelist` and
  `ancestorBlacklist`, and `ComponentStreamingMode.Default`, an alias of `Contextual`, is gone
  (see the upgrade notes).
- **`onComponentAdded`, `onComponentRemoved` and `onAttributeChanged` return core's
  `Connection`** (`Connected`, `Disconnect()`), typed by its shape rather than as an
  `RBXScriptConnection`, so that what is behind it may change without breaking code that holds
  one. The object is the same as before, and a variable typed `RBXScriptConnection` still takes
  it.
- **`ComponentModuleConfig` is left out of the typings** (`@internal`). It is the config
  `ComponentPlugin` hands the `Components` it builds, outside the stability promise like the
  `Components` constructor that takes it; it is still in the Luau.

#### Fixed

- **A tagged instance the ancestor lists refused is built once it moves somewhere they allow.** The
  lists were read only when the tag was announced: a template announced in ReplicatedStorage and
  moved into the workspace, a map kept in ServerStorage and moved in at round start, or a tagged
  child a container stored before the child's tag was announced, never got a component, whatever
  the predicate, the instance guard or the links said; only leaving the DataModel and entering it
  again helped. A refused instance is now weighed again once it leaves a blocked ancestor or enters
  an allowlisted one, the way its tag's announcement would be. Under the blocklist one
  `DescendantRemoving` connection per blocked ancestor holding a refused instance hears it leave,
  shared by every component; under an allowlist the instance's own `AncestryChanged` hears it enter.
  Since v1.
- **No component is rebuilt under a blocked ancestor.** A component kept in storage (the lists gate
  construction, not removal) and taken down there, by its tree breaking where the tree is followed
  or an attribute going bad, was built again in storage as soon as the criterion came back, though
  the blocklist means "never construct under these". The rebuild is now refused there too, and
  happens once the instance leaves. Since v1.
- **A tagged child its container hides while their tree enters the DataModel gets its component
  under immediate signal behaviour.** There the engine announces an entering tree as it walks it,
  running each handler as its instance is reached, and never announces a tagged descendant that a
  handler moved out of the tree before the walk got to it, nor that descendant's own tagged
  descendants. A container hiding its child from its constructor, `onInit` or `onStart`, which run
  inside its tag's announcement, left the child without a component until it left the DataModel and
  entered again, wherever it was moved. While Flamework acts on the announcement of an instance with
  children, it now watches that instance for descendants leaving it, and weighs each one carrying a
  tag a component uses a resumption later, as its announcement would have: built where it went, or
  refused in storage and built once shown. Such a child is then watched for leaving the DataModel,
  which the engine does not announce for it either, so its component goes with it. So is a tagged
  child that leaves the DataModel and comes back hidden this way in the same resumption, which keeps
  the component it had, or its wait in storage, as a move within the DataModel would. `GetTagged`
  still leaves such a child out, removing its tag is still not announced (its component stays until
  it leaves the DataModel), and a move made by other code or another module during the announcement
  is still not seen. It costs a few µs, about 3 to 10 µs, per announcement of an instance with
  children under immediate signal behaviour, and nothing for a leaf or where signals are deferred,
  where the engine announces the child normally (measured in Studio, one server, the same module
  with the watch on and off, interleaved: medians of 5 to 9 runs of 1000 to 1500 announcements each,
  which moved by 3 to 5 µs from one run to the next); a tagged descendant that leaves meanwhile adds
  a copy of its tag's `GetTagged` list for each component using the tag. Since v1.

### core

#### Added

- **`Connection`**, the type of what a Flamework listener returns: `Connected` and `Disconnect()`.
  Components' listeners return it, and networking's `Networking.Connection` and an engine
  `RBXScriptConnection` both satisfy it.
- **`Serialization.u64` and `Serialization.i64`,** with `Serialization.Implicit.u64` and
  `Implicit.i64`, for whole numbers past 32 bits: a UserId, a time in milliseconds, a large counter.
  The value is a plain number, as with every other width. On the wire it is eight bytes in the
  standard little-endian layout, the low 32 bits then the high 32 bits (two's complement for
  `i64`), so other systems read it as a 64-bit integer. A number holds whole numbers exactly up to
  2^53, so that is the range: 0 to 2^53 for `u64`, -2^53 to 2^53 for `i64`. A value past it, or a
  fraction, fails `serialization.checks` as a value too big for any width does. Needs the
  transformer of the same release.
- **An optional peer dependency on the transformer** (`peerDependenciesMeta`), with the same
  range as core's siblings take: npm checks the range when the transformer is installed, and asks
  nothing of a project that only needs core's types.

#### Changed

- **What 2.x freezes is written down:** [docs/stability.md](docs/stability.md), shipped in core's
  `docs`, covers the exported and documented names, config keys, flamework-test's flags and
  variables, the package ids, the emitted code and the runtime names it calls, and stored
  `createSerializer` layouts with their layout-hash input; and lists what is outside it.
  `tests/packaging/abi.test.ts` pins the ids and runtime names: a moved file or a renamed helper
  fails it, saying that it breaks code compiled against an earlier 2.x.
- **Internals are marked as such** (see the upgrade notes): `holdsEveryCondition`, `ModuleState`,
  `ModuleProvider`, `PluginInclusion` and `ProviderLookup` are `@internal` and left out of the
  typings; `LifecycleProvider`'s mutators are `@internal` and its sets `ReadonlySet`s. The helpers
  components and testing import (`explainLeftOut`, `leftOutRegistration`, `LeftOutRegistration`,
  `describeConditions`, `importModule`) stay typed but are `@hidden` and outside the promise, as
  are the constructors of `ModuleDefinition` and `Components`.
- **The refusal of a serializer built without its header names the transformer version to
  install:** the version of `@flamework-experimental/core`, and 2.0.0-alpha.8 or later.
- **The plugin hook `onPostIgnite` is `onConstructed`** (see the upgrade notes), after what it
  follows: every provider constructed, the module still igniting. It ran the same moment under
  either name; `onIgnited` is unchanged. Guide 08 tables the four hooks, with what the lifecycle
  plugin does in each.

### networking

#### Removed

- **`Networking.SerializedReliable<T>` and `Networking.RawReliable<T>`,** the second spellings of
  `Networking.Serialized<T>` and `Networking.Raw<T>` (see the upgrade notes). The markers left are
  `Unreliable`, `Raw` and `Serialized`, which compose in either order, and the shorthands
  `RawUnreliable` and `SerializedUnreliable`. A later marker, such as batching, comes as one more
  composable marker rather than a family of combined names.

#### Fixed

- The documentation comments of `createEvent` and `createFunction` no longer name
  `serverMiddleware` and `clientMiddleware` parameters, which do not exist, and
  `FunctionMiddleware`'s says it generates a function middleware.

### testing

#### Changed

- **The settings rename** (see the upgrade notes): the `flameworkTest` section, the
  `FLAMEWORK_TEST_` variables, `--show-windows`, `--lock-hold`, `--original-place`,
  `--universe-id`, `--place-id`, `--api-key`, `--place-version`, and one meaning per timeout
  flag: `--run-timeout` (a run: each realm's in Studio, 120s by default; the task's in the cloud,
  300s at most), `--call-timeout` (`studio exec`, `studio call`), `--connect-timeout` (the wait
  for a launched window, the only wait of `studio open`). `test <file> --cloud` is the one cloud
  test; `cloud test`, which ran the same thing, is refused (its `--dry-run`, `--code` and
  `--script` are `cloud publish` followed by `cloud run`). The old names are refused, each naming
  its new one, and the refusals are tested one by one.

- **`runTests`, `RunnerConfig`, `getSections`, `resolveTestingOptions` and
  `ResolvedTestingOptions` are `@internal`** and left out of the typings; `Testing.run` and
  `Testing.list` are the way to run and list tests.

#### Added

- **`--connect-timeout <seconds>` on `test` and `studio open`**, and
  `FLAMEWORK_TEST_CONNECT_TIMEOUT` after it: how long a launched Studio window is waited for on
  the MCP proxy, 180 seconds by default. No config key.
- **`flamework-test --version`** prints the CLI's own version (its package's).

#### Fixed

- **A window still loading, whose place carries an earlier `test`'s launch id, is waited for.** A
  run with no launch id of its own (`studio open`, a plain run's build) took a window answering
  `game.Name` "Game" with any launch id for another run's, for good; it now asks again until the
  window names its place, as it did for one with no id.
- **flamework-test's commands that read no config run when `flamework.config.json` does not load.**
  The check for renamed variables read the config first, so a broken one also stopped `studio
  close`, `unlock`, `lock` and `list`; it now checks the shell's variables alone then, and a
  command that reads the config still reports why it cannot.
- **The signed-out error says what the log showed**: `its sign-in failed` for a log with the failed
  sign-in and no login dialog yet, rather than always `it showed its login dialog`. The log's last
  word now decides (a sign-in made at the dialog reads as signed in), a PID Windows reuses within a
  run reads its own launch's log (the newest naming it), and a look reads 128 KB of the log instead
  of 1 MB, and 16 KB of each recent log to find whose it is instead of 64 KB.
- **`flamework-test test` finds its window when the MCP proxy lists it under another name.** A
  hidden window could register with the proxy as `Game` and stay so, while `game.Name` inside was
  right, and the run, looking for the file's name only, waited out its whole `--timeout` and failed
  with `Studio started (PID n) but <place> never showed up on the MCP proxy` (6 of 7 hidden windows
  of the monorepo's test place in two runs on 2026-10-07, and another project's too). A patched
  place (an original, or a chosen `--project`) now carries `FlameworkTestLaunch` on Workspace, a
  random id of the one launch it was made for. While it waits, the run still takes a new window
  listed under the file's name; a new window listed under a name that names no place (neither a
  file's nor a cloud place's: `Game`, `Place1`, or no name for over 30 seconds) that no
  flamework-test project has claimed (the Studio lock's record, the windows closed for another
  project) is asked, read-only, for its `game.Name` and that attribute, and is taken when the id is
  this launch's. A plain run's build and `studio open`'s file get no id, and are told by
  `game.Name`, whatever id the file carries from an earlier run, under the rule the listed name
  follows. A window listed before the launch, or under another place's name, is never asked. One
  that cannot say yet (unreachable, still loading its place, or naming the file before its id can
  be read) is asked again every 5 seconds until the wait runs out, however slow its start; one
  whose answers cannot be read at all, three times; each question gets 20 seconds, or what is left
  of the wait. `--parallel` projects share the answers. The run says `connected: <file> (<id>),
  which the MCP proxy lists as "Game": told by the launch id its place carries`, and drives the
  window by its MCP id from then on: the Studio lock's record keeps the id and the listed name
  (`mcpName`), so `studio run`, `exec`, `list`, `lock --check-window` and `close` find it too.
- **The wait for a launched window no longer uses the run's `--timeout`** (now `--run-timeout`).
  `test --timeout 900s` waited 15 minutes for a window that had connected under another name; the
  wait is now `--connect-timeout` (180 seconds by default). When it runs out, the error says how
  long it waited and what set that (`--connect-timeout` or `FLAMEWORK_TEST_CONNECT_TIMEOUT`), and
  names every window that registered with the proxy meanwhile, with its id, the name it was listed
  under, and what it answered when asked (`asked: game.Name "...", launch id ...; not this
  launch's`) or why it was not asked; the window the run launched is closed again, as before
  (`--keep` leaves it).
- **`flamework-test test --parallel` no longer signs Studio out by launching its windows at once.**
  Two Studios started in the same second both sign in to Roblox at start-up, and when the sign-in
  is due a refresh (Studio closed for a while), one of them can fail (401 from
  `oauth/v1/userinfo`) and log out the session every Studio of the user shares. Every later window
  then showed its login dialog on the hidden desktop, never opened its file, and was waited for
  for the whole `--connect-timeout` (3 minutes), which read as "only the first window registers
  with the MCP proxy" (seen 2026-10-20, Studio 0.743). The windows of a run now launch one at a
  time, each once the Studio before it has signed in, read from Studio's own log (3 to 5 seconds),
  or has registered with the proxy, or has had 30 seconds.
- **A hidden window whose Studio is signed out fails at once, saying so.** While it waits for a
  window, `test` reads that Studio's log (`%LOCALAPPDATA%\Roblox\logs`, the one naming its
  process), and a window showing its login dialog on the hidden desktop ends the wait with `Studio
  started (PID n) but is not signed in to Roblox, so <file> never opened ...`, which says to sign
  in to Studio, instead of `never showed up on the MCP proxy` 3 minutes later. A shown window
  (`--show-windows`, `studio open`) says it once and is waited for, since the dialog can be answered
  there.

### transformer

#### Changed

- **The config schema has a `flameworkTest` section** for flamework-test's settings (`failOnSkip`,
  `keepAwake`, `lockTimeout`, `lockHold`, `parallel`, `showWindows`, `universeId`, `placeId`,
  `apiKey`, `originalPlace`), read by that CLI only and never compiled into the place. The
  `testing` section holds only what the place reads, so the transformer no longer strips CLI keys
  from it (a new CLI setting is still added to the schema's `flameworkTest`, which allows no other
  key). A file with the CLI's keys still in `testing`, or a `cloud` section, is refused with one
  line per key naming where it goes (`move 'cloud.testingPlaceId' to 'flameworkTest.placeId'`),
  before its variables are read.

#### Added

- **A build error that names the replacement of a name renamed before beta**
  (`'target.onPostIgnite' was renamed 'target.onConstructed' before beta.`), for `onPostIgnite`,
  `ComponentPlugin.createPlugin`, `ancestorWhitelist`, `ancestorBlacklist` and
  `ComponentStreamingMode.Default`, in place of TypeScript's "does not exist" error. Only where the
  new name is there on the same type, declared by Flamework's package: a name of your own keeps
  TypeScript's message.
- **A build error that names the replacement of a dropped networking marker:**
  `'Networking.SerializedReliable' was removed before beta. It was the same type as
  'Networking.Serialized', which replaces it.`, in place of TypeScript's "no exported member" error,
  whose "Did you mean 'SerializedUnreliable'?" would make the event unreliable. The same for
  `RawReliable`. Only TypeScript's "no exported member" errors are looked at, so a build without
  one costs nothing more, and only on networking's own namespace: one of your own that looks like
  it keeps TypeScript's message.
- **The `u64` and `i64` widths** (see core), with their implicit twins. `buffer` has no 64-bit call,
  so each is two 32-bit writes: `buffer.writeu32(buf, o, n % 2^32)`, then
  `buffer.writeu32(buf, o + 4, math.floor(n / 2^32))` (`writei32` for an `i64`), and read back as
  `buffer.readu32(buf, o + 4) * 2^32 + buffer.readu32(buf, o)` (`readi32`). A literal is split when
  the project builds. The checks test `n >= 0 and n <= 2^53 and n % 1 == 0` (`-2^53` for `i64`),
  in every mode and on every side as for the other widths, and they mix with the other implicit
  widths and go in unions and structs as those do. The layouts of the existing widths, and so their
  goldens and layout hashes, are unchanged.

- **A build error where generated code would not load.** A file whose top level Flamework's code
  takes past Luau's 200 locals stops the build there, saying how many the file has and how many are
  Flamework's, instead of building a file Roblox refuses. It counts only the locals the file is sure
  to keep (values that are calls, tables or functions; functions, classes and enums; the names it
  imports and reads as values, and roblox-ts's `TS`; the imports Flamework adds), so it never
  refuses a file that loads, and leaves a file past the limit on its own to fail as it did. A
  serialized type too deeply nested for any one function to hold its code, built one field at a
  time or not, is refused too, naming the type: only past Luau's limits, by an estimate that counts
  no fewer than Luau does, so no type that loaded before is refused (100 levels of objects or more;
  99 build and load). A send is never refused: its packing lands in your function, among
  temporaries of roblox-ts's that Flamework cannot all see, so past the limits it is built one field
  at a time, and where even that is over by the estimate the smaller form is emitted anyway,
  without an error.

- **A build error for a mix of Flamework versions** (see the upgrade notes): every
  `@flamework-experimental` package whose `flamework.build` another transformer version wrote is
  named, with that version, this transformer's, and the fix.
- **`api.version` for plugins** (see transformer-plugin).

#### Fixed

- **A build that fails writes none of Flamework's artifacts.** roblox-ts writes nothing when a build
  has an error, its own or a transformer's, but the transformer still wrote
  `include/flamework/*.json` and `flamework.build`: `globs.json` could name a module whose Luau was
  never written, and a watcher's next rebuild read the table of the pass that failed. They are now
  written only once roblox-ts has written the build's Luau (it calls the program's
  `emitBuildInfo()` then, and only then), and after its clean of stale outputs. The next build that
  succeeds writes them as a clean build would. The empty-glob and path warnings are no longer
  printed for a build that fails.
- **Flamework's artifacts are written whole.** Each goes to a temporary `.tmp` file beside it and is
  renamed over the old one, so Rojo never syncs half of a JSON file and a later build never reads
  half of `flamework.build`.
- **The include folder, the Rojo project and the tsconfig are the ones roblox-ts uses.** The
  transformer read them from the command line on its own: it looked for `--i` where roblox-ts's
  alias is `-i` (so `rbxtsc -i custom/include` wrote `include/flamework/` to `./include`), missed
  `--includePath=x` and `--include-path x`, ignored the tsconfig's `rbxts.includePath` and
  `rbxts.rojo`, and put the include folder beside `package.json` where roblox-ts puts it beside
  `tsconfig.json`. It now follows roblox-ts: the command line over the tsconfig's `rbxts` block
  (through `extends`, as roblox-ts releases after 3.0.0 read it), then the defaults, in every form
  roblox-ts's parser takes, `--i x` included. A transformer plugin cannot read roblox-ts's resolved
  options, so this mirrors roblox-ts's code. A game whose include folder is inside `outDir` gets a
  warning: roblox-ts's clean removes `include/flamework/` there, and a failed build does not
  write it back.
- **A watcher reads a nested Rojo project file again when it changes.** The transformer kept its
  Rojo resolver while the top project file was unchanged, so after an edit to a project file a
  `$path` leads to, roblox-ts recompiled every file against the new tree while path macros,
  `include/flamework/paths.json` and the Rojo paths in `globs.json` came from the old one. The
  resolver is now kept only while every project file it read is unchanged.
- **An incremental build whose Flamework inputs changed stops instead of mixing ids.** A new
  `idGenerationMode` or `obfuscation` dropped the id table while the files the build did not
  recompile kept their ids, so one class had two, and the build said every identifier was
  regenerated. Another code-shaping option, or a new value of a variable `Flamework.env` inlined,
  left the same mix. `flamework.build` now records these inputs, and a build that reuses it stops,
  naming what changed and the tsbuildinfo to delete. roblox-ts picks the files to recompile before
  it loads the transformer, so the transformer cannot start a full recompile itself.
- `@flamework-experimental/transformer`'s `files` no longer lists an `index.d.ts`, which the package
  never had.
- **`createSerializer` reads `version` under a computed key**: `{ ["version"]: 3 }`, or `[KEY]` for
  a `const` holding `"version"`, which failed with "found no `version`". A computed key whose type
  is not one string is refused, naming its type, since it could name any option.
- **Another transformer listed before Flamework's in `tsconfig.json`'s `plugins` no longer breaks
  the build.** Such a transformer (one for `@rbxts/services`, for instance, which rewrites a class
  that uses a service) hands Flamework the statements it rewrote with no `parent`. Flamework told a
  top-level statement by its parent, and puts what the code in one needs at file level (the
  serializer's `codec` table and varint helpers, guards, macro metadata) ahead of it. When the
  rewritten statement was the file's last, that code was lost and the build failed with
  `Cannot find name 'vsize'` (or `vwrite`, `vread`, `codec`); otherwise it went after the
  statement. A top-level statement is now told by the file's own list, and code still waiting at
  the end of a file stops the build as a bug in Flamework, naming the file, unless an error already
  did. The same rewritten code also lost a class's `flamework:module` metadata, left out a
  component's generated config (attribute guards, instance shape, links) when its decorator was
  rewritten, and crashed the build at a caller-metadata macro (`Modding.Caller`), a callsite id, an
  error reported in it, or the comments of a file's first statement. These now read the code as
  written (its parse tree node). A packed networking call in rewritten code keeps its packing in a
  function of its own, as one behind a condition does. Guide 01, its errors table, guide 10 and
  `docs/ai/flamework.md` no longer ask for Flamework's transformer first.
- **Guards of recursive types build.** A type that reaches itself (`interface Tree { value: number;
  kids: Tree[] }`, a linked list's `next?: Node`, `Map<string, Menu>` in `Menu`, a JSON-like union,
  two interfaces that point at each other) stopped the build with "Maximum call stack size exceeded"
  wherever a guard was generated for it: `Flamework.createGuard`, `Modding.Target.Guard`, the guards
  `createServer` and `createClient` build for an event's or a function's arguments and results
  (packed, raw or serialized alike), a member of a serialized union told apart by its guard, and an
  instance link whose type may hold itself as a child. Such a type's guard is now kept in a local of
  a function called once, and the place that reaches the type again calls that local, so the whole
  value is checked. A check follows a value about 1,000 levels deep at most, and refuses a value it
  would have to follow further (a table it has already checked is not followed again): a hostile
  client's table nested without end, or a value that contains itself, is refused (a
  `BadRequest` on a remote). It checks each table once, however many members of a union try it or
  however many places hold it, so it takes time in proportion to the value: a union whose members
  go into the same children (`{ kind: "a"; kids: Node[] } | { kind: "b"; kids: Node[] }`) would
  otherwise check them twice at every level. The 1,000 levels are the whole guard's, the types it
  declares once included, and a check that raised leaves nothing behind for the next one. A type
  with about 20 or more levels of objects between the places it reaches itself can still run out
  of Luau's stack first; the check then raises instead of refusing. Guards of types that do not
  recurse are emitted exactly as before.
- **A component whose instance tree holds itself again as a required child** (`interface Branch
  extends Folder { Twig: Branch }`) is refused with a build error that says so, instead of
  overflowing the stack; no instance has such a tree.
- **A type that makes a new type of itself as it nests**
  (`interface Box<T> { inner?: Box<Box<T>> }`) is refused with a build error once its guard is 500
  types deep, instead of overflowing the stack.
- **Generated code no longer builds and then fails to load past Luau's limits.** Luau loads a
  function, a module's top level included, with at most 200 locals and 255 registers, and roblox-ts
  does not check: a file past them built and then failed in Roblox with "Out of local registers".
  Flamework's code took a file there with, for example, about 65 string fields, 99 fields of a
  named type or 70 booleans after a string in one serialized object, 100 enums in a tuple or in a
  remote's arguments, 30 to 40 levels of nested objects, 99 literal unions or about 200 enum types
  serialized in one file, about 200 types deduplicated in one guard or recursive types in one
  guard, 97 callbacks set at the top of a file, 50 sends of a string in one function, or about 200
  call sites of a macro with `Modding.Caller.Constant` metadata. All of those now load:
  - the code Flamework adds at the top of a file takes at most 16 locals of its own besides a few
    fixed ones (the `codec` table and the varint helpers among them); past that, a serializer's
    guards and literal and enum tables are fields of `codec`, macro metadata goes in one table,
    deduplicated guards go into a function with their guard, and a send's packing goes in a `do`
    block with its statement. A function gets the same for sends past 64 locals, or once its own
    locals and those of its sends still in scope pass 150;
  - a serializer function that would need more than Luau loads, counting the temporaries roblox-ts
    adds for it, is built one field at a time instead, each in a `do` block of its own: the same
    bytes and values, so no layout or hash moves;
  - a guard function holds its guards in one table past 150;
  - an enum's table is read by indexing it, and a boolean is tested as Luau tests a value, neither
    with a temporary of roblox-ts's: an object of 70 booleans serializes 36% faster. A value of
    another type passed for a boolean (with the checks off, or under `"warn"`) is written as Luau
    finds it truthy, so `0`, `NaN` and `""` now write `true`.
  Files below these limits come out as before, but for those two shapes. Past the 16, a literal
  union's or an enum's table is read one table index slower (12% on the round trip of a one-literal
  value).

### transformer-plugin

#### Added

- **`PluginApi.version`:** the version of the transformer running the plugin, so that a plugin can
  check it and refuse with a message of its own instead of failing on a member that is not there.

#### Changed

- **`drainRegisteredPlugins` is left out of the typings** (the package now builds with
  `stripInternal`). It was `@internal` already; a plugin calling it would take the other plugins'
  registrations.

### Docs

- Guide 05, "What takes a component down again", and `docs/ai/components.md`: hiding a tagged child
  of a component's instance. Moved into storage that stays in the DataModel, a child that has its
  component keeps it; `Parent = nil` removes it and builds a new one when it comes back; a container
  whose link names that child's component is removed with it.
- Guide 05, "Where components may attach" and "What takes a component down again", and
  `docs/ai/components.md`: the ancestor lists are read again when a refused instance moves, and how
  to keep a stored instance without its component; "Hiding a tagged child": a child stored before
  its tag was announced gets its component when shown, and the engine's skipped announcement under
  immediate signal behaviour, which Flamework recovers from when the container hides the child.
  The `predicate` example under "Where components may attach" no longer refuses every clone that
  keeps the template's name. `docs/reference/internals.md`: how a refusal waits for its move, how
  a skipped child is recovered, and what each costs.
- Guide 06, "Good practices", and guide 07, "Macros": recursive types get guards that call
  themselves, check each table once, and refuse a value nested deeper than about 1,000 levels.
- `docs/stability.md`, linked from `docs/README.md`, which now says v2 is in beta: what 2.x keeps
  from one release to the next, and what is internal.
- Guide 07, "Serializers" and "Versions": no 2.x release changes a layout or its hash; a change
  comes behind an option, or in 3.0. Guide 04: `LifecycleProvider`'s sets are `ReadonlySet`s.
- `docs/reference/transformer-plugins.md`: `api.version`, and `api.options` comes from
  `flamework.config.json`.
- Guide 07: "Intrinsic parameters" lists the public `Modding.Intrinsic` names (`path`,
  `pathglob`, `env`, `plugin`); "Injectable types" documents `Modding.Injectable`, whose metadata
  reaches a function provider as `context.dependencyInfo.metadata`; "Reflection metadata" lists
  every key `@metadata reflect` can ask for, frozen for 2.x. A transformer test and a runtime spec
  hold each to what the guide says.
- Guide 08, "Hooks": when each hook runs, and what the lifecycle plugin does in it.
- Guide 09 and the config schema: each section holds one package's options, read whenever that
  package needs them, rather than "runtime sections"; `networking.serialization` is read at build
  time. `transformer.optimizations` is described as outside the stability promise, as
  `docs/stability.md` says.
- `docs/ai/flamework.md`: the transformer refuses a mix of versions. `docs/ai/plugins.md`: a
  library takes core as a `^` peer range from the release it is built against.
- `docs/ai/flamework.md` and `docs/ai/networking.md`: network declarations and middleware may
  live in a registered folder, which only loads them early; only realm-specific setup
  (`createServer()`, `createClient()`, which return `nil` on the other realm) needs a folder its own
  realm registers.
- Guide 06, `u64` and `i64`: 2^53 is in range, both ends included; a value another system wrote
  past 2^53 reads as the nearest number; and what an unchecked one past 2^53, a negative `u64` and
  a negative fraction in an `i64` arrive as.
- Guide 01: core's `docs` folder arrives as a Folder holding two empty Folders, `ai` and `guide`.

## 2026-10-06: every package 2.0.0-alpha.8

From this release on, every package shares one version: components (2.0.0-alpha.5 until now) and
transformer-plugin (2.0.0-alpha.3) are released at 2.0.0-alpha.8 with no code changes (components'
peer range on core moves to `^2.0.0-alpha.8`, below).

### Upgrade notes

- **Install every `@flamework-experimental` package at 2.0.0-alpha.8, together.** The peer ranges
  now ask for it: components, networking and testing take core at `^2.0.0-alpha.8`, and testing
  the transformer too, where they took any 2.0.0 alpha (`^2.0.0-alpha.0`). So an older core beside
  one of those three at 2.0.0-alpha.8, or an older transformer beside testing at 2.0.0-alpha.8, is
  caught: bun warns, and npm stops the install. Nothing catches an older core without any of those
  three, an older transformer without testing, an older transformer-plugin, or an older
  components, networking or testing beside a newer core.
- **`studio close`, `play`, `stop`, `exec` and `run` act only on the window flamework-test opened
  for this project.** Any other window is refused before anything is sent to it, naming the window
  and `--any-window`: a window the user opened (the testing place's included), one opened by
  flamework-test 2.0.0-alpha.6 or earlier, and another project's flamework-test window. A script
  that drives such a window needs `--any-window`. Without `--studio` they act on this project's
  window, and with none of this project's open they say so, where 2.0.0-alpha.6 took the window
  with the testing place open, or the only one with a local place file open (`studio status` still
  does).
- **This project's own window is refused while another process's command of this project uses
  it.** `studio close`, `play`, `stop`, `exec`, `run` and `call` refuse, naming that run, while a
  `test`, `test --keep` or `studio open` run by another process (another agent, a second shell) is
  running in the window or between two of its windows, where 2.0.0-alpha.6 acted on it mid-run.
  Once that run has ended, the window it left open (`--keep`, `studio open`) is this project's to
  use. `--any-window` acts on it anyway.
- **`studio close` ends this project's Studio process without asking.** 2.0.0-alpha.6 asked the
  window to close (`CloseMainWindow`) and ended it only when it did not close within ten seconds;
  now the window flamework-test opened is ended at once, by its Studio process, as `test` ends its
  own: asking only ever raised Studio's "Save changes?" prompt, and nothing a run makes is kept. A
  change made by hand in that window is lost without a prompt. A window closed with `--any-window`
  is still asked first.
- **`studio open` takes only the window it launched.** A window of that place or file listed before
  the launch is never taken for it, where the first one listed was before. A window that never
  shows up on the MCP proxy is closed again (it was left open), and a second `studio open` while
  this project's window is open refuses, naming it.
- **Studio runs of two projects on one machine take turns.** `test` and `studio open` wait up to 300
  seconds for the Studio lock while another project's window holds it, then fail naming it;
  `--lock-timeout 0` fails at once instead. `test --keep` under several projects is refused: one
  window is kept at a time.
- **`testing.lockTimeout` and `testing.lockHold` need transformer 2.0.0-alpha.8.** Its schema has
  them; 2.0.0-alpha.7 refuses a `flamework.config.json` with them. The flags and the variables need
  nothing.
- **The window-name claims moved out of the temp folder,** to the per-user folder the Studio lock
  lives in (`%LOCALAPPDATA%\flamework-test` on Windows). A claim 2.0.0-alpha.6 left in
  `<temp>/flamework-test` is not looked at; only alpha.6 reads it, and takes it over once its process
  has gone. Running alpha.6 and this version side by side is not supported: alpha.6 takes no lock.
- **`studio call` of a tool whose arguments have no `studio_id` needs `--any-window`,** except
  `list_roblox_studios`, which acts on no window: which window such a tool acts on cannot be told.
- **`testing.concurrency` needs transformer 2.0.0-alpha.8.** Its schema has it; 2.0.0-alpha.7
  refuses a `flamework.config.json` with it. `--concurrency` and a run's `concurrency` option
  need nothing.
- **`testing.parallel` needs transformer 2.0.0-alpha.8.** Its schema has it; 2.0.0-alpha.7
  refuses a `flamework.config.json` with it. `--parallel` and `FLAMEWORK_TEST_PARALLEL` need
  nothing.
- **`test` no longer shows its Studio windows (Windows).** It opens them on a hidden desktop of
  their own, so a run never pops up a window or takes the focus. `--show`, `FLAMEWORK_TEST_SHOW=1`
  or `"testing": { "showWindows": true }` opens them where they are seen, as before. `test --keep`
  leaves its window hidden, driven by the studio commands; `--show --keep` keeps one to look at.
  `studio open` still shows its window.
- **`testing.showWindows` needs transformer 2.0.0-alpha.8.** Its schema has it; 2.0.0-alpha.7
  refuses a `flamework.config.json` with it. `--show` and `FLAMEWORK_TEST_SHOW` need nothing.
- **A window that will not close keeps its place.** A run of several projects whose window would not
  close no longer opens the next project's window beside it: the projects that would need one more
  window than the run opens at once (one, or `--parallel`'s n) are not run, and fail saying why.
- **Packed layouts change for some types** (with `networking.serialization`, for `Serialized`
  members, and in `Flamework.createSerializer`): every order on the wire now follows from the types
  alone. What changes, compared with 2.0.0-alpha.7, is exactly the orders below. Those marked
  "stable, but changed" came out the same in every build of alpha.7; the others followed whichever
  literal or type TypeScript happened to create first in a build:
  - **The values of a union of literal values other than one TypeScript `enum`'s members,** but for
    the orders kept below: numbers by size, then strings, then TypeScript enum members, each enum's
    as it declares them, the enums by name, then Roblox enum items by name (a union of some of a
    Roblox enum's items too).
  - **The fields of a mapped type over a union of keys** (`Record<"speed" | "power", V>`, `Pick`,
    `Omit`, `{ [K in U]: ... }`): in the order of their keys, sorted the same way. An interface that
    extends such a mapped type, or an intersection with one, keeps its other fields where they were.
  - **The types of a union not written out where the value is reached** (a generic's type argument,
    as in `Box<A | B>`, a generic alias's instance, or an optional property, parameter or tuple
    element typed as an alias of a union without `undefined`, as in `reward?: Reward`, which
    TypeScript makes a new union with `undefined`), other than the built-in ones: by how deeply
    they nest type arguments, then by name, or by structure for an anonymous one. So a type still
    goes ahead of the types made from it (`Item` before `Item[]`), and in `Box<Zed | Alpha[]>`,
    `Zed` is 0 too. Several whole Roblox enums in such a union go by name too.
  - **The members of a union written as a member of another** (`type Choice = Pair | Gamma`), but
    for its built-in types, `boolean`, and a literal group holding `false`, `true`, `""`, `0` or a
    name `typeof` returns, which keep their places ahead of them: in `Pair`'s own written order now,
    as its alias declares it or as parentheses write it. Where nothing writes that union out
    (`Prims[keyof Prims] | Alpha`), its other members follow as in a union not written out.
  - **Stable, but changed: object types written inline in a union not written out,** such as
    `Packet<{ kind: "move"; to: number } | { kind: "chat"; text: string }>`. TypeScript creates
    each inline type as it reads it, left to right, so 2.0.0-alpha.7 numbered them in their written
    order in every build; they now go by structure, as above, so `chat` is 0. Named types
    (interfaces, aliases) in such a union were never stable that way and go by name.
  - **Stable, but changed: a type TypeScript creates when its checker starts,** such as `{}`,
    `any[]` or `` `${number}` ``, in a union not written out, or in a member written as another
    union (an alias's, or in parentheses). 2.0.0-alpha.7 numbered it ahead of every other type but
    the built-in ones; it now goes by the rules above, so in `Box<Alpha | any[]>`, `Alpha` is 0, and
    with `type AnyArr = Alpha | any[]`, `AnyArr | Beta` numbers `Alpha` 0 too.
  - **Stable, but changed: a type written ahead of a type made from it, in a member written as
    another union** (an alias's, or in parentheses). With `type Rewards = Reward[] | Reward`,
    2.0.0-alpha.7 numbered `Reward[]` after `Reward`'s members in `rewards: Rewards | undefined`,
    since TypeScript can only make `Reward[]` after `Reward`; the alias's written order now numbers
    `Reward[]` 0. The same goes for an alias of `Box<Item> | Item`, `Partial<Item> | Item`,
    `Wrapped<Zed> | Zed`, `Set<Zed> | Zed`, `[Zed, number] | Zed` or `Item[][] | Item[]` in
    `... | Alpha`, and for `(Item[] | Item) | Alpha`. The alias alone (`rewards: Rewards`), a
    generic alias (`type OneOrMany<T> = T[] | T`) and a union that writes the type first
    (`Reward | Reward[]`) keep their layout. Likewise, in a union not written out, a non-generic
    alias of a generic alias's instance (`type AZed = Wrapped<Zed>`, which TypeScript keeps without
    type arguments) goes by its name, as a type made from nothing: `Box<Zed | AZed>` numbered `Zed`
    0, and now numbers `AZed` 0.
  - **Stable, but changed: some of an enum's members, at least one of them computed, as a member
    of another union, written (in an alias or in parentheses) in an order the enum does not declare
    them in.** 2.0.0-alpha.7 numbered them as the enum declares them, each computed member at its
    own place and the members with values together, at the first of them; the written order
    numbers them now. With `type Out = Computed.D | Computed.C`, where `C` is computed and declared
    ahead of `D`, `Out | Beta` numbered `C` 0, and now numbers `D` 0. With
    `Computed.D | Computed.C | Computed.A`, the layout is kept: `A`, a value declared ahead of `C`,
    puts the values first either way. A whole enum, or members none of which is computed, keep
    their layout.

  Everything else keeps its layout: an interface's or an object type's fields; a homomorphic mapped
  type's (`Partial<T>`, `Readonly<T>`, `Required<T>`, `{ [P in keyof T]?: ... }`), which keep `T`'s
  order; a `Record` over one TypeScript enum, and a TypeScript `enum` alone, whole or some of its
  members (`Rarity.Epic | Rarity.Rare`), its values in the order the enum declares them in; in a
  union of literal values, `false`, `true`, `""` and `0` ahead of the others, in that order, then
  the names `typeof` returns, `"string"`, `"number"`, `"bigint"`, `"boolean"`, `"symbol"`,
  `"undefined"`, `"object"` and `"function"`, in that order (in `"b" | true`, `true` is 0, in
  `"" | 5`, `""` is 0, and in `"number" | "string"` and `1 | "string"`, `"string"` is 0), a number
  ahead of its negative (in `1 | -1`, `1` is 0), and Roblox enum items after the other values; the
  keys of a mapped type the same way (`Record<1 | -1, V>` sends `1`, then `-1`, and
  `Record<"number" | "string", V>` `string`, then `number`); a union written out member by member
  where the value is reached; the groups of a union not written out: `boolean`, then the built-in
  types in TypeScript's own fixed order (in `Box<string | number>`, `string` is 0, and in
  `Box<Item | number>`, `number` is 0), then the other types (an enum's computed members among them,
  as declared, ahead of its values, and a type ahead of the types made from it: in
  `Box<Item | Item[]>` and `Box<Item | Box<Item>>`, `Item` is 0), then whole Roblox enums, then the
  literal values; and, in a member written as another union, an alias's (`Id | Alpha` with
  `type Id = number | string`), in parentheses (`(number | string) | Alpha`) or one that nothing
  writes out (`Prims[keyof Prims]` in `Prims[keyof Prims] | undefined`), its built-in types,
  `boolean`, and its `false`, `true`, `""`, `0` and names `typeof` returns first, in TypeScript's
  own fixed order, whatever order it writes them in (`string` 0, `number` 1, `boolean` 2; with
  `type ItemOrNumber = Item | "number"`, `ItemOrNumber | Alpha` numbers `"number"` 0).

  The orders that change, but for the stable ones marked above, could already change between two
  builds after an unrelated edit, so a stored buffer holding them was never safe across builds. A
  server and its client build together, so a game only has to rebuild. A buffer stored with
  `createSerializer` under 2.0.0-alpha.7 or earlier, in a DataStore say, that holds one of these
  types may read wrong or not at all. Read such data with the old build and save it again with the
  new one. From this release, give a stored buffer's serializer a version
  (`Flamework.createSerializer<T>({ version: 1 })`, see core, Added): a later layout change is then
  refused instead of read wrong.
- **A place typed as one networking member's sender no longer takes another member's,** even of
  the same type, as each member's handler type now carries its name: `let send = Events.a`
  followed by `send = Events.b`; a field or property set from one member and later another; a
  parameter, return type, generic constraint, `Array`, `Record` or `Map` written with
  `typeof Events.a` and given `Events.b`; an array inferred from some members
  (`[Events.a, Events.b]`) given a third through `push` or `includes`; a generic `<T>(x: T, y: T)`
  called with two members; a namespace reassigned to another of the same shape; and a hand-built
  fake assigned to a handler's type. The error names both senders, their member's name as the last
  type argument:
  `Type 'ClientSender<..., "b">' is not assignable to type 'ClientSender<..., "a">'`.
  Type such a place as the members it may hold (`let send: typeof Events.a | typeof Events.b`,
  `Array<typeof Events.a | typeof Events.b>`), give a generic call that union as its type
  argument, and cast a fake to its member's type (`fake as typeof Events.a`); the build checks a
  call through the union against each member.
- **A union whose members only TypeScript's internal ids could put in an order stops the build,**
  such as two interfaces of one name from two files, imported under other names and reached through
  a generic (`Box<SameA | SameB>`). Declare an alias for the union where the value is declared, and
  its written order numbers them.
- **A field whose type declares a number key is read and checked at that number** (`{ 10: V }`,
  `Record<1 | 2, V>`, `Record<NumericEnum, V>`; see transformer, Fixed). A game that built such
  values with string keys to get round the old behaviour (`{ ["10"]: v }`) now has them refused by
  guards and dropped or refused by serializers: write the key as a number (`{ 10: v }`), or declare
  it as a string (`"10": V`) if the data really is keyed by strings.

### core

#### Added

- **Versioned serializers: `Flamework.createSerializer<T>({ version })` and
  `Serialization.versionOf`.** With a version, a whole number from 0 to 255 known when the project
  builds, every buffer starts with a 5-byte header: the version, one byte, then a 4-byte hash of
  `T`'s layout. `deserialize` checks it before it reads anything else, and refuses a buffer of
  another version (`this buffer is version 2, and this serializer of SaveV3 reads version 3: ...`)
  and one of its version with another layout hash (`SaveV3's layout changed since this buffer was
  written as version 3; bump the version and keep a reader for the old one`), which is what a change
  to `T` made without a new version, or a Flamework upgrade that writes `T` differently, leaves.
  `Serialization.versionOf(buf)` returns the version (`undefined` for a buffer shorter than the
  header), to send a buffer to the serializer of its version; a versioned serializer also has it as
  `version`. `Serialization.SerializerOptions` is the options' type. Without options nothing
  changes: no header, and the same bytes. The header has no mark of its own, so a buffer written
  without a version reads its first byte as one; guide 07 ("Versions") has the recipe for data
  stored before a version was added. Needs transformer 2.0.0-alpha.8: `createSerializer` raises
  when given options and a serializer built without its header, which is what 2.0.0-alpha.7 builds.
- **Instructions for a coding assistant ship in core,** in `docs/ai/`, next to the guide, so they
  match the installed version. `flamework.md` holds the rules every project follows. A project's
  `CLAUDE.md` loads it, in every session, with the line
  `@node_modules/@flamework-experimental/core/docs/ai/flamework.md`. It sends the assistant to the
  file for an area before it works there: `providers.md`, `components.md`, `networking.md`,
  `testing.md` and `plugins.md`, the last for a plugin or a package that other games install. A
  place gets one more empty Folder for them, `core.docs.ai`, as it does for the guide.
- **`TestingRuntimeConfig.concurrency`,** the type of the compiled `testing.concurrency` key that
  testing reads.

### testing

#### Added

- **The Studio lock: one `flamework-test` command uses Studio at a time on the machine,** across
  projects and agents, with its one window or a `test --parallel`'s several. `test` and `studio
  open` take it before they launch Studio. It is a folder in a per-user folder every project and
  agent shares, never the temp folder, which an agent's harness may set per agent:
  `%LOCALAPPDATA%\flamework-test` on Windows (`~/Library/Application Support/flamework-test` on
  macOS, `$XDG_STATE_HOME/flamework-test` elsewhere), or `FLAMEWORK_TEST_STATE_DIR`, which every
  project must agree on: set it in the shell, never in a project's `.env` (Bun loads the `.env` of
  the folder a command runs in, which would move the lock for the commands run from there). It holds
  who took it: the CLI's PID, the project, the command, since when, and every window the command has
  open or is opening (its place, its Studio PID, its MCP id), each judged on its own. A command that
  finds it held says whose once and then every minute, and waits up to `--lock-timeout` seconds
  (`FLAMEWORK_TEST_LOCK_TIMEOUT`, `testing.lockTimeout`; 300 by default), then fails naming the
  holder and how it is freed; Ctrl+C during the wait exits 130 holding nothing. A command holds it
  while it runs: `test` across all its projects, freeing it once its last window has closed (Ctrl+C
  included); `test --keep` and `studio open` leave it to the window they leave open, until `studio
  close`. A lock whose command has ended and whose Studio process has exited, or whose PID is
  another process now (by name and start time), is taken over with one line; Studio's own lock file
  beside the place, when it names that dead window, is removed, and the owner's next command says
  its window has closed (closed by hand, or Studio exited) and who took the lock over. A window a
  command cut short left open is closed by the next taker at once. Every change to the lock is made
  under a short sub-lock of its own, so a renewal never lands on another command's record; the
  sub-lock names its process and is broken only once that process has gone, so a slow holder is
  waited for, never overwritten. What a killed process left set aside beside the lock is removed by
  the next taker.
- **A hold on a window left open.** It may sit unused for 15 minutes (`--hold <minutes>` on `studio
  open` and `test --keep`, one at least; `FLAMEWORK_TEST_LOCK_HOLD`, `testing.lockHold`), renewed
  by every command that uses it and all along a running `test`. Past it, the next command that
  opens a window closes it, by the Studio process flamework-test launched and never another, says so
  in one line, and takes the lock; the owner's next command on that window says it was closed, after
  how long idle, and to open it again. Such a note is shown until the project takes the lock again.
- **`studio open` prints the window's MCP id** on a line of its own, `studio_id=<id> pid=<pid>`, and
  as JSON with `--json`; `test --keep` prints the same line.
- **`studio list`**: the windows the MCP proxy reaches, with each one's id and place, whether
  flamework-test opened it and for which project, and whether it holds the lock. Studio processes
  the proxy reaches none of are named, with the setting that is probably off.
- **`studio tools [name]`**: the MCP proxy's tools, read live (`tools/list`); with a name, its whole
  description and input schema. `--json` for both.
- **`studio call <tool> [json-args | --args-file <file>]`**: calls any of Studio's MCP tools, with
  `studio_id` filled in from `--studio` (else this project's window); a `studio_id` in the arguments
  names the window the same way and is refused the same way. A tool whose arguments have no
  `studio_id` is sent without a window only when it is known to act on none (`list_roblox_studios`,
  tried again while a new proxy joins the hub), else only with `--any-window`. Text is printed;
  images (`screen_capture`) are written to files (`--out <dir>`, by default
  `<temp>/flamework-test/captures`, outside the project) and their paths printed; `--json` prints
  the raw answer. A tool's error exits 1 with its message, without the Studio Assistant's own
  locations; a snippet that Studio's sandbox refused (Studio may run MCP code sandboxed; it did from
  2026-10-01) gets a line saying so, through `studio exec` too. `studio call <tool> --help` is
  `studio tools <tool>`. So an agent without Studio's MCP server in its own harness can use every
  tool.
- **lune is given a timeout:** `lune --version` one minute, the patch five. A lune that hangs is
  stopped, and the run fails saying so, rather than holding the run (and, between two projects, the
  Studio lock) for as long as the CLI lives.
- **`studio lock` and `studio unlock`.** `studio lock` names the holder (project, command, since,
  last use, when its hold runs out, and each of its windows: place, Studio PID, MCP id), whether its
  command and each window's Studio process still run, and whether the lock is live, expired or
  stale; `--check-window` also asks the MCP proxy whether each window is on it, which is not done
  unasked, since starting a proxy joins the hub other clients share. `studio unlock` frees a stale
  or expired lock, closing an expired window; a live one is refused, naming the holder and when its
  hold runs out, unless `--force`, which closes that window (flamework-test's only).
- **Concurrent tests, opt-in.** `test.concurrent(name, body)` registers a test that may run
  alongside others, and `defineTests(name, { concurrent: true }, body)` makes every test that body
  registers concurrent (`defineTests(name, body)` is unchanged). Tests start in the order they were
  declared (a `--sections` list naming a section's tests in another order runs them in its own);
  consecutive concurrent tests in a section run together, up to `testing.concurrency` at once (4 by
  default; `RunOptions.concurrency` and `flamework-test --concurrency` override it for a run, and 1
  runs every test alone). A plain test is a barrier: it waits for the tests before it, runs alone,
  and the ones after it wait for it, as does the end of a section. A test marked with `test.skip`
  holds nothing up. Each test keeps its own timeout, scratch folder, `defer` order and `afterEach`
  hooks: one that fails fails alone, and one that overruns holds up only its own slot, until its
  timeout. `PASS`, `FAIL` and `SKIP` lines print as each test ends; the result keeps the tests in
  the order they started (declaration order, or a filter's), marks a concurrent test's result
  `concurrent: true`, and carries the run's limit as `concurrency`.
- **The test's context, `t`,** passed to every test body and `beforeEach` and `afterEach` hook:
  `t.name`, `t.section`, `t.concurrent`, and `t.defer`, `t.scratch` and `t.skip`, bound to that
  test, so they work from any thread it starts and raise once it is over. `defer`, `scratch` and
  `skip` work as before in a plain test, and raise in a concurrent one (whatever the limit), naming
  the context's: the runner cannot tell which test a thread belongs to. Exported types
  `TestContext`, `TestHook` and `SectionOptions`, and `DEFAULT_CONCURRENCY`.
- **`flamework-test --concurrency <n>`** (`test`, `studio run`, `cloud run`, `cloud test`): sent to
  the place as the run's `concurrency` option, a whole number, 1 or more, checked before anything
  opens. `--list` marks concurrent tests and counts them with the run's limit; the summaries and
  `--json` keep the order the tests started in. Against a place built before concurrent tests,
  which ignores the option, the summary says so (on stderr with `--json`); an older CLI against a
  newer place reads its results as before. A run that does not answer in time names the last test
  that reported, and adds that among concurrent tests the hanging one may be any that has not
  reported. It leaves that out only where the CLI knows none were in flight: under
  `--concurrency 1`, or for a realm after one that answered from a place before concurrent tests,
  or with a concurrency of 1 (the place's own `testing.concurrency`). Before any realm of the run
  has answered, it cannot know the place, and adds it.
- **`flamework-test test --parallel [n]`**: a run of several Rojo projects (`--project`,
  `ROJO_PROJECT`) runs up to n of their Studio windows side by side (`--parallel` alone: 2), in
  project order, a project starting as another's window closes; this repository's four projects took
  about 5 min rather than 7 min 20 s. At most 4 at once, and no more than there are projects (each
  window takes about 3 GB with its play session); also `FLAMEWORK_TEST_PARALLEL` and
  `testing.parallel`, after the flag, checked before anything opens; 1 by default. Each project's
  lines, lune's included, are printed together, in project order, as one after another prints them,
  with short progress lines on stderr for the projects waiting to print; what taking the Studio lock
  says is among the lines of the project that took it; `--json` prints the same stdout. A project
  that fails fails alone; the `projects:` line and the exit code are as ever. One run holds the
  Studio lock for all its windows, and Ctrl+C closes every one. `--keep` under several projects is
  still refused, and so is `--parallel` with `--cloud` (one testing place); the variable and the key
  are not a cloud run's.
- **Hidden windows: on Windows, `flamework-test test` opens Studio on a desktop of its own,**
  `flamework-test`, so a run never shows a window, a splash or a dialog, and never takes the focus;
  every run and project uses that one desktop, `--parallel` windows included. The launch calls
  `CreateDesktopW` and `CreateProcessW` through `bun:ffi` and returns the Studio PID as before. The
  MCP proxy reaches a hidden window as any other, and its client renders, at the same cost as a
  shown window (both at Studio's own frame-rate cap: about 1.2 cores while a play session idles, 3.1
  to 3.3 GB). Nothing on the user's desktop sees such a window, so each is found by its PID and the
  command line it was started with, its title read from the hidden desktop; it is closed by its
  process without asking, and the close of a window left from an earlier build matches a hidden one
  by its command line too. `studio lock` and `studio list` say which windows are hidden. A hidden
  window that never connects may be showing a dialog nobody can see, and the error says so, with
  `--show`. `--show` (`FLAMEWORK_TEST_SHOW`, `testing.showWindows`, after the flag; refused with
  `--cloud`, whose run reads neither) opens the windows where they are seen. `test --keep` leaves
  its window hidden, where `studio exec`, `call screen_capture` and `close` reach it. `studio open`
  always shows its window. Anywhere but Windows nothing is hidden.

#### Changed

- **A window that will not close keeps its place among a run's windows.** It is still open, so a run
  of several projects opens no other in its stead: no more windows are open at once than the run
  opens (one, or `--parallel`'s n), and the projects left that would need another are not run, each
  failing with `not run: the Studio window of <project> would not close`. Before, the next project
  opened its window beside the one that would not close.
- **Commands that change a window act only on the one flamework-test opened for this project**
  (`close`, `play`, `stop`, `exec`, `run`, `call`), compared by the project directory the lock
  records: the nearest folder holding a `flamework.config.json`, else the nearest holding a
  `package.json`, else where the command runs. The window is known by its MCP id and the place it
  was launched on, so an id the proxy has since given another window is not taken for it.
  `--any-window` acts on another. The refusal comes before any call to that window, names it and
  the flag, and says to ask the user before using the flag on a window they have open. This
  project's window is refused too while a command of this project run by another process (`test`,
  `test --keep`, `studio open`) is running in it or between two of its windows. With none of this
  project's open, they say so instead of taking another window to refuse. `status`, `list`,
  `tools` and `lock` read, and work on any window.
- **The MCP proxy is let go of in order:** its stdin is ended first, which ends an MCP stdio server,
  and its process only after two seconds if it has not exited, so that it can leave the hub other
  clients' proxies share.
- **The messages for Studio's "MCP server" setting are written for an agent.** A window
  flamework-test launched that never shows up on the proxy, and Studio running with no window on the
  proxy, both say the setting is probably off, to ask the user to turn it on in Studio's Assistant
  settings, and to retry. `StudioMCP.exe` not found says what the file is, where it was looked for,
  and to install Studio or set `STUDIO_MCP_EXE`.

### transformer

#### Added

- **Versioned serializers** (see core): `Flamework.createSerializer<T>({ version })` reads the
  version when the project builds, from an object literal whose `version` has one number for its
  type (a literal, a `const`, an enum member), a whole one from 0 to 255; anything else is a build
  error that says why. The generated `serialize` writes the version and the layout hash ahead of
  the value, and `deserialize` checks them first. The hash is the first four bytes of the SHA-256 of
  a description of the layout's bytes: the text networking compares members by, without the checks
  and blob types that change no byte. It follows from the types alone, as every order on the wire
  does. A call without options emits exactly what it did before.
- `testing.lockTimeout` and `testing.lockHold` in `flamework.config.json`'s schema: the Studio
  lock's wait (seconds) and hold (minutes), read by `flamework-test` alone and left out of the
  place's config, as `failOnSkip` and `keepAwake` are.
- `testing.concurrency` in `flamework.config.json`'s schema: the most concurrent tests that run at
  once, a whole number, 1 or more (4 by default). A key of the place's, compiled into
  `include/flamework/config.json` as `timeout` is.
- `testing.parallel` in `flamework.config.json`'s schema: how many Rojo projects' Studio windows
  `flamework-test test` runs side by side, a whole number, 1 or more (1 by default), read by
  `flamework-test` alone and left out of the place's config, as `lockTimeout` is.
- `testing.showWindows` in `flamework.config.json`'s schema: `flamework-test test` opens its Studio
  windows where they are seen rather than on a hidden desktop (false by default), read by
  `flamework-test` alone and left out of the place's config, as `keepAwake` is.
- **A build-time self-check of the generated serializer code.** A file whose code calls a field of
  its `codec` table that it never defines stops the build, naming the type (`Flamework's generated
  code for the type 'Pair' calls 'codec.w_Pair', which this file never defines.`), where the call
  would have failed at runtime as a call of nil. TypeScript does not see it: the table has an index
  signature.

#### Fixed

- **A field keyed by a number is read, written, decoded and checked at that number, as roblox-ts
  keys it.** roblox-ts compiles `{ 10: v }`, `{ [-1]: v }`, `{ [Level.High]: v }` and `v[10]` with
  the number as the key, and only `{ "10": v }` with the string, but the generated code keyed every
  property by its name as a string (`v["10"]`). In every 2.0.0 alpha so far, for an object type with
  such a field (`{ 10: V }`, `Record<10 | 2, V>`, `Record<1 | -1, V>`, `Record<"" | 5, V>`,
  `Record<NumericEnum, V>`, and `Partial`, `Pick`, `Omit` or `Readonly` of them),
  `Flamework.createSerializer` and the packed networking calls wrote a required one wrong (raising
  `attempt to get length of a nil value`, or writing a boolean as `false`), dropped an optional one,
  and decoded a table with string keys, which the game's `v[10]` never finds; a guard
  (`Flamework.createGuard`, networking's checks of arguments and results) checked `value["10"]`, so
  it refused a value with the required field and never checked an optional one; and a user macro's
  `Modding.Emit<{ 10: ... }>` table had the key `"10"`. The key now follows the type's declaration,
  as `keyof` does: a numeric literal, a computed number or numeric enum member, or a mapped type's
  number key is a number, and a key written as a string stays a string. A component's attributes
  keep their string names, as the engine stores them. The bytes on the wire are unchanged, since
  keys are never written: a buffer stored earlier still decodes, into number keys now. A check's
  message names such a field `value[10]`, and a networking call through a union of a member typed
  `{ 10: V }` and one typed `{ "10": V }` is refused, as the two key the field differently, and so
  is one through members typed `{ 1e999: V }` and `{ [-1e999]: V }`.
- **A function declared under one name in both directions packs each side's results as that side
  declares them.** Since 2.0.0-alpha.5, with `networking.serialization` on or for a `Serialized`
  member, `serverFunctions.both.setCallback(...)` packed its result as the client's `both` (the
  function the server invokes) declares it, and `clientFunctions.both.setCallback(...)` as the
  server's, while each caller decodes the result with the declaration it invokes. Wherever the two
  declarations differ, the caller read the result wrong or dropped it as malformed: a union spelled
  the other way round (`string | number` against `number | string`, where 2.5 or a string crossed
  under the other's tag), an object type's fields in another order, or another type altogether,
  which could also fail in the callback's realm as it was packed (`attempt to get length of a
  number value`). Each side's markers decided for both, too: with the switch off, a name declared
  `Serialized` one way and plain the other packed the plain side's requests and results, which its
  peer, decoding nothing, refused; with the switch on, a name declared `Raw` one way and plain the
  other did not compile where the Raw side's callback was set (TS2551, `Property '_setCallback' does
  not exist`); and a `setCallback` through a union of members (a conditional, a helper) compared the
  other direction's result with the others', refusing members laid out alike and packing ones laid
  out differently.
  Each call now reads only its own side's declaration: a send its sender's, `setCallback` its
  receiver's. Events, and names declared in one direction, were not affected, and nothing changes
  for them with any release of networking: a sender of 2.0.0-alpha.3 or earlier, which carries no
  declaration of its own, packs as a plain member, as before. The networking types are unchanged.
- **A watcher's rebuild on a roblox-ts newer than 3.0.0 no longer emits serializer code that uses
  `codec`, `vsize`, `vwrite` and `vread` without declaring them** (TS2304), nor crashes the watcher
  in `ts.copyComments`. Such a roblox-ts (`3.0.0-dev`, from master) hands a rebuild the same
  `SourceFile` for a file whose text did not change, and the serializer's generator, kept per
  `SourceFile`, took the earlier rebuild's table and helpers for emitted. Generators, `NodeMetadata`
  and the decorator cache are kept per transform pass now. roblox-ts 3.0.0 makes new `SourceFile`s
  for every rebuild and was not affected.
- **A sender and its receiver no longer disagree on a layout after a partial rebuild.** A literal
  union's indices, the fields of a mapped type over a union of keys and the members of a union
  nothing spells out followed TypeScript's internal type ids, which follow whatever the checker
  happened to create first in a compilation. A watcher's rebuild, or an incremental build, that
  recompiles a call site without the files that decode it could then send `"rare"` as the index
  its receiver reads as `"common"`, or swap the fields of a `Record<"speed" | "power", number>`. On
  roblox-ts 3.0.0 a `const STARTER: Gear = { id: "starter", rarity: "rare" }` added to the call
  site's file was enough.
  See the upgrade notes.
- **A call whose target may be several packed members is refused when their argument lists (for
  `setCallback`, their results) are not laid out and checked alike,** naming two of them, such as
  `a(x: string | number)` and a `Serialized` `b(x: number | string)`: one TypeScript type, but each
  member's receiver numbers the union as its own declaration spells it. Such a call used to be packed
  as whichever member TypeScript listed first, since the types were assignable both ways, and the
  other member's receiver read the tags wrong. The layouts and their checks are what is compared
  now, so members laid out and checked alike are packed together even when their types differ
  (`number & { unit?: "meters" }` against `number & { unit?: "seconds" }`, both eight bytes). The
  comparison is stricter than the bytes: a `Serialization.u8` and a `Serialization.Implicit.u8`, one
  byte either way but by default checked only as the second, are refused.
- **The same check now sees a call through a conditional, a helper's inferred return type or a
  variable inferred from one over two members whose types differ only in how a union is spelled, or
  in the order of an object type's fields,** such as plain `a(x: string | number)` and
  `b(x: number | string)`. TypeScript took such members for one type and kept only one of them, so
  the call was packed as that one and the other member's receiver read it wrong; each member's
  handler type now carries its name (see networking), so the call is refused, and packed as before
  where the layouts agree. Members of two networks with the same names, namespace paths included,
  and the same types are still one type, which the build cannot see (guide 06, Caveats).
- A type whose hoisted functions fail to build is no longer left recorded, half built, for the file's
  next value to call, and the varint and check helpers count as there only once they are built. A
  build that met this already failed with the type's error.
- What a file's failed last statement hoisted no longer lands at the top of the next file
  transformed. Only `--writeTransformedFiles` showed it, on a build that failed anyway.

### networking

#### Changed

- **Each sender and function receiver type carries its member's name,** after its namespaces' names
  (`"setA"`, `"items.setA"`), in a hidden field that is never set (`_flamework_member`), from a new
  last type argument of the event senders and of the function senders and receivers. Two members
  whose types TypeScript took for one, such as `a(x: string | number)` and `b(x: number | string)`,
  now stay apart in a conditional, a helper's inferred return type or a variable inferred from one,
  so the transformer checks a call through one (see transformer, Fixed). Nothing changes at runtime
  or on the wire, and a call on one member compiles as before. The type argument defaults to
  `string`, so a sender type written by hand without it, such as `ClientSender<[number]>`, still
  takes the sender of any member packed as it says (a `Serialized` member's needs its packing
  argument, as before). A place typed as one member's sender (a variable, parameter, field or
  collection) no longer takes another member's; see the upgrade notes.

## 2026-10-02: core, networking and testing 2.0.0-alpha.6; transformer 2.0.0-alpha.7

Unchanged in this release: components 2.0.0-alpha.5 and transformer-plugin 2.0.0-alpha.3.

### Upgrade notes

- **Rebuild a place you test in Studio with testing alpha.6.** Since 2026-10-01 Roblox runs the
  Luau of Studio's MCP server sandboxed, and sandboxed code may only invoke a Sandboxed bindable,
  which the test host of a place built with alpha.5 or earlier is not: every Studio run of
  `flamework-test` failed with `cannot invoke 'FlameworkTests'`. A place built with alpha.6 makes
  it Sandboxed. Against an older build, the new CLI marks the bindable itself before invoking it,
  for as long as Studio allows that, and says to rebuild when it cannot.
- **Skips are counted apart from passes.** A test that calls the new `skip(reason)`, or is
  registered with `test.skip`, counts in `skipped`, not in `passed` (`RunResult.passed`,
  `SectionResult.passed`), and keeps `ok` true; a test that returns early still counts as passed.
  The `[FWTEST]` SUMMARY line reads `N passed, M failed, K skipped (…ms)`, where it read
  `N passed, M failed (…ms)`, and so do `flamework-test`'s section and realm summaries: anything
  that parses them, or reads `passed` as the tests that did not fail, takes `skipped` in.
- **`test` is a callable table**, since it carries `test.skip`. Calling it is unchanged; where only
  a function will do (`task.spawn(test, ...)`, `coroutine.wrap`), wrap it in one.
- **Transformer errors are labelled `@flamework-experimental/transformer`**
  (`error TS @flamework-experimental/transformer:`, was `@flamework-experimental/core`): a script
  that matches on the old label needs the new one.
- **A full build no longer reads the project's own `flamework.build`.** It only ever replaced it,
  so one cut short or holding a merge conflict is written anew instead of stopping the build. An
  incremental build still reads it, and stops on a broken one with a message saying what to do.
- **The new settings need transformer alpha.7.** `serialization.checks.types`,
  `testing.failOnSkip` and `testing.keepAwake` are in its schema; alpha.6 refuses a
  `flamework.config.json` with a key it does not know, so upgrade the transformer with the runtime
  packages.
- **A packed message with no Instance or blob in it leaves the empty list out.** An event sends
  `(payload)` instead of `(payload, {})`, and a function's request and result likewise. Both realms
  are built together and Flamework reads a missing list as empty, so nothing is needed; code of
  your own that reads a packed member's remote directly (a remote spy, a test counting arguments)
  sees one argument fewer.
- **Union members told apart by an enum item are tried in their written order**, and no longer
  warned about as members a value cannot tell apart. Each value is still written under its own
  member's tag, so nothing changes on the wire.

### core

#### Changed

- `provider ID was registered more than once` names both registrations, one per line below the
  id: what each is (`registerClassProvider(Shop)`, `registerProvider({ type: "function" })`,
  `provideInstance(value: Metrics)`, `class Shop, found by registerProviders("src/server")`), the
  module builder or the plugin, by name, that made it, the script and line that made it
  (`ServerScriptService.TS.main:12`; core's own frames are skipped), and its own scope
  conditions. A hint follows: for an id of `@rbxts/compiler-types` (`Set`, `Map`, `Array`, ...) it
  says that an id ignores type arguments, so `Set<A>` and `Set<B>` share one, and how to give one a
  type or an id of its own; otherwise it fits the two registrations (overlapping folders, a class
  registered twice, a value provided twice, two scoped registrations both kept). The line is taken
  with `debug.info` once per registration, at startup.

### transformer

#### Added

- `serialization.checks.types` (off by default): every value written at a packed call site or by
  `Flamework.createSerializer`'s `serialize` is tested to be of its declared type first. One that is
  not raises `[Flamework] number expected, got string, at 'move' [0].pos.x` instead of the buffer
  library's error with no field name; literals and enum items show the value
  (`Enum.Material.Plastic expected, got Enum.Material.Wood`). It follows `mode` and `side`. Under
  `"warn"` a wrong type still raises, except a value declared `boolean`, which is warned about and
  written as whether it is truthy. With it on, each field's write gets a block of its own, so a
  type at Luau's 200-local limit still loads. Off, the generated code is unchanged.

#### Fixed

- A union with a struct the Roblox API declares (`GroupInfo | number`) no longer fails the build
  with TS2345 at `typeIs(v, "GroupInfo")`: the member takes any value, as the type does alone, and
  is tried last.
- Union members told apart by an enum item (`{ key: Enum.KeyCode.A; … } | { key: Enum.KeyCode.B; … }`)
  are no longer warned about as members a value cannot tell apart, nor tried out of their written
  order. The union warning names an item as `Enum.KeyCode.A`, not `#212`.
- A literal empty list passed as a packed argument (`fire([])`, `invoke(player, [])`,
  `except([], [])`) no longer fails a strict build with TS7034/TS7005: it is bound as `never[]`,
  and so is an empty players list, which was bound with its parameter's type.
- A `flamework.build` that cannot be used no longer ends the build with a stack trace. An
  incremental build, a watcher's rebuild, or a package's file that is cut short, empty, not JSON or
  of the wrong shape stops the build with a message naming the file, what is wrong with it and what
  to do. A full build no longer reads the project's own `flamework.build`, which it only replaced,
  so one cut short or holding a merge conflict is simply written anew.
- Mistakes in the project's Flamework configuration stop the build with their message and no stack
  trace: a `flamework.config.json` that does not parse or validate, an unset variable, a value that
  does not convert, a `$` hash prefix in a game, and, on the tsconfig plugin entry, an option other
  than `transform` and `configFile`, or a `configFile` that is not a string or names no file.

#### Changed

- Transformer errors are labelled `error TS @flamework-experimental/transformer:` (was
  `error TS @flamework-experimental/core:`).

### networking

#### Changed

- A packed member (`networking.serialization`, or `Networking.Serialized*`) no longer sends an
  empty blob list. When the argument types can hold an Instance or another blob but the values sent
  hold none (an optional Instance left out, an empty `defined[]`), the event, the function request
  and the function's result carry the buffer alone (an event sends `(payload)` instead of
  `(payload, {})`; a request `(id, payload)`, a result `(id, true, payload)`), which saves the two
  bytes the empty table cost on every such message. Receivers already read a missing list as
  empty, and `Flamework.createSerializer`'s `serialize` still returns the list.

### testing

#### Added

- `skip(reason)`, called in a test's body or a `beforeEach`, stops the test and reports it as
  skipped with the reason: for what rules a test out only at run time (the realm, the project, a
  display that is asleep). `defer` callbacks and `afterEach` hooks still run, and one that raises
  fails the test. A `pcall` in the test that catches skip()'s error does not undo the skip. Calling
  it outside a running test, or from cleanup, is an error. Call it from the test's own flow: a
  thread that outlives its test and calls it marks whichever test is running then.
- `test.skip(name, body)` registers a test that is reported as skipped without running (reason
  "marked with test.skip"). It is listed and selected by filters like any other test.
- `TestResult.status` (`"passed" | "failed" | "skipped"`) and `skipReason`, a `skipped` count on
  `SectionResult` and `RunResult`, and the types `TestStatus` and `TestFunction`. A skip keeps `ok`
  true and leaves `RunResult.ok` alone.
- A `[FWTEST] <realm> <section>/<test>: SKIP (Nms): <reason>` line per skipped test.
- `flamework-test` shows skips: each realm's summary counts them and lists each skipped test with
  its reason, in Studio and cloud runs; a multi-project run's last line counts each project's
  skips, and `--list` marks `test.skip` entries.
- `--fail-on-skip` (or `FAIL_ON_SKIP`, `testing.failOnSkip`) on `test`, `studio run`, `cloud run`
  and `cloud test` makes any skip fail the run, and a section with a skip heads `FAIL`. With
  `--json`, which prints the place's result as it is (its `ok` counts no skip as a failure), one
  line on stderr, outside the JSON, says the skips failed the run. A place built with
  2.0.0-alpha.5 or earlier passes it, with a note in the summary (none under `--json`).
- `--keep-awake` (or `KEEP_AWAKE`, `testing.keepAwake`) on `test` and `studio run` asks Windows to
  keep the display on from the start of the run to its end: RenderStepped stops while the display
  sleeps, which fails `onRender` tests in unattended runs. Off by default; it changes no power
  setting, and is released at the end, on a failure and on Ctrl+C (and by Windows when the process
  exits). Other systems accept the flag and do nothing; `--cloud` refuses it. `testing.failOnSkip`
  and `testing.keepAwake` are read by the CLI only and are not compiled into the place.

#### Fixed

- `flamework-test`'s report of a run that hangs names the last test that reported even when its
  name has spaces (it said no test had reported), and counts SKIP lines.
- `flamework-test` runs a place's tests in Studio again. Since 2026-10-01, Studio runs the Luau of
  its MCP server (and its Assistant) sandboxed, and a sandboxed thread may only invoke a bindable
  that is Sandboxed itself, so every run failed with `cannot invoke 'FlameworkTests' since
  'FlameworkTests' has additional values for the Capabilities property`. The test host now makes
  `Workspace.FlameworkTests` Sandboxed with no capabilities; its callback keeps the host's own, so
  the tests run as before. For a place built with 2.0.0-alpha.5 or earlier, the CLI marks the
  bindable itself before invoking it, for as long as Studio allows that; when it cannot, the run
  says under the error to rebuild the place with this version.
- `flamework-test`: Ctrl+C (and Ctrl+Break) no longer leaves the Studio window it opened, its play
  session, the window-name claim in `%TEMP%\flamework-test`, the patch's temp folder or its child
  processes behind. The run stops waiting, cleans up through its normal end-of-run steps (`--keep`
  keeps the window and session; a session Studio is still starting is stopped once the start has
  finished) and ends on one line saying what it cleaned up and what it left. The CLI's own process
  exits 130 (149 for Ctrl+Break); through the bin the shell gets the shim's status at once and the
  cleanup's lines follow the prompt. A second Ctrl+C exits at once, naming what may be left. A cloud
  task already created runs on (Open Cloud cannot cancel one), and the line names it. A window that
  had already closed is named so, and a stop Studio keeps refusing gives up after about 40 seconds.

#### Changed

- `flamework-test` starts the MCP proxy and its PowerShell window scripts hidden in consoles of
  their own, and no longer blocks while closing or listing Studio windows.
- A run's `passed` counts passes alone (a skip is counted in `skipped`), and the `[FWTEST]` SUMMARY
  line and `flamework-test`'s section and realm summaries read `N passed, M failed, K skipped`,
  where they read `N passed, M failed`.

### Docs

- Guide 06, size on the wire: corrected. Roblox compresses only the `buffer` values a remote
  carries, each on its own; tables, strings, numbers and datatypes go out as they are. The alpha.4
  and alpha.5 guides said it compressed everything a remote carries.
- Guide 07, Serializers: rewritten for the current serializer (what `createSerializer` returns, the
  per-file `codec` table, what `deserialize` checks and what it does not).
- Guides 05, 06 and 12: the Rojo step matches the one-line mapping of the whole scope.
- The docs index describes guides 6, 7 and 9 as they are now.
- The package READMEs no longer carry the root README's paragraph for contributors, and the testing
  README's links point at GitHub, so they work on npm.

## 2026-10-01: core, components, networking and testing 2.0.0-alpha.5; transformer 2.0.0-alpha.6

### Upgrade notes

- **An optional brand of your own now selects its width.** `number & { __brand?: "u16" }` was
  written as an f64 without a word. It is now written at its width and checked like
  `Serialization.Implicit.u16`, which by default raises for a value that does not fit. A buffer
  `Flamework.createSerializer` wrote for such a type with an earlier release no longer reads.
  Brands of your own that share one property (`__brand?: "u8"` and `__brand?: "u16"`) do not mix
  with each other; give each width a property of its own, as `Serialization.Implicit` does. A brand
  of your own on `__brand`, strict or optional, is not a subtype of its `Serialization.Implicit`
  twin: the two inferred together (`[own, implicit]`) are a union, which
  `Flamework.createSerializer<typeof value>()` writes with a tag ahead of each value, and a generic
  `T` or a `Map` literal given both does not compile. Give the brand the twin's property too
  (`_flamework_u16?: "u16"`), or use the `Serialization` types.
- **A type that names two widths fails the build.** `number & { a: "u8"; b: "u16" }`, or
  `Serialization.u8 & Serialization.u16`, was written at whichever width the transformer found
  first (here a u8), without a word. It is now a build error naming the type and both widths: keep
  the width you mean. The same width named twice (`Serialization.u16 &
  Serialization.Implicit.u16`) is still that width.
- **A packed array is written by index, and a hole in it is refused.** Before, the count was
  `#array` but every nil was skipped: elements of a fixed size arrived one place early, with a zero
  (nil for a blob) in the last place, and elements whose size varies made a malformed payload the
  receiver dropped. An element type that takes nil (`Array<T | undefined>`, `unknown[]`) now writes
  the hole in its place; one that takes none raises at the sender, whatever `serialization.checks`
  says: `[Flamework] the array has no value at 'place' [0][2]`. A tuple's rest element works the
  same way.

### core

#### Added

- `Serialization.Implicit`: a twin of each of the 14 widths (`Implicit.u8` … `Implicit.buffer32`).
  It takes a plain value with no cast, is written exactly as its strict twin, and is checked where it
  is written. Implicit widths behave like plain numbers, strings and buffers: they mix with each
  other and take any strict width of their kind (an `Implicit.u8` goes into an `Implicit.u16` and
  back, and a strict `u32` goes into either), and a value is checked at the width it is written as.
  Like a plain value, an implicit one goes into a strict width only through a cast.

#### Changed

- Each width's brand is an optional property of its own (`_flamework_u16?: "u16"`), which each
  strict width carries next to its `__brand` as well: a strict value and an implicit one inferred
  together (`[strict, implicit]`, `flag ? strict : implicit`, one generic `T`) are the implicit
  twin, as a plain `number` and an implicit one are `number`. Hovers and `Modding.Target.Text` of
  an intersection that spells a strict width out show the extra property, and a macro reading the
  brand object's fields sees one more optional field.

### components, networking, testing

- Version only (no changes).

### transformer

#### Added

- `serialization.checks` in flamework.config.json: `category` (`"implicit"`, the default; `"all"`;
  `"none"`), `mode` (`"assert"`, the default, or `"warn"`, which writes the value anyway) and
  `side` (`"both"`, `"server"` or `"client"`). A value that does not fit is reported with its
  width, value and place: `[Flamework] u16 cannot hold 70000, at Tile.x` or `'place' [0].x`. Every
  generated write is covered: call sites, callback results, `Flamework.createSerializer` and the
  shared `codec` writers. A string or buffer longer than its length prefix is refused as it always
  was, under `warn` and `none` too. A failure calls one helper per file, kept in the file's `codec`
  table; a file without that table gets it, which is one local at the top of the file. With the
  defaults, a program without an implicit width compiles as before.

#### Changed

- An enum option given another value lists the allowed ones (`must be equal to one of the allowed
  values: "implicit", "all", "none"`).
- A declaration that hides a global the generated code cannot reach another way is now a build error
  naming the global and the declaration, instead of a TypeScript error in generated code or a silent
  call of the project's own value. This covers `typeIs`, the `Array`/`Map`/`Set` constructors and
  `Enum` at a call site, `buffer` declared at the top of the module, a module-level `warn` under
  `mode: "warn"`, and a hidden `globalThis`.
- A type that names two different widths (`Serialization.u16 & Serialization.Implicit.u8`,
  `number & { a: "u8"; b: "u16" }`, two implicit widths, or a brand of your own next to one) is a
  build error naming the type, as written where the serializer reaches its declaration
  (`'Serialization.u8 & Serialization.u16' names two widths, u8 and u16`, for a type TypeScript
  prints as `never`); before, the first brand found was used (see the upgrade notes). The same
  width named twice is that width, strict when any of its brands is required.

#### Fixed

- An optional brand was written as an f64 (see the upgrade notes).
- A networking argument typed `Serialization.buffer16` or `buffer32` was rejected by the receiving
  guard every time.
- TS2352 in generated code for a readonly tuple or an object with an index signature packed at a
  call site ("Conversion of type 'GridCoord' to type 'unknown[]' may be a mistake").
- A local named `buffer` around a send (`for (const [player, buffer, blobs] of …)`) broke the
  generated code (TS2339). The code now reaches the global through a module-level alias.
- A send inside `catch (error)` or `catch (math)` did not compile when its code called them
  (TS18046): unions, literals, fixed-length strings, decoders, `f32` union members and tuple rest
  counts. `math` now goes through an alias, and `error` is raised as `assert(false, message)`,
  with the same message from the same line.
- A project's own type named after a global type the generated code names (`Map`, `Set`,
  `defined`, `buffer`, `EnumItem`, `LuaTuple`, `CFrame`, the datatypes) took its place in that
  code; it now names the global through `globalThis`. A project's own `Record` or `Callback` type
  is no longer in the way.
- Field or type names no local can have (`arguments`, `eval`, `class`, `end`, `1st`) broke the
  generated code (TS1215, TS1389, syntax errors). Such a local is now `v_arguments`, and a
  deduplicated guard named after a global type no longer hides it.
- An array rest parameter (`many(...values: number[])`) could not be packed ("more arguments than
  the list has elements"). It is now sent as a count and the values, with any number of arguments,
  spread or not.
- An array with a hole was sent without it (see the upgrade notes).
- A brand literal named like an `Object.prototype` member (`toString`, `constructor`, `valueOf`,
  `hasOwnProperty`, …) was taken for a string width, in every published release: on a string or a
  buffer (`string & { __brand: "toString" }`) it crashed the build ("Cannot read properties of
  undefined (reading 'kind')"), and next to a number's brand it hid it
  (`number & { kind: "toString"; __brand: "u16" }` went out as an f64).
- A width literal of another kind no longer hides the width next to it: a number's brand is read
  among the number widths only, and likewise for strings and buffers.
  `number & { a: "u8_string"; b: "u16" }` was an f64 and is a u16;
  `string & { a: "u8"; b: "u16_string" }` had a varint length and is a string16.
- A second serializer error in one file listed the first error's "Reached through" chain ahead of
  its own.

## 2026-09-29: core, components, networking and testing 2.0.0-alpha.4; transformer 2.0.0-alpha.5; transformer-plugin 2.0.0-alpha.3

### Upgrade notes

- **A union with `number` has a new tag for whole numbers.** In such a union, a value from 0 to
  2^35 - 1 is written as a varint under a tag after the members. Both realms are built together, so
  remotes need nothing. A buffer that `Flamework.createSerializer` writes in this release raises
  "malformed payload" when an older build reads it. Buffers written by earlier releases still read.

### core

#### Added

- `requireModules("src/server/commands")`, a built-in macro for v1's `Flamework.addPaths` on a folder
  of modules that do their work as they load, such as commands that register themselves with a
  library. It requires every ModuleScript at and under the folder, in tree order, and returns what
  they export, leaving out the ones that export nothing; each module runs once, however often it is
  required. It takes the same source paths as `registerProviders` and works in any module of a game.
  A folder inside a registered folder needs no call: registration already requires every
  ModuleScript under it. A folder missing from the place raises
  `requireModules("..."): the folder is not in the place`, naming the part of the path that is
  missing, after waiting five seconds once the place has loaded; a folder of the other realm (a
  server folder on a client, a client folder on the server) raises at once and says which realm to
  call it from.
- The guide ships in the package, for the installed version: `docs/README.md` (the index) and
  `docs/guide/*.md`. Links between the pages stay relative; links to the rest of the repository
  (reference, testing docs, changelog, packages) point at GitHub. core's `prepack` makes the copy,
  so every `npm pack`, `bun pm pack` and publish carries the docs as they are. Rojo skips the
  Markdown, and a place gets two empty Folders for it, `core.docs` and `core.docs.guide`.

#### Changed

- A path registration whose folder is not there after five seconds (on a client, once the place has
  loaded) warns once per path, naming the registration and the missing child, and keeps waiting:
  `registerProviders("src/shared/components") is still waiting for its folder: the build put it at
  ReplicatedStorage/TS/components, and ReplicatedStorage.TS has no child named 'components' after 5
  seconds. ...`. `ComponentPlugin.fromPath`, `registerComponents` and a plugin's
  `registerProviders` name themselves the same way. `resolveRbxPath(path, caller?)` and
  `getClassesInPath(path, caller?)` take the call's name for macros of your own; without it the
  warning names no call.
- `requireModules("..."): the folder is not in the place` also names a misspelled path, one that
  differs in case from the folder, and an empty folder a clone does not have, as causes.

### networking

#### Added

- `Networking.Serialized<T>` (functions), `SerializedReliable<T>` and `SerializedUnreliable<T>`
  (events) pack one member into a buffer whatever `networking.serialization` says, exactly as the
  switch would: the encoding at each call site, the decoding in the handler metadata, a function's
  result after the middleware. With the switch on they change nothing on the wire.
  `Unreliable<Serialized<T>>` and `Serialized<Unreliable<T>>` are `SerializedUnreliable<T>`.
- `Networking.NetworkInfo`, the type of a middleware factory's second argument.

#### Fixed

- A call that may reach several members packed differently, through a helper that returns a member
  by name or through a conditional, was sent unpacked with no build error, so the peer dropped it. A
  function request was answered `BadRequest`, and a callback's result rejected with `InvalidResult`.
  - This happened with a `Serialized` member next to a plain one while `networking.serialization`
    was off, and with a packed member next to a `Raw` one, which also left the `Serialized` member
    unpacked with the switch on.
  - The cause: TypeScript reduced such a union to the one member type the others extend.
  - Senders and function receivers now carry how they are packed as a type argument of their own
    (the hidden `_flamework_packing`), so the union keeps each member and the transformer refuses
    the call. Members packed the same way still pack as one.
- An argument list with parameters after its rest (`(...args: [number, ...string[], boolean])`) was
  guarded as if they came before it, so a valid call with a non-empty rest was rejected. The generated guards now carry
  the parameters after the rest, and the runtime checks them against the last arguments.

### testing

#### Added

- The package ships a `default.project.json` that maps its `out` folder alone, so the CLI's sources
  it ships no longer arrive in every place as three empty Folders (`testing.cli`, `cli.src`,
  `cli.tasks`), under the whole-scope mapping and the per-package one alike.

#### Changed

- `flamework-test test` judges `--sections` across the realms it runs: an entry only one realm has
  no longer fails the other (`not among the client's sections: coin`), and an entry no realm has
  fails every realm and the run (`MISS matched nothing in any realm: coins`). Each realm's summary
  is printed once every realm has answered, so none says PASS for a run that then fails on its
  filter. With `--realm`, the one realm judges alone, as before.
- A realm whose call fails, such as a place without the test host, no longer stops the run: the
  other realm still runs, as the README always said. The error is printed as the snippet raised it
  (`the server's run failed: Workspace.FlameworkTests did not appear within 30 seconds: ...`),
  without the Studio Assistant's own locations in front of it; `studio exec` prints errors the same
  way.
- The window a run opened is closed by ending its Studio process at once. Asking never closed it:
  Studio marks a place file it opens as changed as soon as it has loaded it, so the ask only raised
  its save prompt, and every run waited ten seconds and printed `did not close when asked`. A window
  the run did not open (one left from an earlier build) is still asked first. Studio's lock file
  beside the place (`place.rbxl.lock`), which an ended Studio cannot remove, is removed when it names
  the process that was ended.
- A patch's plan and its Lune task go to a folder of the system's temp directory made for that patch
  alone and removed when it is done, instead of the game's `build/`: two patches started together in
  one folder read each other's plan, and applied the wrong project's properties without a word.
  What the CLI still writes into the project: the places it makes beside the build, and
  `build/version.json` from `cloud publish` (and so `cloud test` and `test --cloud`).
- `studio close`, `status`, `play`, `stop`, `exec` and `run` no longer demand the testing universe
  and place ids when the window is named with `--studio`, or is the only one with a local place file
  open.

### transformer, transformer-plugin

#### Added

- Each package ships a `default.project.json` that maps it to an empty Folder, so a game can map the
  whole `node_modules/@flamework-experimental` folder in one line
  (`"@flamework-experimental": { "$path": "node_modules/@flamework-experimental" }`): the
  transformer's three JSON schemas no longer arrive in the place as ModuleScripts. With an older
  transformer, keep mapping the runtime packages by name.

### transformer

#### Added

- A build warning when a union has members a value cannot tell apart: two members that could each
  take part of the other's values, such as two patches whose fields are all optional. It is given
  once per union type and file, where the union is first written, in the empty-glob warning's form,
  and names the union and the members. A union spelled through another alias or a generic is warned
  again. A value that fits both may be written as the first of them in the warning's order, without
  the parts only the others declare.
- A build warning at every path macro whose path the place will not have, or will have with no
  module in it (`registerProviders`, `ComponentPlugin.fromPath`, `registerComponents`,
  `requireModules`, a plugin's `registerProviders` and a game's own `Modding.Intrinsic<"path">`
  macros). Such a path compiled all the same, and the call waited for it at runtime with only the
  engine's "Infinite yield possible" to go on. The warning names the file, the line, the call and the
  path: `src/server/main.server.ts:6:3 - registerProviders("src/shared/nothing-here"): there is no
  such file or folder, so the place will not have it, and the call waits for it at runtime`, or, for
  `requireModules`, that the call raises after waiting five seconds. It is judged the way Rojo builds
  the place: from the deepest `$path` of the project that covers the path (a `$path` nested inside an
  out-mapped folder included), by the sources for a folder inside `out`, with names matched exactly
  below the `$path`, so a path that differs from the folder only in case is caught too and the
  warning gives the name on disk. A folder whose files are none of the modules Rojo makes (`.ts`,
  `.tsx`, `.lua`, `.luau`, `.json`, `.toml`, `.yaml`, `.yml`, model files) gets `nothing in that
  folder compiles to a module`: it arrives in the place empty, and a clone, which has no empty
  folder, lacks it. It is judged on every build and every rebuild of a watcher, as the empty-glob
  warning is, and never fails the build.
- A build error for a networking member declared both `Raw` and `Serialized`. It names the member,
  and is given wherever the member is sent or its callback registered, and in the metadata of any
  handler of its network.
- A build error for a networking call that may reach members packed differently. That is:
  - `Serialized` with plain, while `networking.serialization` is off;
  - `Raw` with a packed member;
  - packed members whose argument lists (for `setCallback`, whose results) are not the same type.

  The error names the call.

#### Changed

- Serialization: which union member a value is written as no longer depends on the written order
  alone. The members are tried in this order:
  - Members with a test of their own go first, in written order: a type, a literal, a discriminant,
    a key only they have.
  - The members checked by a guard follow. A member whose guard would take another member's value
    and write it without part of it (a key it does not declare, at any depth) goes after that member.
    Where two would each do that to the other, the written order stands, with objects whose fields
    are all optional last, and the build warns.
  - A blob that takes anything goes last.

  The tag is still the member's written position. When the last member tried is an object or a
  collection without a test of its own, it is only checked to be a table. So a charm-sync patch no
  longer walks its guard: a small patch serializes in about 5.5 µs instead of 10.
- Serialization: a branded number member of a union (`Serialization.u16` and the other widths, and
  `varint`) only takes a number that fits its width: in range and whole for an integer width, in
  range for `f32`. Any other number goes to the next member.
- Serialization: in a union with `number`, a whole number from 0 to 2^35 - 1 is a varint under a tag
  of its own, after the members. So 3 in `string | number` takes 2 bytes instead of 9, and so do
  array indices sent as map keys. Other numbers, and a `number` outside a union, stay f64.
- Serialization: a type with no name of its own that a file's values reach more than once now gets
  size, write and read functions, as a named type does, instead of being written out at every place.
  This covers objects, unions, tuples, arrays, sets and maps: a mapped or conditional type's instance,
  an object literal type, `string[]`, `Map<string, number>`. The bytes sent are the same. A
  game's charm-sync payload went from 5,277 lines (166 KB) to 3,367 lines (108 KB).
- Serialization: the size, write and read functions of every hoisted type in a file are fields of one
  table, `codec`, instead of three locals each.
- `Could not find Rojo data for '...'` adds what the path compiles to and that no `$path` in the Rojo
  project covers it, or that no Rojo project file was found.
- `TypeScript version differs` no longer tells you to run npm: it says to pin the version roblox-ts
  uses in your devDependencies (`"typescript": "5.5.3"`). The messages of a TypeScript mismatch that
  stops the build no longer name npm or npx either.
- `Project was compiled on different version of Flamework` names the tsbuildinfo to delete
  (`Delete out/tsconfig.tsbuildinfo and build again`) instead of the out directory, which did not
  help when the tsbuildinfo lives elsewhere, with forward slashes on every platform.
  `Flamework cannot be built in a dirty environment` names the file too, and is now a message like
  the version check's rather than an uncaught error with a stack trace.
- The `hashPrefix` description in the config schema says a game needs none: every package id starts
  with its package's prefix and a colon, which none of a game's own ids starts with.

#### Fixed

- Serialization: `Partial<Crate> | None` wrote every removal as an empty patch, so the receiver kept
  what was removed. The patch, whose fields are all optional, was written ahead of charm-sync's
  removal marker. A union member written ahead of another whose values its guard accepts lost data
  the same way:
  - a list or a map taken by a patch;
  - a map's value taken by an object;
  - `{ pos: { x, y, z } }` taken by `{ pos: { x, y } }` or by a map of `{ x }`;
  - `{ a, b }` taken by `{ a }`.
- Serialization: `u16 | number` wrote 70000 as a u16, which arrived as 4464.
- Serialization: a file with more than about 66 hoisted types compiled but did not load, because it
  went past Luau's limit of 200 locals.
- Serialization: a recursive type with no name of its own, such as a conditional patch type over a
  recursive interface, overflowed the stack at build time.
- An incremental build without a `tsBuildInfoFile` reuses `flamework.build`. TypeScript builds such a
  project incrementally into its default tsbuildinfo (`tsconfig.tsbuildinfo` beside the config with
  `"rootDir": "src"`), but Flamework only looked for `tsBuildInfoFile`, took every such build for a
  clean one, and made a fresh `flamework.build`: in the `short`, `tiny` and `obfuscated` id modes, a
  recompiled file then named a class of a file left alone by a new id (`alpha@Alpha{gj}` where
  `alpha.luau` still declares `alpha@Alpha{b5}`), and the dependency never resolved. Such a build
  now also stops after a Flamework upgrade, naming the tsbuildinfo to delete, as one with
  `tsBuildInfoFile` does.
- The guard of a tuple with a rest element, such as `[number, ...string[]]`, took the rest as one more
  element (`t.strictArray`), so it refused `[1]` and `[1, "a", "b"]`: a networking parameter of that
  type dropped valid calls, and next to an object whose fields are all optional in a serialized union
  such a value was sent as `{}`. It now takes the elements before the rest, any number of rest
  elements, and the ones after it.
- A tuple with elements after its rest element (`[number, ...string[], boolean]`,
  `[...string[], boolean]`) was serialized with those elements in the rest's place, and any non-empty
  rest raised. This affected `Flamework.createSerializer` and packed networking calls. The tuple is
  now written as the elements before the rest, then a count and the rest, then the elements after it.

### core, components, networking, transformer, transformer-plugin

#### Changed

- The README each package ships points its links to files the package does not ship at GitHub, so
  they work from `node_modules` and on npm; core's link to its own `docs/README.md` stays relative.

### core, components, networking, testing, transformer, transformer-plugin

#### Changed

- Each package.json links this repository, with the package's folder, plus its homepage and issues, so
  npm shows them on the package page. core and transformer pointed at the original v1 repositories.

### Docs

- Guide 06:
  - "Opting out per event" is "Opting in and out per event": the `Serialized` markers, their nested
    forms, the conflict with `Raw`, and the same-build rule;
  - size on the wire: Roblox already compresses what a remote carries, so packing is where the size
    win is, with Studio measurements; the unreliable limit is counted after that compression;
  - where to create the handlers: one `network.ts` per realm;
  - a throttle middleware typed for any event, and its function form returning `Networking.Skip`;
  - `Networking.NetworkInfo` in a middleware's unit test;
  - a helper that returns one of several members must not mix members packed differently;
  - which encoders the output holds (the `codec` table's writers).
- Guides 01, 03, 04, 05, 07, 09, 10 and 12:
  - when components attach (after every provider's `onStart`), and a component's own cleanup
    (`override destroy()`);
  - what a game commits and what it ignores;
  - pinning TypeScript to the version roblox-ts uses, and incremental builds across Flamework
    upgrades;
  - bun and pnpm work too;
  - a game needs no `hashPrefix`;
  - lookups take a decorated superclass only;
  - path registrations that wait or warn;
  - guide 12's test setup: the test script sets the scope, never `.env`, and rebuilds without it
    afterwards.
- Internals:
  - serialization per member and the marker check;
  - union call sites and `_flamework_packing`;
  - which receivers carry `_flamework_fn`;
  - the `tuple-guards` entry for elements after a rest;
  - the path checks, build info and the testing package.
- Guide 06:
  - how the union member a value is sent as is chosen, and when the build warns;
  - branded number members;
  - whole numbers in a union with `number`;
  - which wrong values raise at the sender and which do not: numeric strings, booleans, undeclared
    keys, a table sent as a union's last member, an array with holes, and NaN in a guarded number
    field;
  - in place of "Remote wiring is deferred by one frame", what a late listener misses:
    - a reliable event only past the engine's queue limit;
    - an unreliable one sent before the first `connect`;
    - under `Immediate` signals, one arriving right behind the event whose handler makes that first
      `connect`.

### Tests

- `Serialized` members:
  - in the Lune specs, in both builds of the specs (`FLAMEWORK_SPECS_SERIALIZATION`);
  - round trips between two realms;
  - the place's `packing` sections on both realms under every project.

  The place's switch can be flipped for a run with `FLAMEWORK_SERIALIZATION=false`, and the
  transformer fixture's with `FLAMEWORK_FIXTURE_SERIALIZATION=false`.
- Union call sites, for every mix of Raw, plain and Serialized members, with the switch on and off.
- Tuples with a rest element first, last and in the middle, round-tripped through `createSerializer`
  and through networking members, as one argument and as the argument list, in both builds of the
  specs.
- Path warnings for missing, empty, types-only and wrong-case folders, and silence for valid setups:
  - nested `$path`s;
  - a prefix that differs only in case;
  - JSON-only folders.
- Late folders in Studio.
- The incremental id fix.
- The testing CLI's section filter, realm failures, window close, lock removal and per-patch temp
  folders.
- The Studio place pins what a late listener misses, in both directions and under every project:
  reliable events wait for the first connection, unreliable ones are dropped, and one more is missed
  because Flamework starts listening a moment late under `Immediate` signals.

## 2026-09-27: core, components, networking and testing 2.0.0-alpha.3; transformer 2.0.0-alpha.4; transformer-plugin 2.0.0-alpha.2

### Upgrade notes

- **Path registration takes every class a module defines, exported or not, as v1 did.** A `@Provider()`
  or `@Component()` class declared at the top level of a module under a registered folder is now
  registered even if the module does not export it. Move a decorated class that must stay out of the
  module to a folder no module registers, or into the function that uses it. `core` and `transformer`
  have to come from this release together: with an older one of either, only exported classes are found.
- **`Dependency<T>()`, `module.resolveDependency<T>()` and a provider's constructor refuse a component
  at compile time.** v1 built any decorated class on demand; v2 resolves registered providers only.
  Make such a class a `@Provider()` (`{ lazy: true }` keeps v1's "built when first asked for"), or get
  the component from `Components`.
- **A path or glob registration whose own scope condition does not hold no longer loads its
  folder.** `registerProviders(path, { activeIn })`, the glob forms, a plugin target's forms and
  `ComponentPlugin.fromPath`/`fromGlob`/`registerComponents*` return before looking the folder up,
  so the top-level code of the ModuleScripts under it no longer runs in a build where the condition
  fails. A condition on the class or the module still lets the folder load, and so does one on
  `includePlugin` around `ComponentPlugin.fromPath`/`fromGlob`/`registerComponents*`: put it on the
  registration itself.
- **Transformer options go in `flamework.config.json` only.** The tsconfig entry takes `transform`
  and `configFile`, plus the plugin loader's own keys such as `import`; any other key fails the
  build, naming the key and saying to move it to the file or to remove it. Before, an option on the
  entry won over the file, so a game with `obfuscation: true` in the file and `false` on the entry
  (as a v1 entry often had) built unobfuscated. Move every transformer option on the entry
  (`obfuscation`, `hashPrefix`, `idGenerationMode`, `salt`, `noSemanticDiagnostics`,
  `optimizations`, `plugins`) to the `transformer` section, and remove v1's `preloadIds`.
- **A game's build writes to its `flamework.config.json` once.** It adds a `$schema` line when the
  file has none, and creates the file with only that line when `tsconfig.json` is at the package
  root and there is no file. Commit the change; after that the build leaves the file alone.

### core

#### Added

- `@Provider({ loadOrder })`, v1's ordering of `onInit` and `onStart` within one ignition: lower first,
  default 1, registration order among equals. A provider's dependencies are still constructed and
  initialised before it, whatever their `loadOrder`; `onStart` follows `loadOrder` alone, each on its
  own thread up to its first yield before the next. Lazy providers ignore it, per-frame events stay
  unordered, and an imported module still ignites first. A value that is not a finite number raises
  when the class's module loads.
- Path registration (`registerProviders`, `registerProvidersGlob`, the plugin target's forms,
  `getClassesInPath`, `getClassesInGlob`) finds the classes a module defines at its top level whether
  or not it exports them, each once. Classes are tied to the ModuleScript that defines them, so this
  holds in every `idGenerationMode` and with obfuscation on. A class declared inside a function is
  found only through its module's exports.
- A failed resolution of a class that has loaded says what the class is, where it is defined and what
  to do: a component (get it from `Components`, or make it a `@Provider()`), a `@Provider()` that
  nothing in the module registers or provides, or a class that is not a provider.
- `explainLeftOut`, `leftOutRegistration` and the `LeftOutRegistration` type, beside the other
  path-registration utilities: what a plugin that registers folders under a scope condition uses to
  say why a class under a left-out folder cannot be found.

#### Changed

- `getClassesInPath` also returns the classes a module does not export: each module's classes in
  definition order, then what it exports. `requireModulesInPath` is unchanged.
- Eager providers are constructed in ascending `loadOrder`; with none set, the order is unchanged.
- A path or glob registration whose own scope condition does not hold no longer touches its folder.
  `registerProviders`, `registerProvidersGlob` and a plugin target's forms of both return before
  looking the folder up (no `WaitForChild`) or requiring anything under it. The active scopes are the
  compiled `scopes.active`, so this leaves out exactly what ignition would have left out. A build can
  now drop such a folder from the place: a release build without its `Tests` folders, registered
  under `activeIn: ["testing"]` as the testing guide sets them up, no longer waits for them forever.
  The registration is recorded, and a lookup that misses a class under it names it:
  `'X' (...) is under registerProviders("..."), which is left out by its scope (...)`. When the class
  has not loaded, the message lists the module's left-out registrations.
- `getGlobPaths`'s error names its real causes: the include folder not in the Rojo project, a glob
  used inside a package, a string that did not come from a glob macro, or `globs.json` from another
  build. A glob that matched no files never raised it; it resolves to no paths.

#### Fixed

- `getClassesInPath` over a package folder returned a class twice when the package also re-exported
  it (`Components` from the components package).
- `out/index.d.ts` re-exported the stripped `@internal` hooks `__setActiveScopes` and
  `__setPathRoot`, so a plain `tsc` without `skipLibCheck` failed inside the package (TS2724). The
  re-exports are stripped as well; the Luau still exports them.

### transformer

#### Added

- Records each class with a Flamework identifier that is declared at the top level of its file, or of
  a namespace in it, against its module (`flamework:module`), for path registration.
- A compile error for `Dependency<T>()`, `module.resolveDependency<T>()` and a `@Provider()`
  constructor parameter whose type is a `@Component()` class that is not a provider.
- A build warning at every use of a glob that matches no files (`registerProvidersGlob`,
  `ComponentPlugin.fromGlob`, `registerComponentsGlob`, a plugin target's glob form, or a
  `Modding.Intrinsic<"pathglob">` macro), naming the glob and its file, line and column. The build
  still passes and the glob still resolves to no paths. A watcher checks again on every rebuild.
- A game's build gives its `flamework.config.json` a `$schema` line when it has none, so an editor
  lists every option with its description and default. The path is relative to the file and goes
  through the project's `node_modules/@flamework-experimental/transformer`. The line is added as the
  first key and every other byte is kept (indentation, line endings, comments). A game without the
  file gets one holding just the line, but only when its tsconfig is at the package root: below it, a
  created file would hide a shared one added there later. It happens when `rbxtsc` starts, not on a
  watcher's rebuilds; it never replaces an existing `$schema` and never runs for a package. A file
  that cannot be written gets a warning.
- Every option in `flamework.config.schema.json` states its default, and fixed defaults carry
  `default` (`plugins` and `optimizations` gained one).

#### Changed

- The tsconfig entry is checked, and the options come from `flamework.config.json` alone (no longer
  merged). Besides `configFile`, only the plugin loader's keys are allowed: roblox-ts's `transform`,
  `import`, `type`, `after`, `afterDeclarations`, and ts-patch's `name`, `transformProgram`,
  `isEsm`, `tsConfig`, `resolvePathAliases`. A transformer option on the entry fails with
  `Move '<key>' to the "transformer" section of <file>`; any other key with
  `Remove '<key>': not a transformer option`; a `configFile` that is not a string fails too.

#### Fixed

- `flamework.config.json` rejected `components.watchRenames`, which guide 09 documents and the
  components package reads; the schema now accepts a boolean.
- A macro call written directly as an argument of another macro call (for example
  `Dependency<T>(undefined, Flamework.id<T>())`) was emitted untransformed, as a call to a function
  that does not exist at runtime ("attempt to call a nil value"). Macro arguments are now transformed
  like any call's, at any depth.
- The schema's and `TransformerConfig`'s `idGenerationMode` default said `"full"`, which is wrong with
  obfuscation on (`"obfuscated"`); `components.attributeWarningTimeout`'s said 5, where it follows
  `warningTimeout`; `hashPrefix` said it defaults to the package name, where a game gets no prefix
  (it also says now that a prefix cannot start with `$`).

### components

#### Fixed

- Several `ComponentPlugin`s in one module -- a `fromPath` per folder as guide 09 shows, a `fromGlob`, a
  built one, in any mix -- raised `provider ID was registered more than once: $c:components@Components`
  at ignition. They now share one `Components` per module: every registration ends up in it, a
  component can link to one registered by another plugin, and `Dependency<Components>()` and
  constructor injection get that one. A module that imports another keeps its own `Components` when it
  includes a component plugin, and resolves the import's when it does not.
- `ancestorBlacklist`'s doc comment named two default services. The default is ServerStorage,
  ReplicatedStorage, StarterPack, StarterGui and StarterPlayer.

#### Changed

- `fromPath`, `fromGlob`, `registerComponents` and `registerComponentsGlob` register components their
  modules do not export (see core).
- A link to an unregistered component now raises `… not registered in any ComponentPlugin of this module`.
- `ComponentPlugin.fromPath`, `fromGlob`, `registerComponents` and `registerComponentsGlob` whose own
  scope condition does not hold no longer look their folder up, as in core. `getComponent` on a component
  under such a folder says `component '...' could not be found: ... is under
  ComponentPlugin.fromPath("..."), which is left out by its scope (...)`. A condition given to
  `includePlugin` does not stop `fromPath` from looking its folder up, because `fromPath` looks it
  up when it is called; put the condition on `fromPath` itself.

### testing

#### Fixed

- `out/index.d.ts` re-exported the stripped `@internal` hooks `__resetTests` and `__isAttached`, so a
  plain `tsc` without `skipLibCheck` failed inside the package (TS2305). The re-exports are stripped
  as well; the Luau still exports them.

### core, components, networking, testing

#### Changed

- Built with their id prefixes (`$`, `$c`, `$n`, `$T`) in a `flamework.config.json` instead of on the
  tsconfig entry, which also drops the dead v1 key `$rbxpackmode$`. The published `out` and
  `flamework.build` are byte-identical, ids included.

### components, networking, testing

#### Fixed

- The peer dependency on `@flamework-experimental/core` (and testing's on
  `@flamework-experimental/transformer`) was `*`, which matches no prerelease, so every install of an
  alpha warned about an incorrect peer dependency. It is `^2.0.0-alpha.0` now.

### Docs

- Getting started: the Rojo section maps each runtime package under `@flamework-experimental` by
  name and says why not the whole folder -- the transformer is installed there too, and its folders
  and three JSON schemas would be copied into ReplicatedStorage -- with the `globIgnorePaths` line
  that leaves it out instead; the components, networking and testing pages point to it from their
  install steps.
- Migrating from v1: a first step for the packages, `tsconfig.json`, `flamework.json` →
  `flamework.config.json`, the Rojo mapping and clearing v1's `out/`; `Flamework.resolveDependency(id)`'s
  replacement, and rows for the other v1 `Modding` functions (`createDependency`,
  `createDeferredDependency`, `resolveSingleton`, `addListener`); that components now attach after
  every provider's `onStart` and that an attribute its guard rejects removes the component;
  subscribing to implementers after ignition (a plugin for providers, `Components` for components);
  the macro type renames (`Generic` → `Target.*`, `Many` → `Emit`, `Caller<M>` → `Caller.*`, ...)
  and what else changed with them (the `path` intrinsic's value, `Caller.Uuid`), which the guide had
  listed as unchanged; and the networking changes (`processNext`, `Networking.Connection`, handlers
  no longer tied to the connecting script), which it had called unchanged. Step 12 no longer names
  `Flamework.registerExternalClass` and `Flamework.createDependency`, which v1 1.3.2 does not have.
- Macros: writing a path or glob macro of your own with `Modding.Intrinsic<"path">` /
  `Modding.Intrinsic<"pathglob">`; `Caller.Uuid` changes with every clean build under obfuscation.
- Every guide page, the README and the testing package's README are reworded in plainer language:
  shorter sentences, terms defined where they first appear, steps and rules as lists. Code examples
  are unchanged. Facts corrected along the way: interfaces match through a class's `implements`
  clause (a parent's only if it is decorated too), not by shape; remote folder names and
  `Caller.Uuid` change with every plain build under obfuscation, not with a watcher's rebuild or an
  incremental build; only the runtime sections of `flamework.config.json` reach the place (`cloud`
  never does); `Flamework.env` reads the environment when `rbxtsc` starts; a child's `Name` is
  followed only with `watchRenames`; migrating step 6 no longer suggests an optional child typed as a
  component, which the transformer rejects; `build()` and `ignite()` do not return the builder; a
  table in the components guide that rendered in two pieces is whole.
- Testing: the shipping advice is reversed. A `Tests` folder is registered by its own path with the
  scope condition on the registration, which a release build without the folder now skips (see core).
- Project structure: the tsconfig entry takes only `transform` and `configFile`; the `$schema` line
  and when the build adds or creates it; the `hashPrefix` and `idGenerationMode` defaults; the example
  config's `"hashPrefix": "$g"`, which failed a game build, is now `"g"`; under obfuscation, ids
  declared in a package (`OnStart`, `OnInit`, `Components`, ...) keep their names, and why that only
  reveals which Flamework events and package types a class uses. Getting started, Migrating from v1,
  Transformer plugins and Internals follow.

### Tests

- The Studio test place lives in the repository (`tests/place`), linked to the packages' own builds:
  `bun run test:place` builds the packages and runs its suite in Studio under the default,
  immediate, deferred and streaming projects.
- The Lune harness's module tree answers `IsA`, `GetChildren`, `GetDescendants`, `FindFirstChild`,
  `WaitForChild` and `GetFullName`, so specs can register a folder by path.
- The place's providers that cases register in modules of their own moved out of the registered
  `Tests` folders into `src/server/Fixtures`.
- `tests/packaging/typings.test.ts` type-checks every published declaration file without
  `skipLibCheck` and checks that none exports a `__` name. New scope specs and place cases cover
  left-out folder registrations, and new transformer tests cover the empty-glob warning and nested
  macro calls.
- Transformer tests for the tsconfig entry check (each option, unknown keys, loader keys,
  `configFile`, a real rbxtsc build) and for the `$schema` line (layouts, CRLF, BOM, comments,
  creation at the package root and none below it, packages, watcher rebuilds, unwritable files), a
  test that every schema option states a default, and packaging tests that pin each package's id
  prefix and the ids games compare against. The fixture's probe files are removed before a run.

## 2026-09-26: core, components, networking and testing 2.0.0-alpha.2; transformer 2.0.0-alpha.3

### Upgrade notes

- **Release `core`, `components` and `testing` together.** `core` now starts providers from a new
  `onIgnited` plugin hook, and `components` and `testing` rely on it. A new `core` with an older
  `components` or `testing` (or the reverse) misbehaves.
- **Rebuild networking code with the matching transformer.** The transformer emits a new
  `_setCallback(callback, pack)` shape for receiving functions.
- **Deploy server and client from the same build.** Function remote ids changed for one-way
  functions (see networking below).
- **Networking middleware: `processNext` returns the next link's result, not a Promise.** A
  middleware that only returns `processNext(...)`, or `await`s it, needs no change. One that chains
  on it, `processNext(...).andThen(f)` (or `.then(f)`), becomes `f(processNext(...))`. An error
  further down is raised through `processNext` rather than rejecting a Promise, so a `.catch` or
  `.finally` becomes a `try`/`catch` or `try`/`finally` around the call. For an event `processNext`
  returns nothing; for a function it returns the value or `Networking.Skip`.
- **Networking handlers are no longer tied to the script that connected them.** `connect` and
  `registerHandler` no longer go through a BindableEvent, so the engine does not disconnect a handler
  along with the script that connected it. A roblox-ts project does not destroy its scripts, so
  nothing changes for a normal project. (Corrected after release: this note first said a destroyed
  script's handlers pile up.)
- **Networking connections have their own type, `Networking.Connection`.** Code that stores what
  `connect` or `registerHandler` returns as `RBXScriptConnection` still compiles, because the shape
  matches, but it should name `Networking.Connection`, which also offers `Destroy()`. A runtime check
  such as `typeIs(connection, "RBXScriptConnection")` is false for these connections; `typeOf` gives
  `"table"`.

### core

#### Added

- `PluginTarget.onIgnited(callback, options?)`: runs once the module is fully ignited, after every
  `onPostIgnite` hook and after its imports know about it. Providers' `onStart` now runs here.
- A warning when a provider has waited 5 seconds for an `onInit` that may be waiting on that very
  ignition (an `onInit` that, after it has yielded, ignites a module taking what it initialises),
  naming both providers.

#### Changed

- `onStart` runs only once the module is ignited. Inside it `isIgnited()` is true, `extinguish()`
  works, and modules that import this one can be ignited.
- Providers stop getting `onTick`/`onPhysics`/`onRender` from the moment `extinguish()` is called.
- `extinguish()` on an import waits for an importer that is still extinguishing on another thread,
  so importers finish before the import is released. A wait that would close a cycle, or wait on a
  thread that was cancelled, returns at once instead of deadlocking.
- Lazy providers resolved after ignition get `onInit` and `onStart` only once the module is ignited
  and never after extinguish has begun. Several resolved together (one, and the lazy providers its
  constructor takes) run `onInit` in dependency order, and one resolved from inside one of their
  `onInit`s, sync or `async`, joins them. One resolved anywhere else meanwhile gets its own turn:
  its `onInit` waits only for the pending `onInit`s of the providers its constructor takes, and for
  nothing else. A lazy provider whose `onInit` raises never ticks or starts.
- An import that is extinguished while an importer is still igniting now fails that importer's
  ignition (`imported module '…' was extinguished while this module was igniting`).
- Per-frame events (`onTick`/`onPhysics`/`onRender`) walk their listener sets in place and call each
  listener without creating a closure. At 1,000 listeners a frame takes about 30% less time in Studio
  (about 780 → 530 µs, profiling off) and allocates nothing (about 80 KB per frame before, about
  140 KB with profiling on). Delivery rules are unchanged: a listener attached during a frame starts
  on the next, and one detached before its turn is not called.
- What a class implements is computed once per class and cached; this is used on every attach and
  detach and by `Flamework.implements`. Attaching an object no longer records an undo list. Attach
  plus detach allocates about 60% less, and `Flamework.implements` on an instance allocates nothing.

#### Fixed

- A listener attached during a frame made other listeners tick twice or not at all.
- A lazy provider ticked before its `onInit` had finished.
- With profiling on, a provider's memory category leaked onto the thread that called `ignite()`.
- A lazy provider refused by an observer stayed cached and was handed out with no lifecycle events.
- An importer stayed ignited forever when its import was extinguished during its ignition.
- An import was released while an importer's yielding `onExtinguished` was still using it.
- Deadlocks between concurrent extinguishes along an import chain, with a cancelled extinguish
  thread, and when an `onInit` (sync or `async`) extinguished an import during an ignition started
  from `onExtinguished`.
- A lazy provider first resolved during extinguish was released without `onExtinguished`, and could
  get `onInit`/`onStart` after it; an object refused during extinguish was told `onExtinguished`.
- `release` skipped or doubled providers resolved while it ran.
- An object provided under two ids got every event twice.
- A failed ignition sent `onRemoved` for provided instances that never joined.
- Cancelled threads left entries behind in the module-level wait map.
- An eager provider whose constructor takes an import's lazy provider that is not initialised yet
  (resolved for the first time by that constructor, or still loading) ran `onInit` and `onStart`
  before that provider's `onInit` had finished, including when its module was ignited from Promise
  work (an `andThen` callback or an `async` function). Its `onInit` now waits for it, and ignition
  waits with it; if the import begins to extinguish meanwhile, the ignition fails without running
  that `onInit` (`'…' takes a provider of a module that was extinguished while this module was
  igniting`).
- A provider without an `onInit` (eager or lazy) got `onStart` and per-frame events before the
  pending `onInit` of a provider its constructor takes had finished; they now wait for it, as an
  `onInit` does.
- A per-frame callback that kept its thread (`coroutine.running()`) and cancelled it after returning
  broke `onTick`/`onPhysics`/`onRender` for every module for good (`cannot spawn non-suspended
  coroutine with arguments`). The recycled thread is now reused only while it is parked.

### components

#### Changed

- `onComponentRemoved` runs before `destroy` under Immediate signal behaviour and after it under
  Deferred. The docs said "before" in both; the behaviour is unchanged.
- Removing a dependency by hand, tagged or not, takes its dependents down until the next one is
  built.
- When Flamework removes a component on its own (tree, link, attribute or dependency lost) and its
  `destroy` raises, the error is a warning (`[Flamework] Failed to remove '…' from …`). A hand
  `removeComponent` still raises.
- `getComponent` builds nothing and returns `undefined` once the module has begun to extinguish.
- Under Immediate, `getComponent` for a component still being constructed (e.g. from a handler
  fired by its default-attribute write) returns `undefined`.
- With `watchRenames` on, children ahead of a resolved required child are followed too (one `Name`
  connection each), because a rename there changes which child the name resolves to.
- `getComponents` no longer keeps a lookup per instance: it reads the instance's own components
  against each class's ids, worked out once at registration. Results are the same, in no particular
  order, as before.
- Adding a component allocates and keeps less: attribute guards, the instance check, inherited
  config and whether a class implements `OnInit`/`OnStart` are read once per class; tracker entries
  make their sets on first use; a class with no links of a kind shares one frozen empty
  `childComponents`/`attributeComponents`; `onStart` runs on a recycled thread and its failure
  message is only built on a raise; constructor dependencies resolve through one shared resolver;
  attributes keep no per-component copy of old values. For an instance with two components:
  6.4 → 4.0 KB kept, 14.6 → 8.1 KB allocated per add, adds about 25–35% faster.

#### Fixed

- A subclass that re-declares its parent's interface was announced twice to `onComponentAdded` /
  `onComponentRemoved`.
- A component that removed itself in `onStart` leaked its maid, was announced as added after its
  removal and was handed to waiters already destroyed; a later waiter could get a component an
  earlier waiter had removed.
- Child links: a child renamed and then removed was missed; with `watchRenames` on, a sibling
  renamed into a taken name was never heard; a replaced child never rebuilt its owner under the
  server's default mode or `Disabled`; a long chain taken down under Deferred left its tail attached.
- Optional attribute links with an Instance default reported themselves met and then raised in
  construction, and their watcher went stale when the owner was taken down.
- Dependencies Flamework will never build (predicate, no tag) counted as met and made construction
  raise; a dependency removed by hand left its dependent holding it; a dependency whose setup raised
  was never released; a dependent's raising `destroy` kept its dependency attached; re-adding a
  component from `onComponentRemoved` left its dependents down.
- A handler fired by a default-attribute write could build a second copy of the component.
- Removing a component's tag during its `onInit` left it attached for good.
- Hand-written `t` instance guards were re-checked only in one direction; their queued poll could
  run after extinguish and raise.
- `getComponent` raised after the module had extinguished.
- Under Immediate, re-adding a tag from `onComponentRemoved` during that tag's own removal left the
  instance tagged with no component; dependents now see a dependency as missing while its removal
  runs, and are rebuilt around the new one when it ends.
- A hand `removeComponent` of a dependency whose own `destroy` raises left its dependent holding it.
- Removing components was quadratic in the number attached (each removal counted every id's global
  set): at 5,000 instances a removal cost about 300 µs, now about 10–20 µs.
- Under Immediate signal behaviour, an `onAttributeChanged` handler that wrote the same attribute
  was told a stale old value for that change and the next.

### networking

#### Changed

- Every function remote id carries its direction prefix (`$` / `@`), one-way functions included.
- `Cancelled` also answers a request whose callback or middleware promise was cancelled.
- Invoking a player who has left rejects with `Cancelled` at once, with any timeout.
- A timeout of `math.huge` never fires.
- **Breaking:** middleware `processNext` returns the next link's result instead of a Promise (see
  the upgrade notes). A middleware may still yield or return a Promise; it is waited for in the
  thread handling the message. For a function, a cancelled one reads as `Networking.Skip`.
- Receiving no longer uses Promises: decoding, guards, middleware and the handler or callback run as
  plain calls in the thread that received the message. An event with no middleware costs about 3 µs
  and 80 bytes instead of about 20 µs and 18 KB; a function request costs the server about 6 µs and
  0.4 KB instead of about 50 µs and 46 KB.
- A function call makes a single Promise, the one `invoke`/`invokeWithTimeout` returns. Its timeout
  is a `task.delay`, cancelled when the answer arrives.
- Event handlers run on networking's own signal instead of `@rbxts/signal`:
  - each handler runs at once on a thread of its own, newest connection first, rather than through
    a BindableEvent (which the engine defers under `SignalBehavior.Deferred`);
  - an event's `predict` has called its handlers by the time it returns, unless a middleware yields;
  - `@rbxts/signal` is no longer a dependency of `networking`.
- `connect` and `registerHandler` return `Networking.Connection` (`Connected`, `Disconnect()`,
  `Destroy()`), networking's own connection, not an engine `RBXScriptConnection`.

#### Fixed

- Event arguments are delivered by reference, so decoded Maps and Sets with non-string keys (players,
  numbers, Vector3s, enums, booleans) reach `connect` intact.
- Argument lists with `undefined` gaps and a trailing `undefined` lost values after the gap, including
  through middleware that names its parameters.
- Under serialization, middleware that returned a plain value broke the call.
- Functions declared to return `Promise<T>` always failed their result guard.
- `predict` before any `connect` threw.
- Invoking a player who had already left kept that Player in memory for good.
- Two concurrent `createClient` calls built two handlers on the same remotes; a cancelled
  `createClient` blocked every later one.
- A one-way function named `$name` shared a remote with a two-way `name`, so both callbacks ran and
  callers got each other's answers.
- A predicted function whose callback Promise was cancelled never settled.

### testing

#### Fixed

- `flamework-test` no longer reports a Studio window closed while it is still open, or closes a
  window it did not open. `test` closes the window it opened by the process it started, not by a
  title suffix, which could also match another directory's same-named file and end that window
  instead. It checks the process is gone after the polite and the forced close, and fails with the
  window's PID and title when it is not. It drives only the window it launched: a same-named window
  already listed by the MCP proxy is ignored, and runs of same-named files take turns to open
  theirs. A run that cannot tell its window from another of the same name that is still opening
  refuses and closes its own. A window the run gave up on (e.g. one that never connected) is closed
  unless `--keep`. The earlier-build close only matches a window whose title shows that very file,
  compared ordinally ignoring case, so "Straße" is not "Strasse". Paths and titles reach PowerShell
  as data, so any character in them, including ‘ ’, is taken literally. `studio close` closes
  nothing when several windows share the title.

### transformer

#### Changed

- Receiving networking functions compile to `_setCallback(callback, pack)`; the result is packed after
  the middleware chain. `incomingResults` is gone from the generated metadata.
- The result guard of a function returning `Promise<T>` checks `T`.

### Tests

- The Lune runtime harness now behaves as Roblox Studio does for everything the specs rely on,
  measured in Studio under Immediate and Deferred: signal and tag order, handler errors (printed and
  collected through `__harness.errors()` / `clearErrors()`, and a case fails on an uncleared one),
  deferral and re-entrancy limits, frame order, Bindable argument copying, attribute validation and
  `task` timing.

### Known issues

- core: dependency waiting is not transitive. A provider waits for the pending `onInit` of the
  providers its constructor takes directly; a provider in between with no pending `onInit` of its
  own (e.g. a lazy service without `onInit` that takes a lazy store still loading) is not followed.
  Give that service an `onInit` (an empty one is enough) or take the store directly.
- core: an `onInit` that, after it has yielded, ignites a module taking the provider it initialises
  makes that ignition wait for itself until the import is extinguished (the warning above names
  it). Ignite such modules from `onStart` or a `PlayerAdded` handler.
- core: the `async` `onInit` deadlock fix lets an unrelated thread's `extinguish()` of an import skip
  waiting for an importer that is waiting on a pending `onInit` Promise.
- core: while a lazy provider's `onInit` Promise is pending, a lazy provider resolved on any thread
  running Promise work joins its batch, an unrelated Promise's too; one resolved by a thread the
  `onInit`'s executor spawned, after that thread yielded, gets its own turn.
- core, components, networking: per-frame callbacks, component `onStart`s and networking handlers
  run on recycled threads. Code that keeps the thread it ran on (`coroutine.running()`) and cancels
  or resumes it later can cut short or wake another callback that is reusing that thread.
- networking: a sender created inside the leaving player's own `PlayerRemoving` handler never settles
  an infinite-timeout invoke of that player under Default or Immediate signal behaviour.
- docs: the harness sections of `docs/reference/internals.md` still describe the old harness.
