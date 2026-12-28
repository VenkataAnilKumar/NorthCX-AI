'use client';

import {
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
  Center,
  cssVar,
  Flexbox,
  Icon,
  Tag,
  Text,
} from '@lobehub/ui';
import isEqual from 'fast-deep-equal';
import { MonitorIcon } from 'lucide-react';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import TailMarquee from '@/components/TailMarquee';
import { ICON_SIZE } from '@/const/iconSize';
import { getDeviceIcon } from '@/features/DeviceManager/getDeviceIcon';
import { useSectionTriggerStyle } from '@/features/NavPanel/components/SectionTitle';
import { useLocalMachineDeviceIds } from '@/hooks/useLocalMachineDeviceIds';
import { useDeviceStore } from '@/store/device';
import { deviceSelectors } from '@/store/device/selectors';
import { useElectronStore } from '@/store/electron';

import { deviceCategoryKey } from '../ByProjectMode/deviceIdentity';
import { type GroupItemComponentProps } from '../GroupedAccordion';
import { renderSubGroupTopic } from '../TopicSubGroupItem';
import { sectionsDeviceGroupByDirectory } from './directorySections';
import DirectoryTopicList from './DirectoryTopicList';
import { hasNamesakeDevice, resolveDeviceGroupName } from './resolveDeviceGroup';

const DEVICE_GROUP_PREFIX = 'device:';

const GroupItem = memo<GroupItemComponentProps>(({ group }) => {
  const sectionTriggerStyle = useSectionTriggerStyle();
  const { t } = useTranslation('topic');
  const { t: tChat } = useTranslation('chat');
  const { id, title, children } = group;
  const deviceId = id.startsWith(DEVICE_GROUP_PREFIX)
    ? id.slice(DEVICE_GROUP_PREFIX.length)
    : undefined;

  // The device list names the group and tells namesakes apart.
  useDeviceStore((s) => s.useFetchDevices)(!!deviceId);
  const device = useDeviceStore(deviceSelectors.getDeviceById(deviceId));
  const devices = useDeviceStore(deviceSelectors.deviceList);
  // This machine's group (keyed by its personal id) holds every identity it is
  // registered under; any other group stands for one device.
  const localDeviceIds = useLocalMachineDeviceIds();
  const ownIds = deviceId ? (localDeviceIds[0] === deviceId ? localDeviceIds : [deviceId]) : [];
  const currentDeviceId = useElectronStore((s) => s.gatewayDeviceInfo?.deviceId);

  // A synthetic bucket (e.g. favorites) carries its own title; only real
  // `device:` buckets resolve a name from the device list.
  const name = resolveDeviceGroupName({
    friendlyName: device?.friendlyName,
    hostname: device?.hostname,
    title,
    unknownLabel: t('groupTitle.byDevice.unknown'),
  });
  // Where this machine's identities cannot be merged (web, another machine),
  // a namesake group is told apart by its execution-environment category.
  const categoryKey =
    deviceId && hasNamesakeDevice({ devices, name, ownIds })
      ? deviceCategoryKey(deviceId, devices, currentDeviceId)
      : undefined;

  const sectionByDirectory = sectionsDeviceGroupByDirectory(id);

  return (
    <AccordionItem value={id}>
      <AccordionHeader>
        <AccordionTrigger style={sectionTriggerStyle}>
          <Flexbox horizontal align="center" gap={8} height={24} style={{ overflow: 'hidden' }}>
            <Center color={cssVar.colorTextTertiary} flex={'none'} height={18} width={18}>
              {device ? (
                getDeviceIcon(device.platform, ICON_SIZE.sm)
              ) : (
                <Icon icon={MonitorIcon} size={{ size: ICON_SIZE.sm, strokeWidth: 1.5 }} />
              )}
            </Center>
            <Text ellipsis fontSize={14} style={{ flex: categoryKey ? '0 1 auto' : 1 }}>
              {name}
            </Text>
            {categoryKey && (
              <Tag
                size={'small'}
                style={{
                  color: cssVar.colorTextDescription,
                  flex: '0 100 auto',
                  fontSize: 10,
                  minWidth: 48,
                  overflow: 'hidden',
                }}
              >
                <TailMarquee>{tChat(categoryKey)}</TailMarquee>
              </Tag>
            )}
          </Flexbox>
        </AccordionTrigger>
      </AccordionHeader>
      <AccordionPanel contentStyle={{ padding: 0 }}>
        {sectionByDirectory ? (
          <DirectoryTopicList topics={children} />
        ) : (
          <Flexbox gap={1} paddingBlock={1}>
            {children.map((topic) => renderSubGroupTopic(topic))}
          </Flexbox>
        )}
      </AccordionPanel>
    </AccordionItem>
  );
}, isEqual);

GroupItem.displayName = 'TopicByDeviceGroupItem';

export default GroupItem;
