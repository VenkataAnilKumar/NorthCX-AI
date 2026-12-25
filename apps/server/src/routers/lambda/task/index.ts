import { mergeRouters } from '@/libs/trpc/lambda';

import { batchRouter } from './batch';
import { checkpointRouter } from './checkpoint';
import { commentsRouter } from './comments';
import { executionRouter } from './execution';
import { lifecycleRouter } from './lifecycle';
import { queriesRouter } from './queries';
import { relationsRouter } from './relations';
import { updateRouter } from './update';

export const taskRouter = mergeRouters(
  batchRouter,
  checkpointRouter,
  lifecycleRouter,
  relationsRouter,
  commentsRouter,
  executionRouter,
  queriesRouter,
  updateRouter,
);
