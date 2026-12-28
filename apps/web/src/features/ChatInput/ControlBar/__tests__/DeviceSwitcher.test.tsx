import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import DeviceSwitcher from '../DeviceSwitcher';

const server = vi.hoisted(() => ({ config: {} as Record<string, unknown> }));
vi.mock('@/store/serverConfig', async () => {
  const { serverConfigSelectors } = await import('@/store/serverConfig/selectors');
  return {
    serverConfigSelectors,
    useServerConfigStore: (selector: (s: any) => unknown) =>
      selector({ serverConfig: server.config }),
  };
});

vi.mock('../HeteroDeviceSwitcher', () => ({ default: () => <div>picker</div> }));

describe('DeviceSwitcher', () => {
  beforeEach(() => {
    server.config = { deviceGatewayConfigured: true };
  });

  it('offers the picker where the server has a device gateway', () => {
    render(<DeviceSwitcher agentId="agent-1" />);

    expect(screen.getByText('picker')).toBeInTheDocument();
  });

  it('shows nothing where the server has neither a device gateway nor a sandbox', () => {
    server.config = {};

    const { container } = render(<DeviceSwitcher agentId="agent-1" />);

    expect(container).toBeEmptyDOMElement();
  });
});
