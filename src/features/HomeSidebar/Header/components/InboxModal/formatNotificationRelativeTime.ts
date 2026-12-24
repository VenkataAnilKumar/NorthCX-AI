import dayjs from 'dayjs';

export const formatNotificationRelativeTime = (createdAt: Date | string): string => {
  const date = dayjs(createdAt);

  return date.isValid() ? date.fromNow() : '';
};
