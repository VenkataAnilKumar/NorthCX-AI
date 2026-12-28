'use client';

import { Tooltip } from '@lobehub/ui';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import { useChatInputResourceAccess } from '@/features/ChatInput/hooks/useChatInputResourceAccess';

import DeviceSwitcher from './DeviceSwitcher';
import DeviceWakeHint from './DeviceWakeHint';
import { useShowsWorkingDirectory } from './useShowsWorkingDirectory';
import WorkingDirectorySection from './WorkingDirectorySection';

interface WorkspaceControlsProps {
  agentId: string;
  /**
   * Force the workspace (directory + branch + file changes + PR) to show even
   * when the runtime isn't in local mode. Heterogeneous agents always run inside
   * a working directory, so they pass `true`; normal agents only surface it in
   * local mode.
   */
  alwaysShowWorkspace?: boolean;
  /**
   * The selected cloud machine is waking up: its folders cannot be listed yet, so the wake hint
   * takes the workspace's place until it is online.
   */
  deviceWaking?: boolean;
}

/**
 * Workspace/Project control strip shared by the chat-input control bars:
 * device selector + working directory + git branch / file changes / PR info.
 *
 * Both ControlBar (normal agents) and HeteroControlBar (heterogeneous agents)
 * compose this, so the Device / Branch / diff / PR cluster can't drift between
 * them. The bar-specific bits (ApprovalMode, ContextWindow, the
 * full-access badge) stay in their respective bars.
 */
const WorkspaceControls = memo<WorkspaceControlsProps>(
  ({ agentId, alwaysShowWorkspace = false, deviceWaking }) => {
    const { t } = useTranslation('setting');
    const { canConfigureResource, canUseResource } = useChatInputResourceAccess();
    // Resolved from the effective (override-merged) execution target so the
    // directory follows the device THIS member's run actually targets.
    const showsWorkingDirectory = useShowsWorkingDirectory(agentId, alwaysShowWorkspace);

    // The directory picker and git controls write shared agent config / run
    // device git mutations, so members without edit access see that cluster
    // disabled. The device switcher handles its own use-level gate.
    const workingDirectory = canConfigureResource ? (
      <WorkingDirectorySection agentId={agentId} />
    ) : (
      <Tooltip
        title={t(
          canUseResource ? 'permission.accessTag.useOnlyTip' : 'permission.accessTag.viewOnlyTip',
        )}
      >
        {/* Outer div catches hover for the tooltip; the inner one makes
            the controls inert. */}
        <div style={{ alignItems: 'center', display: 'flex', gap: 4 }}>
          <div
            style={{
              alignItems: 'center',
              display: 'flex',
              gap: 4,
              opacity: 0.5,
              pointerEvents: 'none',
            }}
          >
            <WorkingDirectorySection agentId={agentId} />
          </div>
        </div>
      </Tooltip>
    );

    return (
      <>
        <DeviceSwitcher agentId={agentId} />
        {deviceWaking ? <DeviceWakeHint /> : showsWorkingDirectory && workingDirectory}
      </>
    );
  },
);

WorkspaceControls.displayName = 'WorkspaceControls';

export default WorkspaceControls;
