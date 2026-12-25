import { ACTIVATE_TOOLS_AUDIT, activateToolsAudit } from '@northcx/builtin-tool-activator';
import {
  AGENT_EMAIL_OUTBOUND_AUDIT,
  agentEmailOutboundAudit,
} from '@northcx/builtin-tool-agent-email';
import { CLOUD_SANDBOX_DELETE_AUDIT, deleteFilesAudit } from '@northcx/builtin-tool-cloud-sandbox';
import { createPathScopeAudit } from '@northcx/builtin-tool-local-system';
import { isDesktop } from '@northcx/const';

import { localFileService } from '@/services/electron/localFileService';

/**
 * Dynamic intervention audits for runs driven by this client: each reads what
 * the call would touch through the client's own services and the signed-in
 * user's settings.
 */
export const clientInterventionAudits = {
  [ACTIVATE_TOOLS_AUDIT]: activateToolsAudit,
  [AGENT_EMAIL_OUTBOUND_AUDIT]: agentEmailOutboundAudit,
  // Without it a client-driven run falls back to the manifest's `never` and
  // a permanent delete would run unasked.
  [CLOUD_SANDBOX_DELETE_AUDIT]: deleteFilesAudit,
  pathScopeAudit: createPathScopeAudit({
    areAllPathsSafe: async ({ paths, resolveAgainstScope }) => {
      if (!isDesktop) return false;

      const result = await localFileService.auditSafePaths({ paths, resolveAgainstScope });
      return result.allSafe;
    },
  }),
};
