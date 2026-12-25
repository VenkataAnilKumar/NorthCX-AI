import { asyncRouter as router, publicProcedure } from '@/libs/trpc/async';

import { dataExportRouter } from './dataExport';
import { documentRouter } from './document';
import { fileRouter } from './file';
import { linearRouter } from './linear';

export const asyncRouter = router({
  dataExport: dataExportRouter,
  document: documentRouter,
  file: fileRouter,
  healthcheck: publicProcedure.query(() => "i'm live!"),
  linear: linearRouter,
});

export type AsyncRouter = typeof asyncRouter;

export type { UnifiedAsyncCaller } from './caller';
export { createAsyncCaller, createAsyncServerClient } from './caller';
