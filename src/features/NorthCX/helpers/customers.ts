import type { NorthCXCustomer, NorthCXCustomerConversation, NorthCXErasure } from '@northcx/types';

import { humanize } from './format';
import { countOf } from './knowledge';

/** The order numbers NorthCX can look for, so that anything else is refused with a clear message. */
export const isOrderNumber = (text: string) => /^[\d#a-z][\d#./_a-z-]{1,38}[\da-z]$/i.test(text);

/** `cust_293e908238b6ff50` → `Customer 293e90`. */
export const shortRef = (ref: string) => `Customer ${ref.replace('cust_', '').slice(0, 6)}`;

/** What to call a customer on screen without showing personal data. */
export const customerName = ({
  id,
  idMasked,
  ref,
}: Pick<NorthCXCustomer, 'id' | 'idMasked' | 'ref'>) => (idMasked ? shortRef(ref) : id);

/** The page of the customer behind a conversation. The address never holds the customer's own identifier. */
export const customerPath = (sessionId: string) =>
  `/customers?conversation=${encodeURIComponent(sessionId)}`;

/** `Email · 4 messages · Rated 5 out of 5`. */
export const conversationMeta = ({
  channel,
  rating,
  review,
  turns,
}: Pick<NorthCXCustomerConversation, 'channel' | 'rating' | 'review' | 'turns'>) =>
  [
    humanize(channel ?? 'chat'),
    countOf(turns, 'message'),
    rating !== null && `Rated ${rating} out of 5`,
    review && `Reviewed: ${humanize(review).toLowerCase()}`,
  ]
    .filter(Boolean)
    .join(' · ');

export const ratingText = ({ average, rated }: NorthCXCustomer['satisfaction']) =>
  average === null
    ? 'No ratings yet'
    : `${average} out of 5, from ${countOf(rated, 'conversation')}`;

/** Says what went, so that whoever asked for it can be told. */
export const erasedText = ({ removed, sessions }: NorthCXErasure) =>
  Object.values(removed).some((count) => count > 0)
    ? `Their data is deleted, with ${countOf(sessions, 'conversation')}.`
    : 'NorthCX held nothing about this customer any more.';

/** What the timeline leaves out, if anything. */
export const timelineLimit = ({
  sessions,
  timeline,
  windowDays,
}: Pick<NorthCXCustomer, 'sessions' | 'timeline' | 'windowDays'>) =>
  sessions > timeline.length
    ? `Shows ${timeline.length} of ${countOf(sessions, 'conversation')}: the newest from the last ${windowDays} days.`
    : undefined;
