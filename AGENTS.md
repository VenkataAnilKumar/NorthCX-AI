# NorthCX-AI development guidelines

Guidelines for using AI coding agents in this repository.

## Tech Stack

- Hono server + React 19 + TypeScript
- Vite SPA with `react-router-dom`, served by the Hono server
- `@lobehub/ui` components and StyleX for new SPA styles (see the `react` skill)
- react-i18next for i18n; zustand for state management
- SWR for data fetching; TRPC for type-safe backend
- Drizzle ORM with PostgreSQL; Vitest for testing

## Agent Skills

`AGENTS.md` owns repository-wide architecture and workflow. Keep detailed implementation rules in skills so they have one source of truth.

- **React and TSX**: Before editing components, component state, render boundaries, or memoization, read the `react` skill. It owns component selection, styling, state locality, and render-performance rules.
- **Heavy domain features**: When splitting a fat Viewer/Page into reusable pieces (page vs portal vs share vs micro-app), read the `compose-atoms` skill. Split on mountable capabilities, not visual sections, and do not hide unused work behind `readOnly` / `mode` flags.

## Code Ownership

For how the programs fit together, read [docs/architecture.md](./docs/architecture.md). For the full repository map or help locating a code layer, read the `project-overview` skill.

- `apps/server/src`: backend runtime, routers, and services, imported through `@/server/*`. `apps/server/src/router-hono` is the Hono app; `apps/server/src/routeHandlers` holds the file-routed handlers it mounts.
- Server business code reaches Redis through domain methods in `apps/server/src/services/redis` (`redisService.deviceSystemInfo`, `skillTools`, `workspaceRescan`). The service aggregates domains and owns connections, keys, TTL and consistency policy. `apps/server/src/modules/Redis` is only the client/provider layer, not the business service. Add missing business methods to the service and missing transport primitives to the client. Generic cache/claim helpers stay internal to the service boundary. Oxlint prevents new direct client access; its explicit legacy migration list only shrinks.
- `apps/agent-server`: the Python server that runs the customer agents, approvals and audit log. The app calls it over HTTP from `apps/server/src/northcx`. It has its own database, tests and [README](./apps/agent-server/README.md). `packages/types/src/agentServer.ts` is written from it: never edit that file. To take a tab's types from the server, describe the answers in one of the `northcx/api/*responses.py` files, call the routes in `tests/test_agent_api_responses.py` or `test_staff_api_responses.py`, and add them to `ROUTES` in `scripts/gen_app_types.py`.
- `apps/web/src/northcx/<tab>` and `apps/server/src/northcx/<tab>`: one folder for each NorthCX tab, with the same name in both.
  - Web: `index.tsx` is the page, `api.ts` its calls to the app server, `data.ts` its SWR hooks, `utils.ts` its wording and rules. Server: `routes.ts` is its tRPC routes, `api.ts` its calls to the agent server. Tests sit beside the code.
  - A tab imports only its own folder and `shared`; Oxlint refuses the rest. Move what a second tab needs to `shared`, and reach the rest of the app through it (`shared/app.ts` and `shared/client.ts` on the web).
  - For a new tab, add both folders, then its routes to `apps/server/src/northcx/index.ts` and its page to the router and the menu.
- `apps/web/src/libs/spaHtml`: the SPA HTML shells the server renders. Web shell helpers belong under `apps/web/src/libs`, not `src/server`.
- `apps/web/src/spa`: SPA entry points and React Router configuration. `apps/web/src/routes` holds thin page segments that compose `apps/web/src/features`; business UI and logic belong in features by domain.
- `apps/web/src/services` and `apps/web/src/store`: client API services and Zustand state. Keep fetch/cache guidance in `data-fetching-architecture` and store conventions in `zustand`.
- `packages` holds shared code, including `database`, `agent-runtime`, `env`, and `locales`.
- `e2e`: end-to-end tests using Cucumber and Playwright.

Before changing SPA routes, read the `spa-routes` skill. Register common Web/Electron paths, metadata, lazy loaders and `preloadId` values once in `apps/web/src/spa/router/desktopRouter.shared.tsx`; keep `desktopRouter.config*.tsx` limited to platform differences and `desktopRouter.sync.test.tsx` passing. Do not create `features` directories inside `apps/web/src/routes`.

## Development

### Starting the Dev Environment

```bash
# SPA dev mode (frontend only, proxies API to localhost:3010)
bun run dev:spa

# Full-stack dev (Hono server, Vite SPA and agent server)
bun run dev

# Only the agent server, and its tests
pnpm agents
pnpm agents:test

# After changing what the agent server sends or takes: its reference and the app's types
pnpm agents:types

# Standalone Hono backend service
pnpm --filter @northcx/server dev
```

The file-parse worker is a prebuilt file the server starts by absolute path. `bun run dev` builds it before starting (`bun run build:file-parse-worker`); the standalone `pnpm --filter @northcx/server dev` does not, so build it from the repo root first. Both run the server from the repo root, where it finds `public/` and `dist/file-parse-worker/`.

### Git Workflow

- `main` is the only long-lived branch. Work on a branch and merge it into `main` when its checks pass.
- Commits follow the rules in `CLAUDE.md`: in the owner's name, with a short plain message.

### Package Management

- `pnpm` for dependency management
- `bun` to run npm scripts
- `bunx` for executable npm packages

### Quality Check

Use `bun run check [changed-files...]`.

- Every bug fix needs a regression test that fails before the fix and passes after it. Skip pure style/CSS fixes when the only practical assertion would match stylesheet source strings.
- Run once with the selectors needed: no selector means lint + related tests; `--lint`, `--test`, and `--type` compose. Default scope is all staged, unstaged and untracked changes; explicit paths override it.
- Lint autofixes files: review the emitted diff. Tests use the nearest owning Vitest config. `--type` checks the full repo (`bun run type-check`). Never run `bun run test`, which runs the full suite.
- `bun run type-check` runs `tsrs` (the Rust port of the TypeScript 7 compiler) over `config/tsconfig.type-check.json`. The package.json `check` script is the agent CLI (`bun run check`).
- For a manual package test, run from the owning package: `cd packages/database && bunx vitest run --silent='passed-only' '[file-path]'`.

### Check it in the app

Tests, lint and type-check do not show that a screen works. After a change people can see, run the app and use the changed screen, on a wide and a narrow window, before calling it done. Say what you checked and what you did not.

### i18n

- Add keys to a namespace file under `packages/locales/src/default/` (e.g. `agent.ts`, `auth.ts`)
- The screens are in English only; that file is the only copy of the text.
- The languages an assistant can reply in, and a message can be translated to, are `packages/locales/src/replyLanguages.ts`.

### Code Style

- Source and test files stay at or below 1200 lines; a file already over the limit must not grow. Before adding, moving, or splitting files, read the `source-layout` skill for placement, naming, test location, and how a large file becomes a directory.

### Code Review

Before reviewing a PR / diff / branch change, read the **deep-review** skill. Ordinary review requests use its light mode (one independent reviewer against the dimension quick checklists); the full multi-subagent deep mode runs only on explicit invocation.

When designing or reviewing user-facing flows (empty/loading/error states, confirmations, async feedback, button hierarchy, lists at scale, pickers), read the `ux` skill for behaviour and [`docs/design.md`](./docs/design.md) for colours, type and wording.
