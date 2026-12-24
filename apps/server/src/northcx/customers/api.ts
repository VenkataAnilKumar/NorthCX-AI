import type {
  NorthCXCustomer,
  NorthCXCustomerNote,
  NorthCXCustomerTarget,
  NorthCXErasure,
  NorthCXOrderMatches,
} from '@northcx/types';

import { NorthCXClient } from '@/server/northcx/shared/client';

/** A customer can have many conversations, with files. */
const PRIVACY_TIMEOUT_MS = 120_000;

/** What the agent server offers the customers tab. */
export class CustomersApi extends NorthCXClient {
  customersEnabled = async () =>
    (await this.request<{ enabled: boolean }>('/v1/customers/settings')).enabled;

  setCustomersEnabled = (enabled: boolean) =>
    this.request<{ enabled: boolean }>('/v1/customers/settings', { enabled }, { method: 'PUT' });

  // Customers are named in the body, never in an address, so that they stay out of access logs.
  customer = (target: NorthCXCustomerTarget) =>
    this.request<NorthCXCustomer>('/v1/customers/lookup', target, { readOnly: true });

  findOrder = (orderNumber: string) =>
    this.request<NorthCXOrderMatches>('/v1/customers/find', { orderNumber }, { readOnly: true });

  /** The identifier in full. NorthCX keeps the reason in its audit log. */
  revealCustomer = (target: NorthCXCustomerTarget, reason: string) =>
    this.request<{ id: string }>('/v1/customers/reveal', { ...target, reason }, { readOnly: true });

  addCustomerNote = (target: NorthCXCustomerTarget, note: string) =>
    this.request<NorthCXCustomerNote>('/v1/customers/notes', { ...target, note });

  deleteCustomerNote = (target: NorthCXCustomerTarget, id: string) =>
    this.request<{ deleted: boolean }>(
      `/v1/customers/notes/${encodeURIComponent(id)}/delete`,
      target,
    );

  removeCustomerFact = (target: NorthCXCustomerTarget, id: string, reason: string) =>
    this.request<{ removed: boolean }>(`/v1/customers/facts/${encodeURIComponent(id)}/remove`, {
      ...target,
      reason,
    });

  /** Everything NorthCX holds about a customer, unmasked and with the files they sent. */
  exportCustomer = (target: NorthCXCustomerTarget, reason: string) =>
    this.request<Record<string, unknown>>(
      '/v1/privacy/export',
      { ...target, reason },
      { readOnly: true, timeout: PRIVACY_TIMEOUT_MS },
    );

  eraseCustomer = (target: NorthCXCustomerTarget, reason: string) =>
    this.request<NorthCXErasure>(
      '/v1/privacy/erase',
      { ...target, reason },
      { timeout: PRIVACY_TIMEOUT_MS },
    );
}
