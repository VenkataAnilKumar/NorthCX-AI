import { publicProcedure, router } from '@/libs/trpc/lambda';

import { composioToolsRouter } from './composio';
import { mcpRouter } from './mcp';
import { sandboxRouter } from './sandbox';
import { searchRouter } from './search';

export const toolsRouter = router({
  healthcheck: publicProcedure.query(() => "i'm live!"),
  composio: composioToolsRouter,

  mcp: mcpRouter,
  sandbox: sandboxRouter,
  search: searchRouter,
});

export type ToolsRouter = typeof toolsRouter;
