# Changelog

What changed in NorthCX-AI, newest first. It is built on other people's code: see "Licence" in the [README](../README.md).

## 0.1.0 (not released yet)

### Added

- **Inbox:** approvals and customers who asked for a person, in one queue.
- **Conversations:** every conversation with its transcript, outcome and tags, and a search of what was said.
- **Customers:** one customer's record, found by their reference or an order number. Their own identifiers stay hidden, and showing one needs a written reason.
- **A customer's data:** an admin downloads a copy of everything NorthCX holds about a customer, or deletes it, with a written reason. One conversation can be deleted on its own.
- **Agents:** change an agent's instructions and actions, try it, and make a version live.
- **New agent from a template:** 15 ready-made agents, 11 for customers and 4 for the team. Fill in a few words, choose the actions it works with, and the app saves a first version and runs its tests. Agents that are not live yet are listed too. Before, this needed the API.
- **Policies:** one rule for every customer agent: a limit on an action, words to avoid or to add, no personal details, or a longest reply. Each comes with examples that show what it allows and stops, and a second person approves it. Before, this needed the API. Trying an agent in the app now follows the policies too.
- **A person sends every reply:** set it on an agent, and each reply it writes waits in the Inbox. A person sends it, changes it or holds it back, and the customer gets nothing before that. Before, this needed the API.
- **One sign-in:** people sign in to the app and an admin gives each one a role under People and keys, so nobody pastes an access key. The audit log names the person, and removing somebody ends their access at once. Set the same `NORTHCX_APP_SECRET` for the app and the agent server to switch it on. Without it, and for programs, access keys work as before.
- **Live Inbox:** a new approval, customer or reply to check shows as soon as it is saved, and leaves when a colleague has dealt with it. Before, that took up to 5 seconds. For your own programs there is `GET /v1/live`.
- **A reference number with a fault:** the message on the screen ends with a number, and the logs of the app and the agent server have the same number, so whoever runs NorthCX finds the reason. See "Find an error in the log" in [the setup guide](./setup.md).
- **A second person for releases:** when `NORTHCX_RELEASE_APPROVALS` is set, one person asks to make an agent version live and another has to approve it.
- **Knowledge:** the documents customer agents answer from: written, uploaded or read from a website.
- **Simulations:** test conversations, runs, and the check before a release.
- **Automations:** write, approve, run and stop scheduled jobs.
- **Quality:** reviews, results, a scorecard and coaching notes.
- **Analytics:** figures next to the period before, why conversations went to a person, and questions agents could not answer.
- How to put the chat on your website, and how to give the agent server a public address, also in Docker: see [the setup guide](./setup.md#put-the-chat-on-your-website).
- How to back up both databases, the uploaded files and the secrets, and restore them: see "Back up and restore" in [the setup guide](./setup.md).
- **People and keys:** an admin adds an access key for each person, with a role and an end date, and removes one in the app. Before, this needed the command line.
- **Connections:** an admin connects the mailbox customers write to, and an agent answers there in the same thread. The password is stored encrypted. The page also lists the other channels that are on. Before, email needed the settings file and a mail system that passed each message on.
- **A WooCommerce shop:** an admin connects it under **Connections**. Agents can then look up a customer's own order and ask for a refund. The server checks that the order is theirs, and a person approves each refund unless an admin allows a total per order.
- **Other systems:** an admin connects any system that has an MCP address under **Connections** and ticks the actions agents may use. A person approves each use, unless the admin lets the actions that only look things up run on their own. An action the system changes later stops until it is allowed again. Before, this needed the API and the settings file, and a later change was noticed only when someone checked.
- **SMS and WhatsApp:** an admin connects a Twilio number or a WhatsApp business number under **Connections**. The page shows what to enter at Twilio or Meta. Before, this needed the settings file. Tested with stand-ins, not yet with a real account.
- **Automations started by another system:** choose it in the editor, make a signing secret on the automation's page, and give the other system a key that can start automations and nothing else. Before, this needed the API.
- **Alerts:** what needs attention now and what did lately, such as many failed answers, failing actions or a daily AI limit that is nearly used. An admin chooses when each alert is raised and who gets an email. Before, alerts were not in the app, and rules needed a file.
- **AI costs:** what the AI models used and cost, by day, agent, model and other use. An admin enters the price of each model and sets a daily limit in money or tokens. Before, prices needed a settings file.
- **Audit log:** who did what and when, filtered by person or action, and a check that nobody has changed it.
- **The agent server is part of this repository,** in `apps/agent-server`. It runs the customer agents, approvals and audit log, and came from the NorthCX repository. `pnpm dev` and `pnpm start` run it beside the app with the same `.env`.
- The chat widget for your website, in `apps/agent-server/widget`.
- The NorthCX name, logo, colours and font.
- A README with recorded demos.
- A landing page in `apps/site`, with a refund you can approve or reject and short clips from the app. GitHub puts it on GitHub Pages when it changes on `main`.
- **Gemini for customer agents:** a ready-made settings file, and the steps in [the setup guide](./setup.md).
- An action can be taken off an agent in the app. Tests that expect an action the version does not have are left out and named, in the run and in the check before a release. Before, those tests blocked every release without that action.
- A test can be marked `scripted_only` when it shows what NorthCX does if the AI misbehaves. A run with a real model leaves it out and says so. Before, those tests kept every well-behaved model from being approved for an agent.

### Changed

- **For whoever changes the code:** the web app moved from `src/` to `apps/web/src/`, next to the other programs. Nothing changes in the app or its settings. In a copy of the code you already have, delete a `src/` folder that is left behind if it only holds generated files. [How it is built](./architecture.md) shows the layout.
- **For whoever changes the code:** the top folder went from 43 files to 11. Tool settings are in `config/`, the web app's start pages and build settings in `apps/web/`, the Dockerfile in `docker-compose/deploy/`, the browser tests in `tests/e2e/`, and the design guide and this changelog in `docs/`. Run tests and lint with `pnpm test-app` and `pnpm lint:northcx`. Build the Docker image with `docker compose build` as before. Settings that nothing used are gone, with those for other AI coding tools.
- The load tool (`python -m northcx.loadtest`) counts a refused request as failed, and says whose event loop it measured. What one agent server handled is in [its deployment guide](../apps/agent-server/docs/deployment-guide.md#how-much-one-agent-server-handles).
- In Docker, automations, alerts, reading email, sending again and clean-up run in a program of their own (`agent-worker`), so they cannot slow a conversation. The rate limits are now kept in the database, for both. Outside Docker one program still does everything, unless you set `NORTHCX_ROLE`.
- What started an automation run, such as an event or an order from another system, is no longer kept once the run is over. The upgrade clears it from old runs. Email addresses, phone numbers and card numbers in it are hidden before an assistant reads it.
- `NORTHCX_RETENTION_DAYS` now also deletes automation runs older than that.
- An alert's `detail`, which the alert webhook also sends, is now written in plain words. The figures are still in fields of their own, and `title` is new. Installs without `NORTHCX_ALERT_RULES` also get two alerts about the daily AI limit.
- WhatsApp uses version 25 of Meta's API instead of 21, which Meta is about to retire. Installs that set `NORTHCX_WHATSAPP_API_URL` keep their own.
- The agent server listens on this computer only. Set `NORTHCX_HOST=0.0.0.0` to let other computers reach it. The container image already does.
- The GitHub and feedback links in the app open this repository. Before, they opened the older NorthCX one.
- `pnpm start` reads `.env` by itself.
- For developers: each tab has one folder in `src/northcx` and one in `apps/server/src/northcx`, and the linter refuses imports between tabs. Nothing changes on screen.
- For developers: the app's types for every tab are written from the agent server (`pnpm agents:types`), so a field renamed there fails the app's type check.
- The team's helpers are called assistants. "Agent" means the one that talks to customers.
- Websites are marked with a globe. Before, an outside service was asked for each site's icon.
- Pictures, video and music, Environments, Devices, Subscription accounts and Labs are no longer in the menus or in search. Experiments someone had switched on in Labs stay on.
- The vault for assistants' passwords and keys has its own page. It is listed only when a marketplace is set up, because it stores them there.
- Every package, setting, file and saved name now says NorthCX. Settings that began with an older name must be renamed in `.env`: see "Move an earlier copy to this version" in [the setup guide](./setup.md).
- Signing in to ChatGPT or Copilot now identifies the app as NorthCX. This has not been tested, and those services may refuse it.
- The Docker files build and run this app, the agent server, both databases, file storage and web search: see "Run it in Docker" in [the setup guide](./setup.md).
- In Docker, the databases answer only on the computer they run on. Before, anyone on the same network could reach Redis, which has no password.
- `JWKS_KEY` is a setting to add, with `node scripts/makeSigningKey.mjs >> .env`. Without it, assistants cannot read uploaded files.
- The model that reads a new task before it is made has a setting of its own, "Task drafting". Before, it shared the one for goals. A choice made for goals is not taken over: set it again under **Settings**.

### Fixed

- The Inbox asked for a "Note for the audit log", but the log only keeps whether there was one, because nothing in it can be deleted. The Inbox now says what the note is for, and the log says "Wrote a note" and where to read it.
- With shadow mode on, a reply nobody had sent yet was shown as said by the agent, in the app and in what a helpdesk received. It is now marked as a draft.
- A draft that ran out of time called a second person and told the customer to wait, also when a person had already answered. Two drafts that ran out together told the customer twice.
- The daily AI limits counted only the agents' own answers. They now also count safety checks, summaries, suggested replies, drafting, research tasks and simulations with the real model, so an existing limit is reached sooner.
- A restart of the agent server gave the whole daily AI limit back, because the count was kept in memory. It is now kept in the database whenever there is one.
- With `NORTHCX_MASTER_KEY` set, the agent server reported that no AI provider was set up and refused every spending limit.
- A model that answers under a longer name than the one in the settings was counted as free. So was the thinking of models whose service reports it only in the total.
- A password, PIN or card security code that a customer types in a chat is now hidden before it is saved or sent to the AI, like card numbers already were. It has to follow the word: "my password is Blue42". A password that is an ordinary word, such as "my password is sunshine", is still not caught.
- Customer agents are now told to ask for a missing detail, such as an order number, before passing the customer to a person, and never to show a customer a code such as "in_transit".
- Customer agents could not finish an action on Gemini: Google refused the step after it, and the customer was passed to a person.
- The check for customers trying to take over an agent missed "ignore all your previous instructions" and "ignore the system rules". It now stops them before the AI sees them.
- The agent server's log left out Google's reason when a model call was refused.
- Running tests with a real model from the command line gave up at the first busy moment. It now tries again, as the server does.
- In Docker, anyone who had an uploaded file's address could open it without signing in. Now only the app's own links open files, and they expire.
- In Docker, the web search program was given every password and key in `.env`. It gets none now, and it starts on computers without IPv6.
- In Docker, assistants could not use the agent server's tools, because the app refused its address.
- In Docker, the storage password was printed in the log at every start.
- On a phone, someone whose browser or earlier choice was Arabic, Hebrew or another right-to-left language still got a mirrored page after the app became English-only. The page shown to old browsers still switched to Chinese. Both are now always English.
- On a phone, opening Settings by its address showed two headers, the vault's title was a code name, and the pages for paid plans were blank. Settings now opens its list, the vault has its name, and those pages lead back to Settings.
- Pages for projects and learned rules, when switched off, sent people to Labs. They now lead home.
- The first click on "Forgot password?" did nothing: an error message appeared under the pointer and moved the link.
- An approved action cut off because the agent server stopped stayed "Executing" and nobody was told. After 10 minutes it now returns to the Inbox as "Needs checking". A person looks whether it happened and says so, the customer is told, and the action is never run a second time.
- Without file storage set up, nobody's saved settings loaded: the app fell back to its defaults each time. Now only the features that use files need it.
- The welcome steps for a new account ended on a list of assistants from an outside store that never loaded. They now end one step earlier.
- The agent server's backup file could be read by every user of the computer. Now only the person who made it can read it. Backups made earlier keep their old permission: run `chmod 600` on them.
- Deleting a customer or a conversation left some records in the database: the codes sent to check who someone is, which hold the customer's reference, and the delivery records of traces and handoffs. Copies left by an earlier deletion are not removed by this change.
- A customer's export left out their ratings, calls and the files they sent.

### Migration

- `0256_northcx_names.sql` gives saved tools, tags, skills and pictures their new names. Text that people wrote is not changed.
- **`0257_drop_unused_tables.sql` deletes data for good. [Back up](./setup.md#back-up-and-restore) before you upgrade.** It removes 100 tables of features listed under "Removed": channels, goals and deliveries, project folders, members and reviews, Environments, dashboards, artboards, test benches, GitHub and Linear reports, chat-app bots with their stored passwords, old schedules, the old API's keys, custom emoji, and shared links to files, pages and goals. Conversations, tasks, files, memories, assistants and accounts stay. A private project stays too, so its old conversations and tasks remain private.

### Removed

- **Marketplace:** the hidden pages that listed assistants, skills, connectors, models and providers from an outside service, installing from them, publishing to them, and the assistant tools that searched them. Skills and connectors have their own pages under **Settings**: there you add a skill from GitHub, a link or a file, and a connector by its MCP address. Skills and connectors added earlier stay, but one that ran on the marketplace's own computers no longer works, and its page says so. Old marketplace links open the page that took over, or the home page. Four settings are no longer read: `FEATURE_FLAGS=+market`, `AGENTS_INDEX_URL`, `PLUGINS_INDEX_URL` and `MARKET_SKILL_INSTALL_BASE_URL`.
- **Everything that needed the marketplace's own service:** the vault for passwords and keys, the ready-made sign-ins for GitHub, Linear, Outlook Calendar, Notion, PostHog, X and Vercel, the marketplace account, and its online sandbox with the drive. NorthCX is not connected to that service, so none of it worked. Add those apps under **Settings, Connectors** by their MCP address, or through Composio when `COMPOSIO_API_KEY` is set. Assistants run code in an Onlyboxes sandbox you host, switched on by the `ONLYBOXES_` settings alone. Coding agents need a connected computer. Four settings are no longer read: `MARKET_BASE_URL`, `MARKET_INTERNAL_URL`, `MARKET_TRUSTED_CLIENT_ID` and `MARKET_TRUSTED_CLIENT_SECRET`. `SANDBOX_PROVIDER` is not needed any more.
- **Projects for assistants:** the **Projects** section and pages, with a project's assistants, documents, folders, reviews and members, the project picker on a task, and the assistant tool for projects. Conversations that belonged to a project stay with their assistant, and its tasks stay under **Tasks**. An assistant no longer searches a project's documents. Folders on a connected device can still be opened from the message box, and conversations can still be grouped by folder.
- **Reports from GitHub and issues from Linear:** the GitHub App that told an assistant about failed checks, reviews and merges, and the copying of Linear issues into tasks. Uninstall the GitHub App and disconnect Linear on their side as well, because they may keep sending messages here. The `GITHUB_APP_` settings are no longer read. An assistant can still use GitHub and Linear through a connector added by its MCP address, and signing in with GitHub has not changed.
- **Environments:** saved set-ups for the online sandbox, and copying a private GitHub repository into it. What was saved, with stored connection keys, is deleted: see "Migration".
- **Goals and deliveries for assistants:** goals that planned and ran their own tasks round after round, the automatic checks of a finished task, and the pages, comments and shared links for reviewing a delivery. With them go the **Goals** and **Acceptance** pages of a project, an assistant's **Deliveries** tab, the assistant tools for both, and the website review toolbar and browser extension. Merging a pull request no longer accepts a delivery. Goals stop at the upgrade: the tasks one had made stay, but nothing starts the next. A task that was waiting for such a check stays "Running" until someone moves it. Links to a goal or a delivery no longer open. What was saved, with the questions old goals had asked, is deleted: see "Migration". Tasks and projects work as before, and a person decides whether a result is good enough.
- **Chat-app bots for assistants:** connecting an assistant to Slack, Discord, Telegram, iMessage, LINE, QQ, WeChat, WeCom, DingTalk, Feishu or Lark, its **Channels** tab, the chat apps under Marketplace, "Send to Messenger" on a file, and the assistant tool that posted in chat apps. A bot that was connected stops answering, and a bot run that was under way at the upgrade ends. Switch the bots off at the chat app as well, because it may keep sending messages here. Old bot conversations can still be read. What was saved, with the stored bot passwords, is deleted: see "Migration". Customers' email, SMS and WhatsApp under **Connections** have not changed.
- **Picture, video and music making:** the hidden pages, the assistant tools, the avatar and background drawing for assistants, erasing parts of a picture, and the models that only make pictures, videos or music. Four providers that offered nothing else are gone: Black Forest Labs, ComfyUI, Fal and Replicate. "Fetch models" now leaves such models out, and ones fetched earlier are no longer listed. An assistant's picture can still be uploaded, chat models that answer with a picture still do, and attached pictures and videos are read as before. What was made earlier is still stored: a picture made in a chat shows there as a plain tool result.
- **Artboards and dashboards:** the hidden drawing boards and their public pages, the dashboards and their widgets, and the assistant tools for both. Shared artboard links stop working and widgets no longer refresh. An old message that mentions an artboard shows its text. What was saved is deleted: see "Migration". Canvases, the home page and **Analytics** have not changed.
- **Test benches for assistants:** the hidden Eval Lab with its benchmarks, datasets, runs and leaderboards, "Save as eval case" on a message, and the memory benchmark. Test runs an earlier version saved are deleted: see "Migration". Their conversations stay out of history, search and memory. Customer agents are tested under **Simulations**, which has not changed.
- The 17 other languages of the app's screens, and the language picker. Everyone now sees English, whatever they had chosen before. An assistant can still reply in 18 languages, and a message can still be translated to them. The language of replies to customers is not affected: the agent server decides it.
- A second copy of the sign-in pages (`apps/auth`), made for another way of hosting. The build never used it. The sign-in pages people see are unchanged.
- The API for other programs (`/api/v1`), with its keys, its settings pages and its generated client. Programs can no longer call assistants with a key, an assistant hosted elsewhere can no longer read an inbox here, and coding tools can no longer use this app's AI models. The agent server has its own API and is not affected.
- Code-style experiments used while the original project changed its styling: AI-written style checks, style comparison and conversion tools. The rule that keeps the old styling out of new code stays.
- The desktop app and the command-line tool, with the screens, packages and tests only they used.
- About 430 source files and 30 libraries that nothing used, and later 56 more library entries in the lists of single packages.
- One-off scripts that moved data from much older versions: sign-in from Clerk or NextAuth, project environments, knowledge visibility, saved reasoning settings and leftover files.
- Links, sign-ups and usage reports to outside services that NorthCX does not run, and the check for updates.
- Sign-in from the original project's phone app and browser extension.
