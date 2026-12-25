import { act, fireEvent, render, screen } from '@testing-library/react';
import { useSyncExternalStore } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  consumePendingSandboxSelection,
  toSandboxTopicMetadata,
} from '@/store/chat/pendingSandboxSelection';

import { useTopicId } from '../../hooks/useTopicId';
import SandboxStorageSection from '../SandboxStorageSection';
import { useSandboxOptions } from '../useSandboxOptions';
import type { SandboxSelection } from '../useSandboxPlacement';

const AGENT = 'agent-remember';

const state = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  return {
    listeners,
    // Bumped on every change so subscribed components re-render, as the real
    // store would make them.
    notify: () => {
      for (const listener of listeners) listener();
    },
    // The agent's drive switched off for its new conversations.
    temporary: false,
    workspaceId: null as string | null,
    setPrefersTemporary: vi.fn(),
    topicId: null as string | null,
    userId: 'user-a' as string | undefined,
    topics: {} as Record<string, Record<string, unknown>>,
    /** Topics a first send is creating, before the pane moves to them. */
    creating: [] as string[],
    updateTopicMetadata: vi.fn(),
    version: 0,
  };
});

const useVersion = () =>
  useSyncExternalStore(
    (listener) => {
      state.listeners.add(listener);
      return () => state.listeners.delete(listener);
    },
    () => state.version,
  );

vi.mock('@/store/chat', () => ({
  useChatStore: (selector: (s: object) => unknown) => {
    useVersion();
    return selector({
      activeTopicId: state.topicId ?? undefined,
      creatingTopicIds: state.creating,
      refreshTopicDetail: vi.fn(),
      topicDataMap: {},
      topicDetailMap: Object.fromEntries(
        Object.entries(state.topics).map(([id, metadata]) => [
          id,
          { id, metadata, sessionId: AGENT },
        ]),
      ),
      updateTopicMetadata: state.updateTopicMetadata,
      useFetchTopicDetail: vi.fn(),
    });
  },
}));

vi.mock('../../hooks/useTopicId', () => ({
  useTopicId: () => {
    useVersion();
    return state.topicId;
  },
}));
vi.mock('../useSandboxStorageAccess', () => ({
  useSandboxStorageAccess: () => ({
    eligible: true,
    status: 'ready',
  }),
}));
vi.mock('@/business/client/hooks/useActiveWorkspaceId', () => ({
  useActiveWorkspaceId: () => state.workspaceId,
}));

vi.mock('@/store/user', () => ({
  useUserStore: (selector: (s: object) => unknown) => {
    useVersion();
    return selector({ user: { id: state.userId } });
  },
}));
vi.mock('../temporarySandboxPreference', () => ({
  setPrefersTemporarySandbox: state.setPrefersTemporary,
  usePrefersTemporarySandbox: () => state.temporary,
}));
vi.mock('../useFollowSandboxModePreference', () => ({ useFollowSandboxModePreference: () => {} }));
vi.mock('@/services/sandboxStorage', () => ({
  sandboxStorageService: { getEntitlement: vi.fn() },
}));
vi.mock('@northcx/business-const', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ENABLE_BUSINESS_FEATURES: true,
}));
vi.mock('@/store/sandbox', () => {
  const useSandboxStore = (selector: (s: object) => unknown) => selector({});
  useSandboxStore.getState = () => ({});
  return {
    sandboxActions: { useFetchEntitlement: () => ({}) },
    sandboxSelectors: { entitlement: () => ({ entitled: true }) },
    useSandboxStore,
  };
});

const label = (value: SandboxSelection) => value.workingDirectory ?? 'temporary';

// The menu's rows are covered by their own tests; here a stand-in makes the
// picks a person would through the same hook, and names the placement. The
// real menu catches a failed save and says so.
const Options = () => {
  const topicId = useTopicId();
  const options = useSandboxOptions(AGENT, { enabled: true, topicId });
  const { pickFolder, selection: value, toTemporary } = options;
  return (
    <div>
      <span data-testid="chip">{label(value)}</span>
      <button onClick={() => pickFolder({ workingDirectory: 'projects/demo' }).catch(() => {})}>
        pick-folder
      </button>
      <button
        onClick={() => pickFolder({ drive: 'public', workingDirectory: 'team' }).catch(() => {})}
      >
        pick-public-folder
      </button>
      <button onClick={() => toTemporary().catch(() => {})}>drive-off</button>
    </div>
  );
};

const renderSection = () =>
  render(
    <MemoryRouter>
      <SandboxStorageSection agentId={AGENT} />
      <Options />
    </MemoryRouter>,
  );

beforeEach(() => {
  state.temporary = false;
  state.workspaceId = null;
  state.setPrefersTemporary.mockReset();
  state.topicId = null;
  state.userId = 'user-a';
  state.topics = {};
  state.creating = [];
  state.updateTopicMetadata.mockReset().mockImplementation(async (id, metadata) => {
    state.topics[id] = { ...state.topics[id], ...metadata };
    commit();
  });
});

afterEach(() => {
  consumePendingSandboxSelection(AGENT);
  localStorage.clear();
});

const commit = () => {
  state.version += 1;
  state.notify();
};

/** The first send: the pending pick becomes the new topic's metadata. */
const send = (topicId: string) =>
  act(() => {
    state.topics[topicId] = { ...toSandboxTopicMetadata(consumePendingSandboxSelection(AGENT)) };
    state.topicId = topicId;
    commit();
  });

/** "New topic" in the sidebar. */
const openNewConversation = () =>
  act(() => {
    state.topicId = null;
    commit();
  });

describe('SandboxStorageSection — T-14158', () => {
  it('starts the next new conversation in the folder picked in the last one', async () => {
    renderSection();
    // A first conversation starts at the drive's root.
    expect(screen.getByTestId('chip').textContent).toBe('.');

    send('topic-1');
    await act(async () => fireEvent.click(screen.getByText('pick-folder')));
    expect(state.updateTopicMetadata).toHaveBeenCalledWith(
      'topic-1',
      expect.objectContaining({ sandboxWorkingDirectory: 'projects/demo' }),
    );
    expect(screen.getByTestId('chip').textContent).toBe('projects/demo');

    // "New topic": previously this went back to the root every time.
    openNewConversation();
    expect(screen.getByTestId('chip').textContent).toBe('projects/demo');

    // And the conversation it creates is born there.
    send('topic-2');
    expect(state.topics['topic-2']).toMatchObject({
      sandboxWorkingDirectory: 'projects/demo',
    });
  });

  // Using the temporary sandbox once does not erase the persistent sandbox's
  // folder: the next conversation on the drive still starts there.
  it('keeps the folder after a temporary sandbox is used once', async () => {
    renderSection();
    await act(async () => fireEvent.click(screen.getByText('pick-folder')));
    await send('topic-1');

    await act(async () => fireEvent.click(screen.getByText('drive-off')));
    expect(state.setPrefersTemporary).toHaveBeenCalledWith(expect.anything(), AGENT, true);

    act(() => {
      state.temporary = false;
      commit();
    });
    openNewConversation();
    expect(screen.getByTestId('chip').textContent).toBe('projects/demo');
  });

  it('does not remember a pick that failed to save', async () => {
    renderSection();
    send('topic-1');
    state.updateTopicMetadata.mockRejectedValueOnce(new Error('offline'));

    await act(async () => {
      fireEvent.click(screen.getByText('pick-folder'));
    });

    openNewConversation();
    expect(screen.getByTestId('chip').textContent).toBe('.');
  });
});
