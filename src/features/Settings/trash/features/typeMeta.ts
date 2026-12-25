import type { TrashResourceType } from '@northcx/types';
import { BotIcon, GitBranchIcon, HashIcon, ListTodoIcon, MessageSquareIcon } from 'lucide-react';

/** Icon per recycle-bin resource kind — mirrors the sidebar / recents glyphs. */
export const TRASH_TYPE_ICON: Record<TrashResourceType, typeof HashIcon> = {
  agent: BotIcon,
  channel: HashIcon,
  channelThread: GitBranchIcon,
  message: MessageSquareIcon,
  task: ListTodoIcon,
  topic: HashIcon,
};

/** Order the type filter shows kinds in — most-deleted first. */
export const TRASH_TYPE_ORDER: TrashResourceType[] = [
  'topic',
  'agent',
  'task',
  'message',
  'channel',
  'channelThread',
];
