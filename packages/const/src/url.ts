import { BRANDING_URL } from '@northcx/business-const';
import urlJoin from 'url-join';

export const OG_URL = '/og/og.webp?v=1';

export const GITHUB = 'https://github.com/VenkataAnilKumar/NorthCX';
/** This app's own code. */
export const WORKSPACE_GITHUB = 'https://github.com/VenkataAnilKumar/northcx-workspace';
export const GITHUB_ISSUES = urlJoin(GITHUB, 'issues/new/choose');

export const LICENSE_URL = urlJoin(WORKSPACE_GITHUB, 'blob/main/LICENSE');
/** How to install and update this app. */
export const SETUP_GUIDE = urlJoin(WORKSPACE_GITHUB, 'blob/main/docs/setup.md');

export const FEEDBACK = urlJoin(GITHUB, 'issues/new');
/** True once this deployment has its own terms and privacy pages; until then nobody is asked to accept any. */
export const HAS_LEGAL_PAGES = Boolean(BRANDING_URL.terms && BRANDING_URL.privacy);
export const PRIVACY_URL = BRANDING_URL.privacy ?? '';
export const TERMS_URL = BRANDING_URL.terms ?? '';

export const AGENT_CHAT_URL = (agentId: string, mobile?: boolean) => {
  if (mobile) return `/agent/${agentId}`;
  return `/agent/${agentId}`;
};

export const AGENT_CHAT_TOPIC_URL = (agentId: string, topicId: string, mobile?: boolean) => {
  if (mobile) return urlJoin('/agent', agentId, topicId);
  return urlJoin('/agent', agentId, topicId);
};

export const AGENT_CHAT_TOPIC_PAGE_URL = (agentId: string, topicId: string, mobile?: boolean) => {
  if (mobile) return urlJoin('/agent', agentId, topicId, 'page');
  return urlJoin('/agent', agentId, topicId, 'page');
};

/**
 * Visitors' conversations with the shared Agent, opened from its Share settings. Lands on the
 * newest visitor topic, with the visitors listed in the sidebar.
 */
export const AGENT_SHARE_VISITORS_URL = (agentId: string) => urlJoin('/agent', agentId, 'visitor');

/** A share visitor's run topic, opened read-only by the shared Agent's owner. */
export const AGENT_SHARE_VISITOR_TOPIC_URL = (agentId: string, topicId: string) =>
  urlJoin('/agent', agentId, 'visitor', topicId);

/**
 * A topic opened on its own, beside the Home sidebar (e.g. from Recent). The page resolves the
 * topic's agent; a group topic redirects to its group chat.
 */
export const TOPIC_URL = (topicId: string) => urlJoin('/topic', topicId);

/**
 * The agent a standalone topic page belongs to, carried in its query until the topic's own row
 * says so: a new conversation started from Home has no topic yet, and the first send's topic
 * switch keeps it so the page never waits on the topic detail to know its agent.
 */
export const TOPIC_AGENT_QUERY = 'agent';

/** A new conversation beside the Home sidebar, before its first send creates the topic. */
export const TOPIC_DRAFT_URL = (agentId: string) =>
  `/topic?${TOPIC_AGENT_QUERY}=${encodeURIComponent(agentId)}`;

export const AGENT_PROFILE_URL = (agentId: string) => `/agent/${agentId}/profile`;

export const GROUP_CHAT_URL = (groupId: string) => `/group/${groupId}`;

export const GROUP_CHAT_TOPIC_URL = (groupId: string, topicId: string) =>
  urlJoin('/group', groupId, topicId);

/**
 * A Channel page. A thread link opens the thread as the page (`/threads/:threadId`); opening one
 * from a message instead shows it beside the Channel (`?thread=`). A project's Channel opens
 * inside the project so its sidebar stays in place.
 */
export const CHANNEL_URL = (
  channelId: string,
  threadId?: string | null,
  projectId?: string | null,
) => {
  const path = projectId ? `/project/${projectId}/channels/${channelId}` : `/channels/${channelId}`;
  return threadId ? `${path}/threads/${encodeURIComponent(threadId)}` : path;
};

export const LIBRARY_URL = (id: string) => urlJoin('/resource/library', id);

// Fixed product imagery is mirrored to the static origin; /app-images belongs to the App.
export const imageUrl = (filename: string) => `/static/app-images/${filename}`;

export const NORTHCX_URL_IMPORT_NAME = 'settings';

/** A marketplace listing's page in this app. */
export const discoverUrl = (type: 'agent' | 'group_agent' | 'mcp', identifier: string) =>
  urlJoin('/community', type, identifier);

export const mailTo = (email: string) => `mailto:${email}`;

export const AES_GCM_URL = 'https://datatracker.ietf.org/doc/html/draft-ietf-avt-srtp-aes-gcm-01';
