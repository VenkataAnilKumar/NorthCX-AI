import type {
  NorthCXConversation,
  NorthCXConversationFilter,
  NorthCXConversationSummary,
  NorthCXErasure,
} from '@northcx/types';

import { daysAgo, NorthCXClient } from '@/server/northcx/shared/client';

/** The most conversations NorthCX returns for one search. */
const MAX_CONVERSATIONS = 200;

/** What the agent server offers the conversations tab. */
export class ConversationsApi extends NorthCXClient {
  conversation = (sessionId: string) =>
    this.request<NorthCXConversation>(`/v1/sessions/${encodeURIComponent(sessionId)}/transcript`);

  conversations = async ({
    agentId,
    days,
    handedOff,
    q,
    status,
    tag,
  }: NorthCXConversationFilter) => {
    const query = new URLSearchParams({ limit: String(MAX_CONVERSATIONS) });
    if (agentId) query.set('agent', agentId);
    if (days) query.set('from', daysAgo(days));
    if (handedOff !== undefined) query.set('handedOff', String(handedOff));
    if (q) query.set('q', q);
    if (status) query.set('status', status);
    if (tag) query.set('tag', tag);
    const { conversations } = await this.request<{ conversations: NorthCXConversationSummary[] }>(
      `/v1/conversations/search?${query}`,
    );
    return { conversations, more: conversations.length >= MAX_CONVERSATIONS };
  };

  eraseConversation = (sessionId: string) =>
    this.request<Pick<NorthCXErasure, 'removed'>>(
      `/v1/privacy/sessions/${encodeURIComponent(sessionId)}`,
      undefined,
      { method: 'DELETE' },
    );

  tag = (sessionId: string, tag: string, on: boolean) =>
    this.request<{ tags: string[] }>(
      `/v1/sessions/${encodeURIComponent(sessionId)}/tags/${encodeURIComponent(tag)}`,
      undefined,
      { method: on ? 'PUT' : 'DELETE' },
    );
}
