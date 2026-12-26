import type { UIChatMessage } from '@northcx/types';

/** Keep untruncated Work payloads in durable storage, outside runtime and UI message lists. */
export const omitToolWorkRegistration = (message: UIChatMessage): UIChatMessage => {
  let visible = message;
  if (message.metadata?.toolWorkRegistration) {
    const { toolWorkRegistration: _intent, ...metadata } = message.metadata;
    visible = { ...message, metadata };
  }
  if (!visible.columns && !visible.compressedMessages && !visible.members) return visible;
  return {
    ...visible,
    ...(visible.columns && {
      columns: visible.columns.map((column) => column.map(omitToolWorkRegistration)),
    }),
    ...(visible.compressedMessages && {
      compressedMessages: visible.compressedMessages.map(omitToolWorkRegistration),
    }),
    ...(visible.members && { members: visible.members.map(omitToolWorkRegistration) }),
  };
};
