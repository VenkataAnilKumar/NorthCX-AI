'use client';

import { Button, createStaticStyles, cssVar, Flexbox, Icon, Text } from '@lobehub/ui';
import { BRANDING_CLI_PACKAGE } from '@northcx/business-const';
import type { DeviceScope, DeviceVisibility } from '@northcx/types';
import { KeyRoundIcon, ShieldCheckIcon } from 'lucide-react';
import { memo, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useActiveWorkspaceId } from '@/business/client/hooks/useActiveWorkspaceId';
import CommandLine from '@/components/CommandLine';
import ImperativeModal from '@/components/ImperativeModal';
import { lambdaClient } from '@/libs/trpc/client';
import { densityVars } from '@/styles/densityVars';

import OwnDeviceQuotaBar from './OwnDeviceQuotaBar';

const styles = createStaticStyles(({ css }) => ({
  footer: css`
    margin-block-start: 4px;
    padding-block-start: ${densityVars.cardPadding};
    border-block-start: 1px solid ${cssVar.colorBorderSecondary};
    font-size: 12px;
  `,
  index: css`
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;

    width: 24px;
    height: 24px;
    border-radius: 50%;

    font-size: ${cssVar.fontSizeSM};
    font-weight: 600;
    color: ${cssVar.colorPrimary};

    background: ${cssVar.colorPrimaryBg};
  `,
  line: css`
    flex: 1;
    width: 1px;
    margin-block-start: 4px;
    background: ${cssVar.colorBorderSecondary};
  `,
}));

interface StepProps {
  children?: React.ReactNode;
  desc?: string;
  index: number;
  last?: boolean;
  title: string;
}

const Step = memo<StepProps>(({ index, title, desc, children, last }) => (
  <Flexbox horizontal gap={16}>
    <Flexbox align={'center'}>
      <span className={styles.index}>{index}</span>
      {!last && <span className={styles.line} />}
    </Flexbox>
    <Flexbox flex={1} gap={4} style={{ paddingBlockEnd: last ? 0 : 24 }}>
      <Text weight={500}>{title}</Text>
      {desc && (
        <Text color={cssVar.colorTextTertiary} lineHeight={1.6}>
          {desc}
        </Text>
      )}
      {children && <div style={{ marginBlockStart: 12 }}>{children}</div>}
    </Flexbox>
  </Flexbox>
));

interface DeviceConnectModalProps {
  onClose: () => void;
  open: boolean;
  scope: DeviceScope;
  /**
   * Workspace scope only: which pool the wizard enrolls into. The CLI enrolls
   * private (enroller-only) by default, so 'public' appends `--public` to the
   * connect command to register into the shared pool (the settings page passes
   * the active tab here).
   */
  visibility?: DeviceVisibility;
}

/**
 * Device enrollment wizard, shared by the personal and workspace device pages.
 * - Workspace: the connect step
 *   carries the `--workspace <id>` flag that routes the device to the workspace
 *   principal (plus `--public` when enrolling from the Workspace tab — the CLI
 *   defaults to a private enrollment). Member+ on the server.
 */
const DeviceConnectModal = memo<DeviceConnectModalProps>(({ onClose, open, scope, visibility }) => {
  const { t } = useTranslation('setting');
  const workspaceId = useActiveWorkspaceId();
  const isWorkspace = scope === 'workspace';

  // A one-time pairing code turns the sign-in step into a single pasteable command, so a
  // headless machine — or an agent following one prompt — signs in without a browser.
  const [pairing, setPairing] = useState<{ code: string; expiresIn: number }>();
  const [pairingLoading, setPairingLoading] = useState(false);
  const [pairingError, setPairingError] = useState(false);
  useEffect(() => {
    if (!open) {
      setPairing(undefined);
      setPairingError(false);
    }
  }, [open]);

  const generatePairingCode = useCallback(async () => {
    setPairingLoading(true);
    setPairingError(false);
    try {
      setPairing(await lambdaClient.auth.createCliPairingCode.mutate());
    } catch {
      setPairingError(true);
    } finally {
      setPairingLoading(false);
    }
  }, []);

  const connectCommand = isWorkspace
    ? `lh connect --workspace ${workspaceId ?? '<workspace-id>'}${
        visibility === 'public' ? ' --public' : ''
      } --daemon`
    : 'lh connect --daemon';

  const cliSteps = (
    <Flexbox>
      <Step index={1} title={t('devices.connectWizard.cli.installTitle')}>
        <CommandLine command={`npm install -g ${BRANDING_CLI_PACKAGE}`} />
      </Step>
      <Step
        desc={t('devices.connectWizard.cli.loginDesc')}
        index={2}
        title={t('devices.connectWizard.cli.loginTitle')}
      >
        <Flexbox gap={8}>
          <CommandLine command={pairing ? `lh login --pair ${pairing.code}` : 'lh login'} />
          {pairing ? (
            <Text color={cssVar.colorTextTertiary} fontSize={12}>
              {t('devices.connectWizard.cli.pairDesc', {
                minutes: Math.max(1, Math.round(pairing.expiresIn / 60)),
              })}
            </Text>
          ) : (
            <Flexbox horizontal align={'center'} gap={8}>
              <Button
                icon={<Icon icon={KeyRoundIcon} />}
                loading={pairingLoading}
                size={'small'}
                onClick={generatePairingCode}
              >
                {t('devices.connectWizard.cli.pairButton')}
              </Button>
              {pairingError && (
                <Text fontSize={12} type={'danger'}>
                  {t('devices.connectWizard.cli.pairError')}
                </Text>
              )}
            </Flexbox>
          )}
        </Flexbox>
      </Step>
      <Step
        last
        index={3}
        title={t('devices.connectWizard.cli.connectTitle')}
        desc={
          isWorkspace
            ? t(
                visibility === 'private'
                  ? 'workspaceSetting.devices.enrollPrivateDesc'
                  : 'workspaceSetting.devices.enrollDesc',
              )
            : t('devices.connectWizard.cli.connectDesc')
        }
      >
        <CommandLine command={connectCommand} />
      </Step>
    </Flexbox>
  );

  return (
    <ImperativeModal
      footer={null}
      open={open}
      width={560}
      title={
        isWorkspace
          ? t(
              visibility === 'private'
                ? 'workspaceSetting.devices.connectTitlePrivate'
                : 'workspaceSetting.devices.connectTitlePublic',
            )
          : t('devices.connectWizard.title')
      }
      onCancel={onClose}
    >
      <Flexbox gap={20}>
        {open && <OwnDeviceQuotaBar onlyWhenFull scope={isWorkspace ? 'workspace' : 'personal'} />}
        {!isWorkspace && (
          <Text color={cssVar.colorTextTertiary}>{t('devices.connectWizard.subtitle')}</Text>
        )}

        {cliSteps}

        <Flexbox horizontal align={'center'} className={styles.footer} gap={8}>
          <Icon icon={ShieldCheckIcon} style={{ color: cssVar.colorTextTertiary }} />
          <Text color={cssVar.colorTextTertiary} fontSize={12}>
            {t('devices.connectWizard.footer')}
          </Text>
        </Flexbox>
      </Flexbox>
    </ImperativeModal>
  );
});

DeviceConnectModal.displayName = 'DeviceConnectModal';

export default DeviceConnectModal;
