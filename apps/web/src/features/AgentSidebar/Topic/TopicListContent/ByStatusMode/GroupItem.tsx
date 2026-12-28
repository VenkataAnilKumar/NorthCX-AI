import {
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
  Center,
  Flexbox,
  Icon,
  Text,
} from '@lobehub/ui';
import isEqual from 'fast-deep-equal';
import { memo } from 'react';

import {
  type ExecutionStatusVisual,
  TOPIC_GROUP_VISUALS,
  TOPIC_STATUS_VISUALS,
} from '@/components/ExecutionStatus';
import { useSectionTriggerStyle } from '@/features/NavPanel/components/SectionTitle';

import TopicItem from '../../List/Item';
import { type GroupItemComponentProps } from '../GroupedAccordion';

// Status-group ids map 1:1 to a topic status except the synthetic `favorite`
// and `pending` buckets — all visuals come from the shared execution-status
// set so group headers, topic rows and task surfaces stay consistent.
const STATUS_ICON: Record<string, ExecutionStatusVisual> = {
  ...TOPIC_STATUS_VISUALS,
  ...TOPIC_GROUP_VISUALS,
};

const GroupItem = memo<GroupItemComponentProps>(({ group }) => {
  const sectionTriggerStyle = useSectionTriggerStyle();
  const { id, title, children } = group;
  const statusIcon = STATUS_ICON[id];

  return (
    <AccordionItem value={id}>
      <AccordionHeader>
        <AccordionTrigger style={sectionTriggerStyle}>
          <Flexbox
            horizontal
            align="center"
            gap={6}
            height={24}
            style={{ fontSize: 12, overflow: 'hidden' }}
          >
            {statusIcon && (
              <Center flex={'none'} height={16} width={16}>
                <Icon color={statusIcon.color} icon={statusIcon.icon} />
              </Center>
            )}
            <Text ellipsis fontSize={12} style={{ flex: 1 }} type={'secondary'} weight={500}>
              {title}
            </Text>
          </Flexbox>
        </AccordionTrigger>
      </AccordionHeader>
      <AccordionPanel contentStyle={{ padding: 0 }}>
        <Flexbox gap={1} paddingBlock={1}>
          {children.map((topic) => (
            <TopicItem
              fav={topic.favorite}
              id={topic.id}
              key={topic.id}
              metadata={topic.metadata}
              status={topic.status}
              title={topic.title}
              trigger={topic.trigger}
              userId={topic.userId}
              runStartedAt={topic.runStartedAt}
              // A status group mixes topics from different folders, so each row names its own.
              showWorkingDirectory
            />
          ))}
        </Flexbox>
      </AccordionPanel>
    </AccordionItem>
  );
}, isEqual);

GroupItem.displayName = 'TopicByStatusGroupItem';

export default GroupItem;
