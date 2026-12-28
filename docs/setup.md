# Set up NorthCX-AI

The app was developed and checked with the versions below. Others may work but were not tried.

## What you need

| Program                                | Version used | Why                                                       |
| -------------------------------------- | ------------ | --------------------------------------------------------- |
| Node.js                                | 22           | Runs the app                                              |
| pnpm and Bun                           | pnpm 12      | Installs packages; the build script calls `bun`           |
| PostgreSQL with the `vector` extension | 16           | Stores everything the app saves                           |
| Redis                                  | 7            | Sign-in sessions and background work                      |
| S3-compatible storage                  | RustFS       | File uploads. The app starts without it, but uploads fail |
| Python                                 | 3.13         | Runs the agent server. 3.12 is the oldest it accepts      |

The build is set to use up to 8 GB of memory.

NorthCX-AI is two programs in one repository: the app, and the agent server in `apps/agent-server`, which runs the customer agents, approvals and audit log. They share one `.env` and start with one command.

To change the code without installing the databases yourself, let Docker run PostgreSQL, Redis, file storage and web search:

```bash
cp docker-compose/dev/.env.example docker-compose/dev/.env
pnpm dev:docker
```

`docker-compose/dev/app.env.example` has the settings that match them. Never use its passwords on a server other people can reach.

To run everything in Docker instead, databases and file storage included, go to [Run it in Docker](#run-it-in-docker).

## 1. Settings

Make two databases on your PostgreSQL server, one for the app and one for the agent server:

```bash
createdb northcx
createdb northcx_agents
```

Copy `.env.example` to `.env` and set these. The example file explains the rest.

| Setting                                                                | What to put                                                                                                                                                                                     |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `APP_URL`                                                              | The address people open, for example `http://localhost:3010`                                                                                                                                    |
| `KEY_VAULTS_SECRET`                                                    | Output of `openssl rand -base64 32`. It encrypts saved keys: if you lose it, everyone must enter theirs again                                                                                   |
| `AUTH_SECRET`                                                          | Output of `openssl rand -base64 32`, a different one                                                                                                                                            |
| `DATABASE_URL`                                                         | `postgres://user:password@host:5432/database`                                                                                                                                                   |
| `DATABASE_DRIVER`                                                      | `node`                                                                                                                                                                                          |
| `REDIS_URL`                                                            | `redis://localhost:6379`                                                                                                                                                                        |
| `FTS_SEARCH_PROVIDER`                                                  | `pg_like`, unless your PostgreSQL has the `pg_search` extension                                                                                                                                 |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Your storage                                                                                                                                                                                    |
| `NORTHCX_DATABASE_URL`                                                 | The agent server's own database, `postgresql://user:password@host:5432/northcx_agents`                                                                                                          |
| `ANTHROPIC_API_KEY`                                                    | The key for the customer agents' model. To use other or local models, set `NORTHCX_PROVIDERS_FILE` instead                                                                                      |
| `NORTHCX_APP_SECRET`                                                   | Output of `openssl rand -base64 32`, another one. It lets people sign in to the app without an access key. The app and the agent server read the same value                                     |
| `NORTHCX_TOKEN_SECRET`                                                 | Output of `openssl rand -base64 32`, another one. Without it, open website chats end when the agent server restarts. If it changes, other systems need new signing secrets to start automations |
| `NORTHCX_MASTER_KEY`                                                   | Output of `openssl rand -base64 32`, another one. It encrypts the passwords an admin saves under **Connections**. Without it, email cannot be set up in the app                                 |
| `SSRF_ALLOW_IP_ADDRESS_LIST`                                           | `127.0.0.1`, so your team's assistants may use the agent server's tools                                                                                                                         |
| `AUTH_ALLOWED_EMAILS`                                                  | Who may sign up. Empty means anyone who can open the app                                                                                                                                        |

To use Google's Gemini for the customer agents, set these two in place of `ANTHROPIC_API_KEY`:

```bash
GEMINI_API_KEY=your key from Google AI Studio
NORTHCX_PROVIDERS_FILE=examples/config/gemini.yaml
```

[That file](../apps/agent-server/examples/config/gemini.yaml) names the model. Google's free plan allows only a few requests a minute and a fixed number a day, and each customer message takes two or three. Once the limit is reached, customers are passed to a person. Use a paid Google project for real customers.

To try the product without a model, set `NORTHCX_DEMO=1` in place of `ANTHROPIC_API_KEY`. Replies then come from keyword rules, not an AI.

The agent server's other settings go in the same `.env`. [Running the agent server](../apps/agent-server/docs/deployment-guide.md) explains each one.

Then add `JWKS_KEY`, which signs the server's calls to itself. Without it, assistants cannot read uploaded files:

```bash
node scripts/makeSigningKey.mjs >> .env
```

Never commit `.env`.

## 2. Install and start

```bash
pnpm install
pnpm agents:install
pnpm db:migrate
pnpm dev
```

`pnpm dev` starts the app and the agent server. The agent server listens on `http://127.0.0.1:3000`, and only this computer can reach it. To use another port, set `NORTHCX_API_URL`. If that address is on another computer, `pnpm dev` leaves the agent server there to you.

`pnpm-lock.yaml` fixes the version of every package. When you add or change a package, commit that file too, or the check on GitHub fails. To move to newer versions on purpose, run `pnpm update --recursive`.

## 3. Sign in and give people a role

1. Sign up in the app. Everyone has their own account.
2. Open **Inbox**. The first time, it shows a command that makes you the admin. Run it on the computer NorthCX runs on:

   ```bash
   pnpm agents people role you@example.com admin
   ```

   The Inbox then opens by itself.

3. Everybody else signs up and opens **Inbox** too. They appear under **People and keys** and can do nothing until you give them a role: `admin`, `release_manager`, `developer`, `reviewer`, `auditor` or `viewer`. A viewer can look but not decide.

The audit log records the name you see there. Only an admin can change it. When somebody leaves, open their name and press **Remove access**: it ends at once, for their assistants too. An access key of theirs is separate, so remove that as well.

Sign-up does not check that an address belongs to the person who typed it, unless you set `AUTH_EMAIL_VERIFICATION=1` and a mail server. Ask before you let somebody in. `AUTH_ALLOWED_EMAILS` limits who can sign up at all.

**Access keys** are for programs, such as your website's server. Make them under **People and keys → Keys**. The app shows a new key once.

**You already use access keys?** They keep working after you set `NORTHCX_APP_SECRET`. Whoever pasted one goes on with it and appears under **People and keys**. Give them a role, and they no longer need it. Then remove the key.

**Without `NORTHCX_APP_SECRET`** everybody needs an access key, which they paste under **Inbox**. `pnpm agents keys create --name "Your name" --role admin` makes the first one.

### Make a new agent

Under **Agents**, press **New agent** and choose one of the 15 ready-made agents. Fill in a few words, choose the actions it works with, and press **Make the agent**. The app saves a first version and runs its tests. Nobody can use it before you make it live, and after that you can take it offline again.

Agents "For your team" never answer customers. An automation can ask one of them, for example to read what another system sent.

### Give the agent server a public address

You need this for the chat on your website, for texts and WhatsApp, and to let other systems start an automation. Their messages come to the agent server from outside, so it needs a public `https` address. Publish only the paths you use, and keep the rest of the agent server closed. With [Caddy](https://caddyserver.com), which gets the certificate itself, this is the whole `Caddyfile`:

```
chat.example.com {
	@open path /sdk/northcx-widget.js /v1/chat-tokens /v1/agents/*/chat /v1/agents/*/chat/stream /v1/sessions/*/outbox /v1/sessions/*/feedback /v1/sessions/*/attachments
	handle @open {
		reverse_proxy 127.0.0.1:3000
	}
	handle {
		respond 404
	}
}
```

Use your own name in place of `chat.example.com`, and point it at this computer. The line that starts with `@open` lists the paths:

| For                                                                      | Paths                                                                                                                                                        |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [The chat on your website](#put-the-chat-on-your-website)                | `/sdk/northcx-widget.js /v1/chat-tokens /v1/agents/*/chat /v1/agents/*/chat/stream /v1/sessions/*/outbox /v1/sessions/*/feedback /v1/sessions/*/attachments` |
| [Texts](#answer-texts-and-whatsapp)                                      | `/channels/sms/twilio`                                                                                                                                       |
| [WhatsApp](#answer-texts-and-whatsapp)                                   | `/channels/whatsapp/meta`                                                                                                                                    |
| [Automations started by others](#let-another-system-start-an-automation) | `/v1/automations/*/hook`                                                                                                                                     |

**In Docker**, Caddy runs next to the agent server. Put the `Caddyfile` in `docker-compose/deploy`, with `agent-server:3000` in place of `127.0.0.1:3000`. Next to it, make a file named `docker-compose.override.yml`:

```yaml
services:
  web:
    image: caddy:2-alpine
    ports:
      - '80:80'
      - '443:443'
    volumes:
      - './Caddyfile:/etc/caddy/Caddyfile:ro'
      - 'caddy-data:/data'
    restart: always
    networks:
      northcx-network:
        ipv4_address: 172.30.53.20
  agent-server:
    environment:
      # Caddy's address, so that limits count each visitor and not all of them as one
      - 'FORWARDED_ALLOW_IPS=172.30.53.20'
volumes:
  caddy-data:
```

Then run `docker compose up -d --wait`. Docker reads both files by itself.

### Put the chat on your website

Customers can then write to an agent on any page of your website. Your website needs a server of its own, because the access key has to stay secret.

1. [Give the agent server a public address](#give-the-agent-server-a-public-address).
2. Add your website to `.env`, as the browser shows it and without a path. Several are separated by commas. Then restart NorthCX. In Docker, that is `docker compose up -d --wait`.

   ```bash
   NORTHCX_CORS_ORIGINS=https://www.example.com
   ```

3. In **People and keys → Keys**, add a key with the role **Website or server**. Put it in the settings of your website's server, here as `NORTHCX_KEY`.
4. On your website's server, add an address that asks NorthCX for a chat token. Each token opens one conversation, for an hour. This is it for a website made with Express and `express-session`; other languages do the same:

   ```js
   app.post('/chat-token', async (req, res) => {
     const answer = await fetch('https://chat.example.com/v1/chat-tokens', {
       body: JSON.stringify({
         agent: 'support',
         customerId: req.session.customerId, // empty for somebody who has not signed in
         sessionId: req.session.chatId, // the same conversation on the next page
       }),
       headers: {
         'Authorization': `Bearer ${process.env.NORTHCX_KEY}`,
         'Content-Type': 'application/json',
       },
       method: 'POST',
     });
     if (!answer.ok) return res.sendStatus(502);
     const chat = await answer.json();
     req.session.chatId = chat.sessionId;
     res.json(chat);
   });
   ```

   `agent` is the name at the end of the agent's address under **Agents**, after `id=`.

5. Add the chat to your pages:

   ```html
   <script src="https://chat.example.com/sdk/northcx-widget.js"></script>
   <northcx-chat
     agent="support"
     base-url="https://chat.example.com"
     rating
     title="Chat with us"
     token-url="/chat-token"
   ></northcx-chat>
   ```

6. Open your website and write something. The conversation shows under **Conversations**.

- **Take the customer and the conversation from your own session,** as above, never from what the browser sends. Otherwise one customer could open another's chat or orders. Forget `chatId` when somebody signs in or out.
- **Leave out `rating`** if customers should not be asked for one to five points.
- **Colours and size:** set `--northcx-primary`, `--northcx-bg`, `--northcx-text`, `--northcx-radius`, `--northcx-font` and `--northcx-height` in the style of `northcx-chat`.
- **"Sorry, that did not go through":** the browser's console says why. Most often the website is missing in `NORTHCX_CORS_ORIGINS`, or `/chat-token` answers 502 because the key or the address is wrong.

### Answer customers' email

Set `NORTHCX_MASTER_KEY` in `.env` and restart. Then open **Connections → Email** as an admin and enter the address, the mail servers and the password. NorthCX signs in to both servers before it saves anything, then looks for new mail every 30 seconds and answers in the same thread.

- It answers only mail that arrives after you connect the mailbox. It never moves, marks or deletes a message.
- **Gmail:** the servers are `imap.gmail.com` (993) and `smtp.gmail.com` (587), and you need an app password.
- **Not possible yet:** mailboxes that only allow "Sign in with Microsoft" or "Sign in with Google".
- **A mail server inside your own network:** name it in `NORTHCX_PRIVATE_HOSTS`.
- Whoever writes is not proven to own the address, so the agent treats them as an unknown visitor.

It has been tested with a test mail server, not yet with a mail provider such as Gmail.

### Connect a WooCommerce shop

Set `NORTHCX_MASTER_KEY` in `.env` if you have not yet, and restart.

1. In WordPress, open **WooCommerce → Settings → Advanced → REST API** and add a key. Choose **Read/Write** if agents may make refunds, or **Read** if they only look orders up.
2. In NorthCX, open **Connections → Shop** with an `admin` key and enter the shop's address and both parts of the key. NorthCX tries the key in the shop before it saves anything.
3. Open your agent under **Agents**, add **Find shop order** and, if you want, **Refund shop order**, and make the new version live. Take the example actions **Lookup order** and **Issue refund** out: they work on made-up orders. Their example tests are then left out by themselves; add your own under **Simulations**.

- **Whose order it is:** a customer must write the order number and the email address on the order. The server compares them, not the AI, and a wrong pair gets the same answer as an order that does not exist. Of the addresses someone writes in a conversation, only the last three count, and tries are limited.
- **Refunds:** every refund waits in the **Inbox** until a person approves it. An admin can allow a total per order that agents refund on their own. The money goes back the way the customer paid. If the payment method cannot do that, the refund is not made and the agent says so.
- **Stock:** a refund made here does not put items back in stock.
- **Order numbers changed by a plugin** are found only if WooCommerce's own order search finds them.
- **A shop inside your own network:** name it in `NORTHCX_PRIVATE_HOSTS`.

It has been tested with a real WooCommerce 11.4 shop and a stand-in for the payment company, not yet with a real payment or a real AI model.

### Connect another system

A system can be connected if it has an MCP address. MCP is a standard way to offer actions to an AI; the system's own help pages say whether it has one. If it asks for an access token, set `NORTHCX_MASTER_KEY` in `.env` first.

1. Open **Connections → Connect a system** with an `admin` key and enter a name, the address and the access token. NorthCX asks the system for its actions before it saves anything.
2. Tick the actions agents may use. None is allowed until you do.
3. Open your agent under **Agents**, add the actions, and make the new version live.

- **Approvals:** every action waits in the **Inbox** until a person approves it. If you trust whoever runs the system, you can let the actions that only look things up run without a person. The system itself says which ones those are.
- **An action the system changes later** stops, and the page says so, until an admin allows it again. NorthCX asks the system for its current list before it uses an action, at most every 30 seconds.
- **Switching a system off or disconnecting it** stops its actions at once. The agents that use it keep answering, and are told the action cannot be used.
- **Not possible yet:** systems that ask you to sign in with a browser instead of giving you an access token.
- **A system inside your own network:** name it in `NORTHCX_PRIVATE_HOSTS`.

It has been tested with a test server, not yet with a real company's.

### Answer texts and WhatsApp

For texts you need a [Twilio](https://www.twilio.com) account with a phone number that can send and receive them. For WhatsApp you need a Meta app with WhatsApp and a business number. Both also need `NORTHCX_MASTER_KEY` in `.env`, because NorthCX stores the secrets encrypted.

**First, [give the agent server a public address](#give-the-agent-server-a-public-address)** that Twilio and Meta can reach, with the paths for texts or WhatsApp.

**Then connect the number.**

1. Open **Connections → SMS** or **Connections → WhatsApp** with an `admin` key and fill in the form. NorthCX asks Twilio or Meta whether the values are right before it saves anything.
2. The page then shows the address to enter at Twilio or Meta and, for WhatsApp, a verify token. It says where to enter them.
3. Send a message to the number from your phone. **Last message** shows that it arrived.

- **Messages with a wrong signature** are refused and noted in the audit log, so nobody can pretend to be Twilio or Meta.
- **Switched off**, new messages are not answered. A reply that was already waiting is tried again for a while.
- **WhatsApp** lets a business answer for 24 hours after the customer's last message. NorthCX only answers customers who write first.
- **Set in the settings file:** a number set with `NORTHCX_SMS_NUMBER` or `NORTHCX_WHATSAPP_PHONE_ID` stays there, and the app only shows it.

Both have been tested with stand-ins for Twilio and Meta, not yet with a real account.

### Make one rule for every customer agent

Open **Policies** with a `developer` or `admin` key and press **New policy**. Choose the kind of rule, write it, and give at least one example that is allowed and one that is stopped. **Try the examples** shows what comes out. A policy can only be sent for approval when every example comes out right, and someone else has to approve it.

- **What it covers:** every customer agent, also ones made later, or only the agents you choose. Agents for the team are not covered.
- **When an agent breaks it:** the action is not done, or the reply is not sent and the agent writes it again. After two more tries a person takes over.
- **A change** is a new draft. The rule in force stays until the change is approved.
- **Tests under Simulations do not follow policies.** To see an agent and the policies together, open the agent, press **Change it** and use **Try it** beside the form.

### Send every reply yourself

Let an agent write while a person sends, for example in its first weeks. Open the agent with a `developer` or `admin` key, press **Change it**, tick **A person sends every reply**, save, and make the new version live.

- **In the Inbox:** each reply waits there with the customer's message. People with a `reviewer` or `admin` key send it as it is, change it first, or send nothing. Changed words go through the agent's own checks before they are sent.
- **The customer** gets nothing until then, on the website, by email and in texts. Someone has to watch the Inbox.
- **Actions** that change something, such as a refund, wait for a person as well. Looking something up does not.
- **Nobody decides:** after 30 minutes the conversation goes to a person, and the customer is told so once. `NORTHCX_SHADOW_TTL_MINUTES` in the agent server's settings changes the time.
- **Phone calls:** an agent set up this way cannot take them.
- **Simulations and Try it** show the reply right away, as the agent would answer by itself.

The agent's page shows how many of its replies were sent unchanged in the last 30 days. To let it answer by itself, take the tick away and make that version live.

### Let another system start an automation

Your shop, a form or a help desk can start an automation by calling its address. Each call needs an access key, and a signature that proves nobody changed what was sent.

1. In **Automations**, choose **When another system calls it**, save the draft and have a second person approve it.
2. [Give the agent server a public address](#give-the-agent-server-a-public-address), with the path for automations.
3. In **People and keys**, add a key with the role **Another system**. It can start automations and nothing else.
4. Open the automation and press **Make a signing secret**. Enter the address, the key and the secret in the other system.

The other system sends a POST request of up to 20,000 bytes with two headers: `Authorization: Bearer <key>` and `X-Northcx-Signature: sha256=<signature>`. The signature is the HMAC-SHA256 of the body with the secret, in hexadecimal. The automation's page has a command to try it with.

- **The same call twice:** send a third header, `X-Northcx-Event-Id`, with a name for each event, such as the order number. The automation then starts only once for it, however often it is sent.
- **Refused calls:** 401 means a wrong key or signature, 404 that the automation is not approved, and 409 or 429 that another run is still going on, so send it again later. The audit log lists them.
- **What was sent** is kept only while the run goes on or waits for a person. Assistants never see email addresses, phone numbers or card numbers in it, and none of them are kept.
- **A system that cannot sign its calls** needs something in between that can, such as a small script.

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

No assistant chat with a real model has been tested yet. Customer agents have been: see [Tried with real models](../apps/agent-server/docs/model-providers.md#tried-with-real-models).

### Limit what customer agents may spend

1. Open **AI costs** with an `admin` key. Under **What each model costs**, enter the price of a million tokens read and written from your provider's price list. Enter 0 for a model on your own computer.
2. Under **Daily limits**, enter the most to spend in a day, the most tokens, or both. A limit in money needs a price for every model the server may call, and the page names the ones without.

At the limit, agents stop asking the AI and new messages go to a person, until midnight UTC. The answer that crosses the limit is still finished. Safety checks on that answer still run, so the day can end a little above the limit.

These figures are NorthCX's own count, and your provider's bill is what you pay. They cover customer agents and what the agent server does, not your team's assistants under **Settings → AI models**. Set a limit at your provider too, if it offers one.

### Get an email when something is wrong

1. Connect a mailbox under **Connections → Email** first. Alerts are sent from it.
2. Open **Alerts** with an `admin` key and enter the addresses, one on each line. The mailbox your customers write to cannot be one of them, because an agent would answer the alert.
3. Press **Send a test**.

NorthCX looks at the figures every minute. **With few conversations a day, change the alerts first:** most need 20 answers within 15 minutes before they count. Choose the last 24 hours and a lower number. A period longer than an hour is looked at less often, a whole day every 24 minutes.

When email itself stops working, or the agent server does, no alert can be sent. So let another program watch `http://localhost:3000/ready` as well.

## Run a finished build

```bash
pnpm build
pnpm start
```

The app listens on port 3210, so set `APP_URL` to `http://localhost:3210` first. `pnpm start` also starts the agent server, and when one of the two stops, it stops the other.

## Run it in Docker

This starts the app, the agent server and its worker, PostgreSQL 17, Redis, file storage and web search on one computer. You need Docker with Compose, and about 8 GB of free memory for the first build.

```bash
cd docker-compose/deploy
cp .env.example .env
docker run --rm -i node:24-slim node --input-type=module - < ../../scripts/makeSigningKey.mjs >> .env
```

The last line adds a signing key to `.env`. Open that file and replace every value that starts with `YOUR_`; the line above each one says how. Put in `ANTHROPIC_API_KEY`, or set `NORTHCX_DEMO=1` to try the product without a model. Set `AUTH_ALLOWED_EMAILS` too, if other people can reach the address. Then:

```bash
docker compose build
docker compose up -d --wait
```

Open `http://localhost:3210`, sign up and open **Inbox**. It shows a command that makes you the admin:

```bash
docker compose exec agent-server python -m northcx.people_cli role you@example.com admin
```

Then [give the others a role](#3-sign-in-and-give-people-a-role).

- **Other computers:** set `APP_URL` and `S3_ENDPOINT` to addresses people's browsers can open, not `localhost`, and put a web server with HTTPS in front. New work shows in the Inbox at once if that server passes answers on as they come. If it holds them back, new work shows within about 5 seconds.
- **Ports:** the databases answer only on this computer. If it already uses 5432 or 6379, change them in `docker-compose.yml`.
- **Files are private:** the store refuses anyone without a link from the app, and those links expire.
- **The worker** (`agent-worker`) runs automations and alerts, reads the mailbox, sends again what failed, indexes knowledge and cleans up, so none of that slows a conversation. `docker compose logs agent-worker` shows what it does.
- **How many customers it handles:** measured in [How much one agent server handles](../apps/agent-server/docs/deployment-guide.md#how-much-one-agent-server-handles).
- **A newer version:** [make a backup](#back-up-and-restore) and get the new code. The backup matters: an upgrade can delete the data of features that were removed, and only a backup brings it back. The [changelog](./changelog.md) says what goes, under "Migration". Then run `docker compose build`, `docker compose down` and `docker compose up -d --wait`. `down` stops everything and keeps your data.

## Back up and restore

A full backup has four parts. The app can keep running while you make it.

| Part                        | Holds                                                               | How to save it                                                                   |
| --------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| The app's database          | Accounts, your team's chats with assistants, saved keys (encrypted) | `pg_dump`, below                                                                 |
| The agent server's database | Customer conversations, approvals, agents, knowledge, the audit log | `pnpm agents backup`, below                                                      |
| Uploaded files              | What people uploaded in the app                                     | Copy the bucket named in `S3_BUCKET` with your storage's own tool                |
| `.env`                      | The secrets                                                         | Copy it to a password manager or another safe place, **not** next to the backups |

Without the same `KEY_VAULTS_SECRET`, everything comes back except the saved keys: everyone has to enter theirs again. The same goes for `NORTHCX_MASTER_KEY` and the passwords saved under **Connections**.

### Make a backup

```bash
mkdir -p -m 700 ~/northcx-backups
(umask 077 && pg_dump --format=custom --file="$HOME/northcx-backups/app-$(date +%F).dump" northcx)
pnpm agents backup --out "$HOME/northcx-backups/agents-$(date +%F).backup"
```

Give the second command a full path, as here. In Docker, use these instead, from `docker-compose/deploy`:

```bash
mkdir -p -m 700 ~/northcx-backups/files
(umask 077 && docker compose exec -T postgresql pg_dump -U postgres --format=custom northcx > ~/northcx-backups/app-$(date +%F).dump)
(umask 077 && docker compose exec -T postgresql pg_dump -U postgres --format=custom northcx_agents > ~/northcx-backups/agents-$(date +%F).dump)
docker compose run --rm --user "$(id -u)" -v ~/northcx-backups/files:/backup files backup
```

The backups hold personal data and are not encrypted. Make them every day, keep copies on another computer, and delete old ones: they still hold customers you have deleted since. `files backup` only adds and updates, so files deleted in the app stay in that folder until you remove them.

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

In Docker, start from `docker-compose/deploy` with your saved `.env` in it, no `data` folder, and none of NorthCX's volumes (`docker volume ls` shows them). Then:

```bash
docker compose up -d --wait postgresql rustfs
for name in northcx:app northcx_agents:agents; do
  docker compose exec -T postgresql dropdb -U postgres --if-exists "${name%:*}"
  docker compose exec -T postgresql createdb -U postgres --template=template0 "${name%:*}"
  docker compose exec -T postgresql pg_restore -U postgres --exit-on-error --dbname="${name%:*}" < ~/northcx-backups/"${name#*:}"-2026-12-24.dump
done
docker compose run --rm --user "$(id -u)" -v ~/northcx-backups/files:/backup files restore
docker compose up -d --wait
```

The loop deletes both databases before it fills them, so never run it on a copy you want to keep.

A restored copy has the same automations and connections as the original. If you restore one only to test it, do not let both run at once, or customers could hear from both.

Redis is not in the backup. A restored copy was tried with an empty one.

Both ways were tried on 24 December 2026 with small test data: the first on PostgreSQL 16, Docker on its own PostgreSQL 17. Every table came back with the same number of rows. The old password and the saved access key worked, uploaded files opened, and the check of the audit log passed.

## Optional services

These are off until you set them. The app does not fill in an address for you.

| Feature                   | Setting                                                     |
| ------------------------- | ----------------------------------------------------------- |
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

| What you see                                              | What to check                                                                                                                                         |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every page says "Internal Server Error"                   | PostgreSQL and Redis are running                                                                                                                      |
| Screens say the agent server cannot be reached            | The messages where you ran `pnpm dev`, and `NORTHCX_API_URL` if you set it                                                                            |
| "The agent server is not installed yet"                   | Run `pnpm agents:install`                                                                                                                             |
| "Your role can look but not act on this"                  | Ask an admin for a role that can                                                                                                                      |
| "The agent server does not accept sign-ins from this app" | Give the app and the agent server the same `NORTHCX_APP_SECRET`, then restart both                                                                    |
| Docker: automations do not start, or email is not read    | `docker compose ps` lists `agent-worker` as healthy. If not, `docker compose logs agent-worker` says why                                              |
| An error ends with "Reference: 3f9a1c2b4d5e"              | Search the log for that number: see "Find an error in the log" below                                                                                  |
| Uploads fail                                              | The `S3_*` settings                                                                                                                                   |
| "Needs checking" in the Inbox                             | The agent server stopped while an approved action ran. Look in the system it changes, for example your shop, and say in the Inbox whether it happened |

### Find an error in the log

An error that people cannot put right themselves ends with **Reference:** and a number, for example `3f9a1c2b4d5e`. The app and the agent server both write that number in square brackets in the lines of the same request, so the lines around it say what went wrong.

- **`pnpm dev` or `pnpm start`:** search the output for the number.
- **Docker:** in the folder of the Docker setup, run `docker compose logs --no-log-prefix northcx agent-server | grep -A 30 3f9a1c2b4d5e`, with your number.

Every answer of both programs also has the number in its `x-request-id` header. A proxy in front of the app can send its own number in that header: 8 to 64 letters, digits or hyphens. Anything else is replaced.
