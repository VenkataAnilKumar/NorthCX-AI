'use client';

import { Button, Center, Empty, Flexbox } from '@lobehub/ui';
import type { NorthCXChannel } from '@northcx/types';
import {
  GlobeIcon,
  type LucideIcon,
  MailIcon,
  MessageCircleIcon,
  MessageSquareTextIcon,
  PhoneIcon,
  PlugIcon,
  PuzzleIcon,
  SendIcon,
  StoreIcon,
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
import {
  ListHeading,
  ListNote,
  PageTitle,
  Row,
  RowMeta,
  Rows,
  SplitView,
} from '@/northcx/shared/SplitView';

import { useChannels, useShop, useSystems } from './data';
import { EmailChannel } from './EmailChannel';
import { NewSystem } from './NewSystem';
import { PhoneChannel } from './PhoneChannel';
import { Shop } from './Shop';
import { System } from './System';
import { channelStanding, shopStanding, shownChannels, systemStanding } from './utils';

const ICONS: Record<NorthCXChannel['id'], LucideIcon> = {
  email: MailIcon,
  sms: MessageSquareTextIcon,
  telegram: SendIcon,
  voice: PhoneIcon,
  web: GlobeIcon,
  whatsapp: MessageCircleIcon,
};

const SHOP = 'shop';
const NEW_SYSTEM = 'new-system';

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
          ? 'Always on. Your website chooses the agent and signs its visitors in with a key you make under People and keys. The setup guide says how, under “Put the chat on your website”.'
          : 'Set in the settings file. Whoever runs the server can change it there.'}
      </Hint>
    </Pane>
  ),
);

const ConnectionsView = memo(() => {
  const [params, setParams] = useSearchParams();
  const { data, error, mutate } = useChannels();
  const { data: shop } = useShop();
  const { data: systems, error: systemsError, mutate: loadSystems } = useSystems();

  if (error && !data) return <LoadError error={error} onRetry={() => mutate()} />;
  if (!data) return <Loading debugId={'NorthCXConnections'} />;

  const items = shownChannels(data);
  const chosen = params.get('id');
  const channel = items.find(({ id }) => id === chosen) ?? items[0];
  const isShop = chosen === SHOP;
  const isNew = chosen === NEW_SYSTEM && !!systems;
  const system = systems?.connections.find(({ id }) => id === chosen);
  const isChannel = !isShop && !isNew && !system;
  const open = (id: string) => setParams({ id }, { replace: true });

  return (
    <SplitView
      chosen={!!chosen}
      itemKey={isChannel ? channel.id : chosen!}
      listLabel={'Connections'}
      panelLabel={'About this connection'}
      tools={<ListNote>Where customers write to you, and what agents can use.</ListNote>}
      list={
        <>
          {error && <ListNote alert>This list could not be updated: {error.message}</ListNote>}
          <ListHeading>Channels</ListHeading>
          <Rows>
            {items.map((item) => (
              <Row
                actor={'neutral'}
                at={item.lastReceivedAt ?? undefined}
                icon={ICONS[item.id]}
                key={item.id}
                selected={isChannel && item.id === channel.id}
                title={item.label}
                onSelect={() => open(item.id)}
              >
                <RowMeta>{channelStanding(item)}</RowMeta>
              </Row>
            ))}
          </Rows>
          <ListHeading>Systems</ListHeading>
          <Rows>
            <Row
              actor={'neutral'}
              icon={StoreIcon}
              selected={isShop}
              title={'Shop'}
              onSelect={() => open(SHOP)}
            >
              <RowMeta>{shopStanding(shop)}</RowMeta>
            </Row>
            {systems?.connections.map((item) => (
              <Row
                actor={'neutral'}
                icon={PuzzleIcon}
                key={item.id}
                selected={item.id === system?.id}
                title={humanize(item.name)}
                onSelect={() => open(item.id)}
              >
                <RowMeta>{systemStanding(item)}</RowMeta>
              </Row>
            ))}
          </Rows>
          {systemsError && (
            <ListNote alert>The other systems could not be loaded: {systemsError.message}</ListNote>
          )}
          {systems && (
            <Flexbox paddingBlock={8} paddingInline={8}>
              <Button block onClick={() => open(NEW_SYSTEM)}>
                Connect a system
              </Button>
            </Flexbox>
          )}
        </>
      }
      title={
        isShop
          ? 'Shop'
          : isNew
            ? 'Connect a system'
            : system
              ? humanize(system.name)
              : channel.label
      }
      onBack={() => setParams({}, { replace: true })}
    >
      {isShop ? (
        <Shop />
      ) : isNew ? (
        <NewSystem
          canStore={systems.canStore}
          onAdded={async (id) => {
            await loadSystems();
            open(id);
          }}
        />
      ) : system ? (
        <System canStore={systems!.canStore} system={system} onChanged={() => loadSystems()} />
      ) : channel.id === 'email' && channel.source === 'app' ? (
        <EmailChannel onListChanged={() => mutate()} />
      ) : (channel.id === 'sms' || channel.id === 'whatsapp') && channel.source === 'app' ? (
        <PhoneChannel
          id={channel.id}
          key={channel.id}
          lastReceivedAt={channel.lastReceivedAt}
          onListChanged={() => mutate()}
        />
      ) : (
        <FixedChannel channel={channel} />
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
