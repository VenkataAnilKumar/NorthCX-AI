import type { NorthCXAuditEntry } from '@northcx/types';

import { formatTime, humanize } from '@/northcx/shared/format';
import { keyName, madeBy } from '@/northcx/shared/roles';

/** What people and systems do, in words. An action missing here still shows, under the server's own name for it. */
export const ACTIONS: Record<string, string> = {
  'agent.compare': 'Compared two versions of an agent',
  'agent.try': 'Tried an agent',
  'alert.test': 'Sent a test alert',
  'approval.decide': 'Decided on an action that waited for a person',
  'approval.expire': 'Closed approvals nobody had answered',
  'approval.interrupt': 'Found an approved action that was cut off',
  'approval.settle': 'Checked an action that was cut off',
  'attachment.download': 'Opened a file from a customer',
  'attachment.refused': 'Refused a file from a customer',
  'attachment.upload': 'Received a file from a customer',
  'auth.denied': 'Tried something their key does not allow',
  'auth.failed': 'Tried to get in without a working key',
  'automation.approve': 'Approved an automation',
  'automation.create': 'Added an automation',
  'automation.decide': 'Answered an automation that waited',
  'automation.edit': 'Changed an automation',
  'automation.hook': 'Another system called an automation',
  'automation.manual': 'Started an automation',
  'automation.pause': 'Paused an automation',
  'automation.propose': 'Sent an automation for approval',
  'automation.reject': 'Turned an automation down',
  'automation.resume': 'Resumed an automation',
  'automation.retire': 'Retired an automation',
  'automation.secret_rotated': 'Made a new signing secret for an automation',
  'automation.webhook': 'Started an automation from another system',
  'automations.all_enabled': 'Allowed automations again',
  'automations.all_stopped': 'Stopped all automations',
  'alert.emails': 'Changed who gets alerts by email',
  'alert.rule': 'Changed when an alert is raised',
  'budget.clear': 'Removed the daily AI limits',
  'budget.set': 'Set the daily AI limits',
  'connection.approve': 'Chose what agents may use of a system',
  'connection.check': 'Checked a system for changes',
  'connection.create': 'Connected a system',
  'connection.delete': 'Disconnected a system',
  'connection.review': 'Looked at what a system offers',
  'connection.update': 'Changed a system',
  'conversation.review': 'Reviewed a conversation',
  'conversation.tag': 'Tagged a conversation',
  'conversation.untag': 'Took a tag off a conversation',
  'customers.fact_remove': 'Made agents forget something about a customer',
  'customers.find': 'Searched for an order number',
  'customers.lookup': 'Looked for a customer',
  'channel.disable': 'Switched a channel off',
  'channel.enable': 'Switched a channel on',
  'channel.remove': 'Removed a channel',
  'channel.save': 'Set up a channel',
  'channel.test': 'Sent a test message',
  'customers.note_add': 'Wrote a note about a customer',
  'customers.note_delete': 'Deleted a note about a customer',
  'customers.open': 'Opened a customer record',
  'customers.reveal': 'Showed a customer’s reference in full',
  'customers.settings': 'Turned Customers on or off',
  'handoff.assist': 'Asked for a suggested reply',
  'handoff.reply': 'Replied to a customer',
  'handoff.resolve': 'Finished a conversation',
  'hub.install': 'Made an agent from a template',
  'key.create': 'Added an access key',
  'key.revoke': 'Removed an access key',
  'knowledge.crawl.start': 'Read a website',
  'knowledge.document.delete': 'Deleted a document',
  'knowledge.document.put': 'Saved a document',
  'knowledge.document.review': 'Marked a document as still right',
  'knowledge.import': 'Uploaded a document',
  'knowledge.index.rebuild': 'Rebuilt the knowledge search',
  'knowledge.schedule.create': 'Set a website to be read again regularly',
  'knowledge.schedule.delete': 'Deleted a website schedule',
  'knowledge.schedule.enable': 'Resumed a website schedule',
  'knowledge.schedule.pause': 'Paused a website schedule',
  'knowledge.source.create': 'Added a knowledge source',
  'knowledge.source.delete': 'Deleted a knowledge source',
  'knowledge.source.update': 'Changed a knowledge source',
  'model_price.remove': 'Removed the price of an AI model',
  'model_price.set': 'Set the price of an AI model',
  'memory.forget': 'Made agents forget something about a customer',
  'memory.forget_all': 'Made agents forget a customer',
  'memory.read': 'Read what agents remember about a customer',
  'org_policy.approve': 'Approved a policy',
  'org_policy.create': 'Added a policy',
  'org_policy.edit': 'Changed a policy',
  'org_policy.propose': 'Sent a policy for approval',
  'org_policy.reject': 'Turned a policy down',
  'org_policy.retire': 'Took a policy out of force',
  'person.ask': 'Asked for access',
  'person.remove': 'Removed somebody’s access',
  'person.role': 'Gave somebody a role',
  'privacy.erase.customer': 'Deleted a customer’s data',
  'privacy.erase.session': 'Deleted a conversation',
  'privacy.export': 'Exported a customer’s data',
  'privacy.retention': 'Deleted old conversations',
  'quality.coaching': 'Wrote a coaching note',
  'quality.coaching_delete': 'Deleted a coaching note',
  'quality.judge': 'Asked an AI for its opinion of a conversation',
  'quality.rubric': 'Changed the scorecard',
  'shadow.edit': 'Changed an agent’s reply and sent it',
  'shadow.reject': 'Did not send an agent’s reply',
  'shadow.send': 'Sent an agent’s reply',
  'quality.rubric_reset': 'Went back to the standard scorecard',
  'release.approve': 'Approved a release',
  'release.cancel': 'Withdrew a release request',
  'release.promote': 'Moved a version on',
  'release.publish': 'Made a version live',
  'release.reject': 'Turned a release down',
  'release.request': 'Asked for a release',
  'release.rollback': 'Went back to an earlier version',
  'scenario.create': 'Added a test',
  'scenario.delete': 'Deleted a test',
  'scenario.draft': 'Drafted a test from a conversation',
  'scenario.update': 'Changed a test',
  'shop.disable': 'Switched the shop off',
  'shop.enable': 'Switched the shop on',
  'shop.refund_limit': 'Changed which refunds need a person',
  'shop.remove': 'Disconnected the shop',
  'shop.save': 'Connected the shop',
  'simulation.run': 'Ran tests',
  'version.create': 'Saved a version of an agent',
};

export const actionName = (action: string) =>
  ACTIONS[action] ?? humanize(action.replaceAll('.', ' '));

/** What happened, for a row or a heading. */
export const describeEntry = ({ action, detail }: Pick<NorthCXAuditEntry, 'action' | 'detail'>) =>
  action === 'approval.decide' && typeof detail.approved === 'boolean'
    ? detail.approved
      ? 'Approved an action'
      : 'Did not approve an action'
    : actionName(action);

const OUTCOMES: Record<string, string> = {
  blocked: 'Stopped by a check',
  denied: 'Refused',
  failed: 'Did not work',
  not_found: 'Nothing found',
  success: 'Done',
};

export const outcomeName = (outcome: string) => OUTCOMES[outcome] ?? humanize(outcome);

export const whoDid = (actor: string) => {
  if (actor === 'unknown') return 'Someone without a working key';
  if (actor === 'anonymous') return 'Someone, before keys were set up';
  const name = keyName(actor);
  const inWords = madeBy(name);
  return inWords === name ? name : inWords.charAt(0).toUpperCase() + inWords.slice(1);
};

/** Any later second is a time: no count or limit in the log comes near it. */
const FIRST_TIME = 1_000_000_000;

/** A detail of an entry, however deep, on one line. */
export const readable = (value: unknown): string => {
  if (value === null || value === undefined || value === '') return 'None';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number' && value >= FIRST_TIME) return formatTime(value);
  if (Array.isArray(value)) return value.map(readable).join(', ') || 'None';
  if (typeof value === 'object')
    return (
      Object.entries(value)
        .map(([name, part]) => `${words(name).toLowerCase()} ${readable(part)}`)
        .join(', ') || 'None'
    );
  return String(value);
};

/** A detail as text. A deletion counts every kind of record, so what it did not find is left out. */
export const detailText = (action: string, name: string, value: unknown) =>
  action.startsWith('privacy.') && name === 'removed' && value && typeof value === 'object'
    ? readable(Object.fromEntries(Object.entries(value).filter(([, count]) => count !== 0)))
    : readable(value);

/** What a detail is called. Of a note the log only keeps whether there was one: its text could name a customer. */
export const detailName = (name: string, value: unknown) =>
  name === 'note' && typeof value === 'boolean' ? 'Wrote a note' : words(name);

/** `requestedBy` and `was_required` as words. */
export const words = (name: string) =>
  humanize(
    name.replaceAll(/([a-z])([A-Z])/g, (_, a: string, b: string) => `${a} ${b.toLowerCase()}`),
  );
