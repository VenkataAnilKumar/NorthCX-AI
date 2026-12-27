# NorthCX-AI plan: cleanup, structure and architecture

One plan in seven phases. Every numbered step is merged into `main` on its own, and the app works after each one.

| Phase | What it gives                                                          | Steps      | Status               |
| ----- | ---------------------------------------------------------------------- | ---------- | -------------------- |
| 1     | **Cleanup:** the unused parts gone, the menu tidy                      | 1.1 to 1.5 | Done                 |
| 2     | **Structure:** one folder per tab                                      | 2.1 to 2.3 | Done                 |
| 3     | **Safe base:** crash recovery, generated types, backups                | 3.1 to 3.3 | Done                 |
| 4     | **A real AI model tested, then the missing features**                  | 4.1 to 4.5 | Done, except Shopify |
| 5     | **Architecture:** live, one sign-in, ready to scale                    | 5.1 to 5.5 | Done                 |
| 6     | **Deep cleanup:** the tangled inherited areas                          | 6.1 to 6.9 | Done          |
| 7     | **Final layout:** every program under `apps/`                          | 7.1 to 7.2 | Not started          |
| -     | **Ready for real customers:** the checks before anyone outside uses it | See below  | Not started          |

Features come before the deep cleanup because phase 1 already hides what that cleanup removes. Nobody using the product is waiting for it.

## Where this ends

### Architecture

NorthCX-AI is one product made of separate modules, running as four programs. It is not split into many small services.

```
 Your team              Customers
     |          website chat, email, WhatsApp, SMS
     v                       |
 Web app                     |
     |                       |
     v                       v
 App server ---------> Agent server <---> AI models, shop systems
 sign-in, assistants,  conversations, rules,
 tasks, files          approvals, actions, audit log
     |                       |
     |                       |      Worker
     |                       |      automations, alerts, sending, clean-up
     v                       v        |
 App database           Agent database (knowledge search and job queues too)
```

1. **One module per tab**, with the same name in each program.
2. **Each server owns its data.** The app never reads the agent server's database.
3. **Every action goes through one gate** in the agent server, which checks limits, waits for approval and records it. New connections use it too.
4. **Any AI model can be swapped in**, cloud or local. No model name is written into the code outside settings.
5. **When in doubt, stop.** If a check cannot run, the action does not happen.

### Repository

```
northcx-ai/
  apps/
    web/                 the app people open (moved from src/ in phase 7)
      src/northcx/
        inbox/ conversations/ customers/ agents/ knowledge/ simulations/
        automations/ quality/ analytics/ costs/ people/ connections/ audit-log/
        shared/          the only door to the rest of the app
    server/              the app's server
      src/northcx/       the same folder names
    agent-server/        customer agents, in Python
      northcx/           new features get their own folder
      widget/            website chat
    share/               pages opened from a share link
    workbench/           stays only if something still uses it after phase 6
  packages/              code that two programs share
  docs/                  guides and this plan
  scripts/  docker-compose/
```

What does not move, and why: the agent server's existing files stay where they are, because regrouping them would change about 2,400 import lines and give people nothing. `apps/server`, `scripts` and `docker-compose` keep their names for the same reason.

## Every step is done when

- the type check, the NorthCX tests, the app tests for the parts it touched, the agent server tests and the build pass;
- the real app starts, and every tab opens at desktop and phone width;
- the affected guides and [CHANGELOG.md](../CHANGELOG.md) are up to date.

The branch `before-cleanup` holds the code from before phase 1. To bring something back, run `git checkout origin/before-cleanup -- <path>`.

## Phase 1. Cleanup

**1.1 Code-style experiments (done).** Remove `packages/alint`, `packages/style-equivalence`, the rules beside other packages, and the one-off migration tools in `scripts/stylexMigration`. Keep the small rule there that stops new code from using the old styling method: every lint run uses it.

**1.2 The API for other programs (done).** Remove `packages/openapi`, `packages/sdk`, the `/api/v1` route, and the settings and screens that only served it. These stop working:

- programs that call the app's assistants with an API key;
- assistants hosted elsewhere that read their inbox from this app;
- coding tools that use this app's AI models through `/api/v1`.

The agent server has its own API and is not affected. The NorthCX tabs, the website chat and the customer channels do not use `/api/v1`. The database tables stay.

**1.3 Languages (done).** Remove the 17 translations of the screens, the second copy of the English texts, and the screen language picker. People who had chosen another language see English.

The same list of languages also feeds two things that stay: the language an assistant replies in, and translating a message. They get a list of their own first. Replies to customers are not affected: the agent server decides their language. Done when an assistant can still be set to reply in French.

**1.4 Menus (done).** Picture, video and music making, Environments, Devices, Subscription accounts and Labs are gone from the menus, quick search and settings search, for new and existing accounts. Their pages still open by address until phase 6 removes them. Skills, Memory, Files, Tasks and Assistants stay.

The vault, a page for the passwords and keys assistants use, stored them in an outside marketplace NorthCX was never connected to, so nothing could be saved there. It was taken off the menu in this step and removed in 6.7.

**1.5 The second sign-in app (done).** `apps/auth` is a separate copy of the sign-in pages for another way of hosting. The build and the app server do not use it: the pages people see come from the main app. Remove it after checking that sign-in, sign-up and password reset work without it.

## Phase 2. Structure

**2.1 Web app (done).** The 50 screen files that sat side by side are in `src/northcx/<tab>/`, each tab with its own calls, helpers and tests. What two tabs need is in `src/northcx/shared/`.

**2.2 App server (done).** One service file (856 lines) and one route file (703 lines) became `apps/server/src/northcx/<tab>/`. The names of the routes did not change.

**2.3 The rules, checked by the linter (done).** A tab does not import from another tab. NorthCX code uses the rest of the app only through `shared`. Done when a planted import between two tabs fails the check.

Nothing people see changes in this phase, and no NorthCX test is removed or weakened.

## Phase 3. Safe base

**3.1 Approved actions cut off by a crash (done).** An approved action is marked `executing` while it runs. If the agent server stops at that moment, it stays that way and nobody is told. The same can happen just before it starts, while it is marked `approved`.

- The agent server finds actions stuck in either state for longer than any action may take.
- They return to the Inbox as "Needs checking", because the action may or may not have happened.
- A person looks in the other system and records whether it happened. The audit log keeps their name, and the customer is told.
- The action is never run again by itself.

Done when a test stops the server during a refund, starts it again, and finds one item to check, one refund at most and an audit entry.

**3.2 Generated types (done).** The app's types for every tab come from the agent server's own description of its answers, in `packages/types/src/agentServer.ts`. `pnpm agents:types` writes that file, and the agent server's tests fail when it is out of date. The same tests call the routes and compare the real answers with the description. An agent's settings, a test and an automation keep types written by hand, because people write those files themselves and the server checks them when they are saved.

Tried: with one field per tab renamed on the server, the type check failed in the screens that use it.

**3.3 Backups (done).** The [setup guide](./setup.md) describes one backup for both databases, the uploaded files and the secrets that unlock saved keys, with and without Docker. Tried: backups restored into empty databases and an empty file store opened with the same conversations, audit log, sign-ins and files.

## Phase 4. A real AI model, then the missing features

**4.1 Test with a real model (done).** The example agent's test conversations ran on Google's Gemini. No action ran without the approval it needed. The results, the faults found and what is still open are in [Tried with real models](../apps/agent-server/docs/model-providers.md#tried-with-real-models). Still to do once there is a paid Google project: a complete run on a Gemini 4 model, because the free plan allows 20 requests a day.

Each feature below gets a short plan of its own first: who it is for, what each screen does, and what cannot be tested without a real account.

**4.2 Connections and channels.** Shop systems, email, WhatsApp and SMS, set up in the app and not in a settings file. Its six steps are in [their own plan](./plan-connections.md). Steps 1 to 5 are done: the **Connections** page with encrypted passwords, email, a WooCommerce shop, other systems that have an MCP address, and SMS and WhatsApp. The last two have been tested only with stand-ins.

**4.3 Alerts, AI costs and spending limits.** Two parts, each merged on its own.

_Part 1, AI costs and limits (done)._ For whoever pays the AI provider. **AI costs** shows what was spent today and in a period, by day, agent, model and other use. An admin enters what each model costs and sets a daily limit in money or tokens. When a limit is reached, new messages go to a person. Four faults were in the way:

- Only the agents' own answers were counted, not safety checks, summaries, suggested replies, drafting or simulations.
- The day's count was kept in memory, so a restart gave the whole limit back.
- Prices could only be written in a settings file.
- With a master key set, which **Connections** needs, the server believed it had no AI provider and refused every spending limit.

Not tried: a day's cost next to a real provider's bill.

_Part 2, alerts (done)._ For whoever looks after the agents. **Alerts** shows what needs attention now and what did lately, such as many failed answers or a daily AI limit that is nearly used. An admin changes when each alert is raised and who gets an email. Before, alerts could only be read through the API or sent to a webhook, and rules needed a file. As they come, most need 20 answers within 15 minutes, which a small shop may never have, so the page lets an admin choose the last 24 hours and a lower number.

Tested in a test copy: figures from failed conversations raised an alert, one email arrived in a mailbox on the test machine, and another said it was over. Not tried: a mailbox at a real provider.

**4.4 Automations started by another system (done).** For an admin whose shop, form or help desk should start an automation. The editor offers **When another system calls it**, with a condition if you like. The automation's page shows the address, makes the signing secret and gives a command to try. A key with the role "Another system" can start automations and nothing else. Before, this was possible only through the API.

What another system sent used to be stored with every run and was never deleted. It is now kept only while the run goes on or waits for a person, an upgrade clears the old ones, and runs are deleted together with old conversations.

An assistant that reads what was sent sees no email addresses, phone numbers or card numbers.

Tested in a test copy with signed calls from the command line. Not tried: a real shop or form as the caller. A step that reads what was sent needs an assistant for the team, which **New agent** under **Agents** makes. Without one, such an automation can still label a conversation, raise an alert, run tests or make a report.

**4.5 Agent templates, company policies and reviewing draft replies.** The agent server can do all three, but the app does not show them. Three parts, one pull request each.

1. **Agent templates (done).** For someone who may change agents and wants a new one without writing it from nothing. **New agent** lists 15 ready-made agents: 11 for customers and 4 for the team. They fill in a few words and choose the actions it works with. The app saves a first version, runs the tests that come with it and opens the agent. Nobody can use it until it is made live.
   - A template whose action the server does not have says so, and cannot be started.
   - An action that would change something without a person is not offered.
   - A name that is taken is refused. No version is added to the agent that has it.
   - Agents that are not live, and assistants for the team, have their own places in the list. An assistant for the team is not offered where customers are answered.
   - An agent whose first version went live can be taken offline again.
2. **Company policies (done).** For an admin who wants one rule to hold for every customer agent, whatever its own setup says. **Policies** has five kinds of rule: a limit on an action, words an agent may not use, words it must add, no personal details, and a longest reply.
   - A policy comes with examples of what it must allow and stop, and is sent for approval only when all of them come out right. A second person approves it.
   - A customer agent that breaks it is stopped: the action is not done, or the reply is written again and in the end a person takes over.
   - While a change waits, the version in force stays in force. A policy can be taken out of force.
   - Trying an agent in the app follows the policies. Tests under Simulations do not yet.
3. **Reviewing draft replies (done).** For a team that wants an agent to write but a person to send. A version can be set to **A person sends every reply**. Each reply then waits in the Inbox next to its conversation, and nothing reaches the customer before a person sends it.
   - The person sends it as it is, changes it, or sends nothing. Changed words go through the agent's own checks first.
   - The conversation shows a waiting reply as a draft, and says when none was sent.
   - Nobody decides in time: a person is asked to take over and the customer is told once. If a person has the conversation already, no second one is asked.
   - The agent's page shows how many replies were sent unchanged in the last 30 days.

## Phase 5. Architecture

**5.1 Live updates. Done.** The database announces each saved change of an approval, a hand-off or a draft reply. Every copy of the agent server listens on one connection, and the app passes the news on to each open window. The announcement only names the list, and the window then asks for it with that person's own key. The screens still ask every 5 seconds as well, so nothing is missed when the live connection is blocked. Reading a conversation while the agent is still writing in it stays on those 5 seconds.

**5.2 One sign-in (done).** People signed in to the app, then pasted an access key. Now the app server vouches for the signed-in person, and an admin gives that person a role under People. Keys stay for programs. Done when the audit log names the person without a key having been pasted, and removing someone stops their access at once.

**5.3 Separate worker (done).** Automations, alerts, reading email, sending again and clean-up run in their own program in the Docker setup, so a heavy job cannot slow a conversation.

**5.4 One reference number (done)** follows a request through both servers into their logs. A fault shows it on the screen; an error people can put right themselves does not.

**5.5 Measure before scaling (done).** The load tool ran against the Docker setup. [The results and the target](../apps/agent-server/docs/deployment-guide.md#how-much-one-agent-server-handles): one agent server answers about 25 messages a second, and up to 20 a second it adds less than 0.2 seconds to 95 of 100 answers.

How it grows, in the order to use it, each only when a measurement shows the need:

| When                                       | Do                                                                          |
| ------------------------------------------ | --------------------------------------------------------------------------- |
| Replies slow down because a server is busy | Run more copies of the agent server behind a proxy. Its guide has the setup |
| Jobs queue up                              | Run up to 3 workers. They already share work without repeating it           |
| The database runs out of connections       | Put a connection pooler in front of it                                      |
| Knowledge search is slow                   | Tune the index first, then give knowledge its own database                  |

Left out on purpose: small services, Kubernetes, a separate message system and a separate search database for customer knowledge. PostgreSQL already does the last two jobs.

## Ready for real customers

This can come any time after phase 5; phases 6 and 7 are not needed for it. All of it has to be true:

- 4.1 passed with the model that will be used.
- The Docker setup was installed from the guide on an empty machine, and a refund approval worked there.
- A backup was restored (3.3).
- 5.5 measured more simultaneous conversations than the first customer is expected to have.
- Someone outside the project tested its security.
- GitHub's checks pass on `main`.
- The licence allows the planned use. A business use needs checking first: LobeHub's licence limits it.

## Phase 6. Deep cleanup

One area at a time, easiest first. "Errors" is how many broken links the type check found in a trial removal: a measure of how tangled the area is.

| Step | Area                                                 | Errors | Status              |
| ---- | ---------------------------------------------------- | ------ | ------------------- |
| 6.1  | Test benches for assistants                          | 160    | Done                |
| 6.2  | Artboards and dashboards                             | 239    | Done                |
| 6.3  | Picture, video and music making                      | 401    | Done                |
| 6.4  | Chat-app bots for assistants                         | 461    | Done                |
| 6.5  | Goals and deliveries inside Tasks. Simple tasks stay | 609    | Done                |
| 6.6  | Code projects, GitHub and Linear                     | 614    | Done                |
| 6.7  | Marketplace, after separating it from Skills         | 644    | Done                |
| 6.8  | Coding agents and devices                            | 2,125  | Hidden, not removed |
| 6.9  | Unused packages and database tables                  | -      | Done |

- **What 6.1 left on purpose:** the scoring that Tasks use to check a result, the stored rows until 6.9, and the filters that keep those rows out of history, search, memory and tool lists.
- **What 6.2 left on purpose:** canvases, which are a separate tool, the stored rows until 6.9, and the code that ends a goal's old widget subscriptions, which goes with goals in 6.5.
- **What 6.3 left on purpose:** reading pictures and videos people attach, pictures a chat model puts in its answer, and the stored rows until 6.9. Links to a shared file keep opening until the file is deleted, but no new ones can be made. Settings saved for the four removed providers stay stored and are not listed.
- **What 6.4 left on purpose:** the filters and labels that show old bot conversations as what they are, the checks that do not trust them, and the stored rows until 6.9.
- **What 6.5 left on purpose:** the delivery of assistants' answers to channels, web addresses and parent tasks, which only shares the word. The labels that show old goal runs and goal costs as what they are, the file filter for old delivery evidence, the refusal of sign-in tokens the review tools were given, and the links between pull requests and old deliveries, which go in 6.6. Deleting a person or a task still deletes the goals and deliveries stored with it. The stored rows stay until 6.9.
- **What 6.6 left on purpose:** GitHub and Linear as connected apps an assistant can use, GitHub sign-in, skills imported from GitHub, and the changes and pull requests of a folder on a connected device, which belong to 6.8. The checks that keep a private project's old items private, and the stored rows until 6.9.
- **What 6.7 left on purpose:** the marks that say where a stored skill or connector came from, the redirects from old marketplace links, the repositories stored with old conversations and tasks, and the stored rows until 6.9. Connecting apps through Composio and running code in an Onlyboxes sandbox you host are separate and stay.
- Files are chosen by following the links between them, not by name. Names alone would have deleted skills that stay.
- **6.8: the owner decided to leave it hidden.** This area reaches into the assistants' chat, so removing it risks breaking what people use, and nobody meets it in the menus. Its tables stay too.
- **6.9, tables: 100 of 267 are gone**, with the owner's yes. An upgrade deletes their rows, so the setup guide says to back up first. Tried on copies of three databases and on a new one: all end with the same 167 tables.
- **6.9, packages:** each of the packages left is used by the app, so none was deleted. 61 library entries that no code used are gone from their lists.
- **What 6.9 left on purpose:** `projects`, because a private project still keeps its old conversations, tasks and memories private. The generated-picture tables, because deleting an old picture also deletes its small preview. Everything for sign-in, Memory, coding agents and devices. Unused columns in tables that stay.
- About 37 of the 118 packages belong mostly to phases 1 and 6.

## Phase 7. Final layout

**7.1** Move the web app from `src/` to `apps/web/` in one change that does nothing else. About 1,000 lines of settings and scripts name the old folder. Doing it last means fewer files to move.

**7.2** Update every guide to the final layout and delete this plan.

## Needed from the owner

| What                                              | Needed for                                                |
| ------------------------------------------------- | --------------------------------------------------------- |
| A paid Google project for the Gemini key          | A complete run on a Gemini 4 model, and any real customer |
| Test accounts for a shop, email, WhatsApp and SMS | Proving 4.2 works outside a test                          |
| A yes to deleting tables, and a decision on 6.8   | Finishing phase 6                                         |

## Risks

- **LobeHub's fixes.** The more is removed, the more of their later fixes, including security fixes, have to be copied by hand.
- **The licence does not change.** The app is still built on LobeHub's code, so their copyright notices stay. The repository is public, and the owner is handling the licence.
- **Not tested yet:** a real AI model under load or on a paid plan, real shop and messaging accounts, and the Docker setup on another computer.
