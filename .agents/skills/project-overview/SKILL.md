---
name: project-overview
description: 'Use for the repository map, code-layer lookup and apps/packages/src ownership.'
user-invocable: false
---

# NorthCX Project Overview

> The directory listings below are a **curated map of key locations**, not an
> exhaustive tree. `packages/`, `src/store/`, route groups etc. grow over time —
> run `ls` against the real directory for the current set.

## Project Description

**NorthCX Workspace** (package `northcx-workspace`): where people work alongside customer-service agents. It is a private product; its own packages are named `@northcx/*`.
Code that NorthCX adds is in `src/features/NorthCX`, `apps/server/src/services/northcx` and `apps/server/src/routers/lambda/northcx.ts`.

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

Flat layout — `apps/`, `packages/`, and `src/` all sit at the repo root. No
git submodules.

```
(repo root)
├── apps/
│   ├── auth/ share/ workbench/  # Separate page bundles
│   └── server/               # Hono server (`@/server/*` alias)
│       └── src/
│           ├── router-hono/  # Hono endpoint routers and standalone runtime
│           └── ...           # featureFlags, globalConfig, modules, routers, services, utils, workflows
├── docs/                     # setup guide
├── locales/                  # en-US, zh-CN, ...
├── packages/                 # ~80 @northcx/* workspace packages — `ls` for the full set. Key ones:
│   ├── agent-runtime/        # Agent runtime core
│   ├── agent-signal/         # Agent Signal pipeline
│   ├── agent-tracing/        # Tracing / snapshots
│   ├── builtin-tool-*/       # Per-tool packages (calculator, web-browsing, claude-code, ...)
│   ├── builtin-tools/        # Central registries that compose builtin-tool-*
│   ├── context-engine/
│   ├── database/             # src/{models,schemas,repositories}
│   ├── model-bank/           # Model definitions & provider cards
│   ├── model-runtime/        # src/{core,providers}
│   ├── locales/              # i18n source of truth: packages/locales/src/default/
│   ├── env/                  # env schemas (@/envs/* → packages/env/src/*)
│   ├── app-config/
│   ├── business/             # Product name, links and provider defaults
│   ├── types/
│   └── utils/
└── src/
    ├── routes/               # SPA page segments (thin — delegate to features/)
    │   └── (main)/ (mobile)/ (popup)/ (stream)/ auth/ onboarding/
    ├── spa/                  # SPA entries + router config
    │   ├── entry.{web,mobile,popup,stream,auth}.tsx
    │   └── router/
    ├── business/             # Product-specific client code
    ├── features/             # Domain business components
    ├── store/                # ~30 zustand stores — `ls` for the full set
    └── ...                   # components, hooks, layout, libs, services, types, utils
```

## Architecture Map

| Layer            | Location                                                 |
| ---------------- | -------------------------------------------------------- |
| UI Components    | `src/components`, `src/features`                         |
| SPA Pages        | `src/routes/`                                            |
| React Router     | `src/spa/router/`                                        |
| Global Providers | `src/layout`                                             |
| Zustand Stores   | `src/store`                                              |
| Client Services  | `src/services/`                                          |
| HTTP endpoints   | `apps/server/src/router-hono`                            |
| tRPC Routers     | `apps/server/src/routers/{async\|lambda\|mobile\|tools}` |
| Server Services  | `apps/server/src/services` (can access DB)               |
| Server Modules   | `apps/server/src/modules` (no DB access)                 |
| Feature Flags    | `apps/server/src/featureFlags`                           |
| Global Config    | `apps/server/src/globalConfig`                           |
| DB Schema        | `packages/database/src/schemas`                          |
| DB Model         | `packages/database/src/models`                           |
| DB Repository    | `packages/database/src/repositories`                     |
| Third-party      | `src/libs` (analytics, oidc, etc.)                       |
| Builtin Tools    | `packages/builtin-tool-*`, `packages/builtin-tools`      |

## Data Flow

```
React UI → Store Actions → Client Service → TRPC Lambda → Server Services → DB Model → PostgreSQL
```
