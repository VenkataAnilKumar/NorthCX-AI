# Worked Example

A real workflow in the codebase that follows this skill's pattern.

## Topic Auto Summary

**Use case:** Summarize idle conversation topics.

**Structure:**

- `dispatch` — combined Layer 1 + 2: validates the request, supports `dryRun`, paginates candidate topics with a cursor, and re-triggers itself for the next page
- `execute` — Layer 3: summarizes ONE topic

**Key features:**

- `dryRun` mode walks the same cursor loop without scheduling anything, returning a candidate count
- Cursor-based pagination (`DEFAULT_PAGE_SIZE = 100`) instead of a separate fan-out chunk step — each page is small enough to trigger directly with `Promise.all`
- `flowControl` keyed per user on the execute layer (`topic-auto-summary.execute.user.${userId}`) so one user's backlog can't starve others

**Dispatch shape** (`apps/server/src/router-hono/workflows/topic-auto-summary/dispatch.ts`):

```typescript
export const dispatchTopicAutoSummary = async (
  context: WorkflowContext<DispatchTopicAutoSummaryPayload>,
) => {
  const payload = context.requestPayload ?? {};
  // ...bounds-check idleMinutes/lookbackHours/maxTopics/pageSize, short-circuit on dryRun...

  const candidates = await listCandidates(payload.cursor, Math.min(pageSize, remaining));

  await Promise.all(
    candidates.map((candidate) =>
      runStep(context, `topic-auto-summary:schedule:${candidate.id}`, () =>
        TopicAutoSummaryWorkflow.triggerExecute({
          force: payload.force,
          topicId: candidate.id,
          userId: candidate.userId,
          workspaceId: candidate.workspaceId ?? undefined,
        }),
      ),
    ),
  );

  // ...if there's a next page, `runStep` → `TopicAutoSummaryWorkflow.triggerDispatch(...)` with the new cursor...
  return { hasNextPage, processed: nextProcessed, scheduled: candidates.length };
};
```

**Execute shape** (`apps/server/src/router-hono/workflows/topic-auto-summary/execute.ts`):

```typescript
export const executeTopicAutoSummary = async (
  context: WorkflowContext<ExecuteTopicAutoSummaryPayload>,
) => {
  const { force, topicId, userId, workspaceId } = context.requestPayload ?? {};
  if (!topicId || !userId) return { error: 'Missing topicId or userId', summarized: false };

  return runStep(context, 'topic-auto-summary:generate-and-save', async () => {
    const db = await getServerDB();
    return new TopicAutoSummaryService(db, userId, workspaceId).summarize(topicId, { force });
  });
};
```

**Files:**

- `apps/server/src/router-hono/workflows/topic-auto-summary/index.ts` — Hono app, mounts `/dispatch` and `/execute` with `serve(...)`
- `apps/server/src/router-hono/workflows/topic-auto-summary/dispatch.ts`
- `apps/server/src/router-hono/workflows/topic-auto-summary/execute.ts`
- `apps/server/src/workflows/topicAutoSummary/index.ts` — `TopicAutoSummaryWorkflow` class (`triggerDispatch`, `triggerExecute`)
