'use client';

import { Button, Center, Flexbox, InputPassword, toast } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import { ICON_DISPLAY_SIZE } from '@northcx/const/iconSize';
import * as stylex from '@stylexjs/stylex';
import { KeyRoundIcon } from 'lucide-react';
import { type FormEvent, memo, type ReactNode, useState } from 'react';
import { useSearchParams } from 'react-router';

import { ProductLogo } from '@/components/Branding';
import { RouteLoading } from '@/components/Skeleton/RouteSegment';

import { sharedApi } from './api';
import { useNorthCXStatus } from './data';
import { useLiveUpdates } from './live';
import LoadError from './LoadError';

const styles = stylex.create({
  error: { margin: 0, color: cssVar.colorErrorText },
  form: { width: '100%', maxWidth: '420px' },
  text: { margin: 0, fontSize: '15px', lineHeight: 1.55, color: cssVar.colorTextSecondary },
  title: { margin: 0, fontSize: '24px', fontWeight: 700, lineHeight: 1.2 },
});

/** `?access` opens the key form for someone who is already connected. */
const ACCESS_PARAM = 'access';

export const AccessButton = memo(() => {
  const { data } = useNorthCXStatus();
  const [, setParams] = useSearchParams();
  if (!data?.connected) return null;
  return (
    <Button
      icon={KeyRoundIcon}
      size={'small'}
      title={'Change your NorthCX access key'}
      type={'text'}
      onClick={() => setParams({ [ACCESS_PARAM]: '1' })}
    >
      {data.name || 'Access key'}
    </Button>
  );
});

const Connected = memo<{ children: ReactNode }>(({ children }) => {
  useLiveUpdates();
  return children;
});

/** Shows its children once this person has a working NorthCX access key. */
const ConnectGate = memo<{ children: ReactNode }>(({ children }) => {
  const { data, error, isLoading, mutate } = useNorthCXStatus();
  const [key, setKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [params, setParams] = useSearchParams();

  if (error) return <LoadError error={error} onRetry={() => mutate()} />;
  if (isLoading || !data) return <RouteLoading />;
  if (data.connected && !params.has(ACCESS_PARAM)) return <Connected>{children}</Connected>;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setFailure(undefined);
    try {
      const { connectorId } = await sharedApi.connect(key);
      setKey('');
      await mutate();
      setParams({}, { replace: true });
      sharedApi.syncTools(connectorId).catch((e: Error) => {
        toast.error(`Connected, but the assistant could not read the NorthCX tools: ${e.message}`);
      });
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Center flex={1} padding={24} width={'100%'}>
      <Flexbox as={'form'} gap={16} onSubmit={submit} {...stylex.props(styles.form)}>
        <ProductLogo size={ICON_DISPLAY_SIZE.lg} />
        <h1 {...stylex.props(styles.title)}>Add your access key</h1>
        {data.configured ? (
          <>
            <p {...stylex.props(styles.text)}>
              Paste your own access key. NorthCX uses it to decide what you may see and do, and
              writes your name next to every decision in its audit log.
            </p>
            <label htmlFor={'northcx-key'}>Access key</label>
            <InputPassword
              autoComplete={'off'}
              id={'northcx-key'}
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
            {failure && (
              <p role={'alert'} {...stylex.props(styles.error)}>
                {failure}
              </p>
            )}
            <Button disabled={!key.trim()} htmlType={'submit'} loading={saving} type={'primary'}>
              Connect
            </Button>
            {data.connected && (
              <Button onClick={() => setParams({}, { replace: true })}>Keep the current key</Button>
            )}
          </>
        ) : (
          <p {...stylex.props(styles.text)}>
            This app does not know where the agent server is. Set NORTHCX_API_URL to its address,
            restart the app, then come back here.
          </p>
        )}
      </Flexbox>
    </Center>
  );
});

export default ConnectGate;
