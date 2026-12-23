import { t } from 'i18next';

import { DEFAULT_AGENT_NORTHCX_SESSION } from '@/const/session';
import { type MetaData } from '@/types/meta';
import {
  type NorthCXAgentSession,
  type NorthCXGroupSession,
  type NorthCXSession,
  type NorthCXSessions,
} from '@/types/session';

export const getSessionPinned = (session: NorthCXSession) => session.pinned;

const getTitle = (s: MetaData) => s.title || t('defaultSession', { ns: 'common' });

const getSessionById = (
  id: string,
  sessions: NorthCXSessions,
): NorthCXAgentSession | NorthCXGroupSession => {
  const session = sessions.find((s) => s.id === id);

  if (!session) return DEFAULT_AGENT_NORTHCX_SESSION;

  return session;
};

export const sessionHelpers = {
  getSessionById,
  getSessionPinned,
  getTitle,
};
