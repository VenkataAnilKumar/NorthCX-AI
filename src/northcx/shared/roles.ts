import { humanize } from './format';

interface Role {
  can: string;
  /** For a computer rather than a person. */
  machine?: boolean;
  name: string;
}

/** What each role may do, as NorthCX enforces it. `trigger` keys are not offered: nothing in this app uses one. */
export const ROLES: Record<string, Role> = {
  reviewer: {
    can: 'Answers the Inbox, reviews conversations and opens customer records. Cannot change agents.',
    name: 'Reviewer',
  },
  developer: {
    can: 'Builds and tests agents, knowledge and automations. Cannot make a version live for customers or open customer records.',
    name: 'Developer',
  },
  release_manager: {
    can: 'Does what a developer does, makes versions live and opens customer records. Cannot answer the Inbox.',
    name: 'Release manager',
  },
  admin: {
    can: 'Does everything, including access keys and deleting customer data.',
    name: 'Admin',
  },
  auditor: {
    can: 'Reads the audit log and everything a viewer sees. Changes nothing.',
    name: 'Auditor',
  },
  viewer: {
    can: 'Sees everything except customer records and the audit log. Changes nothing.',
    name: 'Viewer',
  },
  channel: {
    can: 'Lets your website or your own server pass customers’ messages to your agents. Not for a person.',
    machine: true,
    name: 'Website or server',
  },
};

export const roleName = (role: string) => ROLES[role]?.name ?? humanize(role);

const SIGNED_IN = 'sso: ';

export const keyName = (name: string) =>
  name.startsWith(SIGNED_IN) ? name.slice(SIGNED_IN.length) : name;

/** What NorthCX calls whoever made or removed a key, in words. */
export const madeBy = (who: string) =>
  ({
    bootstrap: 'the key in the server’s settings',
    cli: 'someone at the server’s command line',
    sso: 'the company sign-in',
  })[who] ?? who;
