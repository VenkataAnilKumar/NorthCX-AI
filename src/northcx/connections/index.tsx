'use client';

import { Center, Empty, Flexbox } from '@lobehub/ui';
import type { NorthCXChannel } from '@northcx/types';
import {
  GlobeIcon,
  type LucideIcon,
  MailIcon,
  MessageCircleIcon,
  MessageSquareTextIcon,
  PhoneIcon,
  PlugIcon,
  SendIcon,
} from 'lucide-react';
import { memo } from 'react';
import { useSearchParams } from 'react-router';

import { Loading, NavHeader } from '@/northcx/shared/app';
import ConnectGate, { AccessButton } from '@/northcx/shared/ConnectGate';
import { useCan } from '@/northcx/shared/data';
import { Fact, Facts } from '@/northcx/shared/Facts';
import { Hint, Pane } from '@/northcx/shared/Form';
import { formatTime, humanize } from '@/northcx/shared/format';
import LoadError from '@/northcx/shared/LoadError';
import { ListNote, PageTitle, Row, RowMeta, Rows, SplitView } from '@/northcx/shared/SplitView';

import { useChannels } from './data';
import { EmailChannel } from './EmailChannel';
import { channelStanding, shownChannels } from './utils';

const ICONS: Record<NorthCXChannel['id'], LucideIcon> = {
  email: MailIcon,
  sms: MessageSquareTextIcon,
  telegram: SendIcon,
  voice: PhoneIcon,
  web: GlobeIcon,
  whatsapp: MessageCircleIcon,
};

/** A channel this page cannot change. */
const FixedChannel = memo<{ channel: NorthCXChannel }>(
  ({ channel: { address, agents, id, lastReceivedAt } }) => (
    <Pane>
      <Facts>
        <Fact name={'State'} value={'On'} />
        {address && <Fact name={'Address'} value={address} />}
        {agents.length > 0 && <Fact name={'Who answers'} value={agents.map(humanize).join(', ')} />}
        {id !== 'web' && id !== 'voice' && (
          <Fact
            name={'Last message'}
            value={lastReceivedAt === null ? 'None yet' : formatTime(lastReceivedAt)}
          />
        )}
      </Facts>
      <Hint>
        {id === 'web'
          ? 'Always on. Your website chooses the agent and signs its visitors in with a key you make under People and keys.'
          : 'Set in the settings file. Whoever runs the server can change it there.'}
      </Hint>
    </Pane>
  ),
);

const ConnectionsView = memo(() => {
  const [params, setParams] = useSearchParams();
  const { data, error, mutate } = useChannels();

  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXConnections'} />;

  const items = shownChannels(data);
  const chosen = params.get('id');
  const selected = items.find(({ id }) => id === chosen) ?? items[0];

  return (
    <SplitView
      chosen={!!chosen}
      itemKey={selected.id}
      listLabel={'Channels'}
      panelLabel={'About this channel'}
      title={selected.label}
      tools={<ListNote>Where customers can write to you.</ListNote>}
      list={
        <>
          {error && <ListNote alert>This list could not be updated: {error.message}</ListNote>}
          <Rows>
            {items.map((item) => (
              <Row
                actor={'neutral'}
                at={item.lastReceivedAt ?? undefined}
                icon={ICONS[item.id]}
                key={item.id}
                selected={item.id === selected.id}
                title={item.label}
                onSelect={() => setParams({ id: item.id }, { replace: true })}
              >
                <RowMeta>{channelStanding(item)}</RowMeta>
              </Row>
            ))}
          </Rows>
        </>
      }
      onBack={() => setParams({}, { replace: true })}
    >
      {selected.id === 'email' && selected.source === 'app' ? (
        <EmailChannel onListChanged={() => mutate()} />
      ) : (
        <FixedChannel channel={selected} />
      )}
    </SplitView>
  );
});

const Guarded = memo(() =>
  useCan('keys:manage') ? (
    <ConnectionsView />
  ) : (
    <Center flex={1} padding={24}>
      <Empty
        description={'Ask your NorthCX admin.'}
        icon={PlugIcon}
        title={'Only an admin can see and change connections'}
      />
    </Center>
  ),
);

const Connections = memo(() => (
  <Flexbox height={'100%'} width={'100%'}>
    <NavHeader left={<PageTitle>Connections</PageTitle>} right={<AccessButton />} />
    <ConnectGate>
      <Guarded />
    </ConnectGate>
  </Flexbox>
));

export default Connections;
