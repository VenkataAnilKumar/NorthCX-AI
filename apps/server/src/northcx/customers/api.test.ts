// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { fetchMock, KEY, mockAgentServer, sent, SERVER } from '@/server/northcx/shared/testing';

import { CustomersApi } from './api';

const service = new CustomersApi(SERVER, KEY);

mockAgentServer();

describe('CustomersApi', () => {
  it('never puts a customer in an address, where access logs would keep it', async () => {
    fetchMock.mockImplementation(async () => Response.json({}));
    const customer = { customerId: 'ana@shop.test' };

    await service.customer(customer);
    await service.findOrder('A-1042');
    await service.revealCustomer(customer, 'She asked for a copy');
    await service.addCustomerNote(customer, 'Call in the morning');
    await service.deleteCustomerNote(customer, 'n1');
    await service.removeCustomerFact(customer, 'f1', 'She asked');
    await service.exportCustomer(customer, 'She asked by email');
    await service.eraseCustomer(customer, 'She asked by email');

    const requests = fetchMock.mock.calls.map((_, i) => sent(i));
    expect(requests.map(({ url }) => new URL(url).pathname + new URL(url).search)).toEqual([
      '/v1/customers/lookup',
      '/v1/customers/find',
      '/v1/customers/reveal',
      '/v1/customers/notes',
      '/v1/customers/notes/n1/delete',
      '/v1/customers/facts/f1/remove',
      '/v1/privacy/export',
      '/v1/privacy/erase',
    ]);
    expect(requests.map(({ init }) => [init.method, JSON.parse(init.body as string)])).toEqual([
      ['POST', customer],
      ['POST', { orderNumber: 'A-1042' }],
      ['POST', { ...customer, reason: 'She asked for a copy' }],
      ['POST', { ...customer, note: 'Call in the morning' }],
      ['POST', customer],
      ['POST', { ...customer, reason: 'She asked' }],
      ['POST', { ...customer, reason: 'She asked by email' }],
      ['POST', { ...customer, reason: 'She asked by email' }],
    ]);
  });

  it('warns that an action may have gone through, but not after a lookup', async () => {
    fetchMock.mockRejectedValue(new Error('refused'));

    const warning = /may still have gone through/;
    await expect(service.addCustomerNote({ sessionId: 's1' }, 'Hello')).rejects.toThrow(warning);
    await expect(service.customer({ sessionId: 's1' })).rejects.not.toThrow(warning);
  });
});
