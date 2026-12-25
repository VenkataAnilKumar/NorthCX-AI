import { Hono } from 'hono';

import { noStore } from '../middlewares/noStore';
import { agentTracing } from './handlers/agentTracing';
import { testPush } from './handlers/testPush';
import { devOnly } from './middlewares/devOnly';

// Named `devtools` rather than `dev` because `router-hono/dev.ts` is the
// standalone dev-server bootstrap and would shadow a `dev/` directory.
const app = new Hono().basePath('/api/dev');

app.use('*', noStore());

app.get('/agent-tracing', devOnly(), agentTracing);
app.post('/test-push', devOnly(), testPush);

export default app;
