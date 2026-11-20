# 7. Macros

A **macro** is a function with some arguments that the transformer fills in when you build, from
the place where the function is called (the **callsite**). Macros are why `Flamework.id<Shop>()`
knows about `Shop` at runtime, and why `registerProviders("src/services")` knows where that folder
ends up in the DataModel.

This matters for one practical reason: **when a macro does not fire, you get `nil`, not an error.**

## What you already used

```ts
Flamework.id<Shop>();                     // the type's generated identifier, as a string
Flamework.implements<OnTick>(value);      // does this object implement the interface?
Flamework.createGuard<{ x: number }>();   // a `t` guard generated from the type
Flamework.env("BUILD_CHANNEL", "dev");    // an environment variable, inlined as a string literal
Modding.inspect<Array<"a" | "b">>();      // ["a", "b"] at runtime
```

`Flamework.env` reads the variable from `.env`, `.env.local` and the process environment when
`rbxtsc` starts (see
[values from the environment](09-project-structure.md#values-from-the-environment)). It replaces
the call with the value, so nothing is looked up at runtime:

```ts
const channel = Flamework.env("BUILD_CHANNEL", "dev");   // string: the fallback is inlined if unset
const tests = Flamework.env("TESTS_ENABLED");            // string | undefined: nil if unset
```

```lua
local channel = "dev"
local tests = "true"
```

The value is always the string as written in `.env`, so compare or convert it yourself. The
fallback has to be a string literal, since it is inlined too. Use `Flamework.env` for deployment
values, such as a place id, a channel or a version. Don't use it for secrets: the value ends up in
the emitted Luau, where anyone with the place can read it.

`Modding.inspect` is the general way to get a type as a value:

```ts
Modding.inspect<{ label: "hello"; count: 3 }>(); // { label: "hello", count: 3 }
Modding.inspect<[1, "two", true]>();             // { 1, "two", true }
Modding.inspect<Array<"a" | "b">>();             // { "a", "b" } -- a union becomes an array
```

## Writing your own

Add `@metadata macro` to the function's JSDoc, and make the generated parameters **optional**.
Flamework fills them in at each callsite. Where you use one, the `!` (as in `guard!` below) tells
TypeScript it will be there.

```ts
import { Modding } from "@flamework-experimental/core";

/** @metadata macro */
export function logHere(message: string, line?: Modding.Caller.Line, text?: Modding.Caller.Text) {
    print(`${line}: ${text} -- ${message}`);
}

logHere("hello");
// 42: logHere("hello") -- hello
```

Ordinary parameters come first, generated ones after. A caller passes only the ordinary ones.

### Callsite information

`Modding.Caller.*` describes where the call is written:

| Type | Is |
|---|---|
| `Line` | The line number in the TypeScript source, from 1. |
| `Character` | The column, from 1. |
| `Width` | The width of the call expression. |
| `Text` | The source text of the call. |
| `Uuid` | A string that is unique to each callsite and the same in every build of the same source. With obfuscation on, it changes with every plain build; a running watcher and an incremental build keep it ([Obfuscation](09-project-structure.md#obfuscation)). |

`Networking.createEvent` uses `Uuid` to give each network object its own name, without you naming
it.

`Modding.Caller.Constant<T>` generates its metadata **once per callsite**, and every call from that
callsite gets the same table. So you can use it as a cache key:

```ts
/** @metadata macro */
function cached<T>(options?: Modding.Caller.Constant<Modding.Emit<{ marker: true }>>) {
    return cache.get(options!) ?? cache.set(options!, expensive()).get(options!);
}
```

### Type information

`Modding.Target.*` describes a type argument:

| Type | Is |
|---|---|
| `Id<T>` | The generated identifier. |
| `Text<T>` | The type rendered as TypeScript would show it. |
| `Guard<T>` | A `t` guard for the type. |
| `Dependency<T>` | The dependency info: id plus any metadata on the type. |
| `Labels<T>` | The parameter names of a tuple. |
| `Hash<T, C>` | A hash of a string literal type, under an optional context. |
| `Obfuscate<T, C>` | The same, but only when obfuscation is enabled. |

```ts
/** @metadata macro */
export function validate<T>(value: unknown, guard?: Modding.Target.Guard<T>): value is T {
    return guard!(value);
}

if (validate<{ x: number }>(payload)) {
    payload.x;
}
```

A guard of a recursive type (`interface Tree { value: number; kids: Tree[] }`, a linked list, a
JSON-like union) calls itself and checks the whole value, each table in it once. It refuses a value
it would have to follow more than 1,000 levels deep, a level being each time the check comes round
to a recursive type again, which is also how a value that contains itself is refused rather than
checked forever. The 1,000 levels are the whole guard's: the types it declares once
(`guardGenerationDedupLimit`) count toward them, and so does a check of the same guard that a
metatable of the value starts while it runs.

### Emitting a type as a value

`Modding.Emit<T>` turns a type into runtime data. Objects become tables, tuples become arrays, and
`Array<T>` becomes an array of `T`'s union members.

```ts
/** @metadata macro */
export function keysOf<T>(keys?: Modding.Emit<Array<keyof T>>) {
    return keys!;
}

keysOf<{ a: 1; b: 2 }>(); // { "a", "b" }
```

### Paths

Core has one path macro built in besides `registerProviders`: `requireModules`. It requires every
ModuleScript in a folder, for what the modules do as they load. This is what v1's
`Flamework.addPaths` did for a folder of modules that register themselves with a library, such as
commands:

```ts
import { requireModules } from "@flamework-experimental/core";

requireModules("src/server/commands");
```

```lua
requireModules("src/server/commands", { "ServerScriptService", "TS", "commands" })
```

- It takes the same source paths as `registerProviders`, and works in any module of your game: an
  entry point, a provider's `onStart`.
- It requires the ModuleScripts at and under the folder, in tree order. It returns what they
  export, leaving out the ones that export nothing.
- Each module runs once. Calling it again returns the same exports.
- A folder inside a folder that `registerProviders` registers needs no call: registration already
  requires every ModuleScript under it.
- A folder that is not in the place raises `requireModules("..."): the folder is not in the place`,
  and the message names the part of the path that is missing. The folder gets five seconds to
  appear first, once the place has loaded. A misspelled path, a name that differs in case from the
  folder on disk, and a folder without a module are warned about when you build, where the call is.
- A folder of the other realm raises at once and says so: a server folder required on a client, or
  a client folder required on the server.

A macro of your own can take a source path too. Give it a parameter typed
`Modding.Intrinsic<"path", [T], string[]>`. That parameter receives the folder the caller's string
literal `T` names, as a Rojo path: an array of instance names from the root of the tree.

The build checks the caller's path as it checks `registerProviders`'s: a path with no module at or
under it is warned about at the call, named after your macro (`commandsIn("src/server/Commands")`).

To use the path, core exports the functions `registerProviders` and `requireModules` are built on:

- `requireModulesInPath(path)` requires every ModuleScript at and under the path, and returns what
  they export.
- `getClassesInPath(path, caller?)` returns the Flamework classes those ModuleScripts define.
  `caller`, such as `` `commandsIn("${_path}")` ``, names the call in the warning a folder that is
  still missing after five seconds gets; without it, the warning names no call.

This macro finds the command classes in a folder by metadata of your own (see
[custom decorators](10-migrating-from-v1.md#8-custom-decorators)):

```ts
import { getClassesInGlob, getClassesInPath, Modding, Reflect } from "@flamework-experimental/core";

/**
 * The classes under a source folder that carry a command name, by name.
 *
 * @metadata macro
 */
export function commandsIn<T extends string>(_path: T, path?: Modding.Intrinsic<"path", [T], string[]>) {
    const commands = new Map<string, object>();
    for (const ctor of getClassesInPath(path!)) {
        const name = Reflect.getOwnMetadata<string>(ctor, "myGame:command");
        if (name !== undefined) commands.set(name, ctor);
    }
    return commands;
}

commandsIn("src/server/commands");
```

```lua
commandsIn("src/server/commands", { "ServerScriptService", "TS", "commands" })
```

`Modding.Intrinsic<"pathglob", [T], string>` does the same for a glob. The glob is matched against
your source when you build, and the parameter receives the glob string (obfuscated when obfuscation
is on). Pass it to `getGlobPaths(glob)` for the Rojo paths it matched, or to
`getClassesInGlob(glob)` for the classes found under them:

```ts
/**
 * Every Flamework class the modules under the folders a glob matches define.
 *
 * @metadata macro
 */
export function classesIn<T extends string>(_glob: T, glob?: Modding.Intrinsic<"pathglob", [T], string>) {
    return getClassesInGlob(glob!);
}

classesIn("src/*/commands");
```

```lua
classesIn("src/*/commands", "src/*/commands")
```

The rules are the same as for `registerProviders`:

- The argument must be a string literal naming a source path (a file path like `src/...`), not a
  Rojo path.
- A `path` folder must be in your Rojo project. Otherwise you get
  `Could not find Rojo data for '...'`.
- A `path` is resolved in the project that compiles the call, with that project's Rojo file. So a
  path macro called inside a published package (`requireModules`, `registerProviders`, one of your own)
  gets a path in the package's own project, such as `{ "out", "commands" }`. A game's place has no
  such path, so the call fails when it runs. A package without a Rojo project fails to build
  instead, with `No Rojo project file was found`.
- What a glob matched is written to `include/flamework/globs.json`, which only a game project gets.
  So a glob macro called from a published package raises
  `Flamework has no paths for the glob '...'` when it runs.

### Intrinsic parameters

`Modding.Intrinsic<N, M, T>` is how a macro's parameter asks the transformer for something it works
out at the callsite: `N` names what, `M` lists what it is worked out from (usually the call's type
arguments), and `T` is the type the parameter receives. Four names are public, and stay as they are
through 2.x ([Stability](../stability.md)):

| Name | Declared as | The parameter receives |
|---|---|---|
| `path` | `Modding.Intrinsic<"path", [T], string[]>` | The Rojo path of the source folder the string literal `T` names (above). |
| `pathglob` | `Modding.Intrinsic<"pathglob", [T], string>` | The glob `T`, matched against your source when you build (above). |
| `env` | `Modding.Intrinsic<"env", [N, F], string \| undefined>` | The environment variable the string literal `N` names, read as `Flamework.env` reads it ([Project structure](09-project-structure.md)), as a string literal; else the string literal `F` when one is given; else `undefined`. |
| `plugin` | `Modding.Intrinsic<"plugin", [Id, T], R>` | What the transformer plugin that registered the macro type `Id` builds from `T` ([Transformer plugins](https://github.com/Velover/ExperimentalFlameworkV2/blob/HEAD/docs/reference/transformer-plugins.md)). |

```ts
/** @metadata macro */
export function channel<N extends string>(
    _name: N,
    value?: Modding.Intrinsic<"env", [N, "dev"], string>,
) {
    return value!;
}

channel("BUILD_CHANNEL"); // "live" when .env sets BUILD_CHANNEL=live, else "dev"
```

The other intrinsic names in Flamework's declarations (`serializer`, `obfuscate-obj` and the rest)
are Flamework's own, and may change in any release.

`Modding.Intrinsic` is marked `@hidden` in core's declarations. That tag is for documentation
generators, and TypeScript ignores it. It is the same type that `registerProviders`,
`ComponentPlugin.fromPath` and a plugin target's `registerProviders` declare.

### Injectable types

`Modding.Injectable<{ type: T; id?: I; metadata?: [...] }>` is the type `T`, with two things for
dependency injection attached:

- `id`: resolve the id of the type `I` instead of `T`'s. The value is still typed `T`.
- `metadata`: a tuple of macro types (string and number literals, `Modding.Caller.*`,
  `Modding.Target.*` and the rest), generated where the dependency is asked for. A function provider
  receives them as `context.dependencyInfo.metadata`
  ([Function providers](03-providers.md#function-providers)).

Both apply wherever Flamework generates a dependency's info: a constructor parameter,
`Dependency<T>()`, `module.resolveDependency<T>()`, and a macro's `Modding.Target.Dependency<T>`
parameter.

```ts
import { Flamework, Modding, Provider } from "@flamework-experimental/core";

class Logger {
    constructor(readonly tag: string) {}
}

type Tagged<T, Tag extends string> = Modding.Injectable<{ type: T; metadata: [Tag] }>;

@Provider()
class Shop {
    constructor(private readonly log: Tagged<Logger, "shop">) {}
}

Flamework.createModule()
    .registerProvider<Logger>({
        type: "function",
        callback: (context) => new Logger(context.dependencyInfo.metadata?.[0] as string),
    })
    .registerClassProvider(Shop)
    .ignite(); // Shop's logger has the tag "shop"
```

### Serializers

`Flamework.createSerializer<T>()` packs a value of type `T` into a `buffer` and unpacks it again,
with code generated from the type when you build. It is the generator that packs networking
payloads, used on its own: the format, what each type costs, what travels as a blob, the widths and
their checks are the ones [Networking › Serialization](06-networking.md#serialization) describes.

```ts
import { Flamework, Serialization } from "@flamework-experimental/core";

interface Snapshot {
    id: Serialization.u16;
    position: Vector3;
    tags: string[];
    mode: "idle" | "walk";
    owner: Instance; // travels next to the buffer, in the blob list
}

const snapshots = Flamework.createSerializer<Snapshot>();

const [payload, blobs] = snapshots.serialize(snapshot);
const back = snapshots.deserialize(payload, blobs); // raises on a malformed payload
```

It returns a `Serialization.Serializer<T>`, a table of two functions:

| Function | Does |
|---|---|
| `serialize(value)` | Returns the buffer and the blob list: the values with no buffer representation, such as Instances, `unknown` and class instances, which the buffer refers to by index. The list is `nil` when `T` has no such values, and a table, possibly empty, when it has. |
| `deserialize(payload, blobs?)` | Returns the value. Pass it the list `serialize` returned with the buffer. It raises on a buffer that is too short or too long, or holds a union tag, a literal's index or a count that cannot be right. Not every byte is checked: any non-zero byte reads as `true`, an enum value that names no item reads as `nil`, and so does a blob index past the list. |

Both functions are generated where you call `createSerializer`, as plain `buffer` code; the call
itself only hands them back. `serialize` measures the value, creates a buffer of that size and
writes into it. `deserialize` reads in the same order and checks that it used the whole buffer. The
example compiles to this (local names shortened):

```lua
local snapshots = Flamework.createSerializer({
    serialize = function(v)
        local buf = buffer.create(codec.s_Snapshot(v))
        local blobs = {}
        codec.w_Snapshot(buf, 0, v, blobs)
        return buf, blobs
    end,
    deserialize = function(buf, blobs)
        local value, o = codec.r_Snapshot(buf, 0, blobs)
        if o ~= buffer.len(buf) then
            error("malformed payload")
        end
        return value
    end,
})
```

A type of a fixed size has no functions of its own. It is written and read inline, at offsets worked
out when you build, and a serializer of one creates a buffer of a constant size. A named object,
union or tuple whose size varies, and any other type of varying size the file reaches more than once
(an array, a set or a map included), gets three: `s_` measures a value, `w_` writes it at an offset,
and `r_` reads it back. They are fields of one table per file, `codec`, a single local declared
ahead of the first statement that needs it. Every serializer and every networking call site in the
file shares them, and they are how a type that refers to itself is written. The varint helpers
(`vsize`, `vwrite`, `vread`), the lookup tables for literals and enums, and the guards that tell
union members apart are declared once per file in the same way. There is no runtime library behind
any of it, and nothing in the output describes the type.

- `serialize` checks the values of the `Serialization.Implicit` widths as it writes them, under the
  project's `serialization.checks`, as a call site does. A failure names where the value sits,
  starting from the name of a named object, union or tuple (`Tile.x`), and from `value` otherwise
  (`value[]` for an array, `value` itself for a width); see
  [Implicit widths and checks](06-networking.md#implicit-widths-and-checks).
- The format follows the types as written: fields in declaration order, and a union's members
  numbered in the order written in the type argument and the declarations it reaches
  ([What each type costs](06-networking.md#what-each-type-costs)). A literal union's values are
  numbered in sorted order, `false`, `true`, `""`, `0` and the names `typeof` returns (`"string"`,
  `"number"`, ...) first and a number before its negative, a TypeScript enum's members in the order
  the enum declares them, and Roblox enum items last. The members of a union nothing spells out
  (`Box<A | B>`) go by their types: `boolean`, then the built-in types (`string`, then `number`),
  then the other types by how deeply they nest type arguments (`Item` before `Item[]`), then by
  name, then Roblox enums and literal values.
  `Partial<T>`, `Readonly<T>` and the other mapped types over `T`'s fields keep `T`'s order, and
  a mapped type over a union of keys (`Record<"speed" | "power", V>`, `Pick`, `Omit`) sends its
  fields by key, sorted. Reordering fields, members or an enum's members, adding a literal value, a
  key or an enum member (which can renumber the others), or changing a width changes the format: a
  buffer written before is then read wrong, or not at all. A Flamework upgrade does not: from
  2.0.0-beta.0 on, no 2.x release changes the layout, or the layout hash, of a type that already
  serializes. New types and widths may be added; a change to an existing layout comes only behind
  an option you turn on, or in a major release, whose upgrade notes say which
  ([Stability](../stability.md)). Keep your own changes in mind before you store buffers, in a
  DataStore say, and give their serializer a version (below).
- `deserialize` checks lengths, counts, union tags and literal indices, and trusts no count or
  length it reads
  ([Payloads that cannot be decoded](06-networking.md#payloads-that-cannot-be-decoded)). It does not
  check the blob list: a blob comes back as whatever the list holds at its index, and `nil` past its
  end. For data from another player, call it in `pcall`, then check the value with a guard
  (`Flamework.createGuard<T>()`), as networking checks what it decodes.
- Create serializers at the top level of a file (module scope). One created inside a function makes
  its two functions again on every call.

#### Versions

A buffer you store, in a DataStore say, outlives the build that wrote it. Give its serializer a
version:

```ts
const saves = Flamework.createSerializer<SaveV3>({ version: 3 });
```

Every buffer it writes then starts with a header of 5 bytes: the version, one byte, then a 4-byte
hash of `SaveV3`'s layout, worked out when you build. `deserialize` checks the header before it
reads anything else, and refuses:

- a buffer of another version: `this buffer is version 2, and this serializer of SaveV3 reads
  version 3: ...`;
- a buffer of its version whose layout hash differs: `SaveV3's layout changed since this buffer was
  written as version 3; bump the version and keep a reader for the old one`.

`Serialization.versionOf(buffer)` reads the version back, so a game keeps a serializer for each
version it still has data of, and sends each buffer to the one of its version:

```ts
const v3 = Flamework.createSerializer<DataV3>({ version: 3 });
const v2 = Flamework.createSerializer<DataV2>({ version: 2 });

const data = Serialization.versionOf(buf) === 2 ? migrate(v2.deserialize(buf)) : v3.deserialize(buf);
```

A DataStore library that migrates data by a version number of its own can pass the same number
here: `deserialize` then refuses a buffer whose type changed without the number being bumped.

The hash is what catches a change to the type made without a new version: a field added, removed,
renamed, reordered or retyped, a width changed, a union member added or moved, a literal value
added, an enum's members reordered, and a major Flamework upgrade that changes how the type is
written (no 2.x release does).
It leaves out what changes no byte: the names of types, a width against its
`Serialization.Implicit` twin (only checked, written the same), what a blob holds. A changed layout
keeps its hash about once in four billion times.

- The version is read when you build: a whole number from 0 to 255, written as a number literal, or
  as a `const` or an enum member whose type is one. Anything else is a build error.
- Without options nothing changes: no header, and the same bytes as before.
- `versionOf` returns `undefined` for a buffer shorter than a header (5 bytes). The serializer has
  the version too, as `saves.version` (`undefined` for one without).
- A versioned serializer needs transformer 2.0.0-alpha.8 or later; with an older one,
  `createSerializer` raises when the module loads instead of handing back a serializer without the
  header.

**Adding a version to data stored without one.** A buffer written without a version has no header,
and nothing in its bytes tells it from one with a header: `versionOf` reads its first byte as a
version. Keep a serializer without a version to read the old data, and tell old from new by where
it is kept (a new key, or a field next to the buffer), or try the versioned serializer first: it
refuses an old buffer by its version byte or, when that byte happens to match, by its layout hash.

```ts
const legacy = Flamework.createSerializer<DataV1>();
const v2 = Flamework.createSerializer<DataV2>({ version: 2 });

function load(buf: buffer): DataV2 {
    const [ok, data] = pcall(() => v2.deserialize(buf));
    if (ok) return data as DataV2;
    return migrate(legacy.deserialize(buf)); // written before the version
}
```

## Reflection metadata

A decorator can ask the transformer to record facts about what it decorates: put
`@metadata reflect` and the keys it wants in the decorator function's JSDoc. The transformer writes
each one after the class as `Reflect.defineMetadata(class, key, value)` (with the member's name for
a property or a method), where `Reflect.getOwnMetadata` reads it
([custom decorators](10-migrating-from-v1.md#8-custom-decorators)):

```ts
/** @metadata reflect identifier flamework:parameters */
export function Command(name: string) {
    return (ctor: object) => Reflect.defineMetadata(ctor, "myGame:command", name);
}
```

An interface's JSDoc can carry the same tag, for every class that `implements` it, and so can an
interface member's, for the class member that implements it. These are the keys:

| Key | Recorded on | Holds |
|---|---|---|
| `identifier` | a class | Its Flamework id. A class declared at the top level of its file (or of a namespace in it) also gets `flamework:module`: the ModuleScript that defines it. |
| `flamework:implements` | a class | The ids of the interfaces it `implements`, in order. |
| `flamework:parameters` | a class (its constructor), a method | The id of each parameter's type. |
| `flamework:parameter_names` | a class, a method | Each parameter's name, `_binding_` for a destructured one. |
| `flamework:parameter_guards` | a class, a method | A `t` guard for each parameter's type. |
| `flamework:dependencies` | a class, a method | Each parameter's dependency info (`Modding.DependencyInfo`: the id, and any [injectable](#injectable-types) metadata), as a module's injection reads it. |
| `flamework:type` | a property | The id of its type. |
| `flamework:guard` | a property | A `t` guard for its type. |
| `flamework:return_type` | a method | The id of its return type. |
| `flamework:return_guard` | a method | A `t` guard for its return type. |

`*` asks for every key, and `~key` leaves one out, even when `*` or another tag asks for it. The
keys keep v1's names, mixed casing included, and they are frozen for 2.x: no 2.x release renames
one or changes what it holds ([Stability](../stability.md)).

## When a macro does not fire

Learn to recognise this failure, because it is silent.

If Flamework does not recognise a parameter's type as a macro type, it generates **no argument**.
The parameter is `nil`, your `!` was wrong, and you get "attempt to index nil" or "attempt to call a
nil value" somewhere unrelated. Nothing warns when you build.

Causes, most likely first:

1. **The transformer is not configured.** Without `@flamework-experimental/transformer` in
   `tsconfig.json`, *no* macro fires, Flamework's own included.
2. **`@metadata macro` is missing** from the function's JSDoc, or the JSDoc is not directly attached
   to the declaration.
3. **The parameter is not optional.** A required parameter is one the caller is expected to pass.
4. **The type is not a macro type.** A plain `string` parameter is an ordinary string.
5. **A type alias hid the marker.** Macro types are intersections with a marker. An alias that widens
   the type or strips the marker loses it.

The quickest check is to read the emitted Luau. If the call has fewer arguments than you expect,
the macro did not fire.

`Flamework.implements` fails differently. It is `declare`d, so it has no runtime value of its own:
the transformer rewrites it into a real call. If its macro does not fire, you get
`attempt to call a nil value` on the call itself, not a `nil` argument.

## Patterns

**A macro is a compile-time constant.** Put `Flamework.id<T>()` in a `const` rather than calling it
in a loop. It emits the same string either way, but the intent is clearer.

**Wrap `Modding.Target.Guard` for validation at boundaries.** A one-line `validate<T>` macro is often
simpler than importing `t` and writing the guard out.

**Use `Uuid` when you need an identity but don't want to name it.** Anything that needs a stable,
unique key per callsite (caches, network objects, hooks) can take one instead of asking the caller
for a string.

## Caveats

- **Generated parameters must be optional**, and by convention come last.
- **String arguments to path macros must be literals.** `registerProviders(path)`, where `path` is a
  variable, fails to compile.
- **A macro does not fire without the transformer.** You get a silent `nil`, not an error.
- **`Line` and `Character` are numbers**, not strings, even though they describe the callsite's text.
- **`Line` is the TypeScript line.** For the line in the emitted Luau (what the console and
  tracebacks report), call `debug.info(1, "l")` yourself where you need it.
- **Macros are resolved at each callsite.** A wrapper function around a macro captures *the
  wrapper's* callsite, not its caller's. To get the caller's, take the metadata as a parameter and
  pass it through.

---

Previous: [Networking](06-networking.md) · Next: [Plugins](08-plugins.md)
