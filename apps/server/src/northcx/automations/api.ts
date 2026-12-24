import type {
  NorthCXAutomation,
  NorthCXAutomationAction,
  NorthCXAutomationCatalog,
  NorthCXAutomationDefinition,
  NorthCXAutomationDetail,
  NorthCXAutomationRun,
  NorthCXAutomations,
} from '@northcx/types';

import { NorthCXClient } from '@/server/northcx/shared/client';

const automationPath = (id: string) => `/v1/automations/${encodeURIComponent(id)}`;

const automationRunPath = (id: string) => `/v1/automation-runs/${encodeURIComponent(id)}`;

/** What the agent server offers the automations tab. */
export class AutomationsApi extends NorthCXClient {
  automations = async (): Promise<NorthCXAutomations> => {
    const [{ automations, enabled }, { runs }] = await Promise.all([
      this.request<{ automations: NorthCXAutomation[]; enabled: boolean }>('/v1/automations'),
      this.request<{ runs: NorthCXAutomationRun[] }>('/v1/automation-runs?status=waiting'),
    ]);
    return { automations, enabled, waiting: runs };
  };

  /** What automations can use here. NorthCX also lists what these screens do not offer. */
  automationCatalog = async (): Promise<NorthCXAutomationCatalog> => {
    const { agents, assistants, destinations, events, reports } =
      await this.request<NorthCXAutomationCatalog>('/v1/automations-catalog');
    return { agents, assistants, destinations, events, reports };
  };

  automation = (id: string) => this.request<NorthCXAutomationDetail>(automationPath(id));

  /** The newest 30 runs. */
  automationRuns = async (id: string) =>
    (await this.request<{ runs: NorthCXAutomationRun[] }>(`${automationPath(id)}/runs`)).runs;

  automationRun = (id: string) => this.request<NorthCXAutomationRun>(automationRunPath(id));

  /** Saves a draft. It does nothing until it is sent for approval and a second person agrees. */
  saveAutomation = async (definition: NorthCXAutomationDefinition, isNew: boolean) => {
    const { id, version } = isNew
      ? await this.request<NorthCXAutomation>('/v1/automations', { definition })
      : await this.request<NorthCXAutomation>(
          automationPath(definition.id),
          { definition },
          { method: 'PUT' },
        );
    return { id, version };
  };

  changeAutomation = async (id: string, action: NorthCXAutomationAction, note?: string) => {
    await this.request(`${automationPath(id)}/${action}`, { note });
  };

  /** NorthCX answers as soon as the run has started. */
  runAutomation = async (id: string) => {
    const run = await this.request<NorthCXAutomationRun>(`${automationPath(id)}/run`, {});
    return { id: run.id };
  };

  answerAutomationRun = (id: string, approve: boolean, note?: string) =>
    this.request<NorthCXAutomationRun>(`${automationRunPath(id)}/decision`, { approve, note });

  /** Off stops every automation, and running ones at their next step. */
  switchAutomations = (enabled: boolean) =>
    this.request<{ enabled: boolean }>('/v1/automation-settings', { enabled }, { method: 'PUT' });
}
