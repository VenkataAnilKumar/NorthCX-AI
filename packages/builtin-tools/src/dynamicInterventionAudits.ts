import { ACTIVATE_TOOLS_AUDIT, activateToolsAudit } from '@northcx/builtin-tool-activator';
import {
  AGENT_EMAIL_OUTBOUND_AUDIT,
  agentEmailOutboundAudit,
} from '@northcx/builtin-tool-agent-email';
import { CLOUD_SANDBOX_DELETE_AUDIT, deleteFilesAudit } from '@northcx/builtin-tool-cloud-sandbox';
import { pathScopeAudit } from '@northcx/builtin-tool-local-system';
import { type DynamicInterventionResolver } from '@northcx/types';

export const dynamicInterventionAudits: Record<string, DynamicInterventionResolver> = {
  [ACTIVATE_TOOLS_AUDIT]: activateToolsAudit,
  [AGENT_EMAIL_OUTBOUND_AUDIT]: agentEmailOutboundAudit,
  // Permanent deletion asks, unless the storage service will itself refuse
  // anything that is not a dependency, cache or build output.
  [CLOUD_SANDBOX_DELETE_AUDIT]: deleteFilesAudit,
  pathScopeAudit,
};
