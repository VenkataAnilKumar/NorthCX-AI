---
name: i18n
description: 'Use for user-facing strings and react-i18next locale keys, namespaces, interpolation, or the languages an assistant replies in.'
user-invocable: false
---

# NorthCX screen texts

- The screens are in English only
- Framework: react-i18next
- The texts live in `packages/locales/src/default/`; there is no other copy
- `packages/locales/src/replyLanguages.ts` lists the languages an assistant can reply in and a message can be translated to

## Copy Tone

Write strings to the `Voice & Content` section of `docs/design.md`. A notice about a limit, a charge or an error titles the next step and states the situation without judgment; it never presents the user's own choice (their API key, plan or settings) as the problem, nor says what the user's own key or money pays for. A run-fee notice says "Top up or upgrade to keep running agents" over "Besides your API key, running agents in NorthCX’s cloud carries a run fee of $0.01 per task", not "Not enough credits: the agent run fee applies even with your own API key" or "Your API key covers model usage". "only", "even" and "still" attached to the user's choice usually signal that blame.

## Key Naming Convention

**Flat keys with dot notation** (not nested objects):

```typescript
// ✅ Correct
export default {
  'alert.cloud.action': 'Try it now',
  'sync.actions.sync': 'Sync now',
  'sync.status.ready': 'Connected',
};

// ❌ Avoid nested objects
export default {
  alert: { cloud: { action: '...' } },
};
```

**Patterns:** `{feature}.{context}.{action|status}`

**Parameters:** Use `{{variableName}}` syntax

```typescript
'alert.cloud.desc': 'You get {{credit}} credits',
```

**Avoid key conflicts:**

```typescript
// ❌ Conflict
'clientDB.solve': 'Fix it yourself',
'clientDB.solve.backup.title': 'Back up your data',

// ✅ Solution
'clientDB.solve.action': 'Fix it yourself',
'clientDB.solve.backup.title': 'Back up your data',
```

## Workflow

1. Add keys to `packages/locales/src/default/{namespace}.ts`
2. Export new namespace in `packages/locales/src/default/index.ts`

## Usage

```tsx
import { useTranslation } from 'react-i18next';

const { t } = useTranslation('common');

t('newFeature.title');
t('alert.cloud.desc', { credit: '1000' });

// Multiple namespaces
const { t } = useTranslation(['common', 'chat']);
t('common:save');
```

## Common Namespaces

**Most used:** `common` (shared UI), `chat` (chat features), `setting` (settings)

Others: auth, changelog, components, discover, editor, electron, error, file, hotkey, knowledgeBase, memory, models, plugin, portal, providers, tool, topic
