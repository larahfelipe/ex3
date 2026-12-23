# Toolchain

Record of the pinned versions and of the decisions that cannot be deduced from
`package.json`.

## Versions

| Item | backend | web |
| --- | --- | --- |
| Node | 24.15 (`.nvmrc`, `.node-version`, `engines`, the Dockerfiles' base image) | same |
| pnpm | 11.18.0 (`packageManager`) | same |
| TypeScript | 6.0.3 (`~6.0.3`) | same |
| Prettier | 3.10.3 | 3.10.3 |
| ESLint | 10.17.0 | 10.17.0 |
| `typescript-eslint` | 8.76.0 | 8.76.0 |
| `eslint-config-prettier` | 10.2.0 | 10.2.0 |
| `eslint-plugin-prettier` | 5.5.7 | 5.5.7 |
| `eslint-plugin-perfectionist` | 5.14.0 | 5.14.0 |
| `@next/eslint-plugin-next` | — | 16.5.3 |
| `eslint-plugin-react` | — | 7.37.5 |
| `eslint-plugin-react-hooks` | — | 7.1.1 |
| `eslint-plugin-jsx-a11y` | — | 6.10.2 |

Everything above is on the latest stable, with one deliberate exception:
`typescript`, held on the 6.0 line by a tilde range. `@types/node` stays on
24, the runtime's major, rather than 26.

The web's i18n library, `use-intl` 4.16.2, and `intl-messageformat` 12.2.1,
the version it bundles, which the catalog test parses with, are pinned exactly
so that the two stay the same; [`i18n.md`](i18n.md#library) explains both.

## Why TypeScript 6.0 and not 7.0

`typescript@7.0.2` is the native compiler distribution and **no longer
publishes the compiler's JavaScript API**: the package's `exports` exposes only
`./package.json`, `.` (which resolves to `lib/version.cjs`, an object with
`version` and `versionMajorMinor`) and a `./unstable/*` set. There is no
`typescript/lib/typescript.js` any more.

The repository's whole toolchain at the time depended on that API:

* `next@14` — `verifyTypeScriptSetup` calls
  `require(deps.resolved.get('typescript'))`; resolution fails, `require`
  receives `undefined` and the process dies with `TypeError: Cannot read
  properties of undefined (reading 'endsWith')`. That takes `next lint` down.
  In `next build` the effect is worse because it is silent: `tsconfig.json` is
  never read, the `paths` disappear and webpack fails with
  `Can't resolve '@/common/constants'` — the build breaks for a reason with no
  apparent relation to the cause;
* `@typescript-eslint@7` — `require('typescript')` returns the version object
  and the plugin blows up while loading the rules. With the lint target fixed
  (baseline failure 29), `pnpm lint` in the backend started failing with exit
  code 2.

Both packages therefore stay on the latest stable line that keeps the JS API:
**6.0.3**, which still ships `lib/typescript.js`. It needed no change to either
`tsconfig.json`. The range is `~6.0.3`, not a caret, because
`typescript-eslint@8.72.2` declares `typescript >=4.8.4 <6.1.0` as a peer: a
6.1 release would satisfy `^6.0.3` and fall outside what the linter supports.

Migrating to 7.x remains blocked for the same reason. Re-evaluate once
`typescript-eslint` and Next.js declare support for the native package. Nothing
in the source depends on 7.x-specific syntax — the switch is one of
dependencies, not of code.

## Consequent adjustments

* **The backend's lint target.** `eslint --max-warnings=0` passed no target at
  all, and ESLint 8 does not assume `.` by default: the command exited 0 without
  analysing a single file (baseline failure 29). In ESLint 10 the default is
  `.`, and the script started actually linting — 111 files.
* **`eslint-plugin-prettier` 4 → 5 and `eslint-config-prettier` 8 → 10 in the
  backend.** The old pair uses `prettier.resolveConfig.sync`, removed in
  Prettier 3 (`TypeError: prettier.resolveConfig.sync is not a function`). The
  web was already on the 5.x line.
* **The backend's `prettier:fix`** ran `--check` alongside `--write`.
* **The backend's build chain.** `tscpaths@0.0.9` (unmaintained since 2019,
  requires `baseUrl`) was replaced by `tsc-alias`; `ts-node-dev` +
  `tsconfig-paths` by `tsx`. `tsconfig.json` declares `paths` without `baseUrl`,
  and `tsconfig.build.json` excludes the test files from the published artifact.

## ESLint: flat config (TASK 2.2)

Both packages moved to `eslint.config.mjs` and the `.eslintrc.json` files were
removed. `pnpm lint` calls ESLint directly (`eslint --max-warnings=0`), without
`next lint`: linting stopped depending on the Next lifecycle and became an
independent pipeline step.

ESLint 9 was discarded: the line is in `maintenance` and the package itself
declares `deprecated` ("This version is no longer supported"). The installed
version is 10.

### Decisions in the web

* **Rule set composed explicitly** from `typescript-eslint`,
  `eslint-plugin-react`, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y`
  and `@next/eslint-plugin-next`, instead of `eslint-config-next`. The rules the
  project used were preserved one by one. Out went `eslint-config-next@14.0.4`
  (out of step with the installed `next@14.2.24`) and `eslint-plugin-next@0.0.0`
  (an empty placeholder, baseline failure 6).
* **`@next/eslint-plugin-next` on 16.3.4, not on the installed Next's 14.2.24.**
  The 14.x calls `context.getCwd()`, removed in ESLint 10, and the lint dies
  while loading `@next/next/no-html-link-for-pages`. The plugin is a set of
  static rules, independent of the runtime; TASK 2.3 aligns Next with that
  version.
* **`settings.react.version` is read from `react/package.json`** by
  `eslint.config.mjs` itself. The value `'detect'` makes `eslint-plugin-react`
  call `context.getFilename()`, also removed in ESLint 10. Reading the installed
  version avoids pinning a number that would go stale in TASK 2.4.
* **`jsx-a11y/anchor-has-content` and `jsx-a11y/heading-has-content` turned off
  in `src/components/ui/**`.** The primitives forward `children` through props;
  the content the rules look for exists only at the call site. It is a limit of
  static analysis, not an absence of accessible content.
* **Configuration files at the root** (`next.config.js`, `postcss.config.js`,
  `tailwind.config.ts`, `eslint.config.mjs`) got a block of their own with Node
  globals and `@typescript-eslint/no-require-imports` turned off.

### Type-checked rules and import order (2026-10-29)

Both packages lint with `typescript-eslint`'s `recommendedTypeChecked` over
the project's `tsconfig.json` (`projectService`), plus
`no-floating-promises` — with the `node:test` calls, which the runner awaits,
as safe — `no-misused-promises` and `switch-exhaustiveness-check`, which takes
a `default` as covering a union. The web also takes `eslint-plugin-react-hooks`'
`recommended-latest` set, the React Compiler's rules included, in place of the
two rules it listed by hand. In the backend the type-aware set raised about 740
findings, fixed in the code rather than silenced:

* **`ControllerRequest`** in `interfaces/Controller.ts` types a request's body
  as `unknown`, since nothing a request carries is trusted before a schema
  parses it. Every controller takes it; `fieldsOf` in `validation/Validator.ts`
  spreads a body into the object a schema validates together with the route's
  parameters.
* **`ApplicationError` extends `Error`**, so a rejection carries a stack and
  `instanceof Error` holds; the error middleware still picks `code`, `message`
  and `details` explicitly, and the response is unchanged.
* **`require-await` is off** in the backend: an `async` method that satisfies a
  promise-returning contract turns a throw into a rejection, and its callers
  rely on that.
* **The tests' `no-unsafe-*` rules are off** in `*.test.ts`,
  `*.integration.ts` and `src/test/**`: `supertest` hands a response body over
  as `any`, and the assertions are what check its shape. Source files keep
  them.

`eslint-plugin-perfectionist` replaced `eslint-plugin-import-helpers` in both
packages. It sorts the imports in groups — Node built-ins and packages
together, then `@/`, then relative paths, a blank line between groups — and
the named imports and exports and the export statements alphabetically,
values before types. It applies with `--fix`, and nothing else in the plugin is
turned on: sorting object keys
or JSX props would reorder code whose order carries meaning.

### Violations fixed

The current `recommended` sets are stricter than those of ESLint 8 /
`@typescript-eslint` 6 and pointed at five real problems, all fixed rather than
silenced:

| File | Rule | Fix |
| --- | --- | --- |
| `web/src/app/api/v1/assets/types.ts` | `@typescript-eslint/no-empty-object-type` | `interface ... extends WithMessage {}` → `type ... = WithMessage` |
| `web/src/hooks/use-disclosure.ts` | `@typescript-eslint/no-unused-expressions` | ternary with a side effect → `if/else` |
| `web/src/app/(protected)/assets/_components/assets-table.tsx` | `no-useless-assignment` | `{++i}` → `{i + 1}` |
| `web/next.config.js` | obsolete `eslint-disable` directive | `@typescript-eslint/no-var-requires` was renamed to `no-require-imports` |
| `backend/src/**` | — | import reordering in the test files (`import-helpers/order-imports`), which had never been linted |

## Dependency migration (TASKS 2.3 to 2.7)

Every runtime dependency of both packages was taken to the latest stable. The
breaking changes that required a code change are below; what only changed
number is not recorded.

| Dependency | From | To |
| --- | --- | --- |
| `express` | 4.18.3 | 5.2.1 |
| `zod` | 3.22.4 | 4.6.2 |
| `prisma` / `@prisma/client` | 5.10.2 | 7.10.0 |
| `bcrypt` | 5.1.1 | 6.0.0 |
| `dotenv` | 16.4.5 | 17.4.2 |
| `next` | 14.2.24 | 16.3.4 |
| `react` / `react-dom` | 18.x | 19.3.0 |
| `tailwindcss` | 3.3 | 4.3.3 |
| `lucide-react` | 0.336 | 1.44.0 |

### Backend

* **Express 5.** `@types/express@5` no longer re-exports the types from
  `express-serve-static-core`, which `src/types/express.d.ts` augments to
  declare `Request.user`. The package became a direct dependency
  (`@types/express-serve-static-core@^5`), otherwise the augmentation resolves
  against another copy of the types and `req.user` ceases to exist. With the
  typing correct, the routers' `authMiddleware as Application` casts — which
  existed only to silence the error — were removed. `async` handlers that reject
  now propagate to the error middleware without `try/catch`, but
  `errorHandlerMiddleware` remains the single error boundary and does not depend
  on that.
* **Zod 4.** The format validators left the `z.string()` namespace and became
  top-level functions (`z.email()` in place of `z.string().email()`);
  `ZodError.errors` became `ZodError.issues`; `required_error`/
  `invalid_type_error` became the single `error` key; `ctx.addIssue` requires an
  explicit `code: 'custom'`. `validate` in `src/validation/Validator.ts` and
  `EnvsSchema` were adjusted.
* **Prisma 7.** An architectural change, not just a version one:
  * the `datasource` in `schema.prisma` no longer reads `env("DATABASE_URL")`.
    The CLI's URL moved to `prisma.config.ts` (which loads `dotenv` on its own)
    and the runtime's to the driver adapter;
  * `@prisma/adapter-pg` is now mandatory —
    `new PrismaClient({ adapter: new PrismaPg({ connectionString }) })`;
  * with an adapter, `$connect()` only assembles the pool and **resolves even
    with the database unreachable**. The connectivity check at startup was a
    silent no-op; it now runs `SELECT 1`. That was a latent defect, not a
    consequence of the upgrade — 5.x already behaved that way under an adapter;
  * `prisma migrate`/`generate` read `DIRECT_URL` when present, so as not to
    migrate through the pooler;
  * the "migration works" criterion was only closed in TASK 3.1:
    `prisma/migrations` was in `.gitignore`, so there was no migration to apply.
    See [`testing.md`](testing.md).
* **bcrypt 6.** No API change; it requires Node >= 18 and recompiles the native
  binding, hence `bcrypt: true` in `allowBuilds`.
* **dotenv 17.** It started printing a promotional banner on every `config()`.
  Silenced with `config({ quiet: true })`, which also keeps the tests' output
  clean.

### Web

* **Next 16.**
  * `middleware.ts` was renamed to `proxy.ts` and the `middleware` export to
    `proxy` (`ProxyConfig` in place of `MiddlewareConfig`). The old file still
    works with a deprecation warning; the new name was adopted.
    [`authentication.md`](authentication.md) follows suit;
  * Turbopack is the default bundler, and `next-pwa@5.6.0` (the latest stable)
    is a webpack plugin: it injects `config.plugins` through `webpack()`, which
    Turbopack ignores, and the service worker is never generated. The
    alternative that is maintained (`@serwist/next`) has the same limitation, so
    switching plugins would not solve it. The PWA was removed in TASK 20.3 as a
    product decision: `dev` and `build` went back to running under Turbopack,
    without `--webpack`. That closes baseline failure 28 — there is no
    incompatible plugin left to contain;
  * `cookies()` has been asynchronous since Next 15 — the route handlers that
    use it now `await`;
  * Next 16's `dev` writes `AGENTS.md` and `CLAUDE.md` at the package root on
    every run, with rules generated by the framework itself. They are
    unversioned files that compete with the repository's documentation: turned
    off with `agentRules: false` in `next.config.js`. Since 16.5, `dev` also
    writes a separate upgrade block to `AGENTS.md`, which `agentRules` does not
    cover; `experimental.agentUpgrade: false` turns it off (2026-12-21). The
    same switch silences the CLI's upgrade reminders, including the default
    one for security advisories; Dependabot and `pnpm audit` still report
    those.
* **React 19.** `@types/react@19` moves `JSX` inside the `React` namespace and
  removes the global: references to `JSX.Element` now either import
  `type JSX` from `react` or qualify as `React.JSX.Element`. Turning `ref` into
  an ordinary prop required no change during the upgrade — the primitives used
  `React.forwardRef`, which is still supported. In the 2026-09-22 modernization
  they started receiving `ref` as an ordinary prop, typed by
  `React.ComponentProps`, with neither `forwardRef` nor `displayName`.
* **Zod 4 in the web.** `z.string().trim().email()`, deprecated, became
  `z.string().trim().pipe(z.email())`. `z.email().trim()` does not do: it
  validates the format before trimming and would refuse an email with
  surrounding spaces, which the previous schema accepted.
* **Tailwind 4.** Configuration in CSS, not in JS:
  * `tailwind.config.ts` was removed. Theme and keyframes live in
    `src/app/globals.css` through `@theme` and `@custom-variant`. The shadcn
    CLI reads `web/components.json`, whose `tailwind.config` is blank, as
    shadcn asks for Tailwind 4 (it named the removed file until 2026-12-21);
  * `@tailwind base/components/utilities` became `@import 'tailwindcss'`;
  * the PostCSS plugin changed from `tailwindcss` to `@tailwindcss/postcss`,
    which already applies prefixes — `autoprefixer` is gone;
  * `tailwindcss-animate` is not compatible with the CSS configuration;
    replaced by `tw-animate-css`;
  * the default border colour became `currentcolor`. A compatibility block in
    `globals.css` preserves the 3.x appearance.

### Infrastructure

* **`pnpm-workspace.yaml` in both Dockerfiles.** pnpm 11 reads `allowBuilds` and
  `minimumReleaseAgeExclude` from that file; without copying it into the image,
  the build's `pnpm install` failed in the backend (`bcrypt`/Prisma build
  scripts blocked). Another latent defect: the file came into existence in TASK
  2.1 and the Dockerfiles were never updated.
* **`minimumReleaseAgeExclude`.** pnpm's supply-chain policy rejects versions
  published recently. The ones the repository needs are listed explicitly by
  exact version (`zod@4.6.2`, `lucide-react@1.44.0`), never by package — a
  wildcard per package would accept any future release.

### Defect fixed along the way

`web/src/app/api/v1/assets/route.ts` assembled the backend URL discarding the
query params it had received: pagination and filters never reached the API. The
request now forwards `req.nextUrl.searchParams`.

## Dependency update — 2026-10-29

Both packages were taken to the latest stable within the ranges above; both
`pnpm audit`s report no known vulnerability and both lockfiles install with
`--frozen-lockfile`. The major releases, none of which needed a code change
beyond what the lint asked for:

| Dependency | From | To |
| --- | --- | --- |
| `typescript` (both) | 5.9.3 | 6.0.3 |
| `dotenv` (backend) | 17.4.2 | 18.0.9 |
| `@hookform/resolvers` (web) | 5.9.1 | 6.0.2 |
| `framer-motion` (web) | 13.4.2 | 14.7.1 |

`@hookform/resolvers@6` brings `ajv@8`, whose `fast-uri` sat on a release
with a published advisory (fixed in 3.1.9). The web now pins it through
`overrides: fast-uri: ^3.1.9` in its `pnpm-workspace.yaml`, as the backend
does for its own transitive advisories below. Neither package needs a
`minimumReleaseAgeExclude` entry any more.

## Dependency update — 2026-11-16

Both packages were taken to the latest stable within the ranges above. Both
`pnpm audit`s report no known vulnerability, and both lockfiles install with
`--frozen-lockfile`. Before the update, the web's audit reported two moderate
Next.js advisories (GHSA-g3hv-75wg-m249, GHSA-mfr8-8qww-v76h), fixed by
`next@16.4.6`. Both audits also reported a moderate `minimatch` denial of
service through glob-part amplification, reached through
`@typescript-eslint/typescript-estree`'s `minimatch@10`.

| Change | From | To | Why |
| --- | --- | --- | --- |
| `next`, `@next/eslint-plugin-next` (web) | 16.4.3 | 16.4.6 | The two advisories |
| `@hookform/resolvers` (web) | 6.0.2 | 7.0.6 | Its only breaking change is the TypeBox resolver; `zodResolver` and its import path are unchanged |
| `@radix-ui/react-tooltip` (web) | — | 1.4.1 | Back for `Tooltip`, `IconButton` and `TruncatedText` (see [`component-inventory.md`](component-inventory.md)) |
| `framer-motion` (web, exact) | 14.7.1 | 14.14.0 | Minor releases |
| `use-intl` (web, exact) | 4.14.9 | 4.15.1 | Minor release; it still resolves `intl-messageformat` 11.2.15, so the catalog test's pin stays |
| Every other dependency | | the latest patch or minor | |

The `minimatch` fix is an override in both `pnpm-workspace.yaml`s,
`'minimatch@>=7.0.0 <11.0.1': ^11.0.1`. It is scoped to the affected range, so
the `minimatch@3` that older tools keep is left alone. The one call it serves,
`minimatch(filePath, pattern, { dot: true })` in `typescript-estree`, is
exported unchanged by version 11, and lint passes in both packages with it. Drop the override once `typescript-eslint` depends on
`minimatch@11` itself.

Left behind on purpose: `typescript` 7 (above), `@types/node` 26 (the runtime
is Node 24), `intl-messageformat` 12 (it must match what `use-intl` resolves)
and `prisma` 8, which is only a prerelease (`8.1.0-dev`).

## Dependency audit — 2026-12-02

CI's `pnpm audit --audit-level=high` failed in both packages on two advisories
published after the last update, both in development tooling:

| Advisory | Package | Severity | Arrives through | Fix |
| --- | --- | --- | --- | --- |
| GHSA-ghv9-86vm-4v8m, command injection on Windows through batch files | `cross-spawn` 7.0.6 | critical | `eslint` (both), `prisma` → `@prisma/dev` → `foreground-child` (backend) | 7.1.2, within the `^7.0.6` both parents declare: the lockfiles were refreshed, with no override |
| GHSA-7589-6fvf-x4pw, ReDoS in `Schema.TemplateLiteral` | `effect` 3.20.0 | high | `prisma` → `@prisma/config`, which pins it exactly | `overrides: effect: ^3.22.1` in the backend, resolved to 3.22.5 |

`prisma` 7.10.1 is the newest stable release, so no update of it brings a fixed
`effect`. `@prisma/config` only uses `Schema` structs, strings, optionals,
`decodeUnknownEither` and `Either`, which a 3.x minor keeps; `prisma generate`,
`validate` and `migrate status` load `prisma.config.ts` with it. Drop the
override once `@prisma/config` depends on `effect@3.22.1` or later.

Both were resolved with `--config.minimum-release-age=2880`, so a release under
two days old was not taken: `effect` 3.22.6 was published hours before. The
`cross-spawn` changes from 7.0.6 to 7.1.2 sit behind its `process.platform ===
'win32'` check, apart from a file descriptor it now closes when a read fails.
Only those two packages changed in either tree; both `pnpm audit`s report no
advisory at any severity, and both lockfiles install with `--frozen-lockfile`,
`--prod` included.

## Dependency audit — TASK 20.3

`pnpm audit` answers **"No known vulnerabilities found"** in both packages.
Before this task there were 7 advisories in `backend` (4 high, 3 moderate) and
46 in `web` (31 high, 10 moderate, 5 low), all transitive: no direct dependency
was vulnerable.

### Main runtime versions

| backend | | web | |
| --- | --- | --- | --- |
| `express` | 5.2.1 | `next` | 16.3.4 |
| `prisma`, `@prisma/client`, `@prisma/adapter-pg` | 7.10.0 | `react`, `react-dom` | 19.3.0 |
| `zod` | 4.6.2 | `@tanstack/react-query` | 5.102.8 |
| `bcrypt` | 6.0.0 | `react-hook-form` | 7.87.0 |
| `jsonwebtoken` | 9.0.3 | `@hookform/resolvers` | 5.9.1 |
| `helmet` | 8.3.0 | `zod` | 4.6.2 |
| `express-rate-limit` | 8.7.0 | `axios` | 1.20.0 |
| `cors` | 2.8.6 | `tailwindcss` | 4.3.3 |
| `dotenv` | 17.4.2 | `lucide-react` | 1.44.0 |

### `overrides` as a fix for a transitive advisory

A transitive advisory is not fixed by updating the direct package: whoever
brings it in is out of date, and sometimes unmaintained. pnpm 11 reads
`overrides` from `pnpm-workspace.yaml`, no longer from `package.json`, and the
backend's `Dockerfile` already copies that file before the `install` — the image
gets the same pins. Only `backend` needs pins; `web` cleared its advisories by
removing `next-pwa`, and what is left of the tree already resolves to fixed
versions within the ranges its parents declare.

| Package | Pinned at | Arrives through | Failure fixed |
| --- | --- | --- | --- |
| `braces`, `micromatch`, `picomatch` | `^3.0.3`, `^4.0.8`, `^2.3.2` | `tsc-alias` → `chokidar`/`globby` | ReDoS |
| `deepmerge-ts` | `^8.0.2` | `prisma` → `@prisma/config` | prototype pollution |
| `effect` | `^3.22.1` | `prisma` → `@prisma/config` | ReDoS |
| `mysql2` | `^3.23.1` | `prisma` (a driver this project does not use) | decompression bomb |
| `postcss` | `^8.5.28` (a direct dependency, updated) | — | arbitrary file read and path traversal in the source map |

The web's 46 advisories all came from `next-pwa@5.6.0`, unmaintained since 2022,
which drags in a whole build chain (`workbox-build`, `babel-loader`,
`clean-webpack-plugin`) and holds `webpack`, `lodash`, `rollup@2` and
`@babel/core` at 2022 versions. They were build advisories, not runtime ones:
none of that chain was served to the browser. With the plugin removed, `web`
started auditing clean without a single `overrides` — `ajv@6`/`ajv@8`,
`minimatch@3` and `brace-expansion@1`, left over under `eslint` and
`@hookform/resolvers`, already resolve to fixed versions.

### Removed dependencies

`next-pwa` went out with the whole PWA — `public/manifest.json`, the layout's
`<link rel="manifest">`, the `withPWA` in `next.config.js` and the two
`.gitignore` lines that hid the generated worker. The application is no longer
installable and precaches nothing; what is gained is a 2022 build chain out of
the tree and Turbopack back in `dev` and `build`. Reintroducing installability
depends on a plugin that supports Turbopack.

`@radix-ui/react-checkbox`, `@radix-ui/react-separator` and
`@radix-ui/react-tooltip` went out with the three primitives that were their
only consumers (`components/ui/checkbox.tsx`, `separator.tsx` and
`tooltip.tsx`), none of them rendered by any screen. Tree shaking already kept
them out of the bundle; what goes away is trust in three publishers on every
`install`. Reintroducing them is a `pnpm add` and the shadcn file.

The rest of the manifest has a verified consumer, including the cases a search
for `import` does not reach: `@types/*` (ambient types), `tsc-alias` (the
`build` script), `eslint-config-prettier` (a peer of
`eslint-plugin-prettier/recommended`), and `dotenv` (`config/Envs.ts` and
`prisma.config.ts`).

### Known peer divergence

`pnpm peers check` reports `eslint-plugin-jsx-a11y@6.10.2` and
`eslint-plugin-react@7.37.5` declaring `eslint` up to 9, with 10.10.0
installed (10.15.0 since the 2026-11-16 update). The rules load and `pnpm lint` passes with `--max-warnings=0` in both
packages; it is a lag in the plugins' declarations, not an observed
incompatibility.

## `framer-motion` — 2026-09-24

A new dependency, required to animate the tabs: the slide of the
`SegmentedControl` indicator and of the `SlideTransition` panels needs layout
animation between elements and an exit animation for an unmounted element,
which CSS and `tw-animate-css` do not do. Pinned to an exact version, `13.4.2`,
the most recent one outside pnpm's `minimumReleaseAge` window on the day it was
installed; `14.7.1` since the 2026-10-29 update.

The `motion` package, the library's current name, did not get in:
`motion/react` re-exports the whole of `framer-motion` through `import * as`,
and Turbopack does not prune a re-exported namespace. Importing from
`framer-motion`, with `LazyMotion` and `m`, sign-up took 58 KB raw more instead
of 154 KB ([`performance.md`](performance.md), "Animated tabs"). The rest of the
app keeps animating through CSS: dialogs, popovers, menus and the buttons'
press already have entrance and exit through `tw-animate-css` over Radix's
presence. Since 2026-11-13 `AnimatePresence` also keeps a dialog that its
parent stops rendering mounted until that CSS exit ends (`DialogPresence`); it
animates nothing itself, so no feature bundle loads for it.

Since 2026-11-11 the `SegmentedControl` indicator slides by a CSS transition,
measured within the control, and no longer uses the library; framer-motion
serves `SlideTransition` alone, with `domAnimation` in place of `domMax`
([`performance.md`](performance.md), "Tab indicator by CSS").

## Dependency review — 2026-12-17

Every declared dependency had a consumer; the review looked for the ones whose
job the platform or a few lines of the codebase already do.

### Removed

| Package | Replaced by | Behaviour kept |
| --- | --- | --- |
| `dotenv` (backend) | `process.loadEnvFile()` in `config/LocalEnvFile.ts`, called by `config/Envs.ts` and `prisma.config.ts` | Node's parser read the same values from `.env.example` and from a file with quotes, inline comments, `export`, blank and multi-line values; a variable already in the environment still wins, and a missing `.env` is still no error. An unreadable one now fails startup instead of being skipped. `Envs.test.ts` pins the three cases, and passes against the old `dotenv` code too. `dotenv` stays in the tree through `prisma` → `c12` |
| `class-variance-authority`, `clsx` (web) | Two lookup tables in `ui/button.tsx`; `cn` calls `tailwind-merge`, which takes the same nested and falsy values | Every variant and size renders the same classes, with and without a `className`; a bare `buttonVariants()` now also drops the duplicate `rounded-md` of the sizes that repeat it. `clsx` stays in the development tree through `@tanstack/react-query-devtools` |
| `@radix-ui/react-label` (web) | A native `<label>` in `ui/label.tsx` | The same guard as Radix: a double click on the label's text does not select it, unless it lands on a control inside |
| `react-error-boundary` (web) | `components/error-boundary.tsx`, a class with `fallbackRender` and `onReset`, the two props `AppProvider` used | `error-boundary.test.tsx` covers the fallback, an `undefined` thrown, and the reset |

### Kept, and why

* `axios`: about sixty calls, two interceptors (an expired session, an API
  error) and `ApiProxyError` extending `AxiosError`; moving to `fetch` is a
  rewrite of that layer, not a removal ([`performance.md`](performance.md)).
* `dayjs`: strict parsing and calendar arithmetic (month ends, local and UTC
  days) that `Date` does not do without re-implementing it.
* `next-nprogress-bar`: no release since February 2025, but a progress bar for
  every navigation — links, `router.push`, back and forward — is not a few
  lines. Its successor is `@bprogress/next`, by the same author.
* `cors`, `helmet`, `jsonwebtoken`, `bcrypt`, `express-rate-limit`: security
  controls a maintained package does better than a hand-written copy.
* `get-nonce`: it must be the same instance Radix's `react-style-singleton`
  reads the nonce from.

### Updated

Every remaining dependency went to its latest stable release, under pnpm's
one-day `minimumReleaseAge` default: a version published less than 24 hours
before the update waits for the next one. Both lockfiles were then resolved
again from nothing, in a directory without `node_modules` (pnpm otherwise
reuses the resolutions in `node_modules/.pnpm/lock.yaml`), so the transitive
tree is current too; no package in either tree was younger than 24 hours.

| Package (backend) | From | To | Note |
| --- | --- | --- | --- |
| `helmet` | 8.3.0 | 9.0.0 | Major: Node 22+, CSP values as string, array or `Set`, an HSTS `max-age` cap, no empty `Referrer-Policy`, and some invalid options now throw instead of warning. With `App.ts`'s options, 8.3.0 and 9.0.0 send the same twelve headers, value for value |
| `express-rate-limit` | 8.7.4 | 8.7.6 | |
| `eslint`, `typescript-eslint` | 10.15.0, 8.72.2 | 10.17.0, 8.76.0 | `no-deprecated` now reaches zod 4's `message` parameter: the 22 schema refinements that passed it take `error`, its replacement, with the same text and path |
| `eslint-config-prettier`, `globals`, `prettier` | 10.1.8, 17.14.0, 3.10.1 | 10.2.0, 17.15.0, 3.10.3 | |
| `tsc-alias`, `tsx` | 1.9.10, 4.23.15 | 1.9.12, 4.23.16 | |
| `@types/express-serve-static-core`, `@types/node` | 5.1.3, 24.19.2 | 5.1.5, 24.19.5 | `@types/node` stays on 24, the runtime's major |

Of the backend's seven `overrides`, only `effect: ^3.22.1` is still needed:
`prisma` → `@prisma/config` pins `effect` 3.20.0, under a high advisory
(GHSA-7589-6fvf-x4pw). Resolved without them, `braces`, `micromatch`,
`picomatch`, `deepmerge-ts`, `mysql2` and `minimatch` all land on fixed versions
within the ranges their parents declare, so those six went out. The fresh tree
also brings `semver` 7.8.6 and `minimatch` 11.0.13, which close the two
advisories the audit still reported (GHSA-rfgr-cjwv-66j6 and
GHSA-3924-r96c-gp9w). `pnpm audit`, full and `--prod`, reports nothing.

Held back on purpose: `typescript` 7 (no JavaScript API, above), `@types/node`
26 and `prisma` 8, still a release candidate.

| Package (web) | From | To | Note |
| --- | --- | --- | --- |
| `next` (`^`), `@next/eslint-plugin-next` (exact) | 16.4.6 | 16.5.2 | Its release notes list security fixes |
| `framer-motion` (exact) | 14.14.0 | 15.0.3 | Major. `AnimatePresence` now makes an exiting element `inert` itself, so `SlideTransition`'s own guard went out; in the browser the sign-up steps still overlay two panels while switching, only the leaving one `inert`, and settle on one |
| `use-intl`, `intl-messageformat` (exact) | 4.15.1, 11.2.15 | 4.16.2, 12.2.1 | `use-intl` 4.16 resolves `intl-messageformat` 12, so the catalog test's pin follows it. The major changes only the typings (branded result and message-contract types); typecheck and the catalog test, which parses every message with it, pass. `use-intl` now takes `icu-minify` from the `@eloqnt` scope: same author, repository and description |
| `@tanstack/react-query`, `-devtools` | 5.107.1 | 5.108.7 | The devtools now style themselves through a constructable stylesheet; `styleNonce` does nothing and went out of `AppProvider` |
| Radix: `alert-dialog`, `dialog`, `dropdown-menu`, `popover` (exact), `select`, `slot`, `tooltip` | 1.2.1, 1.3.1, 2.2.1, 1.3.1, 2.4.1, 1.5.0, 1.4.1 | 1.2.4, 1.3.4, 2.2.4, 1.3.4, 2.4.4, 1.5.3, 1.4.4 | Each line's next release was under 24 hours old and waits for the next update |
| `@hookform/resolvers`, `lucide-react` | 7.0.6, 1.73.0 | 7.0.20, 1.92.0 | 7.0.21 and 1.93.0 were under 24 hours old |
| `axios`, `react-hook-form`, `react-day-picker` (exact), `tailwind-merge` | 1.21.1, 7.92.0, 10.0.2, 3.7.0 | 1.22.0, 7.93.0, 10.0.3, 3.7.3 | |
| `eslint`, `typescript-eslint` | 10.15.0, 8.72.2 | 10.17.0, 8.76.0 | `no-deprecated` took five more zod `message` parameters to `error`; `consistent-type-imports` now sees a namespace import used only as a type, and nine `ui/` files import `type * as React` |
| `eslint-config-prettier`, `globals`, `prettier`, `postcss`, `tsx`, `tw-animate-css` | 10.1.8, 17.14.0, 3.10.1, 8.5.33, 4.23.15, 1.4.0 | 10.2.0, 17.15.0, 3.10.3, 8.5.35, 4.23.16, 1.5.0 | |
| `@types/react`, `@types/node` | 19.3.0, 24.19.2 | 19.3.4, 24.19.5 | |

Both of the web's `overrides` went out: `fast-uri` is no longer in the tree,
and every `minimatch` resolves to a fixed version on its own. `pnpm audit`,
full and `--prod`, reports nothing. `pnpm peers check` still shows only the
known divergence recorded above: `eslint-plugin-jsx-a11y` and `eslint-plugin-react`
declare `eslint` up to 9.

### Second pass — 2026-12-21

The releases that had been under 24 hours old on 2026-12-17 were taken four
days later, under the same rule, and the web lockfile was again resolved from
nothing. The backend had nothing newer.

| Package (web) | From | To | Note |
| --- | --- | --- | --- |
| `next` (`^`), `@next/eslint-plugin-next` (exact) | 16.5.2 | 16.5.3 | |
| Radix: `alert-dialog`, `dialog`, `dropdown-menu`, `popover` (exact), `select`, `slot`, `tooltip` | 1.2.4, 1.3.4, 2.2.4, 1.3.4, 2.4.4, 1.5.3, 1.4.4 | 1.2.6, 1.3.6, 2.3.1, 1.4.1, 2.5.1, 1.5.4, 1.5.1 | No public type changed. Popper and the tooltip track their anchor through a ref instead of state. While a menu is open, the rest of the page is still hidden from assistive technology, but `aria-live` regions and portals opened from inside the menu now stay exposed |
| `@hookform/resolvers`, `lucide-react`, `react-hook-form` | 7.0.20, 1.92.0, 7.93.0 | 7.0.24, 1.94.0, 7.94.0 | |
| `@tanstack/react-query`, `-devtools` | 5.108.7 | 5.108.9 | |

The Radix changes were checked in the browser against a production build:
- **Tooltip:** opens beside its trigger and closes when the pointer leaves.
- **Calendar popover:**
  - opens beside its field, takes the focus, and gives it back when a day is picked;
  - the first Escape closes only the calendar, and the second the dialog.
- **Row menu:**
  - while it is open, every heading, navigation link and header button is aria-hidden, and the three live regions are not;
  - Escape returns the focus and removes every `data-aria-hidden`.
- **Confirmation:** the confirm dialog it opens returns the focus to the menu button.

Still held: `typescript` 7 and `@types/node` 26, as above. Also held is
`intl-messageformat` 13: the catalog test must parse with the version
`use-intl` 4.16.2 resolves, which is still 12.2.1.

## Dependency audit — 2026-12-22

CI's `pnpm audit --audit-level=high` failed in the backend on an advisory
published after the last review:

| Advisory | Package | Severity | Arrives through | Fix |
| --- | --- | --- | --- | --- |
| GHSA-f763-mv98-7rv9, SQL injection under the server's `NO_BACKSLASH_ESCAPES` mode | `mysql2` 3.24.4 | high | `prisma` 7.10.1, which pins it exactly (both direct and through `@prisma/client`) | `overrides: mysql2: ^3.25.0` in the backend, resolved to 3.27.0 |

The project runs on PostgreSQL through `@prisma/adapter-pg`, so no code path
loads `mysql2`: the `prisma` CLI requires it only for Prisma Studio's MySQL
adapter. It still ships in the production image, because `prisma` is a runtime
dependency, and the audit gate fails regardless of reachability. The advisory
names 3.24.7 as the first fixed version, but that line was only published as
canary builds; 3.25.0 is the first stable fix. 3.27.0 was a week old when
taken, and from 3.24.4 it only drops `named-placeholders` from the tree.

`prisma validate` and `generate` run with it, and the copy `prisma` resolves
loads and exposes `createConnection`. Drop the override once `prisma` depends on
`mysql2@3.25.0` or later; `prisma` 8, which does, is a major upgrade still held.
`pnpm audit`, full and `--prod`, reports nothing in either package, and the
backend installs with `--frozen-lockfile`.
