# 12. Testing in the place

`@flamework-experimental/testing` runs tests inside a real place: in Studio, in a live server, or
in an Open Cloud task. Tests are plain functions grouped into **sections**. Providers define them,
so they get their dependencies injected like any other code. They are tied to a
[scope](11-scopes.md), so a build that did not ask for them does not register them.

```ts
// src/server/Tests/economy.ts
import { OnStart, Provider } from "@flamework-experimental/core";
import { defer, defineTests, expectEqual, test } from "@flamework-experimental/testing";
import { Shop } from "server/services/shop";

@Provider({ activeIn: ["testing"] })
export class EconomyTests implements OnStart {
    constructor(private readonly shop: Shop) {}

    onStart() {
        defineTests("economy", () => {
            test("buying deducts the price", () => {
                const wallet = this.shop.open("test");
                defer(() => this.shop.close("test"));

                this.shop.buy("test", "sword");
                expectEqual(wallet.balance, 90);
            });
        });
    }
}
```

```ts
// src/server/main.ts
Flamework.createModule()
    .registerProviders("src/server/services")
    .registerProviders("src/server/Tests", { activeIn: ["testing"] })
    .includePlugin(TestingPlugin)
    .ignite();
```

```jsonc
// flamework.config.json
"scopes": { "active": "${FLAMEWORK_SCOPES:-}" }
```

In a build with `FLAMEWORK_SCOPES=testing` (the test script below sets it), the test providers
register like any other and define their sections as they start. The plugin creates
`Workspace.FlameworkTests` and waits. Nothing runs until something invokes it:

```lua
-- the Studio command bar, a debug UI, or `flamework-test` from a terminal
local result = workspace.FlameworkTests:Invoke()          -- every section
local result = workspace.FlameworkTests:Invoke("economy") -- one section
```

Without the scope, the `Tests` folders are skipped entirely. A folder registration whose own
condition does not hold does not look the folder up or require anything in it. No test class is
loaded or constructed, the plugin does nothing, and no instance is made. One switch,
`FLAMEWORK_SCOPES`, turns on both the tests and the host that runs them. Keeping the files out of a
release place altogether is Rojo's job; see [shipping](#shipping).

## Setting up

Everything a project needs, in the order it is needed:

1. The package: `npm install @flamework-experimental/testing`. It brings the roblox-ts side and the
   `flamework-test` CLI, nothing else. A Rojo project that maps the whole
   `node_modules/@flamework-experimental` folder in one line, as in
   [Getting started › Rojo](01-getting-started.md#rojo), takes it in with nothing to add; one that
   maps the packages by name needs a `testing` entry next to `core`. The CLI runs on
   [Bun](https://bun.sh), whatever installed it: npm's and pnpm's `flamework-test` command starts
   `bun`, and without it on the `PATH` fails with `'"bun"' is not recognized`.
2. The switch: the `scopes` line above in `flamework.config.json`, and the scope in neither `.env`
   nor `.env.local`. Every build reads both files: `.env` is committed
   ([Project structure › What to commit](09-project-structure.md#what-to-commit)), and `.env.local`
   is read by every build on your machine, release builds included. A scope in either ships the
   test host and its remote with those builds. Set the variable for the one build that needs it
   instead, as the test script below does.

   To have the tests in a place you sync with `rojo serve`, give the watcher the scope in its own
   environment, and nothing else: a `watch:tests` script like the test script, which runs
   `rbxtsc -w` with `FLAMEWORK_SCOPES: "testing"`. Once you stop it, `out/` still holds the test
   host, so compile once without the scope (`npm run build`) before you build a place to ship.
3. A `Tests` folder per realm, registered under the scope, and `TestingPlugin` in each realm's
   module. The server is shown above; the client is the same shape:

   ```ts
   // src/client/runtime.client.ts
   Flamework.createModule()
       .registerProviders("src/client/controllers")
       .registerProviders("src/client/Tests", { activeIn: ["testing"] })
       .registerProviders("src/shared/Tests", { activeIn: ["testing"] }) // sections both realms run
       .includePlugin(TestingPlugin)
       .ignite();
   ```

   A shared folder registered by both modules gives sections that run in both realms, one copy in
   each. The component specs of this repository's test place,
   [`tests/place`](https://github.com/Velover/ExperimentalFlameworkV2/blob/HEAD/tests/place/README.md), live in such a folder.
4. A script that compiles with the scope, builds the place, runs the tests, and then compiles again
   without the scope, whatever happened, so that `out/` never keeps a build with the test host in
   it. The rebuild sets the variable to nothing rather than leaving it out, so that a scope in
   `.env.local` cannot come back through it. It exits with the tests' code:

   ```js
   // scripts/test.mjs: run it as `npm test` or `bun run test`, which put node_modules/.bin on the
   // PATH (`bun scripts/test.mjs` on its own finds no rbxtsc). Arguments go to flamework-test.
   function run(command, env = process.env) {
       try {
           return Bun.spawnSync(command, { env, stdio: ["inherit", "inherit", "inherit"] }).exitCode ?? 1;
       } catch {
           console.error(`${command[0]} could not be started: is it installed?`);
           return 127;
       }
   }

   let code = run(["rbxtsc"], { ...process.env, FLAMEWORK_SCOPES: "testing" });
   if (code === 0) code = run(["rojo", "build", "-o", "test.rbxl"]);
   if (code === 0) code = run(["flamework-test", "test", "test.rbxl", ...process.argv.slice(2)]);

   console.log("rebuilding out/ without the testing scope...");
   const rebuild = run(["rbxtsc"], { ...process.env, FLAMEWORK_SCOPES: "" });
   process.exit(code !== 0 ? code : rebuild);
   ```

   ```jsonc
   // package.json
   "scripts": { "test": "bun scripts/test.mjs" }
   ```

   Ctrl+C is the exception to "whatever happened": it ends this script at once, so the rebuild
   without the scope does not run and `out/` keeps the test host until the next plain `rbxtsc`.
   `flamework-test` itself still cleans up its window and session.

   `test.rbxl` has a name of its own, so the place a release is built into never holds the tests.
   Ignore it with the other built places, `/*.rbxl` at the root. Besides the build, a run leaves:
   - the places `flamework-test` makes beside the build (`test.patched.rbxl` with an original
     place, `test.<project>.rbxl` under `--project`), which the same line covers;
   - `build/version.json`, which `cloud publish` writes, and so `test --cloud`;
   - Studio's lock file beside a place it has open, `test.rbxl.lock`. `flamework-test` removes the
     lock of a window it ends, and of one it finds gone when it takes the Studio lock over, but one
     left by a Studio closed any other way can stay, so ignore `*.rbxl.lock` too.

   The files a patch needs while it runs go to a folder of the system's temp directory, one per
   run, removed when the patch is done.
5. Roblox Studio with "MCP server" enabled in its Assistant settings, which is what lets the CLI
   open a window, run the tests in it and close it again.

`npm test` (or `bun run test`) then prints one summary per realm. That is the whole setup for
Studio. Running in the cloud also needs an API key and a testing place; see
[Running the tests](https://github.com/Velover/ExperimentalFlameworkV2/blob/HEAD/docs/testing/place.md).

## Where tests live

`defineTests` is an ordinary function, so anything may call it. A provider's `onStart` is the
natural place, since by then every provider is constructed and every `onInit` has run. Put the scope
condition on the folder registration (`registerProviders("src/server/Tests", { activeIn: ["testing"] })`),
on the class (`@Provider({ activeIn: ["testing"] })`), or on both. These are the usual
[scope rules](11-scopes.md), nothing specific to testing.

Only the condition on the folder registration keeps the folder from loading in a build without the
scope. A release place that leaves the folder out needs that. A condition on the class is read after
its file has loaded.

Client tests have the same shape, in a client provider, with the plugin included in the client
module. Each realm has its own host.

## Sections and tests

`defineTests(name, body)` runs `body` at once. Inside it, `test(name, fn)` registers a test, and
`beforeEach` / `afterEach` register hooks. `name` may be `undefined`, which means the section
`"default"`. The same section name used by several providers is one section, so a feature's tests
can be spread over several files. Sections do not nest, and a name may not contain `/`.

The body receives a context with the section's `name` and the `module` that was igniting when the
section was defined:

```ts
defineTests("components", ({ module }) => {
    test("finds the tagged part", () => {
        const components = module!.resolveDependency<Components>();
        // ...
    });
});
```

Define sections before the first yield of `onStart`. `onStart` runs on its own thread, and the
module is only marked current until ignition finishes. A section defined after a `task.wait` still
registers, but without a module. Few tests need the module: a provider already has what it
injected.

A test may yield (`task.wait`, `WaitForChild`, a signal), and a Promise it returns is awaited.
Each test runs on its own thread, with a timeout of `testing.timeout` seconds (30 by default). A
test that runs over is cancelled and counted as failed, and the run moves on. Tests run one after
another, in the order they were declared (a `--sections` list naming a section's tests in another
order runs them in its own), unless they are [concurrent](#concurrent-tests).

## Cleanup

Tests in a place leave things behind unless they clean up, and the next test would run against
whatever was left. There are three cleanup tools, and all of them run whether the test passed,
failed, timed out or was skipped:

| Tool | Does |
|---|---|
| `defer(fn)` | Registers cleanup for the running test: a connection to disconnect, an instance to destroy, a state to restore. Runs in reverse order after the test. `t.defer(fn)` in a [concurrent test](#concurrent-tests). |
| `scratch()` | A Folder in Workspace for whatever the test builds, made on first use and destroyed with everything in it afterwards. `t.scratch()` in a concurrent test. |
| `afterEach(fn)` | A section-level hook, run after every test of the section. |

A cleanup that raises fails the test, since whatever it was meant to remove is still there.

## Assertions

`expectEqual`, `expectTrue`, `expectFalse`, `expectDefined`, `expectThrows`, `expectNoThrow`,
`expectArrayEqual`, `expectResolves`, `expectRejects` and `fail` raise a one-line message that
becomes the test's failure. `eventually(predicate, what?, timeout?)` checks `predicate` every frame,
for something the engine delivers later: a deferred signal, a replicated instance, a component built
on the next resumption. Any other assertion library works too: a test fails when its body raises an
error.

## Skipping a test

Some tests only make sense in some runs: in one realm, under one Rojo project, with a display that
renders. `skip(reason)` stops the running test where it is and reports it as skipped, with the
reason:

```ts
import { getProject, skip, test } from "@flamework-experimental/testing";

test("ChildAdded is deferred past the write", () => {
    if (getProject() !== "deferred") skip("only the deferred project defers signals");
    // ...
});
```

`test.skip(name, body)` registers a test that is reported as skipped without running, with the
reason `marked with test.skip`. It is listed and selected by a filter like any other test, so
dropping `.skip` brings it back as it was. `skip(reason)` is for a condition known only at run time;
`test.skip` parks a test.

A skip is not a failure: the run stays `ok`. It is counted apart from the passes, and every skip is
listed with its reason, by the runner's `SKIP` line and in `flamework-test`'s summary.
`flamework-test --fail-on-skip` makes any skip fail the run, for a CI job that must run everything.

- Call `skip` from the test's body or a `beforeEach`. Skipped from a `beforeEach`, neither the
  later hooks nor the body run.
- The test's `defer` callbacks, its `scratch()` folder and the section's `afterEach` hooks still
  run after a skip. One that raises fails the test, and the failure says it was skipped first.
- `skip` stops the test by raising an error the runner tells apart from any other. A `pcall` around
  it in the test (or `expectThrows`, `expectNoThrow`, a Promise) catches it like any error, and the
  test goes on past it; it is still reported as skipped, with the first reason, and whatever it does
  afterwards, a failure or a timeout included, is not reported. So keep `skip` out of such wrappers.
  What they catch is a table whose `tostring` reads `the test was skipped: <reason>`, not a string.
- Call it only from the test's own flow: its body, a `beforeEach`, or what they call and wait for.
  The runner knows which test is running, not which test a thread belongs to, so a thread left
  running past its test (a `task.spawn`, a `task.delay`, a connection) that calls `skip` later
  marks whatever test is running then. From a thread the test started, it stops only that thread.
  `t.skip(reason)`, on the test's [context](#the-tests-context), is bound to its test: it follows
  the same rules, raises once its test is over, and is the one that works in a concurrent test.
- Called while no test runs, it raises at the caller; from a `defer` callback or an `afterEach`, it
  raises a plain error there, which fails the test.
- `test` is a callable table, since it carries `test.skip`: where only a function will do
  (`task.spawn`, `coroutine.wrap`), wrap it in one.

## Concurrent tests

Most tests in a place spend their time waiting: on `eventually`, a replicated instance, a round
trip, a delay. One after another, a section of them takes the sum of its waits. Tests that do not
depend on each other can wait together instead:

```ts
defineTests("replication", { concurrent: true }, () => {
    test("a part reaches the client", (t) => {
        const part = new Instance("Part");
        part.Parent = t.scratch();
        // ...
    });
});

defineTests("economy", () => {
    test.concurrent("a refund arrives", (t) => {
        // ...
    });
    test("the shop's stock", () => {
        // a plain test: runs alone
    });
});
```

`test.concurrent(name, body)` registers one concurrent test, and
`defineTests(name, { concurrent: true }, body)` makes every test that body registers concurrent; the
same section defined elsewhere without the option keeps its own tests plain. `test.skip` parks
either kind.

- Tests start in the order they are declared (a `--sections` list naming a section's tests in
  another order runs them in its own). Consecutive concurrent tests in a section run together, up
  to `testing.concurrency` at once (4 by default), and the next starts as soon as one ends.
- A plain `test` is a barrier: it waits for every test before it, runs alone, and the tests after
  it wait for it. Sections run one after another, so the end of a section is a barrier too. A test
  marked with `test.skip` runs nothing and holds nothing up.
- Each test keeps its own timeout, `scratch` folder and `defer` order, and runs the section's
  `beforeEach` and `afterEach` hooks for itself, alongside the other tests'. One that overruns holds
  up only its own slot, until its timeout; one that fails fails alone.
- Each `PASS`, `FAIL` or `SKIP` line prints as its test ends, so their order varies. The result,
  `flamework-test`'s summaries and `--json` keep the tests in the order they started. A concurrent
  test's result carries `concurrent: true`, and its `durationMs` includes the time it shared.
- `flamework-test --concurrency <n>` (`Testing.run(filter, { concurrency: n })`, or
  `{ concurrency = n }` as an invoke's options) overrides the limit for one run. `1` runs every
  test alone, which is the first thing to try when a concurrent section fails.

Four is enough for tests that mostly wait to overlap their waits, and few enough that the frames
they share stay short for a test that counts frames or measures time. Raise it in the config for a
section of many such tests.

### The test's context

Every test body, and every `beforeEach` and `afterEach` hook, receives its test's context, `t`:

| Member | Is |
|---|---|
| `t.name`, `t.section` | The test's name, and its section's. |
| `t.concurrent` | Whether the test is concurrent. |
| `t.defer(fn)` | `defer(fn)` for this test. |
| `t.scratch()` | `scratch()` for this test: a folder of its own. |
| `t.skip(reason)` | `skip(reason)` for this test, from its body or a `beforeEach`, under the same rules. |

In a plain test, the functions and the context's do the same. In a concurrent test only the
context's work: `defer`, `scratch` and `skip` raise there, naming `t.defer`, `t.scratch` and
`t.skip`. Luau cannot tell which test a calling thread belongs to, so with several tests running
the runner cannot know whose cleanup it is given. They raise in every concurrent test, even one that
runs alone (`--concurrency 1`), so a section that passes at one passes at four as far as they go.
The context's functions are bound to their test, so they work from any thread the test starts too;
once the test is over, they raise.

### Shared state

Concurrent tests share the place. What they share is what makes a test unfit to run alongside
others:

- A value a `beforeEach` stores for the body (`let shop`, assigned in the hook): the next test's
  hook overwrites it. Keep per-test state in the test.
- Counts and logs a test reads back: a signal's count, `LogService` messages, warnings. Another
  test adds to them in the middle.
- Anything the place has one of: a named folder in Workspace, a tag on a fixed part, a module-level
  singleton, a remote whose handler answers whoever sends. Build under `t.scratch()`, and tell
  messages apart with a nonce. Every test's scratch folder has the same name, so use the folder
  `t.scratch()` returns, never look it up by name.
- Time: a test that expects something within a number of frames shares those frames.

Keep such tests plain. A plain test between concurrent ones also keeps the ones before it apart from
the ones after it.

## Running

| From | How |
|---|---|
| A terminal, in Studio on this machine | `npm test`, the script in [Setting up](#setting-up): its `flamework-test test test.rbxl` opens the build in Studio, runs both realms, closes it; see [Running the tests](https://github.com/Velover/ExperimentalFlameworkV2/blob/HEAD/docs/testing/place.md) |
| A terminal, under another Rojo project | `npm test -- --project tests/deferred.project.json`: the same, in a place with that project's `$properties` set, `Workspace.SignalBehavior` and the streaming radii included; one run per `--project`, see [Workspace settings no script can change](https://github.com/Velover/ExperimentalFlameworkV2/blob/HEAD/docs/testing/place.md#workspace-settings-no-script-can-change) |
| A terminal, in the cloud | `npm test -- --cloud`: publishes to a testing place and runs the server's sections in a real server; needs `testing.entry`, see below |
| The realm's own code | `Testing.run(filter?)` and `Testing.list(filter?)` |
| Anything with the DataModel | `Workspace.FlameworkTests:Invoke(filter?, options?)` |
| A client, for the server's tests | `Testing.runOnServer(filter?)`, over `Workspace.FlameworkTestsServer` |
| Start-up | `"autoRun": true` in the config runs everything right after ignition |

`flamework-test` lets one run at a time open Studio windows on the machine, across projects: a
Studio run takes the Studio lock first, and waits while another project's run or window holds it.
`--parallel <n>` lets a run of several Rojo projects keep up to n of its windows open at once. On
Windows, `test` opens them on a hidden desktop of their own, so a run never shows a window or takes
the focus; `--show-windows` opens them where they can be seen. A command that changes a window
(`studio exec`, `close`, ...) acts only on the one it opened for this project, and not while another
process's run of this project uses it; see [the Studio
lock](https://github.com/Velover/ExperimentalFlameworkV2/blob/HEAD/packages/testing/README.md#the-studio-lock).

A filter is nothing (every section), one section name, one `section/test` name, or a list of
those; `--sections a,b` on the command line. Passing `{ list = true }` as the options reports the
selection without running it. In one realm, an entry that names nothing there makes the run fail.
When `flamework-test` runs both realms, an entry only one realm has is fine: the other realm lists it
as `not among the client's sections: coin`, and the run fails only on an entry that no realm has
(`MISS matched nothing in any realm: coins`). So `--sections coin` runs a server-only section without
`--realm server`. The result is a plain table, the same whether it came back from an invoke, a
remote or `Testing.run`:

```lua
{ ok = true, realm = "server", passed = 11, failed = 0, skipped = 1, durationMs = 340,
  sections = { { name = "economy", passed = 11, failed = 0, skipped = 1,
                 tests = { { name = "buying deducts the price", ok = true, status = "passed", durationMs = 3 },
                           { name = "refunds", ok = true, status = "skipped",
                             skipReason = "marked with test.skip", durationMs = 0 }, ... } } },
  unknown = {} }  -- filter entries that named nothing in this realm; any makes ok false
```

Each test's `status` is `"passed"`, `"failed"` (with `error`) or `"skipped"` (with `skipReason`).
`ok` is true for a pass and for a skip, and `passed` counts the passes alone. In a `list` result
nothing ran: a test registered with `test.skip` reads `"skipped"`, every other `"passed"`, and
every count is 0.

Every test also prints one line: `[FWTEST] server economy/buying deducts the price: PASS (3ms)`,
`... FAIL (3ms): <the error>` or `... SKIP (0ms): <the reason>`. The run ends with a summary line,
`[FWTEST] server SUMMARY: 11 passed, 0 failed, 1 skipped (340ms)`. So the Output window and a task's
log show the same as the table.

In a run nobody watches, the PC's display may go to sleep, and while it is off the engine renders
no frame: `RenderStepped` stops, and `onRender` with it, so a client test that waits for a frame
fails. A minimized or unfocused Studio window still renders, at about 60 frames a second; only the
display matters. `flamework-test test --keep-awake` asks Windows to keep the display on for the run;
see [unattended runs](https://github.com/Velover/ExperimentalFlameworkV2/blob/HEAD/docs/testing/place.md#unattended-runs-keep-the-display-on).

A place made by `flamework-test` knows which Rojo project it was made under. `getProject()` returns
that project's name: `deferred` for `tests/deferred.project.json`, and `undefined` in a place opened
by hand. The result carries it as `project`. A test that only holds under one project's `Workspace`
settings (`SignalBehavior`, say) checks it and calls `skip` under the others; see
[several projects, one suite](https://github.com/Velover/ExperimentalFlameworkV2/blob/HEAD/docs/testing/place.md#several-projects-one-suite).

A BindableFunction's callback is set per realm, so the one `Workspace.FlameworkTests` serves both.
A client with the plugin answers on it for its own tests, and reaches the server's tests through
`FlameworkTestsServer`. A second invoke while a run is in progress raises an error.

The bindable is `Sandboxed`, with no `Capabilities`. Studio may run the Luau its MCP server and
its Assistant execute in a sandboxed thread (it did from 2026-10-01), which is how `flamework-test`
reaches the host; the host and the CLI work either way. A sandboxed thread may only invoke a
bindable that is Sandboxed itself and has no capability the thread lacks; one that is not
Sandboxed counts as having them all. That decides only who may call
it. The callback runs with the capabilities of the script that set it, so the tests keep
`require`, `_G` and everything else. A place built with 2.0.0-alpha.5 or earlier lacks it: the CLI
marks the bindable itself before calling it, for as long as Studio allows that, and otherwise says
to rebuild the place; see [Troubleshooting](https://github.com/Velover/ExperimentalFlameworkV2/blob/HEAD/docs/testing/place.md#troubleshooting).

### Both realms in one session

`flamework-test test` runs the server's sections and then the client's, in the same play session.
So the client's tests run against a server whose own tests have already run, and they see whatever
those tests left on the wire.

One engine fact matters here. A RemoteEvent message fired at a client before it has connected
`OnClientEvent` is not dropped: the engine queues it and delivers it the first time anything
connects. Say a server test calls `predict` with the real player, through a handler that answers
with `fire(player, ...)`. That leaves a reply waiting, and the reply lands in the middle of the
client's tests as an answer nobody asked for.

So predict with a stand-in that is not a `Player` (`scratch()` will do), and have the answering
handler skip it:

```ts
function fromPlayer(player: Player) {
    return typeIs(player, "Instance") && player.IsA("Player");
}
server.setScore.connect((player, score) => {
    if (fromPlayer(player)) server.scoreChanged.fire(player, score);
});

test("accepts a message through its guards", () => {
    server.setScore.predict(scratch() as unknown as Player, 5);
});
```

The `networking` sections of this repository's test place ([`tests/place`](https://github.com/Velover/ExperimentalFlameworkV2/blob/HEAD/tests/place/README.md))
are written this way.

## Configuration

```jsonc
"testing": {
  "activeIn": ["testing"],     // scopes under which the plugin attaches: any of them; the default
  "inactiveIn": [],            // scopes under which it never does
  "enabled": true,             // when set, overrides the two above in either direction
  "autoRun": false,            // run everything right after ignition
  "timeout": 30,               // seconds per test
  "concurrency": 4,            // concurrent tests that run at once; 1 runs every test alone
  "entry": "src/server/main"   // cloud runs only: the ModuleScript exporting ignite()
},
"flameworkTest": {             // flamework-test's own settings, never compiled into the place
  "failOnSkip": false,         // a skipped test fails the run (--fail-on-skip)
  "keepAwake": false,          // keep the display on during a Studio run (--keep-awake)
  "lockTimeout": 300,          // seconds to wait for the Studio lock (--lock-timeout)
  "lockHold": 15,              // minutes a window it left open may sit unused (--lock-hold)
  "parallel": 1,               // Rojo projects' windows at once (--parallel)
  "showWindows": false,        // show a test's Studio windows (--show-windows)
  "universeId": "...",         // the testing experience, for a cloud run (--universe-id)
  "placeId": "...",            // the testing place, never the original (--place-id)
  "apiKey": "${ROBLOX_API_KEY:-}",          // the Open Cloud key, from the environment (--api-key)
  "originalPlace": "places/original.rbxl"   // a copy of the original place (--original-place)
}
```

The `testing` section is the place's, compiled into it; its `timeout` is one test's limit, and a
whole run's is `flamework-test --run-timeout`. The `flameworkTest` section is read by
`flamework-test` alone, never by the place. Each key has a flag of the same name in kebab case,
which comes first, then a variable, `FLAMEWORK_TEST_` and the key in capitals
(`FLAMEWORK_TEST_LOCK_HOLD`; the API key's is `ROBLOX_API_KEY`), from the shell, `.env` or
`.env.local`; a switch's variable reads `true` or `false` (`1` or `0`). A cloud run reads no
`parallel` and no `showWindows`. `--fail-on-skip=false`, `--keep-awake=false` and
`--show-windows=false` turn them off for one run. The names from before 2.0.0-beta.0 (the `cloud`
section, these keys under `testing`, `FAIL_ON_SKIP` and the other unprefixed variables, `--show`,
`--timeout`, `cloud test`) are refused, each naming its new one; see the
[testing README](https://github.com/Velover/ExperimentalFlameworkV2/blob/HEAD/packages/testing/README.md#settings).

For a run of several Rojo projects, two windows at once (`"parallel": 2`, or `--parallel 2`; more
when memory allows, about 3 GB a window) is the preferred way. Leave it at 1 for a run that
measures time, such as a benchmark or a timing-sensitive case, since windows running side by side
compete for the CPU and skew the timings, and for one that needs a window's focus, such as input
that needs a visible, focused window (`--show-windows`).

`entry` exists for one reason. An Open Cloud task loads the place but runs none of its Scripts, so
nothing ignites the game there. The runner has to require a ModuleScript and call its `ignite()`
itself, and `entry` names that ModuleScript. In Studio, the place runs its own Scripts, and the
module is up before anything invokes the tests. So a project that only runs its tests locally never
sets `entry`. A cloud command refuses to publish without it.

`activeIn` and `inactiveIn` follow the same rules as everywhere else: `activeIn` needs at least one
of its names active, `inactiveIn` needs none of its names active, and an empty `activeIn` is no
constraint. `TestingPlugin` is the plugin with the file's settings. `createTestingPlugin({ ... })`
overrides them for one plugin, which is what a test harness of your own would use.

## Shipping

Never ship a build with tests on: the remote lets any client run the server's tests. Keep the
`testing` scope out of `.env` and `.env.local` altogether, since every build reads them; the test
script in [Setting up](#setting-up) sets the scope for its own build and compiles again with it set
to nothing afterwards, so `out/` is never left with the host in it. After a watcher that ran with
the scope, compile once without it before you build a place to ship.

Without the scope, the test files still compile and are still copied into the place. A `Tests`
folder registered under the scope is never loaded, though. To leave the files out of the place as
well, give the release build a Rojo project that ignores the folders:

```jsonc
// release.project.json, otherwise identical to default.project.json
"globIgnorePaths": ["**/package.json", "**/tsconfig.json", "**/Tests"]
```

`**/Tests` drops every folder with that name, at any depth (`**/Tests/**` would leave empty folders
behind).

Register such a folder by its own path only with the scope condition on the registration itself, as
in [Setting up](#setting-up): `registerProviders("src/server/Tests", { activeIn: ["testing"] })`.
The release build does not have the scope, so the folder is never looked up. Without that
condition on the registration, the folder is looked up in every build that runs it. That includes
`registerProviders("src/server/Tests")` with the condition only on the classes, and
`ComponentPlugin.fromPath` with the condition only on `includePlugin`. The transformer resolves the
path against the project file without regard to `globIgnorePaths`, so a registered folder that is
not in the place stalls ignition: the registration waits for it, and warns after five seconds that
it is `still waiting for its folder`.

---

Previous: [Scopes](11-scopes.md) · See also: [Running the tests](https://github.com/Velover/ExperimentalFlameworkV2/blob/HEAD/docs/testing/place.md), [Testing in Studio](https://github.com/Velover/ExperimentalFlameworkV2/blob/HEAD/docs/testing/studio.md)
