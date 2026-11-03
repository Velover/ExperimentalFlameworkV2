# Future considerations

Possible directions for Flamework v2, collected after the September 2026 find-and-fix rounds. The
top-priority item comes first. Nothing else here is scheduled. Section 2 records a decision (Immediate
signal behaviour stays supported); the rest are open, and each item says what it would change and why
it came up.

The main concern behind all of them: **a game should not pay, in performance or memory, for a feature
it does not use.** Runtime extinguishing, lazy providers, links and the like are rare in real games,
yet several fixes made the common path do a little more work so those rare cases stay correct.

## Measured and dropped: compressing payloads with `EncodingService:CompressBuffer`

`Networking.Compressed*` was built, measured in Studio on 2026-09-28, and dropped. Roblox already
compresses every `buffer` a remote carries: each on its own, with Zstd at about level 1, kept only
when smaller (measured 2026-09-29). It compresses nothing else: tables, strings, numbers and
datatypes go out as they are, however repetitive. A 500-item inventory is 35.0 KB on the wire as
plain tables and 3.1 KB serialized. Zstd over the packed buffer at its default level made it 3.2 KB,
larger once the frame is counted. Across the payloads measured, Zstd at level 3 changed the bytes on
the wire by -4% to +26% (the small event grew from 35 to 44 bytes), and it added 50 to 300 µs to
each send and receive of a large payload. `Serialized` is where the size win is.

**What would bring it back:** a payload that is huge and sent rarely, such as a map or a save at
join, with a high level chosen for that member alone (a per-member level, not a project-wide one).
- At level 19, a 128 by 128 tile map was 50 KB instead of 67 KB serialized, and took 111 ms to
  compress. Level 3 took 1.2 ms for 65 KB.
- A server that accepts compressed payloads from clients also has to check the decompressed size in
  the frame header before decompressing, and drop a frame of unknown size: 521 bytes can announce
  and fill 16 MiB, 13 ms of work.

## Found and fixed: serializer functions missing after a rebuild in watch mode

**What it was.** Not roblox-ts 3.0.0, the version Flamework supports: a rebuild there gets a new
program and new `SourceFile`s, and 84 compilations in scripted watch sessions over the template and
a copy of a game found nothing.
The next roblox-ts (`3.0.0-dev`, from master since 2026-09-08) hands a rebuild the same `SourceFile`
for a file whose text did not change, and transforms it again when a file it imports changed. The
serializer's generators were kept per `SourceFile`, so the second pass believed the file's `codec`
table and varint helpers were already there: its output called `codec`, `vsize`, `vwrite` and
`vread` without declaring them (TS2304), and on the template the watcher crashed in
`ts.copyComments`. The game where it was seen had a `3.0.0-dev` roblox-ts installed from 2026-09-16
to 09-19.

**What changed** (transformer, 2026-10-06; see the changelog):
- Generators, `NodeMetadata` and the decorator cache are kept per transform pass, so nothing a pass
  built or read outlives it.
- `hoist` takes a type out again when building its functions fails, and the varint and check helpers
  count as there only once built.
- A build-time self-check stops a build whose file calls a `codec` field it never defines, naming
  the type, whatever the cause.
- The same investigation found a second bug, on 3.0.0 too: a literal union's indices, a mapped
  type's fields and the members of a union nothing spells out followed TypeScript's type ids, which
  depend on what the checker created first. A partial rebuild could leave a sender and its receiver
  with different layouts. Every order on the wire is now a function of the types alone.

**Still open:**
- roblox-ts after 3.0.0 is untested beyond the investigation's scripted sessions and their reruns
  with the fix. Run the test suites on it before Flamework supports it.
- The id lists (`incomingIds`, `outgoingIds`) and the order of a file's hoisted definitions still
  follow type ids, so they can differ between a rebuild and a full build. Both are used by name:
  harmless.
- `--writeTransformedFiles` writes each `.transformed.ts` before roblox-ts checks for errors, so a
  build with an error leaves a broken one on disk, though nothing else is emitted.
- A transformer that fails to load is only a warning in roblox-ts: the build goes on untransformed
  and ends with "Found 0 errors".

## Found and fixed: other transformers listed before Flamework's

**What it was.** Found in a game on 2026-10-12, with another transformer listed before Flamework's
in `tsconfig.json`'s `plugins`. The code Flamework generates in a function (an event's send, a
serializer) calls helpers it puts at the top of the file: the varint functions `vsize`, `vwrite`
and `vread`, the `codec` table, guards, macro metadata. They are placed ahead of the top-level
statement that first needed them, and `transformStatement` told a top-level statement by its
`parent` being the file. A transformer that ran first and rewrote that statement (`factory.update*`,
as one for `@rbxts/services` does to a class that uses a service) handed Flamework a node with no
`parent`, so the helpers waited for the next top-level statement that had one.
- If there was none, they were lost, and the build failed with TS2304, `Cannot find name 'vsize'`.
  The build-time self-check (see the section above) passed, since the helpers were handed out.
- If there was one, they landed after the statement that used them, which worked as long as nothing
  called them while the module was still loading.

The rewritten nodes broke other reads of a node's parent or file too, found by a fixture
transformer that rebuilds every node of every statement: a class lost its `flamework:module`
metadata (the module-level check walks the parents); a component whose decorator was rewritten got
no generated config (attribute guards, instance shape, links), silently; and a caller-metadata macro
(`Modding.Caller`), a callsite id, an error reported at a rewritten node, or a rewritten first
statement in a file that gets imports crashed the build.

**What changed** (transformer, 2026-10-20; see the changelog):
- `transformFile` tells `transformStatement` which statements are the file's own; `parent` is not
  read for that any more.
- A top-level statement that succeeds takes everything waiting, so what is left at the end of a
  file was hoisted for statements that failed, and stopped the build already: it is dropped. Left
  without an error, it is a bug and stops the build, naming the file. Placing it at the end of the
  file would compile, but a guard or helper used by code that runs while the module loads would
  still be nil there.
- Positions, text, the module-level check, a member's class and a decorator's class are read from
  the node as parsed (`ts.getParseTreeNode`), which `factory.update*` records as the rewritten
  node's original, so ids and caller metadata are the same as without the other transformer.
- A packed networking call whose surrounding code was rewritten holds its packing statements in an
  immediately invoked function, as a call behind a condition does: with no parents to read, where
  it runs is unknown. That costs a closure per call in such code.
- `packages/transformer/tests/transformerOrder.test.ts`, with `tests/fixture/rewriteFirstPlugin.cjs`
  listed before Flamework's: class declarations rewritten, every top-level statement rewritten, and
  every node rewritten. The fixture transformer loads roblox-ts's own `typescript`: another copy
  numbers `SyntaxKind` differently and silently matches nothing.
- The docs no longer ask for Flamework's transformer first.

**Still open:**
- A transformer that replaces a Flamework call with a node it builds from scratch, rather than
  updating it, leaves no parsed node behind it, and Flamework does not see the call as a macro: it
  is emitted untransformed (no caller metadata, no id), and fails at runtime.
  Not seen in a real transformer.
- Flamework reads positions, callsite ids and a component's class from the code as written: a
  transformer that moves a Flamework call elsewhere keeps the id it had where it was written.

## Found and fixed: generated code that built but did not load past Luau's limits

**What it was.** Luau refuses to load a function with more than 200 locals ("Out of local
registers when trying to allocate x: exceeded limit 200") or one that needs more than 255 registers
("Out of registers when trying to allocate 1 registers: exceeded limit 255"), a module's main chunk
included. roblox-ts checks neither: such a file builds, and fails when Roblox loads it. Measured on
f773f52 by building probes in the transformer's fixture and loading them with Lune's Luau compiler
(`luau.compile`), the first count that no longer loaded:
- in one object's generated functions, however it is reached (`createSerializer`, an event's
  arguments, a hoisted type's `s_`/`w_`/`r_`): 99 fields of a named type (two locals each in
  the read function), 66 string fields (three each), 99 optional numbers, 100 literal-union fields,
  between 91 and 100 `string[]` fields, 70 booleans after a field of no fixed size (three of
  roblox-ts's temporaries each), 100 enums in a tuple or a remote's arguments (one temporary each);
  and the size function of 150 string fields ran out of registers, since a chain of `+` keeps a
  register per term. Fixed-size fields (numbers) take no local and loaded at 300;
- in a nest of objects written out in one function: 40 levels of `{ a: string; b: ... }`, 30 with a
  number and a boolean at each level;
- in a file's main chunk: 99 literal unions (two locals each), about 197 enum tables or guards of
  a serialized union's members (one each), 197 deduplicated types in one `createGuard` at the top
  of a file, 97 callbacks set at the top of a file (`target` and `callback`), 198 call sites of a
  macro with `Modding.Caller.Constant` metadata (each counted with the file's own few locals; at
  220, the function that used them also passed Luau's 200 upvalues);
- in one function: 50 sends of a string (four locals each);
- in the function a guard of recursive types is wrapped in: 198 recursive types.

**What changed** (transformer, 2026-10-20; see the changelog):
- What Flamework adds to a file's main chunk has a budget of 16 locals (`LOCAL_BUDGET`,
  `util/luauLimits.ts`), shared by the serializer's guards, literal tables and enum tables,
  deduplicated guards, `Caller.Constant` metadata and a call site's packing at the top of the file.
  Past it, a serializer's guards and tables are fields of the file's `codec` table, the metadata
  goes in one `macroMetadata` table, deduplicated guards go with their guard into a function called
  once, and a call's packing goes in a `do` block with its statement (in a function, when the
  statement declares a name). On top of the budget come a few fixed ones: `codec`, the varint
  helpers, the zero tally, at most three global aliases and the metadata table. A file within the
  budget comes out as before.
- A function a call site's packing lands in has a budget of 64 (`FUNCTION_LOCAL_BUDGET`), past
  which each send goes in a `do` block with its packing, and so does each send once the function's
  locals, its own and the earlier sends' still live, would pass 150 (`COMPACT_LOCALS`).
- Each generated serializer function (a hoisted type's three, a `createSerializer`'s two, a decoder,
  a call site's packing) is measured once built (`measurePressure`: the locals and registers its
  TypeScript compiles to, with the function's parameters, the temporaries roblox-ts declares for it
  and the registers Luau's compiler takes for each expression, estimated so as never to count
  short; the `Temporaries` class in `luauLimits.ts` has a table of what each shape costs). A send's
  packing counts the locals of the function it lands in that the source shows: its parameters,
  the names declared ahead of it and the locals of the earlier sends still live there (each kept by
  the statement it went ahead of; a send's in a block that has ended is not). Past 150
  locals or 200 registers it is built again compactly: each field or element in a `do` block of its
  own, a read one stored into a table made first, a size added to a running total. It writes the
  same bytes and reads the same values; the goldens did not change.
- Two shapes of code that took a temporary of roblox-ts's for each field now take none. An enum's
  table is a plain table typed by its index, read by indexing it (`enum_KeyCode[n]`): a `Map`'s
  `get` read its index into a temporary, and the table too once it was a field of `codec`, which
  took an object of 99 enum fields past the file's budget out of loading. A boolean is cast to
  `boolean` before it is tested, so roblox-ts writes `if v.b then 1 else 0`, where it read a value
  of no type into a temporary for JavaScript's test (not `0`, NaN or `""`) and copied the two
  arguments before it into two more. A value of another type (with the checks off, or under
  `"warn"`) is now written as Luau finds it truthy: `0`, NaN and `""` write `true`.
- A function that holds guards (a recursive type's wrapper, or one holding deduplicated guards)
  keeps them in a table past 150.
- What still cannot load is a build error rather than a file that fails at runtime: a type's
  function (a `createSerializer`'s, a hoisted type's, a decoder: code whose cost depends on the type
  alone) still past Luau's 200 locals or 255 registers, by the estimate, in the form kept (compact
  unless that is no smaller, or past the limit while the plain one is not), naming the type and that
  form's numbers. There is no margin: a nest of objects takes two locals a level, which the
  estimate counts exactly (99 levels take 199, build and load; 100 take 201, are refused, and
  would not load), and so are nests of lists, maps and sets (35 levels of `Set<...>` take 255
  registers and load; 36 are refused); and a file whose main chunk Flamework's code takes past 200
  locals, counting only those the file is sure to keep (its own imports read as values and
  roblox-ts's `TS` among them). Neither refuses a file that loads. A file past the limit without
  Flamework's code is left to fail as it would. A send's packing (a call's arguments, a remote
  function's result) is never refused: it lands in the user's function, whose temporaries the
  estimate cannot all see, so a refusal would be a guess. Past the limits it is built compactly,
  and where even that is over by the estimate the smaller form is emitted anyway, without an
  error.
- `packages/transformer/tests/luauLimits.test.ts` builds a probe past each threshold above and loads
  it with Lune (`tests/luauLoad.luau`), round-trips two types built compactly and an object of 80
  booleans, and runs a file whose statements past the budget declare what a remote returns; on
  f773f52 the probes past a threshold build and fail to load, except the object of enum fields past
  the budget, which only an earlier version of this change broke. Of the probes at the edges of the
  build errors, f773f52 loads 200 top-level locals, 34 levels of lists, 22 of maps and 35 of sets,
  and, with the type checks off as the fixture has them, not 99 levels of objects, 35 of lists or
  24 of maps, which load now; the build refuses none
  of what loaded there (swept with the type checks off and on: every nest of objects, lists, sets,
  maps, tuples, unions and optionals at its edge, and 270 shapes of fields at 60, 100 and 160 of
  each). It also checks two estimates against Luau's own numbers. Built once with every budget at 0
  and every function compact, the runtime specs passed (520 and 18) with the goldens unchanged.

**Cost.** Below the budgets and the thresholds the code is as it was, but for the two shapes above,
which got faster. Past them, measured in Lune
(`luau.compile` at `-O1`, a million round trips, alternating): a literal union whose tables are
fields of `codec` serializes and deserializes a one-literal value 12% slower than one with locals
(about 0.11 µs on a 1 µs round trip, the smallest payload there is); a union member told apart by a
guard read from `codec` is within noise (±2% of an 18 µs check). A compact function is built only
near or past the limits; forced on for an object of 40 strings and 40 numbers, it wrote the same
bytes and took 0 to 4% longer per round trip than the plain one. A boolean's plain test is faster
than JavaScript's: an object of 70 booleans serializes in 2.06 µs rather than 3.2 to 3.3 (36 to 38%
less; 200,000 calls in each of 5 rounds, alternating), and a tuple of 99 enums reads 3 to 5% faster
by index than through `get`.

**Still open:**
- A plugin's `hoist` and `hoistStatement` add a main-chunk local each, outside the budget; the
  build error counts them.
- A send's packing in a function of the project's own counts the locals the source shows there
  (parameters, names declared ahead of the send, the earlier sends' still live), not the temporaries
  roblox-ts adds for the project's own code: a function near 200 locals by those can still be taken
  past it, and, as a send is never refused, then builds and fails to load as it did on f773f52.
- The build error counts only what it is sure of (a value that is a call, a table or a function; a
  function, class or enum declaration; the names a file imports and reads as values, with the
  module table roblox-ts keeps for several and its `TS`; the imports Flamework added). A file taken
  past the limit by locals Luau may fold into constants, by a re-export, or by roblox-ts's own
  temporaries at its top level still builds.
- The estimate's model of roblox-ts's temporaries and of Luau's registers is written against
  roblox-ts 3.0 and the Luau Lune ships: one that adds temporaries for shapes it does not list, or a
  compiler that takes more registers for one, would need it updated. The refusal has no margin
  below Luau's limits, so a shape the model counts short at the very edge would build and fail to
  load; the sweeps found none (each generated function's estimate against its bytecode).
- A remote with more than about 250 arguments needs more than 255 registers to return them from its
  decoder; nothing reports it.
- A guard of a non-recursive object nested about 126 levels deep runs out of registers, and builds.
- A remote with a tuple argument of about 200 elements (190 load) passes Luau's limit of 200
  upvalues in its arrival guard, and builds.
- An object of about 220 optional discriminated-union fields stops the build with TypeScript's
  TS2563 (a function too large for its control flow analysis) in the compact form.

## Next: don't check again what a serialized member's decoder produced

**The cost today.** An incoming member that travels packed is decoded from its buffer, and then its
generated `t` guards run over the decoded values, just as they do for a raw member. This applies to
a `Serialized` member, and to every member when `networking.serialization` is on.

Measured in Studio on 2026-09-29, streaming 100 entities to one client:

| Variant | Receive cost per message |
| --- | --- |
| `Serialized` message | about 54 µs |
| Its decode and apply alone | about 16 µs |
| A hand-written buffer with the same layout | about 11 µs |

The gap looks like the guards, but that is inferred from the code and not isolated yet:
- `createGenericHandler` builds `incomingGuards` for every incoming member unless
  `disableIncomingGuards` is set;
- the metadata keeps `t.array(t.interface({...}))` for the serialized members.

**Why most of those checks are redundant.** The decoder is generated from the same type, and each
value it produces already has that type:
- numbers come from sized reads;
- strings come from `readstring`;
- arrays and maps come from counts;
- a union member comes from its tag;
- a literal comes from its index.

A payload that doesn't fit fails the decode and is dropped as malformed before any guard runs.

**What a decoded value doesn't guarantee, and must stay checked:**
- values that travel beside the buffer in the blob list: Instances, `unknown`, and datatypes
  without a layout;
- refinements the decoder doesn't imply. For example, an f64 read can give NaN, which `t.number`
  rejects. List every one before dropping a guard.

**The proposal.** For a member whose arguments are decoded from a buffer, emit guards only for the
blob-list slots and for the refinements above, and skip the rest. That could bring a `Serialized`
member's receive cost close to a hand-written buffer's.

**Measure first.** In Studio, receive the same stream with `disableIncomingGuards` on and off, to
confirm the guards are the ~40 µs.

**What must hold.** A hostile client still cannot get a value of the wrong type to a handler.
- A wrong kind in a blob slot is refused.
- A malformed buffer is refused.
- NaN or any other refinement still behaves as today.

**Tests:**
- hostile payloads: wrong blob kinds, NaN, truncated and oversized counts;
- guards emitted only for blob slots, and for members decoded from a buffer only;
- the Studio receive-cost measurement, before and after.

## Small: two cosmetic leftovers in the duplicate provider id error

Both only change how the message reads (found in Studio on 2026-10-02, checking 2db5555). The error is
raised at the same moment, for the same cause, and names the same two registrations either way.

- **A double position prefix.** Every ignition error, this one included, starts with two positions
  inside core before the message:
  `ReplicatedStorage.rbxts_include.node_modules.@flamework-experimental.core.out.module.moduleDefinition:51: ReplicatedStorage.rbxts_include.node_modules.@flamework-experimental.core.out.module.module:182: module 'Ledgers': provider ID was registered more than once: ...`.
  The inner one is where core raised it, and the outer one is added as the error is raised again on
  its way out of `ignite` (roblox-ts's `TS.try`, most likely). Neither helps: the message already
  names the user's lines. **Fix:** raise these errors without a position (`error(message, 0)`) and
  re-raise in `ignite` without adding one, then check every ignition error still reads well (the
  ones that do not name a line of their own may want the inner position kept).
- **A generic-type sentence where nothing is generic.** The hint for an id that is both provided and
  registered ends with "If X is generic, note that type arguments are not part of an id: X<A> and X<B>
  share this one", even for classes that take no type arguments, such as `LifecycleProvider` and
  `Components`. Core cannot see type parameters at runtime. **Fix:** keep the sentence only where it
  can apply (an id of `@rbxts/compiler-types`, which already gets the full generic hint, or an id the
  transformer marks as generic), and update the Lune specs (packages/specs/src/specs/duplicateIds.ts)
  and the place cases (tests/place/src/server/Tests/duplicateIds.ts), which expect the sentence.

## Small: results an AI agent can query instead of reading the whole output

**Today** a run's results only go to the terminal (asked for on 2026-10-02). The summary lists each
section's counts, every failure with its message and every skip with its reason, then a total per
realm, and the exit code says pass or fail. `--json` prints the whole result object instead: every
test's status, duration, error and skip reason, about 430 tests for the place's two realms. An AI
agent (or a CI job) running the tests has to read all of that into its context, or redirect the
output itself and grep it, to learn what one test did.

**Idea:** make the run's output small and its details queryable.

- **A results file per run, at a known place.** Every `test` / `studio run` / `cloud run` writes the
  full result of each project and realm to a file (`--results <file>`, defaulting to something like
  `.flamework-test/last-run.json` beside the config, outside the Rojo tree and gitignored), and the
  last line of the run names it. Written on a failed or interrupted run too, with what ran.
- **A line per test, made for grep.** Next to the JSON, a plain-text form with one line per test:
  `<project> <realm> <section>/<test> PASS|FAIL|SKIP <ms>ms`, then the failure's message or the
  skip's reason indented below it. An agent greps for `FAIL` or a test's name and reads only those
  lines.
- **A short terminal summary for agents** (`--brief`, or a setting): the totals, the names of the
  failed tests and the results file's path, nothing else; the details stay in the file.
- **A query command over the last run:** `flamework-test results [--failed] [--skipped]
  [--section <name>] [--grep <text>] [--json]`, printing only the matching tests with their full
  messages, so an agent asks for exactly what it needs instead of rerunning or reading everything.
- **JUnit XML** (`--junit <file>`) is the same data for CI systems that show test reports.

Decide the default location and name, how many runs are kept (the last one, or one per project
and realm), and that nothing of it is read by the place.

## Next: obfuscating networking separately from everything else

**Today one switch does it all.** `"transformer": { "obfuscation": true }` turns on, together:
- networking: event and function names hashed and their order shuffled, middleware keys hashed,
  key-obfuscated handler members, and the remote folder names, which come from callsite uuids seeded
  by the build, so they change with every plain build
  (`transformations/macros/intrinsics/networking.ts`, `transformAccessExpression.ts`,
  `getCallsiteUuid` in `transformUserMacro.ts`);
- everything else: class and interface ids (through `idGenerationMode`'s default), glob strings,
  text hashed by `Modding.Obfuscate`/`Hash` macros, and `Caller.Uuid`.

Only the ids can be separated now, by setting `idGenerationMode` explicitly (`"full"` keeps them
readable with the switch on). Nothing lets a game obfuscate its remotes but keep the rest readable,
or the other way round.

**Why a game wants them apart.**
- Hide what the remotes are called from exploiters, while keeping readable ids and paths in error
  messages and logs.
- Or obfuscate its code's structure while keeping remote names stable across builds: network logs
  stay readable, and remote names don't churn with every plain build.

**The shape (decided October 2026, before beta).** The config takes
`obfuscation: boolean | { networking?: boolean; text?: boolean }`:
- `true` stays the shorthand for everything, byte-identical to today's `true`;
- the object turns on each group above on its own: `networking` for the remotes, `text` for glob
  strings, `Modding.Obfuscate`/`Hash` text and `Caller.Uuid`;
- the object has no `ids` key: `idGenerationMode` alone governs the ids, so two keys never control
  one thing. `obfuscation` only picks its default: `"obfuscated"` when `obfuscation` is `true` or
  the object asks for it (how it asks is left to the feature's design), `"full"` otherwise, and an
  explicit `idGenerationMode` is always what the build uses;
- a seed of networking's own, if one is wanted (so a game can pin remote names without pinning
  everything else; today `transformer.salt` pins the whole build's seed and warns), is
  `obfuscation.networkingSalt`, not a new top-level key.

Widening the boolean to an object is additive, so nothing changes in code until the feature is
built.

**What it touches.** The transformer config type and schema (each group with its default stated),
every `state.config.obfuscation` / `obfuscateText` / `obfuscateArray` call site (each is told which
group it belongs to), `getCallsiteUuid`'s seed, guide 09's Obfuscation section, the CHANGELOG.

**Tests:** each group on and off on its own; the emitted names in each case; the shorthand is
byte-identical to today's `true`; the ids follow `idGenerationMode` when it is set; remote names
stable across plain builds with networking off and everything else on; Studio round trips on both
realms with networking obfuscated.

## Later: batching event calls into one send per frame

**The idea.** A game that fires the same event many times a frame (a fast gun's shots, hit markers,
particles, many entities' state) makes one remote call per fire. Batching queues those calls and
sends them once per frame, as one remote call per player: the packed payloads back to back, each
tagged with its member. As far as we know, Roblox doesn't hold remote calls for a fixed tick (a call
goes out with the next network send; confirm it in Studio), so a batch flushed on Heartbeat adds at
most one frame of delay.

**What it would save** (not measured yet):
- the engine's per-call overhead: every remote call carries its own header, and a batch pays it once;
- work on the receiving side: one engine event instead of N, where v2 also runs each handler on its
  own thread;
- bytes: Roblox compresses what a remote carries, and N similar records in one call should compress
  better than N separate calls (not measured).

Zap, Blink and ByteNet all batch per frame, which suggests the gain is real for this kind of traffic.

**How a game would ask for it** (to decide; it should be explicit):
- a marker per member, composable like `Raw`, `Serialized` and `Unreliable`:
  `Networking.Batched<Fn>`, with `Unreliable<Batched<Fn>>` for an unreliable one, not a
  `BatchedReliable`/`BatchedUnreliable` family (`SerializedReliable` and `RawReliable` were dropped
  before beta for that reason). Every fire of that member goes through the batch, and the wire
  format stays fixed per member;
- or a method at the call site, `Events.shot.queue(...)` next to `.fire(...)`. One member can then be
  sent either way, but the receiver has to accept both forms.

Either way it builds on the packed-buffer path that `Networking.Serialized` adds.

**What must hold.**
- Order: calls in one batch arrive in the order they were queued. A batched call and an unbatched
  one from the same frame can arrive in either order; the guide has to say so.
- Unreliable batches: a lost packet loses every call in it, and a batch is split to stay under the
  unreliable payload limit.
- Batches from clients are untrusted: a cap on the calls in one batch, and every call still goes
  through its guards and middleware, so a rate limit still counts each call.
- The server keeps a queue per player. `broadcast` and `except` feed every queue they reach, and one
  flush per frame sends them all.
- Events only: a function's caller waits for its answer, so batching functions buys little.

**What a game can do today:** one event that takes an array (`shots(list: Shot[])`), filled during
the frame and fired once. With serialization on, the array is packed tightly. Batching would make
that automatic for any member.

**Measure before building,** in Studio: N small fires in one frame against one fire carrying an
N-item array, for bytes sent (`Stats`) and receive time, reliable and unreliable, with and without
serialization; and when remote calls actually leave, frame by frame.

**Tests:** order within a batch; `broadcast` and `except`; the cap per batch; an oversized
unreliable batch being split; guards and middleware per call; Studio round trips on both realms;
the measurements above.

## 1. Performance and memory cost of each feature

The table below started as an estimate from reading the code (September 2026). The rows this release
worked on were then measured in Studio, before and after, with `core.profiling: false` (Studio
profiles by default, so Studio frame times overstate the loops). The other figures are still rough,
order-of-magnitude estimates. It assumes a typical game with a few hundred providers, 1–5k tagged
component instances with streaming bursts, a few dozen busy remotes and 20–50 players.

### Ranked by impact, highest first

| # | Feature | Cost | Paid when the feature is unused? |
| --- | --- | --- | --- |
| 1 | Per-frame events (`onTick` / `onPhysics` / `onRender`, ticking components included) | **Measured.** At 1,000 listeners: about 530 µs per frame and no garbage (before this release: about 780 µs and 80 KB per frame; with profiling on, about 1,450 µs and none, before about 1,900 µs and 144 KB) | Barely: one extinguish check per frame, and the late-provider check only when there are late providers |
| 2 | Receiving an event (guard, middleware chain, dispatch) | **Measured.** About 3 µs and 80 B per event, with or without one middleware (before: about 20 µs and 18.5 KB, or about 35 µs and 30 KB with one middleware) | No: plain calls, no Promise, no extra coroutine |
| 3 | Adding a component (tag, stream-in, eager `getComponent`) | **Measured** for an instance with two components: about 4.0 KB of Lua heap kept per instance and 8.1 KB allocated per tag add (before: 6.4 KB and 14.6 KB); about 50 µs per tag add and 24 µs per hand add at 5k | Partly: see "Still paid" below |
| 4 | Attribute tracking | One `AttributeChanged` connection per instance that fires for any attribute, plus one connection per declared attribute | Yes, even when every attribute has a default and can never go invalid |
| 5 | Removing a component | **Measured** at 5k instances: about 20 µs per tag removal and 10 µs by hand (before: about 300 µs, because each removal counted every id's global set) | Partly: the lifecycle plugin's provider-list scans remain |
| 6 | Tree watching (`Watching`, or client `Contextual` for non-atomic models) | 2 connections and ~0.5–1 KB per watched node | No (off by default on the server) |
| 7 | "Waiting for criteria" warning timers | One `task.delay` thread (~1–1.5 KB) per unqualified instance for up to 5 s; streaming bursts pay it for most instances | Yes: a diagnostic that runs in production |
| 8 | Remote function round trip | **Measured.** The caller makes one Promise, about 7.6 µs and 6 KB per invoke; the server about 6 µs and 0.4 KB per request (before: about 33 µs and 20 KB, and about 50 µs and 46 KB). 2,000 concurrent calls settle in about 250 ms instead of 450–470 ms | No |
| 9 | Polymorphic lookups (`getComponents` / `getAllComponents` by class or interface) | No per-instance index any more; `getComponents` walks the instance's own components (about 0.4–0.5 µs) | No |
| 10 | Links | Every add or remove of class X runs the handler of every link that watches X, anywhere: O(links × adds); ~2–4 KB per link per owner | No |
| 11 | Component constructor dependencies | An observer per dependency per instance (~0.3–0.5 KB); tracker tables are made on first use | No |
| 12 | Re-entrancy guards (user re-entry under both modes, Immediate signal behaviour) | About one Set and ~10 hash operations per add or remove (under 1 µs); under Immediate, a `task.defer` per destroyed or unparented tagged instance, per component class | No: Deferred games need the table operations too (user re-entry), and never take the re-check (section 2) |
| 13 | Observer attachment and refusal rollback | **Measured.** Attach plus detach allocates about 840 B (before about 2.25 KB); `Flamework.implements` allocates nothing | No: the rollback is a count |
| 14 | Dependency resolution misses (function providers, imports) | An O(providers) walk per miss (~5–20 µs at 300 providers); function providers are never cached | No |
| 15 | Provider `onInit` / `onStart` machinery | A thread and two wait-map operations per provider `onInit`, ~2–5 µs per provider, once at ignition; a provider whose constructor took nothing still initialising does not wait | Partly: the thread and wait map serve extinguish cycle detection |
| 16 | Ignition | Dominated by requiring the registered ModuleScripts; provider construction is O(providers²) finds (~2–5 ms at 300) | Scopes and imports are nearly free |
| 17 | Component signals (`onComponentAdded` / `onComponentRemoved` / `onAttributeChanged` / `waitForComponent`) | A dispatch per connection; `onAttributeChanged` creates one BindableEvent per component per attribute | No |
| 18 | Sending an event | ~0.5–1 µs on top of the engine's fire; `except` is O(players²) | Argument trimming is ~0.1–0.3 µs |
| 19 | Rename following (`watchRenames`) | O(children) per child added, O(n²) when a model's children stream in one at a time | No (off by default) |
| 20 | Profiling | See row 1 | No on live servers |

Considered and negligible: runtime extinguish, imports and lazy providers when unused; scopes (judged
at ignition); `Dependency<T>()`; serialization off; obfuscation (compile time only); the testing
plugin with its scope off; links, dependencies and rename following when unused; Immediate handling
in a Deferred game (no threads); per-player bookkeeping; per-remote setup; `createClient`.

### Still paid without using the feature, with the cheapest change

Done in this release: Promise plumbing on received events and requests, the per-frame set copy and
closures, error text and metadata walks on every add, eager tracker tables, the per-instance
polymorphic index, the observer rollback list, and the quadratic removal. What is left:

| # | Cost | Cheapest change |
| --- | --- | --- |
| 1 | The attribute criterion | Don't connect it when every guarded attribute has a default; otherwise check only the attribute that changed, synchronously. |
| 2 | Warning timers in production | One shared sweeper thread. Decided before beta (October 2026): `warningTimeout` stays 5 everywhere, Studio or not, since changing a default after beta changes behaviour; make the timers cheap instead. |
| 3 | Provider-list scans when a component is removed | Return early for components in the lifecycle plugin's remove path. |
| 4 | `addComponent`'s `try`/`finally` | It compiles to `TS.try` with two closures per add; a `pcall` of a static function would avoid them. |
| 5 | A Maid per component | Created even when the component has no attribute connections; make it on first use. |
| 6 | Each tracker entry's attribute watch | A `deferOnce` object and closures per entry; share one per class, or make them on first use. |
| 7 | `GetAttributes` on every add | Skip it when the component declares no attribute guards. |

## 2. Immediate signal behaviour: kept

Decided in September 2026: Flamework keeps supporting Immediate signal behaviour.

Dropping it was considered because Immediate runs every handler inside the write that fired it
(`SetAttribute`, `AddTag`, `RemoveTag`, a `Parent` change). Flamework's own code is then re-entered in
the middle of constructing, removing or announcing a component. Five of the components bugs found in
Studio happened only under Immediate, and one contract (`onComponentRemoved` before or after `destroy`)
differs between the modes.

Why it stays:

- **Many games run Immediate without choosing it.** Roblox documents `Default` as "currently
  equivalent to `Immediate`", to switch to Deferred at some later point. Only places created from
  Studio's templates are set to Deferred directly. A Rojo-built place whose project file does not set
  `SignalBehavior` gets `Default`, and that is how most roblox-ts games are built. The `default` and
  `streaming` projects of this repository's test place (`tests/place`) are among them.
- **A Deferred game pays almost nothing for it.** This comes from an analysis of the code; the figures
  are estimates, not measurements.
  - **Nearly all of the re-entrancy guards are needed under Deferred too.** They also protect against
    user code calling back into Flamework synchronously, which happens under both modes: the
    constructor, `onInit`, `onStart` (until it yields), `destroy` and `waitForComponent` callbacks all
    run inside Flamework's own work. They cost about 10 table operations and one small Set per
    component add or remove (0.5–1 µs per add and remove, nothing retained).
  - **Only two pieces exist purely for Immediate:**
    - the `task.defer` re-check when a tagged instance is destroyed or unparented, one thread per
      component class on that instance, which is never taken under Deferred;
    - networking's `departedPlayers` set, one insert per player leaving.
  - **Removing the re-check would make components leak silently under Immediate:** `destroy` never
    runs and the component keeps ticking.
  - **Core has nothing Immediate-specific,** and networking's own signal behaves the same in both
    modes.
- **What dropping would buy is maintenance, not speed:**
  - one contract per API (three differ today);
  - about 60–80 lines of docs and 35 of the Lune harness;
  - half the test place's matrix in `tests/place` (8 realm runs down to 4).

  Against that, 118 of the 135 Lune component cases run on the harness's Immediate model and would
  need rework.

Worth doing anyway, and cheap: recommend Deferred in the getting-started guide, and set
`SignalBehavior` to `Deferred` on `Workspace` in the Rojo project of new places. Games then start on
the behaviour Roblox recommends.

If this is reconsidered, for example once Roblox switches `Default` to Deferred:

- **Detect Immediate at ignition.** A script cannot read `workspace.SignalBehavior`. Instead, fire a
  private `BindableEvent` and check whether its handler has already run when `Fire` returns. This costs
  about 10–30 µs, once.
- **Warn rather than error.** An error would break existing Rojo places on upgrade.
- **Keep the destroy re-check until then.**

Not yet checked in Studio:

- Roblox's docs give a deferred re-entrancy limit of 10, while the harness notes record 80 measured in
  Studio.
- Whether `PlayerRemoving` is deferred.
- Whether `AncestryDeferred` would fool the detection above.

## 3. Simpler rules for rarely used features

Most of the complexity came from a few features, each of which produced several bugs. Possible simpler
rules:

| Feature | Bugs it produced | Simpler rule to consider |
| --- | --- | --- |
| Extinguishing modules at runtime, with imports, yielding hooks and several threads | about 10 | An import cannot be extinguished while an importer is extinguishing (raise a clear error instead of waiting); or extinguish does not wait on yielding hooks. Most games ignite once; per-player modules are the main real use. |
| Lazy providers with a full lifecycle after ignition | about 8 | Lazy providers get `onStart` only, or their `onInit` runs synchronously at construction and may not yield. |
| Component constructor dependencies kept exactly in sync | about 7 | Dependents rebuild lazily on the next `getComponent` instead of being re-driven through every add, remove and re-add. |
| Links (child and attribute links, rename following, optional defaults, long chains) | 6 | Drop optional-link defaults and rename following; child links could become plain `getComponent` lookups. |
| Observers that can refuse an attachment (all-or-nothing rollback) | 3 | Observers cannot refuse; an error in `onAdded` warns instead. |

## 4. Testing

- **Studio is the source of truth for engine behaviour.** The Lune harness now matches Studio for
  everything the specs use, but it is a second engine to keep faithful. Keep Lune for pure logic and
  run anything that depends on signal order, deferral, the tree or replication in Studio.
- **Validator rounds find contrived cases once the real bugs are gone.** Later rounds kept finding
  thread interleavings no game writes, and each fix added machinery the next round could attack. Stop
  earlier, and put such cases in section 5 instead.
- **For a later beta: leak tests beyond components and lifecycle.** Today only those two have them:
  weak-reference checks that an object is collected, and checks that Flamework's own tables empty.
  Add the same for networking (a player's and each connection's state once they leave or a
  handler disconnects), function callbacks, middleware chains and pending invokes after a timeout or
  cancel, the serializer's per-call buffers and caches, and the testing runner between runs. Add a
  soak test too: a long loop of adds, removals, hides and fires that watches the heap (`gcinfo()`
  or `collectgarbage("count")`, both work in Lune and Studio) and fails on steady growth. Watch
  through a weak-valued list read with `#`: a weak-keyed Map read with `size()` keeps its last key
  in a register of the counting function, so it never sees the object go.

## 5. Known limits, not being pursued

Edge cases found and deliberately left alone, because the fix would cost more than the case is worth:

- **core:** an unrelated thread's `extinguish()` of an import can skip waiting for an importer that is
  waiting on a pending `async` `onInit` Promise, so the import is released first.
- **core:** if the thread running an `onInit` is cancelled, the `ignite()` that started it waits
  forever.
- **core:** a lazy provider whose `onInit` waits for one of its own dependents hangs, as it would for
  eager providers.
- **core, per-player modules:** checked in Studio (September 2026). A *lazy* per-player data provider
  whose `async` `onInit` is still loading when the player leaves extinguishes cleanly: `extinguish()`
  returns at once, nothing starts or ticks, nothing is left behind (the async body itself still runs to
  its end). With an *eager* provider there is no `Module` handle until `ignite()` returns, and the
  module also stays Igniting while an import's lazy `onInit` that provider takes is still loading;
  `extinguish()` through an injected `Module` mid-load raises "invalid state … got 'Igniting'" and the
  module stays ignited, and `onStart` can run for a player who already left. Load per-player data from
  a lazy provider, or make the load reject when the player leaves (then `ignite()` raises and the
  module is released).
- **core:** a thread doing an unrelated Promise's work can join a lazy-provider batch: with two
  `async` lazy `onInit`s pending in separate turns, a provider one of them resolves can join the other's
  batch. A lazy provider resolved from any `async` function while another's `async` `onInit` is pending
  waits for that whole `onInit`, and hangs if that `onInit` waits for it.
- **core:** dependency waiting is not transitive. A provider waits for the pending `onInit` of the
  providers its constructor takes directly; a provider in between with no pending `onInit` of its own
  is not followed (give it an `onInit`, even an empty one, or take the store directly). A transitive
  wait was considered: the module would record every provider's constructor dependencies, including
  providers that implement no lifecycle event, and the wait would follow them. Not done, to keep the
  lifecycle's waiting simple.
- **core:** an `onInit` that, after it has yielded (an `async` `onInit` after an `await`, or a Promise
  callback), ignites a module taking the provider it initialises waits for itself until the import is
  extinguished, because such a thread cannot be told apart from unrelated Promise work. After 5 s a
  warning names both providers. An ordinary load that is ambiguous in the same way and lasts longer
  than 5 s also warns once, then completes; a networking function's `predict` runs its callback as
  Promise work, so a module it ignites falls in that case. Before any yield, or from a thread the
  `onInit` resumed, it is exempt.
- **core:** a thread that a provider's `onInit` `task.spawn`s synchronously and does not wait for is
  treated as part of that `onInit`: an eager provider ignited on it does not wait and runs before that
  `onInit` ends.
- **core:** an ignition that an import's lazy `onInit` waits for through a path the wait cannot see
  (for example a `task.defer`red ignition it then waits on) hangs. This is the lazy-dependent hang
  above, now also for eager providers and for providers with only `onStart` or per-frame events.
- **core:** a lazy provider with only per-frame events and a constructor dependency ticks one frame
  later than it used to, because it gets a turn; resolved from Promise work while another lazy
  provider's `async` `onInit` is pending, it joins that turn and does not tick until that load ends.
- **core:** on the late path, a turn stops early when a dependency's own module begins to extinguish
  while this one does not; this needs a dependency from a module that is not an import (a function
  provider handing out another module's lazy provider).
- **core:** the refusal rollback counts the observers it told; an `onAdded` that starts observing an
  interface already walked makes the rollback tell the wrong observers.
- **core:** per-frame callbacks are called with trailing `nil` arguments (`onTick(self, dt, nil, …)`);
  only a vararg callback counting `select("#", ...)` sees them.
- **core:** `constructed`'s pass over providers without `onInit` that have dependencies rescans its
  map on each step, quadratic in their number; not measurable at normal sizes.
- **core, components, networking:** per-frame callbacks, component `onStart`s and networking handlers
  run on recycled threads. A thread cancelled or closed while parked is dropped, but code that keeps
  the thread it ran on (`coroutine.running()`) and cancels it while it runs another job cuts that job
  short (a networking function request is then never answered: `Timeout`, or never with
  `math.huge`); a stray resume of a parked thread prints `attempt to call a nil value` and ends.
- **components:** after a linked component is removed by hand, a child that moves elsewhere while its
  owner is down stays watched until a new child of that name arrives.
- **components:** the removal of an invalid component (its `onInit` raised) is not announced, so an
  owner that cleared its own optional link from its constructor is not covered.
- **components:** constructions on different threads share one dependency resolver; if one's
  dependency resolution yields (a lazy provider whose constructor yields), the other can resolve its
  later parameters with the first one's instance and metadata.
- **components:** a class with no links of a kind shares one frozen empty `childComponents` /
  `attributeComponents`; a cast write into it raises.
- **components:** a component that keeps its finished `onStart`'s thread and `task.cancel`s it in
  `destroy`, removed synchronously from inside another component's `onStart` running on that recycled
  thread, raises `cannot cancel thread` from `destroy`.
- **networking, destroyed scripts:** the first `connect` of an event in a realm starts listening to
  its remote in a `task.defer` from the connecting thread, so the listener belongs to that script. If
  that script is destroyed, the event stops for every handler on that side, and connecting again
  does not restart it. roblox-ts projects never destroy their scripts, so this is not pursued.
- **networking:** a sender created inside the leaving player's own `PlayerRemoving` handler never
  settles an infinite-timeout invoke of that player under Default or Immediate signal behaviour.
- **networking:** a function or middleware result that is a table with a callable `andThen` but no
  Promise metatable is treated as a Promise; the call raises and the caller gets `Unprocessed`.
- **testing:** with obfuscation on, the tests in `tests/place` that look events up by their plain names
  fail. The tests are at fault, not the packages.
- **testing, `flamework-test` windows:** the MCP proxy names a window by its file name only and
  reports no process, so telling a run's own window apart rests on titles and timing:
  - a registered window of the same file name in another case (`Place.Default.rbxl`) makes a run
    wait out the open timeout and then refuse with "has not registered", which is not true; the
    refusal also lists registered same-named windows as unregistered;
  - a titled same-named window that never registers holds a run for the open timeout before it
    refuses; a stale entry of a window that just exited, at the same moment as another same-named
    window opening, could still be mistaken for the run's own;
  - `studio open` takes no claim, so its "connected:" line can name another same-named window (it
    drives nothing);
  - the claim that makes same-named runs take turns lives in the TEMP folder, so runs with another
    TEMP (another user, CI) do not take turns; a claim holding a reused PID or an empty file makes
    the run wait, naming the wrong process, until the 10-minute refusal; two runs taking over one
    stale claim at nearly the same instant can both fail or both hold it.
- **core, path registration of unexported classes:** only classes at a file's top level or in a
  namespace body are recorded against their module, not ones in a top-level `if` or loop body. A
  module that declares its own top-level `script` records its classes against that value. A cloned
  ModuleScript that is required again records its classes a second time, and the record keeps them.
  A new transformer with an older core, or the reverse, silently falls back to exported classes only.
- **core, the explanation of a failed resolution:** it covers only module-level classes that have
  loaded; any other id keeps the plain message. A component that is registered but scoped out is
  explained as "no ComponentPlugin of this module registers it" (Components' own list of skipped
  classes is not consulted). For a plugin-provided class such as `Components` in a module with no
  component plugin, the advice opens with `registerProviders` / `registerClassProvider`, which cannot
  help; "include the plugin that provides it" is further down the same list. Under Lune, "defined in"
  prints `Instance<name>` rather than a full path.
- **transformer, the component diagnostic:** `Dependency<typeof SomeComponent>()` is refused too. A
  function provider registered under a component class's id is refused for constructor injection,
  which has no escape; `Dependency<T>(undefined, id)` is the escape for the macro.
- **core, `loadOrder`:** objects handed over with `provideInstance` join before any provider, so an
  `onInit`/`onStart` on one (none exists today) would precede every `loadOrder`. A lazy provider
  resolved during ignition runs `onInit` where it was resolved, and `onStart` at the default 1.
- **packaging:** the peer range `^2.0.0-beta.1` stops matching at the first 2.1.0 prerelease; widen
  it when one ships.
- **core, components, left-out folder registrations:** only a registration's own condition keeps its
  folder from loading (a failing inclusion also skips the registrations a plugin's setup makes); the
  module's `ignite` condition, a class's condition and an `includePlugin`
  condition around `ComponentPlugin.fromPath` do not. The explanation of a miss matches a loaded
  class to a left-out folder by its ModuleScript's ancestor names, so a moved or renamed ModuleScript
  (or StarterCharacterScripts) is not matched. It can mislead in unusual setups: a non-provider under
  a left-out folder is told to change the scopes; with the same folder registered twice, or a parent
  left out and a child kept, a loaded non-provider is told nothing under it is registered; a provider
  only re-exported by a left-out folder is told to add its folder; an alias with a missing target or
  a function provider returning nil, in a module with left-out registrations, is said to be
  registered by nothing. An id nothing has loaded gets the list of every left-out registration. In
  the Lune harness, the scope override in force at the builder call decides.
- **transformer, the empty-glob warning:** it is a logger line, not a TypeScript diagnostic, so it
  has no code frame and, in watch mode, prints after "Found 0 errors". A glob that matches only
  files outside the Rojo tree, or only empty folders, registers nothing without a warning. Several
  empty globs in one chain warn in reverse source order. An element-access call of a glob macro
  (`builder["registerProvidersGlob"](...)`) is not recognised as a macro at all.
- **transformer:** a computed, key-obfuscated networking handler member passed directly to a macro
  (`pass(server[name])`) is a compile error ("must be accessed directly"), as the same expression is
  anywhere else. Callsite uuids depend on the source file's line endings, so one commit checked out
  with CRLF and with LF emits different remote names.
- **transformer, config file and `$schema` line:** a place whose tsconfig is below the package root
  and that has no config file gets no file and no `$schema` line (by design: a created file there
  would hide a shared root one). Once a root place's first build creates the root file, a place
  below with no file of its own reads `.env` from the root instead of its own folder. The
  line-adding edit keeps the file valid but is naive in rare shapes: an unquoted `$schema` key gets
  a second, quoted one; a symlinked config is written through to its target with a path relative to
  the link; non-UTF-8 bytes become U+FFFD; with CR-only line endings the line lands on the brace
  line; a first line that opens a multi-line block comment is skipped. `flamework-test` ignores a
  tsconfig entry's `configFile`, and `rbxtsc --type package` on an unscoped project counts as a
  game. A killed transformer test run can leave `compileProbe`'s `src/<name>.ts` probe files in the
  fixture.
- **typings:** `@rbxts/types` 1.0.955 has 14 errors of its own under a plain `tsc` without
  `skipLibCheck`. The test-harness hooks are hidden from the typings but still exported by core's and
  testing's Luau. The transformer's `ComponentsRuntimeConfig` type lacks `attributeWarningTimeout`,
  and the schema's default of 5 for it ignores the fallback to `warningTimeout`.
- **harness:** `ValueBase.Value` and its `Changed` are not modelled; `typeof` of an enum item is
  `"table"`; `GetAttribute` returns the same handle each read; a `task.defer` chain outside a deferred
  batch is not capped at 80.
- **docs:** the harness sections of `docs/reference/internals.md` still describe the old harness.
- **core, `requireModules`:** from a StarterCharacterScripts folder the server's message names the
  client, but a client refuses that folder too ("StarterPlayer only supports StarterPlayerScripts").
  The other-realm check and `findRbxPath` branch on `IsClient()` alone, which is also true in Studio's
  Run mode; core never loads there today, because roblox-ts's `TS.getModule` waits on `game.Loaded`.
  `findRbxPath`'s own `game.Loaded` wait cannot be reached from game code for the same reason.
- **core's shipped docs:** links to the rest of the repository point at `blob/HEAD`, not at the
  installed version, so they can drift after a release. `scripts/links.mjs` does not treat `\r\n\r\n`
  as a paragraph end, treats 4-space indented code as prose, and knows only inline links; the docs
  use none of these. Repacking core from `node_modules` fails on its `prepack` (`../../scripts` is not
  there; `--ignore-scripts` works), and core was never installable from git (no `out/` in git).
- **harness:** `WaitForChild` with a timeout returns nil at once instead of yielding up to the
  timeout for a child that appears meanwhile.
- **core, path registrations:**
  - On a client, a first look that misses waits for `game.Loaded` before looking again, so in a big
    place ignition can start later than the folder arrived.
  - With `disableDefaultLifecycle()` and a lifecycle plugin included after the ComponentPlugin, tags
    are watched before the providers start.
- **transformer, the path warning:**
  - A `$path` nested under an out-mapped folder whose key equals a source folder gives the place two
    folders of that name. The warning judges only one of them.
  - A project-only Folder (`$className`, no `$path`) under a `$path` is warned "no such file or
    folder".
  - Silent for a folder holding only a model without a ModuleScript, only a `package.json`, or only
    `.server.ts`/`.client.ts` scripts, although the place gets no module there.
  - A case-sensitive source folder holding both `Mods` and `mods` is merged by a case-insensitive
    `out/`.
- **testing CLI:**
  - A window the user opened on the very place file a run builds is treated as left from an earlier
    build: asked, then ended.
  - `studio close --studio <name>` ends the window but leaves Studio's lock file beside the place.
  - When one realm's call fails, the other realm is judged without the entries no realm matched.
    The run still fails.
- **docs:** guide 09's root-anchored `.gitignore` patterns assume the game is at the repository root.
- **transformer, networking call sites:**
  - A call through a generic whose constraint includes `undefined`, reached with `!`
    (`s!.fire(v)`), is an intersection, so a mix of packings there is not refused.
  - A cast that lies about the member's type (`client.serPing as typeof client.plainPing`) is sent
    as the cast says, like a widened interface.
  - An intersection of two members packs its list as a blob.
  - An event and a function in one union, called directly, fail to build with a TypeScript error on
    the generated code instead of the packing error.
  - Same-mode argument lists that TypeScript reduces (`(v)` with `(v, extra?)`), and lists that
    differ only in field order or written union order, are not caught.
  - `readonly` against mutable arrays is refused as "argument lists differ", though both encode the
    same.
  - An argument list whose element after the rest may be `undefined` rejects a valid call that passes
    `undefined` there, because the trailing nil is trimmed.
  - A function whose argument list has elements after the rest has the result type `never`, so it
    cannot be given a callback (as before).
- **transformer, serialization:**
  - The ambiguity warning is keyed on TypeScript's union type, so the same union spelled through
    another alias or a generic is warned again. It can also warn when a third member takes the
    values of the two it names whole.
  - An `f32` member takes any number in its range and rounds it (a whole number above 2^24, or 0.1).
  - -0 in an integer or `varint` member arrives as 0.
  - A `string8` member's length limit is not part of the ordering, so a long string meant for a
    `string` member can raise.
  - A discriminant is tested before collections, so a map that happens to hold the discriminant key
    is taken for the object.
  - A class-instance blob next to an all-optional object is sent as `{}`.
  - A payload nested about 20,000 levels deep raises "stack overflow" (caught) instead of
    "malformed payload".
  - Luau limits: what Flamework generated past them is fixed (see "Found and fixed: generated code
    that built but did not load past Luau's limits" above), with these left:
    - a recursive type with about 20 or more nested object levels between the places it reaches
      itself overflows the stack before the guard's 1,000-level limit: the check raises "stack
      overflow" rather than refusing the value (it does not hang);
    - the fixed main-chunk locals a file's code can bring (`codec` for a width check, a `math` or
      `error` alias under a `catch`, the varint helpers) still take a file already at Luau's 200
      past it: a build error now, when the file's own locals are ones it can be sure of;
    - the other items under "Still open" in that section.
  - Width checks and generated names (2026-10-01):
    - `catch (table)` and `catch (type)` break roblox-ts's own `table.insert` and `type(...)`,
      packed or not.
    - Guards built outside the serializer (tuple guards, `createGuard`, component guards, and the
      receiving guards of `createServer` and `createClient`) are not checked for hidden global
      names. A module-level `type Array<T>` of a project's own still breaks the tuple-rest guard
      and spread sends.
    - A width failure in a spread argument list names no index (`'many' []`).
    - The two-width build error names a type as written only where the serializer reaches its
      declaration. Elsewhere (under an optional property, a union member, a generic argument)
      TypeScript's printing shows, `_flamework_` properties included. A type interned by an
      earlier `typeof x` in the file is named `'typeof x'`, a comment inside the written type is
      kept, and the outer types of the chain still print `never`.
    - A union of two members of the same width (`(Implicit.u8 | OwnStrict8)[]`) keeps a second
      tag branch that is never taken.
- **transformer, watch mode and incremental builds** (what a user does about the config is in guide
  09, "Watching"):
  - roblox-ts recompiles a changed file and every file that imports it, directly or not. An edit to
    a global declaration (a global `.d.ts`, `declare global`) recompiles none of the files that use
    it, so their guards, serializers and roblox-ts's own lowering (`.size()`, `#`) stay as they were
    until those files change or the watcher restarts.
  - The same for a module augmentation (`declare module "./b"`) in a file the user of the type does
    not import.
  - `flamework.config.json` and `.env` are not watched: an edit starts no rebuild, and the watcher
    keeps the values it started with until it restarts.
  - Deleting or renaming the only file that calls a glob macro leaves its glob in `flamework.build`,
    so `globs.json` keeps a key that a clean build would not have. Nothing reads it.
  - With `short`, `tiny` or `obfuscated` ids, a watcher numbers a new class after the table's count
    and keeps the entries of deleted ones, so its ids differ from a clean build's; they stay
    consistent within the watcher.
  - Two projects with Flamework, built through project references by one `rbxtsc`, share one
    process cache: the second uses the first's config, and both write the same `flamework.build`.
    Only the root project's include folder and Rojo project are followed.
  - A Flamework package linked or installed while a watcher runs is not read until it restarts: its
    classes get fallback ids.
  - An edit inside `node_modules` (a `bun install`, a linked package rebuilt by its own watcher)
    starts no rebuild; the next edit picks it up. Edits that overlap a build get a rebuild of their
    own. A compiler option that changes only emit, changed with a tsbuildinfo present, recompiles
    nothing.
  - A Rojo project file added under a `$path` folder (a new `default.project.json`) is noticed only
    once a project file the resolver read changes, or the watcher restarts.
  - With the include folder inside `outDir` (`-i out/include`), roblox-ts's clean deletes
    `include/flamework/` and the transformer writes it again a moment later, so Rojo sees the files
    removed and added: roblox-ts gives a plugin no way to keep its files. After roblox-ts 3.0.0 the
    clean runs after every build that succeeds. In 3.0.0 it runs before compiling, at a plain build
    and at a watcher's first build (not its rebuilds), so a build there that fails leaves the place
    without the whole `include/flamework/` folder until the next good one. The build warns about
    this layout, and guide 09 says to keep the include folder outside `outDir`.
  - The transformer learns that a build succeeded from roblox-ts's call of `program.emitBuildInfo()`
    on the program it was given. A roblox-ts that stopped making that call, or gave transformers
    another program (a checker backend's `getPluginProgram`), would get no artifacts at all.
  - A build killed between writing an artifact's temporary file and renaming it leaves
    `.<name>.<pid>.tmp` beside it (`.flamework.build.<pid>.tmp` at the project root, which no
    `.gitignore` the template ships covers). The next build that writes the same file removes it,
    once that process is gone.
