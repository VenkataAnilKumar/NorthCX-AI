import { router } from '@/libs/trpc/lambda';

import { agentsRoutes } from './agents/routes';
import { alertsRoutes } from './alerts/routes';
import { analyticsRoutes } from './analytics/routes';
import { auditLogRoutes } from './audit-log/routes';
import { automationsRoutes } from './automations/routes';
import { channelRoutes, shopRoutes, systemRoutes } from './connections/routes';
import { conversationsRoutes } from './conversations/routes';
import { costsRoutes } from './costs/routes';
import { customersRoutes } from './customers/routes';
import { inboxRoutes } from './inbox/routes';
import { knowledgeRoutes } from './knowledge/routes';
import { peopleRoutes } from './people/routes';
import { policiesRoutes } from './policies/routes';
import { qualityRoutes } from './quality/routes';
import { connectionRoutes } from './shared/connection';
import { simulationsRoutes } from './simulations/routes';

/** One flat list, so that a browser window opened before an update keeps working after it. */
export const northcxRouter = router({
  ...connectionRoutes,
  ...inboxRoutes,
  ...conversationsRoutes,
  ...customersRoutes,
  ...agentsRoutes,
  ...peopleRoutes,
  ...channelRoutes,
  ...shopRoutes,
  ...systemRoutes,
  ...alertsRoutes,
  ...analyticsRoutes,
  ...costsRoutes,
  ...auditLogRoutes,
  ...qualityRoutes,
  ...simulationsRoutes,
  ...automationsRoutes,
  ...policiesRoutes,
  ...knowledgeRoutes,
});
