# NorthCX Workspace

Where people work alongside customer-service agents. The agents answer customers; anything risky waits here for a person.

## What is in it

| Screen        | Path               | What you do there                                                                     |
| ------------- | ------------------ | ------------------------------------------------------------------------------------- |
| Inbox         | `/inbox`           | Approve or reject what agents want to do, and answer customers who asked for a person |
| Conversations | `/conversations`   | Search and read what was said, and see how each one ended                             |
| Customers     | `/customers`       | Open one customer's record by their reference or an order number                      |
| Agents        | `/customer-agents` | Change an agent's instructions and actions, try it, and make a version live           |
| Knowledge     | `/knowledge`       | Keep the documents agents answer from                                                 |
| Simulations   | `/simulations`     | Test an agent on sample conversations                                                 |
| Automations   | `/automations`     | Set up jobs that run on a schedule                                                    |
| Quality       | `/quality`         | Review conversations and keep a scorecard                                             |
| Analytics     | `/analytics`       | Compare figures with the period before                                                |

Assistants, tasks and files are for the team's own work.

The customer agents, approvals and audit log live in the NorthCX server, a separate program. This app calls it with each person's own access key, so NorthCX decides what they may do and records their name. The key is stored encrypted and is never sent back to the browser.

## Run it

See [docs/setup.md](./docs/setup.md). [CHANGELOG.md](./CHANGELOG.md) lists what changed.

## Check a change

```bash
pnpm run type-check
bunx vitest run --silent=passed-only src/features/NorthCX apps/server/src/services/northcx apps/server/src/routers/lambda/northcx.test.ts
```

GitHub runs both on every pull request and on `main` (`.github/workflows/checks.yml`).

## Design

One rule: colour shows who is acting. Teal is an AI agent, amber is a person, or something waiting for one. Neither colour is used for anything else in NorthCX screens. The colours are in `src/styles/northcx.css`, and the font is Hanken Grotesk (SIL Open Font License, `src/styles/fonts/hanken-grotesk/OFL.txt`).

Code that NorthCX adds is in `src/features/NorthCX`, `apps/server/src/services/northcx` and `apps/server/src/routers/lambda/northcx.ts`. Internal package names such as `@lobechat/*` keep their original names so that LobeHub's updates can still be merged.

## Based on

This is a private, personal product. It is based on [LobeHub](https://github.com/lobehub/lobehub) 2.3.11 and stays under LobeHub's [licence](./LICENSE). Read it before you share this code, publish it or use it commercially.
