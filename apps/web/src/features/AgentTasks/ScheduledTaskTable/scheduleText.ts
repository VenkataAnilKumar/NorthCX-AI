import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

type TimeValue = Date | string;

interface FormatRunMomentOptions {
  /** dayjs format for a moment on another day, e.g. `MMM D HH:mm`. */
  dateTimeFormat: string;
  now: Date;
}

/**
 * A run's moment as a clock reading: the time alone when it falls on today
 * (the viewer's day), date and time otherwise.
 */
export const formatRunMoment = (
  time: TimeValue,
  { dateTimeFormat, now }: FormatRunMomentOptions,
): string => {
  const moment = dayjs(time);
  return moment.format(moment.isSame(dayjs(now), 'day') ? 'HH:mm' : dateTimeFormat);
};

/** "in 2 hours" / "3 days ago", measured from `now`. */
export const formatRelativeToNow = (time: TimeValue, now: Date): string =>
  dayjs(time).from(dayjs(now));

/** "12 minutes" / "2 months": how long ago `since` was, without a suffix. */
export const formatElapsed = (since: TimeValue, now: Date): string =>
  dayjs(since).from(dayjs(now), true);
