---
name: project-overview
description: 'Use for the repository map, code-layer lookup and apps/packages/src ownership.'
user-invocable: false
---

# NorthCX Project Overview

> The directory listings below are a **curated map of key locations**, not an
> exhaustive tree. `packages/`, `apps/web/src/store/`, route groups etc. grow over time —
> run `ls` against the real directory for the current set.

## Project Description

**NorthCX-AI** (package `northcx-workspace`): where people work alongside customer-service agents. It is a private product; its own packages are named `@northcx/*`.
Each NorthCX tab has a folder in `apps/web/src/northcx` and one of the same name in `apps/server/src/northcx`; `AGENTS.md` says what goes in them.

**Supported platforms:**

- Web desktop/mobile. The desktop app and the command-line tool were removed; some code for running inside a desktop shell remains.

## Complete Tech Stack

| Category      | Technology                                  |
| ------------- | ------------------------------------------- |
| Framework     | React 19 pages built with Vite; Hono server |
| Routing       | `react-router`                              |
| Language      | TypeScript                                  |
| UI Components | `@lobehub/ui`                               |
| SPA styles    | StyleX + @lobehub/ui tokens (see `react`)   |
| Icons         | lucide-react                                |
| i18n          | react-i18next                               |
| State         | zustand                                     |
| Data Fetching | SWR                                         |
| React Hooks   | aHooks                                      |
| Date/Time     | dayjs                                       |
| Utilities     | es-toolkit                                  |
| API           | TRPC (type-safe)                            |
| Database      | Neon PostgreSQL + Drizzle ORM               |
| Testing       | Vitest                                      |

> Exact versions live in the root `package.json` — check there, not here.

## Monorepo Layout

Every program is under `apps/`, code two of them share is under `packages/`. No
git submodules. The web app's `public/` and dependencies stay at the
repo root.

```
(repo root)
├── apps/
│   ├── web/                  # Start pages (`index*.html`) and `vite.config.ts`
│   ├── web/src/              # The web app (`@/*` alias)
│   │   ├── northcx/          # One folder per NorthCX tab, and shared/
│   │   ├── routes/           # SPA page segments (thin — delegate to features/)
│   │   │   └── (main)/ (mobile)/ (popup)/ (stream)/ auth/ onboarding/
│   │   ├── spa/              # SPA entries + router config
│   │   │   ├── entry.{web,mobile,popup,stream,auth}.tsx
│   │   │   └── router/
│   │   ├── business/         # Product-specific client code
│   │   ├── features/         # Domain business components
│   │   ├── store/            # ~30 zustand stores — `ls` for the full set
│   │   └── ...               # components, hooks, layout, libs, services, types, utils
│   ├── server/               # Hono server (`@/server/*` alias)
│   │   └── src/
│   │       ├── router-hono/  # Hono endpoint routers and standalone runtime
│   │       └── ...           # featureFlags, globalConfig, modules, routers, services, utils, workflows
│   ├── agent-server/         # Python server for the customer agents, and the chat widget
│   └── share/ workbench/     # Separate page bundles
├── docs/                     # setup guide, architecture
└── packages/                 # ~80 @northcx/* workspace packages — `ls` for the full set. Key ones:
    ├── agent-runtime/        # Agent runtime core
    ├── agent-signal/         # Agent Signal pipeline
    ├── agent-tracing/        # Tracing / snapshots
    ├── builtin-tool-*/       # Per-tool packages (calculator, web-browsing, claude-code, ...)
    ├── builtin-tools/        # Central registries that compose builtin-tool-*
    ├── context-engine/
    ├── database/             # src/{models,schemas,repositories}
    ├── model-bank/           # Model definitions & provider cards
    ├── model-runtime/        # src/{core,providers}
    ├── locales/              # Screen texts (English): packages/locales/src/default/
    ├── env/                  # env schemas (@/envs/* → packages/env/src/*)
    ├── app-config/
    ├── business/             # Product name, links and provider defaults
    ├── types/
    └── utils/
```

## Architecture Map

| Layer            | Location                                                 |
| ---------------- | -------------------------------------------------------- |
| UI Components    | `apps/web/src/components`, `apps/web/src/features`       |
| SPA Pages        | `apps/web/src/routes/`                                   |
| React Router     | `apps/web/src/spa/router/`                               |
| Global Providers | `apps/web/src/layout`                                    |
| Zustand Stores   | `apps/web/src/store`                                     |
| Client Services  | `apps/web/src/services/`                                 |
| HTTP endpoints   | `apps/server/src/router-hono`                            |
| tRPC Routers     | `apps/server/src/routers/{async\|lambda\|mobile\|tools}` |
| Server Services  | `apps/server/src/services` (can access DB)               |
| Server Modules   | `apps/server/src/modules` (no DB access)                 |
| Feature Flags    | `apps/server/src/featureFlags`                           |
| Global Config    | `apps/server/src/globalConfig`                           |
| DB Schema        | `packages/database/src/schemas`                          |
| DB Model         | `packages/database/src/models`                           |
| DB Repository    | `packages/database/src/repositories`                     |
| Third-party      | `apps/web/src/libs` (analytics, oidc, etc.)              |
| Builtin Tools    | `packages/builtin-tool-*`, `packages/builtin-tools`      |

## Data Flow

```
React UI → Store Actions → Client Service → TRPC Lambda → Server Services → DB Model → PostgreSQL
```
