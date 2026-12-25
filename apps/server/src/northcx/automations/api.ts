import type {
  AgentServer,
  NorthCXAutomationAction,
  NorthCXAutomationCatalog,
  NorthCXAutomationDefinition,
  NorthCXAutomationDetail,
  NorthCXAutomations,
} from '@northcx/types';

import { NorthCXClient } from '@/server/northcx/shared/client';

const automationPath = (id: string) => `/v1/automations/${encodeURIComponent(id)}`;

const automationRunPath = (id: string) => `/v1/automation-runs/${encodeURIComponent(id)}`;

/** What the agent server offers the automations tab. */
export class AutomationsApi extends NorthCXClient {
  automations = async (): Promise<NorthCXAutomations> => {
    const [{ automations, enabled }, { runs }] = await Promise.all([
      this.request<AgentServer.AutomationList>('/v1/automations'),
      this.request<AgentServer.AutomationRunList>('/v1/automation-runs?status=waiting'),
    ]);
    return { automations, enabled, waiting: runs };
  };

  /** What automations can use here. NorthCX also lists what these screens do not offer. */
  automationCatalog = async (): Promise<NorthCXAutomationCatalog> => {
    const { agents, assistants, destinations, events, reports } =
      await this.request<AgentServer.AutomationCatalog>('/v1/automations-catalog');
    return { agents, assistants, destinations, events, reports };
  };

  automation = (id: string) => this.request<NorthCXAutomationDetail>(automationPath(id));

  /** The newest 30 runs. */
  automationRuns = async (id: string) =>
    (await this.request<AgentServer.AutomationRunList>(`${automationPath(id)}/runs`)).runs;

  automationRun = (id: string) => this.request<AgentServer.AutomationRun>(automationRunPath(id));

  /** Saves a draft. It does nothing until it is sent for approval and a second person agrees. */
  saveAutomation = async (definition: NorthCXAutomationDefinition, isNew: boolean) => {
    const { id, version } = isNew
      ? await this.request<AgentServer.AutomationSaved>('/v1/automations', {
          definition,
        } satisfies AgentServer.AutomationBody)
      : await this.request<AgentServer.AutomationSaved>(
          automationPath(definition.id),
          { definition } satisfies AgentServer.AutomationBody,
          { method: 'PUT' },
        );
    return { id, version };
  };

  changeAutomation = async (id: string, action: NorthCXAutomationAction, note?: string) => {
    await this.request(`${automationPath(id)}/${action}`, {
      note,
    } satisfies AgentServer.OrgPolicyDecisionBody);
  };

  /** Signs what another system sends. The secret before it stops working at once. */
  newAutomationSecret = async (id: string) => {
    const { webhookSecret } = await this.request<AgentServer.AutomationSecret>(
      `${automationPath(id)}/secret`,
      {},
    );
    return { secret: webhookSecret };
  };

  /** NorthCX answers as soon as the run has started. */
  runAutomation = async (id: string) => {
    const run = await this.request<AgentServer.AutomationRun>(`${automationPath(id)}/run`, {});
    return { id: run.id };
  };

  answerAutomationRun = (id: string, approve: boolean, note?: string) =>
    this.request<AgentServer.AutomationRun>(`${automationRunPath(id)}/decision`, {
      approve,
      note,
    } satisfies AgentServer.AutomationDecisionBody);

  /** Off stops every automation, and running ones at their next step. */
  switchAutomations = (enabled: boolean) =>
    this.request<AgentServer.Enabled>(
      '/v1/automation-settings',
      { enabled } satisfies AgentServer.AutomationSettingsBody,
      { method: 'PUT' },
    );
}
