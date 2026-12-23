import { describe, expect, it } from 'vitest';

import type { DecryptedConnector } from '@/database/models/connector';

import { toConnectorEditDetail } from './connectorEditDetail';

const connector = (identifier: string) =>
  ({
    credentials: { token: 'secret', type: 'bearer' },
    id: '1',
    identifier,
    oidcConfig: null,
  }) as unknown as DecryptedConnector;

describe('toConnectorEditDetail', () => {
  it('returns a bearer token the person set, but never the NorthCX access key', () => {
    expect(toConnectorEditDetail(connector('other'), []).credentials).toEqual({
      token: 'secret',
      type: 'bearer',
    });
    expect(toConnectorEditDetail(connector('northcx'), []).credentials).toBeNull();
  });
});
