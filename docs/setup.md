# Set up NorthCX-AI

The app was developed and checked with the versions below. Others may work but were not tried.

## What you need

| Program                                | Version used | Why                                                       |
| -------------------------------------- | ------------ | --------------------------------------------------------- |
| Node.js                                | 22           | Runs the app                                              |
| pnpm and Bun                           | pnpm 12      | Installs packages; the build script calls `bun`           |
| PostgreSQL with the `vector` extension | 16           | Stores everything the app saves                           |
| Redis                                  | 7            | Sign-in sessions and background work                      |
| S3-compatible storage                  | Not tested   | File uploads. The app starts without it, but uploads fail |
| Python                                 | 3.13         | Runs the agent server. 3.12 is the oldest it accepts      |

The build is set to use up to 8 GB of memory.

NorthCX-AI is two programs in one repository: the app, and the agent server in `apps/agent-server`, which runs the customer agents, approvals and audit log. They share one `.env` and start with one command.

## 1. Settings

Make two databases on your PostgreSQL server, one for the app and one for the agent server:

```bash
createdb northcx
createdb northcx_agents
```

Copy `.env.example` to `.env` and set these. The example file explains the rest.

| Setting                                                                | What to put                                                                                                         |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `APP_URL`                                                              | The address people open, for example `http://localhost:3010`                                                        |
| `KEY_VAULTS_SECRET`                                                    | Output of `openssl rand -base64 32`. It encrypts saved keys: if you lose it, everyone must enter theirs again       |
| `AUTH_SECRET`                                                          | Output of `openssl rand -base64 32`, a different one                                                                |
| `DATABASE_URL`                                                         | `postgres://user:password@host:5432/database`                                                                       |
| `DATABASE_DRIVER`                                                      | `node`                                                                                                              |
| `REDIS_URL`                                                            | `redis://localhost:6379`                                                                                            |
| `FTS_SEARCH_PROVIDER`                                                  | `pg_like`, unless your PostgreSQL has the `pg_search` extension                                                     |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Your storage                                                                                                        |
| `NORTHCX_DATABASE_URL`                                                 | The agent server's own database, `postgresql://user:password@host:5432/northcx_agents`                              |
| `ANTHROPIC_API_KEY`                                                    | The key for the customer agents' model. To use other or local models, set `NORTHCX_PROVIDERS_FILE` instead          |
| `NORTHCX_TOKEN_SECRET`                                                 | Output of `openssl rand -base64 32`, another one. Without it, open website chats end when the agent server restarts |
| `SSRF_ALLOW_IP_ADDRESS_LIST`                                           | `127.0.0.1`, so your team's assistants may use the agent server's tools                                             |
| `AUTH_ALLOWED_EMAILS`                                                  | Who may sign up. Empty means anyone who can open the app                                                            |

To try the product without a model, set `NORTHCX_DEMO=1` in place of `ANTHROPIC_API_KEY`. Replies then come from keyword rules, not an AI.

The agent server's other settings go in the same `.env`. [Running the agent server](../apps/agent-server/docs/deployment-guide.md) explains each one.

Never commit `.env`.

## 2. Install and start

```bash
pnpm install
pnpm agents:install
pnpm db:migrate
pnpm agents keys create --name "Your name" --role admin
pnpm dev
```

The fourth line prints your access key once. Keep it for the next step.

`pnpm dev` starts the app and the agent server. The agent server listens on `http://127.0.0.1:3000`, and only this computer can reach it. To use another port, set `NORTHCX_API_URL`. If that address is on another computer, `pnpm dev` leaves the agent server there to you.

`pnpm-lock.yaml` fixes the version of every package. When you add or change a package, commit that file too, or the check on GitHub fails. To move to newer versions on purpose, run `pnpm update --recursive`.

## 3. Connect your access key

1. Sign up in the app. Everyone has their own account.
2. Open **Inbox** and paste your access key. Then add one for each person under **People and keys**, because the audit log records the key's name. The app shows a new key once.
3. The key's role decides what each person can do: `admin`, `release_manager`, `developer`, `reviewer`, `auditor` or `viewer`. With a viewer key you can look but not decide.

### Ask a second person before a release

Set `NORTHCX_RELEASE_APPROVALS=production` in `.env` and restart. From then on, making an agent version live only asks for approval. Someone else with an `admin` or `release_manager` key approves it on that version's page, under **Agents**. Nobody can approve their own request. Going back to an earlier version never waits.

It is off until you set it, because someone working alone could not release anything. Use `production,staging` to cover staging too.

### When a customer asks for their data, or to be forgotten

Open the customer under **Customers** with an `admin` key. **Their data** has two buttons, and both need a written reason that the audit log keeps:

- **Download a copy** gives one JSON file with their conversations, ratings, calls and the files they sent, what agents remember, and your team's notes. Tags, reviews and coaching notes are about your team's work, so they are not in it.
- **Delete their data** removes all of that for good, including the tags, reviews and coaching notes.

A website visitor nobody has identified has no customer record. Open the conversation under **Conversations** and delete it there.

Some copies stay, and you have to deal with them yourself: your shop system, your mailbox, your database backups, any outside service you send traces to, and anything your team copied into a chat with an assistant.

To delete old conversations by themselves, set `NORTHCX_RETENTION_DAYS` in `.env` to the number of days to keep a conversation after its last message.

## 4. Choose an AI model

Open **Settings → AI models** and add a key for one provider. OpenAI is the default, so its key covers the main features. This is for your team's assistants. Customer agents use the model set in `.env`.

No chat with a real model has been tested yet.

## Run a finished build

```bash
pnpm build
pnpm start
```

The app listens on port 3210, so set `APP_URL` to `http://localhost:3210` first. `pnpm start` also starts the agent server, and when one of the two stops, it stops the other.

## Back up and restore

A full backup has four parts. The app can keep running while you make it.

| Part                        | Holds                                                               | How to save it                                                                   |
| --------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| The app's database          | Accounts, your team's chats with assistants, saved keys (encrypted) | `pg_dump`, below                                                                 |
| The agent server's database | Customer conversations, approvals, agents, knowledge, the audit log | `pnpm agents backup`, below                                                      |
| Uploaded files              | What people uploaded in the app                                     | Copy the bucket named in `S3_BUCKET` with your storage's own tool                |
| `.env`                      | The secrets                                                         | Copy it to a password manager or another safe place, **not** next to the backups |

Without the same `KEY_VAULTS_SECRET`, everything comes back except the saved keys: everyone has to enter theirs again.

### Make a backup

```bash
mkdir -p -m 700 ~/northcx-backups
(umask 077 && pg_dump --format=custom --file="$HOME/northcx-backups/app-$(date +%F).dump" northcx)
pnpm agents backup --out "$HOME/northcx-backups/agents-$(date +%F).backup"
```

Give the second command a full path, as here. Both files hold personal data and are not encrypted. Make them every day, keep copies on another computer, and delete old ones: they still hold customers you have deleted since.

### Restore

Do this with empty databases and the app stopped. Put your saved `.env` in place first, then:

```bash
pnpm install
pnpm agents:install
createdb northcx
createdb northcx_agents
psql northcx -c 'create extension if not exists vector'
pg_restore --no-owner --no-privileges --no-comments --exit-on-error --dbname=northcx ~/northcx-backups/app-2026-12-24.dump
pnpm agents restore ~/northcx-backups/agents-2026-12-24.backup
pnpm db:migrate
```

Run `pg_dump` and `pg_restore` as the database user in your `.env`: add `--host=localhost --username=NAME` if that is not your own name on this computer. A database administrator has to run the `createdb` lines, with `--owner=NAME`, and the `psql` line; an ordinary database user may not add the extension. Copy the files back into the bucket, start the app, sign in, and choose **Audit log → Check the log**.

A restored copy has the same automations and connections as the original. If you restore one only to test it, do not let both run at once, or customers could hear from both.

Redis is not in the backup. A restored copy was tried with an empty one.

This was tried on 24 December 2026 with small test databases on PostgreSQL 16. Every table came back with the same number of rows, and the old password and a saved access key worked. Copying uploaded files, and the Docker setup with its own PostgreSQL, have not been tried.

## Optional services

These are off until you set them. The app does not fill in an address for you.

| Feature                   | Setting                                                     |
| ------------------------- | ----------------------------------------------------------- |
| Marketplace               | `MARKET_BASE_URL`                                           |
| Agent and plugin lists    | `AGENTS_INDEX_URL`, `PLUGINS_INDEX_URL`                     |
| An inbox for an assistant | `AGENT_MAIL_API_BASE_URL` and the key beside it in the file |

## Move an earlier copy to this version

1. [Back up](#back-up-and-restore).
2. In `.env`, rename any setting that starts with `LOBE_` or `LOBEHUB_` so it starts with `NORTHCX_`. For example, `LOBE_LINK_TOKEN_TTL_SECONDS` becomes `NORTHCX_LINK_TOKEN_TTL_SECONDS`.
3. If you did not set `REDIS_PREFIX`, its default is now `northcx`, so what Redis held is not used again.
4. Run `pnpm install` and `pnpm db:migrate`.
5. Everyone signs in again and chooses their language and display settings again.
6. If you use the app's API, make new access keys. They now start with `sk-ncx-`, and older ones are refused.

## If you ran the NorthCX server from its own repository

Its code is now in `apps/agent-server`, and its data does not need to move:

1. Back up its database and stop it.
2. Copy its settings into this `.env`, with `NORTHCX_DATABASE_URL` pointing at the same database. Copy `NORTHCX_API_KEY` too if you use it.
3. Leave `NORTHCX_API_URL` out, and start with `pnpm dev` or `pnpm start`.

These steps have not been tried on a server with real data.

## When something goes wrong

| What you see                                   | What to check                                                                                                                                         |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every page says "Internal Server Error"        | PostgreSQL and Redis are running                                                                                                                      |
| Screens say the agent server cannot be reached | The messages where you ran `pnpm dev`, and `NORTHCX_API_URL` if you set it                                                                            |
| "The agent server is not installed yet"        | Run `pnpm agents:install`                                                                                                                             |
| "Your access key can look but not act on this" | Ask an admin for a key with a role that can                                                                                                           |
| Uploads fail                                   | The `S3_*` settings                                                                                                                                   |
| "Needs checking" in the Inbox                  | The agent server stopped while an approved action ran. Look in the system it changes, for example your shop, and say in the Inbox whether it happened |
