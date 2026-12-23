---
name: debug-package
description: 'Use for debug() logging, northcx-* namespaces, DEBUG/localStorage.debug configuration and log formatting.'
user-invocable: false
---

# Debug Package Usage Guide

## Basic Usage

```typescript
import debug from 'debug';

// Format: northcx-[module]:[submodule]
const log = debug('northcx-server:market');

log('Simple message');
log('With variable: %O', object);
log('Formatted number: %d', number);
```

## Namespace Conventions

- Desktop: `northcx-desktop:[module]`
- Server: `northcx-server:[module]`
- Client: `northcx-client:[module]`
- Router: `northcx-[type]-router:[module]`

## Format Specifiers

- `%O` - Object expanded (recommended for complex objects)
- `%o` - Object
- `%s` - String
- `%d` - Number

## Enable Debug Output

### Browser

```javascript
localStorage.debug = 'northcx-*';
```

### Node.js

```bash
DEBUG=northcx-* bun run dev
DEBUG=northcx-* pnpm dev
```

### Electron

```typescript
process.env.DEBUG = 'northcx-*';
```

## Example

```typescript
// apps/server/src/routers/lambda/agentEval.ts
import debug from 'debug';

const log = debug('northcx-lambda-router:agent-eval');

log('getAgent input: %O', input);
```
