import { produce } from 'immer';

import { type NorthCXSession, type NorthCXSessions } from '@/types/session';

interface AddSession {
  session: NorthCXSession;
  type: 'addSession';
}

interface UpdateSession {
  id: string;
  type: 'updateSession';
  value: Partial<NorthCXSession>;
}

export type SessionDispatch = AddSession | UpdateSession;

export const sessionsReducer = (
  state: NorthCXSessions,
  payload: SessionDispatch,
): NorthCXSessions => {
  switch (payload.type) {
    case 'addSession': {
      return produce(state, (draft) => {
        const { session } = payload;
        if (!session) return;

        // TODO: Migrate Date type in the future to remove this ignore
        // @ts-ignore
        draft.unshift({ ...session, createdAt: new Date(), updatedAt: new Date() });
      });
    }

    case 'updateSession': {
      return produce(state, (draftState) => {
        const { value, id } = payload;
        const index = draftState.findIndex((item) => item.id === id);

        if (index !== -1) {
          // @ts-ignore
          draftState[index] = { ...draftState[index], ...value, updatedAt: new Date() };
        }
      });
    }

    default: {
      return produce(state, () => {});
    }
  }
};
