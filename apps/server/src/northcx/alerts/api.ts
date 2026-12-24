import type { AgentServer, NorthCXAlertRuleInput } from '@northcx/types';

import { NorthCXClient } from '@/server/northcx/shared/client';

const ALERTS = '/v1/alerts';

/** What the agent server offers the page about alerts. */
export class AlertsApi extends NorthCXClient {
  alerts = () => this.request<AgentServer.AlertStatus>(ALERTS);

  saveAlertEmails = async (emails: string[]) => {
    await this.request(`${ALERTS}/emails`, { emails } satisfies AgentServer.AlertEmailsBody, {
      method: 'PUT',
    });
  };

  saveAlertRule = async ({ name, ...rule }: NorthCXAlertRuleInput) => {
    await this.request(
      `${ALERTS}/rules/${encodeURIComponent(name)}`,
      rule satisfies AgentServer.AlertRuleBody,
      { method: 'PUT' },
    );
  };

  testAlert = () => this.request<AgentServer.AlertEvent>(`${ALERTS}/test`, {});
}
