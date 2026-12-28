# How NorthCX-AI is built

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

## Where things are

```
northcx-ai/
  apps/
    web/                 the app people open: its start pages and build settings
      src/northcx/       one folder per tab, and shared/, their only door to the rest of the app
    server/              the app's server
      src/northcx/       the same folder names
    agent-server/        customer agents, in Python
      northcx/           the server and its worker
      widget/            website chat
    share/               pages opened from a share link
    workbench/           an assistant's document, opened on a phone
    site/                the landing page
  packages/              code that two programs share
  config/                settings of the tools: lint, formatting, tests, type check, Vite, patches
  docker-compose/        the Docker setup and the app's Dockerfile
  docs/                  guides and the changelog
  public/                icons and pictures the app serves
  scripts/               commands for building, starting and looking after the app
  tests/                 what the tests share, and e2e/, the tests that click through the app
```

The top of the repository holds only files that something looks for there, such as pnpm, Git or GitHub. `package.json` there also lists the web app's packages, because the app server and the smaller apps are built with them.

The lint and test settings are in `config/`, so use the commands in `package.json`, such as `pnpm test-app` and `pnpm lint:northcx`. Oxlint or Vitest started without them would run with their own defaults.

A tab imports only its own folder and `shared`; the linter refuses the rest. [AGENTS.md](../AGENTS.md) says what each file in a tab's folder is for and how to add a tab.

The landing page is plain HTML, CSS and one script, with nothing to build: open `apps/site/index.html` to see it. When it changes on `main`, the workflow in `.github/workflows/site.yml` puts it on GitHub Pages. That needs **Settings → Pages → Source** on GitHub set to **GitHub Actions**. A test keeps its links and figures in step with the documents.

New features on the agent server get their own folder. Its older files stay side by side: regrouping them would change about 2,400 import lines and give people nothing.

## How it grows

One agent server answers about 25 messages a second. Up to 20 a second it adds less than 0.2 seconds to 95 of 100 answers: see [how that was measured](../apps/agent-server/docs/deployment-guide.md#how-much-one-agent-server-handles). Do these in order, each only when a measurement shows the need:

| When                                       | Do                                                                          |
| ------------------------------------------ | --------------------------------------------------------------------------- |
| Replies slow down because a server is busy | Run more copies of the agent server behind a proxy. Its guide has the setup |
| Jobs queue up                              | Run up to 3 workers. They already share work without repeating it           |
| The database runs out of connections       | Put a connection pooler in front of it                                      |
| Knowledge search is slow                   | Tune the index first, then give knowledge its own database                  |

Left out on purpose: small services, Kubernetes, a separate message system and a separate search database for customer knowledge. PostgreSQL already does the last two jobs.

## Kept on purpose

These look unused, and are not:

- **Coding agents and devices** are off the menus but still in the code, with their tables. They reach into the assistants' chat, so removing them risks breaking what people use.
- **The `projects` table** keeps the old conversations, tasks and memories of a private project private.
- **The generated-picture tables** let an old picture be deleted together with its small preview.
- **Filters and labels for removed features**, such as chat-app bots and goals, show old conversations and runs as what they are.

The branch `before-cleanup` holds the code from before the cleanup. To look something up in it, run `git show origin/before-cleanup:<path>`. The web app was in `src/` then.
