// @vitest-environment node
import { describe, expect, it } from 'vitest';

import {
  answer,
  failure,
  KEY,
  mockAgentServer,
  sent,
  SERVER,
} from '@/server/northcx/shared/testing';

import { ConnectionsApi } from './api';

const service = new ConnectionsApi(SERVER, KEY);
const URL = 'http://northcx.test:8010/v1/channels/email';

mockAgentServer();

describe('ConnectionsApi', () => {
  it('saves email, and passes on why the mail server refused', async () => {
    const input = {
      address: 'support@shop.test',
      agent: 'support',
      fromName: '',
      imapHost: 'imap.shop.test',
      imapPort: 993,
      password: 'secret',
      smtpHost: 'smtp.shop.test',
      smtpPort: 587,
      username: 'support@shop.test',
    };
    answer({ error: { message: 'imap.shop.test refused the user name or password.' } }, 400);

    await expect(failure(service.saveEmailChannel(input))).resolves.toMatchObject({
      message: 'imap.shop.test refused the user name or password.',
      status: 400,
    });
    expect(sent()).toMatchObject({ init: { method: 'PUT' }, url: URL });
    expect(JSON.parse(sent().init.body as string)).toEqual(input);
  });

  it('switches email off, tests it and removes it', async () => {
    answer({ settings: { enabled: false } });
    await service.switchEmailChannel(false);
    expect(sent()).toMatchObject({
      init: { body: '{"enabled":false}', method: 'POST' },
      url: `${URL}/enabled`,
    });

    answer({ sent: true });
    await service.testEmailChannel('me@shop.test');
    expect(sent(1)).toMatchObject({ init: { body: '{"to":"me@shop.test"}' }, url: `${URL}/test` });

    answer({ deleted: true });
    await service.removeEmailChannel();
    expect(sent(2)).toMatchObject({ init: { method: 'DELETE' }, url: URL });
  });

  it('connects a shop, limits refunds and disconnects it', async () => {
    const shop = 'http://northcx.test:8010/v1/shop';
    const input = { address: 'https://shop.test', key: 'ck_1', secret: 'cs_1' };
    answer({ settings: null });
    await service.saveShop(input);
    expect(sent()).toMatchObject({ init: { method: 'PUT' }, url: shop });
    expect(JSON.parse(sent().init.body as string)).toEqual(input);

    answer({ settings: null });
    await service.limitRefunds(null);
    expect(sent(1)).toMatchObject({
      init: { body: '{"amount":null}' },
      url: `${shop}/refund-limit`,
    });

    answer({ deleted: true });
    await service.removeShop();
    expect(sent(2)).toMatchObject({ init: { method: 'DELETE' }, url: shop });
  });

  it('connects another system and allows exactly what was seen', async () => {
    const systems = 'http://northcx.test:8010/v1/connections';
    answer({ id: 'a1' });
    await service.addSystem({ name: 'stock', token: 't', url: 'https://mcp.stock.test/mcp' });
    expect(sent()).toMatchObject({ init: { method: 'POST' }, url: systems });

    answer({ id: 'a1' });
    await service.changeSystem({ enabled: false, id: 'a1' });
    expect(sent(1)).toMatchObject({
      init: { body: '{"enabled":false}', method: 'PUT' },
      url: `${systems}/a1`,
    });

    answer({ id: 'a1' });
    await service.allowActions('a1', { stock__find: 'f1' });
    expect(sent(2)).toMatchObject({
      init: { body: '{"tools":{"stock__find":"f1"}}' },
      url: `${systems}/a1/approve`,
    });
  });
});
