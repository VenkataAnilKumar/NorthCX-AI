'use client';

import { serverConfigSelectors, useServerConfigStore } from '@/store/serverConfig';

import { type DeviceSwitcherPlacement } from './deviceSwitcherPlacement';
import HeteroDeviceSwitcher from './HeteroDeviceSwitcher';

interface DeviceSwitcherProps {
  agentId: string;
  /** Where the menu opens; above the chip by default, as under a chat input. */
  placement?: DeviceSwitcherPlacement;
}

/**
 * The execution-device control for the open conversation. With no device gateway
 * and no sandbox there is nothing to choose, so it shows nothing.
 */
const DeviceSwitcher = ({ agentId, placement }: DeviceSwitcherProps) => {
  const environmentsAvailable = useServerConfigStore(serverConfigSelectors.environmentsAvailable);

  if (!environmentsAvailable) return null;
  return <HeteroDeviceSwitcher agentId={agentId} placement={placement} />;
};

export default DeviceSwitcher;
