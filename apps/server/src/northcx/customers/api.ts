import type { AgentServer, NorthCXCustomerTarget } from '@northcx/types';

import { NorthCXClient } from '@/server/northcx/shared/client';

/** A customer can have many conversations, with files. */
const PRIVACY_TIMEOUT_MS = 120_000;

/** What the agent server offers the customers tab. */
export class CustomersApi extends NorthCXClient {
  customersEnabled = async () =>
    (await this.request<AgentServer.Enabled>('/v1/customers/settings')).enabled;

  setCustomersEnabled = (enabled: boolean) =>
    this.request<AgentServer.Enabled>(
      '/v1/customers/settings',
      { enabled } satisfies AgentServer.CustomerSettingsBody,
      { method: 'PUT' },
    );

  // Customers are named in the body, never in an address, so that they stay out of access logs.
  customer = (target: NorthCXCustomerTarget) =>
    this.request<AgentServer.Customer>(
      '/v1/customers/lookup',
      target satisfies AgentServer.CustomerLookupBody,
      { readOnly: true },
    );

  findOrder = (orderNumber: string) =>
    this.request<AgentServer.OrderMatches>(
      '/v1/customers/find',
      { orderNumber } satisfies AgentServer.CustomerFindBody,
      { readOnly: true },
    );

  /** The identifier in full. NorthCX keeps the reason in its audit log. */
  revealCustomer = (target: NorthCXCustomerTarget, reason: string) =>
    this.request<AgentServer.CustomerIdentifier>(
      '/v1/customers/reveal',
      { ...target, reason } satisfies AgentServer.CustomerRevealBody,
      { readOnly: true },
    );

  addCustomerNote = (target: NorthCXCustomerTarget, note: string) =>
    this.request<AgentServer.CustomerNoteEntry>('/v1/customers/notes', {
      ...target,
      note,
    } satisfies AgentServer.CustomerNoteBody);

  deleteCustomerNote = (target: NorthCXCustomerTarget, id: string) =>
    this.request<AgentServer.Deleted>(
      `/v1/customers/notes/${encodeURIComponent(id)}/delete`,
      target satisfies AgentServer.CustomerLookupBody,
    );

  removeCustomerFact = (target: NorthCXCustomerTarget, id: string, reason: string) =>
    this.request<AgentServer.FactRemoved>(`/v1/customers/facts/${encodeURIComponent(id)}/remove`, {
      ...target,
      reason,
    } satisfies AgentServer.CustomerRemoveBody);

  /** Everything NorthCX holds about a customer, unmasked and with the files they sent. */
  exportCustomer = (target: NorthCXCustomerTarget, reason: string) =>
    this.request<AgentServer.CustomerExport>(
      '/v1/privacy/export',
      { ...target, reason } satisfies AgentServer.PrivacyRequestBody,
      { readOnly: true, timeout: PRIVACY_TIMEOUT_MS },
    );

  eraseCustomer = (target: NorthCXCustomerTarget, reason: string) =>
    this.request<AgentServer.CustomerErased>(
      '/v1/privacy/erase',
      { ...target, reason } satisfies AgentServer.PrivacyRequestBody,
      { timeout: PRIVACY_TIMEOUT_MS },
    );
}
