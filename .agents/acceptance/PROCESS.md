# PROCESS.md — how a verification run works

> **NorthCX rules, which win over everything below and over the `acceptance` skill:**
>
> - **Never send evidence to LobeHub.** Do not run a publishing `lh` command, and do not upload to `app.lobehub.com`. Reports and screenshots can show customers' details. Put the evidence in the pull request, or in the reply when there is none.
> - **Verify on the web app.** `apps/desktop` and `apps/cli` are removed, so every step that uses Electron or `$CLI` no longer applies. The desktop scripts, such as `electron-dev.sh`, are gone too; old recipes and field notes still name them.
> - These files came from LobeHub. The field notes and recipes keep its names and its `canary` branch; read `main` for `canary`.

The `acceptance` skill owns the **contract**: what a check is, what counts as
evidence, what a report and an immutable round look like. This file owns the
**process**: how a run is planned, approved, executed, published, and torn down
in this repository. [`PROJECT.md`](./PROJECT.md) owns the **commands**: ports,
services, auth, surfaces, probes.

Read all three. Where this file and the skill disagree about _how to run_, this
file wins; about what may be published, the NorthCX rules above win.

```text
PLAN (0–2)  →  EXECUTE (3–5)  →  FINISH (6)
```

Do not enter Execute until Plan has confirmed both the environment state and the
plan. Loading skills and reading logs is silent preparation — never narrate it.
The first user-visible message of a session is about the user's test, not setup.

## Phase 1 — Plan

### Step 0 — Ground the target, then read the living logs

**A test target must exist before anything else happens.** With no target in the
invocation:

1. Take it from the user's words in this conversation when they exist — the task
   lives in their words, not in git.
2. Otherwise infer the likeliest candidate from the branch, recent commits, and
   working-tree changes, and confirm it with one structured question, the guess
   labeled as a guess. Never execute against an unconfirmed guess.
3. Only when nothing is inferable, ask one direct open question.

**Once the target is known**, load both layers of both living logs — silently,
each by its own retrieval shape (the shape is defined in the generic file's
"How this file is injected"):

- **`common-mistakes.md` — the Checklist in full**, both layers: generic
  `.agents/skills/acceptance/references/common-mistakes.md` (read-only here) and
  project [`common-mistakes.md`](./common-mistakes.md). Re-read both checklists
  before marking any case `pass`; pull an entry by id only when its line applies.
- **`probe-mock-patterns.md` — index first, entries on demand**, both layers:
  generic `.agents/skills/acceptance/references/probe-mock-patterns.md` and
  project [`probe-mock-patterns.md`](./probe-mock-patterns.md). The headings are
  the index; a round needs a handful of the \~100 recipes, not all of them.

```bash
P=.agents/acceptance/probe-mock-patterns.md
rg -n '^#{2,4} ' "$P"           # the index, with line numbers
sed -n '<start>,<next-1>p' "$P" # one entry, in full — bounds from the index
```

Pick from the index by meaning, not by keyword — `rg` over the body is a
fallback for when no heading obviously matches. Reading an entry you turned out
not to need is cheap; skipping one because you searched for `dropdown` and the
heading says `slash menu` is not.

Two that keep biting: never declare a case `passed` from grep or skeleton counts
— open the screenshot with Read and confirm it rendered; and when the goal is an
error state, do not settle for happy-path because injection was hard.

**The project layer is a curated log, not a transcript of review feedback.**
Every piece of negative feedback triggers this admission check, and a candidate
passing all five is recorded automatically — no separate user request needed:

1. **Durable** — would it recur in a different feature or a later round?
2. **Project-specific** — does it depend on this product's semantics, environment,
   or infrastructure? If not, genericize it and PR it to the skill source instead.
3. **Invariant-level** — does it state the behavior or evidence contract rather
   than freezing one solution? Exact copy, pixel values, icon choices, and
   annotation coordinates belong in a spec, the component, or a regression test.
4. **Non-duplicative** — search both layers first; amend an existing case when the
   underlying failure is the same.
5. **Actionable** — can a future verifier choose a different action or reject
   invalid evidence with it? Product taste and incident narrative cannot.
6. **Mechanism-bound** — can you write its `holds-while:` line, naming the script
   default, validator gap, or platform behavior it depends on (`always` only for
   pure judgment)? An entry that cannot name its mechanism is a symptom, not a
   rule — it goes to the field notes as "cause not established".

Every admitted entry is one checklist line plus a Trap / Rule entry carrying
`since` and `holds-while`. **Exit rule:** the day a mechanism moves into a script
default or an ingest check, delete the entry in the same change — do not keep it
"for reference"; the field notes hold history. A rule an agent skips under
pressure (not a judgment call) goes into the table under Step 4, not the log.

A candidate that fails only for being too implementation-specific gets routed:
product behavior to the spec, UI values to the component, regressions to a test,
long incident context to `references/common-mistakes-field-notes.md` or
`references/probe-field-notes.md`. Do not skip the recording merely because it
requires abstracting the feedback first.

### Step 1 — Prepare the plan

Skip to Step 2 if this is a re-run after a fix, the plan is already agreed, or
the user gave exact commands. Skip straight to Step 5 when the delivery was
already verified on the real product earlier in this session: the run's own
observations, logs, command output, and captures are the evidence, and the
round is written from them and ingested without re-execution or a checker stage
(SKILL.md → Decide whether to execute).

Draft the surface, cases, expected evidence, assumptions, and deliverable — but
do not send it for review yet: Step 2 must establish real environment state
first, so the acceptance-checker reviews one complete, evidence-backed plan.

Every case must be a delivery outcome a person can judge. Never plan the repo's
own programmatic gates (tests, coverage, type-check, lint, build) — ingest drops
them and a gates-only round fails to publish.

### Step 2 — Environment and auth

Concrete commands come from [`PROJECT.md`](./PROJECT.md); the rules below hold
regardless.

1. **Resolve the environment first** (§2). Read ports and base URLs from the
   project's own env resolver — never a hard-coded port table. If the resolved
   values do not match a running dev server, fix the env before continuing.
2. **Dependencies** (§2, §6). Run `pnpm install` at the repo root; it covers every app
   that is left.
3. **Run long-lived scripts from the repo root.** Background commands inherit the
   cwd, and every path here is repo-root-relative.
4. **Start the environment** (§2), including every service the feature depends on
   — a queue, cache, or object store the code path dispatches to is a hard
   prerequisite, not a nicety. Prefer the user's already-running config; never
   clobber it.
5. **Auth, scoped to the selected surface** (§3). Inject login state directly
   (seeded session, cookie/state restore, CLI-minted token). **Never drive an
   interactive login/OAuth flow** — it hijacks the user's browser session. With no
   injectable state, report ❌ Blocked and name the exact blocking step.
6. **Screen-recording preflight, only for OS-capture surfaces.** macOS
   `screencapture`/osascript returns a fully black frame when Screen Recording
   permission is missing _or_ the display is asleep. Gate on
   `bash .agents/skills/acceptance/scripts/check-screen-recording.sh`
   (only exit 0 confirms permission and a measured non-black frame), and keep
   the display awake for the session with `caffeinate -dimsu &`. CDP capture
   (`agent-browser screenshot`, `cdp-screenshot.sh`, `record-app-screen.sh`) is
   unaffected.

### The plan gate

At the end of Step 2, for the **first round of every Acceptance** — including a
standalone authored round whose Acceptance only comes into being at ingest — write
the plan feedback (format and status markers:
[`references/plan-feedback.md`](./references/plan-feedback.md)) into the round's
review notes and hand it to the **acceptance-checker** for plan review, per the skill's
`references/acceptance-checker.md`. The acceptance-checker's "ready" decision — or its material
findings resolved — is the gate; execution starts without asking the user. Do
not present the plan to the user for confirmation.

The user is asked only for a **user-owned prerequisite** (a secret, a device/2FA
approval, a permission only they can grant, a destructive action) or a product
decision that materially changes the plan: a new surface, external system, or
account; a materially changed business goal; or an environment change that
invalidates the evidence strategy. Ask with one structured question and stop.

On follow-up feedback: read the Acceptance, silently re-check environment and
auth, repair, re-run the affected checks, and publish a new round. The acceptance-checker is
not involved in follow-up rounds — it reviews the plan and the first round's
evidence only; afterwards the primary inspects its own evidence. Code
revisions, restarts, recaptures, retries, and new rounds never involve the
user.

## Phase 2 — Execute

### Step 3 — Pick the surface

| Change scope                                   | Surface      | Why                                             |
| ---------------------------------------------- | ------------ | ----------------------------------------------- |
| Backend (router / service / model / migration) | **Endpoint** | Call the API directly: fast and text-assertable |
| Pure frontend (components, store, styles, UX)  | **Web**      | The only product shape here                     |
| Full-stack (new API + the UI consuming it)     | **Web**      | Network and UI observable together              |

Launch commands per surface are in `PROJECT.md` §4; the operating manual for each
is in the skill's `surfaces/`. Escalate, don't duplicate: verify a backend change
at the endpoint first, and add a UI pass only when the change reaches the UI.

Every check runs in an environment that runs the delivered branch. A
production-hosted surface (e.g. the `_dangerous_local_dev_proxy`) serves local
frontend code over someone else's backend and data — it is a development
convenience, not a surface, and never replaces the local full-stack server.

**Separate the driver from the evidence surface.** Producing the state under test
and capturing the evidence are independent choices. Drive with the cheapest
deterministic path the repo offers (a CLI command, an endpoint call, a seed
script — `PROJECT.md` §4/§5); use the evidence surface only for what it alone can
prove. Typing a long prompt through browser automation when a CLI driver exists is
slower, flakier, and no more authentic — the server-side state is identical. The
converse also holds: a CLI-driven state still needs UI evidence when the claim is
about rendering.

**Prove which runtime actually ran.** Several features have two execution paths and
the UI picks one silently (client runtime vs server/queue runtime). A test that
exercises the wrong path passes green without touching the code under test. Confirm
with a server-side operation row, a queue step, or a server-only log line; if the UI
will not take the intended path, call the server endpoint directly.

### Step 4 — Run

Project scripts live in `.agents/acceptance/scripts/` and are described in
`PROJECT.md` §5:

| Script                  | Use                                                                    |
| ----------------------- | ---------------------------------------------------------------------- |
| `acceptance-guard.sh`   | Bound the run's memory: tier the host, stop this run's heavy processes |
| `report-init.sh`        | Scaffold a report directory grouped by acceptance subject              |
| `fixture.mjs`           | Per-check fixtures: `init-check`, `list`, `compose`                    |
| `record-gif.sh`         | Frame sequence → GIF for time-based behavior                           |
| `capture-app-window.sh` | Screenshot one app window (macOS OS capture)                           |
| `record-app-screen.sh`  | Record an app screen (CDP frames → video + gallery)                    |
| `agent-browser-klm.mjs` | Wrap an `agent-browser` action and append its interaction-cost atom    |

**Bound the run's memory before the first heavy command.** A browser, a dev server
and type-check workers grow while the round runs. Unbounded they swap the host out
and freeze the client driving the run — measured here at 30.9 GB / 31.7 GB of swap
with 867 MB free, while the round was still mid-capture. Start the project guard
with the run's own tag, and hand it every long-lived process the run starts:

```bash
GUARD=.agents/acceptance/scripts/acceptance-guard.sh
export ACCEPTANCE_RUN_TAG="acceptance-<subject>-$(date +%Y%m%d-%H%M%S)-$$"

bash "$GUARD" start                                    # before the first heavy command

SESSION="app-$ACCEPTANCE_RUN_TAG"
agent-browser --session "$SESSION" open "http://localhost:3000/"
bash "$GUARD" claim-browser "$SESSION"                 # the browser this run opened

bun run dev >"$DIR/devserver.log" 2>&1 &
bash "$GUARD" claim "$!"                               # the dev server this run started
```

`stop-owned` stops only what this run tagged or claimed, so a sibling run's browser
and a dev server the user started are never in its kill set. `bash "$GUARD" check --json` gives one verdict on the same thresholds the watcher uses (0 green, 10
yellow, 20 red, 2 unknown/error). On macOS the watcher requires three consecutive
red samples before stopping processes; inspect `events.jsonl` to distinguish
pending confirmation from actual stops. An unknown pressure reading is not healthy
and must be resolved, but never triggers termination. Platform policy and groups
are in `PROJECT.md` §5.

Generic capture helpers come from the installed skill, not the project layer:

```bash
bash .agents/skills/acceptance/scripts/check-screen-recording.sh --json
bash .agents/skills/acceptance/scripts/cdp-screenshot.sh --port 9222 --out "$DIR/assets/window.png"
```

Follow [`screenshot-helpers.md`](../skills/acceptance/references/screenshot-helpers.md)
for prerequisites and exit codes. A missing tool or an undetermined check is not
a pass.

macOS automation patterns: [`references/osascript.md`](./references/osascript.md).
Screen recording: [`references/record-app-screen.md`](./references/record-app-screen.md).

**Interaction cost (optional, UI runs).** Drive cost-bearing actions through the
KLM wrapper so each one also records a user-equivalent atom:

```bash
TRACE="$DIR/interaction-trace.jsonl"

.agents/acceptance/scripts/agent-browser-klm.mjs \
  --klm-trace "$TRACE" --klm-phase login --klm-check case-1 \
  --session "$SESSION" click @e3

.agents/acceptance/scripts/agent-browser-klm.mjs mental \
  --klm-trace "$TRACE" --klm-phase first-view --m 2 --score 3 \
  --confidence 0.75 --reason "First view requires reading state and choosing the next action"
```

Leave the trace in the report directory — `acceptance run ingest` prices it with
the platform's timing model. There is no analyze step, and no cost is published
when no trace exists. Contract:
`.agents/skills/acceptance/references/interaction-cost.md`.

**Rules that hold under pressure.** Not judgment calls — each excuse below was
made in a real LobeHub round. The generic set is in the skill's SKILL.md.

| Excuse                                                                    | Reality                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| "The agent operation finished, I'll stop the dev server"                  | Verification and repair can start minutes later and still own pending operations. Keep every dependency alive until the bound Task reaches a stable terminal state or non-progress is proven. (was L-S4)                                                                                                                       |
| "No popup in the DOM 500ms after the click — the trigger is broken"       | A Chrome MCP tab is hidden: `visibilityState === 'hidden'`, rAF delivers 0 frames. Assert on state (`data-open`, the store), confirm the tab's health first, and get timing-dependent behavior confirmed in a foreground tab. A negative from a hidden tab is not evidence. (was L-S10)                                        |
| "My change has no effect — must be the Vite cache" / "the app won't open" | Another session may have stashed the whole tree (`pre-rebase2-<pr>-<sha>`) or left conflict markers. Confirm your file is in `git status` with a unique marker before and after capture; recover only your file with `git checkout stash@{n} -- <file>`; never pop or drop their stash or resolve their conflicts. (was L-S13) |
| "The fix is in and the tests are green"                                   | Reproduce the failure's precondition first (here: the empty→non-empty task-list transition swaps the composer instance). A run that cannot fail proves nothing; when the mocked seam is the suspect, drop the mock and drive the real kernel. (was L-S18)                                                                      |

### Step 5 — Report and publish

The report schema, the language rule, visual/dual-text/structured-visualization
evidence rules, and the immutable-round rules are the skill's
`references/report.md`. **Read it before writing the first line of
`result.json`** — a field in the wrong shape is dropped on ingest, so the round
publishes green with its evidence silently degraded.

What is specific to this repository:

- **Reports live outside the repo**, under
  `${TMPDIR:-/tmp}/lobe-acceptance/reports/<subject-key>/<timestamp>-<slug>/`
  (override with `ACCEPTANCE_REPORT_ROOT`), grouped by acceptance subject; the
  subject directory holds an `acceptance.json` marker and one subdirectory per
  immutable round. Scaffold with
  `report-init.sh --subject topic:tpc_xxx <slug> "<title>"`, which also pre-fills
  `result.json.subject`. Reports are per-run scratch, so they never touch the working tree.

- **Reusable per-check inputs** live in `.records/fixtures/<subject-key>/<check-id>/`
  (`check.json` + `seed/`). Execution outputs stay in the round's `assets/` and are
  never copied back into a fixture.

- **Name the environment that ran the delivery** in the report: the local
  full-stack server, and whether it talked to a real NorthCX server or a stub.

- **Hand the evidence over in the pull request**: screenshots or recordings, and the
  steps used. Without a pull request, give it in the reply. Check every picture for
  customers' details first.

#### Publish auth preflight

There is nothing to publish to from this repository, so no credential is needed. Do
not define `publish_lh`, and skip any recipe that calls it.

## Phase 3 — Finish

### Step 6 — Teardown

Default: stop what you started. A dev server left listening or an injection left
in a source file corrupts the next run and the next agent's mental model.

- **Stop only what THIS run started**, using `PROJECT.md` §2 stop commands. Never a
  global process-name kill; never a listener you did not launch. A dev server the
  user started stays up.
- **Close every agent-browser session this run opened**:
  `agent-browser --session "$SESSION" close` per session. Each named session is a
  detached daemon plus a headless Chrome that never exits on its own, so
  run-specific session names (P05) leak one browser per run until someone closes
  them — dozens of stale sessions add up to tens of GB. Never `close --all`: it
  kills sibling runs' browsers. Export `AGENT_BROWSER_IDLE_TIMEOUT_MS=1800000`
  before the first `agent-browser` call so a run that dies before teardown
  still releases its browser.
- **Revert every code injection.** Restore the file and verify: `grep -rn AGENT-TEST`
  returns nothing. When you injected into a file that already had uncommitted
  changes, `git checkout --` is the WRONG revert — it wipes the branch's edits too;
  snapshot the file first and restore from the snapshot.
- **Keep the report and its evidence** until they are handed over. They live in
  the temp report root, never in the working tree.
- **Stop the resource guard last**, after the browsers and dev servers above:
  `bash .agents/acceptance/scripts/acceptance-guard.sh stop`. Read its verdict with
  `... status --json` and put the peak tier in the round report. A run that reached
  red says so and marks the checks it could not finish `blocked` — never `passed`.
  A guard left running keeps sampling a machine nobody is verifying any more.
- **Check `git status` before calling the tree clean.** Some dev servers write
  managed files on start.

Skip teardown only when the user explicitly wants the environment left running.
