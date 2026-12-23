# Set up NorthCX Workspace

The app was developed and checked with the versions below. Others may work but were not tried.

## What you need

| Program                                | Version used  | Why                                                       |
| -------------------------------------- | ------------- | --------------------------------------------------------- |
| Node.js                                | 22            | Runs the app                                              |
| pnpm and Bun                           | pnpm 12       | Installs packages; the build script calls `bun`           |
| PostgreSQL with the `vector` extension | 16            | Stores everything the app saves                           |
| Redis                                  | 7             | Sign-in sessions and background work                      |
| S3-compatible storage                  | Not tested    | File uploads. The app starts without it, but uploads fail |
| NorthCX server                         | Has `/v1/mcp` | Runs the customer agents, approvals and audit log         |

The build is set to use up to 8 GB of memory.

## 1. Settings

Copy `.env.example` to `.env` and set these. The example file explains the rest.

| Setting                                                                | What to put                                                                                                   |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `APP_URL`                                                              | The address people open, for example `http://localhost:3010`                                                  |
| `KEY_VAULTS_SECRET`                                                    | Output of `openssl rand -base64 32`. It encrypts saved keys: if you lose it, everyone must enter theirs again |
| `AUTH_SECRET`                                                          | Output of `openssl rand -base64 32`, a different one                                                          |
| `DATABASE_URL`                                                         | `postgres://user:password@host:5432/database`                                                                 |
| `DATABASE_DRIVER`                                                      | `node`                                                                                                        |
| `REDIS_URL`                                                            | `redis://localhost:6379`                                                                                      |
| `FTS_SEARCH_PROVIDER`                                                  | `pg_like`, unless your PostgreSQL has the `pg_search` extension                                               |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Your storage                                                                                                  |
| `NORTHCX_API_URL`                                                      | Address of the NorthCX server, without a path                                                                 |
| `AUTH_ALLOWED_EMAILS`                                                  | Who may sign up. Empty means anyone who can open the app                                                      |

If the NorthCX server is on a private address, also put that address in `SSRF_ALLOW_IP_ADDRESS_LIST`, so assistants may use its tools.

Never commit `.env`.

## 2. Install and start

```bash
pnpm install
pnpm db:migrate
pnpm dev
```

## 3. Connect NorthCX

1. Sign up in the app. Everyone has their own account.
2. Open **Inbox** and paste your NorthCX access key. A NorthCX admin makes keys on the server, one per person, because the audit log records the key's name.
3. The key's role decides what you can do. With a viewer key you can look but not decide.

## 4. Choose an AI model

Open **Settings → AI models** and add a key for one provider. OpenAI is the default, so its key covers the main features. This is for your team's assistants. Customer agents use the model set on the NorthCX server.

No chat with a real model has been tested yet.

## Run a finished build

```bash
pnpm build
set -a && . ./.env && set +a
pnpm start
```

It listens on port 3210, so set `APP_URL` to `http://localhost:3210` first. The second line loads `.env`: `pnpm start` does not read it by itself, and stops with a message about a default secret.

## When something goes wrong

| What you see                                   | What to check                                         |
| ---------------------------------------------- | ----------------------------------------------------- |
| Every page says "Internal Server Error"        | PostgreSQL and Redis are running                      |
| NorthCX screens cannot reach the server        | `NORTHCX_API_URL`, and that the server is running     |
| "Your access key can look but not act on this" | Ask your NorthCX admin for a key with a role that can |
| Uploads fail                                   | The `S3_*` settings                                   |
