<p align="center"><img src="docs/assets/banner.svg" alt="NorthCX-AI: AI does the work, you make the call. A customer asks for a refund of 240. The limit is 100, so the agent asks your team. A person approves it and the customer hears back." width="100%"></p>

<p align="center"><b><a href="#see-it-work">See it work</a></b> · <b><a href="#what-you-do-where">What you do where</a></b> · <b><a href="#who-stays-in-control">Control</a></b> · <b><a href="#run-it">Run it</a></b> · <b><a href="#where-it-stands">Status</a></b></p>

NorthCX-AI is the app where your team works alongside customer-service agents. The agents answer customers, look up orders and send refunds. When something is risky, they stop, and it waits here for a person.

## See it work

**A refund over the limit waits for a person.** The agent checks the order, sees that 240 is over the limit of 100, and asks. One click later the customer has an answer in the same chat.

<p align="center"><img src="docs/assets/refund.gif" alt="A customer asks for a refund of 240. It appears in the Inbox with the order, the amount and the reason it waits. A person adds a note and approves it, and the customer is told in the chat." width="100%"></p>

**A person can take over.** Your teammate sees the whole conversation and replies in the same chat.

<p align="center"><img src="docs/assets/handoff.gif" alt="A customer asks for a person. A teammate opens the conversation in the Inbox and replies, and the reply appears in the customer's chat." width="100%"></p>

**A change goes live only after its tests pass.** Edit the agent in plain words, see what changes for customers, run the tests, then make it live. You can go back in one step.

<p align="center"><img src="docs/assets/release.gif" alt="Someone changes an agent's instructions and saves a new version. The changed words are marked, the required tests pass, and the version is made live." width="100%"></p>

**The figures explain themselves.** Every rate shows what it is a share of, and you can see what agents could not answer.

<p align="center"><img src="docs/assets/analytics.gif" alt="The Analytics page: conversations, share solved and customer rating compared with the 30 days before, a chart of each day, and the reasons conversations went to a person." width="100%"></p>

<p align="center"><b><a href="docs/assets/northcx-ai-demo.mp4">Watch it all in one video (78 seconds)</a></b><br><sub>Recorded in the real app with invented customers, orders and figures. The agent's replies come from keyword rules, not an AI model.</sub></p>

## What you do where

**Work**

- **Inbox:** approve or reject what agents want to do, answer customers who ask for a person, and check an agent's replies before they are sent, if you choose that for an agent.
- **Conversations:** search what was said and see how each conversation ended.
- **Customers:** open one customer's record by their reference or an order number. An admin can download a copy of their data or delete it.

**Build**

- **Agents:** start from one of 15 ready-made agents, change an agent's instructions and actions, try it, and make a version live.
- **Knowledge:** keep the documents agents answer from, and see which are out of date.
- **Simulations:** test an agent on sample conversations, including attacks.
- **Policies:** write one rule for every customer agent, such as no refund above 500. A second person approves it, and no agent can leave it out.
- **Automations:** set up jobs that run on a schedule, when something happens, when another system calls or when someone starts them.

**Improve**

- **Quality:** review conversations, keep a scorecard and write coaching notes.
- **Analytics:** compare figures with the period before.
- **Alerts:** get an email when answers fail, actions fail or the daily AI limit is nearly used, and choose when.
- **People and keys:** people sign in, and an admin gives each one a role. Remove somebody and their access ends at once. Programs use access keys.
- **Connections:** connect the mailbox customers write to, a phone number for texts or WhatsApp, a WooCommerce shop and other systems that have an MCP address, choose the agent that answers, and switch each of them off. SMS and WhatsApp have not been tried with a real account.
- **AI costs:** see what the AI models used and cost, enter their prices, and set a daily limit. When it is reached, new messages go to a person.
- **Audit log:** see who did what, and check that nobody has changed the log.

Your team also gets its own AI assistants, tasks and files.

<p align="center"><img src="docs/assets/screens.webp" alt="Four screens: Analytics, a new agent version with its changes marked, the Inbox in dark mode, and the Inbox on a phone." width="100%"></p>

It works on a computer and a phone, in light and dark. Colour shows who is acting: **teal is an AI agent, amber is a person** or something waiting for one.

## Who stays in control

- **Risky actions wait.** Nothing happens until a person decides, and an approved action runs once.
- **Automations need a second person.** Whoever writes one cannot approve it, and an automation never writes to a customer.
- **A release can need a second person.** Turn this on, and whoever asks to make an agent version live cannot approve it: see [the setup guide](./docs/setup.md#ask-a-second-person-before-a-release).
- **Customer details stay hidden.** Showing a customer's reference needs a written reason.
- **Everyone uses their own key.** The key's role decides what they can do, and decisions are recorded under their name. The key is stored encrypted and never sent back to the browser.

```mermaid
flowchart LR
  C([Customer]) <--> N[Agent server<br/>agents, rules, audit log]
  N -- risky action or<br/>asks for a person --> A[App<br/>where your team works]
  A -- decision or reply --> N
  T([Your team]) <--> A
  classDef ai fill:#0f766e,stroke:#0f766e,color:#fff
  classDef app fill:#112e30,stroke:#112e30,color:#fff
  classDef person fill:#ffb321,stroke:#ffb321,color:#241900
  class N ai
  class A app
  class C,T person
```

Both are in this repository and start together. The [agent server](./apps/agent-server/README.md) runs the customer agents and makes the final check on who may do what.

## Run it

You need Node.js 22, pnpm, Bun, Python 3.12 or newer, PostgreSQL with `vector`, and Redis.

```bash
cp .env.example .env   # then fill in the settings listed in the guide
pnpm install
pnpm agents:install
pnpm db:migrate
pnpm dev
```

The [setup guide](./docs/setup.md) explains each setting, making yourself the admin and choosing an AI model.

## Where it stands

Version 0.1.0, not released yet. The [changelog](./CHANGELOG.md) lists what is in it, and [what is left](./docs/next-steps.md) says what has to happen before a real customer uses it.

| Checked in the finished app                                                              | Not tried yet                                                              |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Every page opens, and the nine tabs above were clicked through                           | An assistant chat with a real AI model, and customer agents on a paid plan |
| The main pages in dark mode and at phone size                                            | A real phone                                                               |
| The refund, hand-off and release shown in the demos, and a refund on a real Gemini model | File uploads to real storage                                               |
| Moving saved test data to the new names                                                  | Daily use by a real service team, or a security test by an outside firm    |

## Change it

```bash
pnpm run type-check
bunx vitest run --silent=passed-only apps/web/src/northcx apps/server/src/northcx
pnpm exec oxlint apps/web/src/northcx apps/server/src/northcx
pnpm agents:test
```

GitHub runs all four, and the chat widget's tests, on every pull request and on `main`. Every program is under `apps/`: [how it is built](./docs/architecture.md) shows how they fit together. Each NorthCX tab has a folder of the same name in `apps/web/src/northcx` (its screens) and in `apps/server/src/northcx` (its routes and calls to the agent server). The colours are in `apps/web/src/styles/northcx.css`, and the font is Hanken Grotesk (SIL Open Font License, `apps/web/src/styles/fonts/hanken-grotesk/OFL.txt`).

## Licence

This is a private, personal product. It is built on other people's code and stays under the terms in [LICENSE](./LICENSE). The agent server has [its own](./apps/agent-server/LICENSE), Apache-2.0. Read them before you share this code, publish it or use it commercially.
