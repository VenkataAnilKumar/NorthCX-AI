import { Button, Flexbox, Icon, InputPassword, Text } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import { ICON_SIZE } from '@northcx/const/iconSize';
import * as stylex from '@stylexjs/stylex';
import { LockIcon } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { ViewerClient, ViewerSnapshot } from './client/ViewerClient';
import { type UnlockFailure, useScreenUnlock } from './useScreenUnlock';

const styles = stylex.create({
  panel: {
    position: 'absolute',
    insetBlockStart: '12px',
    insetInlineStart: '50%',
    zIndex: 3,
    width: '320px',
    maxWidth: 'calc(100% - 24px)',
    padding: '12px',
    borderRadius: cssVar.borderRadiusLG,
    backgroundColor: cssVar.colorBgElevated,
    backgroundImage: 'none',
    boxShadow: cssVar.boxShadowSecondary,
    transform: 'translateX(-50%)',
  },
});

const FAILURE_KEY = {
  not_allowed: 'streaming.unlock.notAllowed',
  still_locked: 'streaming.unlock.stillLocked',
} as const satisfies Record<UnlockFailure, string>;

interface UnlockPanelProps {
  deviceName: string;
  snapshot: ViewerSnapshot;
  viewer: ViewerClient;
}

const UnlockPanel = ({ deviceName, snapshot, viewer }: UnlockPanelProps) => {
  const { t } = useTranslation('device');
  const { failure, locked, submit } = useScreenUnlock({ snapshot, viewer });
  const [password, setPassword] = useState('');

  if (!locked) return null;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!password || snapshot.unlocking) return;
    if (await submit(password)) setPassword('');
  };

  return (
    <Flexbox gap={10} {...stylex.props(styles.panel)}>
      <Flexbox horizontal align={'center'} gap={8}>
        <Icon icon={LockIcon} size={ICON_SIZE.sm} style={{ color: cssVar.colorTextSecondary }} />
        <Text weight={600}>{t('streaming.unlock.title', { name: deviceName })}</Text>
      </Flexbox>
      <form onSubmit={onSubmit}>
        <Flexbox gap={10}>
          <InputPassword
            autoFocus
            autoComplete={'off'}
            placeholder={t('streaming.unlock.placeholder', { name: deviceName })}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <Flexbox horizontal align={'center'} justify={'flex-end'}>
            <Button
              disabled={!password}
              htmlType={'submit'}
              loading={snapshot.unlocking}
              type={'primary'}
            >
              {t('streaming.unlock.submit')}
            </Button>
          </Flexbox>
        </Flexbox>
      </form>
      {failure && (
        <Text fontSize={12} role={'alert'} type={'danger'}>
          {t(FAILURE_KEY[failure])}
        </Text>
      )}
    </Flexbox>
  );
};

export default UnlockPanel;
