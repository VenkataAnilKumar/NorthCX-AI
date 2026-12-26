'use client';

import { Alert, Button, Flexbox } from '@lobehub/ui';
import { SETUP_GUIDE } from '@northcx/const';
import { useTranslation } from 'react-i18next';

import { useGlobalStore } from '@/store/global';
import { systemStatusSelectors } from '@/store/global/selectors';
import { serverConfigSelectors, useServerConfigStore } from '@/store/serverConfig';

type UnavailableReason = 'noGateway' | 'sandboxUnconfigured';

/**
 * Why the page agent can't edit the page here: it runs on the server
 * (Gateway Mode) and edits through the cloud sandbox. Mirrors the server's
 * injection gate, so the copilot says why instead of just lacking the tools.
 */
const usePageAgentUnavailableReason = (): UnavailableReason | undefined => {
  const gatewayReady = useServerConfigStore(
    (s) => !!s.serverConfig.agentGatewayUrl && serverConfigSelectors.enableGatewayMode(s),
  );
  const sandboxReady = useServerConfigStore(serverConfigSelectors.enableSandbox);

  if (!gatewayReady) return 'noGateway';
  if (!sandboxReady) return 'sandboxUnconfigured';
};

const PageAgentUnavailableAlert = () => {
  const { t } = useTranslation('file');
  const reason = usePageAgentUnavailableReason();
  const dismissId = `page-agent-unavailable:${reason}`;
  const dismissed = useGlobalStore(systemStatusSelectors.isBannerDismissed(dismissId));
  const updateSystemStatus = useGlobalStore((s) => s.updateSystemStatus);

  if (!reason || dismissed) return null;

  return (
    <Flexbox paddingBlock={8} paddingInline={16}>
      <Alert
        showIcon
        title={t(`pageEditor.agentUnavailable.${reason}`)}
        type="info"
        action={
          <Button href={SETUP_GUIDE} size={'small'} target={'_blank'}>
            {t('pageEditor.agentUnavailable.viewDocs')}
          </Button>
        }
        closable={{
          onClose: () => {
            const current = useGlobalStore.getState().status.dismissedBannerIds || [];
            if (!current.includes(dismissId)) {
              updateSystemStatus({ dismissedBannerIds: [...current, dismissId] });
            }
          },
        }}
      />
    </Flexbox>
  );
};

export default PageAgentUnavailableAlert;
