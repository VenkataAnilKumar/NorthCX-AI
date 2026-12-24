/**
 * @vitest-environment node
 */
import { describe, expect, it } from 'vitest';

import { agentServerAddress } from './agentServer.mts';

describe('agentServerAddress', () => {
  it('is this computer when nothing is set', () => {
    expect(agentServerAddress({})).toEqual({
      local: true,
      port: 3000,
      url: 'http://127.0.0.1:3000',
    });
  });

  it('takes the port from the address the app uses', () => {
    expect(agentServerAddress({ NORTHCX_API_URL: 'http://localhost:4100/' })).toEqual({
      local: true,
      port: 4100,
      url: 'http://localhost:4100',
    });
  });

  it.each(['https://agents.example.com', 'http://10.0.0.5:3000', 'https://localhost:3000'])(
    'leaves %s to whoever runs it',
    (url) => {
      expect(agentServerAddress({ NORTHCX_API_URL: url }).local).toBe(false);
    },
  );
});
