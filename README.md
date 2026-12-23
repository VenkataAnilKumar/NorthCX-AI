# NorthCX Workspace

Where people work alongside customer-service agents. The agents answer customers; anything risky waits here for a person.

This is a private, personal product. It is based on [LobeHub](https://github.com/lobehub/lobehub) 2.3.11 and stays under LobeHub's [licence](./LICENSE). Read it before you share this code, publish it or use it commercially.

## What NorthCX adds

| Screen          | Path               | What you do there                                                                                                         |
| --------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| Inbox           | `/inbox`           | Approve or reject actions agents want to take, reply to customers who asked for a person, and hand conversations back     |
| Customer agents | `/customer-agents` | See each agent's instructions, what it may do on its own, what can need approval, and how many conversations it passed on |

The customer agents, approvals and audit log live in the NorthCX server, a separate program. This app calls it with each person's own access key, so NorthCX decides what they may do and records their name. The key is stored encrypted and is never sent back to the browser.

## Run it for development

You need Node.js 22, pnpm, PostgreSQL with pgvector, Redis, and a running NorthCX server that has the `/v1/mcp` endpoint.

1. Copy `.env.example` to `.env`. Set at least `APP_URL`, `KEY_VAULTS_SECRET`, `AUTH_SECRET`, `DATABASE_URL`, `REDIS_URL`, the `S3_*` storage settings and `NORTHCX_API_URL`.

2. If the NorthCX server is on a private address, add that address to `SSRF_ALLOW_IP_ADDRESS_LIST` so the assistant may use its tools.

3. Run:

   ```bash
   pnpm install
   pnpm db:migrate
   pnpm dev
   ```

4. Sign in, open Inbox and paste your NorthCX access key.

## Check a change

```bash
pnpm run type-check
bunx vitest run --silent=passed-only src/features/NorthCX apps/server/src/services/northcx
```

## Design

One rule: colour shows who is acting. Teal is an AI agent, amber is a person, or something waiting for one. Neither colour is used for anything else in NorthCX screens. The colours are in `src/styles/northcx.css`, and the font is Hanken Grotesk (SIL Open Font License, `public/fonts/hanken-grotesk/OFL.txt`).

Code that NorthCX adds is in `src/features/NorthCX`, `apps/server/src/services/northcx` and `apps/server/src/routers/lambda/northcx.ts`. Internal package names such as `@lobechat/*` keep their original names so that LobeHub's updates can still be merged.
